// © BUYLIFE (buylife.xyz). AIMaster 바이브코딩 디자인/UI사전 항목 자료의 모양.

/** 160×100 도면 안의 상자. 마지막 값: o 테두리, f 옅은 채움, a 강조색, d 점선, t 글줄 */
export type Rect = [number, number, number, number, ("o" | "f" | "a" | "d" | "t")?];

export interface Demo {
  /** 견본 위에 보이는 한 줄 안내 */
  hint: string;
  /** 견본 HTML. 바깥 상자는 .dm.X 가 된다 */
  html: string;
  /** 견본 CSS. .X 는 이 항목 전용 이름으로 바뀐다. 폭 조건은 @container demo 로 쓴다 */
  css: string;
  /** 견본 아래 "이렇게 되면 맞아요" 문장 */
  result: string;
  /** 넓게·태블릿·휴대폰 폭 바꾸기를 보일지 (기본 true) */
  widths?: boolean;
}

export interface Item {
  id: string;
  slug: string;
  cat: string;
  sub?: string;
  ko: string;
  en: string;
  type: "기본" | "변형" | "패턴";
  tags: string[];
  keys?: string[];
  summary: string;
  problem: string;
  solve: string;
  bad: string;
  good: string;
  tip: string;
  when: string[];
  avoid: string[];
  how: string[];
  req: string[];
  compare: { slug: string; diff: string }[];
  similar: string[];
  wire: Rect[];
  demo: Demo;
}

export interface Category {
  id: string;
  name: string;
  subs?: { id: string; name: string }[];
}
