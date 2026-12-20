import crypto from 'node:crypto';
import path from 'node:path';
import zlib from 'node:zlib';
import {
  CATEGORY_NAMES,
  LEVEL_ORDER,
  type CompetenceLevel,
  type LevelName,
  type MatrixCompetence,
  type MatrixSeed,
} from '../shared/index.js';

export const MATRIX_UPLOAD_MAX_BYTES = 5 * 1024 * 1024;
const MAX_UNCOMPRESSED_ENTRY_BYTES = 20 * 1024 * 1024;
const LEVEL_IDS: Record<LevelName, number> = {
  Trainee: 7,
  Junior: 2,
  'Junior+': 3,
  Middle: 4,
  'Middle+': 5,
  Senior: 6,
};
const CATEGORY_TO_ID: Record<string, number> = {
  основные: 1,
  дополнительные: 2,
  эффективность: 3,
  лидерство: 4,
};
const CATEGORY_CODE: Record<number, string> = {
  1: 'BASIC',
  2: 'ADDITIONAL',
  3: 'ADDITIONAL',
  4: 'NOT_EVALUATED',
};

/** Ошибка разбора загруженной Excel-матрицы (показывается пользователю). */
export class MatrixImportError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'MatrixImportError';
  }
}

export interface MatrixImportOutcome {
  matrix: MatrixSeed;
  fileName: string;
  sheetName: string;
  headerRow: number;
  importedAt: string;
  version: string;
  warnings: string[];
  counts: {
    total: number;
    actual: number;
    byCategory: Record<string, number>;
    clusters: number;
  };
}

export interface ImportMatrixXlsxOptions {
  fileName: string;
  thresholds: MatrixSeed['thresholds'];
  sheetName?: string;
  now?: Date;
  version?: string;
  specialization?: string;
  specId?: number;
}

interface ParsedItem {
  id: number;
  name: string;
  categoryId: number | null;
  category: string;
  cluster: string;
  description: string | null;
  controlEvaluationTools: string | null;
  usefulResources: string | null;
  indicator: string | null;
  levels: CompetenceLevel[];
  isActual: boolean;
  isDraft: boolean;
  expiredAt: string | null;
}

interface ParsedXlsx {
  fileName: string;
  sha256: string;
  sheetName: string;
  headerRow: number;
  items: ParsedItem[];
  warnings: string[];
}

interface ZipEntry {
  method: number;
  compSize: number;
  uncompSize: number;
  localOffset: number;
}

