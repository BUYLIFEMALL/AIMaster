// 2026-11-25 (CC-BLOG-01, EXT-DEVICE-STATUS 1안 · Master msg_3b58d9fe0c78 → 보완 msg_d454f6704d03): 설정 화면 「연결된 확장」 목록.
// 기존 nba_extension_tokens 데이터만 쓴다 — 본인(서버 로그인 user_id)의 연결 완료 행(pair_code null)만,
// 저장된 기기 이름·연결 번호·토큰은 응답에 넣지 않고 「연결 1, 2…」 일반 이름과 마지막 확인만 보낸다.
// 마지막 확인은 첫 연결·확장 알람이 남긴 시각이라 「지금 켜져 있음」이라고 말하지 않는다(최근 확인/오래 전/기록 없음).
// 보완: created_at은 연결 번호 발급 시각이라 「연결한 날」로 쓰지 않는다. 마지막 확인 최신순(기록 없음 뒤)·최대 20개·넘치면 알림.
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

test('response rows carry only label, lastSeenAt, minutesAgo, state — no token, pairing code, stored name or issue time', () => {
  const r = list([{ id: 'x', user_id: 'u1', token: 'secret-token', pair_code: null, pair_code_expires_at: ago(HOUR), device_name: '홍길동의 사무실 PC', created_at: ago(2 * HOUR), last_ping_at: ago(MIN) }], NOW).devices;
  assert.equal(r.length, 1);
  assert.deepEqual(Object.keys(r[0]).sort(), ['label', 'lastSeenAt', 'minutesAgo', 'state']);
  const text = JSON.stringify(r);
  for (const leak of ['secret-token', '홍길동', 'u1', '"x"', ago(2 * HOUR)]) assert.ok(!text.includes(leak), leak);
  const words = fs.readFileSync(viewPath, 'utf8');
  assert.ok(!/연결한 날|connectedAt|created_at/.test(words), 'issue time must not be shown as the connection date');
});

test('newest last check first, never-checked after, generic numbers in that order', () => {
  const r = list([
    { device_name: 'Chrome', last_ping_at: null },
    { device_name: 'Chrome Browser', last_ping_at: ago(3 * HOUR) },
    { device_name: '<script>', last_ping_at: ago(10 * MIN) },
    { device_name: 'Chrome', last_ping_at: 'not-a-date' },
  ], NOW).devices;
  assert.deepEqual(r.map((d) => [d.label, d.minutesAgo, d.state]), [['연결 1', 10, 'recent'], ['연결 2', 180, 'recent'], ['연결 3', null, 'none'], ['연결 4', null, 'none']]);
});

test('ties keep the incoming (database) order', () => {
  const t = ago(5 * MIN);
  const r = list([{ last_ping_at: t, created_at: 'a' }, { last_ping_at: t, created_at: 'b' }, { last_ping_at: null }, { last_ping_at: null }], NOW).devices;
  assert.deepEqual(r.map((d) => d.label), ['연결 1', '연결 2', '연결 3', '연결 4']);
});

test('a fresh last check is only "recent", and a future time never becomes "just now"', () => {
  const one = (ping) => list([{ last_ping_at: ping }], NOW).devices[0];
  assert.deepEqual([one(ago(30 * 1000)).state, one(ago(30 * 1000)).minutesAgo], ['recent', 0]);
  assert.equal(one(ago(23 * HOUR)).state, 'recent');
  assert.equal(one(ago(25 * HOUR)).state, 'old');
  assert.equal(one(null).state, 'none');
  const future = one(new Date(NOW + 5 * MIN).toISOString());
  assert.equal(future.state, 'recent');
  assert.equal(future.minutesAgo, null);
  const words = fs.readFileSync(libPath, 'utf8') + fs.readFileSync(viewPath, 'utf8');
  assert.ok(!/지금 켜져|현재 접속|접속 중|온라인/.test(words));
  assert.ok(!/Date\.now\(\)/.test(fs.readFileSync(viewPath, 'utf8')), 'the screen uses server minutes, not the browser clock');
});

test('broken input and unpaired or non-object rows are dropped safely', () => {
  assert.deepEqual(list(null, NOW), { devices: [], more: false });
  assert.deepEqual(list({ rows: [] }, NOW), { devices: [], more: false });
  const r = list([null, 'x', 7, [], { pair_code: 'ABCD1234', last_ping_at: ago(MIN) }, { last_ping_at: ago(MIN) }], NOW).devices;
  assert.equal(r.length, 1);
  assert.equal(r[0].label, '연결 1');
});

test('at most 20 shown, and more=true when the 21st row exists', () => {
  const rows = Array.from({ length: 21 }, (_, i) => ({ last_ping_at: ago((i + 1) * MIN) }));
  const r = list(rows, NOW);
  assert.equal(r.devices.length, 20);
  assert.equal(r.more, true);
  assert.equal(list(rows.slice(0, 20), NOW).more, false);
  assert.equal(mod.exports.MAX_DEVICES, 20);
  const view = fs.readFileSync(viewPath, 'utf8');
  assert.match(view, /최대 \{MAX_DEVICES\}개까지 보여/); // 범위를 화면에 항상 밝힘
  assert.match(view, /data\?\.more &&/); // 넘칠 때 알림
});

