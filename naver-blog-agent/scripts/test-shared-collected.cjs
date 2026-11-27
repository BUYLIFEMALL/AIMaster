// 2026-11-28 BLOG-AGENT-COLLECTOR-LOCAL: 블로그 공용 글감 보관함(blog_collected_materials) 읽기 연결.
// 확인: 본인·만료 우선, 자기 표 먼저, 공용은 읽기 전용(nba 수정 함수로 보내지 않음), 기존 수집 화면 목록은 자기 표만. 네트워크·AI·DB 없음.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const ts = require('typescript');
const { test } = require('node:test');

const SRC = path.join(__dirname, '../src');
const stubs = {};
const cache = {};
function load(file) {
  if (cache[file]) return cache[file].exports;
  const m = { exports: {} }; cache[file] = m;
  const out = ts.transpileModule(fs.readFileSync(file, 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 } }).outputText;
  const req = (spec) => {
    if (spec in stubs) return stubs[spec];
    if (spec === 'server-only') return {};
    let target = null;
    if (spec.startsWith('@/')) target = path.join(SRC, spec.slice(2));
    else if (spec.startsWith('.')) target = path.join(path.dirname(file), spec);
    if (target) { for (const ext of ['.ts', '.tsx', '/index.ts']) if (fs.existsSync(target + ext)) return load(target + ext); }
    return require(spec);
  };
  new Function('require', 'module', 'exports', out)(req, m, m.exports);
  return m.exports;
}

// 가짜 DB: 표별 행, 조회 기록, 표별 오류
function fakeAdmin({ nba = [], shared = [], exempt = false, fail = {} } = {}) {
  const calls = [];
  const rows = { nba_collected_materials: nba, blog_collected_materials: shared, profiles: [{ id: 'U', retention_exempt: exempt }, { id: 'X', retention_exempt: false }] };
  const admin = {
    calls,
    from(table) {
      const q = { table, filters: [], gt: null };
      calls.push(q);
      const run = () => {
        if (fail[table]) return { data: null, error: { message: 'down' } };
        let list = (rows[table] || []).filter(r => q.filters.every(([k, v]) => r[k] === v));
        if (q.gt) list = list.filter(r => r[q.gt[0]] > q.gt[1]);
        return { data: list, error: null };
      };
      const chain = {
        select() { return chain; },
        eq(k, v) { q.filters.push([k, v]); return chain; },
        gt(k, v) { q.gt = [k, v]; return chain; },
        order() { return chain; },
        limit(n) { const r = run(); return Promise.resolve(r.error ? r : { data: r.data.slice(0, n), error: null }); },
        maybeSingle() { const r = run(); return Promise.resolve(r.error ? r : { data: r.data[0] ?? null, error: null }); },
      };
      return chain;
    },
    rpcCalls: [],
    rpc(fn, args) { admin.rpcCalls.push({ fn, args }); return Promise.resolve({ error: null }); },
  };
  return admin;
}

const bundleMod = load(path.join(SRC, 'lib/sourceBundle.ts'));
const DAY = 86400000;
function row(id, owner, { slug, ageDays = 1, kind = 'http', text = '수집한 원문입니다. 충분히 깁니다.' } = {}) {
  const at = Date.now() - ageDays * DAY;
  const cand = { id, method: kind, source_input: 'https://news.example.com/a', title: `제목 ${id}`, content: '요약', category: '생활', keywords: [], status: 'ready', is_archived: false, source_text: text, source_urls: ['https://news.example.com/a'] };
  const source = bundleMod.sourceBundle(id, owner, cand, cand.source_urls, at);
  const r = { id, user_id: owner, created_at: source.collectedAt, expires_at: source.expiresAt, updated_at: new Date(at + 1000).toISOString(), candidate: { ...cand, source, created_at: source.collectedAt } };
  if (slug) r.source_slug = slug;
  return r;
}
const OWN = '11111111-1111-4111-8111-111111111111';
const SH = '22222222-2222-4222-8222-222222222222';
const SH_OTHER = '33333333-3333-4333-8333-333333333333';
const SH_OLD = '44444444-4444-4444-8444-444444444444';

