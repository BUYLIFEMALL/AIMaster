// 2026-11-26 (CC-BLOG-01, 티스토리 재사용 Master msg_c37d55ec0cf7 · Master msg_92b26dfd6c81 BLOG-PPLX-TIER-A): Perplexity 글감 수집 오류를 안전하게 나눈다.
// 401 키 · 402 잔액 · 402(명시된 usage tier) 등급 · 403 권한 · 429 한도 · 404 모델 없음 · 그 밖 실패.
// 응답 원문·키는 화면 문구와 로그에 넣지 않고, 실패하면 OpenAI 구조화·후보 저장으로 넘어가지 않는다(외부 호출 0, 모의만).
const { test } = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const ts = require('typescript')

const root = path.resolve(__dirname, '..')
const RAW = 'SYNTHETIC_PPLX_BODY_DO_NOT_LEAK_7731'
const KEY = 'pplx-SECRET-KEY-DO-NOT-LEAK'

function loadFile(file, stubs, globals) {
  const code = ts.transpileModule(fs.readFileSync(file, 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, esModuleInterop: true } }).outputText
  const mod = { exports: {} }
  const names = Object.keys(globals)
  new Function('require', 'module', 'exports', ...names, code)((id) => {
    if (id in stubs) return stubs[id]
    if (id.startsWith('.')) return loadFile(`${path.resolve(path.dirname(file), id)}.ts`, stubs, globals)
    return require(id)
  }, mod, mod.exports, ...names.map((n) => globals[n]))
  return mod.exports
}

const baseStubs = {
  'server-only': {},
  'node:dns/promises': { lookup: async () => [{ address: '93.184.216.34', family: 4 }] },
  undici: { Agent: class { close() { return Promise.resolve() } } },
}

const errors = loadFile(path.join(root, 'utils/ai/perplexityErrors.ts'), baseStubs, {})
const body = (obj) => JSON.stringify(obj)

test('classify: 401 auth, 402 balance, 402 with explicit usage tier, 403, 429, 404 model, other', () => {
  const c = (s, b) => errors.classifyPerplexityError(s, b).code
  assert.equal(c(401, body({ error: { type: 'invalid_api_key', message: RAW } })), 'auth')
  assert.equal(c(402, body({ error: { message: 'Payment required ' + RAW } })), 'balance')
  assert.equal(c(402, ''), 'balance')
  const tier = errors.classifyPerplexityError(402, body({ error: { message: 'Model requires usage tier 2 or higher, and your organization is on tier 1' } }))
  assert.deepEqual([tier.code, tier.requiredTier, tier.currentTier], ['tier', 2, 1])
  assert.equal(c(402, 'requires usage tier 1 or higher'), 'tier')
  // 잔액 안내에 「tier」 단어가 들어 있어도 필요 등급 숫자가 명시되지 않으면 등급 거부로 보지 않는다(Master msg_45e63faeeb37)
  for (const balanceText of [
    body({ error: { message: 'Insufficient credits. Purchase credits to reach a higher usage tier.' } }),
    'Your balance is too low for your current tier',
    'usage tier upgrade available after payment',
    'requires usage tier or higher',
  ]) assert.equal(c(402, balanceText), 'balance', balanceText)
  assert.equal(c(403, body({ error: { message: 'Your organization does not have access to this model.' } })), 'forbidden')
  assert.equal(c(429, body({ error: { type: 'request_rate_limit_exceeded' } })), 'rate_limit')
  assert.equal(c(404, body({ error: { code: 'model_not_found' } })), 'model')
  assert.equal(c(500, RAW), 'upstream')
  assert.equal(c(400, 'tier mentioned but not a 402'), 'upstream', 'tier is only claimed for an explicit 402 usage-tier message')
})

