// 2026-11-27 Claude-blog (CC-BLOG-01, Master msg_11a6e5437824 · COMPETITOR-PPLX-ERROR-REDACTION-PHASE-1A)
// 회사 조사(Perplexity)·회사명 추출 실패 때 응답 원문·키가 로그나 업무 오류로 나가지 않는지, 기존 sonar 요청·횟수·
// 도메인별 성공 저장이 그대로인지 실제 코드로 확인한다. 외부 호출·API 키·DB 쓰기 없음(모의 fetch·모의 DB).
import assert from 'node:assert/strict';
import { build } from 'esbuild';

const RAW = 'SYNTHETIC_RAW_BODY_DO_NOT_LEAK_8821';
const PKEY = 'pplx-SECRET-KEY-DO-NOT-LEAK';
const OKEY = 'sk-SECRET-OPENAI-DO-NOT-LEAK';
let passed = 0;
async function t(name, fn) { await fn(); passed += 1; console.log('ok -', name); }

async function load(entry, mocks) {
  const out = await build({ entryPoints: [entry], bundle: true, write: false, format: 'esm', platform: 'node', logLevel: 'silent',
    plugins: [{ name: 'mocks', setup(b) {
      b.onResolve({ filter: /.*/ }, (a) => (mocks[a.path] ? { path: a.path, namespace: 'mock' } : undefined));
      b.onLoad({ filter: /.*/, namespace: 'mock' }, (a) => ({ contents: mocks[a.path], loader: 'js' }));
    } }] });
  return import('data:text/javascript;base64,' + Buffer.from(out.outputFiles[0].text).toString('base64') + '#' + Math.random());
}

const calls = [];
const logs = [];
let respond = () => new Response('{}', { status: 200 });
globalThis.fetch = async (url, init) => { calls.push({ url: String(url), init }); return respond(String(url), init); };
for (const k of ['log', 'warn', 'error']) console[k] = ((orig) => (...a) => { logs.push(a.map(String).join(' ')); if (k === 'log') orig(...a); })(console[k]);
const json = (o, status = 200) => new Response(JSON.stringify(o), { status });
const reset = (fn) => { calls.length = 0; logs.length = 0; respond = fn; };

const research = await load('competitor-analysis/lib/ai/research.ts', { 'server-only': 'export {};' });

await t('success keeps the same sonar request (one call, same body) and returns the content', async () => {
  reset(() => json({ choices: [{ message: { content: '회사 조사 결과' } }] }));
  assert.equal(await research.researchCompanyByDomain('example.com', PKEY), '회사 조사 결과');
  assert.equal(calls.length, 1);
  assert.equal(calls[0].url, 'https://api.perplexity.ai/chat/completions');
  assert.equal(calls[0].init.headers.Authorization, `Bearer ${PKEY}`);
  const b = JSON.parse(calls[0].init.body);
  assert.deepEqual(Object.keys(b), ['model', 'messages', 'temperature', 'top_p', 'return_citations']);
  assert.equal(b.model, 'sonar');
  assert.equal(b.temperature, 0.2);
  assert.equal(b.top_p, 0.9);
  assert.equal(b.return_citations, true);
  assert.equal(b.messages[1].content, '도메인 주소: example.com');
});

await t('failures are classified with fixed messages, one call each, and no raw body or key anywhere', async () => {
  const cases = [
    [401, JSON.stringify({ error: { type: 'invalid_api_key', message: RAW } }), 'auth'],
    [402, RAW, 'balance'],
    [402, `requires usage tier 2 or higher, and your organization is on tier 0 ${RAW}`, 'tier'],
    [403, RAW, 'forbidden'],
    [429, RAW, 'rate_limit'],
    [404, JSON.stringify({ error: { message: `Invalid model 'x' ${RAW}` } }), 'model'],
    [500, RAW, 'upstream'],
  ];
  for (const [status, body, code] of cases) {
    reset(() => new Response(body, { status }));
    await assert.rejects(research.researchCompanyByDomain('example.com', PKEY), (err) => {
      assert.equal(err.code, code, String(status));
      assert.equal(err.status, status);
      assert.ok(!err.message.includes(RAW) && !err.message.includes(PKEY), 'message carries no raw body or key');
      return true;
    });
    assert.equal(calls.length, 1, 'no automatic retry');
    assert.ok(!logs.join('\n').includes(RAW) && !logs.join('\n').includes(PKEY), 'nothing raw logged by research');
  }
});

