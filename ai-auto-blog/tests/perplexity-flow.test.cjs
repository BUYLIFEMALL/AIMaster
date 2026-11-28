// 2026-11-26 (CC-BLOG-01, Master msg_af77ea257874 · S2~S6): Perplexity 검색 방식·모델 선택을 설정 → 후보 수집 → 실제 요청 본문까지 잇는다.
// 외부 호출 0(모의 fetch). 저장 설정이 없으면 지금 Sonar 요청과 바이트 단위로 같아야 하고, 잘못된 설정은 제공자 요청 전에 막는다.
// 자동 유료 대체·자동 재시도 없음. 402/403/빈 목록은 원인을 단정하지 않는다.
const { test } = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const ts = require('typescript')

const root = path.resolve(__dirname, '..')
const KEY = 'pplx-SECRET-KEY-DO-NOT-LEAK'
const RAW = 'SYNTHETIC_RAW_BODY_DO_NOT_LEAK_5512'

function loadFile(file, stubs, globals) {
  const code = ts.transpileModule(fs.readFileSync(file, 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, esModuleInterop: true } }).outputText
  const mod = { exports: {} }
  const names = Object.keys(globals)
  new Function('require', 'module', 'exports', ...names, code)((id) => {
    if (id in stubs) return typeof stubs[id] === 'function' && stubs[id].lazy ? stubs[id]() : stubs[id]
    if (id.startsWith('.')) return loadFile(`${path.resolve(path.dirname(file), id)}.ts`, stubs, globals)
    if (id.startsWith('@/blog/')) return loadFile(path.join(root, `${id.slice('@/blog/'.length)}.ts`), stubs, globals)
    return require(id)
  }, mod, mod.exports, ...names.map((n) => globals[n]))
  return mod.exports
}
const baseStubs = {
  'server-only': {},
  'node:dns/promises': { lookup: async () => [{ address: '93.184.216.34', family: 4 }] },
  undici: { Agent: class { close() { return Promise.resolve() } } },
}
function memoryStorage(throwing = false) {
  const m = new Map()
  return {
    m,
    getItem: (k) => { if (throwing) throw new Error('blocked'); return m.has(k) ? m.get(k) : null },
    setItem: (k, v) => { if (throwing) throw new Error('blocked'); m.set(k, String(v)) },
    removeItem: (k) => { m.delete(k) },
  }
}
// 공용 사본(모델·검증) + 앱 전용 저장 모듈을 합쳐서 본다(2026-11-26 Master msg_c37d55ec0cf7 분리).
const loadModels = (storage) => ({
  ...loadFile(path.join(root, 'utils/ai/perplexityModels.ts'), baseStubs, { window: { localStorage: storage } }),
  ...loadFile(path.join(root, 'utils/ai/perplexitySetting.ts'), baseStubs, { window: { localStorage: storage } }),
})
const json = (o, status = 200) => new Response(JSON.stringify(o), { status })
// 기본(sonar) 방식은 공식 Agent API 응답 모양(BLOG-AUTO-AGENT-DEFAULT-CANDIDATE, 2026-11-28)
const agentOk = (text) => json({ status: 'completed', output: [{ type: 'message', content: [{ type: 'output_text', text }] }] })
const searchHit = { results: [{ title: '전기차 보조금 개편', url: 'https://news.example/a', snippet: '정부가 보조금을 바꾼다', date: '2026-11-25' }, { title: '충전 요금 인상', url: 'https://news.example/b', snippet: '요금 조정', date: '2026-11-24' }] }

function harness(respond) {
  const calls = []
  const logs = []
  const fakeFetch = async (url, init) => { calls.push({ url: String(url), init }); return respond(String(url), init, calls.length) }
  const fakeConsole = { ...console, warn: (...a) => logs.push(a.join(' ')), error: (...a) => logs.push(a.join(' ')), log: (...a) => logs.push(a.join(' ')) }
  const globals = { fetch: fakeFetch, console: fakeConsole }
  return { calls, logs, globals }
}

