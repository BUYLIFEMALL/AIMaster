// 강의 일정 서명 키 — 환경변수 AWW_IMPORT_PREVIEW_KEY 경로(2026-11-21 WS-LECTURE-KEY-LOCAL, Master msg_32c1de029e48).
// 파서: 패딩 없는 base64url·정규형(왕복 같음)·32바이트 이상만, 나머지는 키 없음(fail closed).
// 공개 진입점 + 실제 runtime: 유효한 합성 키(시험 안에서 무작위로 만든 값, 실제 키 아님)면 미리보기 발급 → 확정 검증 200,
// 없음·빈 값·글자 오류·패딩·공백·짧음·정규형 아님이면 미리보기는 표식 없이 판정만, 확정은 503·0쓰기·횟수 차감 0.
// 시험 주입(setLecturePreviewTestOverrides)을 쓰는 동안은 환경변수를 보지 않는다(기존 시험과 격리). 키·표식이 로그에 남지 않는다.
// 로컬 Postgres 전용 fixture만. 실키·.env·실네트워크 0.
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { randomBytes } from 'node:crypto';
import { setupLocalDb } from '../setup-local-db.mjs';

process.env.AWW_DATABASE_URL = await setupLocalDb({ reset: true });

const h = vi.hoisted(() => ({ session: null as null | { id: string; email: string } }));
vi.mock('next/server', async (orig) => ({ ...(await orig<typeof import('next/server')>()), after: () => {} }));
vi.mock('@/lib/access', () => ({
  checkProgramAccessApi: async () => (h.session ? { allowed: true, user: h.session } : { allowed: false, status: 401, error: '로그인이 필요합니다.' }),
}));
vi.mock('@/server/member', () => ({ memberFromUser: (u: { id: string; email: string }) => ({ id: u.id, email: u.email, name: '키시험' }) }));
vi.mock('@/server/memberJobs', () => ({ trackMemberJobs: async (fn: () => Promise<unknown>) => ({ result: await fn(), scheduled: false }) }));
vi.mock('@/server/memberScheduling', () => ({ afterRpc: async () => {} }));
vi.mock('@/server/memberAiKeys', () => ({ loadMemberAiKeys: async () => ({}) }));
vi.mock('@/litpage/server/ai/models.ts', async (orig) => ({ ...(await orig<typeof import('../../src/litpage/server/ai/models.ts')>()), warmModelLists: async () => {} }));
vi.mock('@/lib/supabase/admin', () => ({ createAdminClient: () => { throw new Error('실제 Supabase 접근 금지(시험)'); } }));
vi.mock('@/lib/supabase/server', () => ({ createClient: async () => ({ auth: { signOut: async () => ({}) } }) }));

const ENV = 'AWW_IMPORT_PREVIEW_KEY';
let POST: typeof import('../../src/app/api/rpc/[name]/route.ts').POST;
let NextRequestCtor: typeof import('next/server').NextRequest;
let runtime: typeof import('../../src/server/runtime');
let db: typeof import('../../src/litpage/server/db.ts');
let files: typeof import('../../src/litpage/server/content/files.ts');
let ratelimit: typeof import('../../src/litpage/server/ratelimit.ts');
let parse: typeof import('../../src/server/lecturePreviewKey.ts').parseLecturePreviewKey;

type M = { id: string; email: string; name: string };
const members: M[] = Array.from({ length: 9 }, (_, i) => ({ id: `c${i}c${i}c${i}c${i}-c${i}c${i}-4c${i}c-8c${i}c-c${i}c${i}c${i}c${i}c${i}c${i}`, email: `key-${i}@example.com`, name: `키${i}` }));
const spaces = new Map<string, string>();
const realFetch = globalThis.fetch;
const savedEnv = process.env[ENV];

/** 시험 안에서만 만드는 합성 키(실제 키 아님) */
const synth = (bytes = 32) => randomBytes(bytes).toString('base64url');
const ALPH = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
/** 같은 바이트로 풀리지만 정규형이 아닌 값(마지막 글자의 남는 비트를 1로) */
const nonCanonical = (s: string) => s.slice(0, -1) + ALPH[(ALPH.indexOf(s.at(-1)!) & ~3) | 1];

