#!/usr/bin/env node
'use strict';

/**
 * Импортер матрицы компетенций в канонический seed-формат.
 *
 * Поддерживает:
 *   - .xlsx в формате Competency_matrix_report.xlsx (лист с шапкой
 *     Кластер | Наименование | Описание | Контрольно-оценочные средства | Индикатор | ... | id);
 *   - JSON-выгрузку API /api/competence/find_by_specialization (массив или JSON-строка массива);
 *   - уже канонический matrix.seed.json (для diff).
 *
 * Использование:
 *   node tools/import-matrix.js <file.xlsx|file.json> [--out matrix.seed.json]
 *     [--version YYYY-MM-DD] [--sheet "Имя листа"] [--include-archived]
 *     [--diff-with previous.matrix.seed.json] [--diff-out matrix.diff.md]
 *     [--specialization PRG.FRNT] [--spec-id 28]
 */

const fs = require('fs');
const path = require('path');
const zlib = require('zlib');
const crypto = require('crypto');

const LEVELS = ['Trainee', 'Junior', 'Junior+', 'Middle', 'Middle+', 'Senior'];
const LEVEL_IDS = { Trainee: 7, Junior: 2, 'Junior+': 3, Middle: 4, 'Middle+': 5, Senior: 6 };
const CATEGORY_TO_ID = {
  'основные': 1,
  'дополнительные': 2,
  'эффективность': 3,
  'лидерство': 4,
};
const CATEGORY_CODE = { 1: 'BASIC', 2: 'ADDITIONAL', 3: 'ADDITIONAL', 4: 'NOT_EVALUATED' };
const CATEGORY_NAMES = { 1: 'Основные', 2: 'Дополнительные', 3: 'Эффективность', 4: 'Лидерство' };

function decodeXml(s) {
  return String(s)
    .replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16)))
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(parseInt(n, 10)))
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&amp;/g, '&');
}

function getAttr(tag, name) {
  const re = new RegExp('(?:^|\\s)' + name.replace(/[:]/g, '\\:') + '="([^"]*)"');
  const m = re.exec(tag);
  return m ? decodeXml(m[1]) : null;
}

function colToIndex(col) {
  let n = 0;
  for (const ch of col) n = n * 26 + (ch.charCodeAt(0) - 64);
  return n - 1;
}

