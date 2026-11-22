// 글감 주소 읽기가 공용 safe-fetch 사본을 거치는지(실제 collector·사본, 가짜 DNS·fetch, 외부 호출 0).
const { test } = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const ts = require('typescript')

const root = path.resolve(__dirname, '..')

function load({ respond = () => new Response('<p>본문</p>'), address = '93.184.216.34' } = {}) {
  const calls = []
  const stubs = {
    'server-only': {},
    'node:dns/promises': { lookup: async () => [{ address, family: 4 }] },
    undici: { Agent: class { close() { return Promise.resolve() } } },
  }
  const fakeFetch = async (url, init) => {
    calls.push({ url: String(url), init })
    return respond(String(url))
  }
  const loadFile = (file) => {
    const code = ts.transpileModule(fs.readFileSync(file, 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, esModuleInterop: true } }).outputText
    const mod = { exports: {} }
    new Function('require', 'module', 'exports', 'fetch', code)((id) => {
      if (id in stubs) return stubs[id]
      if (id.startsWith('.')) return loadFile(`${path.resolve(path.dirname(file), id)}.ts`)
      return require(id)
    }, mod, mod.exports, fakeFetch)
    return mod.exports
  }
  return { collector: loadFile(path.join(root, 'utils/ai/collector.ts')), calls }
}

for (const entry of ['fetchUrlText', 'fetchHtmlForLinks']) {
  test(`${entry}: non-public addresses are refused before any request`, async () => {
    for (const url of ['http://127.0.0.1/', 'http://localhost:3000/', 'http://10.0.0.5/', 'http://169.254.169.254/', 'http://[::1]/', 'http://[2002:7f00:1::]/', 'file:///etc/passwd', 'http://user:pw@example.com/']) {
      const { collector, calls } = load()
      await assert.rejects(collector[entry](url), /내부|사설|http 또는 https|인증 정보|URL/, url)
      assert.equal(calls.length, 0, url)
    }
  })

  test(`${entry}: a host resolving to a non-public address is refused`, async () => {
    const { collector, calls } = load({ address: '10.0.0.5' })
    await assert.rejects(collector[entry]('https://example.com/a'), /내부|사설/)
    assert.equal(calls.length, 0)
  })

  test(`${entry}: every redirect hop is checked`, async () => {
    const { collector, calls } = load({ respond: () => new Response(null, { status: 302, headers: { location: 'http://127.0.0.1/' } }) })
    await assert.rejects(collector[entry]('https://example.com/a'), /내부|사설/)
    assert.equal(calls.length, 1)
  })

  test(`${entry}: an oversized page is stopped`, async () => {
    const { collector } = load({ respond: () => new Response(new Uint8Array(3 * 1024 * 1024 + 10)) })
    await assert.rejects(collector[entry]('https://example.com/a'), /3MB/)
  })
}

test('a public page is still read, with a pinned connection and a time limit', async () => {
  const { collector, calls } = load({ respond: () => new Response('<body><p>공개 글 본문</p></body>') })
  assert.equal(await collector.fetchUrlText('https://example.com/a'), '공개 글 본문')
  assert.ok(calls[0].init.dispatcher)
  assert.ok(calls[0].init.signal)
})

test('Korean non-UTF-8 pages are still decoded', async () => {
  const eucKr = new Uint8Array([0xc7, 0xd1, 0xb1, 0xdb]) // 「한글」
  const { collector } = load({ respond: () => new Response(eucKr, { headers: { 'content-type': 'text/html; charset=euc-kr' } }) })
  assert.equal(await collector.fetchHtmlForLinks('https://example.com/a'), '한글')
})
