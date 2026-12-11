// 2026-12-10 (IMPROVEMENTS 130 r2): 독립 검수 QA-TISTORY-130-20261210 FAIL 세 사례를 실제 React(jsdom)로 재현·고정한다.
// 1) 먼저 보낸 조회의 늦은 응답이 탭 복귀 뒤 최신 결과를 덮지 않는다 2) 먼저 보낸 조회의 시간 초과도 덮지 않는다
// 3) 설정 화면도 사이드바와 같이 탭 복귀 때 다시 확인한다. + 회귀: 버전 판정 6가지(양쪽 화면), 두 배지 역순 응답, 실제 브리지 요청 ID 분리.
// 확장·네트워크·DB 0: 브리지(askExtension)를 순서를 조절할 수 있는 가짜로 바꾸고, 마지막 시험만 실제 브리지에 가짜 확장 메시지를 보낸다.
// EXT_APP_ROOT로 다른 판(예: 검수 기준판)의 앱 폴더를 지정할 수 있다.
const { test } = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const { createRequire } = require('node:module')

const root = path.resolve(process.env.EXT_APP_ROOT || path.resolve(__dirname, '..'))
// 2026-12-10 (Claude-blog, 11번 시험 보완): 웹 기준 판을 v2.04로 고정하지 않고 앱 폴더의 extension/manifest.json에서 읽는다.
// 배포 입력(v2.06)·master(v2.04) 어느 쪽에서도 같은 시험이 돌도록 현재·이전·다음 판을 계산한다(두 자리 minor 표기).
const MANIFEST = JSON.parse(fs.readFileSync(path.join(root, 'extension', 'manifest.json'), 'utf8'))
const CUR = MANIFEST.version_name ?? `v${MANIFEST.version}`
const [CUR_MAJOR, CUR_MINOR] = CUR.slice(1).split('.').map(Number)
const ver = (minor) => `v${CUR_MAJOR}.${String(minor).padStart(2, '0')}`
const PREV = ver(CUR_MINOR - 1)
const NEXT = ver(CUR_MINOR + 1)
const appRequire = createRequire(path.join(__dirname, '..', 'package.json'))
const ts = appRequire('typescript')

const cache = new Map()
const stubs = {}
function resolveLocal(rel) {
  for (const ext of ['', '.ts', '.tsx', '.js', '/index.ts', '/index.tsx']) {
    const f = path.join(root, rel) + ext
    if (fs.existsSync(f) && fs.statSync(f).isFile()) return f
  }
  return null
}
function load(file) {
  if (cache.has(file)) return cache.get(file).exports
  const mod = { exports: {} }
  cache.set(file, mod)
  if (file.endsWith('.json')) { mod.exports = JSON.parse(fs.readFileSync(file, 'utf8')); return mod.exports }
  const code = ts.transpileModule(fs.readFileSync(file, 'utf8'), {
    fileName: file,
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020, jsx: ts.JsxEmit.ReactJSX, esModuleInterop: true, resolveJsonModule: true },
  }).outputText
  const req = (spec) => {
    if (stubs[spec]) return stubs[spec]
    let local = null
    if (spec.startsWith('@/blog/')) local = resolveLocal(spec.slice(7))
    else if (spec.startsWith('@/')) local = resolveLocal(spec.slice(2))
    else if (spec.startsWith('.')) local = resolveLocal(path.relative(root, path.resolve(path.dirname(file), spec)))
    if (local) return load(local)
    if (spec.startsWith('@/') || spec.startsWith('.')) throw new Error('찾지 못한 모듈: ' + spec + ' (' + file + ')')
    return appRequire(spec)
  }
  new Function('require', 'module', 'exports', '__filename', '__dirname', code)(req, mod, mod.exports, file, path.dirname(file))
  return mod.exports
}

function findJsdom() {
  for (const c of ['jsdom', process.env.AIMASTER_JSDOM_PATH, path.resolve(__dirname, '../../ai-work-workspace/node_modules/jsdom')].filter(Boolean)) {
    try { return appRequire(c) } catch { /* 다음 후보 */ }
  }
  return null
}
const jsdomModule = findJsdom()
const skip = jsdomModule ? false : 'NOT_RUN: jsdom을 찾지 못했습니다(AIMASTER_JSDOM_PATH로 지정 가능)'

