// Import (Settings › Import, page ••• › Import, slash /import /csv /pdf …): uploaded files → pages / databases.
//   importFiles { spaceId, parent: { kind: 'private' } | { kind: 'page', pageId, afterBlockId? }, files: [{ name, url }],
//                 csvTypes?: { [columnIndex]: propertyType | 'skip' } }
//     → { pageIds: string[], pages: number, databases: number }
//   previewCsv { url, blockId? }  → columns (name, inferred type, samples) + the target database's properties
//   mergeCsv { blockId, url, mapping?: { [columnIndex]: propertyId | 'new' | 'skip' } }   "Merge with CSV" :
//   (third-party tiles import those apps' export files: Evernote .enex, Trello .json, Asana/Jira/Monday CSV or Excel,
//    Confluence HTML ZIP, Quip/Google Docs .docx/.html, Workflowy .opml/.txt)
//     rows are added to an existing database (columns matched to properties by name; unmatched become Text)
// Supported: Text & Markdown (.md .markdown .txt), CSV / TSV / Excel (.xlsx) → full-page database, HTML (.html .htm),
// Word (.docx), PDF (text layer), OPML outlines, ZIP (the export tree of Markdown/HTML/CSV + images, and any of
// the formats above inside it). Limits : 5 MB per file on Free, 50 MB on paid plans (PDF 20 MB); 120 files
// per 12 hours per user.
import { compactId, newId } from '#shared/ids.ts';
import type { Operation } from '#shared/ops.ts';
import { roleAtLeast } from '#shared/permissions.ts';
import type { BaseRecord, BlockRecord, CollectionRecord, PropertyType, RecordMap, SpaceRecord, SpaceViewRecord, Table, UserRootRecord, UserSettingsRecord } from '#shared/records.ts';
import { db, getRecord, lockRecords, putRecord, tx, withoutRequestCache } from '../../db.ts';
import { ApiError, type Ctx } from '../handlers.ts';
import { RecordMapBuilder, applyTransactions, blockRole } from '../../records.ts';
import { OpsBuilder, encodeRowValue, shortPropId, type Spec } from '../../content/spec.ts';
import { parseMarkdown } from '../../content/markdown.ts';
import { parseHtml } from '../../content/html.ts';
import { CSV_COLUMN_TYPES, csvToDb, inferColumnType, parseCsv, parseDateCell, rowsToDb, withSingleDateCalendar } from '../../content/csv.ts';
import { readZip, type ZipEntry } from '../../content/zip.ts';
import { fileIdFromUrl, fileRow, readFileContent, readStoredFile, storeFile, mimeFor } from '../../content/files.ts';
import { docxToSpecs } from '../../content/docx.ts';
import { pdfToSpecs } from '../../content/pdf.ts';
import { opmlToSpecs, tsvToRows, xlsxToRows } from '../../content/sheets.ts';
import { enexToDb, trelloToDb } from '../../content/apps.ts';
import { hit, RateLimitError } from '../../ratelimit.ts';
import { assembleLectureImport, buildLectureResponse, LECTURE_RESPONSE_BUDGET, responseBytes, type AssembleFileError } from '../../content/lectureImport/assemble.ts';
import type { ExistingRow } from '../../content/lectureImport/dedupe.ts';
import { parseLectureDate } from '../../content/lectureImport/lectureDates.ts';
import { issuePreviewToken, PREVIEW_KEY_MIN_BYTES, sha256Hex, verifyPreviewToken, type PreviewIntent, type PreviewStructure } from '../../content/lectureImport/previewToken.ts';
import { encodeDate } from '#shared/database/values.ts';
import { formatNumber } from '#shared/database/numbers.ts';
import { visibleRows } from '../../ai/visibility.ts';
import type { DateValue, RichText } from '#shared/richtext.ts';
import { ZIP_IMAGE_EXT, ZIP_IMPORT_LIMITS, ZIP_PAGE_EXT, normalizeZipName, slashZipName, zipNameHidden, zipNameSkipped, zipPathTooLong } from '#shared/zipPath.ts';

type Handler = (ctx: Ctx, body: any) => any;

// 이식판 2026-11-19(WS-20261119-02): 큰 ZIP 가져오기 작업(플랜 docs/PLAN_20261119_LARGE_ZIP_IMPORT.md §9).
// 50MiB를 넘는 ZIP은 브라우저가 그림을 하나씩 Storage로 올리고(src/server/fileStorage.ts importJobStep), 여기에는
// 글 파일 묶음(작은 ZIP)과 「ZIP 안 경로 → 올린 파일 id」 표만 온다. 작업 줄과 files.import_job_id로
// 「이 작업에서 이 회원이 올린 파일」만 쓰이게 한다. state: open → done → closed, 또는 cancelled.
db.exec(`
CREATE TABLE IF NOT EXISTS import_jobs (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  space_id TEXT NOT NULL,
  state TEXT NOT NULL,
  declared_files INTEGER NOT NULL,
  declared_bytes INTEGER NOT NULL,
  files INTEGER NOT NULL DEFAULT 0,
  bytes INTEGER NOT NULL DEFAULT 0,
  created_time INTEGER NOT NULL,
  result TEXT
);
CREATE INDEX IF NOT EXISTS import_jobs_user ON import_jobs (user_id, state);
`);
// 한 회원에 열린(open) 작업은 하나 — 동시에 두 번 시작해도 DB가 두 번째를 막는다(부분 고유 색인)
db.exec("CREATE UNIQUE INDEX IF NOT EXISTS import_jobs_one_open ON import_jobs (user_id) WHERE state = 'open'");
try {
  db.exec('ALTER TABLE files ADD COLUMN import_job_id TEXT');
} catch {
  /* column exists */
}
db.exec('CREATE INDEX IF NOT EXISTS files_import_job ON files (import_job_id)');
// 글 파일 묶음(ZIP)도 그 작업에서 올린 파일 하나로 묶는다 — 가져오기는 이 id만 글 묶음으로 받는다
try {
  db.exec('ALTER TABLE import_jobs ADD COLUMN pages_file_id TEXT');
} catch {
  /* column exists */
}
const JOB_TTL_MS = 24 * 3_600_000;

const MAX_FILES = 20;
const MAX_BLOCKS = 20_000;
/** 2026-11-19(WS-20261119-03): importFiles 응답에 바뀐 레코드를 모두 싣는 상한. 이보다 많이 바뀌면 뿌리 페이지 범위만 싣는다.
 *  (문서가 많은 ZIP에서 응답이 수 MB가 되어 서버리스 응답 한도를 넘는다 — 201쪽·약 4,800블록에서 3.6MB 측정) */
const FULL_RECORD_MAP_MAX = 1000;
/** 2026-11-19(WS-20261119-03 응답 바이트): importFiles 응답 본문(UTF-8 JSON 전체 — 봉투·포인터 목록 포함)의 상한.
 *  서버리스 응답 한도는 4.5MB다. 개수 기준(FULL_RECORD_MAP_MAX)만으로는 레코드가 큰 가져오기를 막지 못한다. */
export const IMPORT_RESPONSE_BUDGET = 3_000_000;
const jsonBytes = (v: unknown) => Buffer.byteLength(JSON.stringify(v));

type ImportChange = { table: Table; record: BaseRecord };
export type ImportPointer = { table: string; id: string };

/**
 * importFiles 응답 본문을 만든다. 저장은 이미 끝난 뒤이며, 여기서는 화면에 무엇을 실어 보낼지만 정한다(어느 단계든 DB에는 전부 있다).
 *  1) 전체: 바뀐 레코드가 FULL_RECORD_MAP_MAX 이하이고 본문이 예산 이하 — 예전 그대로 모두 싣는다.
 *  2) partial: 화면이 바로 쓰는 것만 — 블록이 아닌 레코드(사이드바 목록 등), 넣은 자리의 부모, 뿌리 페이지, 뿌리의 컬렉션·보기.
 *     나머지 본문은 화면이 페이지를 열 때 loadPage·getSidebarChildren으로 읽는다.
 *  3) partial도 예산을 넘으면: 위 순서대로 들어가는 것만 싣고, 못 실은 레코드는 버리지 않고 `pending` 포인터로 돌려준다
 *     (화면이 fetchRecords로 따로 받는다). 불변식: partial 집합의 레코드는 recordMap 또는 pending 중 정확히 한 곳에 있다.
 *     포인터 목록조차 예산을 넘으면 들어가는 만큼만 싣고 남은 수를 `pendingOmitted`로 알린다(화면은 새로 고침을 안내).
 * 크기는 어림(실제 직렬화보다 작지 않게 잡은 상한)으로 쌓아 가므로 본문은 예산을 넘지 않는다. 같은 입력이면 결과가 같다.
 */
export function buildImportResponse<B extends { pageIds: string[] }>(uid: string, base: B, changes: ImportChange[], target: { table: string; id: string }, budget = IMPORT_RESPONSE_BUDGET) {
  if (changes.length <= FULL_RECORD_MAP_MAX) {
    const rm = new RecordMapBuilder(uid);
    for (const ch of changes) rm.add(ch.table, ch.record);
    const body = { ...base, recordMap: rm.map };
    if (jsonBytes(body) <= budget) return body;
  }
  const rootAt = new Map(base.pageIds.map((id, i) => [id, i] as const));
  const collections = new Set<string>();
  const views = new Set<string>();
  for (const ch of changes) {
    if (ch.table !== 'block' || !rootAt.has(ch.record.id)) continue;
    const b = ch.record as BlockRecord;
    if (b.collection_id) collections.add(b.collection_id);
    for (const v of b.view_ids ?? []) views.add(v);
  }
  // 순위: 0 블록이 아닌 레코드 → 1 넣은 자리의 부모 → 2 뿌리(가져온 순서) → 3 뿌리의 컬렉션 → 4 그 보기. -1은 싣지 않는 본문
  const rank = (ch: ImportChange) => {
    if (ch.table === 'block') return target.table === 'block' && ch.record.id === target.id ? 1 : rootAt.has(ch.record.id) ? 2 : -1;
    if (ch.table === 'collection') return collections.has(ch.record.id) ? 3 : -1;
    if (ch.table === 'collection_view') return views.has(ch.record.id) ? 4 : -1;
    return 0;
  };
  const all = new RecordMapBuilder(uid);
  const items: { table: Table; id: string; entry: unknown; record: number; pointer: number }[] = [];
  changes
    .map((ch, i) => ({ ch, i, r: rank(ch) }))
    .filter((x) => x.r >= 0)
    .sort((a, b) => a.r - b.r || (a.r === 2 ? rootAt.get(a.ch.record.id)! - rootAt.get(b.ch.record.id)! : a.i - b.i))
    .forEach(({ ch }) => {
      all.add(ch.table, ch.record);
      const entry = (all.map as any)[ch.table]?.[ch.record.id];
      if (!entry) return; // 이 사용자가 볼 수 없는 레코드는 예전에도 싣지 않았다
      items.push({ table: ch.table, id: ch.record.id, entry, record: jsonBytes(ch.record.id) + jsonBytes(entry) + 2, pointer: jsonBytes({ table: ch.table, id: ch.record.id }) + 1 });
    });
  const map: RecordMap = { __version__: 3 };
  const pending: ImportPointer[] = [];
  // 고정 비용: 모든 선택 칸이 다 붙은 빈 본문 + 표 이름 칸
  let used = jsonBytes({ ...base, recordMap: map, partial: true, pending: [], pendingOmitted: 2 ** 31 });
  for (const t of new Set(items.map((x) => x.table))) used += jsonBytes(t) + 4;
  const pointers = items.reduce((n, x) => n + x.pointer, 0);
  if (used + pointers > budget) {
    // 포인터 목록만으로도 넘는다: 들어가는 만큼만(순서대로) 싣고 나머지는 수만 알린다
    let omitted = 0;
    for (const x of items) {
      if (!omitted && used + x.pointer <= budget) {
        pending.push({ table: x.table, id: x.id });
        used += x.pointer;
      } else omitted++;
    }
    return { ...base, recordMap: map, partial: true as const, pending, pendingOmitted: omitted };
  }
  used += pointers;
  for (const x of items) {
    if (used - x.pointer + x.record <= budget) {
      ((map as any)[x.table] ??= {})[x.id] = x.entry;
      used += x.record - x.pointer;
    } else pending.push({ table: x.table, id: x.id });
  }
  return { ...base, recordMap: map, partial: true as const, ...(pending.length ? { pending } : {}) };
}
const PAGE_EXT = ZIP_PAGE_EXT;
/** File types importFiles accepts directly (ZIP aside): + Evernote .enex and Trello board .json exports. */
export const IMPORT_EXT = /\.(md|markdown|txt|csv|tsv|html?|docx|pdf|xlsx|opml|enex|json)$/i;
const MB = 1024 * 1024;
const IMAGE_EXT = ZIP_IMAGE_EXT;

function requireUser(ctx: Ctx): string {
  if (!ctx.userId) throw new ApiError('Unauthorized', 401);
  return ctx.userId;
}

function spaceViewOf(userId: string, spaceId: string): SpaceViewRecord | undefined {
  const root = getRecord<UserRootRecord>('user_root', userId);
  for (const id of root?.space_views ?? []) {
    const sv = getRecord<SpaceViewRecord>('space_view', id);
    if (sv?.space_id === spaceId && sv.alive !== false) return sv;
  }
  return undefined;
}

/** "Meeting notes 1a2b…(32 hex).md" → "Meeting notes" */
export function titleFromFileName(name: string): string {
  const base = name.split('/').pop()!.replace(/\.[^.]+$/, '');
  return base.replace(/\s+[0-9a-f]{32}$/i, '').replace(/_all$/, '').trim() || 'Untitled';
}

export function decodeText(buf: Buffer): string {
  // UTF-8 (with BOM) or UTF-16LE
  if (buf[0] === 0xff && buf[1] === 0xfe) return buf.subarray(2).toString('utf16le');
  return buf.toString('utf8').replace(/^﻿/, '');
}

