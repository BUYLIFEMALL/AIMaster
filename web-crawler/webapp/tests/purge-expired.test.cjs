// 2026-11-20 30일 정리 보관 예외 보호 + 「가」안(DB 함수로 일반 회원 후보만 선택, 주인님 「가부터 해」)
// 실제 purge-expired/route.ts를 변환해 실행하고 supabase(rpc·profiles·web_crawler_jobs·Storage)와 next/server만 가짜로 바꾼다.
// 가짜 rpc는 마이그레이션 20261120_web_crawler_purge_candidates.sql과 같은 규칙(일반 회원 join·cutoff·id 순·limit)으로 후보를 낸다.
// 네트워크·DB·파일 삭제 0. 이전 판 비교: node tests/purge-expired.test.cjs <커밋>  (node --test는 인자를 넘기지 않음)
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const ts = require('typescript');

const ROOT = path.join(__dirname, '..');
const REL = 'src/app/api/cron/purge-expired/route.ts';
const MIGRATION = 'supabase/migrations/20261120_web_crawler_purge_candidates.sql';
const source = process.argv[2]
  ? require('node:child_process').execFileSync('git', ['show', `${process.argv[2]}:web-crawler/webapp/${REL}`], { encoding: 'utf8' })
  : fs.readFileSync(path.join(ROOT, REL), 'utf8');
const DAY = 86400000;
const NOW = Date.parse('2026-11-20T00:00:00Z');
const OLD = new Date(NOW - 40 * DAY).toISOString();
const NEW = new Date(NOW - 5 * DAY).toISOString();

const NextResponse = { json: (body, init = {}) => ({ body, status: init.status ?? 200 }) };
let state, calls;

// 마이그레이션 함수와 같은 규칙: profiles join(없으면 제외) · retention_exempt = false · created_at < cutoff · id 순 · limit 1..1000
function candidates(cutoff, limit) {
  const normal = new Set(state.profiles.filter((p) => p.retention_exempt === false).map((p) => p.id));
  const n = Math.min(Math.max(limit || 0, 1), 1000);
  return state.jobs
    .filter((j) => normal.has(j.user_id) && j.created_at < cutoff)
    .sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0))
    .slice(0, n)
    .map((j) => ({ id: j.id, user_id: j.user_id }));
}

const admin = {
  rpc(name, args) {
    calls.rpc.push([name, args]);
    if (state.rpcError) return Promise.resolve({ data: null, error: { message: 'function not found' } });
    if (state.rpcData !== undefined) return Promise.resolve({ data: state.rpcData, error: null });
    return Promise.resolve({ data: candidates(args.p_cutoff, args.p_limit), error: null });
  },
  from(table) {
    const q = { table, filters: [], op: 'select' };
    const b = {
      select() { return b; },
      eq(k, v) { q.filters.push(['eq', k, v]); return b; },
      in(k, v) {
        q.filters.push(['in', k, v]);
        if (q.op === 'delete') {
          assert.equal(table, 'web_crawler_jobs');
          calls.deleted.push(...v);
          state.jobs = state.jobs.filter((j) => !v.includes(j.id));
          return Promise.resolve({ error: null });
        }
        return b;
      },
      delete() { q.op = 'delete'; return b; },
      then(res, rej) {
        try {
          assert.equal(table, 'profiles', '재확인 외의 직접 표 조회 없음');
          const ids = q.filters.find((f) => f[0] === 'in')[2];
          if (state.checkError) return Promise.resolve({ data: null, error: { message: 'boom' } }).then(res, rej);
          const data = state.checkData ? state.checkData(ids) : state.profiles.filter((p) => ids.includes(p.id)).map((p) => ({ id: p.id, retention_exempt: p.retention_exempt }));
          return Promise.resolve({ data, error: null }).then(res, rej);
        } catch (e) { return Promise.reject(e).then(res, rej); }
      },
    };
    return b;
  },
  storage: { from: () => ({ remove: async (paths) => { calls.removed.push(...paths); return { data: paths.map((p) => ({ name: p })), error: null }; } }) },
};

const js = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, esModuleInterop: true } }).outputText;
const mod = { exports: {} };
new Function('module', 'exports', 'require', js)(mod, mod.exports, (name) => {
  if (name === 'next/server') return { NextResponse };
  if (name === '@/lib/supabase/admin') return { createAdminClient: () => admin };
  return require(name);
});
const { GET } = mod.exports;

