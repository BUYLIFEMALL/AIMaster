// 리믹스 저장 흐름 W3(2026-11-20 Master msg_480afc5f019f) — 미연결 순수 모듈. 제품 코드는 lib/remixCallbackWiring.ts를 거쳐 이 파일을 부른다(v1.61, 옛 remixSync 저장은 2026-11-23 삭제).
// 외부 호출(파일 복사·insert·유료 연장 요청·DB 조건부 갱신)은 모두 넘겨받은 함수로만 한다. 잠금은 호출부(W5/W6)가 이미 잡았다고 본다.
// 순서: ① 파일 복사(승격 전 — 실패하면 내 잡기 잠금 해제) ② 행 만들기 + 곡별 가사(오디오 번호로 짝) ③ 승격(영속 표시) ④ insert(구형 호환)
//       ⑤ 결과 7종별 허용 쓰기: 완료 계열 → 연장 필요 없으면 완료, 필요하면 유료 연장 요청 1회 → 성공 시 연장 넘기기 / 확정 실패 → 실패 덮기 / 불확실 → 아무것도 안 씀.
// 설계: docs/PLAN_20261120_REMIX_LYRICS_PERSISTENCE.md 「호출부 연결 범위」 W3·W4, 결과 7종 기대표 tests/helpers/remixDoubles.mjs CALLER_OUTCOMES.
import { promote, release, finish, failFromLock, extendFromInserting, type CasFn, type LockCtx, type StepResult, type InsertOutcome } from "./remixSaveLock";
import { insertRemixVariantsWithFallback, type InsertFn } from "./remixVariantInsert";
import { matchRemixLyricsByAudioId, type RemixLyricsContext } from "./remixLyrics";

// 자동 연장 판단 — 횟수 3·허용 비율 0.9(옛 remixSync와 같은 값), 이어 붙일 지점은 lib/actions/tracks.ts와 같은 값(시험이 대조한다)
export const MAX_AUTO_EXTEND_HOPS = 3;
export const AUTO_EXTEND_TOLERANCE = 0.9;
// v1.62: 3초 → 30초. 끝 3초 전(페이드아웃)에서 이으면 V6가 실패한다(2026-10-21 실제 호출, lib/actions/tracks.ts와 같은 규칙)
export const EXTEND_TAIL_MARGIN_SECONDS = 30;

export const NO_AUDIO_MESSAGE = "Suno가 오디오 URL을 반환하지 않았습니다.";
export const SAVE_FAILED_MESSAGE = "곡을 저장하지 못했습니다.";

export interface RemixFlowRemix {
  id: string;
  user_id: string;
  task_id: string;
  extend_hop_count: number;
  mode: string;
  instrumental: boolean;
  lyrics: string | null; // 회원이 넣은 가사
  lang: string;
  vocal_gender: string | null;
  target_duration_seconds: number | null;
}

export interface RemixFlowItem {
  id?: string | null;
  audio_url?: string | null;
  stream_audio_url?: string | null;
  image_url?: string | null;
  duration?: number | null;
  prompt?: string;
}

export interface ExtendPlan {
  audioId: string;
  continueAt: number;
}

/**
 * 유료 연장 요청 응답(호출부가 제공자 응답을 이 셋으로 나눠 준다):
 * accepted = 새 작업 번호를 받음 / rejected = 응답을 받았고 제공자가 분명히 거절(받아들이지 않음, 요금 없음) /
 * uncertain = 받아들였는지 모름(시간 초과·연결 끊김·5xx·형식 이상). 함수가 예외를 던져도 uncertain으로 본다.
 */
export type ExtendResponse = { status: "accepted"; taskId: string } | { status: "rejected" } | { status: "uncertain" };

/**
 * 경계 정규화(2026-11-20 Master msg_e73e9693c3fb): 제공자 쪽 응답을 형식 모름(unknown)으로 받아 셋으로만 바꾼다.
 * accepted = 객체 + status가 정확히 "accepted" + taskId가 문자열이고 공백(앞뒤·중간)·제어 문자 없이 1~128자.
 * rejected = 객체 + status가 정확히 "rejected". 그 밖(null·undefined·문자열·배열·status 없음·공백/빈 번호·숫자 번호 등)은 모두 uncertain.
 */