const mats = load(path.join(SRC, 'lib/collectedMaterials.ts'));
const shared = load(path.join(SRC, 'lib/sharedCollectedMaterials.ts'));

test('loadCollected: own table first, shared table not queried when own row exists', async () => {
  const admin = fakeAdmin({ nba: [row(OWN, 'U')], shared: [row(OWN, 'U', { slug: 'wp-blogger-auto' })] });
  const r = await mats.loadCollected(admin, 'U', OWN);
  assert.equal(r.candidate.store, undefined);
  assert.equal(admin.calls.filter(c => c.table === 'blog_collected_materials').length, 0);
});

test('loadCollected: member own shared row (other blog program) loads read-only with source grounding', async () => {
  const admin = fakeAdmin({ shared: [row(SH, 'U', { slug: 'naver-blog-seo-studio', kind: 'news' })] });
  const r = await mats.loadCollected(admin, 'U', SH);
  assert.equal(r.candidate.store, 'shared'); assert.equal(r.candidate.source_slug, 'naver-blog-seo-studio');
  assert.equal(r.bundle.ownerId, 'U'); assert.match(r.material, /수집한 원문입니다/);
  const q = admin.calls.find(c => c.table === 'blog_collected_materials');
  assert.deepEqual(q.filters, [['id', SH], ['user_id', 'U']]);
});

test('loadCollected: another member shared row is refused like own table (410, same message)', async () => {
  const admin = fakeAdmin({ shared: [row(SH_OTHER, 'X', { slug: 'wp-blogger-auto' })] });
  await assert.rejects(mats.loadCollected(admin, 'U', SH_OTHER), e => e.status === 410 && /본인의 유효한 글감/.test(e.message));
});

test('loadCollected: expired shared row 410 (exempt member keeps the existing own-table rule)', async () => {
  const old = row(SH_OLD, 'U', { slug: 'blog-keyword', ageDays: 31 });
  await assert.rejects(mats.loadCollected(fakeAdmin({ shared: [old] }), 'U', SH_OLD), e => e.status === 410);
  await assert.rejects(mats.loadCollected(fakeAdmin({ shared: [old], exempt: true }), 'U', SH_OLD), e => e.status === 410);
});

test('loadCollected: shared table read failure is 503, bad id still 400 without any query', async () => {
  await assert.rejects(mats.loadCollected(fakeAdmin({ fail: { blog_collected_materials: true } }), 'U', SH), e => e.status === 503);
  const admin = fakeAdmin();
  await assert.rejects(mats.loadCollected(admin, 'U', 'not-a-uuid'), e => e.status === 400);
  assert.equal(admin.calls.length, 0);
});

test('validateSourcePost: new post with a shared source_id re-reads it on the server', async () => {
  const admin = fakeAdmin({ shared: [row(SH, 'U', { slug: 'wp-blogger-auto' })] });
  const b = await mats.validateSourcePost(admin, 'U', { source_id: SH }, null);
  assert.equal(b.id, SH);
  await assert.rejects(mats.validateSourcePost(fakeAdmin({ shared: [row(SH, 'X', { slug: 'wp-blogger-auto' })] }), 'U', { source_id: SH }, null), e => e.status === 410);
});

test('listSharedCollected: owner filter, expiry filter only for non-exempt, store marked', async () => {
  const a = fakeAdmin({ shared: [row(SH, 'U', { slug: 'wp-blogger-auto' }), row(SH_OTHER, 'X', { slug: 'wp-blogger-auto' })] });
  const list = await shared.listSharedCollected(a, 'U', false);
  assert.deepEqual(list.map(c => [c.id, c.store]), [[SH, 'shared']]);
  assert.ok(a.calls[0].gt); assert.deepEqual(a.calls[0].filters, [['user_id', 'U']]);
  const b = fakeAdmin({ shared: [row(SH_OLD, 'U', { slug: 'blog-keyword', ageDays: 31 })] });
  assert.equal((await shared.listSharedCollected(b, 'U', true)).length, 1); assert.equal(b.calls[0].gt, null);
});

