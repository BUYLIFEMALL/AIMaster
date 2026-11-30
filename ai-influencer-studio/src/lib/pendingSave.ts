// 게시 전 「진행 중 저장 기다리기」(2026-11-29, CC-SNS-01, Master 배정 SNS-AIF-PREPOST-RESAVE-MINIMUM, 설계 .ai/results/SNS-AIF-PREPOST-RESAVE-DESIGN-CC-SNS-01/DESIGN.md 6-1절 최소 범위).
// 지금 사진의 갤러리 저장이 이미 진행 중이면, 게시 직전에 그 Promise만 최대 20초 함께 기다린다.
// 새 저장 요청·재시도는 하지 않는다(이 파일은 저장 함수를 받지 않는다). 결과와 상관없이 게시는 그대로 이어 간다.
// 화면에 번호를 채우는 일은 기존 저장 함수가 같은 사진일 때만 한다 — 여기서는 기다린 결과를 알려 주기만 한다.

export const SAVE_WAIT_MS = 20_000;

/** 진행 중인 저장 하나: 그 사진의 주소들(화면 주소·축소본 주소), 시작한 세션, 서버 번호(없으면 null)로 끝나는 Promise */
export type PendingSave = { keys: string[]; owner: unknown; promise: Promise<string | null> };
export type SaveWait = { state: "saved"; id: string } | { state: "failed" } | { state: "timeout" } | { state: "none" };
type Timer = { set: (fn: () => void, ms: number) => unknown; clear: (handle: unknown) => void };
const DEFAULT_TIMER: Timer = { set: (fn, ms) => setTimeout(fn, ms), clear: (h) => clearTimeout(h as ReturnType<typeof setTimeout>) };

/** 서버가 준 갤러리 번호인가(화면 임시 번호 hist_·빈 값은 아님) — InstagramPublishPanel isConfirmedSavedId와 같은 규칙 */
export function confirmedId(v: unknown): v is string {
  return typeof v === "string" && v.trim() !== "" && !v.startsWith("hist_");
}

/** 이미 시작한 저장을 기록한다. 결과는 서버 번호 또는 null로 한 번만 바꿔 두어 여러 칸이 같은 Promise를 함께 기다린다(실패해도 던지지 않음) */
export function makePendingSave(keys: readonly (string | null | undefined)[], owner: unknown, saving: Promise<unknown>): PendingSave {
  return {
    keys: keys.filter((k): k is string => typeof k === "string" && k !== ""),
    owner,
    promise: saving.then((v) => (confirmedId(v) ? v : null), () => null),
  };
}

/** 지금 사진(image)·지금 세션(owner)의 진행 중 저장만 최대 ms 기다린다. 해당 저장이 없으면 바로 none(기다리지 않음) */
export function waitPendingSave(p: PendingSave | null, image: string, owner: unknown, ms: number = SAVE_WAIT_MS, timer: Timer = DEFAULT_TIMER): Promise<SaveWait> {
  if (!p || !image || p.owner !== owner || !p.keys.includes(image)) return Promise.resolve({ state: "none" });
  return new Promise<SaveWait>((resolve) => {
    let settled = false;
    const handle = timer.set(() => { if (!settled) { settled = true; resolve({ state: "timeout" }); } }, ms);
    void p.promise.then((id) => {
      if (settled) return;
      settled = true;
      timer.clear(handle);
      resolve(id ? { state: "saved", id } : { state: "failed" });
    });
  });
}

/** 게시 칸에 보일 한 줄. 기다리지 않았으면 빈 글 */
export function saveWaitNotice(w: SaveWait): string {
  switch (w.state) {
    case "saved": return "갤러리 저장이 끝나 이어서 게시합니다.";
    case "failed": return "갤러리 저장을 확인하지 못한 채 게시를 이어 갑니다. 원본이 필요하면 먼저 내려받아 두세요.";
    case "timeout": return "갤러리 저장이 20초 안에 끝나지 않아 기다리지 않고 게시를 이어 갑니다. 저장 결과는 작업 갤러리에서 확인해 주세요.";
    default: return "";
  }
}