export function pageFromText(name: string, text: string, ctx: Parameters<typeof parseMarkdown>[1] = {}, csvTypes?: Record<number, PropertyType | 'skip'>): Spec {
  const ext = /\.([^.]+)$/.exec(name)?.[1]?.toLowerCase() ?? 'md';
  if (ext === 'csv') return { type: 'collection_view_page', db: csvToDb(titleFromFileName(name), text, csvTypes), icon: undefined };
  if (ext === 'tsv') return { type: 'collection_view_page', db: rowsToDb(titleFromFileName(name), tsvToRows(text), csvTypes) };
  if (ext === 'opml') {
    const r = opmlToSpecs(text);
    return { type: 'page', text: r.title ?? titleFromFileName(name), children: r.blocks };
  }
  if (ext === 'html' || ext === 'htm') {
    const r = parseHtml(text, ctx);
    return { type: 'page', text: r.title ?? titleFromFileName(name), children: r.blocks };
  }
  if (ext === 'txt') {
    // plain text: paragraphs separated by blank lines, line breaks kept
    const paras = text.replace(/\r\n?/g, '\n').split(/\n{2,}/).map((p) => p.replace(/\s+$/, '')).filter((p) => p.trim());
    return { type: 'page', text: titleFromFileName(name), children: paras.map((p) => ({ type: 'text', text: p })) };
  }
  const r = parseMarkdown(text, ctx);
  return { type: 'page', text: r.title ?? titleFromFileName(name), children: r.blocks };
}

/** Any supported file (binary formats included) → a page / database spec. */
function pageFromFile(name: string, data: Buffer, uid: string, spaceId: string, ctx: Parameters<typeof parseMarkdown>[1] = {}, csvTypes?: Record<number, PropertyType | 'skip'>): Spec {
  const ext = /\.([^.]+)$/.exec(name)?.[1]?.toLowerCase() ?? '';
  try {
    if (ext === 'docx') {
      const r = docxToSpecs(data, { title: titleFromFileName(name), storeImage: (img, bytes) => storeFile(img, bytes, uid, spaceId, mimeFor(img)).url });
      return { type: 'page', text: r.title, children: r.blocks };
    }
    if (ext === 'pdf') {
      const r = pdfToSpecs(data, { title: titleFromFileName(name) });
      return { type: 'page', text: r.title, children: r.blocks };
    }
    if (ext === 'xlsx') return { type: 'collection_view_page', db: rowsToDb(titleFromFileName(name), xlsxToRows(data), csvTypes) };
    if (ext === 'enex') return { type: 'collection_view_page', db: enexToDb(titleFromFileName(name), decodeText(data)) };
    if (ext === 'json') return { type: 'collection_view_page', db: trelloToDb(titleFromFileName(name), decodeText(data)) };
  } catch (e) {
    throw new ApiError(`${name.split('/').pop()}: ${(e as Error).message}`, 400);
  }
  return pageFromText(name, decodeText(data), ctx, csvTypes);
}

/** Per-file size limit : Free 5 MB, paid plans 50 MB (PDF 20 MB). */
export function maxBytesFor(space: SpaceRecord, name: string): number {
  if (space.plan_type === 'free') return 5 * MB;
  return /\.pdf$/i.test(name) ? 20 * MB : 50 * MB;
}

// ---------------- ZIP (the export layout)

/** 큰 ZIP 작업에서 이미 Storage에 올라간 그림: ZIP 항목 자리에 내용 없이 주소만 들어간다 */
interface AssetEntry extends ZipEntry {
  url?: string;
  fileId?: string;
}

/** 가져오지 못한 파일(본문 안내용) */
interface MissingFile {
  size?: number;
  reason?: string;
}

interface ZipCtx {
  entries: Map<string, AssetEntry>;
  /** 벗겨 낸 공통 폴더(「Export/」) — 상대 링크는 이것을 되붙인 원본 경로에서 푼다 */
  top?: string;
  /** 한 층 노션 ZIP에서 가져오지 못한 파일: 브라우저가 뺐다고 알린 것 + ZIP에 있지만 쓰지 않는 형식 */
  missing: Map<string, MissingFile>;
  /** 본문에 놓였거나 안내가 남은 파일 — 끝까지 여기 없으면 「가져오지 못한 파일」에 모은다 */
  placed: Set<string>;
  /** 실제로 본문에 쓰인 올린 그림(파일 id) — 작업을 마무리할 때 쓰이지 않은 것만 지운다 */
  usedAssets: Set<string>;
  ids: Map<string, string>;
  consumed: Set<string>;
  uid: string;
  spaceId: string;
  storedImages: Map<string, string>;
  /** 이 가져오기가 새로 저장한 파일 id — 가져오기가 나중에 거절되면 지운다(고아 파일 행 방지) */
  stored: string[];
  /** 폴더 없이 한 층에 펼쳐진 노션 내보내기(ExportBlock)일 때만 — 링크·속성 줄로 계층과 표 행을 되살린다 */
  flat?: FlatNotion;
}

interface FlatNotion {
  /** 표 데이터 파일(…_all.csv가 있으면 그것) → 행 번호 → 그 행의 문서 */
  rowPages: Map<string, Map<number, string>>;
  /** 어느 표 행의 문서로 배정된 파일(링크로 다른 자리에 끼워 넣지 않음) */
  reserved: Set<string>;
}

/** 노션 페이지 파일 이름의 끝: 「 <32자리 id>」(+「_all」) */
const NOTION_ID_NAME = /\s[0-9a-f]{32}(?:_all)?\.[^./]+$/i;

/** 파일 이름 제목 + 퍼센트 인코딩된 이름(노션 첨부 「!%EB%B0%9C….xlsx」)은 풀어서 */
function zipTitle(name: string): string {
  const t = titleFromFileName(name);
  if (!/%[0-9a-f]{2}/i.test(t)) return t;
  try {
    return decodeURIComponent(t).trim() || t;
  } catch {
    return t;
  }
}

/** 링크 글자에서 Markdown 강조 표시만 뺀 제목 */
function linkLabel(label: string | undefined): string | undefined {
  const t = (label ?? '').replace(/\*\*|__|`/g, '').trim();
  return t || undefined;
}

/** 「발주 목록.csv」 → 「발주 목록」(문서·표 확장자만) */
function stripDocExt(name: string | undefined): string | undefined {
  return name?.replace(/\.(csv|tsv|xlsx|docx|pdf|md|markdown|txt|html?)$/i, '') || undefined;
}

/**
 * 한 층짜리 노션 내보내기의 첨부 → 노션처럼 원본 파일 첨부 블록.
 * 회원이 직접 올릴 때와 같은 크기 한도(maxBytesFor)를 넘으면 보관하지 않고 그 자리에 안내를 남긴다.
 */
function notionAttachment(path: string, data: Buffer, z: ZipCtx, label?: string): Spec {
  const name = attachmentName(path, label);
  const space = getRecord<SpaceRecord>('space', z.spaceId);
  const max = space ? maxBytesFor(space, name) : 5 * MB;
  // 블록 id는 이 파일에 미리 정해 둔 id — 다른 곳의 같은 첨부 링크(/<id>)가 실제로 만들어진 이 블록을 가리키게
  const id = z.ids.get(path);
  if (data.length > max) {
    return { type: 'text', id, text: `📎 ${name} — 원본이 커서(${Math.round(data.length / MB)}MB) 함께 보관하지 않았습니다(첨부 한도 ${Math.round(max / MB)}MB). 원본은 노션에서 내려받아 주세요.` };
  }
  const f = storeFile(name, data, z.uid, z.spaceId, mimeFor(name));
  z.stored.push(f.id);
  return { type: 'file', id, url: f.url, text: name };
}

/** 노션에 보이던 첨부 이름(링크 글자), 없으면 파일 이름 */
function attachmentName(path: string, label?: string): string {
  const ext = /\.[^./]+$/.exec(path)?.[0] ?? '';
  return label && /\.[a-z0-9]{2,5}$/i.test(label) ? label : `${stripDocExt(label) ?? zipTitle(path)}${ext}`;
}

const MISSING_WHY = new Map<string, string>([
  ['too_large', `원본이 커서 함께 보관하지 않았습니다(파일당 ${ZIP_IMPORT_LIMITS.fileBytes / (1024 * 1024)}MB까지).`],
  ['unsupported', '가져오기가 지원하지 않는 형식이라 보관하지 않았습니다.'],
  ['nested_zip', '압축 파일 안의 압축 파일이라 보관하지 않았습니다.'],
  ['encrypted', '암호가 걸려 있어 꺼내지 못했습니다.'],
  ['bad_method', '지원하지 않는 압축 방식이라 꺼내지 못했습니다.'],
  ['path', '파일 경로가 너무 길어 꺼내지 못했습니다.'],
  ['upload_failed', '올리지 못했습니다.'],
  ['unplaced', '본문에서 놓일 자리를 찾지 못했습니다.'],
]);

/** 화면이 보낸 「넣지 못한 파일」 — 안내 글에만 쓰지만 모양·개수·길이는 서버가 다시 본다 */
function omittedFiles(raw: unknown, zipName: string): Map<string, MissingFile> {
  const out = new Map<string, MissingFile>();
  if (!Array.isArray(raw)) return out;
  if (raw.length > ZIP_IMPORT_LIMITS.entries) throw new ApiError(`${zipName}: Too many files in archive`, 400);
  for (const item of raw) {
    if (typeof item?.name !== 'string') continue;
    // 길이는 UTF-8 바이트로 잰다(잘린 글자 조각은 버림)
    const cut = Buffer.from(item.name.slice(0, ZIP_IMPORT_LIMITS.pathBytes), 'utf8').subarray(0, ZIP_IMPORT_LIMITS.pathBytes).toString('utf8').replace(/\uFFFD+$/, '');
    const name = normalizeZipName(slashZipName(cut));
    if (!name || zipNameHidden(name)) continue;
    out.set(name, { size: Number.isSafeInteger(item.size) && item.size >= 0 ? item.size : undefined, reason: typeof item.reason === 'string' && MISSING_WHY.has(item.reason) ? item.reason : undefined });
  }
  return out;
}

function missingNote(path: string, file: MissingFile, label?: string): string {
  const { size } = file;
  const amount = size === undefined ? '' : `(${size >= MB ? `${Math.round(size / MB)}MB` : `${Math.ceil(size / 1024)}KB`}) `;
  const why = MISSING_WHY.get(file.reason ?? '') ?? '가져오지 못했습니다.';
  return `📎 ${attachmentName(path, label)} — ${amount}${why} 원본은 노션에서 내려받아 주세요.`;
}

/** 맨 위에 놓일 것은 페이지여야 한다 — 첨부 블록·안내는 이름 페이지로 감싼다 */
function asTopLevel(spec: Spec, path: string): Spec {
  return spec.type === 'page' || spec.type === 'collection_view_page' ? spec : { type: 'page', text: zipTitle(path), children: [spec] };
}

/** 노션 행 문서 머리:「# 제목」 + 「속성: 값」 줄들 — 속성 줄을 뺀 본문도 돌려준다 */
function notionRowHead(text: string): { title?: string; props: [string, string][]; body: string } {
  const lines = text.split(/\r?\n/);
  let i = 0;
  while (i < lines.length && !lines[i].trim()) i++;
  const m = /^#\s+(.+?)\s*$/.exec(lines[i] ?? '');
  if (!m) return { props: [], body: text };
  const title = m[1];
  i++;
  while (i < lines.length && !lines[i].trim()) i++;
  const props: [string, string][] = [];
  for (; i < lines.length; i++) {
    const p = /^([^:\n]{1,40}):\s(.*)$/.exec(lines[i]);
    if (!p) break;
    props.push([p[1].trim(), p[2].trim()]);
  }
  return { title, props, body: `# ${title}\n\n${lines.slice(i).join('\n')}` };
}

/** 표 행 제목 → 그 행 문서의 제목 후보(노션은 제목이 빈 행의 문서를 「제목 없음」·「Untitled」로 낸다) */
function rowTitleKeys(cell: string | undefined): string[] {
  const t = (cell ?? '').trim();
  return t ? [t] : ['제목 없음', 'Untitled'];
}

/** 표 파일 → 실제 데이터 파일(노션은 보기 기준 「x.csv」와 전체 행 「x_all.csv」를 함께 낸다) */
function csvDataPath(path: string, entries: Map<string, unknown>): string {
  const all = path.replace(/\.csv$/i, '_all.csv');
  return !/_all\.csv$/i.test(path) && entries.has(all) ? all : path;
}

/** 노션 CSV 머리글에 잠깐 붙이는 열 번호 표식(사용 영역 문자 — 실제 머리글에 나오지 않는다) */
const COL_MARK_OPEN = '';
const COL_MARK_CLOSE = '';
const COL_MARK = /(\d+)$/;

/** 노션 날짜 칸 읽기 — 강의 해석기에 노션 설정 「년/월/일」(2025/07/15) 표기만 더한다 */
function notionDate(v: string) {
  return parseLectureDate(v.replace(/(\d{4})\/(\d{1,2})\/(\d{1,2})/g, '$1-$2-$3'));
}

/**
 * 노션 날짜 표기 중 날짜 칸에 담아도 값(날짜·시각·기간·시간대)을 잃지 않는 것.
 * 글자 모양까지 같다는 뜻은 아니다: 날짜 칸은 화면 언어의 날짜 모양으로 보인다(「2025/07/15」 → 「2025년 7월 15일」).
 * 시간대는 시각이 있을 때 +9만 담는다(시각 없는 날짜에는 담을 칸이 없다).
 */
function exactDate(v: string): boolean {
  const p = notionDate(v);
  return p.ok && [p.start, p.end].every((e) => !e?.zone || (!!e.time && e.zone.offsetMinutes === 540));
}

/** 괄호 짝이 맞는가 — 「권역(서울, 경기)」의 조각 「경기)」는 선택지가 아니다 */
function balanced(v: string): boolean {
  let open = 0;
  for (const c of v) {
    if ('([{（［｛「『【'.includes(c)) open++;
    else if (')]}）］｝」』】'.includes(c) && --open < 0) return false;
  }
  return open === 0;
}

/**
 * 노션 다중 선택으로 볼 근거가 있는가(CSV에는 열 종류가 없다).
 * 나눈 것을 「, 」로 이으면 원문과 똑같고, 조각이 되풀이되며, 쉼표 칸의 절반 이상에 다른 행에서 혼자 쓰인 조각이 있을 때만.
 */
function isMultiSelect(vals: string[]): boolean {
  if (vals.some((v) => /,(?! )/.test(v))) return false;
  const parts = vals.map((v) => v.split(', '));
  if (parts.some((ps) => new Set(ps).size !== ps.length || ps.some((x) => !x || x !== x.trim() || x.length > 30 || !balanced(x)))) return false;
  const uses = parts.flat();
  const options = new Set(uses);
  if (options.size > 50 || options.size === uses.length) return false;
  const alone = new Set(vals.filter((v) => !v.includes(',')));
  const joined = parts.filter((ps) => ps.length > 1);
  return joined.filter((ps) => ps.some((x) => alone.has(x))).length * 2 >= joined.length;
}

/** 열 하나의 종류. 원칙: 원문 값을 잃지 않을 때만 바꾸고(숫자·선택은 화면 글자까지 같을 때), 조금이라도 잃으면 글자 */
function notionColumn(header: string, vals: string[]): { type: PropertyType; commas?: boolean } {
  if (!vals.length) return { type: 'text' };
  if (vals.every(exactDate)) return { type: 'date' };
  const type = inferColumnType(header, vals);
  if (type === 'checkbox') return { type: vals.every((v) => v === 'Yes' || v === 'No') ? type : 'text' };
  if (type === 'number') {
    // rowsToDb와 같은 계산으로 저장 값을 만든 뒤 화면 글자가 원문과 같은지 본다
    const percent = vals.some((v) => v.endsWith('%'));
    const dollar = vals.some((v) => /^[-+]?\$/.test(v));
    const commas = !percent && !dollar && vals.some((v) => v.includes(','));
    const format = percent ? 'percent' : dollar ? 'dollar' : commas ? 'number_with_commas' : 'number';
    const exact = vals.every((v) => {
      const n = Number(v.replace(/[$€£₩¥,%\s]/g, ''));
      return Number.isFinite(n) && formatNumber(Number(String(percent ? n / 100 : n)), format) === v;
    });
    return exact ? { type, commas } : { type: 'text' };
  }
  if (type === 'date') return { type: 'text' }; // 날짜처럼 보여도 exactDate가 아니면 시각·기간 끝을 잃는다
  if (type === 'url' || type === 'email') return { type };
  // 선택 칸은 값 속 쉼표를 잃는다
  if (vals.some((v) => v.includes(','))) return { type: isMultiSelect(vals) ? 'multi_select' : 'text' };
  return { type };
}

/**
 * 노션 내보내기 CSV → 표(한 층짜리 노션 내보내기에서만; 기존 CSV 가져오기 결과는 그대로 — 강의 플랜 A9).
 * CSV에는 열 종류가 없으므로 원문 값으로 판정한다(notionColumn). 값을 미리 바꿔 놓지 않는다.
 */
function notionCsvToDb(name: string, text: string) {
  const rows = parseCsv(text);
  const width = Math.max(0, ...rows.map((r) => r.length));
  if (rows.length) rows[0] = Array.from({ length: width }, (_, ci) => rows[0][ci] ?? ''); // 머리글보다 긴 줄의 칸도 남긴다
  const types: Record<number, PropertyType | 'skip'> = {};
  const grouped = new Set<number>();
  for (let ci = 1; ci < width; ci++) {
    const col = notionColumn(rows[0][ci], rows.slice(1).map((r) => (r[ci] ?? '').trim()).filter(Boolean));
    types[ci] = col.type;
    if (col.commas) grouped.add(ci);
  }
  // 속성 id → CSV 열 번호: Object.keys 순서에 기대지 않는다(id가 「4821」처럼 숫자뿐이면 그 키가 앞으로 정렬돼 열이 어긋난다).
  // 머리글 끝에 보이지 않는 열 번호 표식을 붙여 만들고, 만든 뒤 표식으로 열을 찾고 이름은 원래대로 되돌린다.
  const marked = rows.map((r, ri) => (ri === 0 ? r.map((h, ci) => (ci === 0 ? h : `${h}${COL_MARK_OPEN}${ci}${COL_MARK_CLOSE}`)) : r));
  const db = rowsToDb(name, marked, types);
  const colOf = new Map<string, number>();
  for (const [pid, p] of Object.entries(db.schema)) {
    if (pid === 'title') continue; // 첫 열에는 표식을 붙이지 않았다
    const m = COL_MARK.exec(p.name);
    if (!m) continue;
    const ci = Number(m[1]);
    colOf.set(pid, ci);
    if (grouped.has(ci)) p.number_format = 'number_with_commas';
    p.name = p.name.slice(0, m.index).trim() || `Column ${ci + 1}`;
  }
  // 날짜 칸: 노션 표기 그대로 시각·기간 끝까지(「2024년 9월 5일 오후 8:00 (GMT+9)」「… → …」) — 벽시계 값 그대로
  const raw = rows.slice(1);
  colOf.forEach((ci, pid) => {
    if (db.schema[pid]?.type !== 'date') return;
    db.rows.forEach((row, ri) => {
      const p = notionDate((raw[ri]?.[ci] ?? '').trim());
      if (!p.ok) return;
      row.values[pid] = { date: p.start.date, ...(p.start.time ? { time: p.start.time } : {}), ...(p.start.zone || p.end?.zone ? { timeZone: 'Asia/Seoul' } : {}), ...(p.end ? { end: p.end.date, ...(p.end.time ? { endTime: p.end.time } : {}) } : {}) };
    });
  });
  return db;
}

/** 페이지 파일 본문에서 나가는 링크 주소 */
function pageHrefs(path: string, text: string): string[] {
  if (/\.(md|markdown)$/i.test(path)) return [...text.matchAll(/\]\(((?:[^()\s]|\([^()\s]*\))+)\)/g)].map((m) => m[1]);
  if (/\.html?$/i.test(path)) return [...text.matchAll(/href="([^"]+)"/gi)].map((m) => m[1]);
  return [];
}

