// 2026-11-24 (CC-BLOG-01, IMP-04): 키워드 보관함을 엑셀용 CSV로 바꾼다(순수 함수, 파일 저장은 화면에서).
// 방식은 blog-keyword/src/lib/kw/export.ts의 CSV 규칙을 따른다 — BOM(엑셀 한글), 쉼표·따옴표·줄바꿈 감싸기.
// 더해 글자 칸이 = + - @ 로 시작하면 앞에 '를 붙여 엑셀이 수식으로 실행하지 않게 한다.
import type { KeywordData } from "./types";

const HEADER = ["키워드", "등급", "월간 검색수", "PC", "모바일", "블로그 문서 수", "문서 비율", "광고 경쟁도", "출처", "확인일", "메모"];

function cell(v: string | number | null | undefined): string {
  if (v === null || v === undefined) return "";
  let s = typeof v === "number" ? String(v) : v;
  // 수식 문자로 시작하거나, 공백·탭·줄바꿈 뒤에 수식 문자가 오거나, 탭·줄바꿈으로 시작하는 글자 칸은 '를 붙여 글자로 고정(2026-11-24 CSV-GUARD)
  if (typeof v === "string" && (/^\s*[=+\-@]/.test(s) || /^[\t\r\n]/.test(s))) s = `'${s}`;
  return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

export function keywordCsv(rows: KeywordData[]): string {
  const lines = [HEADER.join(",")];
  for (const r of rows) {
    lines.push([r.keyword, r.grade, r.total, r.pc, r.mobile, r.docs, r.ratio, r.compIdx, r.source, r.checkedAt.slice(0, 10), r.reason].map(cell).join(","));
  }
  return "﻿" + lines.join("\r\n");
}

export function keywordCsvFileName(grade: string, now: Date = new Date()): string {
  const kst = new Date(now.getTime() + 9 * 3600_000).toISOString().slice(0, 10);
  return `골드키워드_${grade.replace(/\s+/g, "-")}_${kst}.csv`;
}
