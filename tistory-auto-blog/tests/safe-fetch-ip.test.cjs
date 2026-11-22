// 공용 safe-fetch 기준의 IP 대역 판정(IP 주소만 사용 — DNS·네트워크 요청 0)
const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const ts = require('typescript')

const source = fs.readFileSync(path.join(__dirname, '../utils/safeFetch.ts'), 'utf8')
const code = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText
const lib = {}
new Function('exports', 'require', code)(lib, (id) => (id === 'server-only' ? {} : id === 'undici' ? { Agent: class {} } : require(id)))

const blocked = {
  ipv4: ['0.0.0.0', '10.0.0.1', '100.64.0.1', '127.0.0.1', '169.254.1.1', '172.16.0.1', '192.168.0.1', '192.0.0.1', '192.0.2.1', '198.18.0.1', '224.0.0.1'],
  ipv6: ['::', '::1', '::ffff:127.0.0.1', 'fc00::1', 'fe80::1', 'fec0::1', 'ff02::1', '64:ff9b::7f00:1', '64:ff9b:1::a00:1', '2002:7f00:1::', '2001::1', '2001:0:4136:e378::1', '2001:db8::1'],
}
const open = {
  ipv4: ['8.8.8.8', '172.32.0.1', '192.0.1.1', '192.0.66.108', '192.0.78.24'],
  ipv6: ['2001:4860:4860::8888', '2606:4700:4700::1111', '2a00:1450:4001::200e', '::ffff:8.8.8.8'],
}
const href = (family, ip) => (family === 'ipv6' ? `http://[${ip}]/` : `http://${ip}/`)

for (const family of ['ipv4', 'ipv6']) {
  test(`${family}: special-use ranges are rejected`, async () => {
    for (const ip of blocked[family]) await assert.rejects(lib.assertPublicUrl(href(family, ip)), lib.BlockedUrlError, ip)
  })
  test(`${family}: public ranges are accepted`, async () => {
    for (const ip of open[family]) await assert.doesNotReject(lib.assertPublicUrl(href(family, ip)), ip)
  })
}