// ---------- 분석 액션: 한 도메인 실패해도 나머지는 저장·분석 계속, 로그는 고정 문구·코드만 ----------
function makeDb() {
  const state = { inserts: [] };
  const table = (name) => {
    const q = { name, op: 'select', payload: null };
    const done = () => {
      if (q.op === 'insert') { state.inserts.push({ table: name, rows: q.payload }); return { data: name === 'competitor_serp_jobs' ? { id: 'job-1' } : null, error: null }; }
      if (name === 'competitor_keywords') return { data: { id: 'kw-1', keyword: '테스트', engine: 'google', location: 'South Korea', google_domain: 'google.co.kr', lang: 'ko' }, error: null };
      if (name === 'competitor_company_profiles') {
        const saved = state.inserts.filter((i) => i.table === name).map((i) => i.rows);
        return { data: saved.map((r) => ({ domain: r.domain, company_name: r.company_name })), error: null };
      }
      return { data: [], error: null };
    };
    const api = {
      select() { return api; }, eq() { return api; }, gt() { return api; }, in() { return api; }, order() { return api; },
      insert(p) { q.op = 'insert'; q.payload = p; return api; },
      maybeSingle: async () => done(), single: async () => done(),
      then(res, rej) { return Promise.resolve(done()).then(res, rej); },
    };
    return api;
  };
  return { state, client: { from: table } };
}

const db = makeDb();
globalThis.__fx = { db, analyzed: [] };
const analysis = await load('competitor-analysis/lib/actions/analysis.ts', {
  'next/cache': 'export const revalidatePath = () => {};',
  '@/lib/access': 'export const requireProgramAccess = async () => ({ id: "member-a" }); export const logProgramUsage = async () => {};',
  '@/lib/supabase/server': 'export const createClient = async () => globalThis.__fx.db.client;',
  '@/lib/apiKeys': `export const resolveApiKey = async (_s, _u, p) => (p === "perplexity" ? "${PKEY}" : p === "openai" ? "${OKEY}" : "serp-key");`,
  '@/lib/serp/client': 'export const searchSerp = async () => ({ totalResults: 2, searchId: "s1", items: [{ position: 1, resultType: "organic", title: "A", link: "https://ok.example/a", snippet: "" }, { position: 2, resultType: "organic", title: "B", link: "https://fail.example/b", snippet: "" }] }); export const extractDomain = (l) => new URL(l).hostname;',
  '@/lib/ai/analysis': 'export const analyzeKeywordCompetitors = async (input) => { globalThis.__fx.analyzed.push(input); return "분석 요약"; };',
  '@/lib/ai/report': 'export const generateHtmlReport = async () => "";',
  '@/lib/retention': 'export const latestProfiles = (rows) => rows;',
  '@/lib/memberRetention': 'export const memberRetentionCutoff = async () => new Date(0).toISOString();',
  'server-only': 'export {};',
});

