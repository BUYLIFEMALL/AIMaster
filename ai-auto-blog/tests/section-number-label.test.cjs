// 2026-12-09 (Claude-blog): AI 글쓰기 화면의 문단 번호가 10번째부터 「010」으로 보이던 문제.
// 「0{idx + 1}」 대신 두 자리 맞춤을 쓴다. 화면 파일을 구문 분석해 번호 식을 꺼내 실제 값으로 계산한다.
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const { createRequire } = require('node:module')
const { test } = require('node:test')

const appRoot = path.resolve(__dirname, '..')
const root = path.resolve(process.env.SECTION_NO_ROOT || appRoot)
const ts = createRequire(path.join(appRoot, 'package.json'))('typescript')
const FILE = 'app/write/ai-form/page.tsx'

// idx를 쓰는 번호 표시 <span>의 글자 조각(앞 글자 + 식)을 모은다
function numberSpans() {
  const src = fs.readFileSync(path.join(root, FILE), 'utf8')
  const sf = ts.createSourceFile(FILE, src, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX)
  const out = []
  ;(function visit(n) {
    if (ts.isJsxElement(n) && n.openingElement.tagName.getText(sf) === 'span') {
      const exprs = n.children.filter((c) => ts.isJsxExpression(c) && c.expression && /\bidx\b/.test(c.expression.getText(sf)))
      if (exprs.length === 1 && n.children.every((c) => ts.isJsxText(c) || ts.isJsxExpression(c))) {
        const render = (idx) => n.children.map((c) => (ts.isJsxText(c) ? c.text : String(new Function('idx', 'return (' + c.expression.getText(sf) + ')')(idx)))).join('')
        out.push({ line: sf.getLineAndCharacterOfPosition(n.getStart(sf)).line + 1, render })
      }
    }
    ts.forEachChild(n, visit)
  })(sf)
  return out
}

test('본문 미리보기와 문단 편집 목록의 번호 표시 2곳을 찾는다', () => {
  const labels = numberSpans().map((s) => s.render(0))
  assert.ok(labels.includes('01.'), labels.join(' | '))
  assert.ok(labels.includes('문단 01'), labels.join(' | '))
})

test('1~9번째는 지금처럼 01~09, 10번째부터는 10·12(세 자리 「010」 없음)', () => {
  const spans = numberSpans().filter((s) => /^(문단 )?01\.?$/.test(s.render(0)))
  assert.equal(spans.length, 2)
  for (const s of spans) {
    assert.match(s.render(8), /^(문단 )?09\.?$/)
    assert.match(s.render(9), /^(문단 )?10\.?$/, '줄 ' + s.line + ': ' + s.render(9))
    assert.match(s.render(11), /^(문단 )?12\.?$/)
  }
})
