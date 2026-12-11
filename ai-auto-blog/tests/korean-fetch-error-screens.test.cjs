// 2026-12-09 (Claude-blog, SUBM-71 R2 후보 2 후속): 검수(QA-SUBM-20261209-71R2-C2)의 추가 시험 qa-c2-extra를 앱 시험으로 옮겼다.
// 수정 화면(app/posts/[id]/edit/page.tsx) 불러오기·저장의 한국어 안내와, 생성 화면의 기존 경로(API 키 이동·잠금 풀림·먼저 확인 문구)를 실제 React로 확인한다.
// 틀(가짜 모듈·jsdom 찾기·AIFORM_* 환경 변수)은 korean-fetch-error.test.cjs와 같다. 서버·DB·AI 호출 0.
const { test } = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const { createRequire } = require('node:module')

const root = path.resolve(process.env.AIFORM_APP_ROOT || path.resolve(__dirname, '..'))
const overlay = process.env.AIFORM_OVERLAY ? path.resolve(process.env.AIFORM_OVERLAY) : null
const pageFile = path.resolve(process.env.AIFORM_PAGE || path.join(root, 'app/write/ai-form/page.tsx'))
const pageHome = path.join(root, 'app/write/ai-form')
const appRequire = createRequire(path.join(root, 'package.json'))
const ts = appRequire('typescript')

const cache = new Map()
const stubs = {}
function resolveLocal(rel) {
  for (const base of [overlay, root].filter(Boolean)) {
    for (const ext of ['', '.ts', '.tsx', '.js', '.cjs', '/index.ts', '/index.tsx', '/index.js']) {
      const f = path.join(base, rel) + ext
      if (fs.existsSync(f) && fs.statSync(f).isFile()) return f
    }
  }
  return null
}
function load(file) {
  if (cache.has(file)) return cache.get(file).exports
  const mod = { exports: {} }
  cache.set(file, mod)
  if (file.endsWith('.css')) return mod.exports
  const code = ts.transpileModule(fs.readFileSync(file, 'utf8'), {
    fileName: file,
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020, jsx: ts.JsxEmit.ReactJSX, esModuleInterop: true },
  }).outputText
  const home = file === pageFile ? pageHome : path.dirname(file)
  const req = (spec) => {
    if (stubs[spec]) return stubs[spec]
    let local = null
    if (spec.startsWith('@/blog/')) local = resolveLocal(spec.slice(7))
    else if (spec.startsWith('@/')) local = resolveLocal(spec.slice(2))
    else if (spec.startsWith('.')) {
      const abs = path.resolve(home, spec)
      const rel = path.relative(root, abs)
      local = resolveLocal(rel.startsWith('..') ? abs : rel)
    }
    if (local) return load(local)
    if (spec.startsWith('@/') || spec.startsWith('.')) throw new Error('찾지 못한 모듈: ' + spec + ' (' + file + ')')
    return appRequire(spec)
  }
  new Function('require', 'module', 'exports', '__filename', '__dirname', code)(req, mod, mod.exports, file, home)
  return mod.exports
}

const helperFile = resolveLocal('utils/koreanFetchError')
assert.ok(helperFile, 'utils/koreanFetchError.ts가 있어야 합니다')
const K = load(helperFile)
const html504 = () => new Response('<html><body>An error occurred with your deployment FUNCTION_INVOCATION_TIMEOUT</body></html>', { status: 504, headers: { 'Content-Type': 'text/html' } })
const noEnglishParse = (m) => !/Unexpected|JSON|token|Failed to fetch|network/i.test(m)