// ---------- S2 설정 저장 ----------
test('S2 preference: per member; nothing saved reads as null (Sonar); save validates; corrupt saved value is an error', () => {
  const s = memoryStorage()
  const M = loadModels(s)
  assert.equal(M.readSavedPerplexitySetting('member-a'), null)
  assert.equal(M.validatePerplexitySetting(M.readSavedPerplexitySetting('member-a')).mode, 'sonar')
  assert.equal(M.savePerplexitySetting('member-a', { mode: 'search_model', model: 'openai/gpt-6-luna' }), 'saved')
  assert.deepEqual(JSON.parse(JSON.stringify(M.readSavedPerplexitySetting('member-a'))), { mode: 'search_model', model: 'openai/gpt-6-luna' })
  assert.equal(M.savePerplexitySetting('member-a', { mode: 'search_model', model: 'gpt-6-luna' }), 'invalid', 'invalid setting is not saved')
  assert.deepEqual(JSON.parse(JSON.stringify(M.readSavedPerplexitySetting('member-a'))), { mode: 'search_model', model: 'openai/gpt-6-luna' })
  s.m.set(M.perplexitySettingKey('member-a'), '{broken')
  assert.equal(M.validatePerplexitySetting(M.readSavedPerplexitySetting('member-a')).ok, false)
  const B = loadModels(memoryStorage(true))
  assert.equal(B.savePerplexitySetting('member-a', { mode: 'search' }), 'failed')
  assert.equal(B.readSavedPerplexitySetting('member-a'), null)
})

test('S2 two members on one browser: B never inherits A, A gets only A back, no owner means no read or write', () => {
  const s = memoryStorage()
  const M = loadModels(s)
  // A가 유료 모델을 명시적으로 저장
  assert.equal(M.savePerplexitySetting('member-a', { mode: 'search_model', model: 'anthropic/claude-opus-5-5' }), 'saved')
  // 같은 브라우저에서 B 로그인: 처음엔 설정 없음 → 지금 Sonar, 유료 모델 사용 0
  assert.equal(M.readSavedPerplexitySetting('member-b'), null)
  assert.deepEqual(JSON.parse(JSON.stringify(M.validatePerplexitySetting(M.readSavedPerplexitySetting('member-b')))), { ok: true, mode: 'sonar' })
  // B가 자기 값 저장 → A 값은 그대로
  assert.equal(M.savePerplexitySetting('member-b', { mode: 'search' }), 'saved')
  // A 재로그인 → A 값만 복원
  assert.deepEqual(JSON.parse(JSON.stringify(M.readSavedPerplexitySetting('member-a'))), { mode: 'search_model', model: 'anthropic/claude-opus-5-5' })
  assert.deepEqual(JSON.parse(JSON.stringify(M.readSavedPerplexitySetting('member-b'))), { mode: 'search' })
  assert.notEqual(M.perplexitySettingKey('member-a'), M.perplexitySettingKey('member-b'))
  // 소유자를 모르는 예전 공용 값은 누구에게도 적용·이관하지 않음
  s.m.set(M.LEGACY_PERPLEXITY_SETTING_KEY, JSON.stringify({ mode: 'search_model', model: 'openai/gpt-6-luna' }))
  assert.equal(M.readSavedPerplexitySetting('member-c'), null)
  assert.equal(s.m.has(M.perplexitySettingKey('member-c')), false, 'no migration')
  // 회원 id가 없으면(로그아웃·확인 전) 읽지도 쓰지도 않음
  for (const id of ['', null, undefined]) {
    assert.equal(M.readSavedPerplexitySetting(id), null)
    assert.equal(M.savePerplexitySetting(id, { mode: 'search' }), 'failed')
  }
})

