import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import type { FastifyInstance } from 'fastify';
import { afterEach, describe, expect, it } from 'vitest';
import { MatrixImportError, importMatrixFromXlsx } from '../src/core/matrix/importExcel.js';
import { loadMatrixSeed } from '../src/core/matrix/index.js';
import { createApp, type ServerConfig } from '../src/server/index.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const fixtures = path.join(root, 'tests', 'fixtures');
const baseMatrixPath = path.join(root, 'matrix.seed.json');
const XLSX_CONTENT_TYPE = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';

const tempDirs: string[] = [];
const apps: FastifyInstance[] = [];

afterEach(async () => {
  for (const app of apps.splice(0)) await app.close();
  for (const dir of tempDirs.splice(0)) fs.rmSync(dir, { recursive: true, force: true });
});

const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let i = 0; i < 256; i++) {
    let value = i;
    for (let bit = 0; bit < 8; bit++) {
      value = (value & 1) === 1 ? 0xedb88320 ^ (value >>> 1) : value >>> 1;
    }
    table[i] = value >>> 0;
  }
  return table;
})();

function crc32(buffer: Buffer): number {
  let crc = 0xffffffff;
  for (const byte of buffer) crc = CRC_TABLE[(crc ^ byte) & 0xff] ^ (crc >>> 8);
  return (crc ^ 0xffffffff) >>> 0;
}

function zipStored(files: Record<string, string>): Buffer {
  const chunks: Buffer[] = [];
  const central: Buffer[] = [];
  let offset = 0;

  for (const [name, content] of Object.entries(files)) {
    const nameBuffer = Buffer.from(name, 'utf8');
    const data = Buffer.from(content, 'utf8');
    const checksum = crc32(data);

    const local = Buffer.alloc(30);
    local.writeUInt32LE(0x04034b50, 0);
    local.writeUInt16LE(20, 4);
    local.writeUInt16LE(0x0800, 6);
    local.writeUInt16LE(0, 8);
    local.writeUInt32LE(checksum, 14);
    local.writeUInt32LE(data.length, 18);
    local.writeUInt32LE(data.length, 22);
    local.writeUInt16LE(nameBuffer.length, 26);
    chunks.push(local, nameBuffer, data);

    const directory = Buffer.alloc(46);
    directory.writeUInt32LE(0x02014b50, 0);
    directory.writeUInt16LE(20, 4);
    directory.writeUInt16LE(20, 6);
    directory.writeUInt16LE(0x0800, 8);
    directory.writeUInt16LE(0, 10);
    directory.writeUInt32LE(checksum, 16);
    directory.writeUInt32LE(data.length, 20);
    directory.writeUInt32LE(data.length, 24);
    directory.writeUInt16LE(nameBuffer.length, 28);
    directory.writeUInt32LE(offset, 42);
    central.push(directory, nameBuffer);

    offset += local.length + nameBuffer.length + data.length;
  }

  const centralBuffer = Buffer.concat(central);
  const eocd = Buffer.alloc(22);
  eocd.writeUInt32LE(0x06054b50, 0);
  eocd.writeUInt16LE(Object.keys(files).length, 8);
  eocd.writeUInt16LE(Object.keys(files).length, 10);
  eocd.writeUInt32LE(centralBuffer.length, 12);
  eocd.writeUInt32LE(offset, 16);
  return Buffer.concat([...chunks, centralBuffer, eocd]);
}

function columnName(index: number): string {
  let name = '';
  let value = index + 1;
  while (value > 0) {
    const remainder = (value - 1) % 26;
    name = String.fromCharCode(65 + remainder) + name;
    value = Math.floor((value - 1) / 26);
  }
  return name;
}

function escapeXml(value: string): string {
  return value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

function buildXlsx(rows: string[][]): Buffer {
  const sheetRows = rows
    .map((row, rowIndex) => {
      const cells = row
        .map((value, colIndex) => {
          if (!value) return '';
          return `<c r="${columnName(colIndex)}${rowIndex + 1}" t="inlineStr"><is><t>${escapeXml(value)}</t></is></c>`;
        })
        .join('');
      return `<row r="${rowIndex + 1}">${cells}</row>`;
    })
    .join('');
  const worksheet = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetData>${sheetRows}</sheetData></worksheet>`;
  const workbook = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets><sheet name="Матрица" sheetId="1" r:id="rId1"/></sheets></workbook>`;
  return zipStored({
    'xl/workbook.xml': workbook,
    'xl/worksheets/sheet1.xml': worksheet,
  });
}

function sampleMatrixXlsx(): Buffer {
  return buildXlsx([
    ['Кластер', 'Наименование', 'Описание', 'Trainee', 'Junior', 'id'],
    ['Основные'],
    ['JS', 'Компетенция A', 'Описание A', '1', '2', '100'],
    ['', 'Компетенция B', '', '1', '', '101'],
    ['Дополнительные'],
    ['React', 'Компетенция C', '', '2', '', '102'],
  ]);
}

function makeTempDir(): string {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'sma-matrix-import-'));
  tempDirs.push(dir);
  return dir;
}

