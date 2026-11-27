// Import panel (Settings › Import body and the Import modal): "Discover / Completed" pills, drag-and-drop zone,
// "File-based imports" and "Third-party imports" grids with consistent card styling and layout,
// 24px icons, grid minmax(240px,1fr) gap 4px 20px; dashed blue drop zone radius 8 padding 32).
// Every tile imports files: CSV (+ TSV / Excel, with a column-mapping step), PDF, Text & Markdown, HTML, Word (docx);
// third-party tiles take supported provider export files; account-based migration isn't available.
import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { Icon } from '../../components/Icon.tsx';
import { api, uploadFile, ApiError } from '../../lib/api.ts';
import { isLargeZip, prepareLargeZip, settleLargeZip, type LargeZipDeps } from './largeZipImport.ts';
import { ZipReadError } from './zipReader.ts';
import { loadImportPending, type ImportDeferred } from './importPending.ts';
import { records } from '../../lib/store/records.ts';
import { useSession } from '../../lib/store/session.ts';
import { useUI } from '../../lib/store/ui.ts';
import { openPage } from '../../lib/router.ts';
import { t, tx } from '../shell/i18n.ts';
import { CsvMapping, type CsvPreview } from './CsvMapping.tsx';
import { LectureImport } from './LectureImport.tsx';
import { lectureTableFromSettings } from './lectureImportModel.ts';
import '../templates/icons.tsx';
import './import.css';

type SourceKind = 'any' | 'csv' | 'lecture' | 'pdf' | 'markdown' | 'html' | 'word' | 'thirdparty';
export type ImportKind = 'csv' | 'lecture' | 'pdf' | 'markdown' | 'html' | 'word' | 'zip' | 'asana' | 'confluence' | 'trello' | 'workflowy' | 'evernote' | 'jira' | 'monday' | 'quip' | 'gdocs';

interface Source {
  id: string;
  title: string;
  caption: string;
  icon: string;
  kind: SourceKind;
  accept?: string;
}

const FILE_SOURCES = (): Source[] => [
  { id: 'csv', title: t('lp.import.csv', 'CSV'), caption: t('lp.import.import_structured_spreadsheet_data', 'Import structured spreadsheet data'), icon: 'viewTable', kind: 'csv', accept: '.csv,.tsv,.xlsx,text/csv' },
  // 2026-11-21 WS-LECTURE-IMPORT-UI-LOCAL A1: 노션 강의 일정 CSV를 달력 표로 한 번 가져오기(미리보기 → 저장)
  { id: 'lecture', title: t('lp.import.lecture_tile', '강의 일정'), caption: t('lp.import.lecture_tile_caption', '노션에서 내보낸 강의 일정 CSV를 달력 표로 한 번 가져오기'), icon: 'dbViewCalendar', kind: 'lecture', accept: '.csv,text/csv' },
  { id: 'pdf', title: t('lp.import.pdf', 'PDF'), caption: t('lp.import.pull_content_out_of_pdf_files', 'Pull content out of PDF files'), icon: 'filePdfDoc', kind: 'pdf', accept: '.pdf,application/pdf' },
  { id: 'markdown', title: t('lp.import.text_markdown', 'Text & Markdown'), caption: t('lp.import.bring_in_notes_from_plain_text', 'Bring in notes, from plain text to rich formatting'), icon: 'fileText', kind: 'markdown', accept: '.md,.markdown,.txt,.zip,text/markdown,text/plain,application/zip' },
  { id: 'html', title: t('lp.import.html', 'HTML'), caption: t('lp.import.bring_in_web_pages_keeping_their', 'Bring in web pages, keeping their structure'), icon: 'codeBrackets', kind: 'html', accept: '.html,.htm,.zip,text/html' },
  { id: 'word', title: t('lp.import.word', 'Word'), caption: t('lp.import.convert_word_docs_to_litpage_pages', 'Convert Word docs to Workspace pages'), icon: 'importWord', kind: 'word', accept: '.docx,application/vnd.openxmlformats-officedocument.wordprocessingml.document' },
];

