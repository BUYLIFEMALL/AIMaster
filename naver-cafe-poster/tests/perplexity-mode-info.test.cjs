// 2026-12-06 (CC-BLOG-01, Master msg_8ef14fec92ed): 공용 사본 perplexityModels.ts 는 그대로 두고 화면에 보이는 기본 항목 이름·비용 안내만 이 앱 override 로 바꾼다.
const { test } = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const ts = require('typescript')

const root = path.resolve(__dirname, '..')
const srcRoot = path.join(root, 'src')
const cache = new Map()
function resolveAlias(name) {
  if (name.startsWith('@/blog/')) return path.join(root, name.slice('@/blog/'.length) + '.ts')
  return path.join(srcRoot, name.slice(2) + '.ts')
}
function load(file) {
  if (cache.has(file)) return cache.get(file)
  const code = ts.transpileModule(fs.readFileSync(file, 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, esModuleInterop: true } }).outputText
  const mod = { exports: {} }
  new Function('require', 'module', 'exports', code)((name) => (name.startsWith('@/') ? load(resolveAlias(name)) : require(name)), mod, mod.exports)
  cache.set(file, mod.exports)
  return mod.exports
}
const infoFile = path.join(root, 'src/lib/perplexityModeInfo.ts')
const modelsFile = path.join(root, 'src/lib/perplexityModels.ts')

test('default option is shown as the Agent API without claiming the same cost or a fixed dollar amount', () => {
  const { PERPLEXITY_MODE_INFO } = load(infoFile)
  assert.equal(PERPLEXITY_MODE_INFO.sonar.label, '기본 방식(Perplexity Agent API · fast)')
  assert.doesNotMatch(PERPLEXITY_MODE_INFO.sonar.label, /Sonar Pro/)
  assert.doesNotMatch(PERPLEXITY_MODE_INFO.sonar.cost, /같은 방식|같은 요금|지금과 같/)
  assert.doesNotMatch(PERPLEXITY_MODE_INFO.sonar.cost, /\$\s*\d/, 'no fixed dollar amount')
  assert.match(PERPLEXITY_MODE_INFO.sonar.cost, /Agent API/)
  assert.match(PERPLEXITY_MODE_INFO.sonar.cost, /2,000토큰/)
  const shared = load(modelsFile).PERPLEXITY_MODE_INFO
  assert.deepEqual(PERPLEXITY_MODE_INFO.search, shared.search)
  assert.deepEqual(PERPLEXITY_MODE_INFO.search_model, shared.search_model)
})

test('saved member settings stay compatible: stored mode id sonar and no setting both mean the default', () => {
  const { validatePerplexitySetting, PERPLEXITY_MODES } = load(modelsFile)
  assert.ok(PERPLEXITY_MODES.includes('sonar'))
  assert.deepEqual(validatePerplexitySetting({ mode: 'sonar' }), { ok: true, mode: 'sonar' })
  assert.deepEqual(validatePerplexitySetting(null), { ok: true, mode: 'sonar' })
  assert.deepEqual(validatePerplexitySetting({ mode: 'search' }), { ok: true, mode: 'search' })
})

test('screens read the default label from the app override, not from the shared copy', () => {
  for (const file of ["src/components/candidates/CandidateCollector.tsx","src/components/settings/PerplexityPreference.tsx"]) {
    const text = fs.readFileSync(path.join(root, file), 'utf8')
    assert.match(text, /import \{ PERPLEXITY_MODE_INFO \} from ['"][^'"]*perplexityModeInfo['"]/, file)
    const shared = text.match(/import\s*\{([^}]*)\}\s*from\s*['"][^'"]*perplexityModels['"]/)
    assert.ok(!shared || !/PERPLEXITY_MODE_INFO/.test(shared[1]), file + ' no longer takes the mode info from the shared copy')
  }
})
