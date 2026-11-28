// 2026-11-29 (CC-BLOG-01 Claude-subblog, BLOG-AUTO-IMAGE-MISSING-NOTICE-QA-PREP, Master msg_dd5aa204d836)
// 검수 준비용 합성 시험 — 제품 파일 아님(PDS/_tmp에만 있음, 공유 저장소에 넣지 않음).
// 대상: ai-auto-blog 2f88499da의 utils/brokenImageWatch.ts(useBrokenImageWatch)와 app/posts/[id]/page.tsx 연결.
// 실제 React 19 + jsdom으로 그린다. jsdom은 이미지를 내려받지 않으므로 네트워크 호출 0.
// 이미지 상태는 img의 data-qa-state 속성으로 흉내 낸다: ok = 불러옴(complete true, naturalWidth 640),
// broken = 이미 실패(complete true, naturalWidth 0), 없음 = 불러오는 중(complete false). 실패 순간은 error 이벤트로 낸다.
const { test } = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const ts = require('typescript')

const root = path.resolve(__dirname, '..')
function findJsdom() {
  for (const c of ['jsdom', process.env.AIMASTER_JSDOM_PATH].filter(Boolean)) {
    try { return require(c) } catch { /* 다음 후보 */ }
  }
  return null
}
const jsdomModule = findJsdom()
const skip = jsdomModule ? false : 'NOT_RUN: jsdom을 찾지 못했습니다(AIMASTER_JSDOM_PATH로 지정)'

let React, act, createRoot, useBrokenImageWatch, brokenImageNotice, dom
if (jsdomModule) {
  dom = new jsdomModule.JSDOM('<!doctype html><html><body></body></html>', { pretendToBeVisual: true })
  const g = globalThis
  for (const k of ['window', 'document', 'navigator', 'HTMLElement', 'Node', 'Event', 'MutationObserver']) {
    Object.defineProperty(g, k, { value: k === 'window' ? dom.window : dom.window[k], configurable: true, writable: true })
  }
  g.IS_REACT_ACT_ENVIRONMENT = true
  const proto = dom.window.HTMLImageElement.prototype
  Object.defineProperty(proto, 'complete', { configurable: true, get() { const s = this.getAttribute('data-qa-state'); return s === 'ok' || s === 'broken' } })
  Object.defineProperty(proto, 'naturalWidth', { configurable: true, get() { return this.getAttribute('data-qa-state') === 'ok' ? 640 : 0 } })
  React = require('react')
  act = React.act
  createRoot = require('react-dom/client').createRoot
  const code = ts.transpileModule(fs.readFileSync(path.join(root, 'utils/brokenImageWatch.ts'), 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 } }).outputText
  const mod = { exports: {} }
  new Function('require', 'module', 'exports', code)(require, mod, mod.exports)
  ;({ useBrokenImageWatch, brokenImageNotice } = mod.exports)
}

// 글 상세 화면(app/posts/[id]/page.tsx 581~597행)과 같은 구조: 안내 칸 role=status·aria-live=polite, 본문 칸은 고정된 {__html}.
function Page({ html, loading, tick }) {
  const h = React.createElement
  const contentMarkup = React.useMemo(() => ({ __html: html }), [html])
  const { ref, alts } = useBrokenImageWatch(html)
  if (loading) return h('p', null, '불러오는 중')
  return h('div', null,
    alts.length > 0
      ? h('div', { role: 'status', 'aria-live': 'polite' },
          h('p', { className: 'qa-notice' }, '⚠️ ', brokenImageNotice(alts.length)),
          h('p', { className: 'qa-list' }, '불러오지 못한 이미지: ', alts.join(', ')))
      : null,
    h('span', { id: 'tick' }, String(tick)),
    h('div', { ref, id: 'content', className: 'post-content', dangerouslySetInnerHTML: contentMarkup }))
}

function mount() {
  const host = dom.window.document.createElement('div')
  dom.window.document.body.appendChild(host)
  const r = createRoot(host)
  const render = (props) => act(() => { r.render(React.createElement(Page, props)) })
  const status = () => host.querySelectorAll('[role="status"]')
  const list = () => host.querySelector('.qa-list')?.textContent ?? ''
  const content = () => host.querySelector('#content')
  const imgs = () => [...content().querySelectorAll('img')]
  const fire = (img, type) => act(() => { img.dispatchEvent(new dom.window.Event(type)) })
  const done = () => { act(() => r.unmount()); host.remove() }
  return { host, render, status, list, content, imgs, fire, done }
}

