// 2026-11-24 (CC-BLOG-01): 외부 글 받기 입구 A안(DRAFT-IMPORT, 주인님 승인) — 다른 프로그램이 연 창에 글을 넘기고
// 회원이 보고 「원고로 저장」을 눌러야 원고가 생긴다. 교차 출처 API 없음, AI 호출 0.
const { test } = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const ts = require('typescript')

const ROOT = path.join(__dirname, '..')
const POSTS_TABLE = path.basename(ROOT) === 'tistory-auto-blog' ? 'tistory_posts' : 'blog_posts'
const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8')
const load = (rel) => {
  const m = { exports: {} }
  const js = ts.transpileModule(read(rel), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 } }).outputText
  new Function('require', 'module', 'exports', js)(require, m, m.exports)
  return m.exports
}
const lib = load('utils/draftImport.ts')
const body = '본문 문장입니다. '.repeat(20)

test('only the fixed sender sites are trusted', () => {
  assert.equal(lib.isAllowedSender('https://ai-influencer.buylife.xyz'), true)
  for (const bad of ['https://evil.example.com', 'http://ai-influencer.buylife.xyz', 'https://ai-influencer.buylife.xyz.evil.com', '', null, undefined]) {
    assert.equal(lib.isAllowedSender(bad), false, String(bad))
  }
})

test('readImportDraft checks shape and length, trims, and keeps a short sender label', () => {
  const ok = lib.readImportDraft({ source: lib.DRAFT_IMPORT_SOURCE, type: 'draft', title: '  제목  ', body: `  ${body}  `, from: 'ai-influencer-studio' })
  assert.deepEqual(ok, { title: '제목', body: body.trim(), from: 'ai-influencer-studio' })
  assert.equal(lib.readImportDraft({ source: 'other', type: 'draft', title: 'a', body }), null, 'other messages are ignored')
  assert.equal(lib.readImportDraft('text'), null)
  assert.match(lib.readImportDraft({ source: lib.DRAFT_IMPORT_SOURCE, type: 'draft', title: '', body }).error, /제목/)
  assert.match(lib.readImportDraft({ source: lib.DRAFT_IMPORT_SOURCE, type: 'draft', title: '가'.repeat(201), body }).error, /제목/)
  assert.match(lib.readImportDraft({ source: lib.DRAFT_IMPORT_SOURCE, type: 'draft', title: 't', body: '짧음' }).error, /100~50,000자/)
  assert.match(lib.readImportDraft({ source: lib.DRAFT_IMPORT_SOURCE, type: 'draft', title: 't', body: '가'.repeat(50_001) }).error, /100~50,000자/)
  assert.equal(lib.readImportDraft({ source: lib.DRAFT_IMPORT_SOURCE, type: 'draft', title: 't', body, from: '<script>' }).from, '')
})

test('message builders produce the agreed shape', () => {
  assert.deepEqual(lib.readyMessage(), { source: lib.DRAFT_IMPORT_SOURCE, type: 'ready' })
  assert.deepEqual(lib.draftMessage('t', body, 'ai-influencer-studio'), { source: lib.DRAFT_IMPORT_SOURCE, type: 'draft', title: 't', body, from: 'ai-influencer-studio' })
})

test('receiving screen trusts only the opener from a fixed site and saves only on the member click', () => {
  const page = read('app/write/import/page.tsx')
  assert.match(page, /isAllowedSender\(event\.origin\)/)
  assert.match(page, /event\.source !== window\.opener/)
  assert.match(page, /for \(const origin of DRAFT_IMPORT_SENDERS\) window\.opener\.postMessage\(readyMessage\(\), origin\)/)
  assert.doesNotMatch(page, /postMessage\([^)]*'\*'/, 'never posts to any origin')
  const save = page.indexOf("fetch('/api/posts/import'")
  assert.ok(save > 0 && page.slice(0, save).includes('async function saveDraft'), 'server save only inside the save button handler')
})

test('import API checks access, JSON only, validates again, saves as own post, no AI', () => {
  const route = read('app/api/posts/import/route.ts')
  assert.match(route, /export const dynamic = 'force-dynamic'/)
  assert.match(route, /export const fetchCache = 'force-no-store'/)
  const access = route.indexOf('checkProgramAccessApi()')
  const json = route.indexOf("includes('application/json')")
  const check = route.indexOf('readImportDraft(')
  const insert = route.indexOf(`.from('${POSTS_TABLE}')`)
  assert.ok(access > 0 && access < json && json < check && check < insert, 'access → JSON → validate → insert')
  assert.match(route, /user_id: userId/)
  assert.match(route, /mdLiteToHtml\(/)
  assert.doesNotMatch(route, /resolveApiKey|generateSeoPost|fetch\(/, 'no AI or outside call')
})
