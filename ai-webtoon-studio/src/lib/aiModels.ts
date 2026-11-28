// 설정 창의 모델 선택을 실제 생성에 적용하는 규칙(2026-11-24, CC-SNS-01). 브라우저·서버가 함께 쓰는 순수 함수만 둔다.
// 왜: 예전에는 설정 창 값이 저장만 되고 글은 늘 gemini-3.8-flash, 그림은 늘 유료 Gemini를 먼저 불러 회원이 고른 값과 요금·결과가 달랐다.
// 모델 기준: docs/AI_MODEL_CATALOG.md (Gemini 중가 균형 기본 3.8 Flash, 저가 3.5 Flash Lite).

export const TEXT_MODELS = ["gemini-3.8-flash", "gemini-3.5-flash-lite"] as const;
export type TextModel = (typeof TEXT_MODELS)[number];
export const DEFAULT_TEXT_MODEL: TextModel = "gemini-3.8-flash";

/** 허용한 글 모델이면 그대로, 아니면(빈 값·옛 이름·임의 문자열) 기본 모델 — 서버가 목록 밖 모델을 부르지 않게 한다 */
export function pickTextModel(value: unknown): TextModel {
  return typeof value === "string" && (TEXT_MODELS as readonly string[]).includes(value) ? (value as TextModel) : DEFAULT_TEXT_MODEL;
}

/** 그림을 유료 Gemini(회원 본인 키)로 먼저 만들지. 「무료 대체 렌더러」를 골랐으면 유료 호출을 건너뛴다 */
export function usesPaidImageModel(imageModel: unknown): boolean {
  return imageModel !== "pollinations-flux";
}

// ── 무료 대체 그림 회원 선택(2026-11-28, CC-SNS-01, 주인님 「회원이 고르게 해」) ──
// 왜: 예전에는 유료 Gemini가 실패하면 회원에게 묻지 않고 외부 무료 서비스(pollinations.ai)로 컷 설명을 보냈다.
// 이제 회원이 설정 창에서 직접 켠 경우에만 대체한다(기본·옛 설정·이상한 값은 모두 꺼짐).

/** 회원이 설정 창에서 「실패하면 무료 대체 그림 사용」을 정확히 켜 두었는지 */
export function allowsExternalFallback(settings: unknown): boolean {
  return !!settings && typeof settings === "object" && (settings as { allowExternalFallback?: unknown }).allowExternalFallback === true;
}

/** 화면에 띄우는 실패 원인 — 응답 상태로만 고른 고정 문구(서버 원문·컷 설명·키를 넣지 않는다) */
export function safeImageFailureReason(r: { status?: number; noKey?: boolean }): string {
  const s = typeof r?.status === "number" ? r.status : 0;
  if (r?.noKey) return "Gemini 키가 등록되지 않았습니다(설정에서 본인 키 등록).";
  if (s === 0) return "네트워크 연결 문제로 그림 서버에 닿지 못했습니다.";
  if (s === 401 || s === 403) return "로그인 또는 이용 권한을 확인해 주세요.";
  if (s === 429) return "Gemini 사용 한도를 넘었습니다. 잠시 뒤 다시 시도해 주세요.";
  if (s === 400) return "요청을 처리하지 못했습니다(설명 길이·참고 그림 확인).";
  if (s === 504) return "그림 생성 시간이 초과됐습니다.";
  if (s >= 500) return "Gemini 그림 서버에서 오류가 났습니다.";
  return `그림 생성에 실패했습니다(상태 ${s}).`;
}

export class ImageGenerationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ImageGenerationError";
  }
}

export type PaidImageResult = { ok: true; dataUrl: string } | { ok: false; status?: number; noKey?: boolean };

/** 외부 전송 종류: direct = 회원이 「무료 대체 렌더러」를 직접 고름, fallback = 유료 실패 뒤 대체 */
export type ExternalKind = "direct" | "fallback";

/**
 * 외부 전송 바로 직전의 재확인(v2, 2026-11-28): 요청을 시작한 계정과 지금 계정이 같고(둘 다 있어야 함),
 * 지금 설정이 그 전송을 명시적으로 고른 상태일 때만 허용. 대기 중 동의 철회·로그아웃·계정 전환이면 거부.
 */