test('S2 cost notice for every mode is available for the first setup', () => {
  const M = loadModels(memoryStorage())
  for (const mode of M.PERPLEXITY_MODES) {
    const info = M.PERPLEXITY_MODE_INFO[mode]
    assert.ok(info.label && info.cost, mode)
  }
  assert.match(M.PERPLEXITY_MODE_INFO.search.cost, /\$5/)
  assert.match(M.PERPLEXITY_MODE_INFO.search_model.cost, /모델/)
})

// ---------- S5 수집 함수 ----------
const loadCollector = (h) => loadFile(path.join(root, 'utils/ai/collector.ts'), baseStubs, h.globals)

test('S5 sonar: no setting and sonar setting send the same single Agent API request (fast, output cap)', async () => {
  const bodies = []
  for (const setting of [undefined, { mode: 'sonar' }]) {
    const h = harness(() => agentOk('결과'))
    assert.equal(await loadCollector(h).searchPerplexityTrending('주제', KEY, setting), '결과')
    assert.equal(h.calls.length, 1)
    assert.equal(h.calls[0].url, 'https://api.perplexity.ai/v1/agent')
    bodies.push(h.calls[0].init.body)
  }
  assert.equal(bodies[0], bodies[1])
  const b = JSON.parse(bodies[0])
  assert.deepEqual(Object.keys(b), ['effort', 'instructions', 'input', 'max_output_tokens'])
  assert.equal(b.effort, 'fast')
  assert.equal(b.input, '주제: 주제')
  assert.equal(b.max_output_tokens, 2000)
  assert.ok(!('model' in b) && !('temperature' in b))
})

test('S5 search: one Search API call, results become source text, no model call', async () => {
  const h = harness(() => json(searchHit))
  const text = await loadCollector(h).searchPerplexityTrending('전기차', KEY, { mode: 'search' })
  assert.equal(h.calls.length, 1)
  assert.equal(h.calls[0].url, 'https://api.perplexity.ai/search')
  assert.equal(h.calls[0].init.headers.Authorization, `Bearer ${KEY}`)
  const b = JSON.parse(h.calls[0].init.body)
  assert.equal(b.query, '전기차')
  assert.ok(b.max_results >= 1 && b.max_results <= 20)
  assert.match(text, /전기차 보조금 개편/)
  assert.match(text, /https:\/\/news\.example\/a/)
})

test('S5 search_model: Search then the chosen model, with the search text; empty search stops before the model', async () => {
  const h = harness((url) => (url.endsWith('/search') ? json(searchHit) : json({ choices: [{ message: { content: '72시간 화제 정리' } }] })))
  assert.equal(await loadCollector(h).searchPerplexityTrending('전기차', KEY, { mode: 'search_model', model: 'openai/gpt-6-luna' }), '72시간 화제 정리')
  assert.equal(h.calls.length, 2)
  assert.equal(h.calls[1].url, 'https://api.perplexity.ai/orchestrator/v1/chat/completions')
  const b = JSON.parse(h.calls[1].init.body)
  assert.equal(b.model, 'openai/gpt-6-luna')
  assert.match(b.messages[b.messages.length - 1].content, /전기차 보조금 개편/)

  const empty = harness(() => json({ results: [] }))
  await assert.rejects(loadCollector(empty).searchPerplexityTrending('전기차', KEY, { mode: 'search_model', model: 'openai/gpt-6-luna' }), /검색 결과/)
  assert.equal(empty.calls.length, 1)
})

test('S5 search_model with an unknown or prefix-less model is refused before any provider request', async () => {
  for (const model of ['openai/not-real', 'gpt-6-luna', '']) {
    const h = harness(() => json(searchHit))
    await assert.rejects(loadCollector(h).searchPerplexityTrending('전기차', KEY, { mode: 'search_model', model }), (err) => err.code === 'setting')
    assert.equal(h.calls.length, 0, model)
  }
})