const THIRD_PARTY = (): Source[] => [
  { id: 'asana', title: tx('Asana'), caption: t('lp.import.carry_over_tasks_and_projects', 'Carry over tasks and projects'), icon: 'importAsana', kind: 'thirdparty', accept: '.csv,.xlsx' },
  { id: 'confluence', title: tx('Confluence'), caption: t('lp.import.move_your_team_s_documentation', "Move your team’s documentation"), icon: 'importConfluence', kind: 'thirdparty', accept: '.zip,.html,.htm' },
  { id: 'trello', title: tx('Trello'), caption: t('lp.import.import_boards_together_with_their_cards', 'Import boards together with their cards'), icon: 'importTrello', kind: 'thirdparty', accept: '.json,application/json' },
  { id: 'workflowy', title: tx('Workflowy'), caption: t('lp.import.pull_in_lists_and_outlines', 'Pull in lists and outlines'), icon: 'importWorkflowy', kind: 'thirdparty', accept: '.opml,.txt' },
  { id: 'evernote', title: tx('Evernote'), caption: t('lp.import.transfer_notebooks_and_the_notes_inside', 'Transfer notebooks and the notes inside'), icon: 'importEvernote', kind: 'thirdparty', accept: '.enex' },
  { id: 'jira', title: tx('Jira'), caption: t('lp.import.bring_in_projects_along_with_their', 'Bring in projects along with their issues'), icon: 'importJira', kind: 'thirdparty', accept: '.csv,.xlsx' },
  { id: 'monday', title: tx('Monday.com'), caption: t('lp.import.move_workspaces_and_tasks', 'Move workspaces and tasks'), icon: 'importMonday', kind: 'thirdparty', accept: '.xlsx,.csv' },
  { id: 'quip', title: tx('Quip'), caption: t('lp.import.import_shared_documents', 'Import shared documents'), icon: 'importQuip', kind: 'thirdparty', accept: '.docx,.html,.htm,.md' },
  { id: 'gdocs', title: tx('Google Docs'), caption: t('lp.import.import_your_documents_with_ease', 'Import your documents with ease'), icon: 'importGoogleDocs', kind: 'thirdparty', accept: '.docx,.html,.htm' },
];

const SUPPORTED = /\.(md|markdown|txt|csv|tsv|html?|zip|docx|pdf|xlsx|opml|enex|json)$/i;
const SHEET = /\.(csv|tsv|xlsx)$/i;
const ANY_ACCEPT = '.md,.markdown,.txt,.csv,.tsv,.xlsx,.html,.htm,.zip,.docx,.pdf,.opml,.enex';
const HISTORY_KEY = 'nc:importHistory';
const liveRegionStyle: CSSProperties = {
  position: 'absolute',
  width: 1,
  height: 1,
  overflow: 'hidden',
  clipPath: 'inset(50%)',
  whiteSpace: 'nowrap',
};

interface HistoryEntry {
  time: number;
  files: string[];
  pageIds: string[];
  pages: number;
  databases: number;
  spaceId: string;
  /** 저장은 끝났지만 일부 레코드를 이 화면에 불러오지 못했다(새로 고치면 보인다) */
  viewIncomplete?: boolean;
}

/**
 * 2026-11-27 WS-ZIP-LARGE-ATTACHMENT-NOTICE: 이번 가져오기의 완료 결과 = 이력 모양 + 50MB 넘는 ZIP에서 넣지 못한 파일
 * (숨김·중복 제외, 최대 OMITTED_KEEP개). 빠진 파일 목록은 완료 창에만 쓰고 이력(localStorage)에는 저장하지 않는다.
 */
type ImportResultEntry = HistoryEntry & {
  omitted?: OmittedFile[];
  /** omitted에 다 싣지 못한 나머지 수 */
  omittedMore?: number;
};

