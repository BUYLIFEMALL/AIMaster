// 판 고정 분류 이름 규칙: 고정 trim → 고정 NFC(U17) → 고정 소문자(U17, 단어 끝 시그마). 런타임 유니코드 기능을 쓰지 않는다.
import { CASE_TABLE } from "./caseTable.generated";
import { pinnedNFC } from "./pinnedNfc";

const MAP = new Map<number, string>(Object.entries(CASE_TABLE.map).map(([k, v]) => [Number(k), String.fromCodePoint(...v)]));
const inRanges = (rs: number[][], cp: number) => {
  let lo = 0, hi = rs.length - 1;
  while (lo <= hi) {
    const m = (lo + hi) >> 1;
    if (cp < rs[m][0]) hi = m - 1; else if (cp > rs[m][1]) lo = m + 1; else return true;
  }
  return false;
};
// ECMAScript String.prototype.trim 대상(WhiteSpace + LineTerminator)을 고정
const WS = new Set([0x09, 0x0a, 0x0b, 0x0c, 0x0d, 0x20, 0xa0, 0x1680, 0x2000, 0x2001, 0x2002, 0x2003, 0x2004, 0x2005, 0x2006,
  0x2007, 0x2008, 0x2009, 0x200a, 0x2028, 0x2029, 0x202f, 0x205f, 0x3000, 0xfeff]);

export function pinnedTrim(s: string): string {
  const a = [...s];
  let i = 0, j = a.length;
  while (i < j && WS.has(a[i].codePointAt(0)!)) i++;
  while (j > i && WS.has(a[j - 1].codePointAt(0)!)) j--;
  return a.slice(i, j).join("");
}

export function pinnedLower(s: string): string {
  const a = [...s].map((c) => c.codePointAt(0)!);
  let out = "";
  for (let i = 0; i < a.length; i++) {
    if (a[i] !== 0x3a3) { out += MAP.get(a[i]) ?? String.fromCodePoint(a[i]); continue; }
    let j = i - 1;
    while (j >= 0 && inRanges(CASE_TABLE.ignorable, a[j])) j--;
    const before = j >= 0 && inRanges(CASE_TABLE.cased, a[j]);
    j = i + 1;
    while (j < a.length && inRanges(CASE_TABLE.ignorable, a[j])) j++;
    const after = j < a.length && inRanges(CASE_TABLE.cased, a[j]);
    out += before && !after ? "\u03c2" : "\u03c3";
  }
  return out;
}

export const pinnedCategoryName = (value: string) => pinnedNFC(pinnedTrim(value));
export const pinnedNameKey = (name: string) => pinnedLower(name);
