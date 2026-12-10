// 2026-12-09 (SUBM-20261209-74): safe-fetch 리디렉트 때 헤더·메서드 정리(네트워크·DNS 0 — 공개 IP 주소와 가짜 fetch만 사용)
const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const ts = require('typescript')

const source = fs.readFileSync(path.join(__dirname, '../utils/safeFetch.ts'), 'utf8')
const code = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText
const lib = {}
new Function('exports', 'require', code)(lib, (id) => (id === 'server-only' ? {} : id === 'undici' ? { Agent: class { close() { return Promise.resolve() } } } : require(id)))

// 첫 요청은 status·location으로 리디렉트, 두 번째 요청은 200. 각 요청의 주소·메서드·헤더·본문을 기록한다.
async function follow(status, from, to, init) {
  const calls = []
  const realFetch = global.fetch
  global.fetch = async (url, options) => {
    calls.push({ url: String(url), method: (options.method ?? 'GET').toUpperCase(), headers: new Headers(options.headers), body: options.body })
    return calls.length === 1 ? new Response(null, { status, headers: { location: to } }) : new Response('ok', { status: 200 })
  }
  try { await lib.safeFetch(from, init) } finally { global.fetch = realFetch }
  assert.equal(calls.length, 2)
  return calls[1]
}
const authInit = () => ({ method: 'POST', body: '{"title":"t"}', headers: { Authorization: 'Basic dXNlcjphcHAtcGFzcw==', Cookie: 'sid=1', 'X-Api-Key': 'k', 'User-Agent': 'UA', 'Content-Type': 'application/json' } })

test('cross-origin redirect drops Authorization, Cookie and API key headers', async () => {
  const second = await follow(307, 'http://8.8.8.8/wp-json/wp/v2/posts', 'http://8.8.4.4/wp-json/wp/v2/posts', authInit())
  assert.equal(second.url, 'http://8.8.4.4/wp-json/wp/v2/posts')
  assert.equal(second.headers.get('authorization'), null)
  assert.equal(second.headers.get('cookie'), null)
  assert.equal(second.headers.get('x-api-key'), null)
  assert.equal(second.headers.get('user-agent'), 'UA')
  assert.equal(second.method, 'POST', '307 keeps the method')
})

test('same-origin 307 keeps the credentials and the body', async () => {
  const second = await follow(307, 'http://8.8.8.8/a', 'http://8.8.8.8/b', authInit())
  assert.equal(second.headers.get('authorization'), 'Basic dXNlcjphcHAtcGFzcw==')
  assert.equal(second.method, 'POST')
  assert.equal(second.body, '{"title":"t"}')
})

test('POST followed through 301/302 and anything through 303 becomes GET without a body', async () => {
  for (const status of [301, 302, 303]) {
    const second = await follow(status, 'http://8.8.8.8/a', 'http://8.8.8.8/b', authInit())
    assert.equal(second.method, 'GET', String(status))
    assert.equal(second.body, undefined, String(status))
    assert.equal(second.headers.get('content-type'), null, String(status))
    assert.equal(second.headers.get('authorization'), 'Basic dXNlcjphcHAtcGFzcw==', 'same origin keeps auth ' + status)
  }
})

test('plain GET redirect across hosts keeps ordinary headers only', async () => {
  const second = await follow(302, 'http://8.8.8.8/a', 'http://1.1.1.1/b', { headers: { 'User-Agent': 'UA', Accept: 'text/html' } })
  assert.equal(second.method, 'GET')
  assert.equal(second.headers.get('accept'), 'text/html')
  assert.equal(second.headers.get('user-agent'), 'UA')
})
