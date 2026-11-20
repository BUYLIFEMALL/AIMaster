// 강의 일정 확정 저장(commitLectureImport) — 2026-11-21 WS-LECTURE-CONFIRM-LOCAL A1(플랜 §6-2·§19-3 확정·§19-7).
// 실행기(runRpc)부터 확인한다: 표식 왕복·새 표 모양·합치기·0쓰기 재생 · 키 없음 503(내려받기·차감 0) · 요청 모양 400과 표식 409의 경계 ·
// 표식 변조/만료/값 변경/파일 변경 · 표 변경 · 새 표 중복·설정 없음 · 잠글 키 2,000 초과 · 쓰기 중 실패와 설정 다시 읽기 불일치(전체 되돌림) ·
// 회원 준비 없음(처음 온 회원 403·0쓰기) · 4MiB 넘는 파일(Storage) · 내려받는 동안 표·권한이 바뀜 · 두 요청이 모두 내려받은 뒤 차례로 저장 ·
// 별도 DB 연결이 공간 행을 쥔 동안 잠금 대기 · A → B → A 공간 표 지속 식별 · 한도.
// 자료는 모두 익명 합성 값. 서명 키는 이 파일 안의 고정 바이트를 주입한다(환경변수 없음). 로컬 Postgres 전용 fixture만 쓴다.
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import postgres from 'postgres';
import { setupLocalDb } from '../setup-local-db.mjs';

process.env.AWW_DATABASE_URL = await setupLocalDb({ reset: true });

let runtime: typeof import('../../src/server/runtime');
let db: typeof import('../../src/litpage/server/db.ts');
let files: typeof import('../../src/litpage/server/content/files.ts');
let ratelimit: typeof import('../../src/litpage/server/ratelimit.ts');
let importMod: typeof import('../../src/litpage/server/api/modules/import.ts');
let fs_: typeof import('../../src/server/fileStorage.ts');

const kim = { id: 'a1a1a1a1-a1a1-4a1a-8a1a-a1a1a1a1a1a1', email: 'commit-kim@example.com', name: '킴' };
const lee = { id: 'b2b2b2b2-b2b2-4b2b-8b2b-b2b2b2b2b2b2', email: 'commit-lee@example.com', name: '리' };
const park = { id: 'c3c3c3c3-c3c3-4c3c-8c3c-c3c3c3c3c3c3', email: 'commit-park@example.com', name: '박' };
/** 표식 시험 전용 — 이 회원은 강의 일정 표를 끝까지 만들지 않는다(새 표 경로가 table_exists에 먼저 걸리지 않게) */
const tok = { id: 'e9e9e9e9-e9e9-4e9e-8e9e-e9e9e9e9e9e9', email: 'commit-tok@example.com', name: '표식' };
/** 한 번도 워크스페이스를 연 적 없는 회원(회원 레코드 없음) */
const fresh = { id: 'd4d4d4d4-d4d4-4d4d-8d4d-d4d4d4d4d4d4', email: 'commit-fresh@example.com', name: '새' };
type M = typeof kim;
const KEY = new Uint8Array(32).fill(23);
const OTHER_KEY = new Uint8Array(32).fill(29);
const SHORT_KEY = new Uint8Array(31).fill(23);
const MB = 1024 * 1024;
const spaces = new Map<string, string>();
const sp = (m: M) => spaces.get(m.id)!;

// ── 가짜 Storage(importStoredUpload.test.ts와 같은 방식, 실제 네트워크 없음) ──────────────────────
const objects = new Map<string, Buffer>();
const fetched: string[] = [];
const net: { delayMs: number; during: null | (() => Promise<void> | void) } = { delayMs: 0, during: null };
let duringError: unknown = null;
const fakeStore = () => ({
  getBucket: async () => ({ data: { id: 'workspace-files' }, error: null }),
  createBucket: async () => ({ data: null, error: null }),
  from: (bucket: string) => ({
    createSignedUploadUrl: async (path: string) => ({ data: { signedUrl: `https://store.test/upload/${path}`, token: 't', path }, error: null }),
    list: async (dir: string, o: { search: string }) => ({ data: [...objects.entries()].filter(([p]) => p === `${dir}/${o.search}`).map(([p, b]) => ({ name: p.split('/').pop(), metadata: { size: b.length } })), error: null }),
    createSignedUrl: async (path: string) => ({ data: { signedUrl: `https://store.test/get/${bucket}/${path}` }, error: null }),
    remove: async (paths: string[]) => ({ data: paths.map((name) => ({ name })), error: null }),
  }),
});
const fakeFetch = async (url: string): Promise<Response> => {
  const m = /^https:\/\/store\.test\/get\/([^/]+)\/(.+)$/.exec(url);
  if (!m) return new Response('bad url', { status: 400 });
  fetched.push(m[2]);
  if (net.delayMs) await new Promise((r) => setTimeout(r, net.delayMs));
  if (net.during) {
    const run = net.during;
    net.during = null;
    try {
      await run();
    } catch (e) {
      duringError = e;
      throw e;
    }
  }
  const body = objects.get(m[2]);
  if (!body) return new Response('nope', { status: 404 });
  return new Response(new Uint8Array(body), { status: 200, headers: { 'content-length': String(body.length) } });
};