/** 분류에 쓰는 파일: 문서·그림뿐. 쓰지 않는 파일은 작은 ZIP에만 남아 있으므로(큰 ZIP은 브라우저가 뺌) 분류에 넣으면 둘이 갈린다 */
const isContent = (k: string) => PAGE_EXT.test(k) || IMAGE_EXT.test(k);

/** 한 층 노션 내보내기인가 — 서버가 실제로 받은 문서·그림만 본다(화면이 보낸 omitted는 안내 글에만 쓴다) */
function isFlatExport(names: string[]): boolean {
  const pages = names.filter((k) => PAGE_EXT.test(k));
  if (pages.length < 2 || names.some((k) => isContent(k) && k.includes('/'))) return false;
  return pages.filter((k) => NOTION_ID_NAME.test(k)).length * 2 > pages.length;
}

/** 모두가 같은 맨 위 폴더 안이면 그 폴더(「Export/」) */
function commonTop(names: string[]): string | undefined {
  if (!names.length || !names.every((k) => k.includes('/'))) return undefined;
  const top = `${names[0].split('/')[0]}/`;
  return names.every((k) => k.startsWith(top)) ? top : undefined;
}

/**
 * 한 층짜리 노션 내보내기 판정과 표 행 배정.
 * 행 문서는 제목이 같고, 문서 머리의 「속성: 값」이 그 행의 CSV 칸과 하나도 어긋나지 않는 것 중 가장 많이 맞는 것에 붙인다.
 */
function planFlatNotion(entries: Map<string, AssetEntry>): FlatNotion | undefined {
  const names = [...entries.keys()];
  if (!isFlatExport(names)) return undefined;
  const pages = names.filter((k) => PAGE_EXT.test(k));
  const heads = new Map<string, { title: string; props: [string, string][] }>();
  const byTitle = new Map<string, string[]>();
  for (const k of pages.filter((p) => /\.(md|markdown|html?)$/i.test(p)).sort()) {
    const h = /\.html?$/i.test(k) ? { title: undefined, props: [] as [string, string][] } : notionRowHead(decodeText(entries.get(k)!.data));
    const title = h.title ?? zipTitle(k);
    heads.set(k, { title, props: h.props });
    byTitle.set(title, [...(byTitle.get(title) ?? []), k]);
  }
  const reserved = new Set<string>();
  const rowPages = new Map<string, Map<number, string>>();
  // 원래 표(전체 행 「_all」 파일이 있는 것)가 행 문서를 먼저 받는다 — 같은 행을 보여 주는 다른 보기 표에 붙지 않게
  const isAll = (k: string) => (/_all\.csv$/i.test(k) ? 0 : 1);
  const sources = [...new Set(pages.filter((k) => /\.csv$/i.test(k)).map((k) => csvDataPath(k, entries)))].sort((a, b) => isAll(a) - isAll(b) || (a < b ? -1 : a > b ? 1 : 0));
  for (const src of sources) {
    const raw = parseCsv(decodeText(entries.get(src)!.data));
    const header = (raw[0] ?? []).map((h) => h.trim());
    const assign = new Map<number, string>();
    raw.slice(1).forEach((r, i) => {
      let best: string | undefined;
      let bestScore = -1;
      for (const c of rowTitleKeys(r[0]).flatMap((t) => byTitle.get(t) ?? [])) {
        if (reserved.has(c)) continue;
        let score = 0;
        let ok = true;
        for (const [k, v] of heads.get(c)!.props) {
          const ci = header.indexOf(k);
          if (ci < 0) continue;
          if ((r[ci] ?? '').trim() === v) score++;
          else {
            ok = false;
            break;
          }
        }
        if (ok && score > bestScore) {
          best = c;
          bestScore = score;
        }
      }
      if (best) {
        assign.set(i, best);
        reserved.add(best);
      }
    });
    rowPages.set(src, assign);
  }
  return { rowPages, reserved };
}

function dirOf(path: string) {
  const i = path.lastIndexOf('/');
  return i < 0 ? '' : path.slice(0, i + 1);
}

function resolveRel(fromDir: string, href: string): string | null {
  let h = href.split('#')[0].split('?')[0];
  if (!h || /^[a-z]+:/i.test(h) || h.startsWith('/')) return null;
  try {
    h = decodeURIComponent(h);
  } catch {
    /* keep raw */
  }
  const parts = (fromDir + h).split('/');
  const out: string[] = [];
  for (const p of parts) {
    if (p === '.' || p === '') continue;
    if (p === '..') out.pop();
    else out.push(p);
  }
  return out.join('/');
}

/** ZIP 원본 경로 → 공통 폴더를 벗긴 경로. 폴더 밖 파일은 「../이름」(정규화된 ZIP 이름에는 「..」가 없어 안쪽과 겹치지 않음) */
function stripTop(path: string, top: string): string {
  return path.startsWith(top) ? path.slice(top.length) : `../${path}`;
}

/** 본문 상대 링크 → 벗긴 경로. 한 층 내보내기는 원본 경로에서 푼 뒤 벗긴다(「../a」는 폴더 밖 a, 「../Export/a」는 안쪽 a) */
function resolveIn(z: ZipCtx, fromDir: string, href: string): string | null {
  if (!z.flat || !z.top) return resolveRel(fromDir, href);
  const p = resolveRel(z.top + fromDir, href);
  return p === null ? null : stripTop(p, z.top);
}

function zipPageSpec(path: string, z: ZipCtx, label?: string): Spec {
  z.consumed.add(path);
  const entry = z.entries.get(path)!;
  const dir = dirOf(path);
  const base = path.slice(dir.length).replace(/\.[^.]+$/, '');
  const childDir = `${dir}${base}/`;
  const id = z.ids.get(path)!;
  const ctx = {
    resolveImage: (src: string) => {
      const p = resolveIn(z, dir, src);
      if (!p) return /^https?:/i.test(src) ? src : null;
      const e = z.entries.get(p);
      if (!e || !IMAGE_EXT.test(p)) return null;
      z.placed.add(p);
      if (e.url) {
        if (e.fileId) z.usedAssets.add(e.fileId);
        return e.url;
      }
      if (!z.storedImages.has(p)) {
        const f = storeFile(p.split('/').pop()!, e.data, z.uid, z.spaceId, mimeFor(p));
        z.stored.push(f.id);
        z.storedImages.set(p, f.url);
      }
      return z.storedImages.get(p)!;
    },
    resolvePageLink: (href: string, text?: string) => {
      const p = resolveIn(z, dir, href);
      if (!p || !z.entries.has(p) || !PAGE_EXT.test(p) || z.consumed.has(p)) return null;
      // 한 층짜리 노션 내보내기: 링크가 놓인 자리가 곧 노션에서의 하위 페이지·표 자리
      // 첨부 링크 글자는 노션에 보이던 파일 이름 그대로(「발주 목록.xlsx」)
      if (z.flat) return z.flat.reserved.has(p) ? null : zipPageSpec(p, z, linkLabel(text));
      // only sub-pages (inside this page's folder) are embedded where the link appears
      if (!p.startsWith(childDir)) return null;
      return zipPageSpec(p, z);
    },
    resolveLink: (href: string) => {
      const p = resolveIn(z, dir, href);
      if (p && z.ids.has(p)) return `/${compactId(z.ids.get(p)!)}`;
      if (z.flat && p && IMAGE_EXT.test(p) && z.entries.has(p)) return ctx.resolveImage(href);
      return /^(https?:|mailto:)/i.test(href) ? href : null;
    },
    missingLink: (href: string, label: string) => {
      const p = resolveIn(z, dir, href);
      const file = p ? z.missing.get(p) : undefined;
      if (!p || !file) return null;
      z.placed.add(p);
      return missingNote(p, file, linkLabel(label.replace(/\\([^\w\s])/g, '$1')));
    },
  };
  const text = decodeText(entry.data);
  let spec: Spec;
  if (/\.csv$/i.test(path) && z.flat) {
    const dataPath = csvDataPath(path, z.entries);
    z.consumed.add(dataPath);
    const db = withSingleDateCalendar(notionCsvToDb(stripDocExt(label) ?? zipTitle(path), decodeText(z.entries.get(dataPath)!.data)));
    const assign = z.flat.rowPages.get(dataPath);
    db.rows.forEach((row, i) => {
      const m = assign?.get(i);
      if (!m || z.consumed.has(m)) return;
      z.consumed.add(m);
      const src = decodeText(z.entries.get(m)!.data);
      // 속성 줄은 행의 칸에 이미 있으므로 본문에서 뺀다
      row.children = pageFromText(m, /\.(md|markdown)$/i.test(m) ? notionRowHead(src).body : src, ctx).children ?? [];
    });
    spec = { type: 'collection_view_page', db, id };
  } else if (/\.csv$/i.test(path)) {
    const db = withSingleDateCalendar(csvToDb(titleFromFileName(path), text));
    // row pages exported next to the CSV ("<db>/<row title> <id>.md") become row content
    for (const row of db.rows) {
      const title = String(row.values.title ?? '');
      const match = [...z.entries.keys()].find((k) => dirOf(k) === childDir && /\.(md|html?)$/i.test(k) && !z.consumed.has(k) && titleFromFileName(k) === title);
      if (match) {
        z.consumed.add(match);
        const rowSpec = pageFromText(match, decodeText(z.entries.get(match)!.data), ctx);
        // row exports start with "Prop: value" lines; drop the ones matching columns
        row.children = (rowSpec.children ?? []).filter((c) => !(c.type === 'text' && typeof c.text !== 'string' && /^[^:\n]{1,40}: .*/.test((c.text ?? []).map((d) => d[0]).join('')) && (c.text ?? []).length <= 2));
      }
    }
    spec = { type: 'collection_view_page', db, id };
  } else {
    const isFile = /\.(docx|pdf|xlsx)$/i.test(path);
    // 한 층짜리 노션 내보내기의 첨부(엑셀·워드·PDF)는 노션처럼 원본 파일 첨부로 그 자리에 둔다(표·문서로 바꾸지 않음)
    if (z.flat && isFile) return notionAttachment(path, entry.data, z, label);
    spec = isFile ? pageFromFile(path, entry.data, z.uid, z.spaceId, ctx) : pageFromText(path, text, ctx);
    spec.id = id;
  }
  // sub-pages not linked from the content are appended (they remain child pages)
  if (spec.type === 'page') {
    const rest = [...z.entries.keys()].filter((k) => dirOf(k) === childDir && PAGE_EXT.test(k) && !z.consumed.has(k)).sort();
    const preferAll = new Set(rest.filter((k) => /_all\.csv$/i.test(k)).map((k) => k.replace(/_all\.csv$/i, '.csv')));
    for (const k of rest) {
      if (preferAll.has(k) || z.consumed.has(k)) continue;
      spec.children = [...(spec.children ?? []), zipPageSpec(k, z)];
    }
  }
  return spec;
}