type OmittedFile = { name: string; reason: string; size?: number };
/** 완료 창에 줄로 보여 주는 빠진 파일 수의 상한 — 나머지는 수만 센다 */
const OMITTED_KEEP = 50;
/** 서버 본문 안내(import.ts MISSING_WHY)와 같은 사유 문구 */
const OMITTED_WHY: Record<string, string> = {
  too_large: '원본이 커서 함께 보관하지 않았습니다(파일당 50MB까지).',
  unsupported: '가져오기가 지원하지 않는 형식이라 보관하지 않았습니다.',
  nested_zip: '압축 파일 안의 압축 파일이라 보관하지 않았습니다.',
  encrypted: '암호가 걸려 있어 꺼내지 못했습니다.',
  bad_method: '지원하지 않는 압축 방식이라 꺼내지 못했습니다.',
  path: '파일 경로가 너무 길어 꺼내지 못했습니다.',
  upload_failed: '올리지 못했습니다.',
};
/** 「📎 이름 — (크기) 사유」 — 서버 missingNote와 같은 모양(원본 안내 문장은 본문에만) */
function omittedLine(f: OmittedFile): string {
  const MB = 1024 * 1024;
  const size = typeof f.size === 'number' && f.size >= 0 ? `(${f.size >= MB ? `${Math.round(f.size / MB)}MB` : `${Math.ceil(f.size / 1024)}KB`}) ` : '';
  return `📎 ${f.name.split('/').pop() || f.name} — ${size}${OMITTED_WHY[f.reason] ?? '가져오지 못했습니다.'}`;
}

function readHistory(): HistoryEntry[] {
  try {
    return JSON.parse(localStorage.getItem(HISTORY_KEY) ?? '[]') as HistoryEntry[];
  } catch {
    return [];
  }
}

function pushHistory(e: HistoryEntry) {
  try {
    localStorage.setItem(HISTORY_KEY, JSON.stringify([e, ...readHistory()].slice(0, 30)));
  } catch {
    /* ignore */
  }
}

type Status =
  | { state: 'idle' }
  | { state: 'working'; label: string; progress: number }
  | { state: 'mapping'; preview: CsvPreview; file: Uploaded }
  | { state: 'lecture'; header: string[]; file: Uploaded }
  | { state: 'done'; entry: ImportResultEntry }
  | { state: 'error'; message: string };

export interface Uploaded {
  name: string;
  url: string;
  /** 2026-11-19: 50MB 넘는 ZIP — 그림은 따로 올렸고 이 표로 본문에 다시 연결된다(largeZipImport.ts) */
  job?: { id: string; assets: Record<string, string> };
  /** 50MB 넘는 ZIP에서 올리지 못한 파일 — 서버가 본문에 안내를 남긴다 */
  omitted?: { name: string; reason: string; size?: number }[];
}

/** 큰 ZIP 가져오기가 서버와 주고받는 통로(브라우저) */
function largeZipDeps(spaceId: string): LargeZipDeps {
  return {
    async job(body) {
      const res = await fetch('/api/upload/large', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body), credentials: 'same-origin' });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new ApiError(res.status, 'UploadError', json?.message ?? tx('Upload failed'), json);
      return json;
    },
    async put(uploadUrl, data, type) {
      try {
        return (await fetch(uploadUrl, { method: 'PUT', headers: { 'content-type': type, 'x-upsert': 'false' }, body: data })).ok;
      } catch {
        return false;
      }
    },
    uploadPages: (zip, name) => uploadFile(zip, name, spaceId),
    confirmReplace: () => window.confirm(tx('Another large import hasn’t finished. Cancel it and start this one?')),
  };
}

export interface ImportTarget {
  parentPageId?: string;
  /** insert after this block of the parent page (slash /import) */
  afterBlockId?: string;
}