function normalizeText(s) {
  return String(s || '')
    .replace(/\u00a0/g, ' ')
    .replace(/\r?\n/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function normalizeKey(s) {
  return normalizeText(s).toLowerCase().replace(/ё/g, 'е');
}

// ---------- Минимальный ZIP-ридер (только для xlsx) ----------

function readZipEntries(buf) {
  let eocd = -1;
  for (let i = buf.length - 22; i >= Math.max(0, buf.length - 65557); i--) {
    if (buf.readUInt32LE(i) === 0x06054b50) {
      eocd = i;
      break;
    }
  }
  if (eocd < 0) throw new Error('Файл не похож на xlsx (не найден ZIP EOCD).');
  const entryCount = buf.readUInt16LE(eocd + 10);
  const cdOffset = buf.readUInt32LE(eocd + 16);
  const entries = new Map();
  let p = cdOffset;
  for (let i = 0; i < entryCount; i++) {
    if (buf.readUInt32LE(p) !== 0x02014b50) throw new Error('Повреждён central directory ZIP.');
    const method = buf.readUInt16LE(p + 10);
    const compSize = buf.readUInt32LE(p + 20);
    const uncompSize = buf.readUInt32LE(p + 24);
    const nameLen = buf.readUInt16LE(p + 28);
    const extraLen = buf.readUInt16LE(p + 30);
    const commentLen = buf.readUInt16LE(p + 32);
    const localOffset = buf.readUInt32LE(p + 42);
    const name = buf.toString('utf8', p + 46, p + 46 + nameLen);
    entries.set(name.replace(/\\/g, '/'), { method, compSize, uncompSize, localOffset });
    p += 46 + nameLen + extraLen + commentLen;
  }
  return {
    names: [...entries.keys()],
    has(name) {
      return entries.has(name);
    },
    read(name) {
      const e = entries.get(name);
      if (!e) throw new Error(`В xlsx нет файла ${name}`);
      const lh = e.localOffset;
      if (buf.readUInt32LE(lh) !== 0x04034b50) throw new Error('Повреждён local header ZIP.');
      const nameLen = buf.readUInt16LE(lh + 26);
      const extraLen = buf.readUInt16LE(lh + 28);
      const dataStart = lh + 30 + nameLen + extraLen;
      const comp = buf.subarray(dataStart, dataStart + e.compSize);
      if (e.method === 0) return comp.toString('utf8');
      if (e.method === 8) return zlib.inflateRawSync(comp).toString('utf8');
      throw new Error(`Неподдерживаемый метод сжатия ZIP: ${e.method}`);
    },
  };
}

function parseSharedStrings(xml) {
  if (!xml) return [];
  const out = [];
  const siRe = /<si\b[^>]*>([\s\S]*?)<\/si>/g;
  let m;
  while ((m = siRe.exec(xml))) {
    let text = '';
    const tRe = /<t\b[^>]*>([\s\S]*?)<\/t>/g;
    let t;
    while ((t = tRe.exec(m[1]))) text += decodeXml(t[1]);
    out.push(text);
  }
  return out;
}

function parseSheetRows(xml, sharedStrings) {
  const rows = new Map();
  const rowRe = /<row\b([^>]*)>([\s\S]*?)<\/row>/g;
  let rm;
  while ((rm = rowRe.exec(xml))) {
    const rowNum = Number(getAttr(rm[1], 'r')) || rows.size + 1;
    const cells = {};
    const cellRe = /<c\b([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g;
    let cm;
    while ((cm = cellRe.exec(rm[2]))) {
      const attrs = cm[1];
      const inner = cm[2] || '';
      const ref = getAttr(attrs, 'r') || '';
      const colMatch = /^([A-Z]+)/.exec(ref);
      if (!colMatch) continue;
      const col = colToIndex(colMatch[1]);
      const type = getAttr(attrs, 't') || '';
      let val = '';
      if (type === 'inlineStr') {
        const tRe = /<t\b[^>]*>([\s\S]*?)<\/t>/g;
        let tm;
        while ((tm = tRe.exec(inner))) val += decodeXml(tm[1]);
      } else {
        const vMatch = /<v>([\s\S]*?)<\/v>/.exec(inner);
        if (vMatch) {
          val = decodeXml(vMatch[1]);
          if (type === 's') val = sharedStrings[Number(val)] ?? '';
        } else {
          const tRe = /<t\b[^>]*>([\s\S]*?)<\/t>/g;
          let tm;
          while ((tm = tRe.exec(inner))) val += decodeXml(tm[1]);
        }
      }
      cells[col] = val;
    }
    rows.set(rowNum, cells);
  }
  return rows;
}

function readWorkbookSheet(buf, opts) {
  const zip = readZipEntries(buf);
  const workbookXml = zip.read('xl/workbook.xml');
  const relsXml = zip.has('xl/_rels/workbook.xml.rels') ? zip.read('xl/_rels/workbook.xml.rels') : '';
  const rels = new Map();
  const relRe = /<Relationship\b[^>]*>/g;
  let rm;
  while ((rm = relRe.exec(relsXml))) {
    const id = getAttr(rm[0], 'Id');
    const target = getAttr(rm[0], 'Target');
    if (id && target) rels.set(id, target);
  }
  const sheets = [];
  const sheetRe = /<sheet\b[^>]*>/g;
  let sm;
  while ((sm = sheetRe.exec(workbookXml))) {
    const name = getAttr(sm[0], 'name');
    const rid = getAttr(sm[0], 'r:id') || getAttr(sm[0], 'id');
    if (name) sheets.push({ name, rid });
  }
  if (!sheets.length) throw new Error('В xlsx не найдено ни одного листа.');
  let chosen = sheets[0];
  if (opts.sheet) {
    const found = sheets.find((s) => s.name === opts.sheet);
    if (!found) throw new Error(`Лист «${opts.sheet}» не найден. Доступны: ${sheets.map((s) => s.name).join(', ')}`);
    chosen = found;
  }
  let target = chosen.rid ? rels.get(chosen.rid) : null;
  if (target) {
    target = target.replace(/^\/+/, '');
    if (!target.startsWith('xl/')) target = path.posix.normalize(path.posix.join('xl', target));
  } else {
    target = 'xl/worksheets/sheet1.xml';
  }
  if (!zip.has(target)) throw new Error(`Не найден XML выбранного листа: ${target}`);
  const sharedStrings = zip.has('xl/sharedStrings.xml') ? parseSharedStrings(zip.read('xl/sharedStrings.xml')) : [];
  const sheetXml = zip.read(target);
  return { sheetName: chosen.name, rows: parseSheetRows(sheetXml, sharedStrings) };
}

// ---------- Разбор XLSX в формате отчета ----------

function parseXlsxMatrix(filePath, opts = {}) {
  const buf = fs.readFileSync(filePath);
  const { sheetName, rows } = readWorkbookSheet(buf, opts);
  const rowNums = [...rows.keys()].sort((a, b) => a - b);

  let headerRowNum = null;
  let cols = null;
  for (const rn of rowNums) {
    const cells = rows.get(rn);
    const headers = new Map();
    for (const [idx, val] of Object.entries(cells)) {
      const key = normalizeKey(val);
      if (key) headers.set(key, Number(idx));
    }
    const nameCol = headers.get('наименование');
    const clusterCol = headers.get('кластер');
    const idCol = headers.get('id');
    const levelCols = {};
    let hasLevel = false;
    for (const ln of LEVELS) {
      if (headers.has(normalizeKey(ln))) {
        levelCols[ln] = headers.get(normalizeKey(ln));
        hasLevel = true;
      }
    }
    if (nameCol !== undefined && clusterCol !== undefined && idCol !== undefined && hasLevel) {
      headerRowNum = rn;
      cols = {
        cluster: clusterCol,
        name: nameCol,
        id: idCol,
        description: headers.get('описание'),
        control: headers.get('контрольно-оценочные средства') ?? headers.get('контрольно оценочные средства') ?? headers.get('критерий'),
        resources: headers.get('полезные ресурсы'),
        indicator: headers.get('индикатор'),
        levels: levelCols,
      };
      break;
    }
  }
  if (!cols) {
    throw new Error(`Не найдена шапка матрицы (нужны колонки Кластер, Наименование, ${LEVELS.join('/')}, id). Лист: ${sheetName}`);
  }

  const warnings = [];
  const items = [];
  let currentCategoryId = null;
  let currentCluster = null;
  const categoryNameByKey = CATEGORY_TO_ID;

  for (const rn of rowNums) {
    if (rn <= headerRowNum) continue;
    const cells = rows.get(rn) || {};
    const get = (idx) => (idx === undefined || idx === null ? '' : normalizeText(cells[idx]));
    const clusterCell = get(cols.cluster);
    const name = get(cols.name);
    const idRaw = get(cols.id);
    const id = Number(idRaw);

    // Строка-заголовок категории: "Основные", "Дополнительные", ...
    const categoryKey = normalizeKey(clusterCell);
    if (!name && categoryKey && categoryNameByKey[categoryKey] !== undefined) {
      currentCategoryId = categoryNameByKey[categoryKey];
      currentCluster = null;
      continue;
    }

    if (!name && !idRaw) continue;
    if (!name) {
      warnings.push(`Строка ${rn}: пустое наименование при id=${idRaw}`);
      continue;
    }
    if (!Number.isFinite(id) || id <= 0) {
      warnings.push(`Строка ${rn}: нечисловой/пустой id («${idRaw}») у компетенции «${name}»`);
      continue;
    }
    if (clusterCell) {
      currentCluster = clusterCell;
    } else if (!currentCluster) {
      warnings.push(`Строка ${rn} (${id}): не указан кластер`);
    }
    const levels = [];
    for (const ln of LEVELS) {
      const raw = get(cols.levels[ln]);
      if (raw === '') continue;
      const num = Number(raw.replace(',', '.'));
      if (Number.isFinite(num) && num > 0) levels.push({ level: ln, scores: num });
    }
    if (!levels.length) warnings.push(`Строка ${rn} (${id} ${name}): не указаны уровни/баллы`);
    if (currentCategoryId === null) {
      warnings.push(`Строка ${rn} (${id} ${name}): не определена категория (Основные/Дополнительные/Эффективность/Лидерство)`);
    }
    items.push({
      sourceRow: rn,
      id,
      name,
      categoryId: currentCategoryId,
      category: currentCategoryId ? CATEGORY_NAMES[currentCategoryId] : 'Не указана',
      cluster: currentCluster || 'Не указан',
      description: get(cols.description) || null,
      controlEvaluationTools: get(cols.control) || null,
      usefulResources: cols.resources !== undefined ? get(cols.resources) || null : null,
      indicator: get(cols.indicator) || null,
      levels,
      isActual: true,
      isDraft: false,
      expiredAt: null,
    });
  }

  return {
    format: 'xlsx',
    fileName: path.basename(filePath),
    sha256: crypto.createHash('sha256').update(buf).digest('hex'),
    sheetName,
    headerRow: headerRowNum,
    items,
    warnings,
  };
}

// ---------- Разбор JSON (API-выгрузка или уже канонический seed) ----------

function parseJsonLoose(text) {
  let val = JSON.parse(text);
  if (typeof val === 'string') val = JSON.parse(val);
  return val;
}

function resolveLevelName(level) {
  if (level.level_name) return level.level_name;
  if (level.level) return level.level;
  if (level.level_id !== undefined && LEVEL_IDS) {
    const found = Object.entries(LEVEL_IDS).find(([, id]) => id === level.level_id);
    return found ? found[0] : `level_${level.level_id}`;
  }
  return null;
}

function parseApiJson(filePath, opts = {}) {
  const text = fs.readFileSync(filePath, 'utf8');
  const parsed = parseJsonLoose(text);
  let arr;
  if (Array.isArray(parsed)) arr = parsed;
  else if (parsed && Array.isArray(parsed.competencies)) arr = parsed.competencies;
  else throw new Error('Неизвестный формат JSON матрицы: ожидается массив компетенций или {competencies: []}.');

  const warnings = [];
  const items = [];
  let archivedSkipped = 0;

  for (const raw of arr) {
    if (!raw || raw.id === undefined) continue;
    // канонический формат
    if (raw.name && raw.cluster && raw.levels && !raw.competence_name) {
      const catId = raw.clusterTypeId ?? CATEGORY_TO_ID[normalizeKey(raw.category)] ?? null;
      items.push({
        id: Number(raw.id),
        name: raw.name,
        categoryId: catId,
        category: raw.category || (catId ? CATEGORY_NAMES[catId] : 'Не указана'),
        cluster: raw.cluster,
        description: raw.description ?? raw.source?.description ?? null,
        controlEvaluationTools: raw.controlEvaluationTools ?? raw.source?.controlEvaluationTools ?? null,
        usefulResources: raw.usefulResources ?? raw.source?.usefulResources ?? null,
        indicator: raw.indicator ?? raw.source?.indicator ?? null,
        levels: (raw.levels || []).map((l) => ({ level: resolveLevelName(l), scores: Number(l.scores) })),
        isActual: raw.isActual !== false,
        isDraft: raw.isDraft === true,
        expiredAt: raw.expiredAt ?? raw.expired_at ?? null,
      });
      continue;
    }
    // формат API specialization
    const isActual = raw.is_actual !== false;
    if (!isActual && !opts.includeArchived) {
      archivedSkipped++;
      continue;
    }
    const catName = raw.cluster_type?.cluster_type || null;
    const catId = raw.cluster_type?.id ?? CATEGORY_TO_ID[normalizeKey(catName)] ?? null;
    const levels = (raw.levels || [])
      .map((l) => ({ level: resolveLevelName(l), scores: Number(l.scores) }))
      .filter((l) => l.level && Number.isFinite(l.scores));
    items.push({
      id: Number(raw.id),
      name: raw.competence_name || raw.name,
      categoryId: catId,
      category: catName || (catId ? CATEGORY_NAMES[catId] : 'Не указана'),
      cluster: raw.cluster?.cluster_name || raw.cluster || 'Не указан',
      description: raw.description ?? null,
      controlEvaluationTools: raw.check ?? null,
      usefulResources: raw.artifacts ?? null,
      indicator: raw.indicator ?? null,
      levels,
      isActual,
      isDraft: raw.is_draft === true,
      expiredAt: raw.expired_at ?? null,
    });
    if (!levels.length) warnings.push(`id ${raw.id}: не указаны уровни/баллы`);
  }

  return {
    format: 'json-api',
    fileName: path.basename(filePath),
    sha256: crypto.createHash('sha256').update(text).digest('hex'),
    sheetName: null,
    headerRow: null,
    items,
    warnings,
    archivedSkipped,
  };
}

// ---------- Канонизация ----------

function buildCanonical(parsed, opts = {}) {
  const importedAt = new Date().toISOString();
  const warnings = [...(parsed.warnings || [])];
  const seen = new Set();
  const cleanItems = [];
  for (const it of parsed.items) {
    if (seen.has(it.id)) warnings.push(`Дублирующийся id ${it.id}: оставлена первая запись`);
    else {
      seen.add(it.id);
      cleanItems.push(it);
    }
  }
  for (const it of cleanItems) {
    if (!it.name) warnings.push(`id ${it.id}: пустое наименование`);
    if (!it.cluster || it.cluster === 'Не указан') warnings.push(`id ${it.id}: не указан кластер`);
    if (it.categoryId === null) warnings.push(`id ${it.id}: неизвестная категория «${it.category}»`);
  }

  const byCategoryId = new Map();
  for (const it of cleanItems) {
    const cid = it.categoryId ?? 0;
    if (!byCategoryId.has(cid)) byCategoryId.set(cid, new Map());
    const clusters = byCategoryId.get(cid);
    if (!clusters.has(it.cluster)) clusters.set(it.cluster, []);
    clusters.get(it.cluster).push(it.id);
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

  const sorted = [...cleanItems].sort((a, b) => a.id - b.id);
  const competencies = sorted.map((it) => ({
    id: it.id,
    name: it.name,
    category: it.category,
    categoryId: it.categoryId,
    clusterTypeId: it.categoryId,
    cluster: it.cluster,
    clusterKey: `${it.categoryId ?? 'x'}:${it.cluster}`,
    description: it.description,
    controlEvaluationTools: it.controlEvaluationTools,
    usefulResources: it.usefulResources,
    indicator: it.indicator,
    levels: [...it.levels].sort((a, b) => LEVELS.indexOf(a.level) - LEVELS.indexOf(b.level)),
    isActual: it.isActual !== false,
    isDraft: it.isDraft === true,
    expiredAt: it.expiredAt ?? null,
  }));

  const byCategory = {};
  for (const c of competencies) byCategory[c.category] = (byCategory[c.category] || 0) + 1;

  return {
    schemaVersion: '1.0.0',
    kind: 'competency_matrix',
    importedAt,
    version: opts.version || importedAt.slice(0, 10),
    source: {
      format: parsed.format,
      fileName: parsed.fileName,
      sha256: parsed.sha256,
      sheetName: parsed.sheetName,
      headerRow: parsed.headerRow,
    },
    matrix: {
      specialization: opts.specialization || 'PRG.FRNT',
      specId: opts.specId !== undefined ? Number(opts.specId) : 28,
      levels: LEVELS,
      levelIds: LEVEL_IDS,
    },
    counts: {
      total: competencies.length,
      actual: competencies.filter((c) => c.isActual).length,
      archivedSkipped: parsed.archivedSkipped || 0,
      byCategory,
      clusters: categories.reduce((a, c) => a + c.clusters.length, 0),
    },
    validation: {
      ok: warnings.length === 0,
      warnings,
    },
    categories,
    competencies,
  };
}

function importMatrixFile(filePath, opts = {}) {
  if (!fs.existsSync(filePath)) throw new Error(`Файл не найден: ${filePath}`);
  const ext = path.extname(filePath).toLowerCase();
  let parsed;
  if (ext === '.xlsx' || ext === '.xlsm') parsed = parseXlsxMatrix(filePath, opts);
  else parsed = parseApiJson(filePath, opts);
  return buildCanonical(parsed, opts);
}

// ---------- Diff двух канонических матриц ----------

function levelsToMap(levels) {
  const m = {};
  for (const l of levels || []) m[resolveLevelName(l)] = Number(l.scores);
  return m;
}

function diffMatrices(oldM, newM) {
  const oldById = new Map((oldM.competencies || []).map((c) => [Number(c.id), c]));
  const newById = new Map((newM.competencies || []).map((c) => [Number(c.id), c]));
  const added = [];
  const removed = [];
  const changed = [];
  for (const [id, nc] of newById) {
    const oc = oldById.get(id);
    if (!oc) {
      added.push(nc);
      continue;
    }
    const fields = [];
    const cmp = (field, label) => {
      const a = oc[field] ?? null;
      const b = nc[field] ?? null;
      if (JSON.stringify(a) !== JSON.stringify(b)) fields.push({ field: label, before: a, after: b });
    };
    cmp('name', 'Наименование');
    cmp('category', 'Категория');
    cmp('cluster', 'Кластер');
    cmp('description', 'Описание');
    cmp('controlEvaluationTools', 'Контрольно-оценочные средства');
    cmp('indicator', 'Индикатор');
    cmp('usefulResources', 'Полезные ресурсы');
    const lo = levelsToMap(oc.levels);
    const ln = levelsToMap(nc.levels);
    if (JSON.stringify(lo) !== JSON.stringify(ln)) fields.push({ field: 'Уровни и баллы', before: lo, after: ln });
    if (fields.length) changed.push({ id, name: nc.name, oldName: oc.name, fields });
  }
  for (const [id, oc] of oldById) if (!newById.has(id)) removed.push(oc);
  return { added, removed, changed, oldCount: oldById.size, newCount: newById.size };
}

function formatDiffMarkdown(diff, meta = {}) {
  const out = [];
  out.push('# Diff матрицы компетенций');
  out.push('');
  out.push(`- Сформировано: ${new Date().toISOString()}`);
  if (meta.oldFile) out.push(`- Предыдущая матрица: \`${meta.oldFile}\``);
  if (meta.newFile) out.push(`- Новая матрица: \`${meta.newFile}\` (version ${meta.version || '—'})`);
  out.push(`- Было компетенций: ${diff.oldCount}; стало: ${diff.newCount}`);
  out.push(`- Добавлено: ${diff.added.length}; удалено: ${diff.removed.length}; изменено: ${diff.changed.length}`);
  out.push('');
  out.push('## Добавленные');
  if (!diff.added.length) out.push('- нет');
  for (const c of diff.added) out.push(`- ${c.id} — ${c.name} (${c.category} / ${c.cluster})`);
  out.push('');
  out.push('## Удалённые');
  if (!diff.removed.length) out.push('- нет');
  for (const c of diff.removed) out.push(`- ${c.id} — ${c.name} (${c.category} / ${c.cluster})`);
  out.push('');
  out.push('## Изменённые');
  if (!diff.changed.length) out.push('- нет');
  for (const c of diff.changed) {
    out.push(`### ${c.id} — ${c.name}${c.oldName !== c.name ? ` (было: ${c.oldName})` : ''}`);
    for (const f of c.fields) {
      out.push(`- **${f.field}:**`);
      out.push(`  - было: \`${typeof f.before === 'string' ? f.before : JSON.stringify(f.before)}\``);
      out.push(`  - стало: \`${typeof f.after === 'string' ? f.after : JSON.stringify(f.after)}\``);
    }
    out.push('');
  }
  return out.join('\n');
}

// ---------- CLI ----------

function parseArgs(argv) {
  const opts = { _: [] };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--help' || a === '-h') opts.help = true;
    else if (a === '--include-archived') opts.includeArchived = true;
    else if (a === '--out') opts.out = argv[++i];
    else if (a === '--version') opts.version = argv[++i];
    else if (a === '--sheet') opts.sheet = argv[++i];
    else if (a === '--diff-with') opts.diffWith = argv[++i];
    else if (a === '--diff-out') opts.diffOut = argv[++i];
    else if (a === '--specialization') opts.specialization = argv[++i];
    else if (a === '--spec-id') opts.specId = argv[++i];
    else if (!a.startsWith('--')) opts._.push(a);
    else throw new Error(`Неизвестный аргумент: ${a}`);
  }
  return opts;
}

function usage() {
  return [
    'Импорт матрицы компетенций в канонический вид.',
    '',
    'Использование:',
    '  node tools/import-matrix.js <matrix.xlsx | specialization.json> [опции]',
    '',
    'Опции:',
    '  --out <path>             Куда сохранить каноническую матрицу (по умолчанию matrix.seed.json)',
    '  --version <label>        Версия/дата матрицы (по умолчанию дата импорта)',
    '  --sheet <name>           Имя листа xlsx (по умолчанию первый лист)',
    '  --include-archived       Для JSON API: включить is_actual=false',
    '  --diff-with <path>       Сравнить новую матрицу с предыдущей канонической',
    '  --diff-out <path>        Сохранить Markdown-отчёт diff',
    '  --specialization <name>  Специализация (по умолчанию PRG.FRNT)',
    '  --spec-id <n>            spec_id (по умолчанию 28)',
  ].join('\n');
}

function main() {
  let opts;
  try {
    opts = parseArgs(process.argv.slice(2));
  } catch (e) {
    console.error(e.message);
    console.error(usage());
    process.exit(2);
  }
  if (opts.help || !opts._.length) {
    console.log(usage());
    process.exit(opts.help ? 0 : 1);
  }
  const input = opts._[0];
  const outPath = opts.out || 'matrix.seed.json';
  try {
    const matrix = importMatrixFile(input, opts);
    fs.writeFileSync(outPath, JSON.stringify(matrix, null, 2) + '\n', 'utf8');
    console.log(`Импортировано: ${matrix.counts.total} компетенций (${matrix.counts.byCategory && Object.entries(matrix.counts.byCategory).map(([k, v]) => `${k}: ${v}`).join(', ')})`);
    console.log(`Формат источника: ${matrix.source.format}; файл: ${matrix.source.fileName}${matrix.source.sheetName ? `; лист: ${matrix.source.sheetName}` : ''}`);
    console.log(`Канонический seed: ${outPath}`);
    if (matrix.validation.warnings.length) {
      console.log(`Предупреждений: ${matrix.validation.warnings.length}`);
      for (const w of matrix.validation.warnings.slice(0, 30)) console.log(`  - ${w}`);
      if (matrix.validation.warnings.length > 30) console.log(`  ... ещё ${matrix.validation.warnings.length - 30}`);
    } else {
      console.log('Валидация: OK, предупреждений нет.');
    }
    if (opts.diffWith) {
      const oldRaw = parseJsonLoose(fs.readFileSync(opts.diffWith, 'utf8'));
      const diff = diffMatrices(oldRaw, matrix);
      console.log(`Diff с ${opts.diffWith}: добавлено ${diff.added.length}, удалено ${diff.removed.length}, изменено ${diff.changed.length}`);
      const md = formatDiffMarkdown(diff, {
        oldFile: opts.diffWith,
        newFile: input,
        version: matrix.version,
      });
      if (opts.diffOut) {
        fs.writeFileSync(opts.diffOut, md + '\n', 'utf8');
        console.log(`Diff-отчёт: ${opts.diffOut}`);
      } else {
        console.log('');
        console.log(md);
      }
    }
  } catch (e) {
    console.error('Ошибка импорта:', e.message);
    process.exit(1);
  }
}

if (require.main === module) main();

module.exports = {
  LEVELS,
  importMatrixFile,
  parseXlsxMatrix,
  parseApiJson,
  buildCanonical,
  diffMatrices,
  formatDiffMarkdown,
};
