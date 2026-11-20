// 2026-11-20 MOV-SHOTS-IG-CONFIG-ID(영상 담당 claude-win-video, 주인님 지시 「원인 파악후 조치해줘」)
// 인스타그램(Facebook 로그인) 연결의 순수 함수 — 서버 전용 코드와 분리해 node --test로 시험한다.
//
// 원인: 회원 Meta 앱이 「비즈니스용 Facebook 로그인(Facebook Login for Business)」 제품만 쓰면
//   로그인 창에 권한 목록(scope) 대신 앱 화면에서 만든 「구성 ID(config_id)」를 보내야 한다(Meta 공식 문서).
//   scope로 보내면 페이지 권한 없이 로그인이 끝나 콜백에서 인스타 비즈니스 계정을 찾지 못했고,
//   콜백이 오류를 버려 화면엔 아무 안내가 없었다.
// 해결: 구성 ID가 등록돼 있으면 config_id 방식, 없으면 예전 scope 방식(기존 회원 동작 그대로).
//   실패하면 이유 코드(reason)를 주소에 실어 화면에 안내한다(토큰·비밀값은 싣지 않음).

/**
 * 로그인 창 주소의 질의 값. 구성 ID가 비어 있으면 예전 scope 방식(기존 회원 그대로),
 * 정상이면 scope 대신 config_id(+ 코드 응답 강제), 형식이 틀리면 던진다(조용히 scope로 바꾸지 않음 — A2).
 */
export function buildAuthorizeParams(input: {
  appId: string;
  redirectUri: string;
  state: string;
  scopes: string;
  configId?: string | null;
}): Record<string, string> {
  const cfg = classifyConfigId(input.configId);
  if (cfg.kind === "malformed") throw new Error(CONFIG_ID_MALFORMED_MESSAGE);
  const base = { client_id: input.appId, redirect_uri: input.redirectUri, response_type: "code", state: input.state };
  if (cfg.kind === "valid") return { ...base, config_id: cfg.id, override_default_response_type: "true" };
  return { ...base, scope: input.scopes };
}

/** 구성 ID 판정: 비었으면 absent, 숫자 5~30자리(앞뒤 공백 제거)면 valid, 그 밖은 malformed */
export function classifyConfigId(value: string | null | undefined): { kind: "absent" } | { kind: "valid"; id: string } | { kind: "malformed" } {
  const v = (value ?? "").trim();
  if (!v) return { kind: "absent" };
  return /^\d{5,30}$/.test(v) ? { kind: "valid", id: v } : { kind: "malformed" };
}

/** 숫자 구성 ID면 그 값, 아니면 null(비었거나 형식 오류) */
export function normalizeConfigId(value: string | null | undefined): string | null {
  const c = classifyConfigId(value);
  return c.kind === "valid" ? c.id : null;
}

export const CONFIG_ID_MALFORMED_MESSAGE =
  "등록된 「Facebook 로그인 구성 ID」 형식이 올바르지 않습니다(숫자만, 5~30자리). 설정 페이지에서 다시 등록하거나 지워 주세요.";

/** 설정 저장 때 키 값 검사 — 구성 ID 칸만 형식을 본다. 문제가 없으면 null */
export function apiKeySaveError(provider: string, value: string): string | null {
  if (provider !== "facebook_login_config_id") return null;
  return classifyConfigId(value).kind === "valid" ? null : CONFIG_ID_MALFORMED_MESSAGE;
}

/**
 * A3(맥 msg_e77ef008442e): 공용 연결 계정 저장 실패 기록 — 고정 코드 + DB 오류 코드(SQLSTATE 5자리)만.
 * 오류 문구·세부·힌트·입력값(토큰 포함)은 넣지 않는다. 코드 모양이 아니면 other.
 */
export function sharedSaveFailureLog(error: unknown): { code: "shared_save_failed"; dbCode: string } {
  const raw = error && typeof error === "object" && "code" in error ? (error as { code?: unknown }).code : undefined;
  return { code: "shared_save_failed", dbCode: typeof raw === "string" && /^[0-9A-Z]{5}$/.test(raw) ? raw : "other" };
}

/**
 * 서버 기록에 남길 값(A2): 정해진 단계 이름과 허용 목록 값·참거짓만. 오류 원문·주소·응답·토큰은 넣지 않는다.
 * oauthError는 페이스북이 돌려준 값 중 access_denied만 그대로, 나머지는 other.
 */
export function connectFailureLog(
  stage: ConnectFailReason,
  extra: { oauthError?: string | null; hasCode?: boolean; hasState?: boolean } = {},
): { stage: ConnectFailReason; oauthError?: "access_denied" | "other"; hasCode?: boolean; hasState?: boolean } {
  const out: { stage: ConnectFailReason; oauthError?: "access_denied" | "other"; hasCode?: boolean; hasState?: boolean } = {
    stage: parseConnectFailReason(stage),
  };
  if (extra.oauthError != null) out.oauthError = extra.oauthError === "access_denied" ? "access_denied" : "other";
  if (typeof extra.hasCode === "boolean") out.hasCode = extra.hasCode;
  if (typeof extra.hasState === "boolean") out.hasState = extra.hasState;
  return out;
}

export const CONNECT_FAIL_REASONS = ["denied", "no_app", "no_secret", "token_exchange", "no_ig_account", "save_failed", "unknown"] as const;
export type ConnectFailReason = (typeof CONNECT_FAIL_REASONS)[number];

/** 주소에서 읽은 값을 정해진 이유 코드로만 받는다(다른 값은 unknown) */
export function parseConnectFailReason(value: string | null | undefined): ConnectFailReason {
  return (CONNECT_FAIL_REASONS as readonly string[]).includes(value ?? "") ? (value as ConnectFailReason) : "unknown";
}

/** 회원에게 보여 줄 한 줄 안내 */
export function connectFailMessage(reason: ConnectFailReason): string {
  switch (reason) {
    case "denied":
      return "페이스북 허용 화면에서 취소되었거나 권한을 받지 못했습니다. 다시 연결하면서 모든 권한을 허용해 주세요.";
    case "no_app":
      return "설정 페이지에 Facebook 앱 ID가 없습니다. 「API키등록·플랫폼연동」에서 먼저 등록해 주세요.";
    case "no_secret":
      return "Facebook 앱 ID와 짝이 되는 앱 시크릿이 없습니다. 같은 칸(Facebook 앱 시크릿)에 등록해 주세요.";
    case "token_exchange":
      return "페이스북에서 연결 토큰을 받지 못했습니다. 등록한 앱 ID·시크릿이 같은 앱 것인지, Meta 앱의 「유효한 OAuth 리디렉션 URI」에 콜백 주소가 있는지 확인해 주세요.";
    case "no_ig_account":
      return "연결된 Facebook 페이지에서 인스타그램 비즈니스 계정을 찾지 못했습니다. ① 인스타가 비즈니스·크리에이터 계정이고 페이스북 페이지에 연결돼 있는지 ② 허용 화면에서 그 페이지와 인스타 계정을 선택했는지 ③ Meta 앱이 「비즈니스용 Facebook 로그인」이면 설정에 「Facebook 로그인 구성 ID」를 등록했는지 확인해 주세요.";
    case "save_failed":
      return "연결 정보를 저장하지 못했습니다. 잠시 뒤 다시 연결해 주세요.";
    default:
      return "인스타그램 연결에 실패했습니다. 다시 연결해 주세요.";
  }
}
