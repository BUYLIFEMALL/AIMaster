// 2026-11-22 (CC-BLOG-01, BLOG-AUTO-IMAGE-MISSING-NOTICE-RERENDER-FIX): 이미지 누락 안내 훅을 실제 React로 그려 보는 통합 시험.
// jsdom은 이 프로그램 의존성에 없어 새로 설치하지 않는다. require('jsdom') → 환경변수 AIMASTER_JSDOM_PATH → 저장소 안 다른 프로그램에
// 이미 설치된 사본 순서로 찾고, 없으면 시험을 건너뛴다(NOT_RUN). jsdom은 이미지 파일을 내려받지 않으므로 네트워크 호출이 없다.
const { test } = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const ts = require('typescript')

const root = path.resolve(__dirname, '..')
function findJsdom() {
  const candidates = ['jsdom', process.env.AIMASTER_JSDOM_PATH, path.resolve(root, '../ai-work-workspace/node_modules/jsdom')].filter(Boolean)
  for (const c of candidates) {
    try { return require(c) } catch { /* 다음 후보 */ }
  }
  return null
}
const jsdomModule = findJsdom()
const skip = jsdomModule ? false : 'NOT_RUN: jsdom을 찾지 못했습니다(AIMASTER_JSDOM_PATH로 지정 가능)'

let React, act, createRoot, useBrokenImageWatch, brokenImageNotice, dom
if (jsdomModule) {
  dom = new jsdomModule.JSDOM('<!doctype html><html><body></body></html>', { pretendToBeVisual: true })
  const g = globalThis
  for (const k of ['window', 'document', 'navigator', 'HTMLElement', 'Node', 'Event', 'MutationObserver']) {
    Object.defineProperty(g, k, { value: k === 'window' ? dom.window : dom.window[k], configurable: true, writable: true })
  }
  g.IS_REACT_ACT_ENVIRONMENT = true
  React = require('react')
  act = React.act
  createRoot = require('react-dom/client').createRoot
  const code = ts.transpileModule(fs.readFileSync(path.join(root, 'utils/brokenImageWatch.ts'), 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 } }).outputText
  const mod = { exports: {} }
  new Function('require', 'module', 'exports', code)(require, mod, mod.exports)
  ;({ useBrokenImageWatch, brokenImageNotice } = mod.exports)
}

// 본문 칸(#content)에 붙은 「error」 캡처 리스너 수를 센다(React가 루트 칸에 붙이는 자체 리스너는 제외).
function trackErrorListeners() {
  const proto = dom.window.HTMLElement.prototype
  const add = proto.addEventListener, remove = proto.removeEventListener
  const live = new Map()
  proto.addEventListener = function (type, fn, opt) {
    if (type === 'error' && opt === true && this.id === 'content') live.set(this, (live.get(this) || 0) + 1)
    return add.call(this, type, fn, opt)
  }
  proto.removeEventListener = function (type, fn, opt) {
    if (type === 'error' && opt === true && this.id === 'content') live.set(this, (live.get(this) || 0) - 1)
    return remove.call(this, type, fn, opt)
  }
  return {
    total: () => [...live.values()].reduce((a, b) => a + b, 0),
    restore: () => { proto.addEventListener = add; proto.removeEventListener = remove },
  }
}

// 글 상세 화면과 같은 구조: 훅은 항상 부르고, loading이면 본문 칸이 사라졌다가 다시 생긴다.
function Page({ html, loading, tick }) {
  const h = React.createElement
  const contentMarkup = React.useMemo(() => ({ __html: html }), [html])
  const { ref, alts } = useBrokenImageWatch(html)
  if (loading) return h('p', null, '불러오는 중')
  return h('div', null,
    alts.length > 0 ? h('div', { role: 'status' }, brokenImageNotice(alts.length), ' / ', alts.join(', ')) : null,
    h('span', { id: 'tick' }, String(tick)),
    h('div', { ref, id: 'content', dangerouslySetInnerHTML: contentMarkup }))
}

