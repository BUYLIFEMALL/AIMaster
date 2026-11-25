// 2026-11-26 (CC-BLOG-01, 티스토리 재사용 Master msg_c37d55ec0cf7 · Master msg_0250056eceab · Mac msg_07fa4c7f41f0 반례 2건): 열려 있는 후보 화면에서 회원이 바뀌거나 로그아웃하면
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
  const g0 = createMemberScreenGate()
  assert.equal(g0.onAuthChange('INITIAL_SESSION', null), 'anonymous', 'no member known yet and none signed in')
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

test('Mac order (A slow -> B first -> A arrives): stale initial A is dropped, B enters once, then future sign-out and same-member refresh still work', async () => {
  const g = createMemberScreenGate()
  const entered = []
  const redirects = []
  const shown = { candidates: [] }
  const enter = (id, ticket) => { entered.push(id); if (g.isCurrent(ticket)) shown.candidates = [`${id}-row`] }
  // 초기 조회 시작(A, 느림)
  const initial = g.beginInitial()
  let resolveA
  const slowA = new Promise((r) => { resolveA = r }).then((id) => {
    const d = g.acceptInitial(initial, id)
    if (d === 'stale') return
    if (d === 'anonymous') { redirects.push('login'); return }
    if (d === 'first') enter(id, g.ticket())
  })
  // 인증 이벤트 B가 먼저 도착 → B만 진입
  const d = g.onAuthChange('SIGNED_IN', 'member-b')
  assert.equal(d, 'first')
  enter('member-b', g.ticket())
  // 늦은 A 도착 → 버림
  resolveA('member-a')
  await slowA
  assert.deepEqual(entered, ['member-b'])
  assert.deepEqual(shown.candidates, ['member-b-row'])
  assert.deepEqual(redirects, [])
  // 같은 회원 갱신은 그대로, 이후 로그아웃은 정상
  assert.equal(g.onAuthChange('TOKEN_REFRESHED', 'member-b'), 'keep')
  assert.equal(g.onAuthChange('SIGNED_OUT', null), 'logout')
})

test('a late initial "no user" result after an auth event never redirects', () => {
  const g = createMemberScreenGate()
  const initial = g.beginInitial()
  g.onAuthChange('SIGNED_IN', 'member-b')
  assert.equal(g.acceptInitial(initial, null), 'stale')
  assert.equal(g.owner(), 'member-b')
})

test('initial result with no event in between: first member enters, no user redirects; a later same-member INITIAL_SESSION keeps', () => {
  const g = createMemberScreenGate()
  const t = g.beginInitial()
  assert.equal(g.acceptInitial(t, 'member-a'), 'first')
  assert.equal(g.onAuthChange('INITIAL_SESSION', 'member-a'), 'keep', 'no second entry')
  const g2 = createMemberScreenGate()
  assert.equal(g2.acceptInitial(g2.beginInitial(), null), 'anonymous')
})

test('an event with no user while nothing is known yet (auth unknown) redirects and shows no earlier data', () => {
  const g = createMemberScreenGate()
  const initial = g.beginInitial()
  assert.equal(g.onAuthChange('INITIAL_SESSION', null), 'anonymous')
  assert.equal(g.acceptInitial(initial, 'member-a'), 'stale', 'late A ignored')
  assert.equal(g.ticket(), null)
})

// ---------- Mac msg_993c0c5a7d65: 화면에 A가 그려진 상태에서 로그아웃 → B 로그인이 같은 차례 ----------
function screenSim(g) {
  // 후보 화면의 실행 순서를 그대로 흉내 낸다(resetScreen·enterMember·로그인 이동).
  const screen = { candidates: [], draft: '', categories: [], error: null, result: null }
  const log = { redirects: 0, loads: [] }
  const pending = []
  const reset = () => { g.markDisplayed(null); Object.assign(screen, { candidates: [], draft: '', categories: [], error: null, result: null }) }
  const enter = (id, ticket, delay) => {
    g.markDisplayed(id)
    log.loads.push(id)
    let release
    const p = new Promise((r) => { release = r }).then(() => {
      if (g.isCurrent(ticket)) { screen.candidates = [`${id}-row`]; screen.categories = [`${id}-cat`] }
    })
    pending.push({ release, p })
    if (!delay) release()
    return p
  }
  const run = (decision, userId, ticket) => {
    const plan = g.planAfterAuth(decision, userId, ticket)
    if (plan.reset) reset()
    if (plan.redirect) log.redirects += 1
    if (plan.enter) enter(plan.enter, ticket, true)
  }
  return { screen, log, pending, reset, enter, run }
}

