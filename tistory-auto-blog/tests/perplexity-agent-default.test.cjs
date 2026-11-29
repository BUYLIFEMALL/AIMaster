// 2026-11-28 (CC-BLOG-01, Master msg_652b26acefe1 BLOG-AUTO-AGENT-DEFAULT-CANDIDATE): 기본(sonar) 수집을 공식 Agent API로 옮긴 뒤의 동작.
// 1회 요청(effort fast, 출력 상한 2000) · 답변 글 + 출처 목록(최대 10개, 중복 제거) · 끊김/실패/빈 답변은 정리·저장 전에 멈춤 · 키·원문 비노출.
// 외부 호출 0(모의 fetch만).
const { test } = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const ts = require('typescript')

const root = path.resolve(__dirname, '..')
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
const json = (o, status = 200) => new Response(JSON.stringify(o), { status })
const msg = (text, annotations) => ({ type: 'message', content: [{ type: 'output_text', text, ...(annotations ? { annotations } : {}) }] })

function loadCollector(respond) {
  const calls = []
  const logs = []
  const fakeFetch = async (url, init) => { calls.push({ url: String(url), init }); return respond(String(url), init) }
  const fakeConsole = { ...console, warn: (...a) => logs.push(a.join(' ')), error: (...a) => logs.push(a.join(' ')), log: (...a) => logs.push(a.join(' ')) }
  const collector = loadFile(path.join(root, 'utils/ai/collector.ts'), baseStubs, { fetch: fakeFetch, console: fakeConsole })
  return { collector, calls, logs }
}
const C = loadCollector(() => json({})).collector

test('report text: answer text then a 「출처:」 list from search_results with their [id] labels', () => {
  const text = C.readAgentReportText({
    status: 'completed',
    output: [
      { type: 'search_results', results: [{ id: 1, url: 'https://news.example/a' }, { id: 2, url: 'https://news.example/b' }] },
      msg('전기차 보조금이 바뀐다 [1][2]'),
    ],
  })
  assert.equal(text, '전기차 보조금이 바뀐다 [1][2]\n\n출처:\n[1] https://news.example/a\n[2] https://news.example/b')
})

test('report text: several text parts are joined; no sources means plain text', () => {
  const text = C.readAgentReportText({ status: 'completed', output: [msg('첫째'), { type: 'message', content: [{ type: 'output_text', text: '둘째' }, { type: 'reasoning', text: '숨김' }] }] })
  assert.equal(text, '첫째\n둘째')
})

test('report text: sources are deduped, non-web addresses dropped, at most 10, missing ids get the smallest unused number', () => {
  const results = [
    { id: 1, url: 'https://dup.example/x' },
    { id: 2, url: 'https://dup.example/x' },
    { id: 3, url: 'javascript:alert(1)' },
    { id: 4, url: 'ftp://files.example/y' },
    { url: 'https://noid.example/z' },
  ]
  for (let i = 0; i < 12; i++) results.push({ id: 10 + i, url: `https://many.example/${i}` })
  const text = C.readAgentReportText({ status: 'completed', output: [{ type: 'search_results', results }, msg('본문')] })
  const lines = text.split('\n출처:\n')[1].split('\n')
  assert.equal(lines.length, 10)
  assert.equal(lines[0], '[1] https://dup.example/x')
  // 남긴 10개의 명시 번호는 1, 10~17 → 번호 없는 항목은 아직 안 쓴 가장 작은 번호 2
  assert.equal(lines[1], '[2] https://noid.example/z', 'an entry without id gets the smallest unused number')
  assert.ok(!text.includes('javascript:') && !text.includes('ftp://'))
  assert.equal(new Set(lines.map((l) => l.split(' ')[1])).size, lines.length)
  assert.equal(new Set(lines.map((l) => l.split(' ')[0])).size, lines.length, 'labels are unique')
})

// 2026-11-28 Mac 독립 검수(CX-QA-01 msg_2dce69839420 / Master msg_0954659dad91) 반례 2건과 그 주변
const sourcesOf = (results) => {
  const text = C.readAgentReportText({ status: 'completed', output: [{ type: 'search_results', results }, msg('본문')] })
  const at = text.indexOf('\n출처:\n')
  return at < 0 ? [] : text.slice(at + 5).split('\n')
}