function zipSpecs(buf: Buffer, uid: string, spaceId: string, zipName: string, assets: AssetEntry[] = [], usedAssets: Set<string> = new Set(), stored: string[] = [], omitted: Map<string, MissingFile> = new Map()): Spec[] {
  // one decompression budget for the archive and the archives nested in it (zip bombs)
  const budget = { bytes: 256 * 1024 * 1024, entries: 5000 };
  let entries: AssetEntry[];
  try {
    entries = readZip(buf, { budget }).filter((e) => !/(^|\/)\./.test(e.name));
    // nested zips (exports wrap "Export-….zip" inside) — unpack one level
    const inner = entries.filter((e) => /\.zip$/i.test(e.name));
    if (inner.length && entries.every((e) => /\.zip$/i.test(e.name) || !PAGE_EXT.test(e.name))) entries = inner.flatMap((e) => readZip(e.data, { budget }));
  } catch (e) {
    throw new ApiError(`${zipName}: ${(e as Error).message}`, 400);
  }
  // 큰 ZIP 작업: 따로 올라간 그림을 원래 자리의 항목으로 끼워 넣는다(공통 폴더 판단·경로 풀이가 통째로 올렸을 때와 같아지도록).
  if (assets.length) {
    const names = new Set(entries.map((e) => e.name));
    for (const a of assets) if (names.has(a.name)) throw new ApiError(`${zipName}: ${a.name} is listed twice`, 400);
    if (entries.length + assets.length > ZIP_IMPORT_LIMITS.entries) throw new ApiError(`${zipName}: Too many files in archive`, 400);
    entries = [...entries, ...assets];
  }
  // strip a single shared top folder
  let top = commonTop(entries.map((e) => e.name));
  if (!top) {
    // 쓰지 않는 파일만 폴더 밖에 있는 한 층 내보내기: 그 파일이 빠진 채 오는 큰 ZIP과 같게 문서·그림의 폴더를 벗긴다
    const content = entries.map((e) => e.name).filter(isContent);
    const inner = commonTop(content);
    if (inner && isFlatExport(content.map((k) => k.slice(inner.length)))) top = inner;
  }
  if (top) {
    const strip = (k: string) => stripTop(k, top);
    entries = entries.map((e) => ({ ...e, name: strip(e.name) }));
    omitted = new Map([...omitted].map(([k, file]) => [strip(k), file]));
  }
  const z: ZipCtx = { entries: new Map(entries.map((e) => [e.name, e])), usedAssets, ids: new Map(), consumed: new Set(), missing: new Map(), placed: new Set(), uid, spaceId, storedImages: new Map(), stored };
  for (const k of z.entries.keys()) if (PAGE_EXT.test(k)) z.ids.set(k, newId());
  z.top = top;
  z.flat = planFlatNotion(z.entries);
  if (z.flat) {
    for (const [k, file] of omitted) if (!z.entries.has(k)) z.missing.set(k, file);
    for (const [k, e] of z.entries) if (!PAGE_EXT.test(k) && !IMAGE_EXT.test(k)) z.missing.set(k, { size: e.data.length, reason: /\.zip$/i.test(k) ? 'nested_zip' : 'unsupported' }); // 사유는 큰 ZIP(zipReader)과 같게
    return flatNotionSpecs(z);
  }
  const specs: Spec[] = [];
  const roots = [...z.entries.keys()].filter((k) => PAGE_EXT.test(k) && dirOf(k) === '').sort();
  const preferAll = new Set(roots.filter((k) => /_all\.csv$/i.test(k)).map((k) => k.replace(/_all\.csv$/i, '.csv')));
  for (const k of roots) if (!z.consumed.has(k) && !preferAll.has(k)) specs.push(zipPageSpec(k, z));
  // orphan folders (no page file for them) → a page per folder holding its files
  const leftovers = [...z.entries.keys()].filter((k) => PAGE_EXT.test(k) && !z.consumed.has(k));
  const byTopFolder = new Map<string, string[]>();
  for (const k of leftovers) {
    const top = k.split('/')[0];
    byTopFolder.set(top, [...(byTopFolder.get(top) ?? []), k]);
  }
  for (const [folder, files] of byTopFolder) {
    const children: Spec[] = [];
    for (const f of files.sort()) if (!z.consumed.has(f)) children.push(zipPageSpec(f, z));
    specs.push({ type: 'page', text: titleFromFileName(folder), children });
  }
  if (!specs.length) throw new ApiError(`No Markdown, HTML or CSV files found in ${zipName}`, 400);
  return specs;
}

/** 이름이 「짝을 못 찾은 문서」 묶음 페이지 */
export const FLAT_UNMATCHED_TITLE = '짝을 못 찾은 문서';

/** 본문에 자리가 없던 「가져오지 못한 파일」 안내 묶음 페이지 */
export const FLAT_MISSING_TITLE = '가져오지 못한 파일';

/**
 * 한 층짜리 노션 내보내기: 다른 페이지가 링크하지 않는 페이지만 맨 위로 두고(링크된 페이지는 링크 자리에 들어감),
 * 표 행 제목과 같은데 어느 행에도 맞지 않은 문서는 「짝을 못 찾은 문서」 한 페이지에 모은다.
 */
function flatNotionSpecs(z: ZipCtx): Spec[] {
  const flat = z.flat!;
  const pages = [...z.entries.keys()].filter((k) => PAGE_EXT.test(k)).sort();
  const linked = new Set<string>();
  for (const k of pages) {
    for (const href of pageHrefs(k, decodeText(z.entries.get(k)!.data))) {
      const p = resolveIn(z, '', href);
      if (!p || p === k || !z.entries.has(p) || !PAGE_EXT.test(p)) continue;
      linked.add(p);
      if (/\.csv$/i.test(p)) linked.add(csvDataPath(p, z.entries));
    }
  }
  const rowTitles = new Set<string>();
  for (const src of flat.rowPages.keys()) for (const r of parseCsv(decodeText(z.entries.get(src)!.data)).slice(1)) for (const t of rowTitleKeys(r[0])) rowTitles.add(t);
  const preferAll = new Set(pages.filter((k) => /_all\.csv$/i.test(k)).map((k) => k.replace(/_all\.csv$/i, '.csv')));
  const unmatched: string[] = [];
  const specs: Spec[] = [];
  for (const k of pages) {
    if (linked.has(k) || flat.reserved.has(k) || preferAll.has(k) || z.consumed.has(k)) continue;
    const title = /\.(md|markdown)$/i.test(k) ? notionRowHead(decodeText(z.entries.get(k)!.data)).title ?? zipTitle(k) : zipTitle(k);
    if (/\.(md|markdown|html?)$/i.test(k) && rowTitles.has(title)) unmatched.push(k);
    else specs.push(asTopLevel(zipPageSpec(k, z), k));
  }
  // 링크가 서로 돌아 맨 위가 없던 페이지 등 아직 안 들어간 것(행 문서는 제 표가 들어갈 때 이미 소비됨)
  for (const k of pages) {
    if (z.consumed.has(k) || flat.reserved.has(k) || unmatched.includes(k)) continue;
    if (/\.csv$/i.test(k) && z.consumed.has(csvDataPath(k, z.entries))) continue;
    if (preferAll.has(k) && z.consumed.has(k.replace(/\.csv$/i, '_all.csv'))) continue;
    specs.push(asTopLevel(zipPageSpec(k, z), k));
  }
  const left = [...unmatched, ...[...flat.reserved].filter((k) => !z.consumed.has(k)).sort()].filter((k) => !z.consumed.has(k));
  if (left.length) specs.push({ type: 'page', text: FLAT_UNMATCHED_TITLE, children: left.map((k) => zipPageSpec(k, z)) });
  // 어느 본문에서도 자리를 못 찾은 파일(표의 파일 칸·HTML 링크 등)도 조용히 버리지 않는다
  const unseen = new Map(z.missing);
  for (const [k, e] of z.entries) if (IMAGE_EXT.test(k) && !PAGE_EXT.test(k)) unseen.set(k, { size: e.url ? undefined : e.data.length, reason: 'unplaced' });
  for (const k of z.placed) unseen.delete(k);
  if (unseen.size) specs.push({ type: 'page', text: FLAT_MISSING_TITLE, children: [...unseen].map(([k, file]) => ({ type: 'text', text: [[missingNote(k, file)]] })) });
  return specs;
}

function countPages(specs: Spec[]): { pages: number; databases: number } {
  let pages = 0;
  let databases = 0;
  const walk = (s: Spec) => {
    if (s.type === 'page') pages++;
    if (s.type === 'collection_view_page' || s.type === 'collection_view') {
      databases++;
      for (const r of s.db?.rows ?? []) for (const c of r.children ?? []) walk(c);
    }
    for (const c of s.children ?? []) walk(c);
  };
  specs.forEach(walk);
  return { pages, databases };
}

