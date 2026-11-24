// AI 프롬프트 생성기 — 브라우저 쪽 연결 함수와 회원별 설정(브라우저 보관).
// 화면은 fetch를 직접 쓰지 않고 이 함수만 부른다.
import type { KeyValueStore } from "../prompts/board.ts";
import { isEnhanceModel } from "./protocol.ts";

export type EnhanceResult = { prompt: string; truncated: boolean; removedNonAscii: boolean };

export async function requestEnhance(fetcher: typeof fetch, input: { model: string; idea: string; styleId: string }, signal?: AbortSignal): Promise<EnhanceResult> {
  let res: Response;
  try {
    res = await fetcher("/api/enhance-prompt", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ consent: true, model: input.model, idea: input.idea, styleId: input.styleId }),
      signal,
    });
  } catch {
    // 응답을 못 받았으면 호출이 됐는지 알 수 없다 — 자동으로 다시 보내지 않는다
    throw new Error("응답을 받지 못했습니다. 회원님 키로 호출됐을 수 있으니, 필요하면 직접 한 번 더 눌러 주세요.");
  }
  let d: Record<string, unknown> = {};
  try {
    d = (await res.json()) as Record<string, unknown>;
  } catch {
    // 아래에서 기본 문구
  }
  if (!res.ok || typeof d.prompt !== "string") throw new Error(typeof d.error === "string" && d.error ? d.error : "프롬프트를 만들지 못했습니다.");
  return { prompt: d.prompt, truncated: d.truncated === true, removedNonAscii: d.removedNonAscii === true };
}

export type EnhanceStatus = { hasKey: boolean; models: { id: string; tier: string; label: string }[] };

/** 생성기 상태 읽기(/api/enhance-prompt GET) — 회원 Claude 키 여부와 Claude 모델만 */
export async function fetchEnhanceStatus(fetcher: typeof fetch): Promise<EnhanceStatus> {
  const res = await fetcher("/api/enhance-prompt", { cache: "no-store" });
  let d: Record<string, unknown> = {};
  try {
    d = (await res.json()) as Record<string, unknown>;
  } catch {
    // 아래에서 기본 문구
  }
  if (!res.ok || !Array.isArray(d.models)) throw new Error(typeof d.error === "string" && d.error ? d.error : "등록된 Claude 키를 확인하지 못했습니다.");
  const models = (d.models as Record<string, unknown>[]).filter((m) => isEnhanceModel(m?.id)).map((m) => ({ id: String(m.id), tier: String(m.tier), label: String(m.label) }));
  return { hasKey: d.hasKey === true, models };
}

// 회원별 설정 — 유료 호출 안내 동의와 고른 모델(값은 이 브라우저에만)
const key = (memberId: string) => `fis.enhance.v1:${memberId}`;
export type EnhanceSettings = { consent: boolean; model: string | null };

export function loadEnhanceSettings(storage: KeyValueStore, memberId: string): EnhanceSettings {
  try {
    const d = JSON.parse(storage.getItem(key(memberId)) ?? "null") as { consent?: unknown; model?: unknown } | null;
    return { consent: d?.consent === true, model: isEnhanceModel(d?.model) ? d.model : null };
  } catch {
    return { consent: false, model: null };
  }
}
export function saveEnhanceSettings(storage: KeyValueStore, memberId: string, s: EnhanceSettings): void {
  try {
    storage.setItem(key(memberId), JSON.stringify({ v: 1, consent: s.consent, model: isEnhanceModel(s.model) ? s.model : null }));
  } catch {
    // 설정 보관은 편의 기능
  }
}