export function normalizeExtendResponse(raw: unknown): ExtendResponse {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return { status: "uncertain" };
  const r = raw as Record<string, unknown>;
  if (r.status === "rejected") return { status: "rejected" };
  if (r.status === "accepted") {
    const id = r.taskId;
    // eslint-disable-next-line no-control-regex
    if (typeof id === "string" && id.length > 0 && id.length <= 128 && !/[\u0000-\u001f\u007f\s]/.test(id)) return { status: "accepted", taskId: id };
  }
  return { status: "uncertain" };
}

export interface RemixFlowDeps {
  cas: CasFn;
  /**
   * Suno 파일을 우리 저장소로 복사해 주소를 돌려준다(실패 시 임시 주소를 돌려주는 기존 동작 포함). 예외면 복사 단계 실패로 본다.
   * 경로는 처리마다 다른 토큰이 들어간 고유 경로라, 덮어쓰기 없이(upsert 끄고) 올리는 것을 계약으로 한다.
   */
  persist(path: string, sourceUrl: string, contentType: string): Promise<string>;
  insert: InsertFn;
  /** 유료 연장 요청. 없으면(회원 Suno 키 없음 등) 연장하지 않는다. 어떤 응답이든 다시 요청하지 않는다. */
  requestExtend?: (plan: ExtendPlan) => Promise<unknown>;
}

/** 저장 경로에 넣는 잠금 토큰 형식 — 경로 조각으로 안전한 글자만(이 밖이면 아무것도 하지 않고 멈춘다) */
export const TOKEN_PATTERN = /^[A-Za-z0-9_-]{8,64}$/;

/** 처리별 격리 경로: 같은 리믹스·같은 hop이라도 토큰이 다르면 다른 파일 — 늦게 도착한 옛 소유자가 다른 처리의 파일을 덮지 못한다 */
export function remixAssetPath(userId: string, remixId: string, hop: number, token: string, index: number, ext: "mp3" | "jpg"): string {
  return `${userId}/remix/${remixId}/h${hop}-${token}-${index}.${ext}`;
}

export type FlowStage = "snapshot_mismatch" | "persist_error" | "no_audio" | "promote_not_applied" | "promote_uncertain" | "inserted";
export type ExtendState = "not_needed" | "handed_off" | "request_rejected" | "request_uncertain" | "handoff_lost" | "handoff_rejected" | "handoff_uncertain";
/** 이 흐름이 끝났을 때 리믹스 행이 있게 되는 상태(DB 응답 기준 기대값 — 응답이 불확실하면 unknown) */
export type RemixEnd = "completed" | "failed" | "extending" | "lock_released" | "marker_kept" | "unknown";

export interface FlowStep {
  name: "release" | "fail_from_lock" | "promote" | "finish_completed" | "finish_failed" | "extend_handoff";
  result: StepResult;
}

export interface RemixFlowResult {
  stage: FlowStage;
  steps: FlowStep[];
  insertCalled: boolean;
  insertOutcome?: InsertOutcome;
  insertCalls: number;
  extend: ExtendState;
  extendRequested: number; // 유료 연장 요청 횟수(0 또는 1)
  end: RemixEnd;
}