test('messages are specific, contain no raw body, and the tier message only states numbers that were parsed', () => {
  const m = (s, b) => errors.perplexityErrorMessage(errors.classifyPerplexityError(s, b))
  const all = [
    m(401, RAW), m(402, RAW), m(402, 'requires usage tier 2 or higher, and your organization is on tier 0 ' + RAW),
    m(403, RAW), m(429, RAW), m(404, RAW), m(502, RAW),
  ]
  for (const text of all) assert.ok(!text.includes(RAW))
  assert.match(all[0], /인증/)
  assert.match(all[0], /\/settings|설정/)
  assert.match(all[1], /잔액|크레딧/)
  assert.doesNotMatch(all[1], /등급|tier/i)
  assert.match(all[2], /등급/)
  assert.match(all[2], /필요 Tier 2/)
  assert.match(all[2], /현재 Tier 0/)
  assert.doesNotMatch(m(402, 'requires usage tier or higher'), /필요 Tier|현재 Tier|등급/)
  assert.doesNotMatch(m(402, 'requires usage tier 2 or higher'), /현재 Tier/, 'current tier is shown only when stated')
  assert.match(all[3], /권한/)
  assert.match(all[4], /한도/)
  assert.match(all[6], /502/)
  assert.equal(errors.perplexityHttpStatus('auth'), 401)
  assert.equal(errors.perplexityHttpStatus('balance'), 402)
  assert.equal(errors.perplexityHttpStatus('tier'), 402)
  assert.equal(errors.perplexityHttpStatus('forbidden'), 403)
  assert.equal(errors.perplexityHttpStatus('rate_limit'), 429)
  assert.equal(errors.perplexityHttpStatus('upstream'), 502)
})

function loadCollector(respond, logs) {
  const calls = []
  const fakeFetch = async (url, init) => {
    calls.push({ url: String(url), init })
    return respond(String(url), init)
  }
  const fakeConsole = { ...console, warn: (...a) => logs.push(a.join(' ')), error: (...a) => logs.push(a.join(' ')), log: (...a) => logs.push(a.join(' ')) }
  const collector = loadFile(path.join(root, 'utils/ai/collector.ts'), baseStubs, { fetch: fakeFetch, console: fakeConsole })
  return { collector, calls }
}

test('collector: default method sends one Agent API call (fast, member key) on success', async () => {
  const logs = []
  const { collector, calls } = loadCollector(() => new Response(body({ status: 'completed', output: [{ type: 'message', content: [{ type: 'output_text', text: '트렌드 결과' }] }] }), { status: 200 }), logs)
  assert.equal(await collector.searchPerplexityTrending('주제', KEY), '트렌드 결과')
  assert.equal(calls.length, 1)
  assert.equal(calls[0].url, 'https://api.perplexity.ai/v1/agent')
  assert.equal(JSON.parse(calls[0].init.body).effort, 'fast')
  assert.equal(calls[0].init.headers.Authorization, `Bearer ${KEY}`)
})

test('collector: failures throw a classified error with no raw body or key in message or logs, one request only', async () => {
  for (const [status, text, code] of [
    [401, body({ error: { type: 'invalid_api_key', message: RAW } }), 'auth'],
    [402, RAW, 'balance'],
    [402, 'requires usage tier 2 or higher, and your organization is on tier 0 ' + RAW, 'tier'],
    [403, RAW, 'forbidden'],
    [429, RAW, 'rate_limit'],
    [503, RAW, 'upstream'],
  ]) {
    const logs = []
    const { collector, calls } = loadCollector(() => new Response(text, { status }), logs)
    await assert.rejects(collector.searchPerplexityTrending('주제', KEY), (err) => {
      assert.equal(err.code, code, String(status))
      assert.equal(err.status, status)
      assert.ok(!err.message.includes(RAW) && !err.message.includes(KEY))
      return true
    })
    assert.equal(calls.length, 1, 'no automatic retry')
    const joined = logs.join('\n')
    assert.ok(!joined.includes(RAW) && !joined.includes(KEY), 'logs carry no raw body or key')
  }
})

