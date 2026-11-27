// 생성 화면 「생성 장수」 표시(2026-11-28 주인님 「여기 생성 옵션 표시를 명확하게 해줘」「위에 프롬프트를 다시 표시할 필요는 없을 것 같고」)
// 화면 표시만 정한다. 장수를 읽고 적는 방식(줄 끝 x2 — parseEntries·setLineCopies)은 그대로다.

export type CountRow = { index: number; label: string; copies: number | null; bad: boolean };

/** 줄마다 보여 줄 장수 칸 — 줄이 하나면 「생성 장수」, 여러 줄이면 「그림 N번 줄」. 프롬프트 글은 다시 보여 주지 않는다 */
export function countRows(entries: { copies: number; badCopies?: unknown }[]): CountRow[] {
  const single = entries.length === 1;
  return entries.map((e, i) => ({
    index: i,
    label: single ? "생성 장수" : `그림 ${i + 1}번 줄`,
    copies: e.badCopies === undefined ? e.copies : null,
    bad: e.badCopies !== undefined,
  }));
}

/** 아래 「일괄 시작」 버튼과 같은 숫자로 보여 줄 합계 문구 */
export const countSummary = (total: number, lines: number) => (lines > 1 ? `${lines}줄 · 모두 ${total}장을 그립니다` : `${total}장을 그립니다`);