await t('one domain failing (Perplexity 402 tier with raw body) keeps the other domain saved and the analysis finishing; logs show only a fixed message and code', async () => {
  reset((url, init) => {
    if (url.startsWith('https://api.perplexity.ai')) {
      const domain = JSON.parse(init.body).messages[1].content;
      if (domain.includes('fail.example')) return new Response(`requires usage tier 2 or higher, and your organization is on tier 0 ${RAW}`, { status: 402 });
      return json({ choices: [{ message: { content: 'ok.example 회사 정보' } }] });
    }
    return json({ choices: [{ message: { content: '오케이 주식회사' } }] }); // OpenAI 회사명 추출
  });
  const res = await analysis.runKeywordAnalysisAction('kw-1');
  assert.equal(res.jobId, 'job-1', 'analysis still completes');
  assert.equal(res.error, undefined);
  const profiles = db.state.inserts.filter((i) => i.table === 'competitor_company_profiles').map((i) => i.rows);
  assert.deepEqual(profiles.map((p) => p.domain), ['ok.example'], 'successful domain saved, failed one not');
  assert.equal(calls.filter((c) => c.url.startsWith('https://api.perplexity.ai')).length, 2, 'one Perplexity call per new domain, no retry');
  assert.equal(globalThis.__fx.analyzed.length, 1);
  const joined = logs.join('\n');
  assert.ok(!joined.includes(RAW) && !joined.includes(PKEY) && !joined.includes(OKEY), 'no raw body or key in logs');
  assert.match(joined, /경쟁사 회사 조사 실패/);
  assert.match(joined, /\btier\b/);
});

await t('OpenAI company-name failure with raw body is also logged as a fixed message only', async () => {
  db.state.inserts.length = 0;
  globalThis.__fx.analyzed.length = 0;
  reset((url) => (url.startsWith('https://api.perplexity.ai')
    ? json({ choices: [{ message: { content: '회사 정보' } }] })
    : new Response(`${RAW} ${OKEY}`, { status: 500 })));
  const res = await analysis.runKeywordAnalysisAction('kw-1');
  assert.equal(res.jobId, 'job-1');
  const joined = logs.join('\n');
  assert.ok(!joined.includes(RAW) && !joined.includes(OKEY));
  assert.match(joined, /경쟁사 회사 조사 실패/);
  assert.match(joined, /\bother\b/);
});

// ---------- 2026-11-27 Master msg_8c4504ccfd49: 방금 실행의 부분 실패만 jobId 기반 일회성 안내 ----------
await t('action returns only this run counts and allowed codes when a domain fails, and the same shape as before when none fail', async () => {
  db.state.inserts.length = 0;
  reset((url, init) => {
    if (url.startsWith('https://api.perplexity.ai')) {
      const domain = JSON.parse(init.body).messages[1].content;
      if (domain.includes('fail.example')) return new Response(`requires usage tier 2 or higher, and your organization is on tier 0 ${RAW}`, { status: 402 });
      return json({ choices: [{ message: { content: '회사 정보' } }] });
    }
    return json({ choices: [{ message: { content: '오케이 주식회사' } }] });
  });
  const res = await analysis.runKeywordAnalysisAction('kw-1');
  assert.deepEqual(JSON.parse(JSON.stringify(res)), { jobId: 'job-1', researchFailures: { failed: 1, codes: { tier: 1 } } });
  assert.ok(!JSON.stringify(res).includes(RAW) && !JSON.stringify(res).includes('fail.example'), 'no raw body or domain in the result');

  db.state.inserts.length = 0;
  reset((url) => json({ choices: [{ message: { content: url.startsWith('https://api.perplexity.ai') ? '회사 정보' : '회사' } }] }));
  const ok = await analysis.runKeywordAnalysisAction('kw-1');
  assert.deepEqual(JSON.parse(JSON.stringify(ok)), { jobId: 'job-1' }, 'no failures -> unchanged response');
});

const notice = await load('competitor-analysis/components/keywords/ResearchFailureNotice.tsx', {
  react: 'export const useEffect = () => {}; export const useState = (v) => [v, () => {}];',
  'react/jsx-runtime': 'export const jsx = () => null; export const jsxs = () => null; export const Fragment = "f";',
});
function tabStorage(throwing = false) {
  const m = new Map();
  return { m, getItem: (k) => { if (throwing) throw Error('blocked'); return m.has(k) ? m.get(k) : null; },
    setItem: (k, v) => { if (throwing) throw Error('blocked'); m.set(k, String(v)); }, removeItem: (k) => { m.delete(k); } };
}