beforeAll(async () => {
  ({ POST } = await import('../../src/app/api/rpc/[name]/route.ts'));
  ({ NextRequest: NextRequestCtor } = await import('next/server'));
  runtime = await import('../../src/server/runtime');
  db = await import('../../src/litpage/server/db.ts');
  files = await import('../../src/litpage/server/content/files.ts');
  ratelimit = await import('../../src/litpage/server/ratelimit.ts');
  ({ parseLecturePreviewKey: parse } = await import('../../src/server/lecturePreviewKey.ts'));
  for (const m of members) {
    await runtime.runRpc('loadAccountData', {}, m);
    const r = await runtime.runRpc('createWorkspace', { name: `${m.name} 키 시험` }, m);
    spaces.set(m.id, (r.body as any).spaceId ?? (r.body as any).space?.id ?? (r.body as any).id);
  }
  globalThis.fetch = (async () => { throw new Error('외부 호출 금지(시험)'); }) as typeof fetch;
});
afterAll(() => {
  globalThis.fetch = realFetch;
  if (savedEnv === undefined) delete process.env[ENV];
  else process.env[ENV] = savedEnv;
});
let logs: string[] = [];
beforeEach(() => {
  logs = [];
  for (const k of ['log', 'info', 'warn', 'error', 'debug'] as const) vi.spyOn(console, k).mockImplementation((...a: unknown[]) => { logs.push(a.map((x) => (x instanceof Error ? `${x.message} ${x.stack}` : typeof x === 'string' ? x : JSON.stringify(x))).join(' ')); });
  runtime.setLecturePreviewTestOverrides({ useEnv: true });
  delete process.env[ENV];
});
afterEach(() => vi.restoreAllMocks());

const csv = (rows: string[][]) => '﻿' + [['제목', '날짜'], ...rows].map((r) => r.join(',')).join('\r\n') + '\r\n';
const lessons = (tag: string) => csv([[`합성 키 강의 ${tag} 1`, '2026년 3월 2일 오후 7:30 (GMT+9)'], [`합성 키 강의 ${tag} 2`, '2026년 3월 3일 오후 7:30 (GMT+9)']]);
const store = (m: M, text: string) => db.withRequestCache(() => files.storeFile('lecture.csv', Buffer.from(text, 'utf8'), m.id, spaces.get(m.id)!, 'text/csv'));
const body = (m: M, url: string) => ({ spaceId: spaces.get(m.id), url, name: 'lecture.csv', target: { kind: 'new' }, mapping: { title: '제목', date: '날짜' }, timeZone: 'Asia/Seoul', wallClock: false });
async function call(m: M | null, name: string, payload: unknown) {
  h.session = m ? { id: m.id, email: m.email } : null;
  const res = await POST(new NextRequestCtor(`http://localhost/api/rpc/${name}`, { method: 'POST', headers: { 'content-type': 'application/json', 'sec-fetch-site': 'same-origin' }, body: JSON.stringify(payload) }), { params: Promise.resolve({ name }) });
  return { status: res.status, body: await res.json() as any };
}
function snapshot(): Record<string, string> {
  const tables = db.db.prepare("SELECT table_name AS t FROM information_schema.tables WHERE table_schema = current_schema() AND table_type = 'BASE TABLE' ORDER BY 1").all() as { t: string }[];
  const out: Record<string, string> = {};
  for (const { t } of tables) {
    const r = db.db.prepare(`SELECT count(*)::int AS n, md5(coalesce(string_agg(x::text, '|' ORDER BY x::text), '')) AS h FROM "${t}" x`).get() as { n: number; h: string };
    out[t] = `${r.n}:${r.h}`;
  }
  return out;
}
const charged = (m: M) => ratelimit.count(`import:${m.id}`, 12 * 3600_000);
const noSecretInLogs = (...secrets: (string | undefined)[]) => {
  for (const s of secrets) if (s) expect(logs.some((l) => l.includes(s))).toBe(false);
};

describe('파서 — AWW_IMPORT_PREVIEW_KEY 형식', () => {
  it('정규형 무패딩 base64url, 32바이트 이상만 키로 받는다', () => {
    for (const n of [32, 33, 48, 64]) {
      const s = synth(n);
      const k = parse(s);
      expect(k).toBeInstanceOf(Uint8Array);
      expect(Buffer.from(k!).toString('base64url')).toBe(s);
      expect(k!.byteLength).toBe(n);
    }
  });

  it('없음·빈 값·글자열 아님·짧음·패딩·표준 base64 글자·공백·줄바꿈·정규형 아님·불가능한 길이·지나치게 긴 값은 키 없음', () => {
    const ok = synth(32);
    const bad: unknown[] = [
      undefined, null, '', 123, ['x'],
      synth(31), synth(16), synth(1),
      ok + '=', Buffer.from(randomBytes(32)).toString('base64'), // 패딩·+/ 포함 가능
      ok.replace(/./, '+'), ok.replace(/./, '/'),
      ` ${ok}`, `${ok} `, `${ok}\n`, ok.slice(0, 20) + ' ' + ok.slice(20),
      nonCanonical(ok),
      ok + 'AB', // 길이 % 4 == 1(43+2=45)
      synth(1025),
    ];
    for (const v of bad) expect(parse(v), String(v).slice(0, 12)).toBeUndefined();
  });
});

