// 강의 일정 가져오기 화면의 판단 규칙(순수 함수) — 2026-11-21 WS-LECTURE-IMPORT-UI-LOCAL A1.
// 저장 버튼을 끄는 까닭(미리보기 없음·표식 없음·입력 변경·만료·처리 중·저장 끝), 같은 물리 줄 비교와 잘림 표시, 시간대 목록, 열 추정.
// DB·서버·화면을 쓰지 않는다.
import { describe, expect, it } from 'vitest';
import {
  BLOCK_MESSAGE, commitBlocker, defaultTimeZone, guessMapping, lectureTableFromResponse, lectureTableFromSettings, lectureTableIdFor, ownSettingsFromResponse, reasonLabel, REASON_LABEL, requestSignature, rowChanges, timeZoneOptions,
  type LectureJudged, type LectureRequest,
} from '../../src/litpage/web/features/import/lectureImportModel.ts';

const req: LectureRequest = { spaceId: 's1', url: '/files/f1/a.csv', name: 'a.csv', target: { kind: 'new' }, mapping: { title: '제목', date: '날짜' }, timeZone: 'Asia/Seoul', wallClock: false };
const totals = { rows: 3, created: 2, duplicate: 1, failed: 0, tz_mismatch: 0, wall_clock: 0, similar: 0 };
const judged = (over: Partial<LectureJudged> = {}): LectureJudged => ({ totals, rows: [[2, 'created', ''], [3, 'created', ''], [4, 'duplicate', 'dup_file']], dupOf: [null, null, 2], ...over });

describe('commitBlocker — 저장할 수 있는 때는 하나뿐', () => {
  const sig = requestSignature(req);
  const ok = { preview: judged({ token: 't', expiresAt: 2_000 }), previewSig: sig, currentSig: sig, now: 1_000, busy: false, committed: false };
  it('표식·만료 전·같은 입력·한가함·저장 전이면 null', () => expect(commitBlocker(ok)).toBeNull());
  it('처리 중이 가장 먼저(중복 클릭 차단)', () => expect(commitBlocker({ ...ok, busy: true, preview: null })).toBe('busy'));
  it('저장을 마쳤으면 다시 저장하지 않는다', () => expect(commitBlocker({ ...ok, committed: true })).toBe('done'));
  it('대상 표 확인 불가(A2)면 미리보기·표식이 있어도 저장 불가 — 처리 중·저장 완료 다음', () => {
    expect(commitBlocker({ ...ok, targetUnknown: true })).toBe('target_unknown');
    expect(commitBlocker({ ...ok, targetUnknown: true, busy: true })).toBe('busy');
    expect(commitBlocker({ ...ok, targetUnknown: false })).toBeNull();
  });
  it('미리보기 없음', () =>expect(commitBlocker({ ...ok, preview: null, previewSig: null })).toBe('no_preview'));
  it('표식 없음(서버 키 없음) — 만료 시각만 있어도 저장 불가', () => {
    expect(commitBlocker({ ...ok, preview: judged() })).toBe('no_token');
    expect(commitBlocker({ ...ok, preview: judged({ expiresAt: 2_000 }) })).toBe('no_token');
  });
  it('미리보기 뒤 입력 변경(열·시간대·명시 선택·대상·파일)', () => {
    for (const over of [{ mapping: { title: '제목', date: '다른' } }, { timeZone: 'UTC' }, { wallClock: true }, { target: { kind: 'table' as const, blockId: 'b1' } }, { url: '/files/f2/a.csv' }]) {
      expect(commitBlocker({ ...ok, currentSig: requestSignature({ ...req, ...over }) })).toBe('changed');
    }
  });
  it('만료 시각과 같거나 지나면 expired', () => {
    expect(commitBlocker({ ...ok, now: 1_999 })).toBeNull();
    expect(commitBlocker({ ...ok, now: 2_000 })).toBe('expired');
  });
  it('까닭마다 한국어 안내가 있다', () => {
    for (const k of ['no_preview', 'no_token', 'expired', 'changed', 'busy', 'done'] as const) expect(BLOCK_MESSAGE[k]).toMatch(/[가-힣]/);
  });
});

describe('rowChanges — 같은 물리 줄 번호끼리', () => {
  it('결과·사유가 바뀐 줄만, 이전 → 이후', () => {
    const after = judged({ rows: [[2, 'created', ''], [3, 'duplicate', 'dup_table'], [4, 'duplicate', 'dup_file']] });
    expect(rowChanges(judged(), after)).toEqual({ changes: [{ line: 3, before: ['created', ''], after: ['duplicate', 'dup_table'] }], partial: false });
  });
  it('어느 한쪽이 잘렸으면 양쪽에 있는 줄만 비교하고 partial', () => {
    const after = judged({ rows: [[2, 'duplicate', 'dup_table']], dupOf: ['r1'], rowsOmitted: 2 });
    const r = rowChanges(judged(), after);
    expect(r.partial).toBe(true);
    expect(r.changes.map((c) => c.line)).toEqual([2]);
    expect(rowChanges(judged({ rowsOmitted: 1 }), judged()).partial).toBe(true);
  });
  it('같으면 바뀐 줄 0', () => expect(rowChanges(judged(), judged())).toEqual({ changes: [], partial: false }));
});