await t('stash then take returns the counts once for that job only; another job sees nothing', async () => {
  const s = tabStorage();
  assert.equal(notice.stashResearchFailures(s, 'job-1', { failed: 2, codes: { tier: 1, auth: 1 } }), true);
  assert.equal(notice.takeResearchFailures(s, 'job-2'), null, 'another job sees nothing');
  assert.deepEqual(JSON.parse(JSON.stringify(notice.takeResearchFailures(s, 'job-1'))), { failed: 2, codes: { tier: 1, auth: 1 } });
  assert.equal(notice.takeResearchFailures(s, 'job-1'), null, 'shown once, then gone');
  assert.equal(s.m.size, 0);
});

await t('blocked storage never throws (navigation can continue); malformed or unknown codes are dropped', async () => {
  assert.equal(notice.stashResearchFailures(tabStorage(true), 'job-1', { failed: 1, codes: { tier: 1 } }), false);
  assert.equal(notice.takeResearchFailures(tabStorage(true), 'job-1'), null);
  assert.equal(notice.stashResearchFailures(null, 'job-1', { failed: 1, codes: { tier: 1 } }), false);
  const s = tabStorage();
  s.m.set(notice.researchRunKey('job-1'), '{broken');
  assert.equal(notice.takeResearchFailures(s, 'job-1'), null);
  assert.equal(s.m.size, 0);
  s.m.set(notice.researchRunKey('job-1'), JSON.stringify({ failed: 3, codes: { tier: 1, evil: 5, auth: -2, other: 2 } }));
  assert.deepEqual(JSON.parse(JSON.stringify(notice.takeResearchFailures(s, 'job-1'))), { failed: 3, codes: { tier: 1, other: 2 } });
  s.m.set(notice.researchRunKey('job-1'), JSON.stringify({ failed: 0, codes: {} }));
  assert.equal(notice.takeResearchFailures(s, 'job-1'), null, 'zero failures -> nothing to show');
});

await t('fixed Korean guidance per allowed code, never any raw text', async () => {
  const text = notice.researchFailureLines({ failed: 3, codes: { tier: 1, balance: 1, other: 1 } }).join('\n');
  assert.match(text, /회사 조사 3곳/);
  assert.match(text, /등급/);
  assert.match(text, /잔액|크레딧/);
  assert.match(text, /다시 분석/);
  for (const code of ['auth', 'balance', 'tier', 'tier_or_balance', 'forbidden', 'rate_limit', 'model', 'upstream', 'other']) {
    assert.ok(notice.researchFailureLines({ failed: 1, codes: { [code]: 1 } }).length >= 2, code);
  }
});

// MacMini msg_d98e10b0edb7 P3: 지우기가 실패하는 저장소에서는 다시 나타나지 않도록 안내를 보이지 않는다.
await t('when removing the stored notice fails, nothing is shown (never twice)', async () => {
  const s = tabStorage();
  assert.equal(notice.stashResearchFailures(s, 'job-1', { failed: 1, codes: { tier: 1 } }), true);
  s.removeItem = () => { throw Error('blocked'); };
  assert.equal(notice.takeResearchFailures(s, 'job-1'), null);
});

