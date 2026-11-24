// 좌측 메뉴 「스튜디오 작업 흐름」 3단계 진행 표시(✓)
// 작업 화면(Studio)이 지금 상태를 알리고, 좌측 메뉴(Sidebar)가 받아 표시한다.
// 둘은 서로 다른 컴포넌트라 같은 창 안의 작은 저장소로 잇는다(서버·브라우저 저장소에 남기지 않음 — 새로고침하면 처음부터).

export type StepState = "todo" | "running" | "done";
export interface FlowInput { hasSource: boolean; running: boolean; hasResult: boolean }
export interface FlowProgress { source: StepState; run: StepState; result: StepState }

export const EMPTY_FLOW: FlowProgress = { source: "todo", run: "todo", result: "todo" };

/** 원본 있음 → 1단계 ✓, AI 실행 중 → 2단계 진행, 결과 있음 → 2·3단계 ✓ (글로만 만드는 생성은 원본 없이도 결과가 생길 수 있음) */
export function computeFlow(i: FlowInput): FlowProgress {
  return {
    source: i.hasSource ? "done" : "todo",
    run: i.running ? "running" : i.hasResult ? "done" : "todo",
    result: i.hasResult && !i.running ? "done" : "todo",
  };
}

export function sameFlow(a: FlowProgress, b: FlowProgress): boolean {
  return a.source === b.source && a.run === b.run && a.result === b.result;
}

let current: FlowProgress = EMPTY_FLOW;
const listeners = new Set<() => void>();

export function publishFlow(next: FlowProgress): void {
  if (sameFlow(current, next)) return;
  current = next;
  listeners.forEach((l) => l());
}
export function getFlow(): FlowProgress { return current; }
export function getServerFlow(): FlowProgress { return EMPTY_FLOW; }
export function subscribeFlow(l: () => void): () => void {
  listeners.add(l);
  return () => { listeners.delete(l); };
}
