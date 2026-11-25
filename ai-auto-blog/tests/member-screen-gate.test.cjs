// 2026-11-26 (CC-BLOG-01, Master msg_0250056eceab · Mac msg_07fa4c7f41f0 반례 2건): 열려 있는 후보 화면에서 회원이 바뀌거나 로그아웃하면
// 이전 회원의 후보·카테고리·입력·선택·결과를 지우고, 늦게 끝난 이전 회원 응답은 새 회원 화면에 반영하지 않는다.
// 같은 회원의 토큰 갱신·설정 왕복에서는 본인 초안을 유지한다. 외부 호출 0.
const { test } = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const ts = require('typescript')

const root = path.resolve(__dirname, '..')
const src = fs.readFileSync(path.join(root, 'utils/memberScreenGate.ts'), 'utf8')
const mod = { exports: {} }
new Function('module', 'exports', ts.transpileModule(src, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText)(mod, mod.exports)
const { createMemberScreenGate } = mod.exports

test('decisions: first sign-in, same-member token refresh keeps, real member change switches, sign-out logs out', () => {
  const g = createMemberScreenGate()
  assert.equal(g.onAuthChange('INITIAL_SESSION', 'member-a'), 'first')
  assert.equal(g.owner(), 'member-a')
  for (const ev of ['TOKEN_REFRESHED', 'SIGNED_IN', 'USER_UPDATED', 'INITIAL_SESSION']) assert.equal(g.onAuthChange(ev, 'member-a'), 'keep', ev)
  assert.equal(g.onAuthChange('SIGNED_IN', 'member-b'), 'switch')
  assert.equal(g.owner(), 'member-b')
  assert.equal(g.onAuthChange('SIGNED_OUT', null), 'logout')
  assert.equal(g.owner(), null)
  assert.equal(g.onAuthChange('SIGNED_OUT', null), 'keep', 'repeated sign-out does nothing more')
  assert.equal(g.onAuthChange('SIGNED_IN', 'member-c'), 'first')
})

test('a session without a user is a sign-out even if the event name is not SIGNED_OUT', () => {
  const g = createMemberScreenGate()
  g.onAuthChange('INITIAL_SESSION', 'member-a')
  assert.equal(g.onAuthChange('TOKEN_REFRESHED', null), 'logout')
})

test('Mac counterexample 1 (A -> B on an open tab): a slow A candidates/categories load never lands on B', async () => {
  const g = createMemberScreenGate()
  g.onAuthChange('INITIAL_SESSION', 'member-a')
  const screen = { candidates: [], categories: [] }
  // A 조회 시작(느림)
  const ticket = g.ticket()
  let releaseA
  const slowA = new Promise((r) => { releaseA = r }).then((rows) => {
    if (g.isCurrent(ticket)) { screen.candidates = rows.candidates; screen.categories = rows.categories }
  })
  // 그사이 B로 전환 → 화면 초기화 후 B 자료만 조회
  assert.equal(g.onAuthChange('SIGNED_IN', 'member-b'), 'switch')
  screen.candidates = []
  screen.categories = []
  const bTicket = g.ticket()
  if (g.isCurrent(bTicket)) { screen.candidates = ['b1']; screen.categories = ['b-cat'] }
  // A 응답이 늦게 도착
  releaseA({ candidates: ['a1', 'a2'], categories: ['a-cat'] })
  await slowA
  assert.deepEqual(screen, { candidates: ['b1'], categories: ['b-cat'] })
})

test('Mac counterexample 2 (sign-out on an open tab): a pending A collect result is not shown after sign-out', async () => {
  const g = createMemberScreenGate()
  g.onAuthChange('INITIAL_SESSION', 'member-a')
  const screen = { resultMsg: null, candidates: ['a1'] }
  const ticket = g.ticket()
  let finish
  const pending = new Promise((r) => { finish = r }).then(() => {
    if (g.isCurrent(ticket)) { screen.resultMsg = '블로그 주제 3건을 수집했습니다.'; screen.candidates = ['a1', 'a2'] }
  })
  assert.equal(g.onAuthChange('SIGNED_OUT', null), 'logout')
  screen.candidates = []
  finish()
  await pending
  assert.deepEqual(screen, { resultMsg: null, candidates: [] })
})

test('same member token refresh does not invalidate in-flight work', () => {
  const g = createMemberScreenGate()
  g.onAuthChange('INITIAL_SESSION', 'member-a')
  const t = g.ticket()
  g.onAuthChange('TOKEN_REFRESHED', 'member-a')
  assert.equal(g.isCurrent(t), true)
  g.onAuthChange('SIGNED_IN', 'member-b')
  assert.equal(g.isCurrent(t), false)
  assert.equal(g.isCurrent(null), false)
})

test('candidates screen: subscribes, unsubscribes, defers auth work out of the callback, resets everything, guards async results, remounts shorts', () => {
  const page = fs.readFileSync(path.join(root, 'app/candidates/page.tsx'), 'utf8')
  assert.match(page, /onAuthStateChange\(/)
  assert.match(page, /subscription\.unsubscribe\(\)/)
  const cbStart = page.indexOf('onAuthStateChange(')
  const cb = page.slice(cbStart, cbStart + 900)
  assert.match(cb, /setTimeout\(/, 'auth work deferred out of the callback')
  assert.doesNotMatch(cb.slice(0, cb.indexOf('setTimeout(')), /await /, 'no await inside the callback before deferring')
  const resetStart = page.indexOf('const resetScreen')
  assert.ok(resetStart > -1)
  const reset = page.slice(resetStart, resetStart + 1600)
  for (const call of ["setCandidates([])", "setCategories([])", "setSelectedIds(new Set())", "setPerplexityTopic('')", "setCollectCategoryId('')", "setHttpUrl('')", "setResultMsg(null)", "setErrorMsg(null)", "setErrorCode(null)", "setUserId('')", "setNewsblurFeeds([])", "setMoveMsg(null)", "setCategoryFilter('all')"]) {
    assert.ok(reset.includes(call), call)
  }
  // 늦은 응답 무시
  assert.match(page.slice(page.indexOf('const loadCandidates'), page.indexOf('const loadCategories')), /isCurrent\(/)
  assert.match(page.slice(page.indexOf('const loadCategories'), page.indexOf('const loadNewsblurFeeds')), /isCurrent\(/)
  assert.match(page.slice(page.indexOf('const handleCollect'), page.indexOf('const handleHttpSubmit')), /isCurrent\(/)
  assert.match(page.slice(page.indexOf('const handleMoveSelected'), page.indexOf('const handleCollect')), /isCurrent\(/)
  assert.match(page, /<ShortsSearch\s+key=\{userId\}/)
  // 로그아웃은 기존 로그인 이동, 자동 수집 없음
  assert.match(page, /getBlogAuthPath\(\)/)
  assert.ok(!/setTimeout\([^)]*handle(Collect|PerplexitySubmit)/.test(page))
})
