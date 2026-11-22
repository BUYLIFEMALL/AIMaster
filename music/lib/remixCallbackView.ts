// 리믹스 콜백 결과 → 수동 화면 4종·웹훅 응답 매핑 W6(2026-11-20 Master msg_7f3c20bb9a66). 미연결 순수 모듈 — 제품 코드는 아직 부르지 않는다.
// saving(=generating)은 실제 진행 입력에만: 제공자 조회가 processing이거나 연장을 새 작업으로 넘긴 경우. 잡기·승격 0행/거절은 원인 미확정이라 중립 재확인.
// 수동 화면은 지금 카드(components/remix/RemixCard.tsx handleSyncStatus)가 그대로 쓸 수 있게 기존 형식 { status } | { error }를 함께 돌려준다:
//   completed → {status:"completed"}(새로고침) / failed → {status:"failed"}(새로고침, 행의 error_message가 보임) / saving → {status:"generating"}(「아직 끝나지 않음」) / uncertain → {error: 안내 문구}.
// 웹훅은 지금처럼 항상 200 {ok:true}(Suno 15초 응답·재전송 방지) + 결과 표시 result. 저장까지 간 경우 result는 결과 7종 공용 계약(CALLER_OUTCOMES)의 webhook 값과 같다.
import type { CallbackResult } from "./remixCallbackCore";
import type { InsertOutcome } from "./remixSaveLock";

export type ManualKind = "saving" | "uncertain" | "failed" | "completed";
export type WebhookResult = "saved" | "failed" | "uncertain" | "pending" | "ignored";

/** 잠금·조회 단계에서 멈춰 아무것도 저장하지 않았을 때 */
export const UNCERTAIN_RETRY_MESSAGE = "지금은 상태를 확인하지 못했습니다. 잠시 후 다시 확인해 주세요.";
/**
 * 잡기·승격이 0행·거절이라 원인을 모를 때(남의 처리·작업 번호 변경·상태 변경 중 무엇인지 확정 못 함, 2026-11-20 Master msg_35e87790663c) —
 * 「처리 중」이라고 단정하지 않는 중립 재확인 문구. 추가 조회 없이 회원이 다시 확인하게 한다.
 */
export const NEUTRAL_RECHECK_MESSAGE = "다른 확인과 겹쳤거나 상태가 바뀌었을 수 있습니다. 잠시 후 다시 확인해 주세요.";
/** insert를 보냈거나 보냈을 수 있어 결과를 모를 때(U2) — 확정 실패 문구와 다르다 */
export const UNCERTAIN_SAVE_MESSAGE = "곡 저장 결과를 확인하지 못했습니다. 아래에 곡이 보이면 정상 저장된 것입니다.";

/** 결과 7종 → 웹훅 결과 표시(공용 계약 CALLER_OUTCOMES.webhook과 같은 값) */
export const WEBHOOK_BY_INSERT: Record<InsertOutcome, "saved" | "failed" | "uncertain"> = {
  ok: "saved",
  ok_without_lyrics_columns: "saved",
  skipped: "failed",
  error: "failed",
  retry_failed: "failed",
  uncertain: "uncertain",
  retry_uncertain: "uncertain",
};

export interface ManualView {
  kind: ManualKind;
  /** 지금 카드가 쓰는 형식(SyncRemixStatusState) 그대로 */
  state: { status: "generating" | "failed" | "completed" } | { error: string };
}

export interface WebhookView {
  ok: true;
  result: WebhookResult;
  /** ignored일 때만 — 내부 사유(원문·식별자 없음) */
  reason?: "already processed" | "snapshot mismatch" | "lock not acquired" | "lock not applied" | "lock uncertain";
}

const manual = (kind: ManualKind, message?: string): ManualView => ({
  kind,
  state:
    kind === "completed" ? { status: "completed" } : kind === "failed" ? { status: "failed" } : kind === "saving" ? { status: "generating" } : { error: message ?? UNCERTAIN_RETRY_MESSAGE },
});

/**
 * @param snapshotStatus 핵심이 받은 행 상태(not_generating일 때 화면에 그대로 알려 주기 위함)
 */
