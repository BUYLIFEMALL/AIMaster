// 2026-11-21: 새 거래 발견 알림 묶음(회차·지역당 한 메시지) — src/lib/realestate/tradeDigest.ts
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { buildTradeDigest, clipText, DIGEST_GUIDE, DIGEST_MAX_CHARS, DIGEST_MAX_LINES } from "../src/lib/realestate/tradeDigest.ts";

const item = (i, extra = "") => ({ full: `🏠 새 월세 거래 발견\n\n종로구 숭인동 단지${i}`, summary: `숭인동 단지${i} · 59m² 3층 · 월세 1,000만/80만${extra}` });

test("1건이면 예전 한 건 문구 그대로, 0건이면 빈 문자열", () => {
  assert.equal(buildTradeDigest("종로구", [item(1)]), item(1).full);
  assert.equal(buildTradeDigest("종로구", []), "");
});

test("2건 이상이면 머리 줄 + 목록 + 지역 거래량 줄 + 화면 안내", () => {
  const vol = "\n🔥 이 지역 10월 매매 12건(그 전 3개월 평균 8건)";
  const out = buildTradeDigest("종로구", [item(1), item(2)], vol);
  assert.ok(out.startsWith("🏠 새 거래 2건 · 종로구\n"));
  assert.ok(out.includes("\n• 숭인동 단지1 ·") && out.includes("\n• 숭인동 단지2 ·"));
  assert.ok(out.endsWith(DIGEST_GUIDE));
  assert.ok(!out.includes("외 "), "다 들어가면 「외」 없음");
  assert.equal(out.split(vol).length, 2, "거래량 줄은 한 번만");
});

test("11건 넘으면 10줄 + 「…외 N건」(11-10 종로 9건+ 사례)", () => {
  const items = Array.from({ length: 13 }, (_, i) => item(i + 1));
  const out = buildTradeDigest("종로구", items);
  assert.equal((out.match(/\n• /g) ?? []).length, DIGEST_MAX_LINES);
  assert.ok(out.includes(`\n…외 ${13 - DIGEST_MAX_LINES}건`));
  assert.ok(out.startsWith("🏠 새 거래 13건"));
});

test("긴 줄이 많아도 알림톡 1,000자 이내 — 뒤 줄을 빼고 외 건수에 더함", () => {
  const long = " · 🤖82점" + " 참고".repeat(40);
  const items = Array.from({ length: 10 }, (_, i) => item(i + 1, long));
  const out = buildTradeDigest("고양시 일산동구", items);
  assert.ok(out.length <= DIGEST_MAX_CHARS, `길이 ${out.length}`);
  const shown = (out.match(/\n• /g) ?? []).length;
  assert.ok(shown >= 1 && shown < 10);
  assert.ok(out.includes(`\n…외 ${10 - shown}건`));
  assert.ok(out.startsWith("🏠 새 거래 10건"), "총 건수는 그대로");
  assert.ok(out.endsWith(DIGEST_GUIDE));
});

