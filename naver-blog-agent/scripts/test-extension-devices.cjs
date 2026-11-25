// 2026-11-25 (CC-BLOG-01, EXT-DEVICE-STATUS 1안 · Master msg_3b58d9fe0c78): 설정 화면 「연결된 확장」 목록.
// 기존 nba_extension_tokens 데이터만 쓴다 — 본인(서버 로그인 user_id)의 연결 완료 행(pair_code null)만,
// 저장된 기기 이름·연결 번호·토큰은 응답에 넣지 않고 「연결 1, 2…」 일반 이름과 마지막 확인 시각만 보낸다.
// 마지막 확인은 첫 연결·확장 알람이 남긴 시각이라 「지금 켜져 있음」이라고 말하지 않는다(최근 확인/오래 전/기록 없음).
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const ts = require('typescript');
const test = require('node:test');

const root = path.join(__dirname, '..');
const libPath = path.join(root, 'src/lib/extensionDevices.ts');
const routePath = path.join(root, 'src/app/api/extension/devices/route.ts');
const viewPath = path.join(root, 'src/components/settings/ExtensionDevices.tsx');

const src = fs.readFileSync(libPath, 'utf8');
const js = ts.transpileModule(src, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText;
const mod = { exports: {} };
vm.runInNewContext(js, { module: mod, exports: mod.exports, Array, Date, Number, String, Object, Math });
const plain = (v) => JSON.parse(JSON.stringify(v));
const list = (rows, now) => plain(mod.exports.toPublicDevices(rows, now));

const NOW = Date.parse('2026-11-25T12:00:00Z');
const ago = (ms) => new Date(NOW - ms).toISOString();
const MIN = 60 * 1000, HOUR = 60 * MIN;

test('response rows carry only label, connectedAt, lastSeenAt, state — no token, pairing code or stored name', () => {
  const r = list([{ id: 'x', user_id: 'u1', token: 'secret-token', pair_code: null, pair_code_expires_at: ago(HOUR), device_name: '홍길동의 사무실 PC', created_at: ago(2 * HOUR), last_ping_at: ago(MIN) }], NOW);
  assert.equal(r.length, 1);
  assert.deepEqual(Object.keys(r[0]).sort(), ['connectedAt', 'label', 'lastSeenAt', 'state']);
  const text = JSON.stringify(r);
  for (const leak of ['secret-token', '홍길동', 'u1', '"x"']) assert.ok(!text.includes(leak), leak);
});

test('names are generic connection numbers in connection order, whatever was stored', () => {
  const r = list([
    { device_name: 'Chrome', created_at: ago(1 * HOUR), last_ping_at: null },
    { device_name: 'Chrome Browser', created_at: ago(3 * HOUR), last_ping_at: null },
    { device_name: '<script>', created_at: ago(2 * HOUR), last_ping_at: null },
  ], NOW);
  assert.deepEqual(r.map((d) => [d.label, d.connectedAt]), [['연결 1', ago(3 * HOUR)], ['연결 2', ago(2 * HOUR)], ['연결 3', ago(1 * HOUR)]]);
});

test('a fresh last check is only "recent" — never "connected now"', () => {
  const at = (ms) => list([{ created_at: ago(30 * HOUR), last_ping_at: ms === null ? null : ago(ms) }], NOW)[0].state;
  assert.equal(at(30 * 1000), 'recent');
  assert.equal(at(23 * HOUR), 'recent');
  assert.equal(at(25 * HOUR), 'old');
  assert.equal(at(null), 'none');
  assert.equal(at(-5 * MIN), 'recent'); // 서버·DB 시계 오차로 미래 시각
  assert.equal(list([{ created_at: ago(HOUR), last_ping_at: 'not-a-date' }], NOW)[0].state, 'none');
  assert.equal(list([{ created_at: ago(HOUR), last_ping_at: 'not-a-date' }], NOW)[0].lastSeenAt, null);
  const words = fs.readFileSync(libPath, 'utf8') + fs.readFileSync(viewPath, 'utf8');
  assert.ok(!/지금 켜져|현재 접속|접속 중|온라인/.test(words));
});

test('broken input, unpaired and non-object rows are dropped safely', () => {
  assert.deepEqual(list(null, NOW), []);
  assert.deepEqual(list({ rows: [] }, NOW), []);
  const r = list([null, 'x', 7, [], { pair_code: 'ABCD1234', created_at: ago(HOUR) }, { created_at: ago(HOUR), last_ping_at: ago(MIN) }], NOW);
  assert.equal(r.length, 1);
  assert.equal(r[0].label, '연결 1');
  assert.equal(list([{ created_at: 'bad', last_ping_at: null }], NOW)[0].connectedAt, null);
});

// 가짜 DB: 실제 조건(user_id·pair_code null)을 적용해 다른 회원·미연결 행이 빠지는지 본다
function fakeAdmin(rows, opts = {}) {
  const calls = { table: null, select: null, eq: [], is: [], order: null, limit: null };
  const q = {
    select(cols) { calls.select = cols; return q; },
    eq(col, val) { calls.eq.push([col, val]); return q; },
    is(col, val) { calls.is.push([col, val]); return q; },
    order(col, o) { calls.order = [col, o && o.ascending]; return q; },
    limit(n) {
      calls.limit = n;
      if (opts.error) return Promise.resolve({ data: null, error: { message: 'db down' } });
      let out = rows;
      for (const [c, v] of calls.eq) out = out.filter((r) => r[c] === v);
      for (const [c, v] of calls.is) out = out.filter((r) => (v === null ? r[c] == null : r[c] === v));
      const cols = calls.select.split(',').map((s) => s.trim());
      return Promise.resolve({ data: out.map((r) => Object.fromEntries(cols.map((c) => [c, r[c]]))), error: null });
    },
  };
  return { calls, admin: { from(t) { calls.table = t; return q; } } };
}

test('loads only the signed-in member completed rows and never selects secrets', async () => {
  const rows = [
    { user_id: 'me', token: 't1', pair_code: null, device_name: 'Chrome', created_at: ago(5 * HOUR), last_ping_at: ago(MIN) },
    { user_id: 'me', token: 't2', pair_code: 'PEND0001', device_name: 'Chrome Browser', created_at: ago(MIN), last_ping_at: null },
    { user_id: 'other', token: 't3', pair_code: null, device_name: 'Chrome', created_at: ago(HOUR), last_ping_at: ago(MIN) },
    { user_id: 'me', token: 't4', pair_code: null, device_name: 'Chrome', created_at: ago(40 * HOUR), last_ping_at: null },
  ];
  const { admin, calls } = fakeAdmin(rows);
  const r = plain(await mod.exports.loadExtensionDevices(admin, 'me', NOW));
  assert.equal(calls.table, 'nba_extension_tokens');
  assert.deepEqual(calls.eq, [['user_id', 'me']]);
  assert.deepEqual(calls.is, [['pair_code', null]]);
  assert.ok(!/token|pair_code|device_name|user_id|\*/.test(calls.select), calls.select);
  assert.equal(r.ok, true);
  assert.deepEqual(r.devices.map((d) => [d.label, d.state]), [['연결 1', 'none'], ['연결 2', 'recent']]);
  assert.ok(!JSON.stringify(r).includes('t1') && !JSON.stringify(r).includes('PEND'));
});

test('a database error is reported as failure, not as an empty list', async () => {
  const { admin } = fakeAdmin([], { error: true });
  assert.deepEqual(plain(await mod.exports.loadExtensionDevices(admin, 'me', NOW)), { ok: false });
  assert.deepEqual(plain(await mod.exports.loadExtensionDevices(fakeAdmin([]).admin, '', NOW)), { ok: false });
});

test('route checks login + program access on the server and sends no-store', () => {
  const route = fs.readFileSync(routePath, 'utf8');
  assert.match(route, /checkProgramAccessApi\(\)/);
  assert.match(route, /loadExtensionDevices\(createAdminClient\(\), access\.userId/);
  assert.match(route, /export const dynamic = "force-dynamic"/);
  assert.match(route, /export const fetchCache = "force-no-store"/);
  assert.match(route, /no-store/);
  assert.ok(!/searchParams|req\.json|request\.json|userId=/.test(route), 'user id must come from the session only');
});
