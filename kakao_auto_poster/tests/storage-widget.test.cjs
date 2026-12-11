// 2026-12-10 (kakao IMPROVEMENTS 62, 공용 지침 docs/HANDOFF_20261111_STORAGE_WIDGET_ROLLOUT.md): 회원 저장공간 위젯 한 줄.
// 카페·키워드와 같은 방식(next/script, 공식 주소, afterInteractive)으로 레이아웃에 한 번만 들어갔는지 소스로 확인한다. 네트워크 0.
const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')

const layout = fs.readFileSync(path.join(__dirname, '../src/app/layout.tsx'), 'utf8').replace(/\r\n/g, '\n')
const OFFICIAL = 'https://www.buylife.xyz/storage-widget.js'

test('next/script를 기본 가져오기로 한 번 가져온다', () => {
  assert.equal((layout.match(/^import Script from "next\/script";$/gm) ?? []).length, 1)
})

test('위젯 스크립트는 공식 주소로 정확히 한 번, afterInteractive로 넣는다', () => {
  const tags = layout.match(/<Script\b[^>]*\/>/g) ?? []
  assert.equal(tags.length, 1)
  assert.equal(tags[0], `<Script src="${OFFICIAL}" strategy="afterInteractive" />`)
  assert.equal(layout.split('storage-widget.js').length - 1, 1, '위젯 주소가 한 번만 있어야 합니다')
})

test('다른 방식(일반 script 태그·다른 주소·다른 strategy)으로 넣지 않는다', () => {
  assert.doesNotMatch(layout, /<script\b/)
  assert.doesNotMatch(layout, /storage-widget\.js(?!")/)
  assert.doesNotMatch(layout, /strategy="(?!afterInteractive")/)
  assert.doesNotMatch(layout, /http:\/\/[^"]*storage-widget/)
})

test('위젯은 body 안, 화면 내용(children) 바로 뒤에 있다', () => {
  const body = layout.slice(layout.indexOf('<body'), layout.indexOf('</body>'))
  assert.ok(body.length > 0)
  assert.ok(body.indexOf('{children}') >= 0 && body.indexOf('{children}') < body.indexOf('<Script'))
})