beforeAll(async () => {
  runtime = await import('../../src/server/runtime');
  db = await import('../../src/litpage/server/db.ts');
  files = await import('../../src/litpage/server/content/files.ts');
  ratelimit = await import('../../src/litpage/server/ratelimit.ts');
  importMod = await import('../../src/litpage/server/api/modules/import.ts');
  fs_ = await import('../../src/server/fileStorage.ts');
  fs_.setFileStorageForTests({ store: fakeStore as never, quota: async () => ({ allowed: true, message: null, upgradeUrl: '' }), fetch: fakeFetch });
  for (const m of [kim, lee, park, tok]) {
    await runtime.runRpc('loadAccountData', {}, m);
    const r = await runtime.runRpc('createWorkspace', { name: `${m.name} 강의 확정 시험` }, m);
    const id = (r.body as any).spaceId ?? (r.body as any).space?.id ?? (r.body as any).id;
    expect(id).toBeTruthy();
    spaces.set(m.id, id);
  }
});

beforeEach(() => {
  runtime.setLecturePreviewTestOverrides({ key: KEY });
  importMod.setLectureCommitTestHook(undefined);
  fetched.length = 0;
  Object.assign(net, { delayMs: 0, during: null });
  duringError = null;
  for (const m of [kim, lee, park, tok, fresh]) for (const k of [`lecture-preview:${m.id}`, `import:${m.id}`, `import-stored:${m.id}`, `upload-large:user:${m.id}`]) ratelimit.reset(k);
});
afterEach(() => vi.useRealTimers());

