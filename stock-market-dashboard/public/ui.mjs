// 세 미리보기 화면(S3·S1·S4)이 함께 쓰는 DOM 도우미. 화면 그리기만 하고 계산·자료·외부 요청은 없다.
const SVG_NS = "http://www.w3.org/2000/svg";
const SVG_TAGS = new Set(["svg", "g", "rect", "text", "title"]);

export const $ = (id) => document.getElementById(id);

// 일반 요소: 자식(글자·요소)을 차례로 붙인다. null·undefined는 건너뛴다.
export function h(tag, attrs = {}, ...children) {
  const n = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, v);
  for (const c of children) if (c != null) n.append(c);
  return n;
}

// 트리맵용: svg·g·rect·text·title은 SVG 이름공간으로 만들고, 글자 하나만 넣는다.
export function el(tag, attrs = {}, text) {
  const n = SVG_TAGS.has(tag) ? document.createElementNS(SVG_NS, tag) : document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, v);
  if (text != null) n.textContent = text;
  return n;
}
