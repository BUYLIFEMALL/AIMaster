// 2026-11-25 (CC-BLOG-01, Master msg_9db9aa827a94): 받는 화면(/write/import) 편집 보존.
// 승인된 보내는 창의 올바른 글은 회원이 손대기 전에 한 번만 반영하고, 회원이 입력·수정한 제목/본문은
// 늦게 오거나 다시 온 메시지가 덮지 않는다. 판단은 utils/importDraftGate.ts 순수 함수, 화면은 그 결과만 따른다.
const { test } = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const ts = require('typescript')

const ROOT = path.join(__dirname, '..')
const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8')
const load = (rel) => {
  const m = { exports: {} }
  const js = ts.transpileModule(read(rel), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 } }).outputText
  new Function('require', 'module', 'exports', js)(require, m, m.exports)
  return m.exports
}
const lib = load('utils/draftImport.ts')
const gate = load('utils/importDraftGate.ts')
const text = (s) => `${s} 본문 문장입니다. `.repeat(12)
const msg = (title, body) => lib.readImportDraft(lib.draftMessage(title, body, 'ai-influencer-studio'))

// 화면이 하는 일을 그대로 흉내 낸다: 받은 결과는 gate가 정한 대로만 칸에 반영, 회원 입력은 칸을 바꾸고 gate에 알림
function screen() {
  const s = { gate: gate.initialGate(), title: '', body: '', from: '', error: '', notice: 'waiting' }
  return {
    s,
    receive(result) {
      const r = gate.onIncoming(s.gate, result)
      s.gate = r.state
      if (r.action.kind === 'fill') { s.title = r.action.draft.title; s.body = r.action.draft.body; s.from = r.action.draft.from; s.error = ''; s.notice = 'received' }
      if (r.action.kind === 'error') { s.error = r.action.error; s.notice = 'received' }
      if (r.action.kind === 'kept') s.notice = 'kept'
      return r.action.kind
    },
    type(field, value) { s[field] = value; s.gate = gate.onMemberEdit(s.gate) },
    timeout() { if (!s.gate.applied) s.notice = 'timeout' },
    announce() { return gate.shouldAnnounce(s.gate) },
  }
}

test('normal: the first valid draft fills the fields once and announcing stops', () => {
  const v = screen()
  assert.equal(v.announce(), true)
  assert.equal(v.receive(msg('첫 제목', text('첫'))), 'fill')
  assert.deepEqual([v.s.title, v.s.from, v.s.notice], ['첫 제목', 'ai-influencer-studio', 'received'])
  assert.equal(v.announce(), false)
})

test('after the first draft, member edits survive a repeated or late second message', () => {
  const v = screen()
  v.receive(msg('첫 제목', text('첫')))
  v.type('title', '내가 고친 제목')
  v.type('body', text('내가 고친'))
  assert.equal(v.receive(msg('다시 온 제목', text('다시'))), 'ignore')
  assert.equal(v.receive(msg('첫 제목', text('첫'))), 'ignore')
  assert.deepEqual([v.s.title, v.s.body], ['내가 고친 제목', text('내가 고친')])
})

test('a repeated message without any edit is still ignored (only one apply)', () => {
  const v = screen()
  v.receive(msg('첫 제목', text('첫')))
  assert.equal(v.receive(msg('두 번째', text('둘'))), 'ignore')
  assert.equal(v.s.title, '첫 제목')
})

test('member pastes first, then a late draft arrives — paste is kept and the member is told', () => {
  const v = screen()
  v.type('title', '직접 붙여 넣은 제목')
  v.type('body', text('직접'))
  assert.equal(v.announce(), false)
  assert.equal(v.receive(msg('늦게 온 제목', text('늦게'))), 'kept')
  assert.deepEqual([v.s.title, v.s.body, v.s.notice, v.s.from], ['직접 붙여 넣은 제목', text('직접'), 'kept', ''])
  assert.equal(v.receive(msg('또 온 제목', text('또'))), 'ignore')
})

test('a single keystroke counts as an edit even if the field becomes empty again', () => {
  const v = screen()
  v.type('title', 'a')
  v.type('title', '')
  assert.equal(v.receive(msg('늦게 온 제목', text('늦게'))), 'kept')
  assert.equal(v.s.title, '')
})

test('timeout: an untouched screen can still take a late draft; a pasted one keeps the paste', () => {
  const a = screen()
  a.timeout()
  assert.equal(a.s.notice, 'timeout')
  assert.equal(a.receive(msg('늦은 제목', text('늦은'))), 'fill')
  assert.equal(a.s.title, '늦은 제목')
  const b = screen()
  b.timeout()
  b.type('body', text('시간 초과 뒤 붙여넣기'))
  assert.equal(b.receive(msg('늦은 제목', text('늦은'))), 'kept')
  assert.equal(b.s.body, text('시간 초과 뒤 붙여넣기'))
})

test('a bad draft shows the error without marking applied; a later valid one fills; errors never touch edits', () => {
  const v = screen()
  assert.equal(v.receive(lib.readImportDraft(lib.draftMessage('제목', '짧음', 'x'))), 'error')
  assert.equal(v.s.gate.applied, false)
  assert.equal(v.receive(msg('바른 제목', text('바른'))), 'fill')
  const w = screen()
  w.type('title', '내 제목')
  assert.equal(w.receive(lib.readImportDraft(lib.draftMessage('', text('x'), 'x'))), 'ignore')
  assert.deepEqual([w.s.title, w.s.error], ['내 제목', ''])
})

test('null (not our message) is ignored and changes nothing', () => {
  const v = screen()
  assert.equal(v.receive(null), 'ignore')
  assert.deepEqual(v.s.gate, gate.initialGate())
})

test('the page keeps origin/source checks, routes every message and edit through the gate, and saves the same fields', () => {
  const page = read('app/write/import/page.tsx')
  assert.match(page, /if \(!isAllowedSender\(event\.origin\) \|\| event\.source !== window\.opener\) return/)
  assert.match(page, /const draft = readImportDraft\(event\.data\)/)
  assert.match(page, /onIncoming\(gateRef\.current, draft\)/)
  assert.match(page, /shouldAnnounce\(gateRef\.current\)/)
  assert.equal((page.match(/onChange=\{\(e\) => \{ markEdited\(\);/g) || []).length, 2, 'title and body both mark edits')
  assert.match(page, /body: JSON\.stringify\(\{ title, body, from \}\)/)
  assert.match(page, /fetch\('\/api\/posts\/import'/)
  assert.ok(!/setTitle\(draft\.title\)/.test(page), 'messages must not write fields directly')
})