test('A shown, then sign-out and B sign-in in the same turn: A data cleared before B loads, B loads once, no redirect', async () => {
  const g = createMemberScreenGate()
  const sim = screenSim(g)
  // A 화면 먼저 그림
  g.acceptInitial(g.beginInitial(), 'member-a')
  await sim.enter('member-a', g.ticket(), false)
  Object.assign(sim.screen, { draft: 'A 주제', error: 'A 오류', result: 'A 결과' })
  assert.deepEqual(sim.screen.candidates, ['member-a-row'])
  // 같은 차례: 로그아웃 이벤트, B 로그인 이벤트(각 콜백은 판단만, 실제 작업은 뒤로)
  const d1 = g.onAuthChange('SIGNED_OUT', null)
  const t1 = g.ticket()
  const d2 = g.onAuthChange('SIGNED_IN', 'member-b')
  const t2 = g.ticket()
  assert.deepEqual([d1, d2], ['logout', 'first'])
  // 뒤로 미룬 작업이 순서대로 실행
  sim.run(d1, null, t1)
  assert.deepEqual(sim.screen, { candidates: [], draft: '', categories: [], error: null, result: null }, 'A cleared by the logout step even though B is already known')
  sim.run(d2, 'member-b', t2)
  assert.deepEqual(sim.screen.candidates, [], 'nothing from A while B loads')
  // B 조회 지연 후 응답
  sim.pending[sim.pending.length - 1].release()
  await sim.pending[sim.pending.length - 1].p
  assert.deepEqual(sim.screen.candidates, ['member-b-row'])
  assert.deepEqual(sim.log.loads, ['member-a', 'member-b'], 'B loaded once')
  assert.equal(sim.log.redirects, 0)
})

test('even if the logout step was skipped, entering B over a screen that still shows A resets first', () => {
  const g = createMemberScreenGate()
  g.acceptInitial(g.beginInitial(), 'member-a')
  g.markDisplayed('member-a')
  g.onAuthChange('SIGNED_OUT', null)
  g.onAuthChange('SIGNED_IN', 'member-b')
  const plan = g.planAfterAuth('first', 'member-b', g.ticket())
  assert.deepEqual(JSON.parse(JSON.stringify(plan)), { reset: true, redirect: false, enter: 'member-b' })
})

test('plans: same member keeps everything; plain sign-out resets and redirects; stale enter does not load', () => {
  const g = createMemberScreenGate()
  g.acceptInitial(g.beginInitial(), 'member-a')
  g.markDisplayed('member-a')
  const keep = g.planAfterAuth(g.onAuthChange('TOKEN_REFRESHED', 'member-a'), 'member-a', g.ticket())
  assert.deepEqual(JSON.parse(JSON.stringify(keep)), { reset: false, redirect: false, enter: null })
  const staleTicket = g.ticket()
  const out = g.onAuthChange('SIGNED_OUT', null)
  assert.deepEqual(JSON.parse(JSON.stringify(g.planAfterAuth(out, null, g.ticket()))), { reset: true, redirect: true, enter: null })
  g.markDisplayed(null)
  g.onAuthChange('SIGNED_IN', 'member-c')
  const stale = g.planAfterAuth('first', 'member-c', staleTicket)
  assert.equal(stale.enter, null, 'only the latest ticket loads')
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
  // 초기 조회는 시작 표(beginInitial)와 대조해 늦은 결과·늦은 로그인 이동을 버리고, 이벤트의 first·anonymous도 처리한다
  assert.match(page, /beginInitial\(\)/)
  assert.match(page, /acceptInitial\(/)
  // 늦은 결과·늦은 이동 판단은 planAfterAuth(모듈 시험으로 검증)에 맡기고, 화면은 계획의 redirect가 참일 때만 이동한다
  const init = page.slice(page.indexOf('acceptInitial('), page.indexOf('acceptInitial(') + 500)
  assert.ok(init.indexOf('planAfterAuth(') > -1 && init.indexOf('planAfterAuth(') < init.indexOf('router.push'), 'initial: plan before redirect')
  assert.ok(init.indexOf('if (plan.redirect)') > -1 && init.indexOf('if (plan.redirect)') < init.indexOf('router.push'), 'initial: redirect only by plan')
  const cb2 = page.slice(page.indexOf('onAuthStateChange('), page.indexOf('onAuthStateChange(') + 1600)
  assert.ok(cb2.indexOf('planAfterAuth(') > -1 && cb2.indexOf('planAfterAuth(') < cb2.indexOf('router.push'), 'callback: plan before redirect')
  assert.ok(cb2.indexOf('if (plan.redirect)') > -1 && cb2.indexOf('if (plan.redirect)') < cb2.indexOf('router.push'), 'callback: redirect only by plan')
  assert.doesNotMatch(cb2, /decision === 'keep' \|\| decision === 'first'\) return/, 'first from an event is not skipped')
  assert.match(page, /planAfterAuth\(/)
  assert.match(page, /markDisplayed\(null\)/)
  assert.match(page, /markDisplayed\(user\.id\)/)
  // 로그아웃은 기존 로그인 이동, 자동 수집 없음
  assert.match(page, /getBlogAuthPath\(\)/)
  assert.ok(!/setTimeout\([^)]*handle(Collect|PerplexitySubmit)/.test(page))
})
