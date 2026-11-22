// 리믹스 본 연결 진입점(2026-11-22, 리믹스 가사 보존 6단계) — 웹훅 라우트·수동 「상태 확인」이 공통으로 쓰는 판단 부분.
// 실제 DB·Suno·waitUntil은 주입으로 받는다(라우트·액션은 얇은 껍데기). 진입점 시험: tests/remixEntry.test.mjs.
import type { CallbackRemix, CallbackResult } from "./remixCallbackCore";
import type { RemixForExtend } from "./remixExtendRequest";
import { mapCallbackResult, type ManualView } from "./remixCallbackView";

/** 핵심이 쓰는 리믹스 행 칸(조회 select와 같이 유지) */
export const REMIX_CALLBACK_SELECT =
  "id, user_id, task_id, status, mode, lyrics, source_title, style_description, vocal_gender, suno_model, instrumental, target_duration_seconds, extend_hop_count, lang";

export type RemixCallbackRow = CallbackRemix & RemixForExtend;

/** DB 행 → 핵심 입력(빈 값은 핵심이 기대하는 형태로) */
export function toCallbackRemix(row: Record<string, unknown>): RemixCallbackRow {
  return {
    id: String(row.id),
    user_id: String(row.user_id),
    task_id: typeof row.task_id === "string" ? row.task_id : "",
    status: String(row.status ?? ""),
    extend_hop_count: Number(row.extend_hop_count ?? 0),
    mode: String(row.mode ?? ""),
    instrumental: row.instrumental === true,
    lyrics: typeof row.lyrics === "string" ? row.lyrics : null,
    lang: String(row.lang ?? ""),
    vocal_gender: typeof row.vocal_gender === "string" ? row.vocal_gender : null,
    target_duration_seconds: typeof row.target_duration_seconds === "number" ? row.target_duration_seconds : null,
    source_title: typeof row.source_title === "string" ? row.source_title : null,
    style_description: typeof row.style_description === "string" ? row.style_description : null,
    suno_model: String(row.suno_model ?? ""),
  };
}

export interface RemixWebhookDeps {
  findByTask(taskId: string): Promise<Record<string, unknown> | null>;
  getKey(userId: string): Promise<string | null>;
  run(remix: RemixCallbackRow, key: string, callbackTaskId: string): Promise<CallbackResult>;
  /** 응답 뒤에 이어서 돌린다(운영: waitUntil) */
  schedule(work: Promise<unknown>): void;
  log?(level: "warn" | "error", message: string, detail: string): void;
}

export type WebhookReply = { ok: true; ignored?: "unknown task_id" | "already processed" | "no member key" };

/**
 * 웹훅: 행을 찾고 바로 응답한다(저장 완료를 기다리지 않음 — 15초 재전송 방지). 잠금·재조회·저장·연장은 schedule 뒤에서 핵심이 한다.
 * 응답 본문은 백그라운드 결과와 섞지 않는다(항상 { ok: true } 또는 무시 사유).
 */
export async function remixWebhookEntry(deps: RemixWebhookDeps, taskId: string): Promise<WebhookReply> {
  const row = await deps.findByTask(taskId);
  if (!row) return { ok: true, ignored: "unknown task_id" };
  const remix = toCallbackRemix(row);
  if (remix.status !== "generating") return { ok: true, ignored: "already processed" };
  const key = await deps.getKey(remix.user_id);
  if (!key) return { ok: true, ignored: "no member key" };
  deps.schedule(
    (async () => {
      try {
        const r = await deps.run(remix, key, taskId);
        const view = mapCallbackResult(r, remix.status).webhook;
        if (view.result === "uncertain" || view.result === "failed") deps.log?.("warn", "Suno 리믹스 콜백 처리", `${view.result}/${r.stage}`);
      } catch (err) {
        deps.log?.("error", "Suno 리믹스 콜백 처리 예외", err instanceof Error ? err.message : "unknown");
      }
    })(),
  );
  return { ok: true };
}

export interface RemixManualDeps {
  /** 본인 행만(user_id 조건 포함) */
  findOwn(remixId: string): Promise<Record<string, unknown> | null>;
  getKey(): Promise<string | null>;
  run(remix: RemixCallbackRow, key: string): Promise<CallbackResult>;
  revalidate(): void;
}

export type ManualReply = ManualView["state"] | { status: string };

/** 수동 「상태 확인」: 웹훅과 같은 핵심(콜백 작업 번호 없음). 반환은 지금 카드 형식({ status } | { error }) 그대로 */
export async function remixManualEntry(deps: RemixManualDeps, remixId: string): Promise<ManualReply> {
  const row = await deps.findOwn(remixId);
  if (!row) return { error: "리믹스를 찾을 수 없습니다." };
  const remix = toCallbackRemix(row);
  if (remix.status !== "generating") return { status: remix.status };
  if (!remix.task_id) return { error: "이 리믹스는 아직 Suno에 생성 요청이 전달되지 않았습니다." };
  const key = await deps.getKey();
  if (!key) return { error: "Suno API 키가 없습니다. 설정 페이지에서 본인 키를 등록해주세요." };
  try {
    const r = await deps.run(remix, key);
    const view = mapCallbackResult(r, remix.status).manual;
    if (view.kind === "completed" || view.kind === "failed" || r.flow) deps.revalidate();
    return view.state;
  } catch (err) {
    return { error: err instanceof Error ? err.message : "상태 확인 중 오류가 발생했습니다." };
  }
}