export function spaceOrThrow(spaceId: unknown, uid: string): SpaceRecord {
  const space = getRecord<SpaceRecord>('space', String(spaceId ?? ''));
  if (!space || !space.permissions?.some((p) => p.type === 'user_permission' && p.user_id === uid && p.role !== 'none')) throw new ApiError('Not a member of this workspace', 403);
  return space;
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
/** ZIP은 요금제별 파일 한도에서 빠지지만(예전 그대로) Storage에 둘 수 있는 크기까지만 읽는다 */
const STORED_ZIP_MAX = 50 * MB;

/**
 * 이식판 2026-11-19(WS-20261119-02): 4MiB를 넘어 Storage에 둔 올린 파일(files.storage_path, 내용은 DB에 없음)을 읽는다.
 * 예전에는 이런 파일을 읽지 못해 가져오기가 "Upload not found"로 끝났다. 부르는 명령이 워크스페이스·대상 권한·횟수 확인을 마친 뒤에만 부른다.
 * 확인: 파일 줄이 있고 · 올린 사람 본인 · 올리기를 끝냄(pending 0) · 경로가 `<본인>/<파일 id>/<이름>` 모양 · 기록된 크기가 한도 이하.
 * 내용은 요청 의존성(ctx.loadStoredUpload)으로만 읽고 어디에도 보관하지 않는다. 한 요청에서 같은 파일을 두 번 읽지 않는다.
 * 소유·완료·경로가 맞지 않으면 null(부르는 쪽이 예전과 같은 404를 낸다 — 남의 파일이 있는지 알려 주지 않는다).
 */
async function storedUpload(ref: string, name: string, uid: string, max: number, ctx: Ctx, seen: Set<string>): Promise<{ name: string; mime: string; data: Buffer } | null> {
  const id = fileIdFromUrl(ref) ?? (UUID.test(ref) ? ref : null);
  const row = id ? fileRow(id) : undefined;
  if (!row || !row.storage_path || row.pending || row.user_id !== uid) return null;
  const parts = row.storage_path.split('/');
  if (parts.length !== 3 || parts[0] !== uid || parts[1] !== row.id || !parts[2] || parts[2] === '.' || parts[2] === '..') return null;
  if (seen.has(row.id)) throw new ApiError(`${name}: the same file was added twice`, 400);
  seen.add(row.id);
  if (!(row.size > 0) || row.size > max) throw new ApiError(`${name} is larger than ${Math.round(max / MB)} MB`, 413);
  if (!ctx.loadStoredUpload) return null;
  if (!hit(`import-stored:${uid}`, 60, 10 * 60_000)) throw new RateLimitError('You’ve imported a lot of files recently. Try again in a few hours.');
  // 받는 바이트는 기록된 크기까지만(그보다 많이 오면 로더가 끊는다)
  const data = await ctx.loadStoredUpload({ id: row.id, storagePath: row.storage_path }, row.size);
  if (!data || data.length !== row.size) throw new ApiError(`${name}: 올린 파일을 읽지 못했습니다. 잠시 후 다시 시도하거나 파일을 다시 올려 주세요.`, 409);
  return { name: row.name, mime: row.mime, data };
}

/** The uploaded file a request names (only the uploader can import it). */
async function uploadOf(f: any, uid: string, space: SpaceRecord, ctx: Ctx, seen: Set<string> = new Set()) {
  const name = String(f?.name ?? 'Untitled').slice(0, 255);
  const ref = String(f?.url ?? f?.id ?? '');
  const max = maxBytesFor(space, name);
  const isZip = /\.zip$/i.test(name);
  const file = readStoredFile(ref, uid) ?? (await storedUpload(ref, name, uid, isZip ? STORED_ZIP_MAX : max, ctx, seen));
  if (!file) throw new ApiError(`Upload not found: ${name}`, 404);
  if (file.data.length > max && !isZip) throw new ApiError(`${name} is larger than ${Math.round(max / MB)} MB`, 413);
  return { name, file };
}

type ImportJob = { id: string; state: string; result: string | null; pagesFileId: string | null };
/** 같은 작업을 다른 요청이 먼저 끝냈음(이 요청이 만든 것은 트랜잭션과 함께 되돌린다) */
class JobTaken extends Error {}

/** 그 회원이 그 워크스페이스로 연 작업(남의 작업·없는 작업은 똑같이 404 — 있는지 알려 주지 않는다) */
function jobOrThrow(jobId: unknown, uid: string, spaceId: string): ImportJob {
  const row = typeof jobId === 'string' && UUID.test(jobId)
    ? (db.prepare('SELECT id, user_id, space_id, state, created_time, result, pages_file_id FROM import_jobs WHERE id = ?').get(jobId) as { id: string; user_id: string; space_id: string; state: string; created_time: number; result: string | null; pages_file_id: string | null } | undefined)
    : undefined;
  if (!row || row.user_id !== uid || row.space_id !== spaceId) throw new ApiError('Import job not found', 404);
  if (row.state === 'open' && Number(row.created_time) < Date.now() - JOB_TTL_MS) throw new ApiError('가져오기 작업이 만료됐습니다. 처음부터 다시 시작해 주세요.', 410);
  if (row.state !== 'open' && row.state !== 'done' && row.state !== 'closed') throw new ApiError('이미 취소된 가져오기 작업입니다.', 409);
  return { id: row.id, state: row.state, result: row.result, pagesFileId: row.pages_file_id };
}

/**
 * 큰 ZIP 작업의 글 파일 묶음: 요청이 가리키는 파일이 **이 작업에 글 묶음으로 등록된 그 파일**이어야 한다(플랜 §9-5).
 * 같은 회원의 다른 ZIP·다른 작업의 묶음·작업 밖에서 올린 파일을 이 작업에 붙일 수 없다. 워크스페이스도 작업과 같아야 한다.
 */
function assertJobPages(ref: unknown, job: ImportJob, uid: string, spaceId: string, zipName: string) {
  const s = String(ref ?? '');
  const id = fileIdFromUrl(s) ?? (UUID.test(s) ? s : null);
  const row = id ? (db.prepare('SELECT id, user_id, space_id, pending, import_job_id FROM files WHERE id = ?').get(id) as { id: string; user_id: string; space_id: string | null; pending: number; import_job_id: string | null } | undefined) : undefined;
  if (!id || !job.pagesFileId || id !== job.pagesFileId || !row || row.user_id !== uid || row.import_job_id !== job.id || row.space_id !== spaceId || Number(row.pending)) {
    throw new ApiError(`${zipName}: the pages file doesn’t belong to this import`, 400);
  }
}

/**
 * 「ZIP 안 경로 → 올린 파일 id」 표 검증(플랜 §9). 하나라도 어긋나면 전체 거절하고 페이지를 만들지 않는다.
 * · 값은 파일 id만 받는다(주소는 받지 않고 여기서 만든다).
 * · 파일마다: 줄이 있고 · 올린 사람 본인 · **이 작업**에서 올림 · 올리기를 끝냄 · 같은 워크스페이스 · Storage 경로가 `<본인>/<파일 id>/…`.
 * · 경로는 서버가 다시 정규화한다. 정규화 뒤 같은 경로가 둘이면 거절, 같은 파일을 두 경로에 쓰는 것도 거절.
 * · 그림만 받는다(가져오기가 ZIP에서 꺼내 쓰는 것은 그림뿐 — 통째로 올렸을 때와 같게).
 */
function jobAssets(raw: unknown, job: ImportJob, uid: string, spaceId: string, zipName: string): AssetEntry[] {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return [];
  const pairs = Object.entries(raw as Record<string, unknown>);
  if (pairs.length > ZIP_IMPORT_LIMITS.entries) throw new ApiError(`${zipName}: Too many files in archive`, 400);
  // 이 작업에서 올리기를 끝낸 그림 수(글 묶음은 뺀다)
  const owned = Number((db.prepare('SELECT COUNT(*) AS n FROM files WHERE import_job_id = ? AND user_id = ? AND pending = 0 AND id <> ?').get(job.id, uid, job.pagesFileId ?? '') as { n: number }).n);
  if (pairs.length > owned) throw new ApiError(`${zipName}: the image list doesn’t match this import`, 400);
  const out: AssetEntry[] = [];
  const paths = new Set<string>();
  const ids = new Set<string>();
  const one = db.prepare('SELECT id, user_id, space_id, name, storage_path, pending, import_job_id FROM files WHERE id = ?');
  for (const [k, v] of pairs) {
    const slashed = slashZipName(k);
    const name = normalizeZipName(slashed);
    if (!name || zipNameSkipped(slashed) || zipNameHidden(name) || zipPathTooLong(name) || !IMAGE_EXT.test(name)) throw new ApiError(`${zipName}: ${k.slice(0, 80)} can’t be used as an image path`, 400);
    if (paths.has(name)) throw new ApiError(`${zipName}: ${name} is listed twice`, 400);
    paths.add(name);
    const id = typeof v === 'string' && UUID.test(v) ? v : '';
    const row = id ? (one.get(id) as { id: string; user_id: string; space_id: string | null; name: string; storage_path: string | null; pending: number; import_job_id: string | null } | undefined) : undefined;
    const parts = (row?.storage_path ?? '').split('/');
    if (!row || row.id === job.pagesFileId || row.user_id !== uid || row.import_job_id !== job.id || Number(row.pending) || row.space_id !== spaceId || parts.length !== 3 || parts[0] !== uid || parts[1] !== row.id) {
      throw new ApiError(`${zipName}: the image list doesn’t match this import`, 400);
    }
    if (ids.has(row.id)) throw new ApiError(`${zipName}: the same image was listed twice`, 400);
    ids.add(row.id);
    out.push({ name, data: Buffer.alloc(0), url: `/files/${row.id}/${encodeURIComponent(row.name)}`, fileId: row.id });
  }
  return out;
}

/** : about 120 files per 12 hours per user. */
export function importRateLimit(uid: string, files: number) {
  for (let i = 0; i < files; i++) {
    if (!hit(`import:${uid}`, 120, 12 * 3600_000)) throw new RateLimitError('You’ve imported a lot of files recently. Try again in a few hours.');
  }
}

/** Database block (inline or full page) the user may add rows to, with its collection. */
function databaseOrThrow(blockId: unknown, uid: string): { block: BlockRecord; col: CollectionRecord } {
  const block = getRecord<BlockRecord>('block', String(blockId ?? ''));
  if (!block || blockRole(block.id, uid) === 'none') throw new ApiError('Not found', 404);
  if (block.type !== 'collection_view' && block.type !== 'collection_view_page') throw new ApiError('Merge with CSV works on databases', 400);
  const col = block.collection_id ? getRecord<CollectionRecord>('collection', block.collection_id) : undefined;
  if (!col || col.parent_id !== block.id) throw new ApiError('Open the original database to merge a CSV', 400);
  if (!roleAtLeast(blockRole(block.id, uid), 'read_and_write')) throw new ApiError('You need edit access to add rows', 403);
  return { block, col };
}

function csvRowsOf(name: string, data: Buffer): string[][] {
  if (/\.xlsx$/i.test(name)) return xlsxToRows(data);
  const text = decodeText(data);
  return /\.tsv$/i.test(name) ? tsvToRows(text) : parseCsv(text);
}

const MERGEABLE: PropertyType[] = ['title', 'text', 'number', 'select', 'multi_select', 'status', 'date', 'checkbox', 'url', 'email', 'phone_number'];


// ── 강의 일정 한 번 가져오기 — 미리보기(쓰기 0) ────────────────────────────────────────────────────────
// 2026-11-20 WS-LECTURE-PREVIEW-ONLY(플랜 docs/PLAN_20261120_NOTION_LECTURE_IMPORT.md §19). 확정 저장은 아래 commitLectureImport(2026-11-21).

const LECTURE_FIELD_MAX = 512;
/** 미리보기 전용 요청 한도(§19-5 제안 1안): 회원당 10분 30회. 가져오기 횟수(`import:`)와 따로 센다 */
export const LECTURE_PREVIEW_LIMIT = { max: 30, windowMs: 10 * 60_000 };

type LectureTarget = { kind: 'new' } | { kind: 'table'; blockId: string };
interface LecturePreviewRequest {
  spaceId: string; url: string; name: string; target: LectureTarget;
  mapping: { title: string; date: string }; timeZone: string; wallClock: boolean;
}

const lectureText = (x: unknown): x is string => typeof x === 'string' && x.length > 0 && x.length <= LECTURE_FIELD_MAX;

/** 요청 칸의 형·길이만 본다(§19-2 「경계」 — 400, 공개 code 없음). 내용의 옳고 그름은 뒤 단계가 본다 */
function lecturePreviewRequest(body: any): LecturePreviewRequest {
  const bad = () => new ApiError('요청 형식이 올바르지 않습니다.', 400);
  const b = body && typeof body === 'object' ? body : {};
  const t = b.target;
  if (!lectureText(b.spaceId) || !lectureText(b.url) || !lectureText(b.timeZone)) throw bad();
  if (b.name !== undefined && !lectureText(b.name)) throw bad();
  if (!b.mapping || typeof b.mapping !== 'object' || !lectureText(b.mapping.title) || !lectureText(b.mapping.date)) throw bad();
  if (typeof b.wallClock !== 'boolean') throw bad();
  if (!t || typeof t !== 'object' || (t.kind !== 'new' && t.kind !== 'table')) throw bad();
  if (t.kind === 'table' && !lectureText(t.blockId)) throw bad();
  return {
    spaceId: b.spaceId, url: b.url, name: b.name ?? 'lecture.csv',
    target: t.kind === 'table' ? { kind: 'table', blockId: t.blockId } : { kind: 'new' },
    mapping: { title: b.mapping.title, date: b.mapping.date }, timeZone: b.timeZone, wallClock: b.wallClock,
  };
}

/** 파일 전체 오류 → 공개 오류(§19-2): 행 수 초과는 413 too_many_rows, 나머지는 400 file_invalid + 그 파일에 대한 사유만 */
function lectureFileError(e: AssembleFileError): ApiError {
  if (e.code === 'too_many_rows') return new ApiError('한 번에 가져올 수 있는 줄 수를 넘었습니다.', 413, { code: 'too_many_rows', limit: e.limit });
  const detail: { reason: string; line?: number; column?: number } = { reason: e.code };
  if ('line' in e && typeof e.line === 'number') detail.line = e.line;
  if ('column' in e && typeof e.column === 'number') detail.column = e.column;
  return new ApiError('파일을 읽을 수 없습니다. 파일 형식을 확인해 주세요.', 400, { code: 'file_invalid', detail });
}

const plainText = (rt: unknown) => (Array.isArray(rt) ? rt.map((d) => (Array.isArray(d) && typeof d[0] === 'string' ? d[0] : '')).join('') : '');
/** 날짜 속성 칸에 든 날짜 값(언급 `['d', 값]`) — 없으면 undefined */
function dateOfCell(rt: unknown): DateValue | undefined {
  if (!Array.isArray(rt)) return undefined;
  for (const seg of rt as RichText) {
    const marks = Array.isArray(seg) ? (seg as any)[1] : undefined;
    if (!Array.isArray(marks)) continue;
    for (const m of marks) if (Array.isArray(m) && m[0] === 'd' && m[1] && typeof m[1] === 'object') return m[1] as DateValue;
  }
  return undefined;
}

/**
 * 대상 표에서 중복 판정에 쓸 기존 행(§19-4): 이 회원에게 보이는 살아 있는 행만(`visibleRows` — 휴지통·템플릿·가려진 행 제외,
 * 가려진 속성은 지워진 채). 날짜 속성은 `lectureDateProp`이 정한 것. 제목이나 날짜 값이 없는 행은 넣지 않는다 — 값의 옳고 그름은 순수 모듈이 다시 본다.
 */
function lectureExistingRows(col: CollectionRecord, dateProp: string, uid: string): ExistingRow[] {
  const out: ExistingRow[] = [];
  for (const row of visibleRows(col.id, uid)) {
    const props = (row.properties ?? {}) as Record<string, unknown>;
    const title = plainText(props.title);
    const value = dateOfCell(props[dateProp]);
    if (!title || !value) continue;
    out.push({ id: row.id, title, value });
  }
  return out;
}

/**
 * 대상 표에서 중복 비교에 쓸 날짜 속성(2026-11-20 A2, Master `msg_e9dda18e3075`): 날짜 열 이름과 같은 이름의 날짜 속성이 **정확히 하나**면 그것,
 * 같은 이름이 하나도 없고 표의 날짜 속성이 **하나뿐**이면 그것. 그 밖(같은 이름이 둘 이상·날짜 속성이 없음·여럿인데 이름이 안 맞음)은
 * 몰래 「비교할 행 없음」으로 계산하지 않고 400(공개 코드 없음, 고정 안내)으로 멈춘다. 직접 고르는 화면은 별도 단위.
 */
const LECTURE_DATE_AMBIGUOUS = '대상 표에서 비교할 날짜 열을 하나로 정할 수 없습니다. 날짜 열 이름을 표의 날짜 속성 이름과 같게 맞추거나 날짜 속성이 하나뿐인 표를 골라 주세요.';
function lectureDateProp(col: CollectionRecord, dateColumnName: string): string {
  const dates = Object.entries(col.schema ?? {}).filter(([, p]) => p?.type === 'date');
  const named = dates.filter(([, p]) => String(p.name ?? '').trim() === dateColumnName.trim());
  if (named.length === 1) return named[0][0];
  if (named.length === 0 && dates.length === 1) return dates[0][0];
  throw new ApiError(LECTURE_DATE_AMBIGUOUS, 400);
}

/**
 * 미리보기가 읽는 올린 파일(2026-11-20 A2): **정확히 이 회원이 올렸고 올리기를 끝낸** 파일만. 올린 사람이 비어 있는 파일·남의 파일·
 * 올리는 중인 파일·없는 파일·모양이 틀린 주소는 모두 같은 404·같은 문구(파일 이름·경로·내용을 싣지 않는다).
 * 공용 `uploadOf`·`readStoredFile`은 올린 사람이 비어 있는 파일도 통과시키므로 이 명령만 따로 검증한다(다른 명령은 그대로).
 * Storage에 둔 큰 파일은 기존 `storedUpload`(소유·완료·경로·크기 재확인, 큰 파일 읽기 한도)로 읽는다.
 */
const LECTURE_FILE_NOT_FOUND = '올린 파일을 찾을 수 없습니다. 파일을 다시 올려 주세요.';
async function lectureUpload(url: string, name: string, uid: string, space: SpaceRecord, ctx: Ctx): Promise<{ id: string; data: Buffer }> {
  const notFound = () => new ApiError(LECTURE_FILE_NOT_FOUND, 404);
  const id = fileIdFromUrl(url) ?? (UUID.test(url) ? url : null);
  const row = id ? fileRow(id) : undefined;
  if (!row || typeof row.user_id !== 'string' || row.user_id !== uid || row.pending) throw notFound();
  const max = maxBytesFor(space, name);
  if (row.storage_path) {
    const f = await storedUpload(row.id, name, uid, max, ctx, new Set());
    if (!f) throw notFound();
    return { id: row.id, data: f.data };
  }
  const data = readFileContent(row.id);
  if (!data) throw notFound();
  if (data.length > max) throw new ApiError(`${Math.round(max / MB)} MB보다 큰 파일은 가져올 수 없습니다.`, 413);
  return { id: row.id, data };
}

const lectureStructure = (block: BlockRecord | undefined, col: CollectionRecord | undefined): PreviewStructure =>
  block && col
    ? { columns: Object.entries(col.schema ?? {}).map(([id, p]) => ({ id, name: String(p?.name ?? ''), type: String(p?.type ?? '') })), viewIds: [...(block.view_ids ?? [])] }
    : { columns: [], viewIds: [] };

/** 덧붙는 칸이 응답 끝에 붙을 때 늘어나는 정확한 바이트(본문은 항상 칸이 있는 객체라 쉼표 하나가 붙는다) */
const suffixBytes = (extra: Record<string, unknown>) => {
  const keys = Object.keys(extra);
  return keys.length ? responseBytes(extra) - 2 + 1 : 0;
};

// ── 강의 일정 한 번 가져오기 — 확정 저장(commitLectureImport) ───────────────────────────────────────────
// 2026-11-21 WS-LECTURE-CONFIRM-LOCAL A1(플랜 §6-2·§19-3 확정). 로컬 후보·미배포, 서명 키를 환경변수에서 읽는 연결은 아직 없다.

/** 회원 설정에 「공간 id → 강의 일정 표 블록 id」 묶음으로 적는다(공간마다 따로 — §6-2 지속 식별) */
export const LECTURE_SETTINGS_KEY = 'aww_lecture_schedule_db';
/** lockRecords가 정렬 뒤 잘라 내는 개수 — 이보다 많으면 부르기 전에 거절한다(§19-4) */
export const LECTURE_LOCK_MAX = 2000;
const LECTURE_TABLE_NAME = '강의 일정';
const LECTURE_PROP = { date: 'lDat', done: 'lDon', category: 'lCat' } as const;

function lectureTableMap(settings: UserSettingsRecord | undefined): Record<string, string> {
  const v = (settings?.settings as Record<string, unknown> | undefined)?.[LECTURE_SETTINGS_KEY];
  if (!v || typeof v !== 'object' || Array.isArray(v)) return {};
  const out: Record<string, string> = {};
  for (const [k, id] of Object.entries(v as Record<string, unknown>)) if (typeof id === 'string') out[k] = id;
  return out;
}

/** 이 회원이 이 공간에 만든 강의 일정 표(살아 있고 같은 공간의 전체 페이지 표만). 없어졌거나 옮겨졌으면 없는 것으로 본다(업무 현황판도 재사용) */
export function savedLectureTable(uid: string, spaceId: string): BlockRecord | undefined {
  const id = lectureTableMap(getRecord<UserSettingsRecord>('user_settings', uid))[spaceId];
  const b = id ? getRecord<BlockRecord>('block', id) : undefined;
  return b && b.alive !== false && b.space_id === spaceId && b.type === 'collection_view_page' ? b : undefined;
}

/** 새 「강의 일정」 표의 모양(§6-3): 제목·날짜(H:mm)·완료·분류, 기본 보기 달력(날짜 지정·날짜를 카드에 표시) + 표 보기 */
function lectureTableSpec(id: string, dateName: string): Spec {
  return {
    type: 'collection_view_page', id, icon: '🎓', text: LECTURE_TABLE_NAME,
    db: {
      name: LECTURE_TABLE_NAME,
      schema: {
        title: { name: '이름', type: 'title' },
        [LECTURE_PROP.date]: { name: dateName.trim() || '날짜', type: 'date' },
        [LECTURE_PROP.done]: { name: '완료', type: 'checkbox' },
        [LECTURE_PROP.category]: { name: '분류', type: 'select', options: [] },
      },
      rows: [],
      views: [
        { type: 'calendar', name: '달력', visible: [LECTURE_PROP.date, LECTURE_PROP.done, LECTURE_PROP.category] },
        { type: 'table', name: '전체', sort: [{ property: LECTURE_PROP.date, direction: 'ascending' }] },
      ],
    },
  };
}

/** 확정 저장의 표식 확인 결과 → 공개 오류(§19-2): 만료·구조만 따로, 나머지는 하나로 뭉친다. 키 없음·입력 오류는 앞 단계가 막았어야 하므로 500 */
function lectureTokenError(code: string): Error {
  if (code === 'expired') return new ApiError('미리보기 시간이 지났습니다. 미리보기를 다시 해 주세요.', 409, { code: 'preview_expired' });
  if (code === 'structure_changed') return new ApiError('미리보기 뒤 표가 바뀌었습니다. 미리보기를 다시 해 주세요.', 409, { code: 'table_changed' });
  if (code === 'key_missing' || code === 'input_invalid') return new Error(`lecture commit token: ${code}`);
  return new ApiError('미리보기 결과와 지금 요청이 맞지 않습니다. 미리보기를 다시 해 주세요.', 409, { code: 'preview_invalid' });
}

/**
 * 시험 전용: 저장 도중 실패를 주입한다(트랜잭션 전체가 되돌려지는지 확인 — 시험 T24). 운영에서는 부르지 않으며 부르면 멈춘다.
 * 'afterApply' = 행·표를 쓴 직후, 'beforeReadback' = 설정에 표 id를 쓴 뒤 다시 읽기 직전.
 */
type LectureCommitStage = 'afterApply' | 'beforeReadback';
let lectureCommitTestHook: ((stage: LectureCommitStage, info: { uid: string; spaceId: string; tableId: string }) => void) | undefined;
export function setLectureCommitTestHook(fn?: (stage: LectureCommitStage, info: { uid: string; spaceId: string; tableId: string }) => void) {
  if (process.env.NODE_ENV === 'production') throw new Error('test-only');
  lectureCommitTestHook = fn;
}

export const handlers: Record<string, Handler> = {
  async importFiles(ctx, { spaceId, parent, files, csvTypes }) {
    const uid = requireUser(ctx);
    const space = spaceOrThrow(spaceId, uid);
    const list = (Array.isArray(files) ? files : []).slice(0, MAX_FILES);
    if (!list.length) throw new ApiError('No files to import', 400);
    // 큰 ZIP 작업(2026-11-19): 글 파일 묶음 하나 + 그 작업에서 올린 그림 표. 이미 끝난 작업을 다시 부르면 새로 만들지 않고 처음 결과를 돌려준다
    const jobRef = list.find((f: any) => f?.job)?.job;
    let job: ImportJob | undefined;
    if (jobRef) {
      if (list.length !== 1) throw new ApiError('A large ZIP is imported on its own', 400);
      job = jobOrThrow(jobRef.id, uid, space.id);
      if (job.state !== 'open') {
        const done = JSON.parse(job.result ?? '{}') as { pageIds?: string[]; pages?: number; databases?: number };
        return { pageIds: done.pageIds ?? [], pages: done.pages ?? 0, databases: done.databases ?? 0, recordMap: { __version__: 3 }, repeated: true };
      }
    }
    importRateLimit(uid, list.length);
    let target: { id: string; table: 'space' | 'block' } = { id: space.id, table: 'space' };
    let afterBlockId: string | undefined;
    if (parent?.kind === 'page' && parent.pageId) {
      const p = getRecord<BlockRecord>('block', String(parent.pageId));
      if (!p || p.space_id !== space.id || !roleAtLeast(blockRole(p.id, uid), 'read_and_write')) throw new ApiError('You can’t import into this page', 403);
      target = { id: p.id, table: 'block' };
      if (typeof parent.afterBlockId === 'string' && p.content?.includes(parent.afterBlockId)) afterBlockId = parent.afterBlockId;
    }
    const types: Record<number, PropertyType | 'skip'> = {};
    if (csvTypes && typeof csvTypes === 'object') {
      for (const [k, v] of Object.entries(csvTypes)) if (/^\d{1,3}$/.test(k) && (v === 'skip' || CSV_COLUMN_TYPES.includes(v as PropertyType))) types[Number(k)] = v as PropertyType | 'skip';
    }
    const specs: Spec[] = [];
    const usedAssets = new Set<string>();
    // ZIP 안의 첨부·그림은 변환하면서 바로 저장된다 — 그 뒤 어느 단계에서든 가져오기가 거절되면(다른 파일 오류·권한·크기·동시 작업)
    // 이 요청이 저장한 파일 행을 지워 아무 블록도 가리키지 않는 파일이 남지 않게 한다(WS-NOTION-FLAT-EXPORT-IMPORT P2)
    const stored: string[] = [];
    const dropStored = () => {
      for (const fid of stored.splice(0)) {
        try {
          db.prepare('DELETE FROM files WHERE id = ? AND user_id = ?').run(fid, uid);
        } catch {
          /* 원래 오류를 가리지 않는다 */
        }
      }
    };
    // Storage에 둔 큰 파일은 하나씩 읽어 바로 변환한다(여러 개를 한꺼번에 메모리에 올리지 않는다)
    const seen = new Set<string>();
    try {
    for (const f of list) {
      // 큰 ZIP 작업이면 글 묶음이 이 작업에 등록된 파일인지부터 확인한다(읽어 오기 전에)
      if (job) assertJobPages(f?.url ?? f?.id, job, uid, space.id, String(f?.name ?? 'Untitled').slice(0, 255));
      const { name, file } = await uploadOf(f, uid, space, ctx, seen);
      if (job && !/\.zip$/i.test(name)) throw new ApiError('A large ZIP is imported on its own', 400);
      if (/\.zip$/i.test(name) || file.mime === 'application/zip') specs.push(...zipSpecs(file.data, uid, space.id, name, job ? jobAssets(jobRef.assets, job, uid, space.id, name) : [], usedAssets, stored, omittedFiles(f?.omitted, name)));
      else if (IMPORT_EXT.test(name)) specs.push(pageFromFile(name, file.data, uid, space.id, {}, types));
      else throw new ApiError(`${name}: this file type can’t be imported`, 400);
    }
    } catch (e) {
      dropStored();
      throw e;
    }
    // 2026-11-19(WS-20261119-02): 파일을 읽는 동안(Storage 대기) 권한·대상이 바뀌었을 수 있다. 네트워크 대기는 여기까지이고,
    // 이 아래는 한 트랜잭션에서 대상을 잠근 뒤(잠그면 요청 캐시가 비워져 최신 값) 다시 확인하고 적용한다.
    try {
    return tx(() => {
    lockRecords([target.table === 'block' ? { table: 'block', id: target.id } : { table: 'space', id: space.id }]);
    spaceOrThrow(space.id, uid);
    if (target.table === 'block') {
      const p = getRecord<BlockRecord>('block', target.id);
      if (!p || p.alive === false || p.space_id !== space.id || !roleAtLeast(blockRole(p.id, uid), 'read_and_write')) throw new ApiError('You can’t import into this page', 403);
      if (afterBlockId && !p.content?.includes(afterBlockId)) afterBlockId = undefined;
    }
    const builder = new OpsBuilder(space.id, uid);
    const rootIds: string[] = [];
    for (const s of specs) {
      const extra: Record<string, unknown> = {};
      if (target.table === 'space') extra.permissions = [{ type: 'user_permission', role: 'editor', user_id: uid }];
      rootIds.push(builder.block(s, target.id, target.table, extra));
      if (builder.blockCount > MAX_BLOCKS) throw new ApiError('Import is too large', 413);
    }
    const ops: Operation[] = builder.ops;
    if (target.table === 'space') {
      const sv = spaceViewOf(uid, space.id);
      if (!sv) throw new ApiError('Workspace view not found', 404);
      for (const id of [...rootIds].reverse()) ops.push({ pointer: { table: 'space_view', id: sv.id, spaceId: space.id }, path: ['private_pages'], command: 'listBefore', args: { id } });
    } else {
      let after: string | undefined = afterBlockId;
      if (!after) {
        const p = getRecord<BlockRecord>('block', target.id);
        after = p?.content?.[p.content.length - 1];
      }
      for (const id of rootIds) {
        ops.push({ pointer: { table: 'block', id: target.id, spaceId: space.id }, path: ['content'], command: 'listAfter', args: after ? { id, after } : { id } });
        after = id;
      }
    }
    const changes = applyTransactions(uid, [{ id: newId(), spaceId: space.id, debug: { userAction: 'importFiles' }, operations: ops }], ctx.clientId);
    const counts = countPages(specs);
    // 작업을 끝냄으로 표시하고 결과와 실제로 쓰인 그림을 적어 둔다(마무리 단계가 쓰이지 않은 그림만 지운다)
    if (job) {
      // 같은 작업으로 두 번 동시에 불렸으면 한쪽만 끝낸다(다른 쪽은 되돌려 페이지가 두 번 생기지 않게)
      const r = db.prepare("UPDATE import_jobs SET state = 'done', result = ? WHERE id = ? AND user_id = ? AND state = 'open'").run(JSON.stringify({ pageIds: rootIds, ...counts, used: [...usedAssets] }), job.id, uid);
      if (!r.changes) throw new JobTaken();
    }
    // 화면에 실어 보낼 범위는 개수와 바이트 예산으로 정한다(buildImportResponse) — 저장 결과와는 무관하다
    return buildImportResponse(uid, { pageIds: rootIds, ...counts }, changes, target);
    });
    } catch (e) {
      // 트랜잭션은 되돌려졌다 — 이 요청이 미리 저장한 첨부·그림 파일 행도 지운다
      dropStored();
      // 같은 작업이 그사이 다른 요청으로 끝났다(여기서 만든 것은 되돌려졌다) → 그 결과를 돌려준다. 취소된 작업이면 jobOrThrow가 409
      if (!(e instanceof JobTaken) || !job) throw e;
      const done = JSON.parse(jobOrThrow(job.id, uid, space.id).result ?? '{}') as { pageIds?: string[]; pages?: number; databases?: number };
      return { pageIds: done.pageIds ?? [], pages: done.pages ?? 0, databases: done.databases ?? 0, recordMap: { __version__: 3 }, repeated: true };
    }
  },

  /** CSV import step 2 (column mapping): header, inferred types and sample values; with blockId, the database to merge into. */
  async previewCsv(ctx, { spaceId, url, name, blockId }) {
    const uid = requireUser(ctx);
    const space = spaceOrThrow(spaceId, uid);
    // 합칠 대상의 편집 권한을 파일을 읽기 전에 확인한다(2026-11-19: 큰 파일은 Storage에서 읽어 오므로 순서를 앞당김)
    const mergeInto = blockId ? databaseOrThrow(blockId, uid) : undefined;
    const { file } = await uploadOf({ url, name }, uid, space, ctx);
    // 2026-11-19(Mac 검수 P3): 파일을 읽는 동안 워크스페이스에서 빠졌으면 내용을 돌려주지 않는다(캐시를 거치지 않고 다시 확인)
    withoutRequestCache(() => spaceOrThrow(spaceId, uid));
    let rows: string[][];
    try {
      rows = csvRowsOf(String(name ?? 'file.csv'), file.data);
    } catch (e) {
      throw new ApiError((e as Error).message, 400);
    }
    const header = (rows[0] ?? []).map((h, i) => h.trim() || (i === 0 ? 'Name' : `Column ${i + 1}`));
    const body = rows.slice(1);
    const columns = header.map((h, i) => ({
      index: i, name: h, type: i === 0 ? 'title' : inferColumnType(h, body.map((r) => r[i] ?? '')),
      samples: body.slice(0, 3).map((r) => (r[i] ?? '').slice(0, 80)),
    }));
    let target: { blockId: string; name: string; properties: { id: string; name: string; type: string }[] } | undefined;
    if (mergeInto) {
      // 파일을 읽는 동안 표가 바뀌었을 수 있다 → 캐시를 거치지 않고 권한과 열 목록을 다시 읽는다
      const { block, col } = withoutRequestCache(() => databaseOrThrow(blockId, uid));
      target = { blockId: block.id, name: (col.name ?? []).map((d) => d[0]).join(''), properties: Object.entries(col.schema).filter(([, p]) => MERGEABLE.includes(p.type)).map(([id, p]) => ({ id, name: p.name, type: p.type })) };
    }
    return { columns, rows: body.length, types: CSV_COLUMN_TYPES, target };
  },

  /**
   * 강의 일정 미리보기(§19-1·§19-3): 올린 CSV를 판정해 돌려준다. **DB 쓰기 0** — 회원 레코드도 만들지 않는다(실행기 READ_ONLY_MEMBER_RPCS).
   * 서명 키(ctx.lecturePreviewKey)가 있으면 표식(token·expiresAt)을 함께, 없으면 판정 칸만(저장할 수 없음을 화면이 안다).
   * 응답 상한은 표식 칸까지 넣은 최종 본문으로 잰다.
   */
  async previewLectureImport(ctx, body) {
    // 1. 로그인 → 요청 칸의 형
    const uid = requireUser(ctx);
    const req = lecturePreviewRequest(body);
    // 2. 공간 구성원 → 대상 표 편집 권한(파일을 읽기 전에). 다른 공간의 표는 볼 수 없는 표와 같은 404
    const space = spaceOrThrow(req.spaceId, uid);
    if (req.target.kind === 'table') {
      const { block, col } = databaseOrThrow(req.target.blockId, uid);
      if (block.space_id !== space.id) throw new ApiError('Not found', 404);
      lectureDateProp(col, req.mapping.date); // 모호하면 파일을 읽기 전에 400
    }
    // 3. 미리보기 전용 요청 한도(권한을 통과한 요청만 센다 — 메모리 카운터, DB 쓰기 아님)
    if (!hit(`lecture-preview:${uid}`, LECTURE_PREVIEW_LIMIT.max, LECTURE_PREVIEW_LIMIT.windowMs)) throw new RateLimitError('미리보기를 짧은 시간에 너무 많이 했습니다. 잠시 후 다시 시도해 주세요.');
    // 4. 올린 파일 읽기 — 정확히 이 회원·올리기 완료만(그 밖은 모두 같은 404) → 내용 해시
    const file = await lectureUpload(req.url, req.name, uid, space, ctx);
    const fileId = file.id;
    // 5. 파일을 읽는 동안 권한이 빠졌으면 내용을 돌려주지 않는다(캐시를 거치지 않고 다시 확인), 최신 표를 읽는다
    const target = withoutRequestCache(() => {
      const sp = spaceOrThrow(req.spaceId, uid);
      if (req.target.kind !== 'table') return undefined;
      const t = databaseOrThrow(req.target.blockId, uid);
      if (t.block.space_id !== sp.id) throw new ApiError('Not found', 404);
      return t;
    });
    // 6. 구조 → 행 수 → 시간대 → 열 지정 → 줄별 해석(순수 모듈)
    const existing = target ? withoutRequestCache(() => lectureExistingRows(target.col, lectureDateProp(target.col, req.mapping.date), uid)) : [];
    const judged = assembleLectureImport({ csv: decodeText(file.data), mapping: req.mapping, timeZone: req.timeZone, wallClock: req.wallClock, existing });
    if (!judged.ok) throw lectureFileError(judged.error);
    // 7. 서명 키가 있으면 표식 → 최종 본문으로 예산 확인. 32바이트 미만 키는 없는 키와 같다(표식 없이 판정만)
    const extra: Record<string, unknown> = {};
    const key = ctx.lecturePreviewKey instanceof Uint8Array && ctx.lecturePreviewKey.byteLength >= PREVIEW_KEY_MIN_BYTES ? ctx.lecturePreviewKey : undefined;
    if (key) {
      const intent: PreviewIntent = { userId: uid, spaceId: space.id, target: req.target, fileId, fileSha256: sha256Hex(file.data), mapping: req.mapping, timeZone: req.timeZone, wallClock: req.wallClock };
      const issued = issuePreviewToken(key, intent, lectureStructure(target?.block, target?.col), Date.now());
      if (!issued.ok) throw new Error(`lecture preview token: ${issued.code}`); // 앞 단계가 막았어야 하는 값 → 500(사유는 서버 기록에만)
      extra.token = issued.token;
      extra.expiresAt = issued.expiresAt;
    }
    const budget = ctx.lectureResponseBudget ?? LECTURE_RESPONSE_BUDGET;
    const built = buildLectureResponse(judged, { budget: budget - suffixBytes(extra) });
    if (!built.ok) throw new Error(`lecture preview response: ${built.error.code}`); // 500, 크기 값은 응답에 싣지 않는다
    const final = { ...built.body, ...extra };
    if (responseBytes(final) > budget) throw new Error('lecture preview response over budget');
    return final;
  },

  /**
   * 강의 일정 확정 저장(§19-1·§19-3 확정, §6-2): 표식을 확인하고 새 행만 넣는다. 미리보기의 결과를 믿지 않고 파일을 다시 읽어
   * 잠근 뒤의 최신 표로 처음부터 다시 판정한다. 1~11단계 어디서 멈춰도 DB 쓰기 0, 12단계 실패는 트랜잭션 전체 되돌림.
   * 실행기 READ_ONLY_MEMBER_RPCS — 회원 준비(ensureMember)·AI 키·예열·정시 작업·afterRpc 없이 가져오기 결과(표·행·설정의 표 id)만 쓴다.
   */
  async commitLectureImport(ctx, body) {
    // 1. 로그인 → 요청 칸의 형(표식은 글자열 1~256자만 — 내용은 9단계에서)
    const uid = requireUser(ctx);
    const req = lecturePreviewRequest(body);
    const token = body && typeof body === 'object' ? (body as Record<string, unknown>).token : undefined;
    if (typeof token !== 'string' || !token.length || token.length > 256) throw new ApiError('요청 형식이 올바르지 않습니다.', 400);
    // 2. 공간 구성원 → 대상 표 편집 권한(파일을 읽기 전에). 다른 공간의 표는 볼 수 없는 표와 같은 404
    const space = spaceOrThrow(req.spaceId, uid);
    let pre: { block: BlockRecord; col: CollectionRecord } | undefined;
    if (req.target.kind === 'table') {
      pre = databaseOrThrow(req.target.blockId, uid);
      if (pre.block.space_id !== space.id) throw new ApiError('Not found', 404);
      lectureDateProp(pre.col, req.mapping.date);
    }
    // 3. 서명 키 — 없으면(32바이트 미만 포함) 내려받기·차감·쓰기 없이 503 일반 오류. 권한 확인 뒤라 권한 없는 요청에 키 상태를 알리지 않는다
    const key = ctx.lecturePreviewKey instanceof Uint8Array && ctx.lecturePreviewKey.byteLength >= PREVIEW_KEY_MIN_BYTES ? ctx.lecturePreviewKey : undefined;
    if (!key) throw new ApiError('lecture commit key missing', 503);
    // 4. 가져오기 횟수 1회 차감(메모리 카운터 — 뒤에서 거절되거나 되돌려져도 되돌리지 않는다)
    importRateLimit(uid, 1);
    // 5. 올린 파일 다시 읽기(정확히 이 회원·올리기 완료만) → 내용 해시
    const file = await lectureUpload(req.url, req.name, uid, space, ctx);
    const fileSha256 = sha256Hex(file.data);
    const csv = decodeText(file.data);
    // 6. 파일 전체 오류(구조 → 행 수 → 시간대 → 열 지정)는 잠그기 전에 — 기존 행과 무관하다
    const firstPass = assembleLectureImport({ csv, mapping: req.mapping, timeZone: req.timeZone, wallClock: req.wallClock, existing: [] });
    if (!firstPass.ok) throw lectureFileError(firstPass.error);

    return tx(() => {
      // 7. 잠글 키를 모아 세고(2,000 초과면 부르기 전에 거절) → lockRecords 한 번(§6-2 묶음)
      const settings0 = getRecord<UserSettingsRecord>('user_settings', uid);
      const sv0 = spaceViewOf(uid, space.id);
      const preViews = pre ? [...(pre.block.view_ids ?? [])] : [];
      const ptrs: { table: string; id: string }[] = [];
      if (pre) ptrs.push({ table: 'block', id: pre.block.id }, { table: 'collection', id: pre.col.id }, ...preViews.map((id) => ({ table: 'collection_view', id })));
      ptrs.push({ table: 'space', id: space.id });
      if (sv0) ptrs.push({ table: 'space_view', id: sv0.id });
      if (settings0) ptrs.push({ table: 'user_settings', id: uid });
      const lockedKeys: ReadonlySet<string> = new Set(ptrs.map((p) => `${p.table}\u0000${p.id}`));
      if (lockedKeys.size > LECTURE_LOCK_MAX) throw new ApiError('표의 보기가 너무 많아 가져올 수 없습니다.', 409, { code: 'table_too_large' });
      lockRecords(ptrs);

      // 8. 잠근 뒤 최신 값으로: 공간 구성원 · 표 권한 · 잠근 대상과 지금 표가 같은지 · 새 표면 설정 행 있음과 표가 아직 없음
      spaceOrThrow(space.id, uid);
      let target: { block: BlockRecord; col: CollectionRecord } | undefined;
      let sv: SpaceViewRecord | undefined;
      if (pre) {
        target = databaseOrThrow(pre.block.id, uid);
        if (target.block.space_id !== space.id) throw new ApiError('Not found', 404);
        const nowViews = target.block.view_ids ?? [];
        if (target.col.id !== pre.col.id || nowViews.length !== preViews.length || nowViews.some((v) => !preViews.includes(v))) {
          throw new ApiError('가져오는 동안 표가 바뀌었습니다. 미리보기를 다시 해 주세요.', 409, { code: 'table_changed' });
        }
      } else {
        // 잠그기 전에도 있었던(그래서 잠근) 설정 행에만 쓴다 — 잠근 뒤에 생긴 행은 잠기지 않았다
        if (!settings0 || !getRecord<UserSettingsRecord>('user_settings', uid)) throw new ApiError('계정 설정을 준비한 뒤 다시 시도해 주세요.', 409, { code: 'settings_missing' });
        if (savedLectureTable(uid, space.id)) throw new ApiError('강의 일정 표가 방금 만들어졌습니다. 미리보기를 다시 해 주세요.', 409, { code: 'table_exists' });
        sv = spaceViewOf(uid, space.id);
        // 잠그지 않은 보기(잠근 뒤 새로 생긴 것)에는 쓰지 않는다
        if (!sv || sv.id !== sv0?.id) throw new ApiError('Workspace view not found', 404);
      }

      // 9. 잠근 뒤의 표로 구조 지문을 만들어 표식 확인
      const intent: PreviewIntent = { userId: uid, spaceId: space.id, target: req.target, fileId: file.id, fileSha256, mapping: req.mapping, timeZone: req.timeZone, wallClock: req.wallClock };
      const verified = verifyPreviewToken(key, token, intent, lectureStructure(target?.block, target?.col), Date.now());
      if (!verified.ok) throw lectureTokenError(verified.code);

      // 10. 보이는 살아 있는 행으로 중복 다시 판정(이 판정이 기준)
      const dateProp = target ? lectureDateProp(target.col, req.mapping.date) : LECTURE_PROP.date;
      const existing = target ? lectureExistingRows(target.col, dateProp, uid) : [];
      const judged = assembleLectureImport({ csv, mapping: req.mapping, timeZone: req.timeZone, wallClock: req.wallClock, existing });
      if (!judged.ok) throw new Error(`lecture commit judge: ${judged.error.code}`); // 6단계를 통과한 파일이므로 오지 않는다

      // 11. 응답 조립과 예산 확인 — 쓰기 전에(넣을 행 수·표 id를 미리 안다)
      const tableId = target ? target.block.id : newId();
      const written = { rows: judged.toWrite.length, tableId, createdTable: !target };
      const budget = ctx.lectureResponseBudget ?? LECTURE_RESPONSE_BUDGET;
      const built = buildLectureResponse(judged, { written, budget });
      if (!built.ok) throw new Error(`lecture commit response: ${built.error.code}`); // 500, 크기 값은 응답에 싣지 않는다
      if (responseBytes(built.body) > budget) throw new Error('lecture commit response over budget');

      // 12. 쓰기 한 번 → (새 표면) 설정에 표 id를 쓰고 다시 읽어 확인
      const now = Date.now();
      const ops: Operation[] = [];
      let colId: string;
      if (target) colId = target.col.id;
      else {
        const builder = new OpsBuilder(space.id, uid, now);
        builder.block(lectureTableSpec(tableId, req.mapping.date), space.id, 'space', { permissions: [{ type: 'user_permission', role: 'editor', user_id: uid }] });
        for (const op of builder.ops) {
          const a = op.args as Record<string, any>;
          if (op.pointer.table === 'collection') a.schema[LECTURE_PROP.date] = { ...a.schema[LECTURE_PROP.date], time_format: 'H:mm' };
          if (op.pointer.table === 'collection_view' && a.type === 'calendar') a.query2 = { ...(a.query2 ?? {}), calendar_by: LECTURE_PROP.date };
        }
        const pageOp = builder.ops.find((o) => o.pointer.table === 'block' && o.pointer.id === tableId);
        colId = String((pageOp?.args as Record<string, unknown> | undefined)?.collection_id ?? '');
        if (!colId) throw new Error('lecture commit: table build failed');
        ops.push(...builder.ops, { pointer: { table: 'space_view', id: sv!.id, spaceId: space.id }, path: ['private_pages'], command: 'listBefore', args: { id: tableId } });
      }
      for (const w of judged.toWrite) {
        const id = newId();
        ops.push({
          pointer: { table: 'block', id, spaceId: space.id }, path: [], command: 'set',
          args: {
            id, type: 'page', properties: { title: [[w.title]], [dateProp]: encodeDate(w.value) }, parent_id: colId, parent_table: 'collection', space_id: space.id, alive: true,
            created_time: now, created_by_id: uid, created_by_table: 'lit_user', last_edited_time: now, last_edited_by_id: uid, last_edited_by_table: 'lit_user',
          },
        });
      }
      if (ops.length) {
        const txn = [{ id: newId(), spaceId: space.id, debug: { userAction: 'commitLectureImport' }, operations: ops }];
        // 기존 표에 합치기는 mergeCsv와 같이 회원의 편집으로(표·속성 잠금 규칙 적용), 새 표는 importFiles와 같이
        // 7단계에서 잠근 키를 그대로 넘긴다 — 안쪽에서 다시 잠그지 않고, 잠그지 않은 기존 레코드를 쓰려 하면 전체 되돌림(A2)
        if (target) applyTransactions(uid, txn, ctx.clientId, { userInitiated: true, prelocked: lockedKeys });
        else applyTransactions(uid, txn, ctx.clientId, { prelocked: lockedKeys });
      }
      lectureCommitTestHook?.('afterApply', { uid, spaceId: space.id, tableId });
      if (!target) {
        const s = getRecord<UserSettingsRecord>('user_settings', uid);
        if (!s) throw new Error('lecture commit: settings vanished');
        const map = { ...lectureTableMap(s), [space.id]: tableId };
        putRecord('user_settings', { ...s, version: (s.version ?? 0) + 1, settings: { ...s.settings, [LECTURE_SETTINGS_KEY]: map } } as UserSettingsRecord);
        lectureCommitTestHook?.('beforeReadback', { uid, spaceId: space.id, tableId });
        const back = withoutRequestCache(() => lectureTableMap(getRecord<UserSettingsRecord>('user_settings', uid))[space.id]);
        if (back !== tableId) throw new Error('lecture commit: settings readback mismatch'); // 전체 되돌림 → 500
      }
      return built.body;
    });
  },

  /** "Merge with CSV": append the CSV's rows to an existing database (no updates of existing rows, as expected). */
  async mergeCsv(ctx, { blockId, url, name, mapping }) {
    const uid = requireUser(ctx);
    const pre = databaseOrThrow(blockId, uid);
    const space = spaceOrThrow(pre.block.space_id, uid);
    importRateLimit(uid, 1);
    const { file } = await uploadOf({ url, name }, uid, space, ctx);
    let rows: string[][];
    try {
      rows = csvRowsOf(String(name ?? 'file.csv'), file.data);
    } catch (e) {
      throw new ApiError((e as Error).message, 400);
    }
    if (rows.length < 2) throw new ApiError('The CSV has no rows', 400);
    if (rows.length > 10_001) throw new ApiError('Merge up to 10,000 rows at a time', 413);
    // 2026-11-19(WS-20261119-02, Mac 검수 P2): 파일을 읽는 동안(Storage 대기) 다른 요청이 같은 표에 열·옵션을 더했을 수 있다.
    // 아래는 열 목록 전체(schema)를 통째로 써넣으므로, 대기 전에 읽어 둔 값으로 만들면 그사이 생긴 열이 사라진다.
    // → 네트워크 대기는 여기까지. 한 트랜잭션에서 표·컬렉션·보기를 잠그고(잠그면 요청 캐시가 비워져 최신 값),
    //   권한·대상을 다시 확인한 뒤 **최신 스키마**에 합친다. 같은 표의 두 요청은 잠금 순서대로 차례로 처리된다.
    return tx(() => {
    const preViews = pre.block.view_ids ?? [];
    lockRecords([{ table: 'block', id: pre.block.id }, { table: 'collection', id: pre.col.id }, ...preViews.map((id) => ({ table: 'collection_view', id }))]);
    const { block, col } = databaseOrThrow(blockId, uid);
    spaceOrThrow(block.space_id, uid);
    const nowViews = block.view_ids ?? [];
    // 잠근 대상과 지금 표가 가리키는 대상이 다르면(컬렉션이 바뀜·보기가 늘거나 줄어듦) 잠그지 않은 것을 고치게 되므로 멈춘다
    if (col.id !== pre.col.id || block.space_id !== pre.block.space_id || nowViews.length !== preViews.length || nowViews.some((v) => !preViews.includes(v))) {
      throw new ApiError('가져오는 동안 표가 바뀌었습니다. 다시 시도해 주세요.', 409);
    }
    const header = rows[0].map((h) => h.trim());
    const schema = { ...col.schema };
    const byName = new Map(Object.entries(schema).map(([id, p]) => [p.name.trim().toLowerCase(), id]));
    const target: (string | null)[] = [];
    const newProps: Record<string, any> = {};
    header.forEach((h, i) => {
      const m = mapping && typeof mapping === 'object' ? (mapping as Record<string, string>)[String(i)] : undefined;
      if (m === 'skip') return void target.push(null);
      // 2026-11-19(Mac 검수 P2): 사용자가 직접 고른 열이 파일을 읽는 동안 사라졌거나 **종류가 달라졌으면** 멈추고 알린다
      // (줄·열 변화 없음). 같은 이름의 새 열을 만들어 넣지 않고, 글자 → 숫자처럼 넣을 수 있는 종류끼리 바뀐 경우에도 넣지 않는다
      // (고를 때 본 종류로 값을 해석하면 「00723」이 723이 되는 식으로 값이 달라진다). 처음부터 없던 id는 예전 동작 그대로.
      const was = m && m !== 'new' ? pre.col.schema[m] : undefined;
      if (was && (!schema[m!] || schema[m!].type !== was.type)) {
        throw new ApiError('가져오는 동안 선택한 열이 바뀌었습니다. 열 연결을 다시 확인해 주세요.', 409);
      }
      if (m && m !== 'new' && schema[m] && MERGEABLE.includes(schema[m].type)) return void target.push(m);
      if (!m && i === 0 && !byName.has(h.toLowerCase())) return void target.push('title');
      const existing = byName.get(h.toLowerCase());
      if (!m && existing && MERGEABLE.includes(schema[existing].type)) return void target.push(existing);
      if (!h) return void target.push(null);
      // unmatched column → a new Text property
      let id = shortPropId();
      while (schema[id]) id = shortPropId();
      schema[id] = { name: h, type: 'text' };
      newProps[id] = schema[id];
      byName.set(h.toLowerCase(), id);
      target.push(id);
    });
    const ops: Operation[] = [];
    const sp = block.space_id;
    // select / multi-select / status options that the CSV introduces
    const optionsAdded = new Map<string, Set<string>>();
    const now = Date.now();
    const rowIds: string[] = [];
    for (const r of rows.slice(1)) {
      if (r.every((c) => !c.trim())) continue;
      const properties: Record<string, any> = {};
      target.forEach((pid, i) => {
        if (!pid) return;
        const raw = (r[i] ?? '').trim();
        if (!raw) return;
        const prop = schema[pid];
        let v: any = raw;
        if (prop.type === 'number') v = Number(raw.replace(/[$€£₩¥,%\s]/g, ''));
        else if (prop.type === 'date') {
          const d = parseDateCell(raw);
          if (!d) return;
          // 이식판(2026-11-11): 날짜 뒤 「HH:MM」 시간은 버리지 않고 함께 넣는다
          const tm = /^S+[ T](d{1,2}):(d{2})/.exec(raw);
          v = tm && Number(tm[1]) < 24 ? { date: d, time: `${tm[1].padStart(2, '0')}:${tm[2]}` } : { date: d };
        } else if (prop.type === 'multi_select') v = raw.split(',').map((x) => x.trim()).filter(Boolean);
        if (prop.type === 'select' || prop.type === 'status' || prop.type === 'multi_select') {
          const known = new Set((prop.options ?? []).map((o) => o.value));
          for (const val of Array.isArray(v) ? v : [v]) if (!known.has(val)) optionsAdded.set(pid, (optionsAdded.get(pid) ?? new Set()).add(val));
        }
        const enc = encodeRowValue(prop, v);
        if (enc) properties[pid] = enc;
      });
      const id = newId();
      rowIds.push(id);
      ops.push({
        pointer: { table: 'block', id, spaceId: sp }, path: [], command: 'set',
        args: { id, type: 'page', properties, parent_id: col.id, parent_table: 'collection', space_id: sp, alive: true, created_time: now, created_by_id: uid, created_by_table: 'lit_user', last_edited_time: now, last_edited_by_id: uid, last_edited_by_table: 'lit_user' },
      });
    }
    const COLORS = ['gray', 'brown', 'orange', 'yellow', 'green', 'blue', 'purple', 'pink', 'red'];
    for (const [pid, vals] of optionsAdded) {
      const prop = schema[pid];
      const opts = [...(prop.options ?? [])];
      for (const v of vals) opts.push({ id: newId(), value: v, color: COLORS[opts.length % COLORS.length] });
      schema[pid] = { ...prop, options: opts };
      if (prop.type === 'status' && prop.groups?.length) {
        const added = opts.slice((prop.options ?? []).length).map((o) => o.id);
        schema[pid].groups = prop.groups.map((g, gi) => (gi === 0 ? { ...g, optionIds: [...g.optionIds, ...added] } : g));
      }
    }
    if (Object.keys(newProps).length || optionsAdded.size) ops.unshift({ pointer: { table: 'collection', id: col.id, spaceId: sp }, path: ['schema'], command: 'set', args: schema });
    // new columns show up in every table view
    if (Object.keys(newProps).length) {
      for (const vid of block.view_ids ?? []) {
        const v = getRecord<any>('collection_view', vid);
        if (!v || v.type !== 'table') continue;
        const list = [...((v.format?.table_properties ?? []) as any[]), ...Object.keys(newProps).map((p) => ({ property: p, visible: true, width: 200 }))];
        ops.push({ pointer: { table: 'collection_view', id: vid, spaceId: sp }, path: ['format', 'table_properties'], command: 'set', args: list });
      }
    }
    // a user-initiated write: lock database and property access apply as to Workspace edits (dbaccess.ts)
    const changes = applyTransactions(uid, [{ id: newId(), spaceId: sp, debug: { userAction: 'mergeCsv' }, operations: ops }], ctx.clientId, { userInitiated: true });
    const rm = new RecordMapBuilder(uid);
    for (const ch of changes) rm.add(ch.table, ch.record);
    return { added: rowIds.length, newProperties: Object.values(newProps).map((p) => p.name), recordMap: rm.map };
    });
  },
};