/** 행 만들기 전에 쓰는 순수 판단 — 가장 긴 곡이 목표 길이의 90% 미만이고 상한 전이면 그 곡 끝 30초 전(1분 이하면 절반)부터 연장 */
export function autoExtendPlan(remix: Pick<RemixFlowRemix, "target_duration_seconds" | "extend_hop_count">, rows: { suno_audio_id: string | null; duration_seconds: number | null }[]): ExtendPlan | null {
  if (!remix.target_duration_seconds || !rows.length) return null;
  if (remix.extend_hop_count >= MAX_AUTO_EXTEND_HOPS) return null;
  const longest = rows.reduce((best, v) => ((v.duration_seconds ?? 0) > (best.duration_seconds ?? 0) ? v : best));
  if (!longest.suno_audio_id || !longest.duration_seconds) return null;
  if (longest.duration_seconds >= remix.target_duration_seconds * AUTO_EXTEND_TOLERANCE) return null;
  const d = longest.duration_seconds;
  const continueAt = d > EXTEND_TAIL_MARGIN_SECONDS * 2 ? Math.round(d - EXTEND_TAIL_MARGIN_SECONDS) : Math.max(1, Math.round(d / 2));
  return { audioId: longest.suno_audio_id, continueAt };
}

const endOf = (r: StepResult, okEnd: RemixEnd, notAppliedEnd: RemixEnd): RemixEnd => (r === "ok" ? okEnd : r === "uncertain" ? "unknown" : notAppliedEnd);

