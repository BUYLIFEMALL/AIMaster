// Meta 통합 로그인(Unified login) — 2026-12-02 주인님 지시.
// 2026년 10월 말 이후 새로 만든 Meta 앱에는 「Instagram 로그인이 포함된 API 설정」이 없고
// 「API setup with Unified login」(권장)·「Facebook 로그인이 포함된 API 설정」(옛 방식)만 있다.
// 통합 로그인 = 비즈니스용 Facebook 로그인 + 앱의 「구성 ID(config_id)」. 권한 목록(scope) 대신 config_id를 넘기고,
// 코드 교환은 graph.facebook.com, 토큰은 비즈니스 통합 시스템 사용자 토큰(기본 만료 없음), Facebook 페이지 불필요.
// 공식: developers.facebook.com/documentation/facebook-login/facebook-login-for-business ·
//       developers.facebook.com/documentation/instagram-platform/overview
// 이 파일은 순수 함수만(화면·서버·시험 공용). 네트워크 호출은 client.ts.
import type { InstagramBusinessAccount } from "./client";

export const UNIFIED_GRAPH_VERSION = "v21.0";
// 공식 get-started Step 4: https://www.facebook.com/dialog/oauth?client_id&config_id&redirect_uri&response_type=code(&display=popup&prompt=login) — 경로에 버전 없음
const DIALOG_BASE = "https://www.facebook.com/dialog/oauth";
/** 선택 화면에서 페이지 대신 인스타 계정으로 고르기 위한 후보 키 앞머리 */
const CANDIDATE_PREFIX = "ig:";
const INSTAGRAM_SCOPE = /^instagram_/;

export function isValidConfigId(raw: string): boolean {
  return /^\d{5,30}$/.test(raw.trim());
}

/**
 * 통합 로그인 시작 주소 — config_id가 scope를 대신한다(공식: scope는 쓰지 않음).
 * prompt=login: Facebook·Instagram 로그인 선택지를 모두 보여 줌(공식 Step 4). state는 우리 CSRF·회원 확인용(공식 예시엔 없지만 OAuth 표준 파라미터).
 */
export function buildUnifiedLoginUrl(input: { appId: string; configId: string; redirectUri: string; state: string }): string {
  const params = new URLSearchParams({
    client_id: input.appId,
    config_id: input.configId.trim(),
    redirect_uri: input.redirectUri,
    response_type: "code",
    prompt: "login",
    state: input.state,
  });
  return `${DIALOG_BASE}?${params.toString()}`;
}

export interface UnifiedInstagramAccount {
  igUserId: string;
  igUsername: string;
}

/** GET /me/assigned_instagram_accounts?fields=id,username 응답 → 계정 목록(중복·빈 id 제거) */
export function parseAssignedInstagramAccounts(json: unknown): UnifiedInstagramAccount[] {
  const rows = json && typeof json === "object" && Array.isArray((json as { data?: unknown }).data) ? (json as { data: unknown[] }).data : [];
  const seen = new Set<string>();
  const out: UnifiedInstagramAccount[] = [];
  for (const r of rows) {
    if (!r || typeof r !== "object") continue;
    const id = String((r as { id?: unknown }).id ?? "").trim();
    if (!id || seen.has(id)) continue;
    seen.add(id);
    const name = (r as { username?: unknown }).username;
    out.push({ igUserId: id, igUsername: typeof name === "string" ? name : "" });
  }
  return out;
}

type DebugToken = { data?: { scopes?: unknown; granular_scopes?: unknown } };

/** GET /debug_token 응답 → 인스타 권한(instagram_*)이 붙은 대상 계정 번호들 */
export function instagramIdsFromDebugToken(json: unknown): string[] {
  const gs = (json as DebugToken)?.data?.granular_scopes;
  if (!Array.isArray(gs)) return [];
  const ids = new Set<string>();
  for (const g of gs) {
    if (!g || typeof g !== "object") continue;
    const scope = String((g as { scope?: unknown }).scope ?? "");
    const targets = (g as { target_ids?: unknown }).target_ids;
    if (!INSTAGRAM_SCOPE.test(scope) || !Array.isArray(targets)) continue;
    for (const t of targets) if (String(t).trim()) ids.add(String(t).trim());
  }
  return [...ids];
}