// 합성 본문: 정상 2장(앞·뒤) 사이에 30일 정리로 지워진 1장.
const MIXED = [
  '<p>캠핑 준비물 정리</p>',
  '<img src="https://example.invalid/ok-1.png" alt="캠핑 의자">',
  '<img src="https://example.invalid/expired-30d.png" alt="텐트 설치">',
  '<img src="https://example.invalid/ok-2.png" alt="랜턴">',
].join('')
const NOTICE_1 = '본문 이미지 1개를 불러오지 못했습니다. 만든 지 30일이 지난 이미지는 보관 기간이 끝나 자동으로 삭제되므로, 그 때문일 수 있습니다.'

test('QA-1 누락 이미지: 3장 중 1장만 실패하면 안내 1개·개수 1·그 이미지 설명만 나온다', { skip }, () => {
  const m = mount()
  m.render({ html: MIXED, loading: false, tick: 0 })
  assert.equal(m.status().length, 0, '실패 전에는 안내가 없어야 합니다')
  const [ok1, gone, ok2] = m.imgs()
  ok1.setAttribute('data-qa-state', 'ok'); m.fire(ok1, 'load')
  ok2.setAttribute('data-qa-state', 'ok'); m.fire(ok2, 'load')
  assert.equal(m.status().length, 0, '정상 이미지 load만으로는 안내가 없어야 합니다')
  m.fire(gone, 'error'); m.fire(gone, 'error')
  assert.equal(m.status().length, 1)
  assert.equal(m.status()[0].getAttribute('aria-live'), 'polite')
  assert.equal(m.host.querySelector('.qa-notice').textContent, '⚠️ ' + NOTICE_1)
  assert.equal(m.list(), '불러오지 못한 이미지: 텐트 설치')
  m.done()
})

test('QA-2 다른 이미지 정상: 모든 이미지가 불러와지면 다시 그려도 안내가 끝까지 없다', { skip }, () => {
  const m = mount()
  const html = MIXED.replace('expired-30d', 'ok-3')
  m.render({ html, loading: false, tick: 0 })
  for (const img of m.imgs()) { img.setAttribute('data-qa-state', 'ok'); m.fire(img, 'load') }
  m.render({ html, loading: false, tick: 1 })
  m.render({ html, loading: true, tick: 1 })
  m.render({ html, loading: false, tick: 2 })
  assert.equal(m.status().length, 0)
  m.done()
})

test('QA-3 다시 그리기: 다른 상태 변경 3번에도 이미지 요소·속성 그대로, 안내 1개 유지, 정상 이미지는 안 센다', { skip }, () => {
  const m = mount()
  m.render({ html: MIXED, loading: false, tick: 0 })
  const before = m.imgs()
  before[0].setAttribute('data-qa-state', 'ok'); before[2].setAttribute('data-qa-state', 'ok')
  m.fire(before[1], 'error')
  const changes = []
  const mo = new dom.window.MutationObserver((l) => changes.push(...l))
  mo.observe(m.content(), { childList: true, subtree: true, attributes: true })
  for (const tick of [1, 2, 3]) m.render({ html: MIXED, loading: false, tick })
  assert.equal(m.host.querySelector('#tick').textContent, '3')
  const after = m.imgs()
  assert.ok(after.length === 3 && after.every((img, i) => img === before[i]), '이미지 요소가 새로 만들어지면 안 됩니다')
  assert.equal(changes.length + mo.takeRecords().length, 0, '본문 칸 안은 바뀌지 않아야 합니다')
  assert.equal(m.status().length, 1)
  assert.equal(m.list(), '불러오지 못한 이미지: 텐트 설치')
  mo.disconnect()
  m.done()
})