// ---------- S6 오류·재시도 ----------
test('S6 failures: classified, chain stops, no retry, no raw body or key, tier and project permission kept apart', async () => {
  const cases = [
    ['search', () => new Response(RAW, { status: 401 }), 'auth', 1],
    ['search_model', (url) => (url.endsWith('/search') ? json(searchHit) : new Response(`requires usage tier 2 or higher, and your organization is on tier 1 ${RAW}`, { status: 402 })), 'tier', 2],
    ['search_model', (url) => (url.endsWith('/search') ? json(searchHit) : new Response(RAW, { status: 402 })), 'tier_or_balance', 2],
    ['search_model', (url) => (url.endsWith('/search') ? json(searchHit) : new Response(`Your organization's API access settings do not allow the model ${RAW}`, { status: 403 })), 'forbidden', 2],
    ['search_model', (url) => (url.endsWith('/search') ? json(searchHit) : json({ error: { message: `Invalid model 'x' ${RAW}` } }, 404)), 'model', 2],
    ['search', () => new Response(RAW, { status: 429 }), 'rate_limit', 1],
  ]
  for (const [mode, respond, code, n] of cases) {
    const h = harness(respond)
    await assert.rejects(loadCollector(h).searchPerplexityTrending('전기차', KEY, { mode, model: 'anthropic/claude-opus-5-5' }), (err) => {
      assert.equal(err.code, code, `${mode} ${code}`)
      assert.ok(!err.message.includes(RAW) && !err.message.includes(KEY))
      if (code === 'tier_or_balance') assert.doesNotMatch(err.message, /가입 크레딧만/)
      if (code === 'forbidden') assert.match(err.message, /등급과 별개|프로젝트/)
      return true
    })
    assert.equal(h.calls.length, n, 'no automatic retry, chain stops')
    assert.ok(!h.logs.join('\n').includes(RAW) && !h.logs.join('\n').includes(KEY))
  }
})

// ---------- 라우트 ----------
function loadCandidateRoute(h, structureCalls, inserts, opts = {}) {
  const authUser = opts.authUser ?? 'member-1'
  const keyCalls = opts.keyCalls ?? []
  const real = loadCollector(h)
  const fakeAdmin = { from: () => ({ insert: async (rows) => { inserts.push(rows); return { error: null } } }) }
  const stubs = {
    ...baseStubs,
    'next/server': { NextResponse: { json: (b, init) => ({ body: b, status: (init && init.status) || 200, headers: (init && init.headers) || {} }) } },
    '@/blog/utils/supabase/admin': { createAdminClient: () => fakeAdmin },
    '@/blog/utils/access': { checkProgramAccessApi: async () => ({ allowed: true, user: { id: authUser } }) },
    '@/blog/utils/apiKeys': { resolveApiKey: async (_s, _u, p) => { keyCalls.push(p); return p === 'perplexity' ? KEY : 'sk-mock' } },
    '@/blog/utils/ai/collector': {
      searchPerplexityTrending: real.searchPerplexityTrending,
      structureBlogCandidates: async (p) => { structureCalls.push(p); return [{ title: 't', summary: 's', keywords: [] }] },
    },
  }
  return loadFile(path.join(root, 'app/api/candidates/perplexity/route.ts'), stubs, h.globals)
}
// 화면이 확인한 회원은 요청 머리글 x-expected-member로만 보낸다(주소·본문·로그에 없음).
const req = (b, expected) => ({ json: async () => b, headers: { get: (n) => (String(n).toLowerCase() === 'x-expected-member' ? expected ?? null : null) } })

test('route: invalid saved setting -> 400 code setting with zero provider calls, zero structuring, zero saving', async () => {
  for (const setting of [{ mode: 'search_model', model: 'gpt-6-luna' }, { mode: 'weird' }, 'garbage']) {
    const h = harness(() => json(searchHit))
    const structureCalls = []
    const inserts = []
    const res = await loadCandidateRoute(h, structureCalls, inserts).POST(req({ topic: '주제', perplexitySetting: setting }, 'member-1'))
    assert.equal(res.status, 400)
    assert.equal(res.body.code, 'setting')
    assert.equal(h.calls.length, 0)
    assert.equal(structureCalls.length, 0)
    assert.equal(inserts.length, 0)
  }
})