/** Upload the supported files (progress 0 → 0.8); returns them with the names of skipped files. */
export async function uploadImportFiles(
  files: File[],
  onProgress?: (label: string, progress: number) => void,
  onOmission?: (message: string) => void,
): Promise<{ uploaded: Uploaded[]; skipped: string[] }> {
  const spaceId = useSession.getState().spaceId ?? '';
  const ok = files.filter((f) => SUPPORTED.test(f.name));
  const skipped = files.filter((f) => !SUPPORTED.test(f.name)).map((f) => f.name);
  if (!ok.length) throw new Error(t('lp.import.this_file_type_can_t_be', 'This file type can’t be imported. Try Markdown, CSV, Excel, HTML, Word, PDF or ZIP.'));
  const uploaded: Uploaded[] = [];
  // 2026-11-19: 50MB 넘는 ZIP은 통째로 올리지 못하므로 안의 그림을 하나씩 올린다. 다른 파일과 섞지 않고 하나씩만
  if (ok.some(isLargeZip) && ok.length > 1) throw new Error(tx('Import ZIP files over 50 MB one at a time'));
  for (let i = 0; i < ok.length; i++) {
    onProgress?.(`${t('lp.import.importing', 'Importing…')} ${ok[i].name}`, (i / (ok.length + 1)) * 0.8);
    if (isLargeZip(ok[i])) {
      let p;
      try {
        p = await prepareLargeZip(ok[i], ok[i].name, spaceId, largeZipDeps(spaceId), (done, total) => onProgress?.(`${tx('Uploading images')} ${done} / ${total}`, 0.05 + (done / Math.max(1, total)) * 0.75));
      } catch (e) {
        throw e instanceof ZipReadError ? new Error(tx(e.message)) : e;
      }
      // 가져오기가 쓰지 않는 파일(동영상·첨부)은 예전에도 빠졌다 — 그림·글 파일을 못 넣은 경우만 알린다
      const missed = p.skipped.filter((x) => x.reason !== 'unsupported' && x.reason !== 'hidden' && x.reason !== 'nested_zip');
      if (missed.length) {
        const message = `${tx('Some files in the ZIP couldn’t be imported')} (${missed.length}): ${missed.slice(0, 3).map((x) => x.name.split('/').pop()).join(', ')}${missed.length > 3 ? ' …' : ''}`;
        useUI.getState().toast(message);
        onOmission?.(message);
      }
      uploaded.push({ name: p.name, url: p.url, job: p.job, omitted: p.omitted });
      continue;
    }
    const u = await uploadFile(ok[i], ok[i].name, spaceId);
    uploaded.push({ name: ok[i].name, url: u.url });
  }
  return { uploaded, skipped };
}

/** Convert uploaded files into pages / databases under the target (Private section by default). */
export async function importUploaded(uploaded: Uploaded[], target: ImportTarget = {}, csvTypes?: Record<number, string>): Promise<ImportResultEntry> {
  const spaceId = useSession.getState().spaceId ?? '';
  type ImportResult = { pageIds: string[]; pages: number; databases: number; recordMap: any } & ImportDeferred;
  const jobId = uploaded.find((u) => u.job)?.job?.id;
  let res: ImportResult;
  try {
    res = await api<ImportResult>('importFiles', {
      spaceId,
      parent: target.parentPageId ? { kind: 'page', pageId: target.parentPageId, afterBlockId: target.afterBlockId } : { kind: 'private' },
      files: uploaded,
      ...(csvTypes ? { csvTypes } : {}),
    });
    // 큰 ZIP: 본문에 쓰이지 않은 그림은 지운다
    if (jobId) await settleLargeZip(jobId, largeZipDeps(spaceId));
  } catch (e) {
    if (!jobId) throw e;
    // 서버가 거절했으면 이 가져오기가 올린 그림만 지운다. 응답을 못 받았으면 지우지 않고 이미 끝났는지만 확인한다(다시 보내지 않음)
    const recovered = await settleLargeZip(jobId, largeZipDeps(spaceId), e);
    if (!recovered) throw e;
    res = { ...recovered, recordMap: { __version__: 3 } };
  }
  records.mergeRecordMap(res.recordMap);
  // 응답이 바이트 예산 때문에 싣지 못한 레코드는 따로 받는다. 여기서 실패해도 가져오기는 이미 저장됐다 — 다시 보내지 않고 안내만 구분한다
  const loaded = await loadImportPending(res, async (pointers) => {
    const got = await api<{ recordMap?: any }>('fetchRecords', { requests: pointers.map((p) => ({ pointer: p, version: -1 })) });
    records.mergeRecordMap(got?.recordMap);
    return got?.recordMap; // 요청한 포인터가 실제로 왔는지는 loadImportPending이 확인한다
  });
  // 큰 ZIP에서 넣지 못한 파일 — 본문에도 안내가 남지만 완료 창에서 바로 보이게 한다(숨김·중복은 알리지 않는다)
  const omitted = uploaded.flatMap((u) => u.omitted ?? []).filter((o) => o && typeof o.name === 'string' && o.reason !== 'hidden' && o.reason !== 'duplicate');
  const entry: HistoryEntry = { time: Date.now(), files: uploaded.map((f) => f.name), pageIds: res.pageIds, pages: res.pages, databases: res.databases, spaceId, ...(loaded ? {} : { viewIncomplete: true }) };
  // 이력에는 예전 모양 그대로만 저장한다(빠진 파일의 이름·사유·크기는 넣지 않음)
  pushHistory(entry);
  if (!omitted.length) return entry;
  return { ...entry, omitted: omitted.slice(0, OMITTED_KEEP), ...(omitted.length > OMITTED_KEEP ? { omittedMore: omitted.length - OMITTED_KEEP } : {}) };
}

