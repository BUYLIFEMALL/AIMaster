// 2026-12-09 (Claude-blog, SUBM-71 R2 후보 1): AI 글 생성 화면(app/write/ai-form/page.tsx)을 실제 React로 그려
// 「AI 글 생성」을 같은 틱에 두 번 눌러도(클릭 연타·Enter 연타) /api/auto-post 요청이 한 번만 가고,
// 실패하거나 끝난 뒤에는 다시 쓸 수 있는지 확인한다.
// 가짜로 바꾸는 것: next/navigation·next/link·supabase 클라이언트·fetch·alert. 서버·DB·AI 호출 0.
// jsdom은 설치하지 않는다: require('jsdom') → AIMASTER_JSDOM_PATH → 저장소 안 ai-work-workspace 사본 순서로 찾고, 없으면 NOT_RUN.
// AIFORM_APP_ROOT·AIFORM_PAGE로 다른 판(격리 사본)의 화면 파일을 같은 앱 기준으로 시험할 수 있다.
const { test } = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const { createRequire } = require('node:module')

const root = path.resolve(process.env.AIFORM_APP_ROOT || path.resolve(__dirname, '..'))
const pageFile = path.resolve(process.env.AIFORM_PAGE || path.join(root, 'app/write/ai-form/page.tsx'))
const pageHome = path.join(root, 'app/write/ai-form')
const appRequire = createRequire(path.join(root, 'package.json'))
const ts = appRequire('typescript')

function findJsdom() {
  const candidates = ['jsdom', process.env.AIMASTER_JSDOM_PATH, path.resolve(root, '../ai-work-workspace/node_modules/jsdom')].filter(Boolean)
  for (const c of candidates) {
    try { return appRequire(c) } catch { /* 다음 후보 */ }
  }
  return null
}
const jsdomModule = findJsdom()
const skip = jsdomModule ? false : 'NOT_RUN: jsdom을 찾지 못했습니다(AIMASTER_JSDOM_PATH로 지정 가능)'

const TOPIC = '중복 제출 시험 주제'
const state = { autoPost: [], pending: [], alerts: [], pushes: [] }

function chain() {
  // supabase 쿼리 사슬: 어떤 메서드를 불러도 자기 자신, await하면 빈 결과
  const result = { data: [], error: null }
  const p = new Proxy(function () {}, {
    get(_t, key) {
      if (key === 'then') return (ok, ko) => Promise.resolve(result).then(ok, ko)
      return () => p
    },
    apply() { return p },
  })
  return p
}
const stubs = {
  'next/navigation': {
    useRouter: () => ({ push: (u) => state.pushes.push(u), replace() {}, refresh() {}, back() {}, prefetch() {} }),
    useSearchParams: () => new URLSearchParams({ topic: TOPIC }),
    usePathname: () => '/write/ai-form',
  },
  '@/utils/supabase/client': {
    createClient: () => ({
      auth: {
        getUser: () => Promise.resolve({ data: { user: { id: 'u1', email: 'tester@example.com' } } }),
        getSession: () => Promise.resolve({ data: { session: null } }),
        onAuthStateChange: () => ({ data: { subscription: { unsubscribe() {} } } }),
      },
      from: () => chain(),
      rpc: () => chain(),
    }),
  },
}

const cache = new Map()
function resolveLocal(base) {
  for (const ext of ['', '.ts', '.tsx', '.js', '.cjs', '/index.ts', '/index.tsx', '/index.js']) {
    const f = base + ext
    if (fs.existsSync(f) && fs.statSync(f).isFile()) return f
  }
  return null
}
function load(file) {
  if (cache.has(file)) return cache.get(file).exports
  const mod = { exports: {} }
  cache.set(file, mod)
  if (file.endsWith('.css')) return mod.exports
  const src = fs.readFileSync(file, 'utf8')
  const code = ts.transpileModule(src, {
    fileName: file,
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020, jsx: ts.JsxEmit.ReactJSX, esModuleInterop: true },
  }).outputText
  // 격리 사본의 화면 파일도 상대 경로는 원래 자리(app/write/ai-form) 기준으로 찾는다
  const home = file === pageFile ? pageHome : path.dirname(file)
  const req = (spec) => {
    if (stubs[spec]) return stubs[spec]
    let local = null
    if (spec.startsWith('@/blog/')) local = resolveLocal(path.join(root, spec.slice(7)))
    else if (spec.startsWith('@/')) local = resolveLocal(path.join(root, spec.slice(2)))
    else if (spec.startsWith('.')) local = resolveLocal(path.resolve(home, spec))
    if (local) return load(local)
    if (spec.startsWith('@/') || spec.startsWith('.')) throw new Error('찾지 못한 모듈: ' + spec + ' (' + file + ')')
    return appRequire(spec)
  }
  new Function('require', 'module', 'exports', '__filename', '__dirname', code)(req, mod, mod.exports, file, home)
  return mod.exports
}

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
  g.fetch = dom.window.fetch = (url, init) => {
    const u = String(url)
    if (u.includes('/api/auto-post') && init && init.method === 'POST') {
      state.autoPost.push(JSON.parse(init.body))
      return new Promise((resolve) => state.pending.push(resolve))
    }
    return Promise.resolve(new Response('{}', { status: 200, headers: { 'Content-Type': 'application/json' } }))
  }
  React = appRequire('react')
  act = React.act
  createRoot = appRequire('react-dom/client').createRoot
  Page = load(pageFile).default
}

