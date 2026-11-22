// 리믹스 콜백 핵심 W5(2026-11-20 Master msg_f156f6c4ecf5) — 웹훅·수동 동기화가 함께 쓸 순서. 미연결 순수 모듈: 제품 코드는 아직 부르지 않는다.
// 순서: ⓪ 스냅샷(행 상태 generating·콜백 작업 번호 = 행 task_id·새 토큰 형식) → ① 잡기(새 토큰) → ② 상태 조회(주입, 형식 모름으로 받아 정규화)
//       → 진행 중: 해제 / 제공자 실패: 승격 전 실패 표시 / 완료: 저장 흐름(runRemixSaveFlow) / 조회 예외·형식 이상: 해제(승격 전이라 안전).
// 잡기가 안 되면(남의 잠금·영속 표시·신규 기존 잠금) 조회·쓰기 0 — 알려진 표시는 그대로 둔다.
import { acquire, release, failFromLock, completeFromLock, EXTEND_FAILED_KEPT_MESSAGE, type CasFn, type LockCtx, type StepResult } from "./remixSaveLock";
import { runRemixSaveFlow, TOKEN_PATTERN, type RemixFlowDeps, type RemixFlowItem, type RemixFlowRemix, type RemixFlowResult } from "./remixSaveFlow";

export const PROVIDER_FAILED_FALLBACK = "Suno 생성에 실패했습니다.";
export const PROVIDER_MESSAGE_MAX = 500;

export type PollNormalized =
  | { state: "processing" }
  | { state: "failed"; error: string }
  | { state: "ready"; tracks: RemixFlowItem[] }
  | { state: "uncertain" };

const DOMAIN_LABEL = /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/;

/**
 * 실제로 해석되는 https 주소만(2026-11-20 Master msg_07f2e054ed98). 형식 판정일 뿐 — 실제 Suno가 쓰는 호스트 목록은 미검증이라 특정 도메인으로 제한하지 않는다.
 * 원문이 소문자 "https://"로 시작(해석기가 고쳐 주는 https:/x·https:x·HTTPS:// 거절) + 공백·제어 문자 없음 + 2048자 이하 + URL 해석 성공 +
 * 프로토콜 https + 계정 정보 없음 + 포트 지정 없음(기본 443) + 호스트가 점으로 나뉜 도메인 이름(조각 1~63자 영숫자·하이픈, 2조각 이상, 끝 조각은 영문 2자 이상 — 숫자 IP·IPv6·끝 점·빈 조각 거절).
 */
export function isHttpsUrl(v: unknown): boolean {
  if (typeof v !== "string" || v.length > 2048 || !v.startsWith("https://") || /[\s\u0000-\u001f\u007f]/.test(v)) return false;
  let u: URL;
  try {
    u = new URL(v);
  } catch {
    return false;
  }
  if (u.protocol !== "https:" || u.username !== "" || u.password !== "" || u.port !== "") return false;
  const labels = u.hostname.split(".");
  if (labels.length < 2 || !labels.every((l) => DOMAIN_LABEL.test(l))) return false;
  return /^[a-z]{2,63}$/.test(labels[labels.length - 1]);
}
const absent = (v: unknown) => v === undefined || v === null;

/**
 * 완료 응답의 곡 하나 계약(2026-11-20 Master msg_7e6fba899bc3). 맞으면 아는 칸만 골라 돌려주고, 하나라도 어긋나면 null.
 * 필수: audio_url 또는 stream_audio_url 중 하나 이상이 https 주소(isHttpsUrl). 선택(없음·null 허용, 있으면 형식): audio_url·stream_audio_url·image_url = https 주소,
 * id = 공백 없는 1~128자, duration = 0 이상 유한 수, title·prompt = 문자열. 그 밖 칸은 무시(넘기지 않음).
 */
export function validateTrack(raw: unknown): RemixFlowItem | null {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const r = raw as Record<string, unknown>;
  for (const k of ["audio_url", "stream_audio_url", "image_url"]) {
    if (!absent(r[k]) && !isHttpsUrl(r[k])) return null;
  }
  if (absent(r.audio_url) && absent(r.stream_audio_url)) return null;
  if (!absent(r.id) && !(typeof r.id === "string" && /^\S{1,128}$/.test(r.id))) return null;
  if (!absent(r.duration) && !(typeof r.duration === "number" && Number.isFinite(r.duration) && r.duration >= 0)) return null;
  if (!absent(r.title) && typeof r.title !== "string") return null;
  if (!absent(r.prompt) && typeof r.prompt !== "string") return null;
  const item: RemixFlowItem = {};
  if (!absent(r.id)) item.id = r.id as string;
  if (!absent(r.audio_url)) item.audio_url = r.audio_url as string;
  if (!absent(r.stream_audio_url)) item.stream_audio_url = r.stream_audio_url as string;
  if (!absent(r.image_url)) item.image_url = r.image_url as string;
  if (!absent(r.duration)) item.duration = r.duration as number;
  if (typeof r.prompt === "string") item.prompt = r.prompt;
  return item;
}

/** 상태 조회 결과를 형식 모름으로 받아 넷으로만. ready는 곡이 1개 이상이고 모든 곡이 계약(validateTrack)에 맞을 때만, failed의 문구는 문자열이 아니면 기본 문구 */
export function normalizePoll(raw: unknown): PollNormalized {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return { state: "uncertain" };
  const r = raw as Record<string, unknown>;
  if (r.state === "processing") return { state: "processing" };
  if (r.state === "failed") {
    const e = typeof r.error === "string" && r.error.trim() ? r.error.trim() : PROVIDER_FAILED_FALLBACK;
    return { state: "failed", error: [...e].slice(0, PROVIDER_MESSAGE_MAX).join("") };
  }
  if (r.state === "ready" && Array.isArray(r.tracks) && r.tracks.length > 0) {
    // 희소 배열(빈칸)은 map·every가 건너뛰므로 직접 확인
    for (let i = 0; i < r.tracks.length; i++) if (!(i in r.tracks)) return { state: "uncertain" };
    const tracks = r.tracks.map(validateTrack);
    if (tracks.every((x): x is RemixFlowItem => x !== null)) return { state: "ready", tracks };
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
  | "extend_failed_kept"
  | "poll_uncertain"
  | "saved_flow";

export interface CallbackStep {
  name: "acquire" | "release" | "fail_from_lock" | "complete_from_lock";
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
    // 연장 단계(hop 1 이상)만 실패 — 앞 단계 곡은 저장돼 있으므로 실패로 덮지 않고 그 곡으로 완료
    if (remix.extend_hop_count > 0) {
      await step("complete_from_lock", completeFromLock(deps.cas, c, EXTEND_FAILED_KEPT_MESSAGE));
      return out("extend_failed_kept");
    }
    const msg = deps.failMessage ? deps.failMessage(polled.error) : polled.error;
    await step("fail_from_lock", failFromLock(deps.cas, c, msg));
    return out("provider_failed");
  }
  const flow = await runRemixSaveFlow(deps, remix, c, polled.tracks);
  return out("saved_flow", flow);
}