/** Import files into the user's Private section (or under `parentPageId`). */
export async function importFiles(files: File[], opts: ImportTarget & { onProgress?: (label: string, progress: number) => void } = {}): Promise<HistoryEntry> {
  const { uploaded, skipped } = await uploadImportFiles(files, opts.onProgress);
  opts.onProgress?.(t('lp.import.importing', 'Importing…'), 0.85);
  const entry = await importUploaded(uploaded, opts);
  if (skipped.length) useUI.getState().toast(t('lp.import.skipped_unsupported_file_s', 'Skipped {count} unsupported file(s)', { count: skipped.length }));
  return entry;
}

function pageTitleOf(id: string): string {
  const b = records.get('block', id) as { type?: string; properties?: { title?: [string][] }; collection_id?: string } | undefined;
  if (!b) return t('lp.import.untitled', 'Untitled');
  if (b.type === 'collection_view_page' && b.collection_id) {
    const c = records.get('collection', b.collection_id) as { name?: [string][] } | undefined;
    const n = (c?.name ?? []).map((d) => d[0]).join('');
    if (n) return n;
  }
  return (b.properties?.title ?? []).map((d) => d[0]).join('') || t('lp.import.untitled', 'Untitled');
}

function ResultIcon({ id }: { id: string }) {
  const b = records.get('block', id) as { type?: string; format?: { page_icon?: string } } | undefined;
  const emoji = b?.format?.page_icon;
  if (emoji && !emoji.startsWith('/') && !emoji.startsWith('http')) return <span className="nc-import-result-emoji">{emoji}</span>;
  return <Icon name={b?.type === 'collection_view_page' ? 'viewTable' : 'fileText'} size={16} style={{ color: 'var(--lp-icon-secondary)' }} />;
}