test('QA counterexample 1: addresses the URL parser rejects or without a host are dropped', () => {
  const bad = ['https://?', 'https://', 'http://', 'https://#frag', 'http://:80', 'https://exa mple.com', 'https://[::1', ' HTTPS:// ']
  assert.deepEqual(sourcesOf(bad.map((url, i) => ({ id: i + 1, url }))), [])
  assert.deepEqual(sourcesOf([{ id: 1, url: 'https://?' }, { id: 2, url: 'https://ok.example/a' }]), ['[2] https://ok.example/a'])
  // 정상 주소는 그대로(앞뒤 공백만 제거, 대문자 스킴·포트·한글 경로 허용)
  assert.deepEqual(sourcesOf([{ id: 1, url: '  HTTPS://Ok.Example:8443/글?q=1#x  ' }]), ['[1] HTTPS://Ok.Example:8443/글?q=1#x'])
  // annotations도 같은 검사
  const text = C.readAgentReportText({ status: 'completed', output: [msg('본문', [{ url: 'https://?' }, { url: 'https://b.example' }])] })
  assert.equal(text, '본문\n\n출처:\n[1] https://b.example')
})

test('QA counterexample 2: explicit numbers are kept and unnumbered entries never share a number', () => {
  // 명시 2 다음 무번호 → 무번호는 1(2를 같이 쓰지 않음)
  assert.deepEqual(sourcesOf([{ id: 2, url: 'https://a.example' }, { url: 'https://b.example' }]), ['[2] https://a.example', '[1] https://b.example'])
  // 뒤에 오는 명시 번호를 앞의 무번호가 빼앗지 않음
  assert.deepEqual(sourcesOf([{ url: 'https://a.example' }, { url: 'https://b.example' }, { id: 1, url: 'https://c.example' }, { id: 3, url: 'https://d.example' }]),
    ['[2] https://a.example', '[4] https://b.example', '[1] https://c.example', '[3] https://d.example'])
  // 같은 명시 번호가 다른 주소에 두 번 → 처음 것은 유지, 뒤의 것은 빈 번호
  assert.deepEqual(sourcesOf([{ id: 2, url: 'https://a.example' }, { id: 2, url: 'https://b.example' }]), ['[2] https://a.example', '[1] https://b.example'])
  // 문자열 숫자는 인정, 0·음수·소수·숫자 아닌 값은 번호 없음
  assert.deepEqual(sourcesOf([{ id: '3', url: 'https://a.example' }, { id: 0, url: 'https://b.example' }, { id: -1, url: 'https://c.example' }, { id: 1.5, url: 'https://d.example' }, { id: 'x', url: 'https://e.example' }]),
    ['[3] https://a.example', '[1] https://b.example', '[2] https://c.example', '[4] https://d.example', '[5] https://e.example'])
  // 같은 주소가 번호를 바꿔 다시 나오면 처음 것(번호 포함)만
  assert.deepEqual(sourcesOf([{ id: 5, url: 'https://a.example' }, { id: 6, url: 'https://a.example' }, { url: 'https://b.example' }]), ['[5] https://a.example', '[1] https://b.example'])
})

test('QA regression: 10-source cap counts only kept entries, labels stay unique, cited numbers inside the cap are unchanged', () => {
  const results = []
  for (let i = 0; i < 6; i++) results.push({ url: `https://noid.example/${i}` })
  for (let i = 0; i < 8; i++) results.push({ id: i + 1, url: `https://cited.example/${i}` })
  const lines = sourcesOf(results)
  assert.equal(lines.length, 10)
  assert.equal(new Set(lines.map((l) => l.split(' ')[0])).size, 10, 'labels are unique')
  // 남긴 명시 번호 1~4는 그대로, 무번호 6개는 5~10
  assert.deepEqual(lines.slice(6), ['[1] https://cited.example/0', '[2] https://cited.example/1', '[3] https://cited.example/2', '[4] https://cited.example/3'])
  assert.deepEqual(lines.slice(0, 6).map((l) => l.split(' ')[0]), ['[5]', '[6]', '[7]', '[8]', '[9]', '[10]'])
})

test('report text: without search_results, annotation urls are used as sources', () => {
  const text = C.readAgentReportText({ status: 'completed', output: [msg('본문', [{ url: 'https://a.example' }, { url: 'https://a.example' }, { url: 'not a url' }, { url: 'https://b.example' }])] })
  assert.equal(text, '본문\n\n출처:\n[1] https://a.example\n[2] https://b.example')
})

