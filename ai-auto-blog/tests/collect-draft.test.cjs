// 2026-11-26 (CC-BLOG-01, Master msg_45e63faeeb37): 글감 수집 화면 → 설정 → 돌아오기 왕복에서 입력 초안을 복원한다.
// 탭 저장소(sessionStorage)에 회원별 키로 보관, 같은 회원이 돌아오면 한 번만 복원하고 지운다.
// 다른 회원 로그인·30분 경과·정상 수집 뒤에는 남기지 않는다. 자동 재실행 없음(화면 시험에서 확인).
const { test } = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const ts = require('typescript')

const root = path.resolve(__dirname, '..')
const src = fs.readFileSync(path.join(root, 'utils/collectDraft.ts'), 'utf8')
const js = ts.transpileModule(src, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText
const mod = { exports: {} }
new Function('module', 'exports', js)(mod, mod.exports)
const d = mod.exports
const plain = (v) => JSON.parse(JSON.stringify(v))

function store(initial = {}) {
  const m = new Map(Object.entries(initial))
  return {
    m,
    get length() { return m.size },
    key: (i) => [...m.keys()][i] ?? null,
    getItem: (k) => (m.has(k) ? m.get(k) : null),
    setItem: (k, v) => { m.set(k, String(v)) },
    removeItem: (k) => { m.delete(k) },
  }
}
const NOW = 1_800_000_000_000
const draft = { method: 'perplexity', topic: '전기차 보조금', categoryId: '7' }

test('same member round-trip restores once, then the draft is gone', () => {
  const s = store()
  d.saveCollectDraft(s, 'member-a', draft, NOW)
  assert.deepEqual(plain(d.takeCollectDraft(s, 'member-a', NOW + 60_000)), draft)
  assert.equal(d.takeCollectDraft(s, 'member-a', NOW + 61_000), null)
  assert.equal(s.length, 0)
})

test('another member never sees it, and every saved draft is cleared for them', () => {
  const s = store({ unrelated: 'keep' })
  d.saveCollectDraft(s, 'member-a', draft, NOW)
  assert.equal(d.takeCollectDraft(s, 'member-b', NOW + 1000), null)
  assert.equal(d.takeCollectDraft(s, 'member-a', NOW + 2000), null, 'member A draft was removed when B loaded')
  assert.equal(s.getItem('unrelated'), 'keep', 'other app keys are untouched')
})

test('expired, malformed, foreign-owner or bad-method drafts are ignored and removed', () => {
  const s = store()
  d.saveCollectDraft(s, 'member-a', draft, NOW)
  assert.equal(d.takeCollectDraft(s, 'member-a', NOW + d.DRAFT_TTL_MS + 1), null)
  const key = d.draftKey('member-a')
  for (const raw of ['{not json', JSON.stringify({ v: 1, userId: 'member-z', savedAt: NOW, ...draft }), JSON.stringify({ v: 1, userId: 'member-a', savedAt: NOW, method: 'evil', topic: 'x', categoryId: '' })]) {
    const t = store({ [key]: raw })
    assert.equal(d.takeCollectDraft(t, 'member-a', NOW), null)
    assert.equal(t.length, 0)
  }
})

test('saving needs a member id, trims long topics, and a successful collect clears all drafts', () => {
  const s = store({ unrelated: 'keep' })
  d.saveCollectDraft(s, '', draft, NOW)
  assert.equal(s.length, 1)
  d.saveCollectDraft(s, 'member-a', { ...draft, topic: 'x'.repeat(900) }, NOW)
  assert.equal(d.takeCollectDraft(store(Object.fromEntries(s.m)), 'member-a', NOW).topic.length, d.TOPIC_MAX)
  d.clearCollectDraft(s)
  assert.deepEqual([...s.m.keys()], ['unrelated'])
})

test('a missing or throwing storage never breaks the page', () => {
  const broken = { get length() { throw new Error('blocked') }, key() { throw new Error('blocked') }, getItem() { throw new Error('blocked') }, setItem() { throw new Error('blocked') }, removeItem() { throw new Error('blocked') } }
  assert.doesNotThrow(() => d.saveCollectDraft(broken, 'member-a', draft, NOW))
  assert.equal(d.takeCollectDraft(broken, 'member-a', NOW), null)
  assert.doesNotThrow(() => d.clearCollectDraft(broken))
  assert.equal(d.takeCollectDraft(null, 'member-a', NOW), null)
})

test('page: settings link saves the draft, the member load restores it once with no auto collect, success clears it', () => {
  const page = fs.readFileSync(path.join(root, 'app/candidates/page.tsx'), 'utf8')
  assert.equal([...page.matchAll(/href="\/settings" onClick=\{saveDraftBeforeSettings\}/g)].length, 2, 'both settings links save before leaving')
  assert.match(page, /takeCollectDraft\(/)
  assert.match(page, /clearCollectDraft\(/)
  const restore = page.slice(page.indexOf('takeCollectDraft('), page.indexOf('takeCollectDraft(') + 600)
  assert.match(restore, /setPerplexityTopic\(/)
  assert.match(restore, /setCollectCategoryId\(/)
  assert.match(restore, /setMethod\(/)
  assert.ok(!/handleCollect|handlePerplexitySubmit|fetch\(/.test(restore), 'restoring never re-runs a collect')
  const success = page.slice(page.indexOf("setResultMsg(`블로그 주제"), page.indexOf("setResultMsg(`블로그 주제") + 200)
  assert.ok(page.indexOf('clearCollectDraft(') > -1 && /clearCollectDraft\(/.test(page.slice(page.indexOf('const handleCollect'), page.indexOf('const handleHttpSubmit'))), 'success path clears drafts')
  assert.ok(success.length > 0)
})
