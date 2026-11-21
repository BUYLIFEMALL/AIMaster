// 2026-11-21: 새 거래 발견 알림 묶음(회차·지역당 한 메시지) — src/lib/realestate/tradeDigest.ts
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { buildTradeDigest, DIGEST_MAX_CHARS, DIGEST_MAX_LINES } from "../src/lib/realestate/tradeDigest.ts";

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
  assert.ok(out.includes(vol));
  assert.ok(out.endsWith("프로그램 화면에서 확인하세요."));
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
  assert.match(fn, /if \(sentAny\) \{/, "채널 하나라도 성공했을 때만 표시(전부 실패하면 다음 회차 재시도)");
  assert.match(fn, /if \(autoAnalyze && isSale && !\(opts\.deadline && Date\.now\(\) > opts\.deadline\)\) await ensureListingAnalysis/, "AI 분석 조건 그대로");
});
