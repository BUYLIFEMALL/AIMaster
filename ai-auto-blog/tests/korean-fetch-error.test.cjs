// 2026-12-09 (Claude-blog, SUBM-71 R2 후보 2): fetch·응답 읽기 실패가 영어 원문으로 회원에게 보이지 않는지 확인한다.
// 1) utils/koreanFetchError.ts 단위 시험(진짜 Response 사용)  2) AI 글 생성 화면(app/write/ai-form/page.tsx)을 실제 React로 그려
//    /api/auto-post가 504 HTML·빈 본문·연결 끊김으로 끝날 때의 안내 확인.
// 가짜로 바꾸는 것: next/navigation·supabase 클라이언트·fetch·alert. 서버·DB·AI 호출 0.
// jsdom은 설치하지 않는다: require('jsdom') → AIMASTER_JSDOM_PATH → ../ai-work-workspace 사본, 없으면 화면 시험만 NOT_RUN.
// AIFORM_APP_ROOT(앱 기준)·AIFORM_PAGE(화면 파일)·AIFORM_OVERLAY(먼저 찾을 격리 앱 폴더)로 다른 판을 시험할 수 있다.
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

test('504 HTML 응답: 영어 파싱 오류 대신 상태 코드가 든 한국어 안내', async () => {
  await assert.rejects(K.readJsonResponse(html504()), (err) => {
    assert.ok(err instanceof K.ResponseReadError)
    assert.equal(err.status, 504)
    const m = K.toKoreanErrorMessage(err, '대체')
    assert.match(m, /코드 504/)
    assert.ok(noEnglishParse(m), m)
    return true
  })
})

test('빈 본문 500 응답: 한국어 안내(코드 500)', async () => {
  await assert.rejects(K.readJsonResponse(new Response('', { status: 500 })), (err) => {
    assert.match(K.toKoreanErrorMessage(err, '대체'), /서버 응답을 읽지 못했습니다\(코드 500\)/)
    return true
  })
})

test('연결 실패 TypeError(Failed to fetch·network error·Load failed) → 연결 확인 안내', () => {
  for (const msg of ['Failed to fetch', 'network error', 'NetworkError when attempting to fetch resource.', 'Load failed']) {
    assert.equal(K.toKoreanErrorMessage(new TypeError(msg), '대체'), K.NETWORK_ERROR_MESSAGE, msg)
  }
  // 코드 결함으로 생긴 TypeError는 연결 안내로 바꾸지 않는다
  assert.equal(K.toKoreanErrorMessage(new TypeError("Cannot read properties of undefined (reading 'x')"), '대체 문구'), '대체 문구')
})

test('정상 JSON(성공·실패 모두)은 지금처럼 그대로 읽고, 서버 한국어 오류 문장은 유지', async () => {
  assert.deepEqual(await K.readJsonResponse(new Response('{"success":true,"data":{"postId":"p1"}}', { status: 200 })), { success: true, data: { postId: 'p1' } })
  assert.deepEqual(await K.readJsonResponse(new Response('{"error":"API 키가 필요합니다.","code":"API_KEY_REQUIRED"}', { status: 400 })), { error: 'API 키가 필요합니다.', code: 'API_KEY_REQUIRED' })
  assert.equal(K.toKoreanErrorMessage(new Error('이미지 생성 한도를 넘었습니다.'), '대체'), '이미지 생성 한도를 넘었습니다.')
})

test('영어 서버 오류 문장 → 대체 한국어 문구, 원문은 console.warn에 남김', () => {
  const warned = []
  const orig = console.warn
  console.warn = (...a) => warned.push(a)
  try {
    assert.equal(K.toKoreanErrorMessage(new Error('Internal Server Error'), '저장 중 오류가 발생했습니다.'), '저장 중 오류가 발생했습니다.')
  } finally { console.warn = orig }
  assert.equal(warned.length, 1)
})

test('결과를 모르는 실패(응답 읽기·연결 끊김)만 「먼저 확인」 안내, 그 밖은 null', () => {
  const m1 = K.unknownOutcomeMessage(new K.ResponseReadError(504), '게시글 관리')
  assert.match(m1, /코드 504/); assert.match(m1, /이미 처리됐을 수/); assert.match(m1, /게시글 관리에서 먼저 확인/)
  assert.doesNotMatch(m1, /잠시 뒤 다시 시도해 주세요/)
  assert.match(K.unknownOutcomeMessage(new TypeError('network error'), '게시글 관리'), /연결이 끊겨/)
  assert.equal(K.unknownOutcomeMessage(new Error('API 키가 필요합니다.'), '게시글 관리'), null)
})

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
const state = { alerts: [], next: null }
let React, act, createRoot, dom, Page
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
  dom.window.confirm = g.confirm = () => false
  dom.window.scrollTo = () => {}
  dom.window.HTMLElement.prototype.scrollIntoView = function () {}
  const chain = () => { const r = { data: [], error: null }; const p = new Proxy(function () {}, { get: (_t, k) => (k === 'then' ? (a, b) => Promise.resolve(r).then(a, b) : () => p), apply: () => p }); return p }
  stubs['next/navigation'] = {
    useRouter: () => ({ push() {}, replace() {}, refresh() {}, back() {}, prefetch() {} }),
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
    return Promise.resolve(new Response('{}', { status: 200, headers: { 'Content-Type': 'application/json' } }))
  }
  React = appRequire('react')
  act = React.act
  createRoot = appRequire('react-dom/client').createRoot
  Page = load(pageFile).default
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

test('화면: 생성이 504 HTML로 끝나면 영어 없이 「이미 처리됐을 수 있으니 먼저 확인」', { skip }, async () => {
  const m = await generateWith(() => Promise.resolve(html504()))
  assert.ok(noEnglishParse(m), m)
  assert.match(m, /코드 504/); assert.match(m, /이미 처리됐을 수/)
  assert.doesNotMatch(m, /잠시 뒤 다시 시도해 주세요/)
})

test('화면: 생성 중 연결이 끊기면(TypeError network error) 연결·먼저 확인 안내', { skip }, async () => {
  const m = await generateWith(() => Promise.reject(new TypeError('network error')))
  assert.ok(noEnglishParse(m), m)
  assert.match(m, /연결이 끊겨/); assert.match(m, /이미 처리됐을 수/)
})

test('화면: 서버 한국어 오류(JSON 500)는 지금처럼 그대로 보인다', { skip }, async () => {
  const m = await generateWith(() => Promise.resolve(new Response('{"success":false,"error":"오늘 생성 한도를 넘었습니다."}', { status: 500, headers: { 'Content-Type': 'application/json' } })))
  assert.equal(m, '오늘 생성 한도를 넘었습니다.')
})
