// 주소 읽기가 공용 safe-fetch 사본을 쓰고, 에이전트 고유 규칙(80·443 포트, .lan)은 리디렉트마다 유지되는지(외부 호출 0).
const { test } = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const ts = require('typescript')

const src = path.resolve(__dirname, '../src')

function load(respond) {
  const calls = []
  const stubs = {
    'server-only': {},
    'node:dns/promises': { lookup: async () => [{ address: '93.184.216.34', family: 4 }] },
    undici: { Agent: class { close() { return Promise.resolve() } } },
  }
  const fakeFetch = async (url, init) => {
    calls.push({ url: String(url), init })
    return respond(String(url))
  }
  const cache = new Map()
  const loadFile = (rel) => {
    if (cache.has(rel)) return cache.get(rel)
    const code = ts.transpileModule(fs.readFileSync(path.join(src, rel), 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, esModuleInterop: true } }).outputText
    const mod = { exports: {} }
    cache.set(rel, mod.exports)
    new Function('require', 'module', 'exports', 'fetch', code)((id) => {
      if (id in stubs) return stubs[id]
      if (id.startsWith('@/')) return loadFile(`${id.slice(2)}.ts`)
      if (id.startsWith('.')) return loadFile(`${path.relative(src, path.resolve(path.dirname(path.join(src, rel)), id))}.ts`)
      return require(id)
    }, mod, mod.exports, fakeFetch)
    cache.set(rel, mod.exports)
    return mod.exports
  }
  return { collector: loadFile('lib/collector.ts'), calls }
}

const page = () => new Response('<p>본문</p>', { headers: { 'content-type': 'text/html; charset=utf-8' } })
const redirect = (location) => new Response(null, { status: 302, headers: { location } })

test('the connection is pinned through the shared safe-fetch', async () => {
  const { collector, calls } = load(page)
  assert.equal((await collector.fetchPublicHtml('https://example.com/a')).html, '<p>본문</p>')
  assert.ok(calls[0].init.dispatcher, '검사한 주소로 연결을 고정하는 dispatcher')
})

test('a public redirect is followed and reports the final address', async () => {
  const { collector, calls } = load((url) => (url.endsWith('/a') ? redirect('/b') : page()))
  assert.equal((await collector.fetchPublicHtml('https://example.com/a')).finalUrl, 'https://example.com/b')
  assert.equal(calls.length, 2)
})

test('non-standard ports and .lan are refused before any request', async () => {
  for (const url of ['http://example.com:6379/', 'https://example.com:8443/', 'http://printer.lan/']) {
    const { collector, calls } = load(page)
    await assert.rejects(collector.fetchPublicHtml(url), undefined, url)
    assert.equal(calls.length, 0, url)
  }
})

test('the same rules apply to every redirect hop', async () => {
  for (const location of ['http://example.com:6379/', 'http://printer.lan/', 'http://127.0.0.1/', 'http://[2002:7f00:1::]/']) {
    const { collector, calls } = load(() => redirect(location))
    await assert.rejects(collector.fetchPublicHtml('https://example.com/a'), undefined, location)
    assert.equal(calls.length, 1, location)
  }
})

test('collector keeps no private copy of the address classification', () => {
  const text = fs.readFileSync(path.join(src, 'lib/collector.ts'), 'utf8')
  assert.doesNotMatch(text, /function isPrivateIp/i)
  assert.match(text, /from ['"](\.|@\/lib)\/safeFetch['"]/)
})