test('member match: browser A but server B -> zero key lookups, zero provider calls, zero structuring/saving; same member ok; old Sonar call without fields still works', async () => {
  const run = async (body, expected, authUser) => {
    const h = harness((url) => (url.endsWith('/search') ? json(searchHit) : url.endsWith('/v1/agent') ? agentOk('정리') : json({ choices: [{ message: { content: '정리' } }] })))
    const structureCalls = []
    const inserts = []
    const keyCalls = []
    const res = await loadCandidateRoute(h, structureCalls, inserts, { authUser, keyCalls }).POST(req(body, expected))
    return { res, h, structureCalls, inserts, keyCalls }
  }
  const paid = { topic: '주제', categoryId: 3, perplexitySetting: { mode: 'search_model', model: 'perplexity/glm-5.3' } }
  // 브라우저 A → 서버 B, 또는 기대 회원 누락: 새 방식은 0회
  for (const [expected, authUser] of [['member-a', 'member-b'], [undefined, 'member-b'], ['', 'member-b']]) {
    const r = await run(paid, expected, authUser)
    assert.equal(r.res.status, 409, String(expected))
    assert.equal(r.res.body.code, 'member_mismatch')
    assert.ok(!JSON.stringify(r.res.body).includes('member-a') && !JSON.stringify(r.res.body).includes('member-b'), 'no member id in the response')
    assert.equal(r.keyCalls.length, 0)
    assert.equal(r.h.calls.length, 0)
    assert.equal(r.structureCalls.length, 0)
    assert.equal(r.inserts.length, 0)
  }
  // 저장 설정 없이 기대 회원만 어긋나도 막음(키 조회 전)
  const mismatchSonar = await run({ topic: '주제' }, 'member-a', 'member-b')
  assert.equal(mismatchSonar.res.status, 409)
  assert.equal(mismatchSonar.keyCalls.length, 0)
  // 같은 회원 → 정상
  const ok = await run(paid, 'member-b', 'member-b')
  assert.equal(ok.res.status, 200)
  assert.equal(ok.h.calls.length, 2)
  // 예전 방식(설정·기대 회원 필드 없음) → 기본 방식(Agent API) 1회
  const legacy = await run({ topic: '주제' }, undefined, 'member-b')
  assert.equal(legacy.res.status, 200)
  assert.equal(legacy.h.calls.length, 1)
  assert.equal(legacy.h.calls[0].url, 'https://api.perplexity.ai/v1/agent')
  assert.equal(JSON.parse(legacy.h.calls[0].init.body).effort, 'fast')
})