// 가짜 브리지: ping 조회를 쌓아 두고 시험이 원하는 순서로 응답(reply)하거나 시간 초과(null)로 끝낸다.
const calls = []
const fakeBridge = { askExtension: (type) => new Promise((resolve) => { calls.push({ type, resolve, done: false }) }) }
let React, act, createRoot, dom, Sidebar, Settings, realBridge, visibility = 'visible'
if (jsdomModule) {
  dom = new jsdomModule.JSDOM('<!doctype html><html><body></body></html>', { pretendToBeVisual: true, url: 'https://tistory-auto-blog.buylife.xyz/dashboard' })
  const g = globalThis
  for (const k of ['window', 'document', 'navigator', 'HTMLElement', 'Node', 'Event', 'MouseEvent', 'MessageEvent', 'MutationObserver', 'localStorage', 'getComputedStyle', 'requestAnimationFrame', 'cancelAnimationFrame']) {
    const v = k === 'window' ? dom.window : dom.window[k]
    Object.defineProperty(g, k, { value: typeof v === 'function' && /^[a-z]/.test(k) ? v.bind(dom.window) : v, configurable: true, writable: true })
  }
  g.self = dom.window
  g.IS_REACT_ACT_ENVIRONMENT = true
  Object.defineProperty(dom.window.document, 'visibilityState', { get: () => visibility, configurable: true })
  React = appRequire('react')
  act = React.act
  createRoot = appRequire('react-dom/client').createRoot
  for (const spec of ['@/utils/extensionBridge', '@/blog/utils/extensionBridge', './extensionBridge']) stubs[spec] = fakeBridge
  stubs['next/link'] = { __esModule: true, default: (p) => React.createElement('a', { href: p.href, onClick: p.onClick, title: p.title, className: p.className }, p.children) }
  stubs['next/navigation'] = { usePathname: () => '/dashboard', useRouter: () => ({ push() {}, refresh() {} }) }
  stubs['@/utils/supabase/client'] = { createClient: () => ({ auth: { getUser: () => Promise.resolve({ data: { user: null } }), signOut: () => Promise.resolve({}) } }) }
  stubs['@/blog/app/settings/extensionTokenActions'] = {
    listExtensionTokens: () => Promise.resolve({ tokens: [] }),
    createExtensionToken: () => Promise.resolve({ error: 'x' }),
    revokeExtensionToken: () => Promise.resolve({}),
  }
  stubs['./ExtensionConnectButton'] = { ExtensionConnectButton: () => null }
  Sidebar = load(path.join(root, 'app/_components/BlogSidebar.tsx')).default
  Settings = load(path.join(root, 'components/settings/ExtensionSettings.tsx')).ExtensionSettings
}

async function settle() { for (let i = 0; i < 6; i++) await act(async () => { await new Promise((r) => setTimeout(r, 0)) }) }
const open = () => calls.filter((c) => !c.done)
async function reply(call, version) { call.done = true; await act(async () => { call.resolve(version === null ? null : { ok: true, version }) }); await settle() }
async function tabReturn() { visibility = 'hidden'; document.dispatchEvent(new Event('visibilitychange')); visibility = 'visible'; await act(async () => { document.dispatchEvent(new Event('visibilitychange')) }); await settle() }
async function mount(...components) {
  calls.length = 0
  const roots = components.map((C) => { const host = document.createElement('div'); document.body.appendChild(host); return { host, root: createRoot(host), C } })
  await act(async () => { for (const r of roots) r.root.render(React.createElement(r.C, {})) })
  await settle()
  return { roots, unmount: async () => { await act(async () => { for (const r of roots) r.root.unmount() }); for (const r of roots) r.host.remove() } }
}
// 시험이 실패해도 화면을 정리한다(남은 화면의 탭 복귀 조회가 다음 시험에 섞이지 않게).
async function withScreens(components, body) { const m = await mount(...components); try { await body(m) } finally { await m.unmount() } }
const badgeText = (host) => { const el = host.querySelector('a[href="/settings"] [role="status"]'); return el ? el.textContent : '' }
const settingsText = (host) => { const el = host.querySelector('p[role="status"]'); return el ? el.textContent.replace('다시 확인', '').trim() : '' }

test('사례 1: 먼저 보낸 조회의 늦은 응답이 탭 복귀 뒤 최신 결과를 덮지 않는다', { skip }, async () => {
  await withScreens([Sidebar], async (m) => {
    const [a] = open(); assert.ok(a, '처음 조회가 있어야 합니다')
    await tabReturn()
    const b = open().find((c) => c !== a); assert.ok(b, '탭 복귀 조회가 있어야 합니다')
    await reply(b, `${NEXT}`)
    assert.equal(badgeText(m.roots[0].host), `확장 응답 있음 · ${NEXT}`)
    await reply(a, `${PREV}`)
    assert.equal(badgeText(m.roots[0].host), `확장 응답 있음 · ${NEXT}`)
  })
})

test('사례 2: 먼저 보낸 조회의 시간 초과가 최신 결과를 덮지 않는다', { skip }, async () => {
  await withScreens([Sidebar], async (m) => {
    const [a] = open()
    await tabReturn()
    const b = open().find((c) => c !== a)
    await reply(b, `${NEXT}`)
    await reply(a, null)
    assert.equal(badgeText(m.roots[0].host), `확장 응답 있음 · ${NEXT}`)
  })
})

