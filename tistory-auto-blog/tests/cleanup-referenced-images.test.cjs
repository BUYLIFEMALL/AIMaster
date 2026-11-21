// 2026-11-21 (CC-BLOG-01, P3): 30일 정리에서 아직 남는 글이 본문에 쓰는 이미지는 지우지 않는다. 네트워크 없음.
// 글은 published_at, 이미지는 파일 생성 시각으로 따로 판정해 이미지만 먼저 지워지면 본문이 깨졌다(2026-11-15 원고 4).
const { test } = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const ts = require('typescript')

const PROGRAM = 'tistory-auto-blog'
const MEMBER = '00000000-0000-4000-8000-00000000000b'
const DAY = 86400000
const OLD = new Date(Date.now() - 40 * DAY).toISOString()
const RECENT = new Date(Date.now() - 29 * DAY).toISOString()
const url = (name) => `https://x.supabase.co/storage/v1/object/public/post-images/${MEMBER}/${PROGRAM}/${name}`
const file = (name) => `${MEMBER}/${PROGRAM}/${name}`

function harness({ posts, files, postsReadError = false }) {
  const tables = { profiles: [{ id: MEMBER, retention_exempt: false }], tistory_posts: posts, tistory_candidates: [] }
  const store = new Map(files)
  const removed = []
  const storage = {
    async list(folder, { offset }) {
      if (offset) return { data: [], error: null }
      if (folder === '') return { data: [...new Set([...store.keys()].map(k => k.split('/')[0]))].map(name => ({ name, id: null })), error: null }
      return { data: [...store].filter(([k]) => k.startsWith(folder + '/')).map(([k, created]) => ({ name: k.slice(folder.length + 1), id: k, created_at: created })), error: null }
    },
    async remove(paths) { removed.push(...paths); paths.forEach(p => store.delete(p)); return { error: null } },
  }
  const client = {
    storage: { from: () => storage },
    from(table) {
      const filters = []; let mode = 'select'; let cols = ''
      const finish = () => {
        if (table === 'tistory_posts' && postsReadError && cols.includes('published_at')) return { data: null, count: null, error: { message: '글 읽기 실패' } }
        const hit = tables[table].filter(r => filters.every(f => f(r)))
        if (mode === 'delete') tables[table] = tables[table].filter(r => !hit.includes(r))
        return { data: hit.map(r => ({ ...r })), count: hit.length, error: null }
      }
      const q = {
        select(c = '') { cols = c; return q }, delete() { mode = 'delete'; return q }, range() { return q },
        lt(k, v) { filters.push(r => r[k] < v); return q }, eq(k, v) { filters.push(r => r[k] === v); return q },
        in(k, v) { filters.push(r => v.includes(r[k])); return q },
        not(k, op, v) { assert.equal(op, 'in'); const ids = v.slice(1, -1).split(','); filters.push(r => !ids.includes(r[k])); return q },
        then(resolve) { resolve(finish()) },
      }
      return q
    },
  }
  const root = path.resolve(__dirname, '..')
  const code = ts.transpileModule(fs.readFileSync(path.join(root, 'app/api/cron/cleanup-images/route.ts'), 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 } }).outputText
  const mock = name => {
    if (name === 'next/server') return { NextResponse: { json: (body, init) => ({ body, status: init?.status || 200 }) } }
    if (name === '@/blog/utils/supabase/admin') return { createAdminClient: () => client }
    if (name === '@/blog/utils/imageStorage') return { POST_IMAGES_BUCKET: 'post-images' }
    if (name === '@/blog/utils/imageRetention') return { RETENTION_DAYS: 30, retentionCutoff: () => new Date(Date.now() - 30 * DAY) }
    if (name === '@/blog/utils/cleanupUsageLog') return { addCleanupCount: () => {}, logCleanupUsage: async () => {}, ownerFromPath: p => p.split('/')[0] }
    return require(name)
  }
  const module = { exports: {} }
  new Function('require', 'module', 'exports', code)(mock, module, module.exports)
  const run = (dry = false) => module.exports.GET({ headers: { get: () => 'Bearer mock-cron' }, nextUrl: new URL(`https://test/api/cron/cleanup-images${dry ? '?dry=1' : ''}`) })
  return { tables, store, removed, run }
}

function withSecret(fn) {
  return async () => {
    const previous = process.env.CRON_SECRET; process.env.CRON_SECRET = 'mock-cron'
    try { await fn() } finally { previous === undefined ? delete process.env.CRON_SECRET : process.env.CRON_SECRET = previous }
  }
}

test('남는 글이 쓰는 오래된 이미지는 남기고, 아무 글도 쓰지 않는 오래된 이미지는 지운다', withSecret(async () => {
  const h = harness({
    posts: [{ id: 'p1', user_id: MEMBER, published_at: RECENT, content: `<img src="${url('used.png')}">` }],
    files: [[file('used.png'), OLD], [file('orphan.png'), OLD]],
  })
  const result = await h.run()
  assert.equal(result.status, 200)
  assert.deepEqual(h.removed, [file('orphan.png')])
  assert.ok(h.store.has(file('used.png')))
  assert.equal(result.body.keptReferencedImages, 1)
  assert.equal(h.tables.tistory_posts.length, 1)
}))

test('지워지는 글과 남는 글이 같은 이미지를 쓰면 이미지는 남기고 지워지는 글만 지운다', withSecret(async () => {
  const h = harness({
    posts: [
      { id: 'old', user_id: MEMBER, published_at: OLD, content: `<img src="${url('shared.png')}"><img src="${url('only-old.png')}">` },
      { id: 'new', user_id: MEMBER, published_at: RECENT, content: `![a](${url('shared.png')})` },
    ],
    files: [[file('shared.png'), OLD], [file('only-old.png'), OLD]],
  })
  const result = await h.run()
  assert.equal(result.status, 200)
  assert.deepEqual(h.removed, [file('only-old.png')])
  assert.deepEqual(h.tables.tistory_posts.map(p => p.id), ['new'])
}))

test('게시일이 비어 있는 글(정리 대상 아님)이 쓰는 이미지도 지우지 않는다', withSecret(async () => {
  const h = harness({
    posts: [{ id: 'p1', user_id: MEMBER, published_at: null, content: `<img src="${url('used.png')}">` }],
    files: [[file('used.png'), OLD]],
  })
  const result = await h.run()
  assert.equal(result.status, 200)
  assert.deepEqual(h.removed, [])
}))

test('남는 글을 읽지 못하면 이미지·글을 하나도 지우지 않는다', withSecret(async () => {
  const h = harness({
    posts: [{ id: 'old', user_id: MEMBER, published_at: OLD, content: '' }],
    files: [[file('orphan.png'), OLD]],
    postsReadError: true,
  })
  const result = await h.run()
  assert.equal(result.status, 500)
  assert.deepEqual(h.removed, [])
  assert.equal(h.tables.tistory_posts.length, 1)
}))
