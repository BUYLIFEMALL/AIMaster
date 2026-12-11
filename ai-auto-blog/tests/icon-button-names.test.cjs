// 2026-12-09 (Claude-blog, SUBM-71 R2 후보 3): AI 글쓰기 화면의 아이콘만 있는 단추·링크 5개에 화면 낭독기용 이름.
// 동작(onClick·disabled·href·download)은 바꾸지 않고 aria-label만 더했다.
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

const FILE = 'app/write/ai-form/page.tsx'

test('AI 글쓰기 화면: 이름 없는 단추·링크 0개', () => {
  assert.deepEqual(scan(FILE).unnamed, [])
})

test('문단 단추 3개는 같은 형식으로 문단 번호(화면의 「문단 NN」과 같은 idx + 1)를 이름에 넣는다', () => {
  const r = scan(FILE)
  expectLabel(r, '{`문단 ${idx + 1} 위로 옮기기`}', /onClick=\{\(\) => handleMoveSection\(idx, -1\)\}[\s\S]*disabled=\{idx === 0\}/)
  expectLabel(r, '{`문단 ${idx + 1} 아래로 옮기기`}', /onClick=\{\(\) => handleMoveSection\(idx, 1\)\}[\s\S]*disabled=\{idx === draftSections\.length - 1\}/)
  expectLabel(r, '{`문단 ${idx + 1} 삭제`}', /onClick=\{\(\) => handleDeleteSection\(sec\.id\)\}/)
  // 화면 번호 표시도 같은 idx + 1에서 나온다(순서를 바꾸면 이름도 같이 바뀜)
  assert.match(fs.readFileSync(path.join(root, FILE), 'utf8'), /문단 \{String\(idx \+ 1\)\.padStart\(2, '0'\)\}/)
})

test('이미지 보기 창: 내려받기 링크와 닫기 단추', () => {
  const r = scan(FILE)
  expectLabel(r, '"이미지 내려받기"', /href=\{viewingImageUrl\}\s+download="blog-image\.png"/)
  expectLabel(r, '"이미지 보기 닫기"', /onClick=\{\(\) => setViewingImageUrl\(null\)\}/)
})
