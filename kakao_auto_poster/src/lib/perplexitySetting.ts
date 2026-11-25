// 카카오톡 뉴스레터의 수동 Perplexity 검색 방식과 모델을 브라우저에 저장한다.
// 모델·등급·검증은 공용 사본 ./perplexityModels.ts(같은 기준), 저장 키·회원 처리는 이 앱 소유.
// 같은 브라우저의 다른 회원이 유료 모델 선택을 이어받지 않게 회원 id별 키로만 읽고 쓴다.
// 회원 확인 전에는 브라우저에서 설정을 읽거나 쓰지 않는다.
import { validatePerplexitySetting, type PerplexityMode } from './perplexityModels'

export const KAKAO_PERPLEXITY_MODES: Record<PerplexityMode, { label: string; cost: string }> = {
  sonar: { label: 'Sonar Pro (기본)', cost: 'Perplexity Sonar Pro 사용량이 발생합니다.' },
  search: { label: '검색만 (Search API)', cost: 'Perplexity Search API 사용량이 발생합니다.' },
  search_model: { label: '검색 + 선택 모델 (Orchestrator)', cost: 'Perplexity Search API와 선택 모델 사용량이 발생합니다.' },
}

export const perplexitySettingKey = (userId: string) => `kakao-auto-posting:perplexity-setting:${userId}`

/** 저장된 값이 없으면 null(=지금 Sonar). 깨진 값은 그대로 돌려줘 검사에서 오류가 나게 한다. 저장소를 못 쓰면 null. */
export function readSavedPerplexitySetting(userId: string | null | undefined): unknown {
  if (!userId) return null
  let raw: string | null = null
  try {
    raw = window.localStorage.getItem(perplexitySettingKey(userId))
  } catch {
    return null
  }
  if (raw === null) return null
  try {
    return JSON.parse(raw)
  } catch {
    return raw
  }
}

export type PerplexitySettingSaveResult = 'saved' | 'invalid' | 'failed'

export function savePerplexitySetting(userId: string | null | undefined, setting: unknown): PerplexitySettingSaveResult {
  if (!userId) return 'failed'
  const check = validatePerplexitySetting(setting)
  if (!check.ok) return 'invalid'
  const value = check.mode === 'search_model' ? { mode: check.mode, model: check.model } : { mode: check.mode }
  try {
    window.localStorage.setItem(perplexitySettingKey(userId), JSON.stringify(value))
    return 'saved'
  } catch {
    return 'failed'
  }
}
