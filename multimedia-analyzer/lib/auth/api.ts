import "server-only";
import { AUTH_MESSAGES } from "./config";
import type { ServerAuthResult } from "./resolve";

const MESSAGES = { AUTH_REQUIRED: AUTH_MESSAGES.required, AUTH_FORBIDDEN: AUTH_MESSAGES.forbidden, AUTH_UNAVAILABLE: AUTH_MESSAGES.unavailable } as const;

// 거절 결과를 API 응답으로 바꾼다: {error, code}, no-store, 리다이렉트 없음.
export function authDeniedResponse(result: Extract<ServerAuthResult, { kind: "denied" }>) {
  return Response.json({ error: MESSAGES[result.code], code: result.code }, { status: result.status, headers: { "cache-control": "no-store" } });
}