test('mergeCandidates: own wins on same id, newest first, max 500', () => {
  const own = [{ id: 'a', created_at: '2026-11-20T00:00:00Z' }, { id: 'b', created_at: '2026-11-25T00:00:00Z' }];
  const sh = [{ id: 'b', created_at: '2026-11-26T00:00:00Z', store: 'shared' }, { id: 'c', created_at: '2026-11-27T00:00:00Z', store: 'shared' }];
  const m = shared.mergeCandidates(own, sh);
  assert.deepEqual(m.map(x => [x.id, x.store ?? 'own']), [['c', 'shared'], ['b', 'own'], ['a', 'own']]);
  const many = Array.from({ length: 400 }, (_, i) => ({ id: `o${i}`, created_at: new Date(Date.UTC(2026, 10, 1) + i * 1000).toISOString() }));
  const many2 = Array.from({ length: 400 }, (_, i) => ({ id: `s${i}`, created_at: new Date(Date.UTC(2026, 10, 2) + i * 1000).toISOString(), store: 'shared' }));
  assert.equal(shared.mergeCandidates(many, many2).length, 500);
});

// ---- 목록 API(route): 기본은 자기 표만(수집 화면 그대로), include=shared는 합침, PATCH는 자기 함수만 ----
function loadRoute(admin, access = { allowed: true, userId: 'U' }) {
  stubs['next/server'] = { NextResponse: { json: (body, init) => ({ body, status: init?.status ?? 200 }) } };
  stubs['@/lib/access'] = { checkProgramAccessApi: async () => access };
  stubs['@/lib/supabase/admin'] = { createAdminClient: () => admin };
  for (const k of Object.keys(cache)) if (k.includes(`${path.sep}api${path.sep}`)) delete cache[k];
  return load(path.join(SRC, 'app/api/collector/materials/route.ts'));
}
const req = (url, body, headers = {}) => ({ url, json: async () => body, headers: { get: (k) => headers[k.toLowerCase()] ?? null } });
const member = (id) => ({ 'x-expected-member': id });

test('GET default lists own table only (collector screen unchanged)', async () => {
  const admin = fakeAdmin({ nba: [row(OWN, 'U')], shared: [row(SH, 'U', { slug: 'wp-blogger-auto' })] });
  const r = await loadRoute(admin).GET(req('https://x/api/collector/materials'));
  assert.equal(r.status, 200); assert.deepEqual(r.body.candidates.map(c => c.id), [OWN]);
  assert.equal(admin.calls.filter(c => c.table === 'blog_collected_materials').length, 0);
});

test('GET include=shared merges member own shared rows; shared failure keeps own list', async () => {
  const admin = fakeAdmin({ nba: [row(OWN, 'U', { ageDays: 2 })], shared: [row(SH, 'U', { slug: 'wp-blogger-auto' }), row(SH_OTHER, 'X', { slug: 'wp-blogger-auto' })] });
  const r = await loadRoute(admin).GET(req('https://x/api/collector/materials?include=shared', undefined, member('U')));
  assert.deepEqual(r.body.candidates.map(c => [c.id, c.store ?? 'own']), [[SH, 'shared'], [OWN, 'own']]);
  const down = fakeAdmin({ nba: [row(OWN, 'U')], fail: { blog_collected_materials: true } });
  const r2 = await loadRoute(down).GET(req('https://x/api/collector/materials?include=shared', undefined, member('U')));
  assert.equal(r2.status, 200); assert.equal(r2.body.sharedUnavailable, true); assert.deepEqual(r2.body.candidates.map(c => c.id), [OWN]);
});

test('GET refused before any DB read when access is denied', async () => {
  const admin = fakeAdmin({ nba: [row(OWN, 'U')] });
  const r = await loadRoute(admin, { allowed: false, error: '권한 없음', status: 403 }).GET(req('https://x/api/collector/materials?include=shared'));
  assert.equal(r.status, 403); assert.equal(admin.calls.length, 0);
});