test('report text: incomplete, failed, empty and malformed responses throw before structuring', () => {
  assert.throws(() => C.readAgentReportText({ status: 'incomplete', output: [msg('끊긴 답')] }), (e) => e.message === C.PERPLEXITY_TRUNCATED_MESSAGE)
  assert.throws(() => C.readAgentReportText({ status: 'failed' }), /만들지 못했습니다/)
  for (const bad of [null, undefined, {}, { output: 'x' }, { status: 'completed', output: [] }, { status: 'completed', output: [msg('   ')] }, { output: [{ type: 'message', content: [{ type: 'output_text', text: 7 }] }] }]) {
    assert.throws(() => C.readAgentReportText(bad), /빈 응답/, JSON.stringify(bad))
  }
})

test('collector: default and sonar settings send exactly one Agent API call with the member key and the output cap', async () => {
  for (const setting of [undefined, null, { mode: 'sonar' }]) {
    const { collector, calls } = loadCollector(() => json({ status: 'completed', output: [msg('결과')] }))
    assert.equal(await collector.searchPerplexityTrending('주제', KEY, setting), '결과')
    assert.equal(calls.length, 1)
    assert.equal(calls[0].url, 'https://api.perplexity.ai/v1/agent')
    assert.equal(calls[0].init.method, 'POST')
    assert.equal(calls[0].init.headers.Authorization, `Bearer ${KEY}`)
    const b = JSON.parse(calls[0].init.body)
    assert.deepEqual(b, { effort: 'fast', instructions: b.instructions, input: '주제: 주제', max_output_tokens: collector.PERPLEXITY_AGENT_OUTPUT_CAP })
    assert.equal(collector.PERPLEXITY_AGENT_OUTPUT_CAP, 2000)
    assert.ok(typeof b.instructions === 'string' && b.instructions.length > 20)
  }
})

test('collector: an incomplete (truncated) run stops with the truncation message, one request, no key in message or logs', async () => {
  const { collector, calls, logs } = loadCollector(() => json({ status: 'incomplete', output: [msg('끊긴 답')] }))
  await assert.rejects(collector.searchPerplexityTrending('주제', KEY), (e) => e.message === collector.PERPLEXITY_TRUNCATED_MESSAGE && !e.message.includes(KEY))
  assert.equal(calls.length, 1, 'no automatic retry')
  assert.ok(!logs.join('\n').includes(KEY))
})

function loadRoute(respond) {
  const { collector, calls } = loadCollector(respond)
  const structureCalls = []
  const inserts = []
  const fakeAdmin = { from: () => ({ insert: async (rows) => { inserts.push(rows); return { error: null } } }) }
  const stubs = {
    ...baseStubs,
    'next/server': { NextResponse: { json: (b, init) => ({ body: b, status: (init && init.status) || 200 }) } },
    '@/blog/utils/supabase/admin': { createAdminClient: () => fakeAdmin },
    '@/blog/utils/access': { checkProgramAccessApi: async () => ({ allowed: true, user: { id: 'member-1' } }) },
    '@/blog/utils/apiKeys': { resolveApiKey: async (_s, _u, p) => (p === 'perplexity' ? KEY : 'sk-mock') },
    '@/blog/utils/ai/collector': {
      ...collector,
      structureBlogCandidates: async (input) => { structureCalls.push(input && input.rawText); return [{ title: '후보', summary: '요약', keywords: ['k'] }] },
    },
    '@/blog/utils/ai/perplexityErrors': loadFile(path.join(root, 'utils/ai/perplexityErrors.ts'), baseStubs, {}),
    '@/blog/utils/ai/perplexityModels': loadFile(path.join(root, 'utils/ai/perplexityModels.ts'), baseStubs, {}),
    '@/blog/utils/expectedMember': loadFile(path.join(root, 'utils/expectedMember.ts'), baseStubs, {}),
  }
  const route = loadFile(path.join(root, 'app/api/candidates/perplexity/route.ts'), stubs, {})
  return { route, calls, structureCalls, inserts }
}
const req = (b) => ({ json: async () => b, headers: { get: () => null } })