function makeConfig(dataDir: string, matrixPath: string): ServerConfig {
  return {
    host: '127.0.0.1',
    port: 3000,
    logLevel: 'silent',
    dataDir,
    matrixPath,
    criteriaPath: path.join(root, 'criteria.seed.json'),
    resourcesPath: path.join(root, 'resources.seed.json'),
    skillMatrixApiUrl: 'http://127.0.0.1:1/api',
    now: '2026-12-20T00:00:00.000Z',
  };
}

describe('matrix Excel import', () => {
  it('разбирает xlsx в каноническую матрицу и сохраняет thresholds', () => {
    const thresholds = loadMatrixSeed(baseMatrixPath).thresholds;
    const outcome = importMatrixFromXlsx(sampleMatrixXlsx(), {
      fileName: 'matrix.xlsx',
      thresholds,
      now: new Date('2026-12-20T00:00:00.000Z'),
    });

    expect(outcome.version).toBe('2026-12-20');
    expect(outcome.sheetName).toBe('Матрица');
    expect(outcome.counts).toEqual({
      total: 3,
      actual: 3,
      byCategory: { Основные: 2, Дополнительные: 1 },
      clusters: 2,
    });
    expect(outcome.matrix.thresholds).toEqual(thresholds);
    expect(outcome.matrix.competencies.find((item) => item.id === 100)).toMatchObject({
      name: 'Компетенция A',
      category: 'Основные',
      cluster: 'JS',
      levels: [
        { level: 'Trainee', scores: 1 },
        { level: 'Junior', scores: 2 },
      ],
    });
  });

  it('отклоняет файл с неподходящим расширением или содержимым', () => {
    const thresholds = loadMatrixSeed(baseMatrixPath).thresholds;
    expect(() =>
      importMatrixFromXlsx(Buffer.from('not an xlsx'), {
        fileName: 'matrix.txt',
        thresholds,
      }),
    ).toThrow(MatrixImportError);
    expect(() =>
      importMatrixFromXlsx(Buffer.from('not an xlsx'), {
        fileName: 'matrix.xlsx',
        thresholds,
      }),
    ).toThrow(MatrixImportError);
  });

  it('загружает матрицу через API, атомарно обновляет файл и отдаёт прогресс', async () => {
    const dir = makeTempDir();
    const matrixPath = path.join(dir, 'matrix.seed.json');
    fs.copyFileSync(baseMatrixPath, matrixPath);
    fs.copyFileSync(path.join(fixtures, 'profile.seed.json'), path.join(dir, 'profile.seed.json'));
    fs.copyFileSync(path.join(fixtures, 'goal.seed.json'), path.join(dir, 'goal.seed.json'));
    const originalThresholds = loadMatrixSeed(matrixPath).thresholds;

    const app = createApp(makeConfig(dir, matrixPath), { logger: false });
    apps.push(app);

    const upload = await app.inject({
      method: 'POST',
      url: '/api/skill-matrix/matrix/import?fileName=matrix.xlsx',
      headers: { 'content-type': XLSX_CONTENT_TYPE },
      payload: sampleMatrixXlsx(),
    });
    expect(upload.statusCode).toBe(200);
    expect(upload.json()).toMatchObject({
      fileName: 'matrix.xlsx',
      sheetName: 'Матрица',
      version: '2026-12-20',
      counts: { total: 3, actual: 3 },
      warnings: [],
    });

    const saved = loadMatrixSeed(matrixPath);
    expect(saved.competencies).toHaveLength(3);
    expect(saved.source).toMatchObject({ format: 'xlsx', fileName: 'matrix.xlsx' });
    expect(saved.thresholds).toEqual(originalThresholds);

    const progress = await app.inject({ method: 'GET', url: '/api/progress' });
    expect(progress.statusCode).toBe(200);

    const invalid = await app.inject({
      method: 'POST',
      url: '/api/skill-matrix/matrix/import?fileName=bad.xlsx',
      headers: { 'content-type': XLSX_CONTENT_TYPE },
      payload: Buffer.from('not an xlsx'),
    });
    expect(invalid.statusCode).toBe(400);
    expect((invalid.json() as { error: { code: string } }).error.code).toBe('BAD_REQUEST');
  });
});
