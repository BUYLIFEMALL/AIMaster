// 리믹스 카드 표시 판정 W7(2026-11-20 Master msg_a8955574456f) — 미연결 순수 모듈. 실제 카드(components/remix/RemixCard.tsx)는 아직 이 파일을 쓰지 않는다.
// 행(status·error_message·extend_hop_count) → 카드에 보일 것 4종: 생성 중 / 저장 결과 미확정 / 실패 / 완료.
// - 영속 표시 `__rins__:`(insert를 보냈거나 보냈을 수 있음)만 「저장 결과 미확정」 — 새로고침 버튼 대신 U2 문구(곡이 보이면 정상 저장).
// - 잡기 잠금 `__rsync__:`·옛 공용 잠금 `__syncing__`·빈 값·그 밖 문구는 지금 카드와 같은 「생성 중」(새로고침 버튼, 문구 숨김) — 기존 호환.
// - 실패 문구에 내부 표시(`__`로 시작)가 있으면 그 글자를 보이지 않고 일반 실패 문구로 바꾼다. 완료는 error_message를 보지 않는다(지금과 같음).
import { INSERTING_PREFIX } from "./remixSaveLock";
import { UNCERTAIN_SAVE_MESSAGE } from "./remixCallbackView";

export type DisplayKind = "generating" | "save_unknown" | "failed" | "completed";

/** 지금 카드 STATUS_LABEL과 같은 이름표(시험이 카드 원문과 대조) + 미확정 이름표 */
export const DISPLAY_LABEL: Record<DisplayKind, string> = {
  generating: "생성 중...",
  save_unknown: "저장 확인 필요",
  failed: "실패",
  completed: "완료",
};

export const FAILED_FALLBACK_MESSAGE = "곡을 저장하지 못했습니다.";

export interface RemixDisplayInput {
  status: string;
  error_message: string | null;
  extend_hop_count: number;
}

export interface RemixDisplay {
  kind: DisplayKind;
  label: string;
  /** 「지금 상태 새로고침」 버튼(생성 중일 때만, 지금과 같음) */
  showRefresh: boolean;
  /** 카드에 보일 문구 — 실패 사유 또는 미확정 안내. 내부 표시는 절대 담지 않는다 */
  message: string | null;
  /** 보관 기간 배지(생성 중이 아닐 때만, 지금과 같음 — 미확정은 행이 generating이라 표시 안 함) */
  showRetention: boolean;
  /** 자동 연장 중(지금 isExtending과 같은 뜻, 미확정이면 false) */
  isExtending: boolean;
}

const isInternal = (s: string) => s.startsWith("__");

export function remixDisplayState(row: RemixDisplayInput): RemixDisplay {
  const em = typeof row.error_message === "string" ? row.error_message : null;
  if (row.status === "completed") {
    return { kind: "completed", label: DISPLAY_LABEL.completed, showRefresh: false, message: null, showRetention: true, isExtending: false };
  }
  if (row.status === "failed") {
    // 지금 카드: error_message가 있을 때만 문구. 내부 표시가 섞여 있으면 일반 문구로 가림
    const msg = em && em.trim() ? (isInternal(em) ? FAILED_FALLBACK_MESSAGE : em) : null;
    return { kind: "failed", label: DISPLAY_LABEL.failed, showRefresh: false, message: msg, showRetention: true, isExtending: false };
  }
  if (row.status === "generating" && em !== null && em.startsWith(INSERTING_PREFIX)) {
    return { kind: "save_unknown", label: DISPLAY_LABEL.save_unknown, showRefresh: false, message: UNCERTAIN_SAVE_MESSAGE, showRetention: false, isExtending: false };
  }
  // generating(잡기 잠금·옛 잠금·빈 값·그 밖 문구) 또는 모르는 status — 지금 카드의 생성 중과 같게
  return {
    kind: "generating",
    label: DISPLAY_LABEL.generating,
    showRefresh: true,
    message: null,
    showRetention: false,
    isExtending: row.status === "generating" && row.extend_hop_count > 0,
  };
}