export async function runRemixSaveFlow(deps: RemixFlowDeps, remix: RemixFlowRemix, c: LockCtx, items: RemixFlowItem[]): Promise<RemixFlowResult> {
  const steps: FlowStep[] = [];
  const out = (o: Omit<RemixFlowResult, "steps">): RemixFlowResult => ({ ...o, steps });
  const step = async (name: FlowStep["name"], p: Promise<StepResult>) => {
    const result = await p;
    steps.push({ name, result });
    return result;
  };

  // ⓪ 스냅샷 일치 — 넘겨받은 리믹스(id·task_id·hop)가 잠금 조건과 다르거나 토큰이 경로에 쓸 수 없으면 파일·DB·유료 호출 0으로 멈춘다
  if (remix.id !== c.id || remix.task_id !== c.taskId || remix.extend_hop_count !== c.hop || !TOKEN_PATTERN.test(c.token)) {
    return out({ stage: "snapshot_mismatch", insertCalled: false, insertCalls: 0, extend: "not_needed", extendRequested: 0, end: "unknown" });
  }

  // ① 파일 복사(승격 전) — 처리별 토큰 경로라 다른 처리의 기존·새 파일을 덮지 않는다
  const rows: Record<string, unknown>[] = [];
  try {
    for (let i = 0; i < items.length; i++) {
      const it = items[i];
      const src = it.audio_url || it.stream_audio_url;
      if (!src) continue;
      const audioUrl = await deps.persist(remixAssetPath(remix.user_id, remix.id, remix.extend_hop_count, c.token, i, "mp3"), src, "audio/mpeg");
      const imageUrl = it.image_url ? await deps.persist(remixAssetPath(remix.user_id, remix.id, remix.extend_hop_count, c.token, i, "jpg"), it.image_url, "image/jpeg") : null;
      rows.push({
        remix_id: remix.id,
        user_id: remix.user_id,
        suno_audio_id: it.id ?? null,
        audio_url: audioUrl,
        image_url: imageUrl,
        duration_seconds: it.duration != null ? Math.round(it.duration) : null,
      });
    }
  } catch {
    const r = await step("release", release(deps.cas, c));
    return out({ stage: "persist_error", insertCalled: false, insertCalls: 0, extend: "not_needed", extendRequested: 0, end: endOf(r, "lock_released", "unknown") });
  }

  // 저장할 곡 0개 — 승격 전 확정 실패
  if (!rows.length) {
    const r = await step("fail_from_lock", failFromLock(deps.cas, c, NO_AUDIO_MESSAGE));
    return out({ stage: "no_audio", insertCalled: false, insertCalls: 0, extend: "not_needed", extendRequested: 0, end: endOf(r, "failed", "unknown") });
  }

  // ② 곡별 가사(오디오 번호로만 짝)
  const ctx: RemixLyricsContext = { mode: remix.mode, instrumental: remix.instrumental, userLyrics: remix.lyrics, lang: remix.lang, vocalGender: remix.vocal_gender };
  const matched = matchRemixLyricsByAudioId(ctx, items, rows.map((r) => (typeof r.suno_audio_id === "string" ? r.suno_audio_id : "")));
  rows.forEach((row, k) => {
    row.suno_task_id = remix.task_id;
    row.lyrics = matched.rows[k].lyrics;
    row.lyrics_status = matched.rows[k].status;
  });

  // ③ 승격 — ok일 때만 insert. 분명히 안 됐으면(0행·확정 거절) 내 잡기 잠금 해제, 불확실이면 아무것도 안 함
  const p = await step("promote", promote(deps.cas, c));
  if (p === "lost" || p === "rejected") {
    const r = await step("release", release(deps.cas, c));
    return out({ stage: "promote_not_applied", insertCalled: false, insertCalls: 0, extend: "not_needed", extendRequested: 0, end: r === "ok" ? "lock_released" : "unknown" });
  }
  if (p === "uncertain") return out({ stage: "promote_uncertain", insertCalled: false, insertCalls: 0, extend: "not_needed", extendRequested: 0, end: "unknown" });

  // ④ insert(구형 호환 재시도 포함, 예외를 밖으로 던지지 않음)
  const ins = await insertRemixVariantsWithFallback(deps.insert, rows);
  const base = { stage: "inserted" as const, insertCalled: true, insertOutcome: ins.outcome, insertCalls: ins.calls };

  // ⑤ 결과별 허용 쓰기
  if (ins.outcome === "uncertain" || ins.outcome === "retry_uncertain") {
    return out({ ...base, extend: "not_needed", extendRequested: 0, end: "marker_kept" });
  }
  if (ins.outcome !== "ok" && ins.outcome !== "ok_without_lyrics_columns") {
    const r = await step("finish_failed", finish(deps.cas, c, "failed", ins.outcome === "skipped" ? NO_AUDIO_MESSAGE : SAVE_FAILED_MESSAGE));
    return out({ ...base, extend: "not_needed", extendRequested: 0, end: endOf(r, "failed", "unknown") });
  }

  const plan = deps.requestExtend ? autoExtendPlan(remix, rows as { suno_audio_id: string | null; duration_seconds: number | null }[]) : null;
  if (!plan || !deps.requestExtend) {
    const r = await step("finish_completed", finish(deps.cas, c, "completed"));
    return out({ ...base, extend: "not_needed", extendRequested: 0, end: endOf(r, "completed", "unknown") });
  }

  let resp: ExtendResponse;
  try {
    resp = normalizeExtendResponse(await deps.requestExtend(plan));
  } catch {
    resp = { status: "uncertain" };
  }
  if (resp.status === "rejected") {
    // 제공자가 분명히 거절(받아들이지 않음) → 이미 저장한 곡으로 완료
    const r = await step("finish_completed", finish(deps.cas, c, "completed"));
    return out({ ...base, extend: "request_rejected", extendRequested: 1, end: endOf(r, "completed", "unknown") });
  }
  if (resp.status !== "accepted") {
    // 받아들였는지 모름(유료일 수 있음) → 완료로 확정하지 않고 영속 표시(증거) 유지, 다시 요청·추가 쓰기 0
    return out({ ...base, extend: "request_uncertain", extendRequested: 1, end: "marker_kept" });
  }

  const h = await step("extend_handoff", extendFromInserting(deps.cas, c, resp.taskId));
  if (h === "ok") return out({ ...base, extend: "handed_off", extendRequested: 1, end: "extending" });
  if (h === "rejected") {
    // DB가 넘기기를 분명히 거절 — 표시는 아직 내 것이므로 저장한 곡으로 완료(새 연장 결과는 이 행에 연결되지 않음)
    const r = await step("finish_completed", finish(deps.cas, c, "completed"));
    return out({ ...base, extend: "handoff_rejected", extendRequested: 1, end: endOf(r, "completed", "unknown") });
  }
  // 0행(표시가 내 것이 아님) 또는 불확실 — 더 쓰지 않는다
  return out({ ...base, extend: h === "lost" ? "handoff_lost" : "handoff_uncertain", extendRequested: 1, end: "unknown" });
}