/** GET /debug_token 응답 → instagram_content_publish 권한이 붙은 대상 계정 번호들(없으면 빈 목록 = 계정 단위 제한 정보 없음) */
export function publishTargetsFromDebugToken(json: unknown): string[] {
  const gs = (json as DebugToken)?.data?.granular_scopes;
  if (!Array.isArray(gs)) return [];
  const g = gs.find((x) => x && typeof x === "object" && (x as { scope?: unknown }).scope === "instagram_content_publish") as { target_ids?: unknown } | undefined;
  return Array.isArray(g?.target_ids) ? (g!.target_ids as unknown[]).map((t) => String(t).trim()).filter(Boolean) : [];
}

/** 게시 대상 제한이 있으면 그 계정만 후보로(회원이 게시 권한을 준 계정만 고를 수 있게) */
export function limitToPublishTargets(accounts: UnifiedInstagramAccount[], publishTargets: readonly string[]): UnifiedInstagramAccount[] {
  return publishTargets.length ? accounts.filter((a) => publishTargets.includes(a.igUserId)) : accounts;
}

/** GET /debug_token 응답 → 받은 권한 목록 */
export function grantedScopesFromDebugToken(json: unknown): string[] {
  const s = (json as DebugToken)?.data?.scopes;
  return Array.isArray(s) ? s.filter((x): x is string => typeof x === "string") : [];
}

/**
 * 코드 교환 응답의 expires_in → 만료 시각. 공식 문서: 만료는 「구성에 따름」(구성 미리보기에 표시).
 * 응답에 양수 expires_in이 있으면 그 시각, 0·없음이면 null(만료 정보 없음 — 근거는 unifiedExpirySource로 함께 저장).
 */
export function unifiedTokenExpiresAt(expiresIn: number | undefined, now = Date.now()): string | null {
  return typeof expiresIn === "number" && Number.isFinite(expiresIn) && expiresIn > 0 ? new Date(now + expiresIn * 1000).toISOString() : null;
}

/** 만료 판단 근거(저장용): 응답에 expires_in이 있었는지 */
export function unifiedExpirySource(expiresIn: number | undefined): "response_expires_in" | "response_no_expiry" {
  return typeof expiresIn === "number" && Number.isFinite(expiresIn) && expiresIn > 0 ? "response_expires_in" : "response_no_expiry";
}

/** GET /me?fields=client_business_id 응답 → 회원 비즈니스 포트폴리오 ID(공식 Step 6, 저장 권장 항목) */
export function parseClientBusinessId(json: unknown): string | null {
  const v = json && typeof json === "object" ? (json as { client_business_id?: unknown }).client_business_id : null;
  return typeof v === "string" && /^\d{3,30}$/.test(v) ? v : null;
}

/** 선택 화면(accounts/select) 후보 — 통합 로그인은 페이지가 없어 인스타 계정 번호로 키를 만든다 */
export function toUnifiedCandidates(accounts: UnifiedInstagramAccount[]): InstagramBusinessAccount[] {
  return accounts.map((a) => ({ pageId: `${CANDIDATE_PREFIX}${a.igUserId}`, pageName: "통합 로그인(페이지 연결 불필요)", igUserId: a.igUserId, igUsername: a.igUsername }));
}

export function isUnifiedCandidateKey(key: string): boolean {
  return key.startsWith(CANDIDATE_PREFIX) && key.length > CANDIDATE_PREFIX.length;
}

export function igUserIdFromCandidateKey(key: string): string | null {
  return isUnifiedCandidateKey(key) ? key.slice(CANDIDATE_PREFIX.length) : null;
}
