// 2026-11-26 (CC-BLOG-01, 티스토리 재사용 Master msg_c37d55ec0cf7 · Master msg_45e63faeeb37): 글감 수집 화면 → 설정 → 돌아오기 왕복에서 입력 초안을 복원한다.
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

function findJsdom() {
  const candidates = ['jsdom', process.env.AIMASTER_JSDOM_PATH, path.resolve(root, '../ai-work-workspace/node_modules/jsdom')].filter(Boolean)
  for (const candidate of candidates) {
    try { return require(candidate).JSDOM } catch { /* Use an existing installation if available. */ }
  }
  return null
}

const JSDOM = findJsdom()
test('both Perplexity settings links restore the same member’s input once, without collecting', { skip: !JSDOM && 'jsdom unavailable' }, async (t) => {
  const dom = new JSDOM('<!doctype html><div id="app"></div>', { url: 'https://tistory.example.invalid/candidates' })
  for (const [key, value] of Object.entries({ window: dom.window, document: dom.window.document, IS_REACT_ACT_ENVIRONMENT: true })) {
    const previous = Object.getOwnPropertyDescriptor(globalThis, key)
    Object.defineProperty(globalThis, key, { value, configurable: true, writable: true })
    t.after(() => previous ? Object.defineProperty(globalThis, key, previous) : delete globalThis[key])
  }
  t.after(() => dom.window.close())

  const React = require('react')
  const { createRoot } = require('react-dom/client')
  const { act } = React
  const host = document.getElementById('app')
  document.addEventListener('click', (event) => {
    if (event.target.closest('a[href="/settings"]')) event.preventDefault()
  })

  let member = 'member-a'
  let collectCalls = 0
  const supabase = {
    auth: {
      getUser: async () => ({ data: { user: { id: member } } }),
      onAuthStateChange: () => ({ data: { subscription: { unsubscribe() {} } } }),
    },
    from: (table) => ({
      select() { return this },
      eq() { return this },
      order: async () => ({ data: table === 'tistory_categories' ? [{ id: 7, name: '시험 카테고리' }] : [] }),
    }),
  }
  const fetchMock = async (url) => {
    if (url === '/api/newsblur-account/feeds') return { json: async () => ({ connected: false }) }
    assert.equal(url, '/api/candidates/perplexity')
    collectCalls += 1
    return { ok: false, json: async () => ({ code: 'tier', error: '시험용 등급 오류' }) }
  }
  const router = { push: assert.fail }
  const Empty = () => null
  const stubs = {
    'next/navigation': { useRouter: () => router },
    'next/link': Empty,
    '@/blog/utils/supabase/client': { createClient: () => supabase },
    '@/blog/utils/basePath': { getBlogBasePath: () => '', getBlogAuthPath: () => '/auth' },
    '@/blog/components/settings/ImageStorageNotice': { ImageStorageNotice: Empty },
    '@/blog/app/_components/CategoryManagementModal': Empty,
    '@/blog/components/candidates/ShortsSearch': Empty,
    '@/utils/errorMessage': { getErrorMessage: (error) => error.message },
    '@/blog/utils/collectDraft': d,
  }
  function load(relativePath) {
    const file = path.join(root, relativePath)
    const code = ts.transpileModule(fs.readFileSync(file, 'utf8'), {
      compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX, esModuleInterop: true },
    }).outputText
    const entry = { exports: {} }
    new Function('require', 'module', 'exports', 'fetch', code)((id) => {
      if (id in stubs) return stubs[id]
      if (id.startsWith('@/blog/')) return load(`${id.slice('@/blog/'.length)}.ts`)
      if (id.startsWith('./')) return load(path.join(path.dirname(relativePath), `${id}.ts`))
      return require(id)
    }, entry, entry.exports, fetchMock)
    return entry.exports
  }
  const Page = load('app/candidates/page.tsx').default
  let screen
  async function openCandidates() {
    screen = createRoot(host)
    await act(async () => { screen.render(React.createElement(Page)) })
  }
  const closeCandidates = async () => {
    if (screen) await act(async () => { screen.unmount(); screen = null })
  }
  const input = () => host.querySelector('input[placeholder="예: 다이어트 보조제"]')
  const category = () => [...host.querySelectorAll('label')].find((label) => label.textContent === '수집할 카테고리').nextElementSibling
  const choosePerplexity = () => act(async () => {
    [...host.querySelectorAll('button')].find((button) => button.textContent.startsWith('Perplexity (')).click()
  })
  const editDraft = async () => {
    await choosePerplexity()
    await act(async () => {
      Object.getOwnPropertyDescriptor(dom.window.HTMLInputElement.prototype, 'value').set.call(input(), draft.topic)
      input().dispatchEvent(new dom.window.Event('input', { bubbles: true }))
      category().value = draft.categoryId
      category().dispatchEvent(new dom.window.Event('change', { bubbles: true }))
    })
  }

  for (const [label, showError] of [['설정에서 변경', false], ['설정에서 Perplexity 확인하기', true]]) {
    await t.test(label, async () => {
      for (const returningMember of ['member-a', 'member-b']) {
        member = 'member-a'
        window.sessionStorage.clear()
        try {
          await openCandidates()
          await editDraft()
          if (showError) await act(async () => { input().form.requestSubmit() })
          const link = [...host.querySelectorAll('a')].find((anchor) => anchor.textContent === label)
          assert.ok(link, 'the settings link is available')
          assert.equal(link.getAttribute('href'), '/settings')
          const beforeClick = collectCalls
          await act(async () => { link.click() })
          await closeCandidates()
          member = returningMember
          await openCandidates()
          if (member === 'member-a') {
            assert.equal(input()?.value, draft.topic, 'same member sees the typed topic after returning')
            assert.equal(category().value, draft.categoryId)
          } else {
            await choosePerplexity()
            assert.equal(input().value, '', 'another member sees an empty topic')
            assert.equal(category().value, '')
          }
          await closeCandidates()
          member = 'member-a'
          await openCandidates()
          await choosePerplexity()
          assert.equal(input().value, '', 'the saved draft cannot be restored a second time')
          assert.equal(category().value, '')
          assert.equal(collectCalls, beforeClick, 'navigation and restore never trigger collection')
        } finally {
          await closeCandidates()
        }
      }
    })
  }
})

test('page: the member load restores the draft with no auto collect and success clears it', () => {
  const page = fs.readFileSync(path.join(root, 'app/candidates/page.tsx'), 'utf8')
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
