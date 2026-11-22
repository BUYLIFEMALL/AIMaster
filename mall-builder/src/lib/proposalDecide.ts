// 메이커 M3 R4-1·R4-2(2026-11-22) — 사진 제안 거절·공급사 철회(0108)·되돌리기(0107) 결과를 화면 문구로. 순수 함수(서버 액션·시험 공용).
// DB 함수가 돌려주는 {ok, state} / {ok:false, reason}만 읽는다. 원문 오류·경로·내부 번호는 문구에 넣지 않는다.

export type DecideKind = "reject" | "revert" | "withdraw"; // withdraw = 공급사 본인 철회(같은 0108 함수·같은 응답, 문구만 다름)
export interface DecideResult { ok: boolean; message: string }

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
export const isProposalId = (v: unknown): v is string => typeof v === "string" && UUID.test(v);

const REJECT_TEXT: Record<string, string> = {
  forbidden: "이 제안을 거절할 권한이 없습니다.",
  busy: "다른 사람이 이 제안을 적용하는 중입니다. 5분쯤 뒤에 다시 시도해 주세요.",
  applied: "이미 적용된 제안입니다. 거절 대신 「되돌리기」를 써 주세요.",
  not_proposed: "이미 처리된 제안입니다.",
};
const WITHDRAW_TEXT: Record<string, string> = {
  forbidden: "직접 올린 제안만 철회할 수 있습니다.",
  busy: "운영사가 이 제안을 적용하는 중입니다. 5분쯤 뒤에 다시 확인해 주세요.",
  applied: "이미 상품에 적용된 제안이라 철회할 수 없습니다. 운영사에 문의해 주세요.",
  not_proposed: "이미 처리된 제안입니다.",
};
const REVERT_TEXT: Record<string, string> = {
  forbidden: "이 제안을 되돌릴 권한이 없습니다.",
  not_applied: "적용된 제안이 아니라 되돌릴 수 없습니다.",
  conflict: "그사이 대표사진이 바뀌어 되돌리지 않았습니다. 상품 사진을 확인해 주세요.",
};
export const DECIDE_FAILED = "처리하지 못했습니다. 잠시 뒤 다시 시도해 주세요.";

/** RPC 응답(data·error) → 화면 문구. 오류 응답·모양 이상은 고정 문구(원문 미노출) */
export function decideMessage(kind: DecideKind, res: { data?: unknown; error?: unknown } | null | undefined): DecideResult {
  if (!res || res.error) return { ok: false, message: DECIDE_FAILED };
  const d = res.data && typeof res.data === "object" && !Array.isArray(res.data) ? (res.data as Record<string, unknown>) : null;
  if (!d) return { ok: false, message: DECIDE_FAILED };
  if (kind === "reject") {
    if (d.ok === true && d.state === "rejected") return { ok: true, message: "제안을 거절했습니다." };
    if (d.ok === false && typeof d.reason === "string" && Object.hasOwn(REJECT_TEXT, d.reason)) return { ok: false, message: REJECT_TEXT[d.reason] };
  } else if (kind === "withdraw") {
    if (d.ok === true && d.state === "rejected") return { ok: true, message: "제안을 철회했습니다." };
    if (d.ok === false && typeof d.reason === "string" && Object.hasOwn(WITHDRAW_TEXT, d.reason)) return { ok: false, message: WITHDRAW_TEXT[d.reason] };
  } else if (kind === "revert") {
    if (d.ok === true && d.state === "reverted") return { ok: true, message: "이전 대표사진으로 되돌렸습니다." };
    if (d.ok === false && typeof d.reason === "string" && Object.hasOwn(REVERT_TEXT, d.reason)) return { ok: false, message: REVERT_TEXT[d.reason] };
  }
  return { ok: false, message: DECIDE_FAILED };
}