describe('시간대·열·설정', () => {
  it('목록: UTC가 맨 앞, 원시 오프셋·Etc/ 고정 오프셋 없음', () => {
    const z = timeZoneOptions();
    expect(z[0]).toBe('UTC');
    expect(z).toContain('Asia/Seoul');
    expect(z.some((x) => x.startsWith('Etc/') || /^[+-]\d/.test(x) || /^GMT/.test(x))).toBe(false);
    expect(new Set(z).size).toBe(z.length);
  });
  it('처음 값: 브라우저 시간대가 목록에 있으면 그것, 없으면 Asia/Seoul, 그것도 없으면 UTC', () => {
    expect(defaultTimeZone(['UTC', 'Asia/Seoul', 'Europe/London'], 'Europe/London')).toBe('Europe/London');
    expect(defaultTimeZone(['UTC', 'Asia/Seoul'], 'Etc/GMT-9')).toBe('Asia/Seoul');
    expect(defaultTimeZone(['UTC'], undefined)).toBe('UTC');
  });
  it('열 추정: 제목·날짜 이름을 먼저, 없으면 앞 두 열, 둘이 같지 않음', () => {
    expect(guessMapping(['메모', '강의명', '일시'])).toEqual({ title: '강의명', date: '일시' });
    expect(guessMapping(['A', 'B'])).toEqual({ title: 'A', date: 'B' });
    expect(guessMapping(['Title'])).toEqual({ title: 'Title', date: '' });
  });
  it('table_exists 재확인(A3): 응답에 실린 본인 설정의 이 공간 표만 — 누락·다른 회원·다른 공간·이상한 모양은 undefined', () => {
    const rm = (key: string, value: unknown) => ({ __version__: 3, user_settings: { [key]: { value: { value, role: 'editor' } } } });
    const mine = { id: 'u1', settings: { aww_lecture_schedule_db: { s1: 't1', s2: 't2' } } };
    expect(lectureTableFromResponse(rm('u1', mine), 'u1', 's1')).toBe('t1');
    expect(lectureTableFromResponse({ user_settings: { u1: { value: mine } } }, 'u1', 's2')).toBe('t2'); // {value: rec}도 허용(records와 같음)
    expect(lectureTableFromResponse(rm('u1', mine), 'u1', 's3')).toBeUndefined();
    expect(lectureTableFromResponse(rm('u2', { ...mine, id: 'u2' }), 'u1', 's1')).toBeUndefined();
    expect(lectureTableFromResponse(rm('u1', { ...mine, id: 'u2' }), 'u1', 's1')).toBeUndefined();
    expect(lectureTableFromResponse({ __version__: 3 }, 'u1', 's1')).toBeUndefined();
    expect(lectureTableFromResponse(undefined, 'u1', 's1')).toBeUndefined();
    expect(lectureTableFromResponse(rm('u1', mine), null, 's1')).toBeUndefined();
    expect(lectureTableFromResponse({ user_settings: { u1: null } }, 'u1', 's1')).toBeUndefined();
    // A4: 캐시에 넣을 레코드 한 건과 역할, 캐시 레코드의 주인 확인
    expect(ownSettingsFromResponse(rm('u1', mine), 'u1')).toEqual({ value: mine, role: 'editor' });
    expect(ownSettingsFromResponse({ user_settings: { u1: { value: mine } } }, 'u1')).toEqual({ value: mine, role: 'reader' });
    expect(ownSettingsFromResponse(rm('u1', { ...mine, id: 'u2' }), 'u1')).toBeUndefined();
    expect(lectureTableFromSettings(mine, 'u1', 's1')).toBe('t1');
    expect(lectureTableFromSettings({ ...mine, id: 'u2' }, 'u1', 's1')).toBeUndefined();
    expect(lectureTableFromSettings(mine, 'u1', 's9')).toBeUndefined();
    expect(lectureTableFromSettings(undefined, 'u1', 's1')).toBeUndefined();
  });
  it('회원 설정의 공간별 표 id만 읽는다', () => {
    const s = { aww_lecture_schedule_db: { s1: 'b1', s2: 5 } };
    expect(lectureTableIdFor(s, 's1')).toBe('b1');
    expect(lectureTableIdFor(s, 's2')).toBeUndefined();
    expect(lectureTableIdFor({ aww_lecture_schedule_db: ['b1'] }, 's1')).toBeUndefined();
    expect(lectureTableIdFor(undefined, 's1')).toBeUndefined();
  });
  it('사유 이름표: 서버 사유 코드 전부가 한국어, 모르는 코드는 그대로', () => {
    const server = ['', 'wall_clock', 'similar', 'wall_clock_similar', 'column_count', 'title_missing', 'empty', 'unsupported_format', 'invalid_date', 'invalid_time', 'seconds_unsupported', 'zone_unsupported', 'range_time_one_side', 'end_before_start', 'time_nonexistent', 'time_ambiguous', 'tz_start', 'tz_end', 'tz_both', 'dup_file', 'dup_table', 'dup_table_end_differs'];
    for (const c of server) {
      expect(c in REASON_LABEL).toBe(true);
      if (c) expect(reasonLabel(c)).toMatch(/[가-힣]/);
    }
    expect(reasonLabel('new_code')).toBe('new_code');
  });
});