process.env.CRON_SECRET = 'test-secret';
const realNow = Date.now;
async function run({ auth = 'Bearer test-secret' } = {}) {
  calls = { removed: [], deleted: [], rpc: [] };
  Date.now = () => NOW;
  try {
    return await GET({ headers: { get: (k) => (k.toLowerCase() === 'authorization' ? auth : null) } });
  } catch (e) {
    return { status: 'threw', body: String(e && e.message) };
  } finally {
    Date.now = realNow;
  }
}
const job = (id, user_id, created_at) => ({ id, user_id, created_at });
const pad = (n) => String(n).padStart(4, '0');

test('보관 예외 회원의 30일 지난 작업은 기록·파일 모두 지우지 않고, 일반 회원 것만 지운다', async () => {
  state = {
    profiles: [{ id: 'admin', retention_exempt: true }, { id: 'tester', retention_exempt: true }, { id: 'member', retention_exempt: false }],
    jobs: [job('a1', 'admin', OLD), job('t1', 'tester', OLD), job('m1', 'member', OLD), job('m2', 'member', NEW)],
  };
  const res = await run();
  assert.equal(res.status, 200);
  assert.deepEqual(calls.deleted, ['m1']);
  assert.deepEqual(calls.removed, ['member/m1.xlsx']);
  assert.equal(res.body.deletedJobs, 1);
  assert.equal(calls.rpc[0][0], 'web_crawler_purge_candidates');
  assert.equal(calls.rpc[0][1].p_limit, 500);
});

test('일반 회원만 있으면 기존 30일 동작 그대로 — 지난 것만 지우고 최근 것은 남김', async () => {
  state = {
    profiles: [{ id: 'u1', retention_exempt: false }, { id: 'u2', retention_exempt: false }],
    jobs: [job('x1', 'u1', OLD), job('x2', 'u2', OLD), job('x3', 'u1', NEW)],
  };
  const res = await run();
  assert.equal(res.status, 200);
  assert.deepEqual(calls.deleted.sort(), ['x1', 'x2']);
  assert.deepEqual(calls.removed.sort(), ['u1/x1.xlsx', 'u2/x2.xlsx']);
  assert.equal(res.body.deletedFiles, 2);
});

test('밀림 해소: 보호 작업(예외·프로필 없음) 3,000개가 앞에 있어도 일반 작업이 여러 회차에 모두 정리된다', async () => {
  const jobs = [];
  for (let i = 0; i < 1500; i++) jobs.push(job('a' + pad(i), 'ghost', OLD)); // 프로필 없음
  for (let i = 0; i < 1500; i++) jobs.push(job('b' + pad(i), 'admin', OLD)); // 예외
  for (let i = 0; i < 700; i++) jobs.push(job('c' + pad(i), 'member', OLD));
  state = { profiles: [{ id: 'admin', retention_exempt: true }, { id: 'member', retention_exempt: false }], jobs };
  assert.equal((await run()).body.deletedJobs, 500);
  assert.equal((await run()).body.deletedJobs, 200);
  assert.equal((await run()).body.deletedJobs, 0);
  assert.equal(state.jobs.length, 3000, '보호 작업은 그대로');
  assert.ok(state.jobs.every((j) => j.user_id !== 'member'));
});

test('정리 후보 함수 오류(마이그레이션 미적용 포함)면 삭제 0', async () => {
  state = { rpcError: true, profiles: [{ id: 'member', retention_exempt: false }], jobs: [job('m1', 'member', OLD)] };
  const res = await run();
  assert.equal(res.status, 500);
  assert.deepEqual(calls.deleted, []);
  assert.deepEqual(calls.removed, []);
});

test('후보 응답이 배열이 아니면 빈 결과로 보지 않고 실패 — 삭제 0', async () => {
  for (const rpcData of [null, {}, 'x', 1]) {
    state = { rpcData, profiles: [{ id: 'member', retention_exempt: false }], jobs: [job('m1', 'member', OLD)] };
    const res = await run();
    assert.equal(res.status, 500, String(rpcData));
    assert.deepEqual(calls.deleted, []);
    assert.deepEqual(calls.removed, []);
  }
});