// ---------- 모의 종단: 설정에서 고름 → 입력 보존 → 실제 요청 본문 ----------
test('end to end (mock): choose a model in settings, keep inputs across the settings trip, and send the real request bodies', async () => {
  const storage = memoryStorage()
  const M = loadModels(storage)
  // 1. 후보 화면에서 주제·카테고리 입력 후 설정으로 이동(초안 보관)
  const draftSrc = fs.readFileSync(path.join(root, 'utils/collectDraft.ts'), 'utf8')
  const D = { exports: {} }
  new Function('module', 'exports', ts.transpileModule(draftSrc, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText)(D, D.exports)
  const tab = new Map()
  const tabStore = { get length() { return tab.size }, key: (i) => [...tab.keys()][i] ?? null, getItem: (k) => (tab.has(k) ? tab.get(k) : null), setItem: (k, v) => tab.set(k, String(v)), removeItem: (k) => tab.delete(k) }
  D.exports.saveCollectDraft(tabStore, 'member-1', { method: 'perplexity', topic: '전기차', categoryId: '3' }, 1000)
  // 2. 설정에서 검색+모델 선택(저장)
  assert.equal(M.savePerplexitySetting('member-1', { mode: 'search_model', model: 'perplexity/glm-5.3' }), 'saved')
  // 3. 후보 화면 복귀: 입력 복원
  const restored = D.exports.takeCollectDraft(tabStore, 'member-1', 2000)
  assert.deepEqual(JSON.parse(JSON.stringify(restored)), { method: 'perplexity', topic: '전기차', categoryId: '3' })
  // 4. 「수집」: 화면이 저장 설정을 실어 보냄 → 라우트 → 실제 요청 본문
  const saved = M.readSavedPerplexitySetting('member-1')
  assert.equal(M.validatePerplexitySetting(saved).ok, true)
  // 같은 브라우저의 다른 회원은 이 선택을 읽지 못한다
  assert.equal(M.readSavedPerplexitySetting('member-2'), null)
  const h = harness((url) => (url.endsWith('/search') ? json(searchHit) : json({ choices: [{ message: { content: '정리' } }] })))
  const structureCalls = []
  const inserts = []
  const res = await loadCandidateRoute(h, structureCalls, inserts).POST(req({ topic: restored.topic, categoryId: Number(restored.categoryId), perplexitySetting: saved }, 'member-1'))
  assert.equal(res.status, 200)
  assert.deepEqual(h.calls.map((c) => c.url), ['https://api.perplexity.ai/search', 'https://api.perplexity.ai/orchestrator/v1/chat/completions'])
  assert.equal(JSON.parse(h.calls[0].init.body).query, '전기차')
  assert.equal(JSON.parse(h.calls[1].init.body).model, 'perplexity/glm-5.3')
  for (const c of h.calls) assert.equal(c.init.headers.Authorization, `Bearer ${KEY}`, 'member own key')
  assert.equal(structureCalls.length, 1)
  assert.equal(structureCalls[0].rawText, '정리')
  assert.equal(inserts[0][0].source_input, '전기차')
  assert.equal(inserts[0][0].category_id, 3)
  // 5. 저장 설정을 지운 회원은 다시 기본 방식(Agent API)
  storage.m.clear()
  const h2 = harness(() => agentOk('결과'))
  const res2 = await loadCandidateRoute(h2, [], []).POST(req({ topic: '전기차' }))
  assert.equal(res2.status, 200)
  assert.equal(h2.calls[0].url, 'https://api.perplexity.ai/v1/agent')
  assert.equal(JSON.parse(h2.calls[0].init.body).effort, 'fast')
})

// ---------- S3 모델 목록 확인 ----------
function loadModelsRoute(respond, key = KEY, authUser = 'member-1') {
  const h = harness(respond)
  const keyCalls = []
  const stubs = {
    ...baseStubs,
    'next/server': { NextResponse: { json: (b, init) => ({ body: b, status: (init && init.status) || 200, headers: (init && init.headers) || {} }) } },
    '@/blog/utils/supabase/admin': { createAdminClient: () => ({}) },
    '@/blog/utils/access': { checkProgramAccessApi: async () => ({ allowed: true, user: { id: authUser } }) },
    '@/blog/utils/apiKeys': { resolveApiKey: async () => { keyCalls.push(1); return key } },
  }
  return { route: loadFile(path.join(root, 'app/api/perplexity/models/route.ts'), stubs, h.globals), h, keyCalls }
}

test('S3 models route: ids the member tier can call, private no-store, one GET with the member key', async () => {
  const { route, h } = loadModelsRoute(() => json({ object: 'list', data: [{ id: 'perplexity/glm-5.3' }, { id: 'openai/gpt-6-luna' }, { id: 7 }] }))
  const res = await route.GET(req(undefined, 'member-1'))
  assert.equal(res.status, 200)
  assert.deepEqual(res.body.models, ['perplexity/glm-5.3', 'openai/gpt-6-luna'])
  assert.equal(h.calls.length, 1)
  assert.equal(h.calls[0].url, 'https://api.perplexity.ai/orchestrator/v1/models')
  assert.equal(h.calls[0].init.headers.Authorization, `Bearer ${KEY}`)
  assert.match(String(res.headers['Cache-Control']), /private, no-store/)
})

test('S3/S4 models route: no key, refusals classified without raw body and without claiming sign-up credits', async () => {
  const none = loadModelsRoute(() => json({}), null)
  const r0 = await none.route.GET(req(undefined, 'member-1'))
  assert.equal(r0.body.code, 'no_key')
  assert.equal(none.h.calls.length, 0)
  for (const [status, code] of [[401, 'auth'], [402, 'tier_or_balance'], [403, 'forbidden']]) {
    const { route } = loadModelsRoute(() => new Response(RAW, { status }))
    const res = await route.GET(req(undefined, 'member-1'))
    assert.equal(res.body.code, code)
    assert.ok(!JSON.stringify(res.body).includes(RAW))
    assert.doesNotMatch(String(res.body.error), /가입 크레딧만/)
  }
})

test('models route: missing or mismatched expected member -> blocked before key lookup and provider call', async () => {
  for (const expected of [undefined, '', 'member-a']) {
    const { route, h, keyCalls } = loadModelsRoute(() => json({ data: [{ id: 'perplexity/glm-5.3' }] }), KEY, 'member-b')
    const res = await route.GET(req(undefined, expected))
    assert.equal(res.status, 409, String(expected))
    assert.equal(res.body.code, 'member_mismatch')
    assert.equal(keyCalls.length, 0)
    assert.equal(h.calls.length, 0)
  }
})

// ---------- 화면 ----------
test('screens: settings card picker, tier groups, check button, cautious refusal text, search-only path, cost; candidates send the saved setting', () => {
  const row = fs.readFileSync(path.join(root, 'app/settings/ApiKeyRow.tsx'), 'utf8')
  assert.match(row, /provider === 'perplexity' && userId && <PerplexityPreference/)
  const card = fs.readFileSync(path.join(root, 'components/settings/PerplexityPreference.tsx'), 'utf8')
  for (const re of [/내 키로 사용 가능 모델 확인/, /<optgroup/, /groupPerplexityModels\(/, /perplexityModelLabel\(/, /PERPLEXITY_ACCESS_NOTICE/, /PERPLEXITY_MODE_INFO/, /검색만으로/, /\/api\/perplexity\/models/, /savePerplexitySetting\(/]) assert.match(card, re)
  assert.doesNotMatch(card, /가입 크레딧만으로는/)
  // 회원별: 카드는 설정 페이지가 확인한 회원 id로만 읽고 쓰며, 회원이 바뀌면 상태를 비우고 늦게 온 목록 응답은 버린다
  assert.match(card, /readSavedPerplexitySetting\(userId\)/)
  assert.match(card, /savePerplexitySetting\(userId,/)
  assert.match(card, /if \(!isCurrentMember\(\)\) return/)
  const settings = fs.readFileSync(path.join(root, 'app/settings/page.tsx'), 'utf8')
  assert.match(settings, /userId=\{ticket\.owner\}/)
  assert.match(row, /<PerplexityPreference userId=\{userId\} isCurrentMember=\{isCurrentMember\}/)
  const page = fs.readFileSync(path.join(root, 'app/candidates/page.tsx'), 'utf8')
  assert.match(page, /readSavedPerplexitySetting\(ticket\.owner\)/)
  // 요청 직전 지금 로그인한 회원이 화면이 읽은 회원과 같아야 보낸다
  assert.match(page, /data\?\.user\?\.id !== ticket\.owner/)
  assert.match(page, /'x-expected-member': ticket\.owner/)
  assert.match(card, /'x-expected-member': userId/)
  assert.match(page, /validatePerplexitySetting\(/)
  assert.match(page, /perplexitySetting/)
  assert.ok(!/setTimeout\([^)]*handle(Collect|PerplexitySubmit)/.test(page), 'no automatic retry')
})