test('QA-4 재조회(로딩 뒤 같은 HTML로 새 본문 칸): 옛 안내는 비우고, 새 칸에서 다시 실패한 1장만 센다', { skip }, () => {
  const m = mount()
  m.render({ html: MIXED, loading: false, tick: 0 })
  const oldGone = m.imgs()[1]
  m.fire(oldGone, 'error')
  assert.equal(m.status().length, 1)
  m.render({ html: MIXED, loading: true, tick: 0 })
  assert.equal(m.content(), null)
  m.render({ html: MIXED, loading: false, tick: 0 })
  assert.equal(m.status().length, 0, '새 칸이 생기면 옛 안내는 비워져야 합니다')
  const [ok1, gone, ok2] = m.imgs()
  assert.notEqual(gone, oldGone)
  ok1.setAttribute('data-qa-state', 'ok'); ok2.setAttribute('data-qa-state', 'ok')
  m.fire(oldGone, 'error')
  assert.equal(m.status().length, 0, '옛 칸의 오류는 세지 않아야 합니다')
  m.fire(gone, 'error')
  assert.equal(m.status().length, 1)
  assert.equal(m.list(), '불러오지 못한 이미지: 텐트 설치')
  m.done()
})

test('QA-5 감시 전에 이미 실패: 새 칸이 붙을 때 이미 깨진 이미지는 바로 세고, 같은 이미지의 늦은 오류는 겹쳐 세지 않는다', { skip }, () => {
  const m = mount()
  const html = MIXED
    .replace('alt="캠핑 의자"', 'alt="캠핑 의자" data-qa-state="ok"')
    .replace('alt="텐트 설치"', 'alt="텐트 설치" data-qa-state="broken"')
    .replace('alt="랜턴"', 'alt="랜턴" data-qa-state="ok"')
  m.render({ html, loading: false, tick: 0 })
  assert.equal(m.status().length, 1)
  assert.equal(m.list(), '불러오지 못한 이미지: 텐트 설치')
  m.fire(m.imgs()[1], 'error')
  assert.match(m.host.querySelector('.qa-notice').textContent, /이미지 1개를/)
  m.done()
})

test('QA-6 여러 장 누락 + 설명 없는 이미지 + 주소 없는 이미지: 개수와 목록 순서가 맞고 주소 없는 것은 뺀다', { skip }, () => {
  const m = mount()
  const html = MIXED + '<img src="https://example.invalid/expired-2.png"><img alt="빈 주소"><img src="  " alt="공백 주소">'
  m.render({ html, loading: false, tick: 0 })
  const imgs = m.imgs()
  m.fire(imgs[3], 'error'); m.fire(imgs[1], 'error'); m.fire(imgs[4], 'error'); m.fire(imgs[5], 'error')
  assert.match(m.host.querySelector('.qa-notice').textContent, /이미지 2개를 불러오지 못했습니다/)
  assert.equal(m.list(), '불러오지 못한 이미지: 설명 없는 이미지, 텐트 설치')
  m.done()
})

test('QA-7 본문이 정상 이미지만 있는 글로 바뀌면 안내가 사라지고, 화면을 닫아도 오류가 없다', { skip }, () => {
  const m = mount()
  m.render({ html: MIXED, loading: false, tick: 0 })
  m.fire(m.imgs()[1], 'error')
  assert.equal(m.status().length, 1)
  m.render({ html: '<img src="https://example.invalid/new-ok.png" alt="새 사진" data-qa-state="ok">', loading: false, tick: 0 })
  assert.equal(m.status().length, 0)
  m.done()
})

test('QA-8 실제 화면 연결 확인(소스 읽기): 2f88499da 연결 그대로', () => {
  const src = fs.readFileSync(path.join(root, 'app/posts/[id]/page.tsx'), 'utf8')
  assert.match(src, /import \{ brokenImageNotice, useBrokenImageWatch \} from '@\/blog\/utils\/brokenImageWatch'/)
  assert.match(src, /const contentHtml = useMemo\(\(\) => stripImageGenerationSchema\(removeImagePromptSection\(postContent\)\), \[postContent\]\)/)
  assert.match(src, /const contentMarkup = useMemo\(\(\) => \(\{ __html: contentHtml \}\), \[contentHtml\]\)/)
  assert.match(src, /useBrokenImageWatch\(contentHtml\)/)
  assert.match(src, /ref=\{brokenImageRef\}/)
  assert.match(src, /dangerouslySetInnerHTML=\{contentMarkup\}/)
  assert.match(src, /role="status"[\s\S]{0,40}aria-live="polite"/)
  assert.match(src, /불러오지 못한 이미지: \{brokenImageAlts\.join\(', '\)\}/)
  assert.doesNotMatch(src, /watchBrokenImages\(/, '예전 방식(본문 바뀔 때만 다시 붙임)이 남으면 안 됩니다')
})
