// 2026-11-22 (CC-BLOG-01): 편집 화면 「코드 (HTML)」 모드 저장 깨짐 수정 — A안(코드 모드 = HTML 원문, 저장 'html') + 서버 방어.
// 외부 요청 0. 결함 재현(옛 경로) → 판정 함수 → 서버·화면 연결 → 코드 모드 글자 수.
const { test } = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const ts = require('typescript')

const transpile = (source) => ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, esModuleInterop: true } }).outputText
const read = (file) => fs.readFileSync(path.join(__dirname, '..', file), 'utf8').replace(/\r\n/g, '\n')
const load = (file, requireMap = {}) => {
  const mod = { exports: {} }
  new Function('module', 'exports', 'require', transpile(read(file)))(mod, mod.exports, (name) => (name in requireMap ? requireMap[name] : require(name)))
  return mod.exports
}
const promptRules = load('utils/news/promptRules.ts')
const markdown = load('utils/markdown.ts')
const stripImageSchema = load('utils/stripImageSchema.ts')
const counter = load('utils/bodyCharCount.ts', { './news/promptRules': promptRules, './markdown': markdown, './stripImageSchema': stripImageSchema, 'cheerio/slim': require('cheerio/slim') })
const fmt = load('utils/editContentFormat.ts')

const HTML = '<h2>소제목</h2><p>본문 <strong>굵게</strong></p><figure><img src="https://example.com/a.png" alt="그림"></figure>'

test('결함 재현: HTML을 마크다운 변환기에 넣으면 태그가 글자로 깨진다(옛 저장 경로)', () => {
  const broken = markdown.mdLiteToHtml(HTML)
  assert.match(broken, /&lt;h2&gt;/, '태그가 글자로 바뀜')
  assert.ok(!broken.includes('<h2>'), '진짜 제목 태그가 사라짐')
})

test('블록 HTML로 시작하는 본문만 HTML로 판정한다', () => {
  for (const html of [HTML, '  <p>a</p>', '\n<figure></figure>', '<UL><li>x</li></UL>', '<blockquote>x</blockquote>', '<img src="x">', '<div>x</div>']) {
    assert.equal(fmt.isHtmlBlockContent(html), true, html)
  }
  for (const text of ['## 제목\n본문', '본문 <strong>굵게</strong>', '', '   ', '<partial', '<pre-x>', undefined, null, 3, ['<p>']]) {
    assert.equal(fmt.isHtmlBlockContent(text), false, String(text))
  }
})

test('서버 PUT: html이 아닌데 블록 HTML이면 변환·저장 전에 400으로 거절한다', () => {
  const route = read('app/api/posts/[id]/route.ts')
  const put = route.slice(route.indexOf('export async function PUT'))
  const guard = put.indexOf("if (contentFormat !== 'html' && isHtmlBlockContent(content))")
  assert.ok(guard > 0, '방어 줄 있음')
  assert.ok(guard < put.indexOf(".from('blog_posts')"), 'DB 조회·저장 전에 검사')
  assert.ok(guard < put.indexOf('mdLiteToHtml(finalMarkdown)'), '변환 전에 검사')
  assert.match(put.slice(guard, guard + 200), /HTML_AS_MARKDOWN_ERROR \}, \{ status: 400 \}/)
  assert.match(put, /const finalHtml = contentFormat === 'html' \? finalMarkdown : mdLiteToHtml\(finalMarkdown\)/, 'html이면 그대로 저장(기존)')
})

test('편집 화면: 코드 모드도 html로 저장하고 서식 버튼은 HTML 태그를 넣는다', () => {
  const page = read('app/posts/[id]/edit/page.tsx')
  assert.match(page, /contentFormat: 'html',/)
  assert.doesNotMatch(page, /contentFormat: editorMode/, '모드별 분기 없음')
  for (const call of ["insertFormatting('<strong>', '</strong>')", "insertFormatting('<em>', '</em>')", "insertFormatting('<h2>', '</h2>')", "insertFormatting('<h3>', '</h3>')", "insertFormatting('<blockquote><p>', '</p></blockquote>')", "insertFormatting('<ul><li>', '</li></ul>')"]) {
    assert.ok(page.includes(call), call)
  }
  for (const old of ["insertFormatting('**'", "insertFormatting('## ')", "insertFormatting('> ')", "insertFormatting('- ')"]) assert.ok(!page.includes(old), old)
  assert.match(page, /const replacement = `<a href="\$\{href\.replace\(\/"\/g, '%22'\)\}">\$\{selectedText\}<\/a>`/)
  assert.match(page, /htmlCodeBodyCharCount\(codeContent, dbAttachments\)/)
  assert.ok(fmt.isHtmlBlockContent(HTML) && !page.includes("'markdown'"), '마크다운 저장 경로가 남지 않음')
})

test('코드 모드 글자 수는 저장될 HTML 그대로 센다(태그·이미지 설명·프롬프트 섹션 제외)', () => {
  const { htmlCodeBodyCharCount, bodyCharCount } = counter
  assert.equal(htmlCodeBodyCharCount(HTML), promptRules.countChars('소제목본문굵게'))
  assert.equal(htmlCodeBodyCharCount(HTML), bodyCharCount(HTML))
  const withCaption = '<p>글</p><figure><img src="[첨부이미지 1]"><figcaption>설명</figcaption></figure>'
  assert.equal(htmlCodeBodyCharCount(withCaption, ['data:image/png;base64,QUJD']), 1, '속성 안 첨부·설명은 세지 않음')
  const prompt = '<p>본문글</p><hr><h3>🎨 생성 이미지 AI 프롬프트</h3><p>프롬프트 내용</p>'
  assert.equal(htmlCodeBodyCharCount(prompt), bodyCharCount(stripImageSchema.removeImagePromptSection(prompt)))
  for (const odd of [undefined, null, 3, ['x']]) assert.doesNotThrow(() => htmlCodeBodyCharCount(odd, odd))
  assert.equal(htmlCodeBodyCharCount(undefined), 0)
})
