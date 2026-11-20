// 리믹스 콜백 핵심 W5(2026-11-20 Master msg_f156f6c4ecf5) — 웹훅·수동 동기화가 함께 쓸 순서. 미연결 순수 모듈: 제품 코드는 아직 부르지 않는다.
// 순서: ⓪ 스냅샷(행 상태 generating·콜백 작업 번호 = 행 task_id·새 토큰 형식) → ① 잡기(새 토큰) → ② 상태 조회(주입, 형식 모름으로 받아 정규화)
//       → 진행 중: 해제 / 제공자 실패: 승격 전 실패 표시 / 완료: 저장 흐름(runRemixSaveFlow) / 조회 예외·형식 이상: 해제(승격 전이라 안전).
// 잡기가 안 되면(남의 잠금·영속 표시·신규 기존 잠금) 조회·쓰기 0 — 알려진 표시는 그대로 둔다.
import { acquire, release, failFromLock, type CasFn, type LockCtx, type StepResult } from "./remixSaveLock";
import { runRemixSaveFlow, TOKEN_PATTERN, type RemixFlowDeps, type RemixFlowItem, type RemixFlowRemix, type RemixFlowResult } from "./remixSaveFlow";

export const PROVIDER_FAILED_FALLBACK = "Suno 생성에 실패했습니다.";
export const PROVIDER_MESSAGE_MAX = 500;

export type PollNormalized =
  | { state: "processing" }
  | { state: "failed"; error: string }
  | { state: "ready"; tracks: RemixFlowItem[] }
  | { state: "uncertain" };

/** 상태 조회 결과를 형식 모름으로 받아 넷으로만. ready는 객체 배열이 1개 이상일 때만, failed의 문구는 문자열이 아니면 기본 문구 */
export function normalizePoll(raw: unknown): PollNormalized {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return { state: "uncertain" };
  const r = raw as Record<string, unknown>;
  if (r.state === "processing") return { state: "processing" };
  if (r.state === "failed") {
    const e = typeof r.error === "string" && r.error.trim() ? r.error.trim() : PROVIDER_FAILED_FALLBACK;
    return { state: "failed", error: [...e].slice(0, PROVIDER_MESSAGE_MAX).join("") };
  }
  if (r.state === "ready" && Array.isArray(r.tracks) && r.tracks.length > 0 && r.tracks.every((t) => t && typeof t === "object" && !Array.isArray(t))) {
    return { state: "ready", tracks: r.tracks as RemixFlowItem[] };
  }
  return { state: "uncertain" };
}

export interface CallbackRemix extends RemixFlowRemix {
  status: string; // 조회한 행의 status 스냅샷
}

export interface CallbackDeps extends RemixFlowDeps {
  cas: CasFn;
  /** 회원 키로 record-info를 조회한다(호출부가 requestRemixRecordInfo를 감싸 넘김). 예외 = 조회 결과 모름 */
  poll: (taskId: string) => Promise<unknown>;
  newToken: () => string;
  now: () => Date;
  /** 제공자 실패 문구를 화면용으로 바꾼다(호출부가 translateSunoErrorMessage를 넘김). 없으면 그대로 */
  failMessage?: (raw: string) => string;
}

export type CallbackStage =
  | "snapshot_mismatch"
  | "not_generating"
  | "acquire_lost"
  | "acquire_not_applied"
  | "acquire_uncertain"
  | "processing"
  | "provider_failed"
  | "poll_uncertain"
  | "saved_flow";

export interface CallbackStep {
  name: "acquire" | "release" | "fail_from_lock";
  result: StepResult;
}

export interface CallbackResult {
  stage: CallbackStage;
  steps: CallbackStep[];
  pollCalls: number;
  flow?: RemixFlowResult;
}

/**
 * @param callbackTaskId 웹훅이면 콜백 본문의 작업 번호, 수동 동기화면 null — 웹훅인데 행 task_id와 다르면 아무것도 하지 않는다.
 */
export async function handleRemixCallback(deps: CallbackDeps, remix: CallbackRemix, callbackTaskId: string | null): Promise<CallbackResult> {
  const steps: CallbackStep[] = [];
  let pollCalls = 0;
  const out = (stage: CallbackStage, flow?: RemixFlowResult): CallbackResult => ({ stage, steps, pollCalls, ...(flow ? { flow } : {}) });
  const step = async (name: CallbackStep["name"], p: Promise<StepResult>) => {
    const result = await p;
    steps.push({ name, result });
    return result;
  };

  // ⓪ 스냅샷
  if (remix.status !== "generating") return out("not_generating");
  const token = deps.newToken();
  if (!TOKEN_PATTERN.test(token) || !remix.task_id || (callbackTaskId !== null && callbackTaskId !== remix.task_id)) return out("snapshot_mismatch");
  const c: LockCtx = { id: remix.id, taskId: remix.task_id, hop: remix.extend_hop_count, token, now: deps.now };

  // ① 잡기
  const a = await step("acquire", acquire(deps.cas, c));
  if (a === "lost") return out("acquire_lost");
  if (a === "rejected") return out("acquire_not_applied");
  if (a === "uncertain") return out("acquire_uncertain");

  // ② 상태 조회(1회)
  let polled: PollNormalized;
  try {
    pollCalls++;
    polled = normalizePoll(await deps.poll(remix.task_id));
  } catch {
    polled = { state: "uncertain" };
  }

  if (polled.state === "processing") {
    await step("release", release(deps.cas, c));
    return out("processing");
  }
  if (polled.state === "uncertain") {
    await step("release", release(deps.cas, c));
    return out("poll_uncertain");
  }
  if (polled.state === "failed") {
    const msg = deps.failMessage ? deps.failMessage(polled.error) : polled.error;
    await step("fail_from_lock", failFromLock(deps.cas, c, msg));
    return out("provider_failed");
  }
  const flow = await runRemixSaveFlow(deps, remix, c, polled.tracks);
  return out("saved_flow", flow);
}