test('route: success structures the answer with its sources once and saves once', async () => {
  const r = loadRoute(() => json({ status: 'completed', output: [{ type: 'search_results', results: [{ id: 1, url: 'https://news.example/a' }] }, msg('화제 정리 [1]')] }))
  const res = await r.route.POST(req({ topic: '주제', categoryId: 3 }))
  assert.equal(res.status, 200)
  assert.equal(r.calls.length, 1)
  assert.deepEqual(r.structureCalls, ['화제 정리 [1]\n\n출처:\n[1] https://news.example/a'])
  assert.equal(r.inserts.length, 1)
  assert.equal(r.inserts[0][0].source_input, '주제')
})

test('route: truncated, failed or empty answers never reach structuring or saving', async () => {
  for (const [payload, pattern] of [
    [{ status: 'incomplete', output: [msg('끊긴 답')] }, /길이 제한/],
    [{ status: 'failed' }, /만들지 못했습니다/],
    [{ status: 'completed', output: [] }, /빈 응답/],
  ]) {
    const r = loadRoute(() => json(payload))
    const res = await r.route.POST(req({ topic: '주제', categoryId: 3 }))
    assert.equal(res.status, 500, JSON.stringify(payload))
    assert.match(res.body.error, pattern)
    assert.ok(!JSON.stringify(res.body).includes(KEY))
    assert.equal(r.calls.length, 1)
    assert.equal(r.structureCalls.length, 0)
    assert.equal(r.inserts.length, 0)
  }
})

test('route: a 401 from the Agent API is still classified as a key problem (no structuring)', async () => {
  const r = loadRoute(() => json({ error: { type: 'invalid_api_key', message: 'Invalid API key provided' } }, 401))
  const res = await r.route.POST(req({ topic: '주제' }))
  assert.equal(res.status, 401)
  assert.equal(res.body.code, 'auth')
  assert.equal(r.structureCalls.length, 0)
  assert.equal(r.inserts.length, 0)
})

// 2026-11-30 (맥 독립 반례 msg_b586eb57a562, Master msg_65ee86a48e1a): 명시적 completed만 통과.
// in_progress·알 수 없는 값·상태 없음은 output_text가 있어도 부분 답변일 수 있으므로 정리·저장 전에 멈춘다.
const NOT_COMPLETED = [
  ['in_progress', { status: 'in_progress', output: [msg('반쯤 만든 답 [1]')] }],
  ['unknown status', { status: 'queued_or_new_value', output: [msg('알 수 없는 상태의 답')] }],
  ['missing status', { output: [{ type: 'search_results', results: [{ id: 1, url: 'https://news.example/a' }] }, msg('상태 없는 답')] }],
]

test('report text: in_progress, unknown or missing status with output_text is rejected (not treated as a finished answer)', () => {
  for (const [name, payload] of NOT_COMPLETED) {
    assert.throws(() => C.readAgentReportText(payload), (e) => e.message === C.PERPLEXITY_NOT_COMPLETED_MESSAGE, name)
  }
  // 대조: 같은 글이라도 completed면 통과
  assert.equal(C.readAgentReportText({ status: 'completed', output: [msg('끝난 답')] }), '끝난 답')
})

test('collector: not-completed answers stop after one request, no retry, no key in message or logs', async () => {
  for (const [name, payload] of NOT_COMPLETED) {
    const { collector, calls, logs } = loadCollector(() => json(payload))
    await assert.rejects(collector.searchPerplexityTrending('주제', KEY), (e) => e.message === collector.PERPLEXITY_NOT_COMPLETED_MESSAGE && !e.message.includes(KEY), name)
    assert.equal(calls.length, 1, `${name}: no automatic retry`)
    assert.ok(!logs.join('\n').includes(KEY), name)
  }
})

test('route: not-completed answers never reach structuring or saving', async () => {
  for (const [name, payload] of NOT_COMPLETED) {
    const r = loadRoute(() => json(payload))
    const res = await r.route.POST(req({ topic: '주제', categoryId: 3 }))
    assert.equal(res.status, 500, name)
    assert.match(res.body.error, /완료 상태로 오지 않아/, name)
    assert.ok(!JSON.stringify(res.body).includes(KEY), name)
    assert.equal(r.calls.length, 1, name)
    assert.equal(r.structureCalls.length, 0, `${name}: no structuring`)
    assert.equal(r.inserts.length, 0, `${name}: no saving`)
  }
})