describe('공개 진입점 + 실제 runtime — 환경변수 키', () => {
  it('유효한 합성 키: 미리보기 표식 발급 → 확정 검증 200·written, 키·표식은 로그에 없음', async () => {
    const m = members[0];
    const key = synth(32);
    process.env[ENV] = key;
    const f = store(m, lessons('정상'));
    const p = await call(m, 'previewLectureImport', body(m, f.url));
    expect(p.status).toBe(200);
    expect(typeof p.body.token).toBe('string');
    expect(typeof p.body.expiresAt).toBe('number');
    const r = await call(m, 'commitLectureImport', { ...body(m, f.url), token: p.body.token });
    expect(r.status).toBe(200);
    expect(r.body.written).toMatchObject({ rows: 2, createdTable: true });
    noSecretInLogs(key, p.body.token);
  });

  it('요청마다 읽는다: 발급한 키와 다른 키로 바뀌면 그 표식은 확정에서 거절(preview_invalid)·0쓰기', async () => {
    const m = members[1];
    process.env[ENV] = synth(32);
    const f = store(m, lessons('교체'));
    const p = await call(m, 'previewLectureImport', body(m, f.url));
    expect(typeof p.body.token).toBe('string');
    process.env[ENV] = synth(32);
    const before = snapshot();
    const r = await call(m, 'commitLectureImport', { ...body(m, f.url), token: p.body.token });
    expect([r.status, r.body.code]).toEqual([409, 'preview_invalid']);
    expect(snapshot()).toEqual(before);
  });

  const BAD: [string, () => string | undefined][] = [
    ['없음', () => undefined],
    ['빈 값', () => ''],
    ['글자 오류(+)', () => synth(32).replace(/./, '+')],
    ['패딩', () => synth(32) + '='],
    ['앞뒤 공백', () => ` ${synth(32)} `],
    ['짧음(31바이트)', () => synth(31)],
    ['정규형 아님', () => nonCanonical(synth(32))],
  ];
  it.each(BAD)('%s: 미리보기는 표식 없이 판정만, 확정은 503·내려받기 전 멈춤(0쓰기·횟수 차감 0)', async (_label, value) => {
    const m = members[2];
    const v = value();
    if (v === undefined) delete process.env[ENV];
    else process.env[ENV] = v;
    const f = store(m, lessons(`실패 ${_label}`));
    const p = await call(m, 'previewLectureImport', body(m, f.url));
    expect(p.status).toBe(200);
    expect(p.body.token).toBeUndefined();
    expect(p.body.expiresAt).toBeUndefined();
    expect(p.body.totals.created).toBe(2); // 판정은 그대로
    const before = snapshot();
    const c0 = charged(m);
    const r = await call(m, 'commitLectureImport', { ...body(m, f.url), token: 'x'.repeat(40) });
    expect(r.status).toBe(503);
    expect(Object.keys(r.body).sort()).toEqual(['errorId', 'message', 'name']);
    expect(snapshot()).toEqual(before);
    expect(charged(m)).toBe(c0);
    noSecretInLogs(v);
  });

  it('시험 주입을 쓰는 동안(useEnv 없음)은 환경변수에 유효한 키가 있어도 보지 않는다 — 기존 시험과 격리', async () => {
    const m = members[3];
    process.env[ENV] = synth(32);
    runtime.setLecturePreviewTestOverrides({});
    const f = store(m, lessons('격리'));
    const p = await call(m, 'previewLectureImport', body(m, f.url));
    expect(p.body.token).toBeUndefined();
    const injected = new Uint8Array(32).fill(9);
    runtime.setLecturePreviewTestOverrides({ key: injected });
    const p2 = await call(m, 'previewLectureImport', body(m, f.url));
    expect(typeof p2.body.token).toBe('string');
  });

  it('다른 명령은 키 값과 무관: 유효·잘못된 키에서 같은 결과(워크스페이스 열기·CSV 미리보기)', async () => {
    const m = members[4];
    const f = store(m, 'Name,Date\n행,2026-01-02\n');
    const results: unknown[] = [];
    for (const v of [synth(32), 'not+a+key', undefined]) {
      if (v === undefined) delete process.env[ENV];
      else process.env[ENV] = v;
      const a = await call(m, 'loadAccountData', {});
      const c = await call(m, 'previewCsv', { spaceId: spaces.get(m.id), url: f.url, name: 'plain.csv' });
      results.push([a.status, Object.keys(a.body.recordMap ?? {}).sort(), c.status, c.body.columns?.map((x: any) => x.name)]);
    }
    expect(results[1]).toEqual(results[0]);
    expect(results[2]).toEqual(results[0]);
  });
});
