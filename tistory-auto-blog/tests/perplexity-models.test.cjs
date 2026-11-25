// 2026-11-26 (CC-BLOG-01, 티스토리 재사용 Master msg_c37d55ec0cf7 · Master msg_52d17e9ab43a · S1): Perplexity Orchestrator 모델·최소 등급 허용 목록.
// 근거: https://docs.perplexity.ai/docs/orchestrator/models#access-by-usage-tier · https://docs.perplexity.ai/docs/orchestrator/faq
// S1 범위: 공용 조회·검증 데이터만(화면·실제 호출·저장 연결은 다음 단계). 외부 호출 0.
const { test } = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const ts = require('typescript')

const root = path.resolve(__dirname, '..')
const src = fs.readFileSync(path.join(root, 'utils/ai/perplexityModels.ts'), 'utf8')
const mod = { exports: {} }
new Function('module', 'exports', ts.transpileModule(src, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText)(mod, mod.exports)
const M = mod.exports
const plain = (v) => JSON.parse(JSON.stringify(v))

// 공식 표(2026-11-26 확인)의 전체 ID와 최소 등급 — 표가 바뀌면 이 고정값과 데이터 파일을 함께 고친다.
const OFFICIAL = {
  0: ['google/gemini-3.8-flash', 'google/gemini-3.7-flash', 'google/gemini-3.6-flash', 'google/gemini-3.5-flash', 'google/gemini-3.5-flash-lite',
    'xai/grok-4.7', 'xai/grok-4.6', 'xai/grok-4.5', 'perplexity/glm-5.3', 'perplexity/glm-5.3-flash', 'perplexity/deepseek-v4-pro-0813', 'perplexity/kimi-k3'],
  1: ['anthropic/claude-sonnet-5-5', 'anthropic/claude-sonnet-5', 'anthropic/claude-haiku-5-5', 'anthropic/claude-opus-4-8', 'anthropic/claude-opus-4-7',
    'anthropic/claude-opus-4-6', 'anthropic/claude-opus-4-5', 'anthropic/claude-sonnet-4-6', 'anthropic/claude-sonnet-4-5', 'anthropic/claude-haiku-4-5',
    'openai/gpt-6.2-astra', 'openai/gpt-6.2-sol', 'openai/gpt-6.1-sol', 'openai/gpt-6.1-terra', 'openai/gpt-6-astra', 'openai/gpt-6-sol', 'openai/gpt-6-luna',
    'openai/gpt-5.6-sol', 'openai/gpt-5.6-terra', 'openai/gpt-5.6-luna', 'openai/gpt-5.5', 'openai/gpt-5.4', 'openai/gpt-5.4-mini', 'openai/gpt-5.4-nano',
    'openai/gpt-5.3-codex', 'openai/gpt-5.2', 'openai/gpt-5.1', 'openai/gpt-5', 'openai/gpt-5-mini', 'openai/gpt-5-nano',
    'google/gemini-4-neon', 'google/gemini-4-hydrogen'],
  2: ['anthropic/claude-fable-5-2', 'anthropic/claude-fable-5-1', 'anthropic/claude-fable-5', 'anthropic/claude-opus-5-5', 'anthropic/claude-opus-5'],
}

test('data: every official id with its minimum tier, nothing extra, checked date and sources', () => {
  const byId = new Map(M.PERPLEXITY_MODELS.map((m) => [m.id, m]))
  assert.equal(byId.size, M.PERPLEXITY_MODELS.length, 'no duplicate ids')
  const expected = Object.entries(OFFICIAL).flatMap(([tier, ids]) => ids.map((id) => [id, Number(tier)]))
  assert.equal(M.PERPLEXITY_MODELS.length, expected.length)
  for (const [id, tier] of expected) {
    assert.ok(byId.has(id), `missing ${id}`)
    assert.equal(byId.get(id).minTier, tier, id)
    assert.match(byId.get(id).price, /\$/, `${id} price`)
  }
  assert.equal(M.PERPLEXITY_MODELS_CHECKED, '2026-11-26')
  assert.ok(M.PERPLEXITY_MODELS_SOURCES.some((u) => u.includes('orchestrator/models')))
  assert.ok(M.PERPLEXITY_MODELS_SOURCES.some((u) => u.includes('orchestrator/faq')))
})

test('display: Tier 0 and Tier 1 이상 groups; Tier 2 requirement is stated on each model', () => {
  assert.deepEqual(plain(M.PERPLEXITY_TIER_GROUPS.map((g) => g.label)), ['Tier 0', 'Tier 1 이상'])
  const grouped = M.groupPerplexityModels()
  assert.equal(grouped.length, 2)
  assert.equal(grouped[0].models.length, OFFICIAL[0].length)
  assert.equal(grouped[1].models.length, OFFICIAL[1].length + OFFICIAL[2].length)
  const opus55 = M.findPerplexityModel('anthropic/claude-opus-5-5')
  assert.match(M.perplexityModelLabel(opus55), /Tier 2 이상 필요/)
  assert.doesNotMatch(M.perplexityModelLabel(M.findPerplexityModel('openai/gpt-6-luna')), /Tier 2/)
  assert.doesNotMatch(M.perplexityModelLabel(M.findPerplexityModel('perplexity/glm-5.3')), /Tier/)
})

test('notice: the static table does not promise access, and refusals are not read as sign-up credits only', () => {
  const n = M.PERPLEXITY_ACCESS_NOTICE
  assert.match(n, /보장/)
  assert.match(n, /프로젝트|조직/)
  assert.doesNotMatch(n, /가입 크레딧만/)
})

test('validate model: known id ok; missing provider prefix, typo and unsupported are explicit errors (no silent fallback)', () => {
  assert.deepEqual(plain(M.validatePerplexityModel('openai/gpt-6-luna')), { ok: true, model: 'openai/gpt-6-luna' })
  assert.deepEqual(plain(M.validatePerplexityModel('  perplexity/glm-5.3 ')), { ok: true, model: 'perplexity/glm-5.3' })
  const prefix = M.validatePerplexityModel('gpt-6-luna')
  assert.equal(prefix.ok, false)
  assert.equal(prefix.reason, 'prefix')
  assert.match(prefix.error, /openai\/gpt-6-luna/)
  for (const [value, reason] of [['openai/gpt-6-lunar', 'unsupported'], ['openai/gpt-6-pro', 'unsupported'], ['', 'missing'], [undefined, 'missing'], [42, 'missing']]) {
    const r = M.validatePerplexityModel(value)
    assert.equal(r.ok, false, String(value))
    assert.equal(r.reason, reason, String(value))
    assert.ok(r.error.length > 0)
    assert.equal('model' in r, false, 'no fallback model returned')
  }
})

test('validate setting: no saved setting keeps the current Sonar; saved settings are checked before any provider request', () => {
  assert.deepEqual(plain(M.validatePerplexitySetting(null)), { ok: true, mode: 'sonar' })
  assert.deepEqual(plain(M.validatePerplexitySetting(undefined)), { ok: true, mode: 'sonar' })
  assert.deepEqual(plain(M.validatePerplexitySetting({ mode: 'sonar' })), { ok: true, mode: 'sonar' })
  assert.deepEqual(plain(M.validatePerplexitySetting({ mode: 'search' })), { ok: true, mode: 'search' })
  assert.deepEqual(plain(M.validatePerplexitySetting({ mode: 'search_model', model: 'xai/grok-4.7' })), { ok: true, mode: 'search_model', model: 'xai/grok-4.7' })
  const typo = M.validatePerplexitySetting({ mode: 'search_model', model: 'xai/grok-47' })
  assert.equal(typo.ok, false)
  assert.equal(typo.reason, 'unsupported')
  const badMode = M.validatePerplexitySetting({ mode: 'drop-table' })
  assert.equal(badMode.ok, false)
  assert.equal(badMode.reason, 'mode')
  assert.equal(M.validatePerplexitySetting('garbage').ok, false, 'a saved non-object is an error, not Sonar')
  assert.deepEqual([...M.PERPLEXITY_MODES], ['sonar', 'search', 'search_model'])
})