export function externalStillAllowed(kind: ExternalKind, startAccount: unknown, currentAccount: unknown, settings: unknown): boolean {
  if (typeof startAccount !== "string" || startAccount === "" || currentAccount !== startAccount) return false;
  const s = (settings && typeof settings === "object" ? settings : {}) as { imageModel?: unknown };
  return kind === "direct" ? !usesPaidImageModel(s.imageModel) : allowsExternalFallback(settings);
}

/**
 * 외부 전송 직전 최종 확인(v3, 2026-11-28, Master msg_17220537c65d).
 * - 유료 응답이 401·403이면 세션이 끊긴 것으로 보고 인증 확인 없이 거부.
 * - 페이지 메모리만으로 허용하지 않는다: 인증 서버 확인(verifyUser — 브라우저 클라이언트 auth.getUser())이
 *   시작 계정과 같은 사용자를 돌려줘야 하고, 기다리는 동안 계정·동의가 바뀌지 않았어야 한다.
 * - 확인 실패·예외·시간 초과(timeoutMs) = 거부.
 */
export async function verifyExternalNow(
  check: { kind: ExternalKind; paidStatus?: number },
  deps: {
    startAccount: unknown;
    getCurrentAccount: () => unknown;
    getSettings: () => unknown;
    verifyUser: () => Promise<unknown>;
    timeoutMs?: number;
  },
): Promise<boolean> {
  if (check.paidStatus === 401 || check.paidStatus === 403) return false;
  if (!externalStillAllowed(check.kind, deps.startAccount, deps.getCurrentAccount(), deps.getSettings())) return false;
  let verified: unknown = null;
  try {
    let timer: ReturnType<typeof setTimeout> | undefined;
    const timeout = new Promise<null>((resolve) => { timer = setTimeout(() => resolve(null), deps.timeoutMs ?? 5000); });
    verified = await Promise.race([Promise.resolve().then(() => deps.verifyUser()), timeout]);
    if (timer) clearTimeout(timer);
  } catch {
    return false;
  }
  if (typeof verified !== "string" || verified !== deps.startAccount) return false;
  // 기다리는 동안 로그아웃·계정 전환·동의 철회가 있었는지 다시 본다
  return externalStillAllowed(check.kind, deps.startAccount, deps.getCurrentAccount(), deps.getSettings());
}

/**
 * 그림 경로 결정: 「무료 대체 렌더러」를 직접 고르면 외부로, 아니면 유료 먼저.
 * 유료가 실패하면 회원 동의(allowFallback)가 있을 때만 외부 대체, 없으면 외부 요청 없이 안전한 원인으로 실패.
 */
export async function runImageRoute(opts: {
  paid: boolean;
  /** (v1 호환) externalAllowed가 없을 때만 쓰는 고정 동의값 */
  allowFallback?: boolean;
  /** (v2·v3) 외부 전송 바로 직전에 부르는 재확인(비동기 가능, 유료 실패 상태를 함께 받음). 있으면 allowFallback보다 우선 */
  externalAllowed?: (kind: ExternalKind, ctx: { paidStatus?: number }) => boolean | Promise<boolean>;
  callPaid: () => Promise<PaidImageResult>;
  callExternal: () => Promise<string>;
  onFallback?: (reason: string) => void;
}): Promise<string> {
  const allowed = async (kind: ExternalKind, ctx: { paidStatus?: number }): Promise<boolean> => {
    if (opts.externalAllowed) {
      try { return (await opts.externalAllowed(kind, ctx)) === true; } catch { return false; }
    }
    return kind === "direct" ? true : opts.allowFallback === true;
  };
  if (!opts.paid) {
    if (!(await allowed("direct", {}))) throw new ImageGenerationError("무료 대체 렌더러 사용을 확인하지 못해 그림을 만들지 않았습니다. 설정을 다시 확인한 뒤 생성해 주세요.");
    return opts.callExternal();
  }
  let reason: string;
  let paidStatus = 0;
  try {
    const r = await opts.callPaid();
    if (r.ok) return r.dataUrl;
    paidStatus = typeof r.status === "number" ? r.status : 0;
    reason = safeImageFailureReason(r);
  } catch {
    reason = safeImageFailureReason({ status: 0 });
  }
  if (!(await allowed("fallback", { paidStatus }))) throw new ImageGenerationError(`AI(Gemini) 그림 생성에 실패했습니다. 원인: ${reason} 무료 대체 그림은 설정에서 켠 경우에만 사용됩니다.`);
  opts.onFallback?.(reason);
  return opts.callExternal();
}
