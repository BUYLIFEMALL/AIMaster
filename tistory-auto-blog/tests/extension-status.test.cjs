// 2026-12-10 (IMPROVEMENTS 130): 확장 ping 응답 판정(utils/extensionStatus.ts)과 설정 화면·사이드바 배지가 같은 판정을 쓰는지 확인한다.
// 네트워크·확장 실행 0: 함수는 typescript로 바로 변환해 부르고, 화면 두 곳은 소스 문자열로 확인한다.
const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const ts = require('typescript')

const root = path.join(__dirname, '..')
const read = (file) => fs.readFileSync(path.join(root, file), 'utf8').replace(/\r\n/g, '\n')
const code = ts.transpileModule(read('utils/extensionStatus.ts'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText
const lib = {}
new Function('exports', 'require', code)(lib, require)
const { extensionStatus, compareExtensionVersions, parseExtensionVersion } = lib
const WEB = 'v2.04'

test('응답 없음·ok 아님은 「응답 확인 안 됨」(미설치로 단정하지 않음)', () => {
  for (const ping of [null, undefined, {}, { ok: false, version: 'v2.04' }, { ok: 'true', version: 'v2.04' }]) {
    assert.deepEqual(extensionStatus(ping, WEB), { state: 'no-response', installed: null })
  }
})

test('같은 버전은 latest — 형식이 달라도(v2.04 · 2.04 · v2.4.0) 같은 판으로 본다', () => {
  for (const version of ['v2.04', '2.04', 'v2.4.0', ' v2.04 ']) {
    assert.equal(extensionStatus({ ok: true, version }, WEB).state, 'latest', version)
  }
})

test('더 새 버전은 newer — 업데이트 안내 없음', () => {
  for (const version of ['v2.05', 'v2.10', 'v3.00', 'v2.4.1']) {
    assert.equal(extensionStatus({ ok: true, version }, WEB).state, 'newer', version)
  }
})

test('비교 가능한 낮은 버전만 update', () => {
  for (const version of ['v2.03', 'v1.99', '2.3.9', 'v1.59']) {
    const result = extensionStatus({ ok: true, version }, WEB)
    assert.equal(result.state, 'update', version)
    assert.equal(result.installed, version)
  }
})

test('빈 값·버전 없음은 「응답 있음 · 버전 미확인」', () => {
  for (const version of ['', '   ', undefined, null]) {
    assert.deepEqual(extensionStatus({ ok: true, version }, WEB), { state: 'unknown-version', installed: null })
  }
})

test('알 수 없는 형식은 「버전 미확인」이고 업데이트로 보지 않는다', () => {
  for (const version of ['버전 확인 불가', 'v2', 'v2.04-beta', '2.04.1.7', 'latest', 204, { v: 2 }]) {
    const result = extensionStatus({ ok: true, version }, WEB)
    assert.equal(result.state, 'unknown-version', String(version))
  }
})

test('웹 기준 버전을 읽지 못하면 비교하지 않는다', () => {
  assert.equal(extensionStatus({ ok: true, version: 'v1.00' }, '').state, 'unknown-version')
  assert.equal(compareExtensionVersions('v2.04', 'abc'), null)
})

test('숫자 비교는 자리별 숫자 크기(문자열 비교 아님)', () => {
  assert.ok(compareExtensionVersions('v2.10', 'v2.9') > 0)
  assert.ok(compareExtensionVersions('v10.00', 'v9.99') > 0)
  assert.equal(compareExtensionVersions('v2.04', '2.4.0'), 0)
  assert.deepEqual(parseExtensionVersion('v2.04'), [2, 4, 0])
})

test('설정 화면은 공용 판정을 쓰고 옛 「!==」 비교·「설치 전」 단정이 없다', () => {
  const source = read('components/settings/ExtensionSettings.tsx')
  assert.match(source, /import \{ extensionStatus \} from '@\/blog\/utils\/extensionStatus'/)
  assert.match(source, /import \{ useExtensionPing \} from '@\/blog\/utils\/useExtensionPing'/)
  assert.match(source, /const \{ ping, checking, check: detect \} = useExtensionPing\(\)/)
  assert.match(source, /const status = extensionStatus\(ping, EXTENSION_VERSION\)/)
  assert.match(source, /const isUpdate = !checking && status\.state === 'update'/)
  assert.doesNotMatch(source, /installedVersion !== EXTENSION_VERSION/)
  assert.doesNotMatch(source, /'설치 전 · ZIP 다운로드 필요'/)
  assert.doesNotMatch(source, /버전 확인 불가/)
})

test('사이드바 배지는 같은 판정·같은 기준 버전을 쓰고 설정 화면으로 이어진다', () => {
  const source = read('app/_components/BlogSidebar.tsx')
  assert.match(source, /import \{ extensionStatus \} from "@\/utils\/extensionStatus"/)
  assert.match(source, /import \{ useExtensionPing \} from "@\/utils\/useExtensionPing"/)
  assert.match(source, /const \{ ping, checking \} = useExtensionPing\(\)/)
  assert.match(source, /import extensionManifest from "\.\.\/\.\.\/extension\/manifest\.json"/)
  assert.match(source, /const status = extensionStatus\(ping, EXTENSION_VERSION\)/)
  assert.match(source, /<ExtensionBadge onClick=\{handleItemClick\} \/>/)
  assert.match(source, /href="\/settings"/)
  assert.match(source, /role="status" aria-live="polite"/)
  for (const text of ['확장 확인 중…', '확장 응답 있음 · ', '확장 업데이트 필요 · ', '확장 응답 있음 · 버전 미확인', '확장 응답 확인 안 됨']) {
    assert.ok(source.includes(text), text)
  }
  // 화면에 나오는 배지 문구(view 블록)에 무응답을 미설치·계정 미연동으로 단정하는 말이 없다(주석 설명은 제외).
  const view = source.slice(source.indexOf('const view = checking'), source.indexOf('return (', source.indexOf('const view = checking')))
  assert.ok(view.length > 0)
  assert.doesNotMatch(view, /미설치|설치 안 됨|연동 안 됨|미연동|연결 안 됨/)
})

test('좁은 화면: 배지 글자가 줄어들 수 있고 점은 찌그러지지 않는다', () => {
  const source = read('app/_components/BlogSidebar.tsx')
  assert.match(source, /className="mx-1 mb-2 flex min-w-0 items-center gap-2[^"]*"/)
  assert.match(source, /h-2 w-2 shrink-0 rounded-full/)
  assert.match(source, /className="min-w-0 break-keep"/)
})