// ---- 실제 화면(AI 글 생성) ----
function findJsdom() {
  for (const c of ['jsdom', process.env.AIMASTER_JSDOM_PATH, path.resolve(root, '../ai-work-workspace/node_modules/jsdom')].filter(Boolean)) {
    try { return appRequire(c) } catch { /* 다음 후보 */ }
  }
  return null
}
const jsdomModule = findJsdom()
const skip = jsdomModule ? false : 'NOT_RUN: jsdom을 찾지 못했습니다(AIMASTER_JSDOM_PATH로 지정 가능)'
const TOPIC = '오류 안내 시험 주제'
const state = { alerts: [], next: null, confirms: [], confirmAnswer: false, pushes: [], postGet: null, postPut: null, puts: 0, locations: [] }
let React, act, createRoot, dom, Page, EditPage
if (jsdomModule) {
  dom = new jsdomModule.JSDOM('<!doctype html><html><body></body></html>', { pretendToBeVisual: true, url: 'https://example.test/write/ai-form' })
  const g = globalThis
  for (const k of ['window', 'document', 'navigator', 'HTMLElement', 'HTMLFormElement', 'Node', 'Event', 'MouseEvent', 'KeyboardEvent', 'MutationObserver', 'localStorage', 'getComputedStyle', 'requestAnimationFrame', 'cancelAnimationFrame']) {
    const v = k === 'window' ? dom.window : dom.window[k]
    Object.defineProperty(g, k, { value: typeof v === 'function' && /^[a-z]/.test(k) ? v.bind(dom.window) : v, configurable: true, writable: true })
  }
  g.self = dom.window
  g.IS_REACT_ACT_ENVIRONMENT = true
  dom.window.alert = g.alert = (m) => state.alerts.push(String(m))
  dom.window.confirm = g.confirm = (m) => { state.confirms.push(String(m)); return state.confirmAnswer }
  dom.window.scrollTo = () => {}
  dom.window.HTMLElement.prototype.scrollIntoView = function () {}
  const chain = () => { const r = { data: [], error: null }; const p = new Proxy(function () {}, { get: (_t, k) => (k === 'then' ? (a, b) => Promise.resolve(r).then(a, b) : () => p), apply: () => p }); return p }
  stubs['next/navigation'] = {
    useRouter: () => ({ push(u) { state.pushes.push(String(u)) }, replace() {}, refresh() {}, back() {}, prefetch() {} }),
    useParams: () => ({ id: 'p1' }),
    useSearchParams: () => new URLSearchParams({ topic: TOPIC }),
    usePathname: () => '/write/ai-form',
  }
  stubs['@/utils/supabase/client'] = {
    createClient: () => ({
      auth: {
        getUser: () => Promise.resolve({ data: { user: { id: 'u1', email: 'tester@example.com' } } }),
        getSession: () => Promise.resolve({ data: { session: null } }),
        onAuthStateChange: () => ({ data: { subscription: { unsubscribe() {} } } }),
      },
      from: () => chain(), rpc: () => chain(),
    }),
  }
  g.fetch = dom.window.fetch = (url, init) => {
    if (String(url).includes('/api/auto-post') && init && init.method === 'POST') return state.next()
    if (String(url).includes('/api/posts/p1') && init && init.method === 'PUT') { state.puts++; return state.postPut() }
    if (String(url).includes('/api/posts/p1') && state.postGet) return state.postGet()
    return Promise.resolve(new Response('{}', { status: 200, headers: { 'Content-Type': 'application/json' } }))
  }
  React = appRequire('react')
  act = React.act
  createRoot = appRequire('react-dom/client').createRoot
  Page = load(pageFile).default
  stubs['@/blog/components/RichTextEditor'] = { __esModule: true, default: (p) => React.createElement('textarea', { 'data-rte': '1', value: p.value || p.content || '', onChange() {} }) }
  EditPage = load(path.join(root, 'app/posts/[id]/edit/page.tsx')).default
}
async function settle() { for (let i = 0; i < 5; i++) await act(async () => { await new Promise((r) => setTimeout(r, 0)) }) }
async function generateWith(next) {
  state.alerts = []; state.next = next
  const host = document.createElement('div'); document.body.appendChild(host)
  const r = createRoot(host)
  await act(async () => { r.render(React.createElement(Page)) })
  await settle()
  const submit = host.querySelector('form button[type="submit"]')
  assert.ok(submit, '「AI 글 생성」 제출 버튼이 있어야 합니다')
  await act(async () => { submit.click() })
  await settle()
  await act(async () => r.unmount())
  assert.equal(state.alerts.length, 1, '안내가 한 번 떠야 합니다')
  return state.alerts[0]
}