// 가짜 DB: 실제 조건(user_id·pair_code null)과 order·limit을 PostgREST처럼 적용한다
function fakeAdmin(rows, opts = {}) {
  const calls = { table: null, select: null, eq: [], is: [], order: [], limit: null };
  const cmp = (a, b) => {
    for (const [col, o] of calls.order) {
      const x = a[col], y = b[col];
      if (x == null || y == null) {
        if (x == null && y == null) continue;
        const nullsFirst = o.nullsFirst ?? !o.ascending;
        return (x == null ? -1 : 1) * (nullsFirst ? 1 : -1);
      }
      if (x === y) continue;
      return (x < y ? -1 : 1) * (o.ascending ? 1 : -1);
    }
    return 0;
  };
  const q = {
    select(cols) { calls.select = cols; return q; },
    eq(col, val) { calls.eq.push([col, val]); return q; },
    is(col, val) { calls.is.push([col, val]); return q; },
    order(col, o) { calls.order.push([col, o]); return q; },
    limit(n) {
      calls.limit = n;
      if (opts.error) return Promise.resolve({ data: null, error: { message: 'db down' } });
      let out = rows;
      for (const [c, v] of calls.eq) out = out.filter((r) => r[c] === v);
      for (const [c, v] of calls.is) out = out.filter((r) => (v === null ? r[c] == null : r[c] === v));
      out = [...out].sort(cmp).slice(0, n);
      const cols = calls.select.split(',').map((s) => s.trim());
      return Promise.resolve({ data: out.map((r) => Object.fromEntries(cols.map((c) => [c, r[c]]))), error: null });
    },
  };
  return { calls, admin: { from(t) { calls.table = t; return q; } } };
}

test('loads only the signed-in member completed rows and never selects secrets', async () => {
  const rows = [
    { id: 'a', user_id: 'me', token: 't1', pair_code: null, device_name: 'Chrome', created_at: ago(5 * HOUR), last_ping_at: ago(MIN) },
    { id: 'b', user_id: 'me', token: 't2', pair_code: 'PEND0001', device_name: 'Chrome Browser', created_at: ago(MIN), last_ping_at: null },
    { id: 'c', user_id: 'other', token: 't3', pair_code: null, device_name: 'Chrome', created_at: ago(HOUR), last_ping_at: ago(MIN) },
    { id: 'd', user_id: 'me', token: 't4', pair_code: null, device_name: 'Chrome', created_at: ago(40 * HOUR), last_ping_at: null },
  ];
  const { admin, calls } = fakeAdmin(rows);
  const r = plain(await mod.exports.loadExtensionDevices(admin, 'me', NOW));
  assert.equal(calls.table, 'nba_extension_tokens');
  assert.deepEqual(calls.eq, [['user_id', 'me']]);
  assert.deepEqual(calls.is, [['pair_code', null]]);
  assert.ok(!/token|pair_code|device_name|user_id|created_at|\*/.test(calls.select), calls.select);
  assert.equal(r.ok, true);
  assert.deepEqual(r.devices.map((d) => [d.label, d.state]), [['연결 1', 'recent'], ['연결 2', 'none']]);
  assert.equal(r.more, false);
  assert.ok(!JSON.stringify(r).includes('t1') && !JSON.stringify(r).includes('PEND'));
});

test('regression: 20 old rows plus one recent connection — the recent one is shown first', async () => {
  const old = Array.from({ length: 20 }, (_, i) => ({ id: `o${String(i).padStart(2, '0')}`, user_id: 'me', pair_code: null, created_at: ago((100 + i) * HOUR), last_ping_at: ago((60 + i) * HOUR) }));
  const recent = { id: 'zz', user_id: 'me', pair_code: null, created_at: ago(2 * MIN), last_ping_at: ago(MIN) };
  const { admin, calls } = fakeAdmin([...old, recent]);
  const r = plain(await mod.exports.loadExtensionDevices(admin, 'me', NOW));
  assert.equal(calls.order[0][0], 'last_ping_at');
  assert.equal(calls.order[0][1].ascending, false);
  assert.equal(calls.order[0][1].nullsFirst, false);
  assert.ok(calls.order.length >= 2, 'a tie-break order is set');
  assert.equal(calls.limit, 21);
  assert.equal(r.devices.length, 20);
  assert.equal(r.more, true);
  assert.deepEqual([r.devices[0].label, r.devices[0].minutesAgo, r.devices[0].state], ['연결 1', 1, 'recent']);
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
  assert.match(route, /more: result\.more/);
  assert.ok(!/searchParams|req\.json|request\.json|userId=/.test(route), 'user id must come from the session only');
});
