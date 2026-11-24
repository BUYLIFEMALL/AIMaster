// 휴대폰에서 결과 카드로 바로 가는 떠 있는 버튼 — 보일지와 문구(순수 함수)
// 결과 카드가 화면에 보이거나, 확대 창이 열렸거나, 보여 줄 것이 없으면 숨긴다.

export interface ResultJumpInput { running: boolean; count: number; resultInView: boolean; zoomOpen: boolean }

export function resultJumpLabel(i: ResultJumpInput): string | null {
  if (i.resultInView || i.zoomOpen) return null;
  if (i.running) return "⏳ 만드는 중 · 결과 칸으로";
  if (i.count > 0) return `✨ 결과 보기 ${i.count}장`;
  return null;
}
