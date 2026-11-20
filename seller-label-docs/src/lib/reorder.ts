// 끌어서 순서 바꾸기(2026-11-20, ECOM-LABEL-FILE-REORDER). 화면 순서 = 출력 순서(ZIP 번호·PDF 페이지)인 배열을
// 고유 id 기준으로만 옮긴다 — 끄는 도중 배열이 바뀌어도(빼기 등) 엉뚱한 칸이 옮겨지지 않게 위치 번호를 쓰지 않는다.
// 바뀔 것이 없으면(같은 칸에 놓기·없는 id·취소) 같은 배열을 그대로 돌려준다(React 가 다시 그리지 않음).
export function moveById<T extends { id: string }>(list: T[], fromId: string | null | undefined, toId: string | null | undefined): T[] {
  if (!fromId || !toId || fromId === toId) return list;
  const from = list.findIndex((x) => x.id === fromId);
  const to = list.findIndex((x) => x.id === toId);
  if (from < 0 || to < 0) return list;
  const next = list.slice();
  const [item] = next.splice(from, 1);
  next.splice(to, 0, item);
  return next;
}

// 화면 목록용 유일 id(2026-11-20 A2, 맥미니 msg_c64acd9686d4). 예전 `${Date.now()}-${i}` 는 같은 밀리초에 연속으로 넣거나
// 같은 이름을 다시 넣으면 겹쳐, 끌어 놓을 때 엉뚱한(앞쪽) 칸이 옮겨질 수 있었다. 이 페이지 안에서 하나씩 늘어나는 순번이라
// 시각·이름과 무관하게 겹치지 않는다. 상태 갱신 함수(setX(prev => …)) **밖에서** 미리 만들어 넣어야 갱신이 두 번 돌아도 같은 id 다.
let idSeq = 0;
export function newIds(count: number, prefix = "r"): string[] {
  const n = Number.isFinite(count) && count > 0 ? Math.floor(count) : 0;
  return Array.from({ length: n }, () => `${prefix}${(++idSeq).toString(36)}`);
}
