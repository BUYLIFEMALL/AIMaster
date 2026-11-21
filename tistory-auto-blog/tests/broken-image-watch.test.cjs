// 2026-11-21 (CC-BLOG-01, BLOG-POST-EXPIRED-IMAGE-FALLBACK): 본문 이미지 실패 개수 감시. 네트워크·DOM 라이브러리 없음(가짜 객체).
const { test } = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const ts = require('typescript')

const root = path.resolve(__dirname, '..')
function load(rel) {
  const code = ts.transpileModule(fs.readFileSync(path.join(root, rel), 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 } }).outputText
  const module = { exports: {} }
  new Function('require', 'module', 'exports', code)(require, module, module.exports)
  return module.exports
}
const { watchBrokenImages, brokenImageNotice } = load('utils/brokenImageWatch.ts')
const pageSource = fs.readFileSync(path.join(root, 'app/posts/[id]/page.tsx'), 'utf8')

const img = (src, state = {}) => ({ tagName: 'IMG', complete: false, naturalWidth: 0, getAttribute: (n) => (n === 'src' ? src : null), ...state })
function container(images) {
  const listeners = []
  return {
    listeners,
    addEventListener(type, fn, capture) { listeners.push({ type, fn, capture }) },
    removeEventListener(type, fn, capture) { const i = listeners.findIndex(l => l.type === type && l.fn === fn && l.capture === capture); if (i >= 0) listeners.splice(i, 1) },
    querySelectorAll: () => images,
    fire(target) { for (const l of [...listeners]) if (l.type === 'error') l.fn({ target }) },
  }
}

test('이미지 오류를 캡처 단계로 받아 서로 다른 이미지 개수만 센다', () => {
  const a = img('https://x/a.png'), b = img('https://x/b.png')
  const box = container([a, b])
  const seen = []
  watchBrokenImages(box, (n) => seen.push(n))
  assert.deepEqual(box.listeners.map(l => [l.type, l.capture]), [['error', true]])
  box.fire(a); box.fire(a); box.fire(b)
  assert.deepEqual(seen, [0, 1, 2])
})

test('감시 전에 이미 실패한 이미지도 세고, 정상·불러오는 중·주소 없는 이미지는 세지 않는다', () => {
  const box = container([
    img('https://x/gone.png', { complete: true, naturalWidth: 0 }),
    img('https://x/ok.png', { complete: true, naturalWidth: 800 }),
    img('https://x/loading.png', { complete: false, naturalWidth: 0 }),
    img('', { complete: true, naturalWidth: 0 }),
  ])
  const seen = []
  watchBrokenImages(box, (n) => seen.push(n))
  assert.deepEqual(seen, [1])
})

test('이미지가 아닌 요소의 오류는 무시하고, 멈춘 뒤에는 더 세지 않는다', () => {
  const a = img('https://x/a.png')
  const box = container([a])
  const seen = []
  const stop = watchBrokenImages(box, (n) => seen.push(n))
  box.fire({ tagName: 'SCRIPT' })
  stop()
  assert.equal(box.listeners.length, 0)
  box.fire(a)
  assert.deepEqual(seen, [0])
})

test('이미지 요소를 바꾸거나 다시 불러오지 않는다(읽기만)', () => {
  const a = img('https://x/a.png')
  const before = JSON.stringify(Object.keys(a))
  const box = container([a])
  watchBrokenImages(box, () => {})
  box.fire(a)
  assert.equal(JSON.stringify(Object.keys(a)), before)
  assert.equal(a.getAttribute('src'), 'https://x/a.png')
})

test('안내 문구는 개수와 30일 보관 가능성을 알린다', () => {
  const text = brokenImageNotice(2)
  assert.match(text, /이미지 2개를 불러오지 못했습니다/)
  assert.match(text, /30일/)
  assert.match(text, /삭제되었을 수 있습니다/)
})

test('글 상세 화면이 본문 칸에 감시를 연결하고 실패가 있을 때만 접근성 안내를 보여 준다', () => {
  assert.match(pageSource, /useBrokenImageWatch\(contentHtml\)/)
  assert.match(pageSource, /ref=\{brokenImageRef\}/)
  assert.match(pageSource, /dangerouslySetInnerHTML=\{contentMarkup\}/)
  assert.match(pageSource, /useMemo\(\(\) => \(\{ __html: contentHtml \}\), \[contentHtml\]\)/)
  assert.match(pageSource, /brokenImages > 0 &&/)
  assert.match(pageSource, /role="status"/)
  assert.match(pageSource, /aria-live="polite"/)
})
