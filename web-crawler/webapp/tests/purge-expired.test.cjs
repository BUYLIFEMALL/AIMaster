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
          if (state.afterCheck) state.afterCheck(); // 재확인 응답 직후(삭제 전)에 일어나는 변경 재현용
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
// 이름 → 결정적 UUID(ASCII 바이트 16진을 32자리로 오른쪽 0 채움 — 같은 길이 이름끼리 순서 보존)
const U = (name) => { const h = Buffer.from(name, "ascii").toString("hex").padEnd(32, "0").slice(0, 32); return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`; };
const P = (user, id) => `${U(user)}/${U(id)}.xlsx`;
const job = (id, user_id, created_at) => ({ id: U(id), user_id: U(user_id), created_at });
const prof = (id, retention_exempt) => ({ id: U(id), retention_exempt });
const pad = (n) => String(n).padStart(4, '0');

test('보관 예외 회원의 30일 지난 작업은 기록·파일 모두 지우지 않고, 일반 회원 것만 지운다', async () => {
  state = {
    profiles: [prof('admin', true), prof('tester', true), prof('member', false)],
    jobs: [job('a1', 'admin', OLD), job('t1', 'tester', OLD), job('m1', 'member', OLD), job('m2', 'member', NEW)],
  };
  const res = await run();
  assert.equal(res.status, 200);
  assert.deepEqual(calls.deleted, [U('m1')]);
  assert.deepEqual(calls.removed, [P('member', 'm1')]);
  assert.equal(res.body.deletedJobs, 1);
  assert.equal(calls.rpc[0][0], 'web_crawler_purge_candidates');
  assert.equal(calls.rpc[0][1].p_limit, 500);
});

test('일반 회원만 있으면 기존 30일 동작 그대로 — 지난 것만 지우고 최근 것은 남김', async () => {
  state = {
    profiles: [prof('u1', false), prof('u2', false)],
    jobs: [job('x1', 'u1', OLD), job('x2', 'u2', OLD), job('x3', 'u1', NEW)],
  };
  const res = await run();
  assert.equal(res.status, 200);
  assert.deepEqual(calls.deleted.sort(), [U('x1'), U('x2')].sort());
  assert.deepEqual(calls.removed.sort(), [P('u1', 'x1'), P('u2', 'x2')].sort());
  assert.equal(res.body.deletedFiles, 2);
});

test('밀림 해소: 보호 작업(예외·프로필 없음) 3,000개가 앞에 있어도 일반 작업이 여러 회차에 모두 정리된다', async () => {
  const jobs = [];
  for (let i = 0; i < 1500; i++) jobs.push(job('a' + pad(i), 'ghost', OLD)); // 프로필 없음
  for (let i = 0; i < 1500; i++) jobs.push(job('b' + pad(i), 'admin', OLD)); // 예외
  for (let i = 0; i < 700; i++) jobs.push(job('c' + pad(i), 'member', OLD));
  state = { profiles: [prof('admin', true), prof('member', false)], jobs };
  assert.equal((await run()).body.deletedJobs, 500);
  assert.equal((await run()).body.deletedJobs, 200);
  assert.equal((await run()).body.deletedJobs, 0);
  assert.equal(state.jobs.length, 3000, '보호 작업은 그대로');
  assert.ok(state.jobs.every((j) => j.user_id !== U('member')));
});

test('정리 후보 함수 오류(마이그레이션 미적용 포함)면 삭제 0', async () => {
  state = { rpcError: true, profiles: [prof('member', false)], jobs: [job('m1', 'member', OLD)] };
  const res = await run();
  assert.equal(res.status, 500);
  assert.deepEqual(calls.deleted, []);
  assert.deepEqual(calls.removed, []);
});

test('후보 응답이 배열이 아니면 빈 결과로 보지 않고 실패 — 삭제 0', async () => {
  for (const rpcData of [null, {}, 'x', 1]) {
    state = { rpcData, profiles: [prof('member', false)], jobs: [job('m1', 'member', OLD)] };
    const res = await run();
    assert.equal(res.status, 500, String(rpcData));
    assert.deepEqual(calls.deleted, []);
    assert.deepEqual(calls.removed, []);
  }
});

test('후보 중 하나라도 모양이 이상하면(id·user_id 없음·문자열 아님·빈 값) 전체 삭제 0', async () => {
  const good = { id: U('m1'), user_id: U('member') };
  for (const bad of [null, {}, { id: U('m2') }, { id: 1, user_id: U('member') }, { id: U('m2'), user_id: '' }, { id: '', user_id: U('member') }]) {
    state = { rpcData: [good, bad], profiles: [prof('member', false)], jobs: [job('m1', 'member', OLD), job('m2', 'member', OLD)] };
    const res = await run();
    assert.equal(res.status, 500, JSON.stringify(bad));
    assert.deepEqual(calls.deleted, []);
    assert.deepEqual(calls.removed, []);
  }
});

test('UUID 형식: 후보 id·user_id가 SQL 반환 형식(uuid)과 다르면 하나라도 있으면 파일·기록 삭제 0', async () => {
  const good = { id: U('m1'), user_id: U('member') };
  const notUuid = [
    { id: 'm2', user_id: U('member') }, // 이름 그대로
    { id: U('m2'), user_id: 'member' },
    { id: U('m2').replace(/-/g, ''), user_id: U('member') }, // 하이픈 없음
    { id: '{' + U('m2') + '}', user_id: U('member') }, // 중괄호
    { id: U('m2') + ' ', user_id: U('member') }, // 뒤 공백
    { id: '../' + U('m2'), user_id: U('member') }, // 경로 조작
    { id: U('m2'), user_id: U('member') + '/x' },
    { id: 'zzzzzzzz-zzzz-zzzz-zzzz-zzzzzzzzzzzz', user_id: U('member') }, // 16진 아님
  ];
  for (const bad of notUuid) {
    state = { rpcData: [good, bad], profiles: [prof('member', false)], jobs: [job('m1', 'member', OLD), job('m2', 'member', OLD)] };
    const res = await run();
    assert.equal(res.status, 500, JSON.stringify(bad));
    assert.deepEqual(calls.deleted, []);
    assert.deepEqual(calls.removed, []);
    assert.equal(state.jobs.length, 2);
  }
});

test('표준 출력 경계: 대문자·섞인 대소문자 UUID는 비표준 — 한 행이라도 있으면 파일·기록 삭제 0(잘못된 Storage 경로 접근 방지)', async () => {
  const good = { id: U('m1'), user_id: U('member') };
  const mixed = (u) => u.replace(/[a-f]/, (c) => c.toUpperCase());
  for (const bad of [
    { id: U('m2').toUpperCase(), user_id: U('member') },
    { id: U('m2'), user_id: U('member').toUpperCase() },
    { id: mixed(U('m2')), user_id: U('member') },
  ]) {
    state = { rpcData: [good, bad], profiles: [prof('member', false)], jobs: [job('m1', 'member', OLD), job('m2', 'member', OLD)] };
    const res = await run();
    assert.equal(res.status, 500, JSON.stringify(bad));
    assert.deepEqual(calls.deleted, []);
    assert.deepEqual(calls.removed, []);
    assert.equal(state.jobs.length, 2);
  }
  // 소문자 표준 UUID만 있으면 정상 처리
  state = { rpcData: [good], profiles: [prof('member', false)], jobs: [job('m1', 'member', OLD)] };
  const ok = await run();
  assert.equal(ok.status, 200);
  assert.deepEqual(calls.removed, [P('member', 'm1')]);
});

test('후보가 요청한 수(500)보다 많이 오면 삭제 0', async () => {
  const rpcData = [];
  for (let i = 0; i < 501; i++) rpcData.push({ id: U('m' + pad(i)), user_id: U('member') });
  state = { rpcData, profiles: [prof('member', false)], jobs: [] };
  const res = await run();
  assert.equal(res.status, 500);
  assert.deepEqual(calls.deleted, []);
});

test('재확인 조회가 실패하면 삭제 0', async () => {
  state = { checkError: true, profiles: [prof('member', false)], jobs: [job('m1', 'member', OLD)] };
  const res = await run();
  assert.equal(res.status, 500);
  assert.deepEqual(calls.deleted, []);
  assert.deepEqual(calls.removed, []);
});

test('재확인에서 예외로 바뀌었거나 판정값이 없는 회원의 후보는 보호, 확인된 회원만 지움', async () => {
  state = {
    rpcData: [{ id: U('k1'), user_id: U('ok') }, { id: U('f1'), user_id: U('flipped') }, { id: U('g1'), user_id: U('gone') }, { id: U('s1'), user_id: U('strange') }],
    profiles: [],
    jobs: [job('k1', 'ok', OLD), job('f1', 'flipped', OLD), job('g1', 'gone', OLD), job('s1', 'strange', OLD)],
    checkData: () => [{ id: U('ok'), retention_exempt: false }, { id: U('flipped'), retention_exempt: true }, { id: U('strange'), retention_exempt: 'false' }],
  };
  const res = await run();
  assert.equal(res.status, 200);
  assert.deepEqual(calls.deleted, [U('k1')]);
  assert.deepEqual(calls.removed, [P('ok', 'k1')]);
  assert.equal(res.body.protectedJobs, 3);
});

test('기존 동작 보존: 인증 실패 401·지울 것 없으면 0', async () => {
  state = { profiles: [prof('member', false)], jobs: [job('m1', 'member', OLD)] };
  assert.equal((await run({ auth: 'Bearer wrong' })).status, 401);
  assert.deepEqual(calls.deleted, []);
  assert.deepEqual(calls.rpc, []);
  state = { profiles: [prof('member', false)], jobs: [job('n1', 'member', NEW)] };
  const empty = await run();
  assert.equal(empty.status, 200);
  assert.equal(empty.body.deletedJobs, 0);
});

test('마이그레이션: 일반 회원 join·cutoff·id 순·limit 상한, 반환 형식 uuid, 읽기 전용, 실행 권한은 service_role만', () => {
  const sql = fs.readFileSync(path.join(ROOT, MIGRATION), 'utf8');
  assert.match(sql, /create or replace function public\.web_crawler_purge_candidates\(p_cutoff timestamptz, p_limit integer\)/);
  assert.match(sql, /returns table \(id uuid, user_id uuid\)/);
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

test('한계 고정(나안 전까지): 재확인 응답 직후·삭제 전에 회원이 예외로 바뀌면 이미 정해진 작업은 지워진다', async () => {
  // 실제 원인 후보: 저장 구독 결제 웹훅·관리자 요금제 변경이 member_storage_refresh_exempt로 retention_exempt를 바꾸는 순간이 03:17 크론과 겹칠 때.
  // 이 시험은 현재 동작(경쟁 창 안의 변경은 반영 못 함)을 문서화한다 — 해소는 DB 한 문장 안에서 판정·삭제하는 나안.
  state = {
    profiles: [prof('member', false)],
    jobs: [job('m1', 'member', OLD)],
    afterCheck: () => { state.profiles[0].retention_exempt = true; },
  };
  const res = await run();
  assert.equal(res.status, 200);
  assert.deepEqual(calls.deleted, [U('m1')], '경쟁 창 안의 예외 전환은 반영되지 않음(알려진 한계)');
  assert.deepEqual(calls.removed, [P('member', 'm1')]);
  assert.equal(state.profiles[0].retention_exempt, true);
});