export function mapCallbackResult(r: CallbackResult, snapshotStatus: string): { manual: ManualView; webhook: WebhookView } {
  const ignored = (reason: WebhookView["reason"]): WebhookView => ({ ok: true, result: "ignored", reason });
  switch (r.stage) {
    case "not_generating": {
      const kind: ManualKind = snapshotStatus === "completed" ? "completed" : snapshotStatus === "failed" ? "failed" : "uncertain";
      return { manual: manual(kind), webhook: ignored("already processed") };
    }
    case "snapshot_mismatch":
      return { manual: manual("uncertain"), webhook: ignored("snapshot mismatch") };
    case "acquire_lost":
      // 0행 — 원인 미확정(남의 잠금·작업 번호/상태 변경). 「처리 중」으로 단정하지 않는다
      return { manual: manual("uncertain", NEUTRAL_RECHECK_MESSAGE), webhook: ignored("lock not acquired") };
    case "acquire_not_applied":
      return { manual: manual("uncertain"), webhook: ignored("lock not applied") };
    case "acquire_uncertain":
      return { manual: manual("uncertain"), webhook: ignored("lock uncertain") };
    case "processing":
      return { manual: manual("saving"), webhook: { ok: true, result: "pending" } };
    case "poll_uncertain":
      return { manual: manual("uncertain"), webhook: { ok: true, result: "uncertain" } };
    case "provider_failed": {
      const fail = r.steps.find((s) => s.name === "fail_from_lock");
      // 실패 표시가 실제로 적용됐을 때만 failed — 안 됐거나 모르면 화면은 불확실(재확인 유도)
      return fail?.result === "ok" ? { manual: manual("failed"), webhook: { ok: true, result: "failed" } } : { manual: manual("uncertain"), webhook: { ok: true, result: "uncertain" } };
    }
    case "extend_failed_kept": {
      const done = r.steps.find((s) => s.name === "complete_from_lock");
      return done?.result === "ok" ? { manual: manual("completed"), webhook: { ok: true, result: "saved" } } : { manual: manual("uncertain"), webhook: { ok: true, result: "uncertain" } };
    }
    case "saved_flow": {
      const f = r.flow;
      if (!f) return { manual: manual("uncertain"), webhook: { ok: true, result: "uncertain" } };
      switch (f.stage) {
        case "persist_error":
        case "snapshot_mismatch":
          return { manual: manual("uncertain"), webhook: { ok: true, result: "uncertain" } };
        case "no_audio":
          return f.end === "failed" ? { manual: manual("failed"), webhook: { ok: true, result: "failed" } } : { manual: manual("uncertain"), webhook: { ok: true, result: "uncertain" } };
        case "promote_not_applied":
          // 승격 0행·거절 뒤 내 잡기 잠금 해제(또는 해제 시도) — 아무것도 저장하지 않았고 원인 미확정, 「저장 중」 표기 금지
          return { manual: manual("uncertain", NEUTRAL_RECHECK_MESSAGE), webhook: { ok: true, result: "uncertain" } };
        case "promote_uncertain":
          // 영속 표시가 적용됐을 수 있음(insert는 안 보냄) — 저장 결과 불명 문구
          return { manual: manual("uncertain", UNCERTAIN_SAVE_MESSAGE), webhook: { ok: true, result: "uncertain" } };
        case "inserted": {
          const webhook: WebhookView = { ok: true, result: WEBHOOK_BY_INSERT[f.insertOutcome ?? "uncertain"] };
          if (f.end === "completed") return { manual: manual("completed"), webhook };
          if (f.end === "extending") return { manual: manual("saving"), webhook };
          if (f.end === "failed") return { manual: manual("failed"), webhook };
          // marker_kept(insert·연장 응답 불확실) 또는 unknown(완료·실패 갱신 응답 불확실) — 확정하지 않음
          return { manual: manual("uncertain", UNCERTAIN_SAVE_MESSAGE), webhook };
        }
      }
    }
  }
  return { manual: manual("uncertain"), webhook: { ok: true, result: "uncertain" } };
}
