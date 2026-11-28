// 리믹스 카드 표시 판정 W7(2026-11-20 Master msg_a8955574456f) — 미연결 순수 모듈. 실제 카드(components/remix/RemixCard.tsx)는 아직 이 파일을 쓰지 않는다.
// 행(status·error_message·extend_hop_count) → 카드에 보일 것 4종: 생성 중 / 저장 결과 미확정 / 실패 / 완료.
// - 영속 표시 `__rins__:`(insert를 보냈거나 보냈을 수 있음)만 「저장 결과 미확정」 — 새로고침 버튼 대신 U2 문구(곡이 보이면 정상 저장).
// - 잡기 잠금 `__rsync__:`·옛 공용 잠금 `__syncing__`·빈 값·그 밖 문구는 지금 카드와 같은 「생성 중」(새로고침 버튼, 문구 숨김) — 기존 호환.
// - 실패 문구에 내부 표시(`__`로 시작)가 있으면 그 글자를 보이지 않고 일반 실패 문구로 바꾼다. 완료는 error_message를 보지 않는다(지금과 같음).
import { INSERTING_PREFIX, EXTEND_FAILED_KEPT_MESSAGE } from "./remixSaveLock";
import { UNCERTAIN_SAVE_MESSAGE } from "./remixCallbackView";
import { CHECK_NEEDED_MESSAGE, isCheckNeeded, isRequestingMarker } from "./remixUpload";

// 2026-11-28 업로드 리믹스(MUSIC-REMIX-UPLOAD-413): Suno 요청 결과를 모르는 행(`__runknown__:`, 또는 오래된 `__rreq__:`)은
// 「결과 확인 필요」 — 자동 재호출 없이 회원이 Suno 크레딧 내역을 먼저 확인하게 한다(주인님 결정 3). 작업 번호가 없어 새로고침 버튼은 숨김.
export type DisplayKind = "generating" | "save_unknown" | "check_needed" | "failed" | "completed";

/** 지금 카드 STATUS_LABEL과 같은 이름표(시험이 카드 원문과 대조) + 미확정 이름표 */
export const DISPLAY_LABEL: Record<DisplayKind, string> = {
  generating: "생성 중...",
  save_unknown: "저장 확인 필요",
  check_needed: "결과 확인 필요",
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

/**
 * 실패 문구에 알려진 내부 표시가 섞였는지(2026-11-20 Master msg_b41bd236667e → msg_cf0cdb769230 경계 좁힘). 어디에 있어도 — 선행 공백·접두 문장 뒤 포함.
 * 비교용으로만 정규화: NFKC(전각 밑줄 등) + 유니코드 기본 무시 문자(Default_Ignorable_Code_Point — 폭 없는 문자·U+034F·U+200E 등) 제거. 화면에는 원문을 그대로 쓴다.
 * 알려진 표시의 구분자 모양일 때만(이름 부분 일치는 가리지 않음 — resyncing_status 같은 정상 문구는 그대로):
 *  1) 밑줄 두 개로 둘러싸인 이름: __rins__ · __rsync__ · __syncing__ (밑줄 사이 공백·대소문자 허용)
 *  2) 이름 바로 뒤 __: (rins__: · rsync__:) — 이름 앞은 영숫자가 아님(문장 시작·공백·기호)
 * 걸리면 문구 전체를 고정 문구로 바꾼다(토큰도 함께 사라짐).
 */
export function containsInternalMarker(s: string): boolean {
  const n = s.normalize("NFKC").replace(/\p{Default_Ignorable_Code_Point}/gu, "");
  return /_\s*_\s*(?:rins|rsync|syncing)\s*_\s*_/i.test(n) || /(?:^|[^a-z0-9])(?:rins|rsync)\s*_\s*_\s*:/i.test(n);
}
const isInternal = containsInternalMarker;

export function remixDisplayState(row: RemixDisplayInput, nowMs: number = Date.now()): RemixDisplay {
  const em = typeof row.error_message === "string" ? row.error_message : null;
  if (row.status === "generating" && isCheckNeeded(em, nowMs)) {
    return { kind: "check_needed", label: DISPLAY_LABEL.check_needed, showRefresh: false, message: CHECK_NEEDED_MESSAGE, showRetention: false, isExtending: false };
  }
  if (row.status === "generating" && isRequestingMarker(em)) {
    // 요청 중(10분 안) — 작업 번호가 아직 없어 새로고침해도 알 수 없으니 버튼만 숨긴다
    return { kind: "generating", label: DISPLAY_LABEL.generating, showRefresh: false, message: null, showRetention: false, isExtending: false };
  }
  if (row.status === "completed") {
    // 완료에서는 정해진 안내 하나만 보인다(그 밖 error_message는 숨김)
    const note = em === EXTEND_FAILED_KEPT_MESSAGE ? em : null;
    return { kind: "completed", label: DISPLAY_LABEL.completed, showRefresh: false, message: note, showRetention: true, isExtending: false };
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