test('사례 3: 설정 화면도 탭 복귀 때 다시 확인해 사이드바와 같은 최신 상태가 된다', { skip }, async () => {
  await withScreens([Sidebar, Settings], async (m) => {
    for (const c of open()) await reply(c, `${PREV}`)
    assert.equal(badgeText(m.roots[0].host), `확장 업데이트 필요 · ${PREV} → ${CUR}`)
    assert.equal(settingsText(m.roots[1].host), `설치됨 · 현재 ${PREV} → 최신 ${CUR}로 업데이트 필요`)
    await tabReturn()
    for (const c of open()) await reply(c, `${NEXT}`)
    assert.equal(badgeText(m.roots[0].host), `확장 응답 있음 · ${NEXT}`)
    assert.equal(settingsText(m.roots[1].host), `설치됨 · ${NEXT} (웹 기준 ${CUR}보다 새 판)`)
  })
})

test('회귀: 버전·무응답 판정 6가지가 두 화면에서 같다(업데이트 안내는 낮은 판만)', { skip }, async () => {
  const cases = [
    [`${CUR}`, `확장 응답 있음 · ${CUR}`, `설치됨 · ${CUR} (최신)`],
    [`${NEXT}`, `확장 응답 있음 · ${NEXT}`, `설치됨 · ${NEXT} (웹 기준 ${CUR}보다 새 판)`],
    [`${PREV}`, `확장 업데이트 필요 · ${PREV} → ${CUR}`, `설치됨 · 현재 ${PREV} → 최신 ${CUR}로 업데이트 필요`],
    ['', '확장 응답 있음 · 버전 미확인', '확장 응답 있음 · 설치 버전을 확인하지 못했습니다'],
    ['latest', '확장 응답 있음 · 버전 미확인', '확장 응답 있음 · 설치 버전을 확인하지 못했습니다 (latest)'],
    [null, '확장 응답 확인 안 됨', '확장 응답 확인 안 됨 · 설치하지 않았다면 아래에서 ZIP을 받아 주세요'],
  ]
  for (const [version, badge, settings] of cases) {
    await withScreens([Sidebar, Settings], async (m) => {
      for (const c of open()) await reply(c, version)
      assert.equal(badgeText(m.roots[0].host), badge, String(version))
      assert.equal(settingsText(m.roots[1].host), settings, String(version))
    })
  }
})

test('회귀: 두 배지에 다른 응답을 역순으로 보내도 각자 자기 결과를 보인다', { skip }, async () => {
  await withScreens([Sidebar, Sidebar], async (m) => {
    const [first, second] = open()
    await reply(second, `${NEXT}`)
    await reply(first, `${CUR}`)
    assert.equal(badgeText(m.roots[0].host), `확장 응답 있음 · ${CUR}`)
    assert.equal(badgeText(m.roots[1].host), `확장 응답 있음 · ${NEXT}`)
  })
})

test('회귀: 화면이 사라진 뒤에는 늦은 응답에 오류가 없고, 탭 복귀에도 다시 묻지 않는다', { skip }, async () => {
  const errors = []; const orig = console.error; console.error = (...a) => errors.push(a.join(' '))
  try {
    const m = await mount(Sidebar, Settings)
    const pending = open()
    await m.unmount()
    for (const c of pending) await reply(c, `${PREV}`)
    await tabReturn()
    assert.equal(open().length, 0, '사라진 화면이 탭 복귀 때 다시 물으면 안 됩니다')
    assert.deepEqual(errors, [])
  } finally { console.error = orig }
})

test('회귀: 실제 브리지는 겹친 요청을 요청 ID로 나눠 각자 자기 응답만 받는다', { skip }, async () => {
  realBridge = load(path.join(root, 'utils/extensionBridge.ts'))
  const seen = []
  const listener = (event) => { if (event.data && event.data.source === 'tistory-publishing-app') seen.push(event.data.requestId) }
  dom.window.addEventListener('message', listener)
  try {
    const p1 = realBridge.askExtension('ping', 2000)
    const p2 = realBridge.askExtension('ping', 2000)
    await new Promise((r) => setTimeout(r, 20))
    assert.equal(seen.length, 2)
    assert.notEqual(seen[0], seen[1])
    const send = (requestId, version) => dom.window.dispatchEvent(new dom.window.MessageEvent('message', { data: { source: 'tistory-publishing-extension', requestId, result: { ok: true, version } }, origin: dom.window.location.origin, source: dom.window }))
    send(seen[1], `${NEXT}`)
    send(seen[0], `${CUR}`)
    assert.deepEqual(await Promise.all([p1, p2]), [{ ok: true, version: `${CUR}` }, { ok: true, version: `${NEXT}` }])
  } finally { dom.window.removeEventListener('message', listener) }
})