const J = (o, st) => () => Promise.resolve(new Response(JSON.stringify(o), { status: st, headers: { 'Content-Type': 'application/json' } }))
async function generateRaw(next, answer) {
  Object.assign(state, { alerts: [], confirms: [], pushes: [], next, confirmAnswer: answer })
  const host = document.createElement('div'); document.body.appendChild(host)
  const r = createRoot(host)
  await act(async () => { r.render(React.createElement(Page)) }); await settle()
  await act(async () => { host.querySelector('form button[type="submit"]').click() }); await settle()
  const busy = host.querySelector('form button[type="submit"]').disabled
  await act(async () => r.unmount())
  return { alerts: state.alerts.slice(), confirms: state.confirms.slice(), pushes: state.pushes.slice(), busy }
}
test('회귀: API_KEY_REQUIRED는 지금처럼 확인창 → 「예」면 설정 화면으로 이동, 알림 없음', { skip }, async () => {
  const r = await generateRaw(J({ success: false, code: 'API_KEY_REQUIRED', error: 'AI 키를 먼저 등록해 주세요.' }, 400), true)
  assert.equal(r.confirms.length, 1); assert.match(r.confirms[0], /^AI 키를 먼저 등록해 주세요\.\n\n지금 설정 페이지로 이동할까요\?$/)
  assert.deepEqual(r.pushes.filter((u) => /\/settings$/.test(u)).length, 1, JSON.stringify(r.pushes))
  assert.equal(r.alerts.length, 0, JSON.stringify(r.alerts)); assert.equal(r.busy, false)
})
test('회귀: API_KEY_REQUIRED에서 「아니요」면 이동 없음', { skip }, async () => {
  const r = await generateRaw(J({ success: false, code: 'API_KEY_REQUIRED', error: 'AI 키를 먼저 등록해 주세요.' }, 400), false)
  assert.equal(r.confirms.length, 1); assert.equal(r.pushes.filter((u) => /settings/.test(u)).length, 0)
})
test('회귀: 실패 뒤 단추가 다시 눌린다(연타 방지 잠금 풀림)', { skip }, async () => {
  const r = await generateRaw(() => Promise.resolve(new Response('<html>504</html>', { status: 504 })), false)
  assert.equal(r.alerts.length, 1); assert.equal(r.busy, false)
})
test('화면: 생성 응답이 200인데 HTML(로그인 만료 페이지 등)이면 영어 없이 「먼저 확인」(코드 200)', { skip }, async () => {
  const r = await generateRaw(() => Promise.resolve(new Response('<!doctype html><html>login</html>', { status: 200, headers: { 'Content-Type': 'text/html' } })), false)
  assert.equal(r.alerts.length, 1); assert.ok(noEnglishParse(r.alerts[0]), r.alerts[0]); assert.match(r.alerts[0], /코드 200/); assert.match(r.alerts[0], /게시글 관리에서 먼저 확인/)
})
// ---- 수정 화면 ----
const POST = { data: { id: 'p1', title: '시험 제목', excerpt: '요약', content: '<p>본문</p>', category_ids: [], all_categories: [] } }
async function openEdit(get) {
  Object.assign(state, { alerts: [], postGet: get, puts: 0 })
  const host = document.createElement('div'); document.body.appendChild(host)
  const r = createRoot(host)
  await act(async () => { r.render(React.createElement(EditPage)) }); await settle()
  return { host, r }
}
test('수정 화면: 불러오기 200 HTML → 영어 없이 한국어(코드 200)', { skip }, async () => {
  const { host, r } = await openEdit(() => Promise.resolve(new Response('<html>x</html>', { status: 200 })))
  const t = host.textContent; await act(async () => r.unmount())
  assert.ok(noEnglishParse(t), t); assert.match(t, /서버 응답을 읽지 못했습니다\(코드 200\)/)
})
test('수정 화면: 불러오기 404는 기존 한국어 문구 그대로', { skip }, async () => {
  const { host, r } = await openEdit(J({ error: 'x' }, 404))
  const t = host.textContent; await act(async () => r.unmount()); assert.match(t, /게시글을 가져오는 데 실패했습니다\. \(Status: 404\)/)
})
test('수정 화면: 불러오기 연결 끊김 → 연결 확인 안내', { skip }, async () => {
  const { host, r } = await openEdit(() => Promise.reject(new TypeError('Failed to fetch')))
  const t = host.textContent; await act(async () => r.unmount()); assert.match(t, /서버에 연결하지 못했습니다/)
})
async function saveWith(put) {
  const { host, r } = await openEdit(J(POST, 200)); state.postPut = put
  const btn = [...host.querySelectorAll('button')].find((b) => /수정 완료/.test(b.textContent) && !b.disabled)
  assert.ok(btn, '저장 단추'); await act(async () => { btn.click() }); await settle()
  await act(async () => r.unmount()); return state.alerts.slice()
}
test('수정 저장: 응답이 JSON이 아니면 기존 「서버 응답 파싱 실패 (Status: N)」 그대로', { skip }, async () => {
  const a = await saveWith(() => Promise.resolve(new Response('<html>502</html>', { status: 502 })))
  assert.deepEqual(a, ['수정 실패: 서버 응답 파싱 실패 (Status: 502)']); assert.equal(state.puts, 1)
})
test('수정 저장: 서버 한국어 오류 그대로', { skip }, async () => {
  const a = await saveWith(J({ success: false, error: '제목이 비었습니다.' }, 400)); assert.deepEqual(a, ['수정 실패: 제목이 비었습니다.'])
})
test('수정 저장: 연결 끊김 → 연결 안내만(「서버 통신 오류:」 앞말 겹침 없음, 영어 없음)', { skip }, async () => {
  const a = await saveWith(() => Promise.reject(new TypeError('Failed to fetch')))
  assert.equal(a.length, 1); assert.match(a[0], /^서버에 연결하지 못했습니다/); assert.ok(noEnglishParse(a[0]), a[0])
})
test('수정 저장: 연결 끊김이 아닌 예외는 지금처럼 「서버 통신 오류: …」', { skip }, async () => {
  const a = await saveWith(() => Promise.reject(new Error('boom')))
  assert.deepEqual(a, ['서버 통신 오류: 수정 내용을 보내지 못했습니다.'])
})
