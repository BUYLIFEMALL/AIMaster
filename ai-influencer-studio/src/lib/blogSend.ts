// 블로그로 보내기 A안 — 2026-11-24, CC-SNS-01(Master task_21f578f5cace 2단계). 받는 쪽 약속은 공용 사본 ./blog/draftImport(직접 고치지 않음).
// 보내는 순서: 회원이 버튼 → 받는 화면을 새 창으로(noopener 없이) → 그 창이 준비 신호를 보내면 정확한 출처로 글을 1회만 보냄.
// 받는 화면에서 회원이 「원고로 저장」을 눌러야 원고가 생긴다(여기서 저장까지 하지 않는다).
import { DRAFT_IMPORT_SOURCE, draftMessage, readImportDraft } from "./blog/draftImport";

/** 이 프로그램의 이름표(받는 쪽 from 규칙: 영문 소문자·숫자·-) */
export const DRAFT_SENDER_NAME = "ai-influencer-studio";
/** 받는 창이 준비 신호를 보내기까지 기다리는 시간 — 받는 쪽도 30초 안에 못 받으면 직접 붙여넣기로 안내한다 */
export const IMPORT_WAIT_MS = 30_000;

/** 블로그 프로그램 주소 → 받는 화면 주소와 정확한 출처 */
export function importTarget(blogUrl: string): { url: string; origin: string } {
  const origin = new URL(blogUrl).origin;
  return { url: `${origin}/write/import`, origin };
}

/** 보내기 전 검사(받는 쪽과 같은 규칙). 맞으면 보낼 메시지 */
export function blogDraftPayload(title: string, body: string): { ok: true; message: ReturnType<typeof draftMessage> } | { ok: false; error: string } {
  const message = draftMessage(title.trim(), body.trim(), DRAFT_SENDER_NAME);
  const checked = readImportDraft(message);
  if (!checked) return { ok: false, error: "보낼 글을 만들지 못했습니다." };
  if ("error" in checked) return { ok: false, error: checked.error };
  return { ok: true, message };
}

/** 준비 신호인가: 우리가 연 그 창 + 정확한 출처 + 약속한 모양일 때만 */
export function isReadySignal(event: { source: unknown; origin: string; data: unknown }, win: unknown, origin: string): boolean {
  if (!win || event.source !== win || event.origin !== origin) return false;
  const d = event.data as { source?: unknown; type?: unknown } | null;
  return !!d && typeof d === "object" && d.source === DRAFT_IMPORT_SOURCE && d.type === "ready";
}