function loadRoute({ perplexity, structureCalls, inserts }) {
  const fakeAdmin = { from: () => ({ insert: async (rows) => { inserts.push(rows); return { error: null } } }) }
  const stubs = {
    ...baseStubs,
    'next/server': { NextResponse: { json: (b, init) => ({ body: b, status: (init && init.status) || 200 }) } },
    '@/blog/utils/supabase/admin': { createAdminClient: () => fakeAdmin },
    '@/blog/utils/access': { checkProgramAccessApi: async () => ({ allowed: true, user: { id: 'member-1' } }) },
    '@/blog/utils/apiKeys': { resolveApiKey: async (_s, _u, p) => (p === 'perplexity' ? KEY : 'sk-mock') },
    '@/blog/utils/ai/collector': {
      searchPerplexityTrending: perplexity,
      structureBlogCandidates: async () => { structureCalls.push(1); return [{ title: '후보', summary: '요약', keywords: ['k'] }] },
    },
    '@/blog/utils/ai/perplexityErrors': loadFile(path.join(root, 'utils/ai/perplexityErrors.ts'), baseStubs, {}),
    '@/blog/utils/ai/perplexityModels': loadFile(path.join(root, 'utils/ai/perplexityModels.ts'), baseStubs, {}),
    '@/blog/utils/expectedMember': loadFile(path.join(root, 'utils/expectedMember.ts'), baseStubs, {}),
  }
  return loadFile(path.join(root, 'app/api/candidates/perplexity/route.ts'), stubs, {})
}
const req = (b) => ({ json: async () => b, headers: { get: () => null } })

test('route: a classified Perplexity failure returns its code/status and never structures or saves', async () => {
  const E = loadFile(path.join(root, 'utils/ai/perplexityErrors.ts'), baseStubs, {})
  for (const [status, text] of [[401, RAW], [402, 'requires usage tier 2 or higher, and your organization is on tier 0'], [402, RAW], [403, RAW], [429, RAW]]) {
    const structureCalls = []
    const inserts = []
    const route = loadRoute({
      perplexity: async () => { throw new E.PerplexityRequestError(status, text) },
      structureCalls, inserts,
    })
    const res = await route.POST(req({ topic: '주제', categoryId: 3 }))
    const info = E.classifyPerplexityError(status, text)
    assert.equal(res.status, E.perplexityHttpStatus(info.code))
    assert.equal(res.body.code, info.code)
    assert.ok(!JSON.stringify(res.body).includes(RAW) && !JSON.stringify(res.body).includes(KEY))
    assert.equal(structureCalls.length, 0)
    assert.equal(inserts.length, 0)
  }
})

test('route: success still structures once and saves once with topic and category', async () => {
  const structureCalls = []
  const inserts = []
  const route = loadRoute({ perplexity: async () => '트렌드', structureCalls, inserts })
  const res = await route.POST(req({ topic: '주제', categoryId: 3 }))
  assert.equal(res.status, 200)
  assert.equal(res.body.success, true)
  assert.equal(structureCalls.length, 1)
  assert.equal(inserts.length, 1)
  assert.equal(inserts[0][0].source_input, '주제')
  assert.equal(inserts[0][0].category_id, 3)
})

test('page: failure keeps topic and category, shows a settings link for key/balance/tier/permission codes, no auto retry', () => {
  const page = fs.readFileSync(path.join(root, 'app/candidates/page.tsx'), 'utf8')
  assert.match(page, /setErrorCode\(/)
  assert.match(page, /SETTINGS_FIX_CODES/)
  assert.match(page, /href="\/settings"/)
  // 계정 전환·로그아웃 초기화(resetScreen, Master msg_0250056eceab) 밖에서는 주제·카테고리를 지우지 않는다
  const rs = page.indexOf('const resetScreen')
  const outside = page.slice(0, rs) + page.slice(page.indexOf('\n  }\n', rs))
  assert.ok(!/setPerplexityTopic\(''\)/.test(outside), 'topic is never cleared outside an account reset')
  assert.ok(!/setCollectCategoryId\(''\)/.test(outside), 'category is never cleared outside an account reset')
  assert.ok(!/setTimeout\([^)]*handle(Collect|PerplexitySubmit)/.test(page), 'no automatic retry')
})
