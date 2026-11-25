// 2026-11-25 (CC-BLOG-01, Master msg_9db9aa827a94 → 보완 msg_7ca9c6e5cf05): 받는 화면(/write/import) 편집 보존·수신 안내.
// 승인된 보내는 창의 올바른 글은 회원이 손대기 전에 한 번만 반영하고, 회원이 입력·수정한 제목/본문은
// 늦게 오거나 다시 온 메시지가 덮지 않는다. 잘못된 글은 「받았습니다」를 띄우지 않고 30초 미수신 안내가 그대로 나오며,
// 받기 오류는 회원이 직접 입력을 시작하면 사라진다(저장 오류와 분리). 판단은 utils/importDraftGate.ts 순수 함수.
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
const badLength = () => lib.readImportDraft(lib.draftMessage('제목', '짧음', 'ai-influencer-studio'))

// 화면이 하는 일을 그대로 흉내 낸다. 칸 채우기와 화면 상태(phase·받기 오류)는 실제 gate 함수의 결과만 따른다.
function screen() {
  const s = { gate: gate.initialGate(), view: gate.initialView(), title: '', body: '', from: '', saveError: '' }
  return {
    s,
    receive(result) {
      const r = gate.onIncoming(s.gate, result)
      s.gate = r.state
      if (r.action.kind === 'fill') { s.title = r.action.draft.title; s.body = r.action.draft.body; s.from = r.action.draft.from }
      s.view = gate.viewAfter(s.view, r.action)
      return r.action.kind
    },
    type(field, value) { s[field] = value; s.gate = gate.onMemberEdit(s.gate); s.view = gate.viewAfterEdit(s.view) },
    timeout() { s.view = gate.viewAfterTimeout(s.view) },
    announce() { return gate.shouldAnnounce(s.gate) },
  }
}

test('normal: the first valid draft fills the fields once and announcing stops', () => {
  const v = screen()
  assert.equal(v.announce(), true)
  assert.equal(v.receive(msg('첫 제목', text('첫'))), 'fill')
  assert.deepEqual([v.s.title, v.s.from, v.s.view.phase, v.s.view.importError], ['첫 제목', 'ai-influencer-studio', 'received', ''])
  assert.equal(v.announce(), false)
  v.timeout()
  assert.equal(v.s.view.phase, 'received')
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
  assert.deepEqual([v.s.title, v.s.body, v.s.view.phase, v.s.from], ['직접 붙여 넣은 제목', text('직접'), 'kept', ''])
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
  assert.equal(a.s.view.phase, 'timeout')
  assert.equal(a.receive(msg('늦은 제목', text('늦은'))), 'fill')
  assert.deepEqual([a.s.title, a.s.view.phase], ['늦은 제목', 'received'])
  const b = screen()
  b.timeout()
  b.type('body', text('시간 초과 뒤 붙여넣기'))
  assert.equal(b.receive(msg('늦은 제목', text('늦은'))), 'kept')
  assert.equal(b.s.body, text('시간 초과 뒤 붙여넣기'))
})

test('flow 1: a bad-length draft shows no success notice, the 30-second fallback still appears, and a later valid draft fills once', () => {
  const v = screen()
  assert.equal(v.receive(badLength()), 'error')
  assert.equal(v.s.view.phase, 'waiting', 'must not switch to the received (success) notice')
  assert.match(v.s.view.importError, /본문은/)
  assert.equal(v.s.gate.applied, false)
  assert.equal(v.announce(), true)
  v.timeout()
  assert.equal(v.s.view.phase, 'timeout')
  assert.equal(v.receive(msg('바른 제목', text('바른'))), 'fill')
  assert.deepEqual([v.s.title, v.s.view.phase, v.s.view.importError], ['바른 제목', 'received', ''])
  assert.equal(v.receive(msg('또 온 제목', text('또'))), 'ignore')
  // 시간 초과 전에 바른 글이 오는 경우도 한 번만
  const w = screen()
  w.receive(badLength())
  assert.equal(w.receive(msg('바른 제목', text('바른'))), 'fill')
  assert.equal(w.s.view.phase, 'received')
})

test('flow 2: starting or keeping a manual entry clears an old receive error; errors after editing never appear', () => {
  const v = screen()
  v.receive(badLength())
  assert.notEqual(v.s.view.importError, '')
  v.type('title', '직접 쓰는 제목')
  assert.equal(v.s.view.importError, '')
  assert.equal(v.receive(badLength()), 'ignore')
  assert.equal(v.s.view.importError, '')
  v.type('body', text('직접'))
  assert.equal(v.receive(msg('늦은 바른 글', text('늦은'))), 'kept')
  assert.deepEqual([v.s.view.importError, v.s.view.phase, v.s.title], ['', 'kept', '직접 쓰는 제목'])
  // 시간 초과 뒤 붙여넣기를 이어 가도 지난 오류가 되살아나지 않는다
  const w = screen()
  w.receive(badLength())
  w.timeout()
  w.type('body', text('붙여넣기'))
  assert.deepEqual([w.s.view.phase, w.s.view.importError], ['timeout', ''])
})

test('null (not our message) is ignored and changes nothing', () => {
  const v = screen()
  assert.equal(v.receive(null), 'ignore')
  assert.deepEqual(v.s.gate, gate.initialGate())
  assert.deepEqual(v.s.view, gate.initialView())
})

test('the page keeps origin/source checks, routes every message and edit through the gate, and keeps save errors separate', () => {
  const page = read('app/write/import/page.tsx')
  assert.match(page, /if \(!isAllowedSender\(event\.origin\) \|\| event\.source !== window\.opener\) return/)
  assert.match(page, /const draft = readImportDraft\(event\.data\)/)
  assert.match(page, /onIncoming\(gateRef\.current, draft\)/)
  assert.match(page, /viewAfter\(v, action\)/)
  assert.match(page, /viewAfterTimeout\(v\)/)
  assert.match(page, /shouldAnnounce\(gateRef\.current\)/)
  assert.equal((page.match(/onChange=\{\(e\) => \{ markEdited\(\);/g) || []).length, 2, 'title and body both mark edits')
  assert.match(page, /viewAfterEdit\(v\)/)
  assert.match(page, /body: JSON\.stringify\(\{ title, body, from \}\)/)
  assert.match(page, /fetch\('\/api\/posts\/import'/)
  assert.ok(!/setTitle\(draft\.title\)/.test(page), 'messages must not write fields directly')
  assert.ok(!/setError\(action\.error\)|setError\(draft\.error\)/.test(page), 'receive errors must not use the save error slot')
  assert.match(page, /view\.importError/)
})