const HTML = '<p>본문</p><img src="https://example.invalid/a.png" alt="캠핑 의자"><img src="https://example.invalid/b.png" alt="텐트">'
function mount() {
  const host = dom.window.document.createElement('div')
  dom.window.document.body.appendChild(host)
  const r = createRoot(host)
  const render = (props) => act(() => { r.render(React.createElement(Page, props)) })
  const notices = () => host.querySelectorAll('[role="status"]')
  const fail = (img) => act(() => { img.dispatchEvent(new dom.window.Event('error')) })
  return { host, r, render, notices, fail, content: () => host.querySelector('#content') }
}

test('실패한 이미지 1장마다 안내는 하나만 나오고, 같은 이미지 오류가 반복돼도 늘지 않는다', { skip }, () => {
  const m = mount()
  m.render({ html: HTML, loading: false, tick: 0 })
  assert.equal(m.notices().length, 0)
  const [a] = m.content().querySelectorAll('img')
  m.fail(a); m.fail(a)
  assert.equal(m.notices().length, 1)
  assert.match(m.notices()[0].textContent, /이미지 1개를 불러오지 못했습니다/)
  assert.match(m.notices()[0].textContent, /캠핑 의자/)
  act(() => m.r.unmount())
})

test('다른 상태로 다시 그려져도 이미지 요소를 새로 만들지 않고 안내 수도 그대로다', { skip }, () => {
  const m = mount()
  m.render({ html: HTML, loading: false, tick: 0 })
  const before = [...m.content().querySelectorAll('img')]
  m.fail(before[0])
  const mutations = []
  const mo = new dom.window.MutationObserver((list) => mutations.push(...list))
  mo.observe(m.content(), { childList: true, subtree: true, attributes: true })
  m.render({ html: HTML, loading: false, tick: 1 })
  m.render({ html: HTML, loading: false, tick: 2 })
  assert.equal(m.host.querySelector('#tick').textContent, '2')
  const after = [...m.content().querySelectorAll('img')]
  assert.equal(after.length, 2)
  assert.ok(after.every((img, i) => img === before[i]), '이미지 요소가 그대로여야 합니다')
  assert.equal(mo.takeRecords().length + mutations.length, 0, '본문 칸 안 변경이 없어야 합니다')
  assert.equal(m.notices().length, 1)
  assert.match(m.notices()[0].textContent, /이미지 1개를/)
  mo.disconnect()
  act(() => m.r.unmount())
})

test('같은 HTML을 다시 불러와 본문 칸이 새로 생기면 이전 안내를 비우고 새 칸에 감시가 붙는다', { skip }, () => {
  const tracker = trackErrorListeners()
  try {
    const m = mount()
    m.render({ html: HTML, loading: false, tick: 0 })
    const oldContent = m.content()
    m.fail(oldContent.querySelector('img'))
    assert.equal(m.notices().length, 1)
    m.render({ html: HTML, loading: true, tick: 0 })
    assert.equal(m.content(), null)
    assert.equal(tracker.total(), 0, '칸이 사라지면 감시도 멈춰야 합니다')
    m.render({ html: HTML, loading: false, tick: 0 })
    const newContent = m.content()
    assert.notEqual(newContent, oldContent)
    assert.equal(m.notices().length, 0, '이전 안내는 비워져야 합니다')
    assert.equal(tracker.total(), 1, '새 칸에 감시가 하나만 붙어야 합니다')
    m.fail(newContent.querySelectorAll('img')[1])
    assert.equal(m.notices().length, 1)
    assert.match(m.notices()[0].textContent, /텐트/)
    m.fail(oldContent.querySelector('img'))
    assert.match(m.notices()[0].textContent, /이미지 1개를/, '옛 칸의 오류는 세지 않아야 합니다')
    act(() => m.r.unmount())
    assert.equal(tracker.total(), 0, '화면을 닫으면 리스너가 남지 않아야 합니다')
  } finally {
    tracker.restore()
  }
})

test('본문 HTML이 바뀌면 이전 안내를 비우고 새 이미지 기준으로 다시 센다', { skip }, () => {
  const m = mount()
  m.render({ html: HTML, loading: false, tick: 0 })
  m.fail(m.content().querySelector('img'))
  assert.equal(m.notices().length, 1)
  m.render({ html: '<img src="https://example.invalid/c.png" alt="새 그림">', loading: false, tick: 0 })
  assert.equal(m.notices().length, 0)
  m.fail(m.content().querySelector('img'))
  assert.match(m.notices()[0].textContent, /새 그림/)
  act(() => m.r.unmount())
})
