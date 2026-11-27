// 2026-11-26 (CC-BLOG-01, BLOG-PPLX-NAVER-MANUAL): naver-blog-agent의 Perplexity 검색 방식·모델 설정 브라우저 저장(앱 전용).
// 모델·등급·검증은 공용 사본 ./perplexityModels.ts(같은 기준), 저장 키·회원 처리는 이 앱 소유.
// 같은 브라우저의 다른 회원이 유료 모델 선택을 이어받지 않게 회원 id별 키로만 읽고 쓴다.
// 소유자를 알 수 없는 예전 공용 키 값은 누구에게도 적용·이관하지 않는다. 회원 id가 없으면(로그아웃·확인 전) 읽지도 쓰지도 않는다.
import { isPerplexityTier, validatePerplexitySetting, type PerplexityTier } from './perplexityModels'

export const LEGACY_PERPLEXITY_SETTING_KEY = 'naver-blog-agent:perplexity-setting'
export const perplexitySettingKey = (userId: string) => `naver-blog-agent:perplexity-setting:${userId}`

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
  // 2026-11-28: 회원 등급(tier)이 있으면 함께 저장한다(없는 예전 값은 그대로).
  const value = check.mode === 'search_model' ? { mode: check.mode, model: check.model, ...(check.tier !== null ? { tier: check.tier } : {}) } : { mode: check.mode }
  try {
    window.localStorage.setItem(perplexitySettingKey(userId), JSON.stringify(value))
    return 'saved'
  } catch {
    return 'failed'
  }
}

/**
 * 2026-11-28 Master msg_9c68c45ad044: 등급을 낮춰 고른 모델이 그 등급을 넘으면 낮춘 등급만 즉시 저장한다
 * ({ mode: 'search_model', tier }, 모델 없음). 이전 상위 모델은 남기지 않는다 → validatePerplexitySetting이 'missing'으로 거절해
 * 회원이 모델을 다시 고를 때까지 「검색 + 선택 모델」 수집만 막힌다(다른 방식·모델로 몰래 바꾸지 않음).
 */
export function savePerplexityTierOnly(userId: string | null | undefined, tier: unknown): PerplexitySettingSaveResult {
  if (!userId) return 'failed'
  if (!isPerplexityTier(tier)) return 'invalid'
  try {
    window.localStorage.setItem(perplexitySettingKey(userId), JSON.stringify({ mode: 'search_model', tier }))
    return 'saved'
  } catch {
    return 'failed'
  }
}

/** 모델을 다시 고르기 전(등급만 저장된) 상태면 그 등급, 아니면 null. 화면이 이 상태를 오류가 아니라 「모델 선택 필요」로 보여 주게 한다. */
export function pendingPerplexityTier(saved: unknown): PerplexityTier | null {
  if (!saved || typeof saved !== 'object') return null
  const s = saved as { mode?: unknown; tier?: unknown; model?: unknown }
  return s.mode === 'search_model' && isPerplexityTier(s.tier) && (s.model === undefined || s.model === null || s.model === '') ? s.tier : null
}