// MacMini msg_d98e10b0edb7 P3: 개발 모드 Strict Mode처럼 효과가 두 번 실행돼도 첫 안내가 남아야 한다.
function strictHarness() {
  const st = { states: [], i: 0, effects: [] };
  const react = `export const useState = (v) => globalThis.__h.useState(v); export const useEffect = (fn, deps) => globalThis.__h.useEffect(fn, deps);`;
  globalThis.__h = {
    useState(init) { const k = st.i++; if (!(k in st.states)) st.states[k] = init; return [st.states[k], (v) => { st.states[k] = typeof v === 'function' ? v(st.states[k]) : v; }]; },
    useEffect(fn) { st.effects.push(fn); },
  };
  const render = (Comp, props) => { st.i = 0; st.effects = []; return Comp(props); };
  return { st, react, render };
}
await t('strict-mode double effect keeps the first notice; another job never shows the old one; A->B->A never re-shows', async () => {
  const h = strictHarness();
  const mod = await load('competitor-analysis/components/keywords/ResearchFailureNotice.tsx', {
    react: h.react,
    'react/jsx-runtime': 'export const jsx = (t, p) => ({ t, p }); export const jsxs = (t, p) => ({ t, p }); export const Fragment = "f";',
  });
  globalThis.React = { createElement: (t, p) => ({ t, p }), Fragment: 'f' };
  const s = tabStorage();
  globalThis.window = { sessionStorage: s };
  mod.stashResearchFailures(s, 'job-1', { failed: 1, codes: { tier: 1 } });
  const Comp = mod.default;
  assert.equal(h.render(Comp, { jobId: 'job-1' }), null, 'first paint before the effect shows nothing (no hydration mismatch)');
  const effects = h.st.effects.slice();
  for (const fn of effects) { const c = fn(); if (typeof c === 'function') c(); }
  for (const fn of effects) fn();
  assert.notEqual(h.render(Comp, { jobId: 'job-1' }), null, 'notice still visible after the second effect run');
  assert.equal(s.m.size, 0, 'stored value consumed');
  assert.equal(h.render(Comp, { jobId: 'job-2' }), null, 'a different job never shows the previous notice');
  // Codex-test msg_859eb7cc7ec4: 같은 인스턴스에 job-1 → job-2 → job-1을 주면 이미 소비된 예전 안내가 다시 보이면 안 된다([1,0,0]).
  const runEffects = () => { for (const fn of h.st.effects.slice()) fn(); };
  runEffects();
  assert.equal(h.render(Comp, { jobId: 'job-2' }), null);
  assert.equal(h.render(Comp, { jobId: 'job-1' }), null, 'returning to job-1 does not re-show the consumed notice');
  runEffects();
  assert.equal(h.render(Comp, { jobId: 'job-1' }), null, 'still nothing after the effect for job-1 runs again');
  delete globalThis.window;
  delete globalThis.React;
});

const fs = await import('node:fs');
await t('screens: both entry points stash before the unchanged push, the result page shows the notice after the timestamp, no query string', async () => {
  for (const f of ['competitor-analysis/components/keywords/KeywordActions.tsx', 'competitor-analysis/components/keywords/JobListSidebar.tsx']) {
    const src = fs.readFileSync(f, 'utf8');
    const i = src.indexOf('stashResearchFailures(');
    const j = src.indexOf('router.push(`/keywords/${keywordId}/jobs/${result.jobId}`)');
    assert.ok(i > -1 && j > i, `${f}: stash before the same push`);
    assert.ok(!/research_failed|\?research/.test(src), `${f}: no query string`);
  }
  const page = fs.readFileSync('competitor-analysis/app/(dashboard)/keywords/[id]/jobs/[jobId]/page.tsx', 'utf8');
  const ts = page.indexOf('분석 · 총 검색결과');
  const n = page.indexOf('<ResearchFailureNotice jobId={params.jobId} />');
  assert.ok(ts > -1 && n > ts, 'notice placed after the timestamp line');
  assert.ok(!/searchParams/.test(page), 'no query string read');
  const comp = fs.readFileSync('competitor-analysis/components/keywords/ResearchFailureNotice.tsx', 'utf8');
  assert.match(comp, /sessionStorage/);
  assert.ok(!/localStorage|fetch\(|supabase/.test(comp), 'tab storage only, no network or DB');
});

console.log(`\n${passed} passed`);