// ── 합성 자료·도우미 ─────────────────────────────────────────
const csvOf = (rows: string[][], head = ['제목', '날짜']) => '﻿' + [head, ...rows].map((r) => r.map((c) => (/[",\n]/.test(c) ? `"${c.replace(/"/g, '""')}"` : c)).join(',')).join('\r\n') + '\r\n';
const lessons = (n: number, tag = '') => Array.from({ length: n }, (_, i) => [`합성 강의${tag} ${i + 1}`, `2026년 3월 ${(i % 28) + 1}일 오후 7:30 (GMT+9)`]);
const store = (m: M, name: string, text: string) => db.withRequestCache(() => files.storeFile(name, Buffer.from(text, 'utf8'), m.id, sp(m), 'text/csv'));
const base = (m: M, url: string, over: Record<string, unknown> = {}) => ({
  spaceId: sp(m), url, name: 'lecture.csv', target: { kind: 'new' }, mapping: { title: '제목', date: '날짜' }, timeZone: 'Asia/Seoul', wallClock: false, ...over,
});
const preview = (m: { id: string; email: string; name: string }, body: unknown) => runtime.runRpc('previewLectureImport', body, m);
const commit = (m: { id: string; email: string; name: string }, body: unknown) => runtime.runRpc('commitLectureImport', body, m);
const noId = (b: any) => { const { errorId, ...rest } = b; expect(typeof errorId).toBe('string'); return rest; };
const rec = <T = any>(table: string, id: string) => db.withRequestCache(() => db.getRecord<T>(table as never, id)) as T | undefined;
const put = (table: string, value: any) => db.withRequestCache(() => db.putRecord(table as never, value));
const settingsMap = (m: M) => ((rec<any>('user_settings', m.id)?.settings ?? {})[importMod.LECTURE_SETTINGS_KEY] ?? {}) as Record<string, string>;
const rowsOf = (colId: string) => (db.db.prepare("SELECT id FROM records WHERE tbl = 'block' AND parent_id = ? AND alive = 1 ORDER BY id").all(colId) as { id: string }[]).map((x) => x.id);
const charged = (m: M) => ratelimit.count(`import:${m.id}`, 12 * 3600_000);

/** DB의 모든 표: 줄 수와 내용 해시(0쓰기 확인) */
function snapshot(): Record<string, string> {
  const tables = db.db.prepare("SELECT table_name AS t FROM information_schema.tables WHERE table_schema = current_schema() AND table_type = 'BASE TABLE' ORDER BY 1").all() as { t: string }[];
  expect(tables.length).toBeGreaterThan(5);
  const out: Record<string, string> = {};
  for (const { t } of tables) {
    const r = db.db.prepare(`SELECT count(*)::int AS n, md5(coalesce(string_agg(x::text, '|' ORDER BY x::text), '')) AS h FROM "${t}" x`).get() as { n: number; h: string };
    out[t] = `${r.n}:${r.h}`;
  }
  return out;
}
async function zeroWrites<T>(fn: () => Promise<T>): Promise<T> {
  const before = snapshot();
  const r = await fn();
  expect(snapshot()).toEqual(before);
  return r;
}

/** 미리보기로 표식을 받고 확정 요청 본문을 만든다 */
async function prepared(m: M, url: string, over: Record<string, unknown> = {}) {
  const body = base(m, url, over);
  const p = await preview(m, body);
  expect(p.status).toBe(200);
  expect(typeof (p.body as any).token).toBe('string');
  return { body: { ...body, token: (p.body as any).token as string }, preview: p.body as any };
}

/** 회원의 강의 일정 표(새로 만든 것)를 하나 만들어 둔다 — 시험 준비 */
async function lectureTable(m: M, rows = lessons(2, ` ${m.name}`)) {
  const f = store(m, 'seed.csv', csvOf(rows));
  // 이 공간에 이미 강의 일정 표가 있으면(앞 시험) 그 표에 합친다 — 「새 표」는 공간마다 한 번뿐이다
  const existing = settingsMap(m)[sp(m)];
  const { body } = await prepared(m, f.url, existing ? { target: { kind: 'table', blockId: existing } } : {});
  const r = await commit(m, body);
  expect(r.status).toBe(200);
  const tableId = (r.body as any).written.tableId as string;
  const block = rec<any>('block', tableId);
  return { tableId, colId: block.collection_id as string, block };
}

/** importFiles로 「Name·Date」 일반 표를 만든다(강의 일정 표가 아닌 표 — 시험 준비) */
async function plainTable(m: M) {
  const f = store(m, 'plain.csv', 'Name,Date\n일반 행,2026-01-02\n');
  const r = await runtime.runRpc('importFiles', { spaceId: sp(m), parent: { kind: 'private' }, files: [{ name: 'plain.csv', url: f.url }], csvTypes: { 1: 'date' } }, m);
  expect(r.status).toBe(200);
  return (r.body as any).pageIds[0] as string;
}

/** 화면이 하는 순서 그대로 큰 파일을 Storage에 올린다 */
async function uploadLarge(m: M, name: string, data: Buffer) {
  const signed = await fs_.signLargeUpload(m, { name, type: 'text/csv', size: data.length, spaceId: sp(m) });
  expect(signed.status).toBe(200);
  const path = String(signed.body.uploadUrl).replace('https://store.test/upload/', '');
  objects.set(path, data);
  const done = await fs_.finishLargeUpload(m, { id: String(signed.body.id) });
  expect(done.status).toBe(200);
  return { path, url: String(done.body.url) };
}
/** 줄은 적고 칸이 넓어 4MiB를 넘는 강의 CSV(메모 칸) */
const bigLectureCsv = (n: number, tag: string) => Buffer.from(csvOf(Array.from({ length: n }, (_, i) => [`큰 파일 강의${tag} ${i + 1}`, `2026-04-${String((i % 28) + 1).padStart(2, '0')} 10:00`, '메모 '.repeat(2000)]), ['제목', '날짜', '메모']), 'utf8');

// ─────────────────────────────────────────────────────────────

describe('commitLectureImport — 표식 왕복과 새 표', () => {
  it('새 표: 200, written(rows·tableId·createdTable) 일치, 달력(날짜 지정·H:mm)·표 보기, 설정에 공간별 id, 행 N개 — 가져오기 결과 밖의 회원 레코드 변화 없음', async () => {
    const f = store(kim, 'new.csv', csvOf([...lessons(3), ['', ''], lessons(1)[0]]));
    const { body, preview: pv } = await prepared(kim, f.url);
    const userBefore = rec<any>('lit_user', kim.id);
    const r = await commit(kim, body);
    expect(r.status).toBe(200);
    const b = r.body as any;
    expect(Object.keys(b).sort()).toEqual(['dupOf', 'rows', 'totals', 'written']);
    expect(b.totals).toEqual(pv.totals);
    expect(b.rows).toEqual(pv.rows);
    expect(b.written.rows).toBe(3);
    expect(b.written.createdTable).toBe(true);
    expect(JSON.stringify(b)).not.toContain('합성 강의'); // 칸 내용은 싣지 않는다
    const block = rec<any>('block', b.written.tableId);
    expect(block).toMatchObject({ type: 'collection_view_page', space_id: sp(kim), alive: true });
    const col = rec<any>('collection', block.collection_id);
    expect(col.schema.lDat).toMatchObject({ type: 'date', name: '날짜', time_format: 'H:mm' });
    expect(Object.values(col.schema).map((p: any) => p.type).sort()).toEqual(['checkbox', 'date', 'select', 'title']);
    const views = (block.view_ids as string[]).map((id) => rec<any>('collection_view', id));
    expect(views.map((v) => v.type)).toEqual(['calendar', 'table']);
    expect(views[0].query2.calendar_by).toBe('lDat');
    expect(views[0].format.calendar_properties.find((p: any) => p.property === 'lDat').visible).toBe(true);
    expect(rowsOf(col.id)).toHaveLength(3);
    const firstRow = rec<any>('block', rowsOf(col.id)[0]);
    expect(firstRow.properties.lDat[0][1][0][0]).toBe('d');
    expect(firstRow.properties.lDat[0][1][0][1]).toMatchObject({ start_date: expect.stringMatching(/^2026-03-0[1-3]$/), start_time: '19:30' });
    expect(settingsMap(kim)[sp(kim)]).toBe(b.written.tableId);
    const svPages = rec<any>('space_view', (db.db.prepare("SELECT id FROM records WHERE tbl = 'space_view' AND data::text LIKE ?").get(`%${b.written.tableId}%`) as any).id).private_pages;
    expect(svPages[0]).toBe(b.written.tableId);
    expect(rec<any>('lit_user', kim.id)).toEqual(userBefore); // 회원 준비·이메일 맞춤 없음
  });

  it('같은 파일을 기존 표에 합치기: 200·created 0·duplicate 전부·written 0 — 0쓰기(재생), 그래도 가져오기 횟수 1회 차감', async () => {
    const t = await lectureTable(lee);
    const f = store(lee, 'again.csv', csvOf(lessons(2, ` ${lee.name}`)));
    const { body } = await prepared(lee, f.url, { target: { kind: 'table', blockId: t.tableId } });
    const before = charged(lee);
    const r = await zeroWrites(() => commit(lee, body));
    expect(r.status).toBe(200);
    expect((r.body as any).totals).toMatchObject({ created: 0, duplicate: 2 });
    expect((r.body as any).written).toEqual({ rows: 0, tableId: t.tableId, createdTable: false });
    expect((r.body as any).dupOf.every((x: unknown) => typeof x === 'string')).toBe(true);
    expect(charged(lee)).toBe(before + 1);
  });

  it('기존 표에 새 행만 더한다: 같은 둘은 건너뛰고 새 하나만, 기존 행은 고치지 않는다', async () => {
    const t = await lectureTable(park);
    const oldRows = rowsOf(t.colId).map((id) => JSON.stringify(rec('block', id)));
    const f = store(park, 'plus.csv', csvOf([...lessons(2, ` ${park.name}`), ['합성 추가 강의', '2026년 5월 1일 오전 9:00 (GMT+9)']]));
    const { body } = await prepared(park, f.url, { target: { kind: 'table', blockId: t.tableId } });
    const r = await commit(park, body);
    expect(r.status).toBe(200);
    expect((r.body as any).totals).toMatchObject({ created: 1, duplicate: 2 });
    expect((r.body as any).written).toEqual({ rows: 1, tableId: t.tableId, createdTable: false });
    expect(rowsOf(t.colId)).toHaveLength(3);
    for (const s of oldRows) expect(JSON.stringify(rec('block', JSON.parse(s).id))).toBe(s);
  });
});

describe('commitLectureImport — 키 없음과 요청 모양', () => {
  it('키 없음·31바이트: 503 InternalError·일반 문장·공개 칸 없음, 파일 내려받기 0·차감 0·0쓰기. 다른 곳에서 얻은 표식이어도 같다', async () => {
    const big = await uploadLarge(kim, 'big-nokey.csv', bigLectureCsv(320, ' 키없음'));
    const { body } = await prepared(kim, big.url);
    fetched.length = 0;
    for (const o of [{}, { key: SHORT_KEY }]) {
      runtime.setLecturePreviewTestOverrides(o);
      const before = charged(kim);
      const r = await zeroWrites(() => commit(kim, body));
      expect(r.status).toBe(503);
      expect(noId(r.body)).toEqual({ name: 'InternalError', message: '요청을 처리하는 중 문제가 생겼습니다. 잠시 후 다시 시도해 주세요.' });
      expect(charged(kim)).toBe(before);
    }
    expect(fetched).toEqual([]);
  });

  it('키 없음에서도 권한 없는 회원은 평소의 403·404(키 상태를 알리지 않음), 처음 온 회원은 403·회원 레코드를 만들지 않음', async () => {
    runtime.setLecturePreviewTestOverrides({});
    const f = store(kim, 'perm.csv', csvOf(lessons(1)));
    const body = { ...base(kim, f.url), token: 'x' };
    const r1 = await zeroWrites(() => commit(lee, body));
    expect(r1.status).toBe(403);
    const t = await (async () => { runtime.setLecturePreviewTestOverrides({ key: KEY }); return lectureTable(kim, lessons(1, ' 권한')); })();
    runtime.setLecturePreviewTestOverrides({});
    const leeFile = store(lee, 'p2.csv', csvOf(lessons(1)));
    const r2 = await zeroWrites(() => commit(lee, { ...base(lee, leeFile.url, { target: { kind: 'table', blockId: t.tableId } }), token: 'x' }));
    expect(r2.status).toBe(404);
    const r3 = await zeroWrites(() => commit(fresh, body));
    expect(r3.status).toBe(403);
    expect(rec('lit_user', fresh.id)).toBeUndefined();
  });

  it('표식 칸: 없음·숫자·빈 글자열·257자 → 400·공개 코드 없음(권한 없는 회원도 같은 400). 256자 이하인데 모양이 틀림 → 권한 있으면 409 preview_invalid, 없으면 403', async () => {
    const f = store(tok, 'shape.csv', csvOf(lessons(1)));
    const b = base(tok, f.url);
    for (const token of [undefined, 5, '', 'x'.repeat(257)]) {
      for (const m of [tok, lee]) {
        const r = await zeroWrites(() => commit(m, { ...b, token }));
        expect(r.status).toBe(400);
        expect(noId(r.body)).toEqual({ name: 'ValidationError', message: '요청 형식이 올바르지 않습니다.' });
      }
    }
    const bad = await zeroWrites(() => commit(tok, { ...b, token: 'v1.not-a-token' }));
    expect(bad.status).toBe(409);
    expect(noId(bad.body)).toMatchObject({ name: 'ValidationError', code: 'preview_invalid' });
    expect(Object.keys(noId(bad.body)).sort()).toEqual(['code', 'message', 'name']);
    const other = await zeroWrites(() => commit(lee, { ...b, token: 'v1.not-a-token' }));
    expect(other.status).toBe(403);
    // 다른 칸의 형 오류 → 400, 고를 수 없는 시간대 → 400 file_invalid·zone_invalid(시간대 이름을 되돌려 싣지 않음)
    expect((await commit(tok, { ...b, token: 't', wallClock: 'no' })).status).toBe(400);
    const zone = await zeroWrites(() => commit(tok, { ...b, token: 't', timeZone: 'Mars/Base' }));
    expect(zone.status).toBe(400);
    expect(noId(zone.body)).toMatchObject({ code: 'file_invalid', detail: { reason: 'zone_invalid' } });
    expect(JSON.stringify(zone.body)).not.toContain('Mars');
  });
});

describe('commitLectureImport — 표식 확인', () => {
  it('변조·다른 키·남의 표식·다른 파일의 표식 → 모두 409 preview_invalid, errorId를 뺀 응답이 같다, 0쓰기', async () => {
    const f1 = store(tok, 't1.csv', csvOf(lessons(2, ' 표식')));
    const f2 = store(tok, 't2.csv', csvOf(lessons(2, ' 다른')));
    const { body } = await prepared(tok, f1.url);
    const { body: body2 } = await prepared(tok, f2.url);
    const leeFile = store(lee, 't3.csv', csvOf(lessons(2, ' 리')));
    const { body: leeBody } = await prepared(lee, leeFile.url);
    const tampered = body.token.slice(0, -1) + (body.token.endsWith('A') ? 'B' : 'A');
    runtime.setLecturePreviewTestOverrides({ key: OTHER_KEY });
    const otherKey = await zeroWrites(() => commit(tok, body));
    runtime.setLecturePreviewTestOverrides({ key: KEY });
    const cases = [
      otherKey,
      await zeroWrites(() => commit(tok, { ...body, token: tampered })),
      await zeroWrites(() => commit(tok, { ...body, token: leeBody.token })),
      await zeroWrites(() => commit(tok, { ...body, token: body2.token })),
    ];
    for (const c of cases) expect(c.status).toBe(409);
    const shapes = cases.map((c) => JSON.stringify(noId(c.body)));
    expect(new Set(shapes).size).toBe(1);
    expect(JSON.parse(shapes[0])).toEqual({ name: 'ValidationError', message: '미리보기 결과와 지금 요청이 맞지 않습니다. 미리보기를 다시 해 주세요.', code: 'preview_invalid' });
  });

  it('미리보기 뒤 값 하나를 바꿈(열 지정·시간대·명시 선택·대상) → 409 preview_invalid, 0쓰기', async () => {
    const other = await plainTable(tok);
    const f = store(tok, 'chg.csv', csvOf(lessons(2, ' 바꿈').map((r) => [...r, r[1]]), ['제목', '날짜', '다른날짜']));
    const { body } = await prepared(tok, f.url);
    for (const over of [{ mapping: { title: '제목', date: '다른날짜' } }, { timeZone: 'Asia/Tokyo' }, { wallClock: true }, { target: { kind: 'table', blockId: other } }]) {
      const r = await zeroWrites(() => commit(tok, { ...body, ...over }));
      expect(r.status).toBe(409);
      expect((r.body as any).code).toBe('preview_invalid');
    }
  });

  it('미리보기 뒤 파일 내용이 바뀜(같은 id) → 409 preview_invalid, 0쓰기', async () => {
    const f = store(tok, 'mut.csv', csvOf(lessons(2, ' 내용')));
    const { body } = await prepared(tok, f.url);
    db.withRequestCache(() => db.db.prepare('UPDATE files SET content = ? WHERE id = ?').run(Buffer.from(csvOf(lessons(3, ' 내용')), 'utf8'), f.id));
    const r = await zeroWrites(() => commit(tok, body));
    expect(r.status).toBe(409);
    expect((r.body as any).code).toBe('preview_invalid');
  });

  it('표식 만료(시각 주입) → 409 preview_expired, 0쓰기', async () => {
    const f = store(tok, 'exp.csv', csvOf(lessons(2, ' 만료')));
    const { body } = await prepared(tok, f.url);
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(Date.now() + 31 * 60_000);
    const r = await zeroWrites(() => commit(tok, body));
    expect(r.status).toBe(409);
    expect(noId(r.body)).toEqual({ name: 'ValidationError', message: '미리보기 시간이 지났습니다. 미리보기를 다시 해 주세요.', code: 'preview_expired' });
  });

  it('미리보기 뒤 열 추가·보기 추가 → 409 table_changed, 0쓰기', async () => {
    const t = await lectureTable(lee, lessons(1, ' 구조'));
    const f = store(lee, 'st.csv', csvOf(lessons(2, ' 구조2')));
    const { body } = await prepared(lee, f.url, { target: { kind: 'table', blockId: t.tableId } });
    const col = rec<any>('collection', t.colId);
    put('collection', { ...col, version: (col.version ?? 0) + 1, schema: { ...col.schema, xNew: { name: '새 열', type: 'text' } } });
    const r1 = await zeroWrites(() => commit(lee, body));
    expect(r1.status).toBe(409);
    expect((r1.body as any).code).toBe('table_changed');
    put('collection', { ...rec<any>('collection', t.colId), schema: col.schema });
    const blk = rec<any>('block', t.tableId);
    put('block', { ...blk, view_ids: [...blk.view_ids, '00000000-0000-4000-8000-000000000001'] });
    const r2 = await zeroWrites(() => commit(lee, body));
    expect(r2.status).toBe(409);
    expect((r2.body as any).code).toBe('table_changed');
    put('block', { ...rec<any>('block', t.tableId), view_ids: blk.view_ids });
  });
});

describe('commitLectureImport — 새 표 경로의 조건과 되돌림', () => {
  it('「새 표」 표식으로 두 번 → 둘째는 409 table_exists·0쓰기, 표는 하나', async () => {
    const f = store(park, 'twice.csv', csvOf(lessons(2, ' 두번')));
    const before = settingsMap(park)[sp(park)];
    const { body } = await prepared(park, f.url);
    // park은 앞 시험에서 이미 표가 있다 → 미리보기는 되지만(경고 없음) 확정은 table_exists
    expect(before).toBeTruthy();
    const r = await zeroWrites(() => commit(park, body));
    expect(r.status).toBe(409);
    expect((r.body as any).code).toBe('table_exists');
  });

  it('설정 행이 없는 회원의 새 표 → 409 settings_missing, 표·행·보기 0개', async () => {
    const solo = { id: 'e5e5e5e5-e5e5-4e5e-8e5e-e5e5e5e5e5e5', email: 'commit-solo@example.com', name: '솔' };
    await runtime.runRpc('loadAccountData', {}, solo);
    const ws = await runtime.runRpc('createWorkspace', { name: '솔 시험' }, solo);
    spaces.set(solo.id, (ws.body as any).spaceId ?? (ws.body as any).space?.id ?? (ws.body as any).id);
    const f = store(solo, 'solo.csv', csvOf(lessons(1, ' 솔')));
    const { body } = await prepared(solo, f.url);
    db.withRequestCache(() => db.db.prepare("DELETE FROM records WHERE tbl = 'user_settings' AND id = ?").run(solo.id));
    const r = await zeroWrites(() => commit(solo, body));
    expect(r.status).toBe(409);
    expect((r.body as any).code).toBe('settings_missing');
  });

  it('잠글 키가 2,000을 넘는 표 → 409 table_too_large, 잠그지 않음·0쓰기', async () => {
    const t = await lectureTable(lee, lessons(1, ' 큰표'));
    const blk = rec<any>('block', t.tableId);
    const many = Array.from({ length: importMod.LECTURE_LOCK_MAX }, (_, i) => `00000000-0000-4000-8000-${String(i).padStart(12, '0')}`);
    put('block', { ...blk, view_ids: many });
    const f = store(lee, 'big-table.csv', csvOf(lessons(1, ' 큰표2')));
    const r = await zeroWrites(() => commit(lee, { ...base(lee, f.url, { target: { kind: 'table', blockId: t.tableId } }), token: 'x' }));
    expect(r.status).toBe(409);
    expect(noId(r.body)).toMatchObject({ code: 'table_too_large' });
    put('block', { ...rec<any>('block', t.tableId), view_ids: blk.view_ids });
  });

  it('쓰기 직후 실패 주입 / 설정 다시 읽기 불일치 주입 → 500 일반 문장·전체 되돌림(표·행·설정 변화 없음)', async () => {
    const other = { id: 'f6f6f6f6-f6f6-4f6f-8f6f-f6f6f6f6f6f6', email: 'commit-fail@example.com', name: '실패' };
    await runtime.runRpc('loadAccountData', {}, other);
    const ws = await runtime.runRpc('createWorkspace', { name: '실패 시험' }, other);
    spaces.set(other.id, (ws.body as any).spaceId ?? (ws.body as any).space?.id ?? (ws.body as any).id);
    const f = store(other, 'fail.csv', csvOf(lessons(2, ' 실패')));
    const { body } = await prepared(other, f.url);
    importMod.setLectureCommitTestHook((stage) => { if (stage === 'afterApply') throw new Error('주입한 실패'); });
    const r1 = await zeroWrites(() => commit(other, body));
    expect(r1.status).toBe(500);
    expect(noId(r1.body)).toEqual({ name: 'InternalError', message: '요청을 처리하는 중 문제가 생겼습니다. 잠시 후 다시 시도해 주세요.' });
    importMod.setLectureCommitTestHook((stage, info) => {
      if (stage !== 'beforeReadback') return;
      const s = db.getRecord<any>('user_settings', info.uid);
      db.putRecord('user_settings', { ...s, version: s.version + 1, settings: { ...s.settings, [importMod.LECTURE_SETTINGS_KEY]: { [info.spaceId]: 'someone-else' } } });
    });
    const r2 = await zeroWrites(() => commit(other, body));
    expect(r2.status).toBe(500);
    importMod.setLectureCommitTestHook(undefined);
    const ok = await commit(other, body);
    expect(ok.status).toBe(200);
    expect((ok.body as any).written.rows).toBe(2);
  });
});

describe('commitLectureImport — Storage·내려받는 동안의 변화·차례', () => {
  it('4MiB 넘는 파일: 가져오기 전용 로더로 다시 읽어 저장(미리보기·확정 각 1회 내려받기)', async () => {
    const data = bigLectureCsv(320, ' 큰');
    expect(data.length).toBeGreaterThan(4 * MB);
    const up = await uploadLarge(lee, 'big.csv', data);
    const t = await lectureTable(lee, lessons(1, ' 큰표대상'));
    fetched.length = 0;
    const { body } = await prepared(lee, up.url, { target: { kind: 'table', blockId: t.tableId } });
    const r = await commit(lee, body);
    expect(r.status).toBe(200);
    expect((r.body as any).written.rows).toBe(320);
    expect(fetched).toEqual([up.path, up.path]);
  });

  it('내려받는 동안 보기가 늘어남(묵은 표) → 409 table_changed, 잠그지 않은 레코드를 고치지 않음 / 공간에서 빠짐 → 403, 둘 다 DB 0쓰기·차감은 남음', async () => {
    const up = await uploadLarge(kim, 'stale.csv', bigLectureCsv(320, ' 묵은'));
    const t = await lectureTable(kim, lessons(1, ' 묵은대상'));
    const { body } = await prepared(kim, up.url, { target: { kind: 'table', blockId: t.tableId } });
    const blk = rec<any>('block', t.tableId);
    const rowCount = rowsOf(t.colId).length;
    net.during = () => { put('block', { ...rec<any>('block', t.tableId), view_ids: [...blk.view_ids, '00000000-0000-4000-8000-0000000000aa'] }); };
    const before1 = snapshot();
    const r1 = await commit(kim, body);
    if (duringError) throw duringError;
    expect(r1.status).toBe(409);
    expect((r1.body as any).code).toBe('table_changed');
    const after1 = snapshot();
    // 바뀐 것은 끼워 넣은 보기 목록(시험 준비 — 레코드와 그 변경 기록)뿐이다. 표의 행 수는 그대로
    expect(Object.keys(after1).filter((k) => after1[k] !== before1[k])).toEqual(['changes', 'records']);
    expect(rec<any>('block', t.tableId).view_ids).toHaveLength(blk.view_ids.length + 1);
    expect(rowsOf(t.colId)).toHaveLength(rowCount);
    put('block', { ...rec<any>('block', t.tableId), view_ids: blk.view_ids });

    const space = rec<any>('space', sp(kim));
    net.during = () => { put('space', { ...rec<any>('space', sp(kim)), permissions: space.permissions.map((p: any) => (p.user_id === kim.id ? { ...p, role: 'none' } : p)) }); };
    const charged0 = charged(kim);
    const r2 = await commit(kim, body);
    if (duringError) throw duringError;
    expect(r2.status).toBe(403);
    expect(charged(kim)).toBe(charged0 + 1);
    put('space', { ...rec<any>('space', sp(kim)), permissions: space.permissions });
  });

  it('내려받는 동안 열 구성이 같은 다른 컬렉션으로 바뀜(구조 지문은 같음) → 409 table_changed, 잠그지 않은 새 컬렉션에 행을 넣지 않음', async () => {
    const up = await uploadLarge(lee, 'swap.csv', bigLectureCsv(320, ' 교체'));
    const t = await lectureTable(lee, lessons(1, ' 교체대상'));
    const { body } = await prepared(lee, up.url, { target: { kind: 'table', blockId: t.tableId } });
    const blk = rec<any>('block', t.tableId);
    const col = rec<any>('collection', t.colId);
    const swapId = '00000000-0000-4000-8000-0000000000cc';
    net.during = () => {
      put('collection', { ...col, id: swapId, version: 1 });
      put('block', { ...rec<any>('block', t.tableId), collection_id: swapId });
    };
    const r = await commit(lee, body);
    if (duringError) throw duringError;
    expect(r.status).toBe(409);
    expect((r.body as any).code).toBe('table_changed');
    expect(rowsOf(swapId)).toHaveLength(0);
    put('block', { ...rec<any>('block', t.tableId), collection_id: blk.collection_id });
    put('collection', { ...rec<any>('collection', swapId), alive: false });
  });

  it('같은 「합치기」 표식 두 번이 모두 내려받은 뒤 차례로 저장 → 둘 다 200, 한쪽 created N·다른 쪽 created 0, 표에 N줄만', async () => {
    const up = await uploadLarge(park, 'race.csv', bigLectureCsv(320, ' 경합'));
    const t = await lectureTable(park, lessons(1, ' 경합대상'));
    const { body } = await prepared(park, up.url, { target: { kind: 'table', blockId: t.tableId } });
    const rows0 = rowsOf(t.colId).length;
    fetched.length = 0;
    net.delayMs = 50;
    const [a, b] = await Promise.all([commit(park, body), commit(park, body)]);
    expect(fetched).toHaveLength(2);
    expect([a.status, b.status]).toEqual([200, 200]);
    const created = [(a.body as any).written.rows, (b.body as any).written.rows].sort((x, y) => x - y);
    expect(created).toEqual([0, 320]);
    expect(rowsOf(t.colId)).toHaveLength(rows0 + 320);
  });

  it('같은 「새 표」 표식 두 번이 모두 내려받은 뒤 차례로 → 하나 200(표 1개), 다른 하나 409 table_exists', async () => {
    const solo = { id: 'a7a7a7a7-a7a7-4a7a-8a7a-a7a7a7a7a7a7', email: 'commit-race@example.com', name: '경합' };
    await runtime.runRpc('loadAccountData', {}, solo);
    const ws = await runtime.runRpc('createWorkspace', { name: '경합 시험' }, solo);
    spaces.set(solo.id, (ws.body as any).spaceId ?? (ws.body as any).space?.id ?? (ws.body as any).id);
    const up = await uploadLarge(solo, 'race-new.csv', bigLectureCsv(320, ' 새경합'));
    const { body } = await prepared(solo, up.url);
    net.delayMs = 50;
    const rs = await Promise.all([commit(solo, body), commit(solo, body)]);
    expect(rs.map((r) => r.status).sort()).toEqual([200, 409]);
    expect((rs.find((r) => r.status === 409)!.body as any).code).toBe('table_exists');
    const tables = db.db.prepare("SELECT count(*)::int AS n FROM records WHERE tbl = 'block' AND space_id = ? AND (data::jsonb)->>'type' = 'collection_view_page' AND alive = 1").get(sp(solo)) as { n: number };
    expect(tables.n).toBe(1);
  });

  it('별도 DB 연결이 공간 행을 잠근 동안 확정은 잠금 대기(Lock) 뒤 커밋되고 교착 없음', async () => {
    const f = store(lee, 'lock.csv', csvOf(lessons(2, ' 잠금')));
    const t = await lectureTable(lee, lessons(1, ' 잠금대상'));
    const { body } = await prepared(lee, f.url, { target: { kind: 'table', blockId: t.tableId } });
    const other = postgres(process.env.AWW_DATABASE_URL!, { max: 1, onnotice: () => {} });
    try {
      const held = other.unsafe(`
        BEGIN;
        SELECT id FROM records WHERE tbl = 'space' AND id = '${sp(lee)}' FOR UPDATE;
        CREATE TEMP TABLE lock_signal (seen boolean, wait_type text);
        DO $wait$
        DECLARE i int := 0; w record;
        BEGIN
          LOOP
            SELECT a.wait_event_type INTO w FROM pg_stat_activity a WHERE pg_backend_pid() = ANY(pg_blocking_pids(a.pid)) LIMIT 1;
            EXIT WHEN w.wait_event_type IS NOT NULL OR i >= 200;
            PERFORM pg_sleep(0.05);
            i := i + 1;
          END LOOP;
          INSERT INTO lock_signal VALUES (w.wait_event_type IS NOT NULL, w.wait_event_type);
        END
        $wait$;
        COMMIT;
        SELECT seen, wait_type FROM lock_signal;
      `).simple().execute();
      const probe = postgres(process.env.AWW_DATABASE_URL!, { max: 1, onnotice: () => {} });
      try {
        let free = [{}] as unknown[];
        for (let i = 0; i < 100 && free.length; i++) {
          free = await probe.unsafe(`SELECT id FROM records WHERE tbl = 'space' AND id = '${sp(lee)}' FOR UPDATE SKIP LOCKED`);
          if (free.length) await new Promise((r) => setTimeout(r, 30));
        }
        expect(free.length).toBe(0);
      } finally {
        await probe.end();
      }
      const r = await commit(lee, body);
      const sets = (await held) as unknown as Record<string, unknown>[][];
      const signal = sets[sets.length - 1][0] as { seen: boolean; wait_type: string };
      expect(r.status).toBe(200);
      expect((r.body as any).written.rows).toBe(2);
      expect(signal).toEqual({ seen: true, wait_type: 'Lock' });
    } finally {
      await other.end();
    }
  });
});

describe('commitLectureImport — 공간별 지속 식별(A → B → A)', () => {
  it('공간 A에 만들고 B에 만든 뒤 다시 A: A의 표는 하나이고 그 표로 합쳐진다(설정은 공간마다 따로)', async () => {
    const m = { id: 'b8b8b8b8-b8b8-4b8b-8b8b-b8b8b8b8b8b8', email: 'commit-ab@example.com', name: '에이비' };
    await runtime.runRpc('loadAccountData', {}, m);
    const a = await runtime.runRpc('createWorkspace', { name: '공간 A' }, m);
    const b = await runtime.runRpc('createWorkspace', { name: '공간 B' }, m);
    const A = (a.body as any).spaceId ?? (a.body as any).space?.id ?? (a.body as any).id;
    const B = (b.body as any).spaceId ?? (b.body as any).space?.id ?? (b.body as any).id;
    spaces.set(m.id, A);
    const tA = await lectureTable(m, lessons(1, ' A'));
    spaces.set(m.id, B);
    const tB = await lectureTable(m, lessons(1, ' B'));
    expect(settingsMap(m)).toEqual({ [A]: tA.tableId, [B]: tB.tableId });
    spaces.set(m.id, A);
    const again = store(m, 'aga.csv', csvOf(lessons(1, ' A')));
    const viaNew = await prepared(m, again.url);
    expect((await zeroWrites(() => commit(m, viaNew.body))).status).toBe(409); // 새 표로는 안 된다
    const { body } = await prepared(m, again.url, { target: { kind: 'table', blockId: tA.tableId } });
    const r = await commit(m, body);
    expect(r.status).toBe(200);
    expect((r.body as any).written).toEqual({ rows: 0, tableId: tA.tableId, createdTable: false });
    expect(settingsMap(m)).toEqual({ [A]: tA.tableId, [B]: tB.tableId });
  });
});

describe('commitLectureImport — 한도', () => {
  it('미리보기는 가져오기 횟수를 줄이지 않고, 확정은 미리보기 한도를 줄이지 않는다. 권한·키 없음에서 멈춘 확정은 차감 없음', async () => {
    const f = store(kim, 'lim.csv', csvOf(lessons(1, ' 한도')));
    const i0 = charged(kim);
    const { body } = await prepared(kim, f.url);
    expect(charged(kim)).toBe(i0);
    const p0 = ratelimit.count(`lecture-preview:${kim.id}`, 10 * 60_000);
    await commit(kim, body);
    expect(ratelimit.count(`lecture-preview:${kim.id}`, 10 * 60_000)).toBe(p0);
    expect(charged(kim)).toBe(i0 + 1);
    const l0 = charged(lee);
    await commit(lee, body); // 남의 공간 → 403
    expect(charged(lee)).toBe(l0);
  });
});