test('PATCH only calls the own-table function and returns own list only (no shared read, no header needed)', async () => {
  const admin = fakeAdmin({ nba: [row(OWN, 'U')], shared: [row(SH, 'U', { slug: 'wp-blogger-auto' })] });
  const body = { changes: [{ id: OWN, revision: new Date().toISOString(), fields: { title: 't', content: 'c', category: '생활', status: 'used', is_archived: false } }] };
  const r = await loadRoute(admin).PATCH(req('https://x/api/collector/materials?include=shared', body));
  assert.equal(r.status, 200); assert.deepEqual(admin.rpcCalls.map(c => c.fn), ['nba_edit_collected_materials']);
  assert.deepEqual(r.body.candidates.map(c => c.id), [OWN]);
  assert.equal(admin.calls.filter(c => c.table === 'blog_collected_materials').length, 0);
});

test('GET include=shared requires the expected member header: missing or other member 409 with no table read', async () => {
  for (const headers of [{}, member('X'), member('   ')]) {
    const admin = fakeAdmin({ nba: [row(OWN, 'U')], shared: [row(SH, 'U', { slug: 'wp-blogger-auto' })] });
    const r = await loadRoute(admin).GET(req('https://x/api/collector/materials?include=shared', undefined, headers));
    assert.equal(r.status, 409); assert.equal(r.body.code, 'member_mismatch'); assert.equal(admin.calls.length, 0); assert.equal(admin.rpcCalls.length, 0);
  }
});

test('GET default keeps the old optional header rule (no header ok, other member 409)', async () => {
  const ok = fakeAdmin({ nba: [row(OWN, 'U')] });
  assert.equal((await loadRoute(ok).GET(req('https://x/api/collector/materials'))).status, 200);
  const other = fakeAdmin({ nba: [row(OWN, 'U')] });
  const r = await loadRoute(other).GET(req('https://x/api/collector/materials', undefined, member('X')));
  assert.equal(r.status, 409); assert.equal(other.calls.length, 0);
});

test('writing screen request: session member goes as expected member; no member means own list without header', async () => {
  const wm = load(path.join(SRC, 'lib/writingMaterialsRequest.ts'));
  const sent = [];
  const fetcher = async (url, init) => { sent.push({ url, init }); return { ok: true }; };
  await wm.fetchWritingMaterials(async () => 'U', fetcher);
  await wm.fetchWritingMaterials(async () => null, fetcher);
  await wm.fetchWritingMaterials(async () => { throw new Error('session read failed'); }, fetcher);
  assert.deepEqual(sent.map(s => [s.url, s.init.headers?.['x-expected-member'] ?? null]), [
    ['/api/collector/materials?include=shared', 'U'], ['/api/collector/materials', null], ['/api/collector/materials', null]]);
});

test('account switch: screen owner A, server session B -> shared list refused 409 before any read', async () => {
  const wm = load(path.join(SRC, 'lib/writingMaterialsRequest.ts'));
  const admin = fakeAdmin({ nba: [row(OWN, 'B')], shared: [row(SH, 'B', { slug: 'wp-blogger-auto' })] });
  const route = loadRoute(admin, { allowed: true, userId: 'B' });
  const r = await wm.fetchWritingMaterials(async () => 'A', async (url, init) => route.GET(req(`https://x${url}`, undefined, init.headers || {})));
  assert.equal(r.status, 409); assert.equal(admin.calls.length, 0);
});

test('writing screen: shared materials never go to the own-table PATCH; list uses include=shared', () => {
  const page = fs.readFileSync(path.join(SRC, 'app/(dashboard)/page.tsx'), 'utf8');
  assert.match(page, /selectedViral && data\.saved && selectedViral\.store !== "shared"/);
  assert.match(page, /fetchWritingMaterials\(async \(\) => \(await createClient\(\)\.auth\.getUser\(\)\)\.data\.user\?\.id \?\? null\)/);
  assert.doesNotMatch(page, /fetch\("\/api\/collector\/materials\?include=shared"/);
  const collector = fs.readFileSync(path.join(SRC, 'app/(dashboard)/collector/page.tsx'), 'utf8');
  assert.doesNotMatch(collector, /include=shared/);
});
