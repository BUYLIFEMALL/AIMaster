// © BUYLIFE (buylife.xyz). R5(2026-12-17 주인님 지시): 프로그램 이름 「영상 편집 주문서」 → 「영상 편집 사전」, 화면의 「주문서」 단어도 모두 「사전」으로.
// 받침이 달라 조사도 함께 바꾼다(주문서를 → 사전을 등). 저장 파일 형식 이름 'insert-order/1'은 예전 파일 호환을 위해 그대로 둔다.
// port-original.mjs 가 마지막에 이 함수를 불러 같은 결과를 다시 만든다.
const PAIRS = [
  ["주문서를", "사전을"],
  ["주문서가", "사전이"],
  ["주문서는", "사전은"],
  ["주문서로", "사전으로"],
  ["주문서와", "사전과"],
  ["인서트주문서_", "영상편집사전_"],
  ["주문서", "사전"],
];
export function renameToDict(text) {
  let out = text;
  for (const [a, b] of PAIRS) out = out.split(a).join(b);
  if (out.includes("주문서")) throw new Error("「주문서」가 남았습니다");
  if (text.includes("insert-order/1") && !out.includes("insert-order/1")) throw new Error("저장 파일 형식 이름이 바뀌었습니다");
  return out;
}