test('후보 중 하나라도 모양이 이상하면(id·user_id 없음·문자열 아님·빈 값) 전체 삭제 0', async () => {
  const good = { id: 'm1', user_id: 'member' };
  for (const bad of [null, {}, { id: 'm2' }, { id: 1, user_id: 'member' }, { id: 'm2', user_id: '' }, { id: '', user_id: 'member' }]) {
    state = { rpcData: [good, bad], profiles: [{ id: 'member', retention_exempt: false }], jobs: [job('m1', 'member', OLD), job('m2', 'member', OLD)] };
    const res = await run();
    assert.equal(res.status, 500, JSON.stringify(bad));
    assert.deepEqual(calls.deleted, []);
    assert.deepEqual(calls.removed, []);
  }
});

test('후보가 요청한 수(500)보다 많이 오면 삭제 0', async () => {
  const rpcData = [];
  for (let i = 0; i < 501; i++) rpcData.push({ id: 'm' + pad(i), user_id: 'member' });
  state = { rpcData, profiles: [{ id: 'member', retention_exempt: false }], jobs: [] };
  const res = await run();
  assert.equal(res.status, 500);
  assert.deepEqual(calls.deleted, []);
});

test('재확인 조회가 실패하면 삭제 0', async () => {
  state = { checkError: true, profiles: [{ id: 'member', retention_exempt: false }], jobs: [job('m1', 'member', OLD)] };
  const res = await run();
  assert.equal(res.status, 500);
  assert.deepEqual(calls.deleted, []);
  assert.deepEqual(calls.removed, []);
});

test('재확인에서 예외로 바뀌었거나 판정값이 없는 회원의 후보는 보호, 확인된 회원만 지움', async () => {
  state = {
    rpcData: [{ id: 'k1', user_id: 'ok' }, { id: 'f1', user_id: 'flipped' }, { id: 'g1', user_id: 'gone' }, { id: 's1', user_id: 'strange' }],
    profiles: [],
    jobs: [job('k1', 'ok', OLD), job('f1', 'flipped', OLD), job('g1', 'gone', OLD), job('s1', 'strange', OLD)],
    checkData: () => [{ id: 'ok', retention_exempt: false }, { id: 'flipped', retention_exempt: true }, { id: 'strange', retention_exempt: 'false' }],
  };
  const res = await run();
  assert.equal(res.status, 200);
  assert.deepEqual(calls.deleted, ['k1']);
  assert.deepEqual(calls.removed, ['ok/k1.xlsx']);
  assert.equal(res.body.protectedJobs, 3);
});

test('기존 동작 보존: 인증 실패 401·지울 것 없으면 0', async () => {
  state = { profiles: [{ id: 'member', retention_exempt: false }], jobs: [job('m1', 'member', OLD)] };
  assert.equal((await run({ auth: 'Bearer wrong' })).status, 401);
  assert.deepEqual(calls.deleted, []);
  assert.deepEqual(calls.rpc, []);
  state = { profiles: [{ id: 'member', retention_exempt: false }], jobs: [job('n1', 'member', NEW)] };
  const empty = await run();
  assert.equal(empty.status, 200);
  assert.equal(empty.body.deletedJobs, 0);
});

test('마이그레이션: 일반 회원 join·cutoff·id 순·limit 상한, 읽기 전용, 실행 권한은 service_role만', () => {
  const sql = fs.readFileSync(path.join(ROOT, MIGRATION), 'utf8');
  assert.match(sql, /create or replace function public\.web_crawler_purge_candidates\(p_cutoff timestamptz, p_limit integer\)/);
  assert.match(sql, /join public\.profiles p on p\.id = j\.user_id/);
  assert.match(sql, /where p\.retention_exempt = false/);
  assert.match(sql, /and j\.created_at < p_cutoff/);
  assert.match(sql, /order by j\.id/);
  assert.match(sql, /limit least\(greatest\(coalesce\(p_limit, 0\), 1\), 1000\)/);
  assert.match(sql, /security definer\s+set search_path = public/);
  assert.match(sql, /revoke all on function public\.web_crawler_purge_candidates\(timestamptz, integer\) from public, anon, authenticated/);
  assert.match(sql, /grant execute on function public\.web_crawler_purge_candidates\(timestamptz, integer\) to service_role/);
  const body = sql.replace(/--.*$/gm, '');
  assert.doesNotMatch(body, /\b(delete|update|insert|drop|truncate)\b/i, '함수는 읽기만');
});