export function ImportPanel({ onDone, parentPageId, afterBlockId, initialKind }: { onDone?: () => void; parentPageId?: string; afterBlockId?: string; initialKind?: ImportKind }) {
  const [tab, setTab] = useState<'discover' | 'completed'>('discover');
  const [status, setStatus] = useState<Status>({ state: 'idle' });
  const [omission, setOmission] = useState('');
  const [dragOver, setDragOver] = useState(false);
  const [history, setHistory] = useState<HistoryEntry[]>(() => readHistory());
  const input = useRef<HTMLInputElement>(null);
  const [accept, setAccept] = useState(ANY_ACCEPT);
  const [csvFlow, setCsvFlow] = useState(false);
  const [lectureFlow, setLectureFlow] = useState(false);
  const spaceId = useSession((s) => s.spaceId);
  const userId = useSession((s) => s.userId);
  const target: ImportTarget = { parentPageId, afterBlockId };
  const completion = status.state === 'done' ? t('lp.import.import_complete', 'Import complete') : '';

  useEffect(() => {
    if (tab === 'completed') setHistory(readHistory());
  }, [tab]);

  const finishWith = (entry: ImportResultEntry) => {
    setStatus({ state: 'done', entry });
    useUI.getState().toast(t('lp.import.imported_count_plural_one_other', 'Imported {count, plural, one {# page} other {# pages}}', { count: entry.pages + entry.databases }));
  };

  const run = async (files: File[], viaCsvTile = csvFlow, viaLectureTile = lectureFlow) => {
    if (!files.length) return;
    setOmission('');
    // 강의 일정 타일: CSV 한 개만 — 올리기(uploadFile) 전에 확인해 여러 개·다른 형식은 아무것도 올리지 않는다(A2)
    if (viaLectureTile && (files.length !== 1 || !/\.csv$/i.test(files[0].name))) {
      setStatus({ state: 'error', message: t('lp.import.lecture_csv_only', '강의 일정은 CSV 파일 하나만 가져올 수 있습니다.') });
      return;
    }
    setStatus({ state: 'working', label: t('lp.import.importing', 'Importing…'), progress: 0.05 });
    try {
      const { uploaded, skipped } = await uploadImportFiles(
        files,
        (label, progress) => setStatus({ state: 'working', label, progress }),
        setOmission,
      );
      if (skipped.length) useUI.getState().toast(t('lp.import.skipped_unsupported_file_s', 'Skipped {count} unsupported file(s)', { count: skipped.length }));
      // 강의 일정 타일: CSV 한 개만 — 머리줄만 기존 previewCsv로 읽고, 미리보기·저장은 강의 일정 화면이 한다
      if (viaLectureTile) {
        if (uploaded.length !== 1 || !/\.csv$/i.test(uploaded[0].name)) throw new Error(t('lp.import.lecture_csv_only', '강의 일정은 CSV 파일 하나만 가져올 수 있습니다.'));
        const head = await api<CsvPreview>('previewCsv', { spaceId, url: uploaded[0].url, name: uploaded[0].name });
        setStatus({ state: 'lecture', header: head.columns.map((c) => c.name), file: uploaded[0] });
        return;
      }
      // CSV / Excel: column mapping step  when a single spreadsheet comes through the CSV tile
      if (viaCsvTile && uploaded.length === 1 && SHEET.test(uploaded[0].name)) {
        const preview = await api<CsvPreview>('previewCsv', { spaceId, url: uploaded[0].url, name: uploaded[0].name });
        setStatus({ state: 'mapping', preview, file: uploaded[0] });
        return;
      }
      setStatus({ state: 'working', label: t('lp.import.importing', 'Importing…'), progress: 0.85 });
      finishWith(await importUploaded(uploaded, target));
    } catch (e) {
      setStatus({ state: 'error', message: (e as Error).message });
    }
  };

  const importMapped = async (file: Uploaded, csvTypes: Record<number, string>) => {
    setStatus({ state: 'working', label: t('lp.import.importing', 'Importing…'), progress: 0.85 });
    try {
      finishWith(await importUploaded([file], target, csvTypes));
    } catch (e) {
      setStatus({ state: 'error', message: (e as Error).message });
    }
  };

  const pick = (src?: Source) => {
    setCsvFlow(src?.kind === 'csv');
    setLectureFlow(src?.kind === 'lecture');
    setAccept(src?.accept ?? ANY_ACCEPT);
    setTimeout(() => input.current?.click(), 0);
  };

  // slash /import /csv /pdf … and page ••• › Import open the modal with a source preselected
  useEffect(() => {
    if (!initialKind) return;
    const all = [...FILE_SOURCES(), ...THIRD_PARTY()];
    const src = all.find((x) => x.id === initialKind) ?? (initialKind === 'zip' ? { id: 'zip', title: tx('ZIP'), caption: '', icon: 'fileZip', kind: 'any' as SourceKind, accept: '.zip,application/zip' } : undefined);
    if (src) pick(src);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialKind]);

  const card = (s: Source, tall: boolean) => (
    <div key={s.id} role="button" className={`nc-import-card ${tall ? 'tall' : ''}`} aria-haspopup={s.id === 'asana' || s.id === 'jira' ? 'dialog' : undefined} onClick={() => pick(s)} data-source={s.id}>
      <div className="nc-import-card-top">
        <span className="nc-import-card-icon"><Icon name={s.icon} size={20} /></span>
        <div className="nc-import-card-title">{s.title}</div>
      </div>
      <div className="nc-import-card-caption">{s.caption}</div>
    </div>
  );

  return (
    <section className="nc-import" data-testid="import-panel">
      <div role="status" style={liveRegionStyle}>{omission}</div>
      <div role="status" style={liveRegionStyle}>{completion}</div>
      <div role="tablist" aria-label={t('lp.import.imports', 'Imports')} className="nc-import-tabs">
        <div role="tab" aria-selected={tab === 'discover'} className={`nc-import-pill ${tab === 'discover' ? 'selected' : ''}`} onClick={() => setTab('discover')}>{t('lp.import.discover', 'Discover')}</div>
        <div role="tab" aria-selected={tab === 'completed'} className={`nc-import-pill ${tab === 'completed' ? 'selected' : ''}`} onClick={() => setTab('completed')}>{t('lp.import.completed', 'Completed')}</div>
      </div>
      <input
        ref={input}
        type="file"
        multiple
        accept={accept}
        style={{ display: 'none' }}
        data-testid="import-file-input"
        onChange={(e) => {
          const files = [...(e.target.files ?? [])];
          e.target.value = '';
          void run(files);
        }}
      />
      {tab === 'discover' ? (
        <div role="tabpanel" className="nc-import-body">
          <div className="nc-import-group">
            <div className="nc-import-head">
              <div className="nc-import-h">{t('lp.import.import_content', 'Import content')}</div>
              <div className="nc-import-sub">{t('lp.import.every_file_inside_an_imported_zip', 'Every file inside an imported ZIP becomes a separate page')}</div>
            </div>
            <div
              className={`nc-import-drop ${dragOver ? 'over' : ''} ${status.state}`}
              data-state={status.state}
              onDragOver={(e) => {
                e.preventDefault();
                setDragOver(true);
              }}
              onDragLeave={() => setDragOver(false)}
              onDrop={(e) => {
                e.preventDefault();
                setDragOver(false);
                const dropped = [...e.dataTransfer.files];
                void run(dropped, dropped.length === 1 && SHEET.test(dropped[0].name), false);
              }}
            >
              {status.state === 'lecture' ? (
                <LectureImport
                  file={status.file}
                  header={status.header}
                  spaceId={spaceId ?? ''}
                  existingTableId={lectureTableFromSettings(records.get<any>('user_settings', userId), userId, spaceId)}
                  onCancel={() => setStatus({ state: 'idle' })}
                  onOpenTable={(id) => {
                    onDone?.();
                    openPage(id);
                  }}
                />
              ) : status.state === 'mapping' ? (
                <CsvMapping preview={status.preview} fileName={status.file.name} onCancel={() => setStatus({ state: 'idle' })} onImport={(types) => void importMapped(status.file, types)} />
              ) : status.state === 'working' ? (
                <>
                  <Icon name="loader" size={24} className="nc-import-spin" style={{ color: 'var(--lp-blue-icon-accent)' }} />
                  <div className="nc-import-drop-title">{status.label}</div>
                  <div
                    className="nc-import-progress"
                    role="progressbar"
                    aria-label={t('lp.import.importing', 'Importing…')}
                    aria-valuenow={Math.round(status.progress * 100)}
                  >
                    <div style={{ width: `${Math.round(status.progress * 100)}%` }} />
                  </div>
                </>
              ) : status.state === 'done' ? (
                <>
                  <Icon name="circleCheck" size={24} style={{ color: 'var(--lp-green-icon-accent)' }} />
                  <div className="nc-import-drop-title" aria-hidden="true">{completion}</div>
                  {status.entry.viewIncomplete && (
                    <div className="nc-import-drop-note">{t('lp.import.saved_but_view_incomplete', 'Everything was saved. Some of it could not be loaded into this screen — refresh the page to see it.')}</div>
                  )}
                  {!!status.entry.omitted?.length && (
                    <div className="nc-import-omitted" role="group" aria-label={t('lp.import.omitted_label', '넣지 못한 파일')} style={{ marginTop: 8, fontSize: 12, textAlign: 'left', maxWidth: '100%' }}>
                      <div className="nc-import-omitted-title">
                        {t('lp.import.omitted_title', '넣지 못한 파일 {count}개', { count: status.entry.omitted.length + (status.entry.omittedMore ?? 0) })}
                      </div>
                      <ul className="nc-import-omitted-list" style={{ margin: '4px 0 0', paddingLeft: 16, maxHeight: 120, overflowY: 'auto' }}>
                        {status.entry.omitted.map((f, i) => <li key={`${i}:${f.name}`}>{omittedLine(f)}</li>)}
                      </ul>
                      {!!status.entry.omittedMore && <div className="nc-import-omitted-more">{t('lp.import.omitted_more', '외 {count}개', { count: status.entry.omittedMore })}</div>}
                    </div>
                  )}
                  <div className="nc-import-results">
                    {status.entry.pageIds.map((id) => (
                      <div
                        key={id}
                        role="button"
                        className="nc-import-result"
                        onClick={() => {
                          onDone?.();
                          openPage(id);
                        }}
                      >
                        <ResultIcon id={id} />
                        <span className="nc-ellipsis">{pageTitleOf(id)}</span>
                      </div>
                    ))}
                  </div>
                  <div role="button" className="nc-import-link" onClick={() => setStatus({ state: 'idle' })}>{t('lp.import.import_more_files', 'Import more files')}</div>
                </>
              ) : (
                <>
                  <Icon name="cloudArrowUp" size={24} style={{ color: 'var(--lp-blue-icon-tertiary)', marginBottom: 8 }} />
                  <div className="nc-import-drop-title">{t('lp.import.import_content_into_litpage', 'Import content into Workspace')}</div>
                  <div className="nc-import-drop-line">
                    <span>{t('lp.import.drop_html_markdown_text_pdf_csv', 'Drop HTML, markdown, text, PDF, CSV, or ZIP files here, or')}</span>
                    <button
                      type="button"
                      className="nc-import-choose"
                      style={{ appearance: 'none', background: 'none', border: 0, padding: 0 }}
                      onClick={() => pick()}
                    >{t('lp.import.select_a_file', 'select a file')}</button>
                  </div>
                  <div className="nc-import-drop-note">{t('lp.import.zip_files_must_be_5gb_or', 'ZIP files up to 1 GB — each image inside up to 50 MB')}</div>
                  {status.state === 'error' && (
                    <div className="nc-import-error"><Icon name="circleAlert" size={14} />{status.message}</div>
                  )}
                </>
              )}
            </div>
          </div>
          <div className="nc-import-group">
            <div className="nc-import-head">
              <div className="nc-import-h">{t('lp.import.import_from_files', 'Import from files')}</div>
              <div className="nc-import-sub">{t('lp.import.turn_epub_html_markdown_text_pdf', 'Turn EPUB, HTML, markdown, text, PDF, CSV, or DOCX files into pages')}</div>
            </div>
            <div className="nc-import-grid">{FILE_SOURCES().map((s) => card(s, true))}</div>
          </div>
          <div className="nc-import-group">
            <div className="nc-import-head">
              <div className="nc-import-h">{t('lp.import.third_party_app_imports', 'Third-party app imports')}</div>
              <div className="nc-import-sub">{t('lp.import.bring_in_content_from_other_tools', 'Bring in content from other tools')}</div>
            </div>
            <div className="nc-import-grid">{THIRD_PARTY().map((s) => card(s, false))}</div>
          </div>
        </div>
      ) : (
        <div role="tabpanel" className="nc-import-body">
          {history.filter((h) => h.spaceId === spaceId).length === 0 ? (
            <div className="nc-import-empty">{t('lp.import.imports_you_complete_will_appear_here', 'Imports you complete will appear here.')}</div>
          ) : (
            <div className="nc-import-history">
              {history.filter((h) => h.spaceId === spaceId).map((h) => (
                <div key={h.time} className="nc-import-history-row">
                  <Icon name="circleCheck" size={18} style={{ color: 'var(--lp-green-icon-accent)' }} />
                  <div className="nc-import-history-main">
                    <div className="nc-import-history-title nc-ellipsis">{h.files.join(', ')}</div>
                    <div className="nc-import-history-sub">
                      {new Date(h.time).toLocaleString()} · {t('lp.import.count_plural_one_other', '{count, plural, one {# imported item} other {# imported items}}', { count: h.pages + h.databases })}
                    </div>
                  </div>
                  {h.pageIds[0] && records.get('block', h.pageIds[0]) && (
                    <div
                      role="button"
                      className="nc-btn outline"
                      onClick={() => {
                        onDone?.();
                        openPage(h.pageIds[0]);
                      }}
                    >
                      {t('lp.import.open', 'Open')}
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </section>
  );
}
