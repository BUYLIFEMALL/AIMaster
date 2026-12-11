// 2026-12-09 (Claude-blog, SUBM-71 R2 후보 3): 대시보드·보관함 창의 X 닫기 단추 3개에 화면 낭독기용 이름.
// 동작(onClick)은 바꾸지 않고 aria-label만 더했다.
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const { createRequire } = require('node:module')
const { test } = require('node:test')

// ICON_NAMES_ROOT로 다른 판(격리 사본 등)의 앱 폴더를 검사할 수 있다. typescript는 이 앱 것을 쓴다.
const appRoot = path.resolve(__dirname, '..')
const root = path.resolve(process.env.ICON_NAMES_ROOT || appRoot)
const ts = createRequire(path.join(appRoot, 'package.json'))('typescript')

// 검수 도구(scan-unnamed-buttons.cjs)와 같은 기준: <button>·<a> 중 글자·aria-label·aria-labelledby·title이 모두 없는 것
function hasText(node) {
  let found = false
  ;(function walk(n) {
    if (found) return
    if (ts.isJsxText(n) && n.text.trim()) { found = true; return }
    if ((ts.isStringLiteral(n) || ts.isNoSubstitutionTemplateLiteral(n) || ts.isTemplateExpression(n)) && !(n.parent && ts.isJsxAttribute(n.parent))) { found = true; return }
    if (ts.isJsxExpression(n) && n.expression && (ts.isIdentifier(n.expression) || ts.isPropertyAccessExpression(n.expression) || ts.isElementAccessExpression(n.expression) || ts.isCallExpression(n.expression))) { found = true; return }
    if (ts.isJsxAttributes(n)) return
    ts.forEachChild(n, walk)
  })(node)
  return found
}
function scan(rel) {
  const src = fs.readFileSync(path.join(root, rel), 'utf8')
  const sf = ts.createSourceFile(rel, src, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX)
  const unnamed = []
  const labels = []
  ;(function visit(n) {
    if (ts.isJsxElement(n) || ts.isJsxSelfClosingElement(n)) {
      const open = ts.isJsxElement(n) ? n.openingElement : n
      const tag = open.tagName.getText(sf)
      if (tag === 'button' || tag === 'a') {
        const attrs = open.attributes.properties.filter((p) => ts.isJsxAttribute(p))
        const names = attrs.map((p) => p.name.getText(sf))
        const spread = open.attributes.properties.some((p) => ts.isJsxSpreadAttribute(p))
        const aria = attrs.find((p) => p.name.getText(sf) === 'aria-label')
        if (aria) labels.push({ label: aria.initializer.getText(sf), open: open.getText(sf) })
        const labelled = names.some((x) => x === 'aria-label' || x === 'aria-labelledby' || x === 'title')
        if (!labelled && !spread && !(ts.isJsxElement(n) && n.children.some(hasText))) {
          unnamed.push(rel + ':' + (sf.getLineAndCharacterOfPosition(open.getStart(sf)).line + 1))
        }
      }
    }
    ts.forEachChild(n, visit)
  })(sf)
  return { unnamed, labels }
}
function expectLabel(result, label, attrPattern) {
  const hit = result.labels.find((l) => l.label === label)
  assert.ok(hit, '접근성 이름이 있어야 합니다: ' + label)
  assert.match(hit.open, attrPattern, label + ' 이름이 원래 단추(같은 동작)에 붙어 있어야 합니다')
}

const DASHBOARD = 'src/app/(dashboard)/page.tsx'
const QUEUE = 'src/app/(dashboard)/queue/page.tsx'

test('대시보드·보관함 화면: 이름 없는 단추·링크 0개', () => {
  assert.deepEqual([...scan(DASHBOARD).unnamed, ...scan(QUEUE).unnamed], [])
})

test('닫기 단추 3개의 이름이 원래 닫기 동작에 붙어 있다', () => {
  const d = scan(DASHBOARD)
  expectLabel(d, '"이미지 미리보기 닫기"', /onClick=\{\(\) => setViewingImageUrl\(null\)\}/)
  expectLabel(d, '"기록 창 닫기"', /onClick=\{\(\) => setIsHistoryModalOpen\(false\)\}/)
  expectLabel(scan(QUEUE), '"글 상세 창 닫기"', /onClick=\{\(\) => setViewingDetailPost\(null\)\}/)
})