function decodeXml(value: string): string {
  return value
    .replace(/&#x([0-9a-f]+);/gi, (_, hex: string) => String.fromCodePoint(parseInt(hex, 16)))
    .replace(/&#(\d+);/g, (_, dec: string) => String.fromCodePoint(parseInt(dec, 10)))
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&amp;/g, '&');
}

function getAttr(tag: string, name: string): string | null {
  const re = new RegExp(`(?:^|\\s)${name.replace(/:/g, '\\:')}="([^"]*)"`);
  const match = re.exec(tag);
  return match ? decodeXml(match[1]) : null;
}

function colToIndex(col: string): number {
  let index = 0;
  for (const ch of col) index = index * 26 + (ch.charCodeAt(0) - 64);
  return index - 1;
}

function normalizeText(value: string): string {
  return value.replace(/\u00a0/g, ' ').replace(/\r?\n/g, ' ').replace(/\s+/g, ' ').trim();
}

function normalizeKey(value: string): string {
  return normalizeText(value).toLowerCase().replace(/ё/g, 'е');
}

function readZipEntries(buf: Buffer) {
  if (buf.length < 22) {
    throw new MatrixImportError('Файл не похож на Excel (.xlsx): слишком маленький размер.');
  }
  let eocd = -1;
  for (let i = buf.length - 22; i >= Math.max(0, buf.length - 65557); i--) {
    if (buf.readUInt32LE(i) === 0x06054b50) {
      eocd = i;
      break;
    }
  }
  if (eocd < 0) throw new MatrixImportError('Файл не похож на Excel (.xlsx): не найден ZIP-контейнер.');

  const entryCount = buf.readUInt16LE(eocd + 10);
  const cdOffset = buf.readUInt32LE(eocd + 16);
  if (cdOffset >= buf.length) throw new MatrixImportError('Повреждён ZIP-контейнер Excel-файла.');

  const entries = new Map<string, ZipEntry>();
  let pointer = cdOffset;
  try {
    for (let i = 0; i < entryCount; i++) {
      if (pointer + 46 > buf.length || buf.readUInt32LE(pointer) !== 0x02014b50) {
        throw new MatrixImportError('Повреждён central directory ZIP.');
      }
      const method = buf.readUInt16LE(pointer + 10);
      const compSize = buf.readUInt32LE(pointer + 20);
      const uncompSize = buf.readUInt32LE(pointer + 24);
      const nameLen = buf.readUInt16LE(pointer + 28);
      const extraLen = buf.readUInt16LE(pointer + 30);
      const commentLen = buf.readUInt16LE(pointer + 32);
      const localOffset = buf.readUInt32LE(pointer + 42);
      if (uncompSize > MAX_UNCOMPRESSED_ENTRY_BYTES) {
        throw new MatrixImportError('Excel-файл слишком большой после распаковки.');
      }
      const name = buf.toString('utf8', pointer + 46, pointer + 46 + nameLen);
      entries.set(name.replace(/\\/g, '/'), { method, compSize, uncompSize, localOffset });
      pointer += 46 + nameLen + extraLen + commentLen;
    }
  } catch (error) {
    if (error instanceof MatrixImportError) throw error;
    throw new MatrixImportError('Повреждён ZIP-контейнер Excel-файла.');
  }

  return {
    names: [...entries.keys()],
    has(name: string): boolean {
      return entries.has(name);
    },
    read(name: string): string {
      const entry = entries.get(name);
      if (!entry) throw new MatrixImportError(`В Excel-файле нет ${name}.`);
      const localHeader = entry.localOffset;
      if (localHeader + 30 > buf.length || buf.readUInt32LE(localHeader) !== 0x04034b50) {
        throw new MatrixImportError('Повреждён local header ZIP.');
      }
      const nameLen = buf.readUInt16LE(localHeader + 26);
      const extraLen = buf.readUInt16LE(localHeader + 28);
      const dataStart = localHeader + 30 + nameLen + extraLen;
      const dataEnd = dataStart + entry.compSize;
      if (dataEnd > buf.length) throw new MatrixImportError('Повреждены данные Excel-файла.');
      const compressed = buf.subarray(dataStart, dataEnd);
      try {
        if (entry.method === 0) return compressed.toString('utf8');
        if (entry.method === 8) {
          return zlib
            .inflateRawSync(compressed, { maxOutputLength: MAX_UNCOMPRESSED_ENTRY_BYTES })
            .toString('utf8');
        }
      } catch {
        throw new MatrixImportError('Не удалось распаковать Excel-файл.');
      }
      throw new MatrixImportError(`Неподдерживаемый метод сжатия ZIP: ${entry.method}.`);
    },
  };
}

function parseSharedStrings(xml: string): string[] {
  const out: string[] = [];
  const siRe = /<si\b[^>]*>([\s\S]*?)<\/si>/g;
  let match: RegExpExecArray | null;
  while ((match = siRe.exec(xml))) {
    let text = '';
    const tRe = /<t\b[^>]*>([\s\S]*?)<\/t>/g;
    let tMatch: RegExpExecArray | null;
    while ((tMatch = tRe.exec(match[1]))) text += decodeXml(tMatch[1]);
    out.push(text);
  }
  return out;
}

function parseSheetRows(xml: string, sharedStrings: string[]): Map<number, Record<number, string>> {
  const rows = new Map<number, Record<number, string>>();
  const rowRe = /<row\b([^>]*)>([\s\S]*?)<\/row>/g;
  let rowMatch: RegExpExecArray | null;
  while ((rowMatch = rowRe.exec(xml))) {
    const rowNum = Number(getAttr(rowMatch[1], 'r')) || rows.size + 1;
    const cells: Record<number, string> = {};
    const cellRe = /<c\b([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g;
    let cellMatch: RegExpExecArray | null;
    while ((cellMatch = cellRe.exec(rowMatch[2]))) {
      const attrs = cellMatch[1];
      const inner = cellMatch[2] || '';
      const ref = getAttr(attrs, 'r') || '';
      const colMatch = /^([A-Z]+)/.exec(ref);
      if (!colMatch) continue;
      const col = colToIndex(colMatch[1]);
      const type = getAttr(attrs, 't') || '';
      let value = '';
      if (type === 'inlineStr') {
        const tRe = /<t\b[^>]*>([\s\S]*?)<\/t>/g;
        let tMatch: RegExpExecArray | null;
        while ((tMatch = tRe.exec(inner))) value += decodeXml(tMatch[1]);
      } else {
        const vMatch = /<v>([\s\S]*?)<\/v>/.exec(inner);
        if (vMatch) {
          value = decodeXml(vMatch[1]);
          if (type === 's') value = sharedStrings[Number(value)] ?? '';
        } else {
          const tRe = /<t\b[^>]*>([\s\S]*?)<\/t>/g;
          let tMatch: RegExpExecArray | null;
          while ((tMatch = tRe.exec(inner))) value += decodeXml(tMatch[1]);
        }
      }
      cells[col] = value;
    }
    rows.set(rowNum, cells);
  }
  return rows;
}

function readWorkbookSheet(buf: Buffer, sheetName?: string) {
  const zip = readZipEntries(buf);
  const workbookXml = zip.read('xl/workbook.xml');
  const relsXml = zip.has('xl/_rels/workbook.xml.rels') ? zip.read('xl/_rels/workbook.xml.rels') : '';
  const rels = new Map<string, string>();
  const relRe = /<Relationship\b[^>]*>/g;
  let relMatch: RegExpExecArray | null;
  while ((relMatch = relRe.exec(relsXml))) {
    const id = getAttr(relMatch[0], 'Id');
    const target = getAttr(relMatch[0], 'Target');
    if (id && target) rels.set(id, target);
  }

  const sheets: Array<{ name: string; rid: string | null }> = [];
  const sheetRe = /<sheet\b[^>]*>/g;
  let sheetMatch: RegExpExecArray | null;
  while ((sheetMatch = sheetRe.exec(workbookXml))) {
    const name = getAttr(sheetMatch[0], 'name');
    const rid = getAttr(sheetMatch[0], 'r:id') || getAttr(sheetMatch[0], 'id');
    if (name) sheets.push({ name, rid });
  }
  if (!sheets.length) throw new MatrixImportError('В Excel-файле не найдено ни одного листа.');

  let chosen = sheets[0];
  if (sheetName) {
    const found = sheets.find((sheet) => sheet.name === sheetName);
    if (!found) {
      throw new MatrixImportError(
        `Лист «${sheetName}» не найден. Доступны: ${sheets.map((sheet) => sheet.name).join(', ')}.`,
      );
    }
    chosen = found;
  }

  let target = chosen.rid ? rels.get(chosen.rid) : null;
  if (target) {
    target = target.replace(/^\/+/, '');
    if (!target.startsWith('xl/')) target = path.posix.normalize(path.posix.join('xl', target));
  } else {
    target = 'xl/worksheets/sheet1.xml';
  }
  if (!zip.has(target)) throw new MatrixImportError(`Не найден XML выбранного листа: ${target}.`);

  const sharedStrings = zip.has('xl/sharedStrings.xml')
    ? parseSharedStrings(zip.read('xl/sharedStrings.xml'))
    : [];
  return { sheetName: chosen.name, rows: parseSheetRows(zip.read(target), sharedStrings) };
}

function parseXlsxMatrix(buf: Buffer, fileName: string, sheetName?: string): ParsedXlsx {
  const { sheetName: actualSheetName, rows } = readWorkbookSheet(buf, sheetName);
  const rowNums = [...rows.keys()].sort((a, b) => a - b);

  let headerRow = -1;
  let columns:
    | {
        cluster: number;
        name: number;
        id: number;
        description?: number;
        control?: number;
        resources?: number;
        indicator?: number;
        levels: Partial<Record<LevelName, number>>;
      }
    | undefined;

  for (const rowNum of rowNums) {
    const cells = rows.get(rowNum) ?? {};
    const headers = new Map<string, number>();
    for (const [idx, value] of Object.entries(cells)) {
      const key = normalizeKey(value);
      if (key) headers.set(key, Number(idx));
    }
    const nameCol = headers.get('наименование');
    const clusterCol = headers.get('кластер');
    const idCol = headers.get('id');
    const levelCols: Partial<Record<LevelName, number>> = {};
    let hasLevel = false;
    for (const level of LEVEL_ORDER) {
      const col = headers.get(normalizeKey(level));
      if (col !== undefined) {
        levelCols[level] = col;
        hasLevel = true;
      }
    }
    if (nameCol !== undefined && clusterCol !== undefined && idCol !== undefined && hasLevel) {
      headerRow = rowNum;
      columns = {
        cluster: clusterCol,
        name: nameCol,
        id: idCol,
        description: headers.get('описание'),
        control:
          headers.get('контрольно-оценочные средства') ??
          headers.get('контрольно оценочные средства') ??
          headers.get('критерий'),
        resources: headers.get('полезные ресурсы'),
        indicator: headers.get('индикатор'),
        levels: levelCols,
      };
      break;
    }
  }
  if (!columns) {
    throw new MatrixImportError(
      `Не найдена шапка матрицы (нужны колонки Кластер, Наименование, ${LEVEL_ORDER.join('/')}, id). Лист: ${actualSheetName}.`,
    );
  }

  const warnings: string[] = [];
  const items: ParsedItem[] = [];
  let currentCategoryId: number | null = null;
  let currentCluster: string | null = null;

  for (const rowNum of rowNums) {
    if (rowNum <= headerRow) continue;
    const cells = rows.get(rowNum) ?? {};
    const get = (idx: number | undefined): string =>
      idx === undefined ? '' : normalizeText(cells[idx] ?? '');
    const clusterCell = get(columns.cluster);
    const name = get(columns.name);
    const idRaw = get(columns.id);
    const id = Number(idRaw);

    const categoryKey = normalizeKey(clusterCell);
    if (!name && categoryKey && CATEGORY_TO_ID[categoryKey] !== undefined) {
      currentCategoryId = CATEGORY_TO_ID[categoryKey];
      currentCluster = null;
      continue;
    }

    if (!name && !idRaw) continue;
    if (!name) {
      warnings.push(`Строка ${rowNum}: пустое наименование при id=${idRaw}`);
      continue;
    }
    if (!Number.isFinite(id) || id <= 0) {
      warnings.push(`Строка ${rowNum}: нечисловой/пустой id («${idRaw}») у компетенции «${name}»`);
      continue;
    }
    if (clusterCell) currentCluster = clusterCell;
    else if (!currentCluster) warnings.push(`Строка ${rowNum} (${id}): не указан кластер`);

    const levels: CompetenceLevel[] = [];
    for (const level of LEVEL_ORDER) {
      const raw = get(columns.levels[level]);
      if (raw === '') continue;
      const scores = Number(raw.replace(',', '.'));
      if (Number.isFinite(scores) && scores > 0) levels.push({ level, scores });
    }
    if (!levels.length) warnings.push(`Строка ${rowNum} (${id} ${name}): не указаны уровни/баллы`);
    if (currentCategoryId === null) {
      warnings.push(`Строка ${rowNum} (${id} ${name}): не определена категория`);
    }

    items.push({
      id,
      name,
      categoryId: currentCategoryId,
      category: currentCategoryId ? CATEGORY_NAMES[currentCategoryId] : 'Не указана',
      cluster: currentCluster || 'Не указан',
      description: get(columns.description) || null,
      controlEvaluationTools: get(columns.control) || null,
      usefulResources: columns.resources !== undefined ? get(columns.resources) || null : null,
      indicator: get(columns.indicator) || null,
      levels,
      isActual: true,
      isDraft: false,
      expiredAt: null,
    });
  }

  if (!items.length) {
    throw new MatrixImportError('В Excel-матрице не найдено ни одной компетенции.');
  }

  return {
    fileName: path.basename(fileName),
    sha256: crypto.createHash('sha256').update(buf).digest('hex'),
    sheetName: actualSheetName,
    headerRow,
    items,
    warnings,
  };
}

/** Разбирает Excel-матрицу и собирает канонический MatrixSeed с сохранением thresholds. */
export function importMatrixFromXlsx(
  buffer: Buffer,
  options: ImportMatrixXlsxOptions,
): MatrixImportOutcome {
  if (!buffer.length) throw new MatrixImportError('Файл пустой.');
  if (buffer.length > MATRIX_UPLOAD_MAX_BYTES) {
    throw new MatrixImportError('Файл больше 5 МиБ. Загрузите матрицу меньшего размера.');
  }
  const fileName = path.basename(options.fileName.trim() || 'matrix.xlsx');
  const ext = path.extname(fileName).toLowerCase();
  if (ext !== '.xlsx' && ext !== '.xlsm') {
    throw new MatrixImportError('Поддерживаются только файлы Excel (.xlsx или .xlsm).');
  }
  if (buffer[0] !== 0x50 || buffer[1] !== 0x4b) {
    throw new MatrixImportError('Файл не похож на Excel (.xlsx).');
  }

  const parsed = parseXlsxMatrix(buffer, fileName, options.sheetName);
  const importedAt = (options.now ?? new Date()).toISOString();
  const version = options.version?.trim() || importedAt.slice(0, 10);
  const warnings = [...parsed.warnings];
  const seen = new Set<number>();
  const cleanItems: ParsedItem[] = [];

  for (const item of parsed.items) {
    if (seen.has(item.id)) {
      warnings.push(`Дублирующийся id ${item.id}: оставлена первая запись`);
      continue;
    }
    seen.add(item.id);
    cleanItems.push(item);
  }
  for (const item of cleanItems) {
    if (!item.cluster || item.cluster === 'Не указан') {
      warnings.push(`id ${item.id}: не указан кластер`);
    }
    if (item.categoryId === null) warnings.push(`id ${item.id}: неизвестная категория «${item.category}»`);
  }

  const byCategoryId = new Map<number, Map<string, number[]>>();
  for (const item of cleanItems) {
    const categoryId = item.categoryId ?? 0;
    if (!byCategoryId.has(categoryId)) byCategoryId.set(categoryId, new Map());
    const clusters = byCategoryId.get(categoryId)!;
    if (!clusters.has(item.cluster)) clusters.set(item.cluster, []);
    clusters.get(item.cluster)!.push(item.id);
  }

  const categories = [...byCategoryId.entries()]
    .sort((a, b) => a[0] - b[0])
    .map(([id, clusters]) => ({
      id: id || null,
      name: id ? CATEGORY_NAMES[id] : 'Не указана',
      code: id ? CATEGORY_CODE[id] : null,
      clusters: [...clusters.entries()].map(([cluster, ids]) => ({
        key: `${id}:${cluster}`,
        name: cluster,
        competenceIds: ids,
        count: ids.length,
      })),
    }));

  const competencies: MatrixCompetence[] = [...cleanItems]
    .sort((a, b) => a.id - b.id)
    .map((item) => ({
      id: item.id,
      name: item.name,
      category: item.category,
      categoryId: item.categoryId ?? 0,
      clusterTypeId: item.categoryId ?? 0,
      cluster: item.cluster,
      clusterKey: `${item.categoryId ?? 'x'}:${item.cluster}`,
      description: item.description,
      controlEvaluationTools: item.controlEvaluationTools,
      usefulResources: item.usefulResources,
      indicator: item.indicator,
      levels: [...item.levels].sort(
        (a, b) => LEVEL_ORDER.indexOf(a.level) - LEVEL_ORDER.indexOf(b.level),
      ),
      isActual: true,
      isDraft: false,
      expiredAt: null,
    }));

  const byCategory: Record<string, number> = {};
  for (const competence of competencies) {
    byCategory[competence.category] = (byCategory[competence.category] ?? 0) + 1;
  }
  const counts = {
    total: competencies.length,
    actual: competencies.length,
    byCategory,
    clusters: categories.reduce((sum, category) => sum + category.clusters.length, 0),
  };

  const matrix: MatrixSeed = {
    schemaVersion: '1.0.0',
    kind: 'competency_matrix',
    importedAt,
    version,
    source: {
      format: 'xlsx',
      fileName: parsed.fileName,
      sha256: parsed.sha256,
      sheetName: parsed.sheetName,
      headerRow: parsed.headerRow,
    },
    matrix: {
      specialization: options.specialization ?? 'PRG.FRNT',
      specId: options.specId ?? 28,
      levels: LEVEL_ORDER,
      levelIds: LEVEL_IDS,
    },
    counts: {
      ...counts,
      archivedSkipped: 0,
    },
    validation: { ok: warnings.length === 0, warnings },
    categories,
    competencies,
    thresholds: options.thresholds,
  };

  return {
    matrix,
    fileName: parsed.fileName,
    sheetName: parsed.sheetName,
    headerRow: parsed.headerRow,
    importedAt,
    version,
    warnings,
    counts,
  };
}
