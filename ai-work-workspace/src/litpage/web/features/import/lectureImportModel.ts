// 강의 일정 한 번 가져오기 — 화면의 판단 규칙(순수 함수). 2026-11-21 WS-LECTURE-IMPORT-UI-LOCAL A1(플랜 §5·§9 4단계).
// 화면(LectureImport.tsx)은 이 규칙으로만 「저장할 수 있는가」와 「미리보기 → 저장 사이에 무엇이 바뀌었는가」를 정한다.
// 서버 계약(플랜 §5-2·§19): 미리보기·저장 응답은 같은 판정 칸(totals·rows·dupOf·rowsOmitted), 미리보기에만 token·expiresAt, 저장에만 written.
// 서버는 「달라진 것」을 계산하지 않는다 — 화면이 같은 물리 줄 번호끼리 비교한다.

export type LectureTarget = { kind: 'new' } | { kind: 'table'; blockId: string };

export interface LectureRequest {
  spaceId: string;
  url: string;
  name: string;
  target: LectureTarget;
  mapping: { title: string; date: string };
  timeZone: string;
  wallClock: boolean;
}

export interface LectureTotals {
  rows: number;
  created: number;
  duplicate: number;
  failed: number;
  tz_mismatch: number;
  wall_clock: number;
  similar: number;
}

export type LectureRow = [number, string, string];

export interface LectureJudged {
  totals: LectureTotals;
  rows: LectureRow[];
  dupOf: (number | string | null)[];
  rowsOmitted?: number;
  token?: string;
  expiresAt?: number;
  written?: { rows: number; tableId: string; createdTable: boolean };
}

/** 미리보기를 받은 요청과 지금 화면의 입력이 같은지 보는 열쇠(칸 순서를 고정해 만든다) */
export function requestSignature(r: LectureRequest): string {
  const target = r.target.kind === 'table' ? ['table', r.target.blockId] : ['new'];
  return JSON.stringify([r.spaceId, r.url, r.name, target, r.mapping.title, r.mapping.date, r.timeZone, r.wallClock]);
}

/** 저장 버튼을 끄는 까닭 — null이면 저장할 수 있다 */
export type CommitBlock = 'no_preview' | 'no_token' | 'expired' | 'changed' | 'busy' | 'done' | 'target_unknown';

export function commitBlocker(s: { preview: LectureJudged | null; previewSig: string | null; currentSig: string; now: number; busy: boolean; committed: boolean; targetUnknown?: boolean }): CommitBlock | null {
  if (s.busy) return 'busy';
  if (s.committed) return 'done';
  // 다른 탭이 이 공간의 표를 먼저 만들었는데 그 표를 확인하지 못했다 — 새로 고칠 때까지 저장하지 않는다(A2)
  if (s.targetUnknown) return 'target_unknown';
  if (!s.preview || !s.previewSig) return 'no_preview';
  if (!s.preview.token || typeof s.preview.expiresAt !== 'number') return 'no_token';
  if (s.previewSig !== s.currentSig) return 'changed';
  if (s.now >= s.preview.expiresAt) return 'expired';
  return null;
}

export const BLOCK_MESSAGE: Record<CommitBlock, string> = {
  no_preview: '먼저 미리보기를 해 주세요.',
  no_token: '가져오기 저장이 아직 준비되지 않았습니다(서버 설정 필요). 미리보기 결과만 볼 수 있습니다.',
  expired: '미리보기 시간이 지났습니다. 미리보기를 다시 해 주세요.',
  changed: '미리보기 뒤 설정을 바꿨습니다. 미리보기를 다시 해 주세요.',
  busy: '처리하는 중입니다.',
  done: '저장을 마쳤습니다.',
  target_unknown: '이 워크스페이스에 강의 일정 표가 이미 만들어졌지만 확인하지 못했습니다. 페이지를 새로 고친 뒤 다시 해 주세요.',
};

/** 서버 오류 코드 가운데 「미리보기를 다시 해야 하는」 것 — 화면은 지금 표식을 버린다 */
export const REPREVIEW_CODES = new Set(['preview_expired', 'preview_invalid', 'table_changed', 'table_exists']);

export interface RowChange {
  line: number;
  before: [string, string];
  after: [string, string];
}

/**
 * 같은 물리 줄 번호끼리 미리보기와 저장 결과를 비교한다. 결과 코드나 사유 코드가 바뀐 줄만 돌려준다.
 * 어느 한쪽이라도 상세가 잘렸으면(rowsOmitted) 양쪽에 모두 있는 줄만 비교하고 partial로 알린다 — 그때는 합계로 비교한다.
 */
export function rowChanges(before: LectureJudged, after: LectureJudged): { changes: RowChange[]; partial: boolean } {
  const prev = new Map(before.rows.map(([line, result, reason]) => [line, [result, reason] as [string, string]]));
  const changes: RowChange[] = [];
  for (const [line, result, reason] of after.rows) {
    const b = prev.get(line);
    if (!b) continue;
    if (b[0] !== result || b[1] !== reason) changes.push({ line, before: b, after: [result, reason] });
  }
  const partial = !!(before.rowsOmitted || after.rowsOmitted);
  return { changes, partial };
}

export const RESULT_LABEL: Record<string, string> = { created: '새로 넣음', duplicate: '중복이라 건너뜀', failed: '읽지 못함', tz_mismatch: '시간대가 다름' };

