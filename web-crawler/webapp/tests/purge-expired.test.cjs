// 2026-11-20 30일 정리 보관 예외 보호(Master msg_b48a5bbf1695) — 실제 purge-expired/route.ts를 변환해 실행하고
// supabase(profiles·web_crawler_jobs·Storage)와 next/server만 가짜로 바꾼다. 네트워크·DB·파일 삭제 0.
// 이전 판 비교: node tests/purge-expired.test.cjs <커밋>  (node --test는 인자를 넘기지 않음)
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const ts = require('typescript');

const ROOT = path.join(__dirname, '..');
const REL = 'src/app/api/cron/purge-expired/route.ts';
const source = process.argv[2]
  ? require('node:child_process').execFileSync('git', ['show', `${process.argv[2]}:web-crawler/webapp/${REL}`], { encoding: 'utf8' })
  : fs.readFileSync(path.join(ROOT, REL), 'utf8');
const DAY = 86400000;
const NOW = Date.parse('2026-11-20T00:00:00Z');
const OLD = new Date(NOW - 40 * DAY).toISOString();
const NEW = new Date(NOW - 5 * DAY).toISOString();

const NextResponse = { json: (body, init = {}) => ({ body, status: init.status ?? 200 }) };
let state, calls;

function resolveSelect(q) {
  if (q.table === 'profiles') {
    const eq = q.filters.find((f) => f[0] === 'eq');
    const inn = q.filters.find((f) => f[0] === 'in');
    if (eq && eq[1] === 'retention_exempt') {
      if (state.exemptError) return { data: null, error: { message: 'boom' } };
      if (state.exemptData !== undefined) return { data: state.exemptData, error: null };
      return { data: state.profiles.filter((p) => p.retention_exempt === true).map((p) => ({ id: p.id })), error: null };
    }
    if (inn && inn[1] === 'id') {
      if (state.checkError) return { data: null, error: { message: 'boom' } };
      if (state.checkData) return { data: state.checkData(inn[2]), error: null };
      return { data: state.profiles.filter((p) => inn[2].includes(p.id)).map((p) => ({ id: p.id, retention_exempt: p.retention_exempt })), error: null };
    }
    throw new Error('예상하지 못한 profiles 조회');
  }
  if (q.table === 'web_crawler_jobs') {
    if (state.jobsError) return { data: null, error: { message: 'jobs boom' } };
    let rows = state.jobs.slice();
    for (const f of q.filters) {
      if (f[0] === 'lt') rows = rows.filter((r) => r[f[1]] < f[2]);
      if (f[0] === 'not' && f[2] === 'in') {
        const ids = f[3].replace(/^\(|\)$/g, '').split(',');
        rows = rows.filter((r) => !ids.includes(r[f[1]]));
      }
    }
    if (q.limit) rows = rows.slice(0, q.limit);
    return { data: rows.map((r) => ({ id: r.id, user_id: r.user_id })), error: null };
  }
  throw new Error('예상하지 못한 표 ' + q.table);
}

const admin = {
  from(table) {
    const q = { table, filters: [], op: 'select' };
    calls.queries.push(q);
    const b = {
      select() { return b; },
      eq(k, v) { q.filters.push(['eq', k, v]); return b; },
      lt(k, v) { q.filters.push(['lt', k, v]); return b; },
      not(k, op, v) { q.filters.push(['not', k, op, v]); return b; },
      in(k, v) {
        q.filters.push(['in', k, v]);
        if (q.op === 'delete') { calls.deleted.push(...v); return Promise.resolve({ error: null }); }
        return b;
      },
      delete() { q.op = 'delete'; return b; },
      limit(n) { q.limit = n; return Promise.resolve(resolveSelect(q)); },
      then(res, rej) { return Promise.resolve(resolveSelect(q)).then(res, rej); },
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
  calls = { removed: [], deleted: [], queries: [] };
  Date.now = () => NOW;
  try {
    return await GET({ headers: { get: (k) => (k.toLowerCase() === 'authorization' ? auth : null) } });
  } finally {
    Date.now = realNow;
  }
}
const job = (id, user_id, created_at) => ({ id, user_id, created_at });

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
  assert.equal(res.body.deletedJobs, 2);
  assert.equal(res.body.deletedFiles, 2);
});

test('예외 회원 목록 조회가 실패하면 아무것도 지우지 않는다', async () => {
  state = { exemptError: true, profiles: [{ id: 'member', retention_exempt: false }], jobs: [job('m1', 'member', OLD)] };
  const res = await run();
  assert.equal(res.status, 500);
  assert.deepEqual(calls.deleted, []);
  assert.deepEqual(calls.removed, []);
});

test('예외 회원 목록 모양이 이상하면(배열 아님·id 없음) 아무것도 지우지 않는다', async () => {
  for (const exemptData of [null, {}, [{ id: null }], [{ nope: 1 }], [{ id: '' }]]) {
    state = { exemptData, profiles: [{ id: 'member', retention_exempt: false }], jobs: [job('m1', 'member', OLD)] };
    const res = await run();
    assert.equal(res.status, 500, JSON.stringify(exemptData));
    assert.deepEqual(calls.deleted, []);
    assert.deepEqual(calls.removed, []);
  }
});

test('후보 회원 재확인 조회가 실패하면 아무것도 지우지 않는다', async () => {
  state = { checkError: true, profiles: [{ id: 'member', retention_exempt: false }], jobs: [job('m1', 'member', OLD)] };
  const res = await run();
  assert.equal(res.status, 500);
  assert.deepEqual(calls.deleted, []);
  assert.deepEqual(calls.removed, []);
});

test('재확인에서 판정값이 없거나 boolean이 아닌 회원은 보호(지우지 않음), 확인된 회원만 지움', async () => {
  state = {
    profiles: [{ id: 'ok', retention_exempt: false }],
    jobs: [job('k1', 'ok', OLD), job('g1', 'ghost', OLD), job('s1', 'strange', OLD)],
    checkData: () => [{ id: 'ok', retention_exempt: false }, { id: 'strange', retention_exempt: 'false' }],
  };
  const res = await run();
  assert.equal(res.status, 200);
  assert.deepEqual(calls.deleted, ['k1']);
  assert.deepEqual(calls.removed, ['ok/k1.xlsx']);
  assert.equal(res.body.protectedJobs, 2);
});

test('예외 회원의 오래된 작업이 500개를 넘어도 일반 회원 정리가 막히지 않는다', async () => {
  const jobs = [];
  for (let i = 0; i < 600; i++) jobs.push(job('e' + i, 'admin', OLD));
  jobs.push(job('m1', 'member', OLD));
  state = { profiles: [{ id: 'admin', retention_exempt: true }, { id: 'member', retention_exempt: false }], jobs };
  const res = await run();
  assert.equal(res.status, 200);
  assert.deepEqual(calls.deleted, ['m1']);
  assert.deepEqual(calls.removed, ['member/m1.xlsx']);
});

test('기존 동작 보존: 인증 실패 401·작업 조회 오류 500·지울 것 없으면 0', async () => {
  state = { profiles: [], jobs: [job('m1', 'member', OLD)] };
  assert.equal((await run({ auth: 'Bearer wrong' })).status, 401);
  assert.deepEqual(calls.deleted, []);
  state = { jobsError: true, profiles: [], jobs: [] };
  assert.equal((await run()).status, 500);
  assert.deepEqual(calls.deleted, []);
  state = { profiles: [], jobs: [job('n1', 'member', NEW)] };
  const empty = await run();
  assert.equal(empty.status, 200);
  assert.equal(empty.body.deletedJobs, 0);
});