test("collect.ts: 거래마다 보내지 않고 반복문 밖에서 한 번 보내며, 묶음에 든 건만 알림 완료 표시", () => {
  const src = readFileSync(new URL("../src/lib/realestate/collect.ts", import.meta.url), "utf8");
  const fn = src.slice(src.indexOf("export async function notifyUserForListings"), src.indexOf("export interface LandInfo"));
  const loopEnd = fn.indexOf("if (items.length === 0) return;");
  assert.ok(loopEnd > 0);
  assert.ok(fn.indexOf("sendTelegramMessage(") > loopEnd, "텔레그램 발송은 반복문 뒤");
  assert.ok(fn.indexOf("sendAlimtalk(") > loopEnd, "알림톡 발송은 반복문 뒤");
  assert.match(fn, /buildTradeDigest\(sggNm, items,/);
  assert.match(fn, /\.in\("listing_id", items\.map\(\(it\) => it\.listingId\)\)\s*\.eq\("status", "new"\)/);
  assert.match(fn, /if \(sentAny\) \{/, "채널 하나라도 성공했을 때만 표시");
  assert.match(fn, /if \(autoAnalyze && isSale && !\(opts\.deadline && Date\.now\(\) > opts\.deadline\)\) await ensureListingAnalysis/, "AI 분석 조건 그대로");
});

// ── CX-QA P3 보완(2026-11-21): 1,000자 계약을 0/1/여러 건 모두에서, 끝에서 자르지 않음, 재시도 약속 없음 ──
const MAX = DIGEST_MAX_CHARS;
const big = (n) => "가🏠".repeat(n); // 한글 + 이모지(서로게이트 쌍) 경계
/** 짝 없는 서로게이트(이모지 반쪽)가 없는지 */
const noBrokenPair = (s) => {
  for (let i = 0; i < s.length; i++) {
    const c = s.charCodeAt(i);
    if (c >= 0xd800 && c <= 0xdbff) {
      const d = s.charCodeAt(i + 1);
      if (!(d >= 0xdc00 && d <= 0xdfff)) return false;
      i++;
    } else if (c >= 0xdc00 && c <= 0xdfff) return false;
  }
  return true;
};

test("1건: full이 정확히 1,000자면 그대로, 1,001자면 summary 기반 짧은 문구 + 화면 안내", () => {
  const exact = "가".repeat(MAX);
  assert.equal(buildTradeDigest("종로구", [{ full: exact, summary: "s" }]), exact);
  const out = buildTradeDigest("종로구", [{ full: "가".repeat(MAX + 1), summary: "숭인동 단지 · 59m² · 매매 3.2억" }]);
  assert.ok(out.length <= MAX);
  assert.ok(out.startsWith("🏠 새 거래 1건 · 종로구\n\n• 숭인동 단지"));
  assert.ok(out.endsWith(DIGEST_GUIDE));
});

test("1건: full·summary 모두 아주 길어도(한글·이모지) 한도 안, 안내로 끝나고 이모지 반쪽 없음", () => {
  const out = buildTradeDigest("종로구", [{ full: big(800), summary: big(900) }]);
  assert.ok(out.length <= MAX, `길이 ${out.length}`);
  assert.ok(out.endsWith(DIGEST_GUIDE));
  assert.ok(noBrokenPair(out));
});

test("여러 건: 줄 하나가 한도를 넘어도 「외 N건」·거래량·화면 안내를 지키고 남은 한 줄만 줄임", () => {
  const items = Array.from({ length: 5 }, () => ({ full: "x", summary: big(700) }));
  const vol = "\n🔥 이 지역 10월 매매 12건(그 전 3개월 평균 8건)";
  const out = buildTradeDigest("고양시 일산동구", items, vol);
  assert.ok(out.length <= MAX, `길이 ${out.length}`);
  assert.equal((out.match(/\n• /g) ?? []).length, 1);
  assert.ok(out.includes("\n…외 4건"));
  assert.ok(out.includes(vol));
  assert.ok(out.endsWith(DIGEST_GUIDE));
  assert.ok(noBrokenPair(out));
});

test("여러 건: 줄 길이를 바꿔 가며 모두 한도 안 + 안내로 끝남(경계 훑기)", () => {
  for (let len = 1; len <= 1100; len += 7) {
    for (const n of [2, 3, 11, 40]) {
      const items = Array.from({ length: n }, (_, i) => ({ full: "x", summary: (i % 2 ? "가" : "🏠").repeat(len) }));
      const out = buildTradeDigest("종로구", items, "\n🔥 거래량 줄");
      assert.ok(out.length <= MAX, `n=${n} len=${len} 길이 ${out.length}`);
      assert.ok(out.endsWith(DIGEST_GUIDE));
      assert.ok(out.startsWith(`🏠 새 거래 ${n}건`));
      assert.ok(noBrokenPair(out), `n=${n} len=${len} 이모지 반쪽`);
    }
  }
});

test("비정상 고정 부분(아주 긴 지역 이름·거래량 줄)도 한도 안", () => {
  const out = buildTradeDigest("가".repeat(2000), [{ full: "x", summary: "a" }, { full: "y", summary: "b" }], big(600));
  assert.ok(out.length <= MAX, `길이 ${out.length}`);
  assert.ok(out.endsWith(DIGEST_GUIDE));
});

test("clipText: 한도 안은 그대로, 넘으면 이모지 경계를 지키며 「…」", () => {
  assert.equal(clipText("abc", 3), "abc");
  const c = clipText("🏠🏠🏠", 4);
  assert.ok(c.length <= 4 && c.endsWith("…") && noBrokenPair(c));
});

test("재시도 약속 없음: 「다음 회차에 다시 시도」 주석이 없고, 같은 거래는 자동 재선택되지 않는다고 밝힘", () => {
  const src = readFileSync(new URL("../src/lib/realestate/collect.ts", import.meta.url), "utf8");
  const fn = src.slice(src.indexOf("export async function notifyUserForListings"), src.indexOf("export interface LandInfo"));
  assert.doesNotMatch(fn, /다음 회차에 다시 시도/);
  assert.match(fn, /다음 회차에 자동으로 다시\s*\/\/ 고르지 않는다/);
  const finder = src.slice(src.indexOf("export async function findUnmatchedListingIds"), src.indexOf("export async function notifyUserForListings"));
  assert.match(finder, /\.from\("real_estate_user_matches"\)\s*\.select\("listing_id"\)\s*\.eq\("user_id", userId\)\s*\.in\("listing_id", candidateIds\);/, "상태 조건 없이 매칭된 거래 전체를 뺌");
});
