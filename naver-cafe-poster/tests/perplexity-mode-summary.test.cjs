// 2026-12-09 (Claude-blog r3, 주인님 지시 CMD-20261209-03): 검색 방식 아래 핵심 설명, 「내 키로 사용 가능 모델 확인」 뒤에는 쓸 수 있는 모델만, 0개면 노란 안내.
// 외부 호출 0. 공용 perplexityModels.ts는 바꾸지 않았는지도 확인한다(설명·거르기는 앱 전용 perplexityModeSummary.ts).
const { test } = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const ts = require('typescript')

const root = path.resolve(__dirname, '..')
function load(rel) {
  const mod = { exports: {} }
  const code = ts.transpileModule(fs.readFileSync(path.join(root, rel), 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText
  new Function('require', 'module', 'exports', code)(require, mod, mod.exports)
  return mod.exports
}
const M = load('src/lib/perplexityModels.ts')
const U = load('src/lib/perplexityModeSummary.ts')
const ids = (groups) => groups.flatMap((g) => g.models.map((m) => m.id))
const groupsOf = () => (typeof M.perplexityModelsForTier === 'function' ? M.perplexityModelsForTier(2) : M.groupPerplexityModels())

test('세 방식 모두 짧은 핵심 설명이 있고, 정리 AI 이름이 이 앱과 맞다', () => {
  for (const mode of M.PERPLEXITY_MODES) {
    const s = U.PERPLEXITY_MODE_SUMMARY[mode]
    assert.ok(typeof s === 'string' && s.length >= 40 && s.length <= 160, mode)
    assert.ok(s.includes("OpenAI"), mode + ' 정리 AI')
  }
  assert.match(U.PERPLEXITY_MODE_SUMMARY.sonar, /검색과 요약을 한 번에/)
  assert.match(U.PERPLEXITY_MODE_SUMMARY.search, /최근 1주일 기사 10개/)
  assert.match(U.PERPLEXITY_MODE_SUMMARY.search_model, /고른 모델/)
  assert.ok(!('summary' in M.PERPLEXITY_MODE_INFO.sonar), '공용 모델 파일에 summary를 넣지 않음')
  assert.equal(typeof M.visiblePerplexityGroups, 'undefined', '공용 모델 파일에 거르기 함수를 넣지 않음')
})

test('모델 목록 거르기: 확인 전·빈 결과는 전체, 확인 뒤엔 키 목록만, 지금 고른 모델은 남김, 빈 묶음 숨김, 0개 판단', () => {
  const all = groupsOf()
  const total = ids(all)
  assert.deepEqual(ids(U.visiblePerplexityGroups(all, null, '')), total, '확인 전')
  assert.deepEqual(ids(U.visiblePerplexityGroups(all, new Set(), '')), total, '빈 결과')
  const t0 = all[0].models.slice(0, 2).map((m) => m.id)
  const listed = new Set([...t0, 'unknown/not-in-table'])
  const only = U.visiblePerplexityGroups(all, listed, '')
  assert.deepEqual(ids(only), t0, '키 목록에 있는 모델만(표에 없는 ID는 무시)')
  assert.equal(only.length, 1, '빈 묶음 숨김')
  const kept = all[all.length - 1].models[0].id
  const withKeep = U.visiblePerplexityGroups(all, listed, kept)
  assert.deepEqual(ids(withKeep), [...t0, kept], '지금 고른 모델은 목록에 없어도 남김')
  const none = new Set(['unknown/not-in-table'])
  assert.equal(U.visiblePerplexityGroups(all, none, '').length, 0, '고를 수 있는 모델 0개')
  assert.deepEqual(ids(U.visiblePerplexityGroups(all, none, kept)), [kept], '0개여도 지금 고른 모델은 남김')
})

test('설정 화면 연결: 선택 아래 설명 줄, 거른 목록, 목록에 없는 현재 선택 표시, 0개 노란 안내', () => {
  const card = fs.readFileSync(path.join(root, 'src/components/settings/PerplexityPreference.tsx'), 'utf8')
  assert.ok(card.includes('📘 {PERPLEXITY_MODE_SUMMARY[mode]}'))
  assert.ok(card.indexOf('📘 {PERPLEXITY_MODE_SUMMARY[mode]}') < card.indexOf('💰 {PERPLEXITY_MODE_INFO[mode].cost}'))
  assert.ok(card.includes('visiblePerplexityGroups(groupPerplexityModels(), listed, model).map((g)'))
  assert.ok(card.includes('현재 선택 · 이 키 목록에 없음') && !card.includes('이 키 목록에 있음'))
  assert.ok(card.includes('고를 수 있는 모델만 보여 줍니다'))
  assert.ok(card.includes('const emptyList = listed !== null && (listed.size === 0 || noUsable)'), '0개도 노란 안내 조건에 포함')
  assert.ok(card.includes("visiblePerplexityGroups(groupPerplexityModels(), listed, '').length === 0"), '0개 판단은 지금 고른 모델을 빼고 센다')
  assert.ok(card.includes('정리 모델 목록에서 고를 수 있는 모델이 없습니다'))
  assert.ok(card.includes('검색만으로 바꾸기'))
})