function reply(status, body) {
  const resolve = state.pending.shift()
  assert.ok(resolve, '기다리는 /api/auto-post 요청이 있어야 합니다')
  resolve(new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } }))
}
async function settle() { for (let i = 0; i < 5; i++) await act(async () => { await new Promise((r) => setTimeout(r, 0)) }) }

async function mount() {
  state.autoPost = []; state.pending = []; state.alerts = []; state.pushes = []
  const host = document.createElement('div')
  document.body.appendChild(host)
  const r = createRoot(host)
  await act(async () => { r.render(React.createElement(Page)) })
  await settle()
  const form = host.querySelector('form')
  assert.ok(form, '생성 폼이 그려져야 합니다')
  const submit = form.querySelector('button[type="submit"]')
  assert.ok(submit, '「AI 글 생성」 제출 버튼이 있어야 합니다')
  const topicInput = [...form.querySelectorAll('input, textarea')].find((i) => i.value === TOPIC)
  assert.ok(topicInput, '주소의 주제가 입력칸에 들어가야 합니다')
  return { host, root: r, form, submit, topicInput, unmount: () => act(async () => r.unmount()) }
}

test('클릭 연타: 같은 틱에 두 번 눌러도 /api/auto-post는 한 번만', { skip }, async () => {
  const v = await mount()
  await act(async () => { v.submit.click(); v.submit.click() })
  assert.equal(state.autoPost.length, 1, '같은 틱 두 번 클릭 → 요청 1회')
  assert.equal(state.autoPost[0].topic, TOPIC)
  // 진행 중(다시 그려진 뒤) 한 번 더 눌러도 그대로
  await act(async () => { v.submit.click() })
  assert.equal(state.autoPost.length, 1, '진행 중 추가 클릭 → 그대로 1회')
  reply(500, { success: false, error: '시험용 실패' })
  await settle()
  await v.unmount()
})

test('Enter 연타: 같은 틱에 폼 제출 두 번 → 한 번만, 진행 중 제출도 막힘', { skip }, async () => {
  const v = await mount()
  // 입력칸에서 Enter를 치면 브라우저가 폼 제출을 일으킨다 — 같은 틱 두 번을 requestSubmit으로 흉내 낸다
  await act(async () => { v.form.requestSubmit(); v.form.requestSubmit() })
  assert.equal(state.autoPost.length, 1, '같은 틱 두 번 제출 → 요청 1회')
  await act(async () => { v.form.requestSubmit() })
  assert.equal(state.autoPost.length, 1, '진행 중 추가 제출 → 그대로 1회')
  reply(500, { success: false, error: '시험용 실패' })
  await settle()
  await v.unmount()
})

test('실패 뒤 잠금이 풀려 다시 생성할 수 있다', { skip }, async () => {
  const v = await mount()
  await act(async () => { v.submit.click() })
  assert.equal(state.autoPost.length, 1)
  reply(500, { success: false, error: '시험용 실패' })
  await settle()
  assert.ok(state.alerts.some((m) => m.includes('시험용 실패')), '실패 안내가 떠야 합니다')
  assert.equal(v.submit.disabled, false, '실패 뒤 버튼이 다시 켜져야 합니다')
  await act(async () => { v.submit.click() })
  assert.equal(state.autoPost.length, 2, '실패 뒤 다시 누르면 새 요청 1회')
  reply(500, { success: false, error: '시험용 실패' })
  await settle()
  await v.unmount()
})

test('완료 뒤 잠금이 풀려 다음 글을 생성할 수 있다', { skip }, async () => {
  const v = await mount()
  await act(async () => { v.submit.click() })
  assert.equal(state.autoPost.length, 1)
  reply(200, { success: true, data: { postId: 'p1', title: '완료 글', sections: [], hashtags: '' } })
  await settle()
  assert.equal(v.submit.disabled, false, '완료 뒤 버튼이 다시 켜져야 합니다')
  await act(async () => { v.submit.click(); v.submit.click() })
  assert.equal(state.autoPost.length, 2, '완료 뒤 다시 누르면 새 요청 1회(같은 틱 두 번이어도 1회)')
  reply(500, { success: false, error: '시험용 실패' })
  await settle()
  await v.unmount()
})