export const REASON_LABEL: Record<string, string> = {
  '': '',
  wall_clock: '표기와 다른 시간대로 저장',
  similar: '비슷한 일정 있음',
  wall_clock_similar: '표기와 다른 시간대 · 비슷한 일정',
  dup_file: '파일 안 앞 줄과 같음',
  dup_table: '표에 이미 있음',
  dup_table_end_differs: '표에 이미 있음(종료가 다름)',
  tz_start: '시작 시각의 시간대가 다름',
  tz_end: '종료 시각의 시간대가 다름',
  tz_both: '시작·종료 시간대가 다름',
  column_count: '칸 수가 머리줄과 다름',
  title_missing: '제목이 비어 있음',
  empty: '날짜가 비어 있음',
  unsupported_format: '읽을 수 없는 날짜 표기',
  invalid_date: '달력에 없는 날짜',
  invalid_time: '잘못된 시각',
  seconds_unsupported: '초가 적힌 시각(분까지만)',
  zone_unsupported: '지원하지 않는 시간대 표기',
  range_time_one_side: '범위의 한쪽에만 시각',
  end_before_start: '종료가 시작보다 앞섬',
  time_nonexistent: '그 시간대에 없는 시각',
  time_ambiguous: '그 시간대에 두 번 있는 시각',
};

/** 사유 코드 이름표 — 목록에 없는 코드는 코드 그대로 보인다(서버 목록이 늘어도 비지 않게) */
export const reasonLabel = (code: string) => REASON_LABEL[code] ?? code;

/** 고를 수 있는 시간대: UTC와 런타임이 지원하는 IANA 지역 이름(원시 오프셋·고정 오프셋 이름은 넣지 않는다 — 플랜 §4) */
export function timeZoneOptions(): string[] {
  let zones: string[] = [];
  try {
    zones = (Intl as unknown as { supportedValuesOf?: (k: string) => string[] }).supportedValuesOf?.('timeZone') ?? [];
  } catch {
    zones = [];
  }
  const list = zones.filter((z) => z.includes('/') && !z.startsWith('Etc/'));
  if (!list.length) list.push('Asia/Seoul');
  return ['UTC', ...list.filter((z) => z !== 'UTC')];
}

/** 처음 고른 시간대: 이 브라우저의 시간대가 목록에 있으면 그것, 없으면 Asia/Seoul, 그것도 없으면 UTC */
export function defaultTimeZone(options: string[], browserZone?: string): string {
  if (browserZone && options.includes(browserZone)) return browserZone;
  if (options.includes('Asia/Seoul')) return 'Asia/Seoul';
  return 'UTC';
}

/** 머리줄에서 제목·날짜 열을 처음 고르는 규칙(회원이 바꿀 수 있다) */
export function guessMapping(header: string[]): { title: string; date: string } {
  const names = header.map((h) => h.trim()).filter(Boolean);
  const title = names.find((h) => /제목|이름|강의|name|title/i.test(h)) ?? names[0] ?? '';
  const date = names.find((h) => h !== title && /날짜|일시|일정|시간|date|when/i.test(h)) ?? names.find((h) => h !== title) ?? '';
  return { title, date };
}

/**
 * table_exists 뒤 재확인(A3): 이번 fetchRecords 응답(recordMap)에 실제로 실린 **본인** user_settings에서만 이 공간 표 id를 읽는다.
 * 캐시(records)는 보지 않는다 — 응답에 레코드가 없거나(빈 맵·다른 id만), 값의 id가 본인이 아니거나, 이 공간 값이 없으면 undefined.
 * 응답 해석은 기존 경로와 같다: 포인터가 버킷에 실제로 있는지(importPending.loadImportPending), 값 꺼내기 `v?.value ?? v`(records.mergeRecordMap).
 */
export function lectureTableFromResponse(recordMap: unknown, userId: string | null | undefined, spaceId: string | null | undefined): string | undefined {
  return lectureTableFromSettings(ownSettingsFromResponse(recordMap, userId)?.value, userId, spaceId);
}

/** 응답에 실린 본인 user_settings 레코드 한 건(키도 값 id도 본인) — 없거나 어긋나면 undefined. 역할은 records.mergeRecordMap과 같게 기본 reader */
export function ownSettingsFromResponse(recordMap: unknown, userId: string | null | undefined): { value: Record<string, any>; role: string } | undefined {
  if (!userId || !recordMap || typeof recordMap !== 'object') return undefined;
  const bucket = (recordMap as Record<string, unknown>).user_settings;
  if (!bucket || typeof bucket !== 'object' || !Object.prototype.hasOwnProperty.call(bucket, userId)) return undefined;
  const v = ((bucket as Record<string, any>)[userId] as any)?.value;
  const value = v?.value ?? v;
  if (!value || typeof value !== 'object' || value.id !== userId) return undefined;
  return { value, role: typeof v?.role === 'string' ? v.role : 'reader' };
}

/** 설정 레코드(캐시든 응답이든)가 본인 것일 때만 이 공간 표 id — 패널 첫 표시도 이것으로(A4: 값 id·현재 공간 확인) */
export function lectureTableFromSettings(record: unknown, userId: string | null | undefined, spaceId: string | null | undefined): string | undefined {
  if (!userId || !record || typeof record !== 'object' || (record as any).id !== userId) return undefined;
  return lectureTableIdFor((record as any).settings, spaceId);
}

/** 회원 설정에 적힌 이 공간의 강의 일정 표 id(서버가 저장 때 `aww_lecture_schedule_db` 아래 공간별로 적는다) */
export function lectureTableIdFor(settings: Record<string, unknown> | undefined, spaceId: string | null | undefined): string | undefined {
  const map = settings?.aww_lecture_schedule_db;
  if (!spaceId || !map || typeof map !== 'object' || Array.isArray(map)) return undefined;
  const id = (map as Record<string, unknown>)[spaceId];
  return typeof id === 'string' && id ? id : undefined;
}
