// 쿠폰 결과 문구 시험(2026-11-20 A1, A2 맥미니 msg_258d5975ea3c 반영). 외부 호출 없음.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { couponRequestText, normalizeRequest, resultOutcome, structuredIds, idsText, STATUS_READ_ERROR } from "../src/lib/coupang/coupons.ts";
import { dlStatus, dlStatusText } from "../src/lib/coupang/downloadCoupon.ts";

const req = (c) => normalizeRequest({ data: { content: c } });
const st = (t) => dlStatus({ transactionStatusResponse: t });
const WING = /쿠팡 WING 프로모션 메뉴에서/;

test("판정 — 쿠팡 status·성공·실패 숫자만으로 완료/일부/실패/처리 중", () => {
  assert.equal(resultOutcome("DONE", 3, 0), "done");
  assert.equal(resultOutcome("DONE", 2, 1), "partial");
  assert.equal(resultOutcome("FAIL", 2, 1), "partial"); // FAIL 이어도 성공이 있으면 일부
  assert.equal(resultOutcome("FAIL", 1, 0), "partial");
  assert.equal(resultOutcome("FAIL", 0, 2), "fail");
  assert.equal(resultOutcome("DONE", 0, 2), "fail");
  assert.equal(resultOutcome("REQUESTED", 0, 0), "pending");
  assert.equal(resultOutcome("", 0, 0), "pending");
});

test("즉시할인 — 파기는 성공 0·실패 0 대신 「파기 완료」, 실패는 WING 확인", () => {
  assert.equal(couponRequestText("expire", req({ status: "DONE", succeeded: 0, failed: 0 })), "✅ 파기 완료");
  assert.match(couponRequestText("expire", req({ status: "FAIL" })), /^❌ 파기 실패 — .*WING/);
});

test("즉시할인 — 성공은 완료, 일부 성공은 「일부만 적용」으로 사실대로(완료로 표시하지 않음)", () => {
  assert.equal(couponRequestText("create", req({ status: "DONE", couponId: 77, succeeded: 3, failed: 0 })), "✅ 쿠폰 만들기 완료 (쿠폰 #77) · 옵션 성공 3개");
  const p = couponRequestText("items", req({ status: "DONE", succeeded: 2, failed: 1, failedVendorItems: [{ vendorItemId: 123456, reason: "Invalid discount price" }] }));
  assert.match(p, /^⚠ 일부만 적용 — 옵션 성공 2개 · 실패 1개 · 실패한 옵션 123456 — /);
  assert.doesNotMatch(p, /완료/);
  const pf = couponRequestText("create", req({ status: "FAIL", succeeded: 1, failed: 2 }));
  assert.match(pf, /^⚠ 일부만 적용 — 옵션 성공 1개 · 실패 2개/);
});

test("즉시할인 — 전부 실패는 쉬운 말, 쿠팡 영어 사유·근거 없는 조치(할인 금액 등) 없음", () => {
  const t = couponRequestText("create", req({ status: "FAIL", succeeded: 0, failed: 2, failedVendorItems: [{ vendorItemId: 111111, reason: "Discount exceeds the allowed range" }, { vendorItemId: "222222", reason: "Item not found" }] }));
  assert.match(t, /^❌ 적용 실패 · 실패 2개 · 실패한 옵션 111111, 222222 — /);
  assert.match(t, WING);
  assert.doesNotMatch(t.replace(/WING/g, ""), /[A-Za-z]{3,}/); // 서비스 이름 WING 만 허용
  assert.doesNotMatch(t, /할인 금액|조정/);
});

test("옵션 번호 — 구조가 확인된 값만, 잘린 원문에서 숫자를 뽑지 않음", () => {
  assert.deepEqual(structuredIds([{ vendorItemId: 1 }, { vendorItemId: "22" }, 33, "44", { vendorItemId: "12ab" }, { vendorItemId: -5 }, { vendorItemId: 1.5 }, { reason: "999999" }, null, "007"]), ["1", "22", "33", "44"]);
  assert.deepEqual(structuredIds("[{\"vendorItemId\":333333"), []);
  assert.deepEqual(structuredIds(undefined), []);
  // 원문 글자만 있고 구조가 없으면(예: 잘린 글) 번호를 만들어 내지 않음
  const cut = { ...req({ status: "FAIL" }), failedItems: '[{"vendorItemId":333333,"reason":"Some long Eng', failedIds: [] };
  assert.equal(couponRequestText("create", cut), "❌ 적용 실패 — 쿠팡 WING 프로모션 메뉴에서 사유를 확인해 주세요.");
  assert.equal(normalizeRequest({ data: { content: { status: "FAIL", failedVendorItems: "vendorItemId 444444 failed" } } }).failedIds.length, 0);
  assert.match(idsText(Array.from({ length: 12 }, (_, i) => String(100000 + i))), /100009 외 2개$/);
});

test("다운로드 — 전부 실패만 명세 근거(옵션 적용 실패 시 파기) 안내, 할인 금액 조정 단정 없음, 영어 사유 숨김", () => {
  const t = dlStatusText("create", st({ status: "FAIL", couponId: 9, succeeded: 0, failed: 1, couponFailedVendorItemIdResponses: [{ vendorItemId: 555555, failureReason: "discount price is lower than minimum" }] }));
  assert.match(t, /^❌ 적용 실패 · 실패 1개 · 실패한 옵션 555555 — 쿠팡 명세상 옵션 적용에 실패한 쿠폰은 파기되니/);
  assert.doesNotMatch(t, /discount|minimum|할인 금액/);
  const p = dlStatusText("create", st({ status: "FAIL", succeeded: 3, failed: 1, couponFailedVendorItemIdResponses: [{ vendorItemId: 6, failureReason: "x" }] }));
  assert.match(p, /^⚠ 일부만 적용 — 옵션 성공 3개 · 실패 1개 · 실패한 옵션 6 — /);
  assert.doesNotMatch(p, /파기/);
});

test("다운로드 — 성공·파기·처리 중·응답 없음", () => {
  assert.equal(dlStatusText("create", st({ status: "DONE", couponId: 9, succeeded: 2, failed: 0 })), "✅ 다운로드 쿠폰 적용 완료 (쿠폰 #9) · 옵션 성공 2개");
  assert.equal(dlStatusText("expire", st({ status: "DONE", succeeded: 0, failed: 0 })), "✅ 파기 완료");
  assert.match(dlStatusText("expire", st({ status: "FAIL" })), /파기 실패/);
  assert.match(dlStatusText("create", st({ status: "IN_PROGRESS" })), /처리 중/);
  assert.match(dlStatusText("create", dlStatus(undefined)), /처리 중/);
  assert.deepEqual(st({ couponFailedVendorItemIdResponses: [{ vendorItemId: "77" }, { failureReason: "123456 bad" }] }).failedIds, ["77"]);
});

test("조회 오류 — 고정 문구, 서버 조회 함수가 원문을 넣지 않음(구조 확인)", () => {
  assert.equal(STATUS_READ_ERROR, "❌ 처리 결과를 읽지 못했습니다. 잠시 뒤 다시 확인해 주세요.");
  const a = readFileSync(new URL("../src/lib/actions/coupons.ts", import.meta.url), "utf8");
  const ca = a.slice(a.indexOf("export async function couponRequestAction"), a.indexOf("export async function addCouponItemsAction"));
  assert.match(ca, /error: STATUS_READ_ERROR/);
  assert.doesNotMatch(ca, /e\.message|fail\(e/);
  const d = readFileSync(new URL("../src/lib/actions/downloadCoupon.ts", import.meta.url), "utf8");
  const da = d.slice(d.indexOf("export async function downloadCouponStatusAction"));
  const body = da.slice(0, da.indexOf("\n}\n"));
  assert.match(body, /error: STATUS_READ_ERROR/);
  assert.doesNotMatch(body, /e\.message|wingMsg/);
});

test("화면 — 새 요청은 이전 처리 번호·결과를 다시 쓰지 않음(요청마다 작업 묶음 교체·늦은 조회 결과 버림, 구조 확인)", () => {
  const b = readFileSync(new URL("../src/components/CouponBoard.tsx", import.meta.url), "utf8");
  assert.doesNotMatch(b, /requestId|setReq\b|lastKind/); // 따로 놀던 번호·결과·종류 상태 제거
  const send = b.slice(b.indexOf("const send = () =>"), b.indexOf("const checkRequest"));
  assert.ok(send.indexOf("setJob(null)") < send.indexOf("await "), "보내기 전에 이전 작업을 지움");
  assert.match(send, /\+\+seqRef\.current/);
  const check = b.slice(b.indexOf("const checkRequest"), b.indexOf("// 결과 묶음"));
  assert.ok(check.indexOf("seqRef.current !== mine.seq") < check.indexOf("setNote(STATUS_READ_ERROR)"), "늦게 온 결과·오류는 버린 뒤에야 표시");
  assert.match(b, /couponRequestText\(job\.kind, job\.state\)/); // 결과 문구는 그 작업의 종류로
  const p = readFileSync(new URL("../src/components/DownloadCouponPanel.tsx", import.meta.url), "utf8");
  assert.doesNotMatch(p, /txId/);
  const ps = p.slice(p.indexOf("const send = () =>"), p.indexOf("const check = () =>"));
  assert.ok(ps.indexOf('jobRef.current = ""') < ps.indexOf("await "));
  const pc = p.slice(p.indexOf("const check = () =>"), p.indexOf("return ("));
  assert.match(pc, /downloadCouponStatusAction\(mine\.id, mine\.kind\)/);
  assert.ok(pc.indexOf("jobRef.current !== mine.id") < pc.indexOf("setNote("));
});

// ── A3(맥미니 msg_6e14fe9f126c) — 브라우저로 나가는 값에 원문 없음, 빈 행에도 조회가 깨지지 않음 ──
import { toRequestView } from "../src/lib/coupang/coupons.ts";

test("A3 — 처리 결과 투영: 상태·집계·구조 ID 다섯 칸만, 직렬화에 원문·사유 숫자 없음", () => {
  const raw = { data: { content: { status: "FAIL", couponId: 5, succeeded: 1, failed: 2, extra: "secret", failedVendorItems: [{ vendorItemId: 111111, reason: "Price 9999999 too low" }, null, "777777", { reason: "no id 888888" }] } } };
  const v = toRequestView(normalizeRequest(raw));
  assert.deepEqual(Object.keys(v).sort(), ["couponId", "failed", "failedIds", "status", "succeeded"]);
  assert.deepEqual(v, { status: "FAIL", couponId: 5, succeeded: 1, failed: 2, failedIds: ["111111", "777777"] });
  const json = JSON.stringify({ ok: true, state: v });
  for (const bad of ["reason", "Price", "9999999", "888888", "no id", "secret", "failedItems"]) assert.ok(!json.includes(bad), `직렬화에 ${bad} 없음`);
  // 투영은 새 배열(원본 객체를 그대로 넘기지 않음)
  const r = normalizeRequest(raw);
  assert.notEqual(toRequestView(r).failedIds, r.failedIds);
});

test("A3 — 서버 액션 반환은 투영 함수를 거친다(소스 구조 확인)", () => {
  const a = readFileSync(new URL("../src/lib/actions/coupons.ts", import.meta.url), "utf8");
  const ca = a.slice(a.indexOf("export async function couponRequestAction"), a.indexOf("export async function addCouponItemsAction"));
  assert.match(ca, /Promise<\{ ok: true; state: CouponRequestView \} \| Fail>/);
  assert.match(ca, /state: toRequestView\(normalizeRequest\(/);
  const d = readFileSync(new URL("../src/lib/actions/downloadCoupon.ts", import.meta.url), "utf8");
  const da = d.slice(d.indexOf("export async function downloadCouponStatusAction"));
  assert.match(da.slice(0, da.indexOf("\n}\n")), /message: dlStatusText\(/); // 다운로드는 문구 한 줄만 반환(사유 원문 없음)
});

test("A3 — 실패 목록에 빈 행(null·글자·숫자)이 섞여도 조회 전체가 깨지지 않음", () => {
  const rows = [null, { vendorItemId: 4, failureReason: "x" }, "garbage", 7, undefined, { failureReason: "only reason 123456" }];
  let s;
  assert.doesNotThrow(() => { s = dlStatus({ transactionStatusResponse: { status: "FAIL", succeeded: 0, failed: 2, couponFailedVendorItemIdResponses: rows } }); });
  assert.deepEqual(s.failedIds, ["4"]);
  assert.equal(s.reasons.length, 2); // 객체 행만 서버 안쪽 사유 줄로
  const text = dlStatusText("create", s);
  assert.match(text, /실패한 옵션 4\b/);
  assert.doesNotMatch(text, /123456|only reason|garbage/);
  assert.doesNotThrow(() => dlStatus({ transactionStatusResponse: { couponFailedVendorItemIdResponses: null } }));
  assert.doesNotThrow(() => dlStatus({ transactionStatusResponse: null }));
  assert.doesNotThrow(() => toRequestView(normalizeRequest({ data: { content: { status: "DONE", failedVendorItems: [null, null] } } })));
  assert.deepEqual(toRequestView(normalizeRequest({ data: null })), { status: "", couponId: 0, succeeded: 0, failed: 0, failedIds: [] });
});

// 2026-11-21 백로그 119행 — 할인 기준가 변경 직후 옛 값이 수 초 보이는 것을 성공 문구에서 미리 안내(소스 구조)
import { readFileSync as readSrc } from "node:fs";
test("할인 기준가 변경 성공 문구에 반영 지연 안내", () => {
  const src = readSrc(new URL("../src/lib/actions/productEdit.ts", import.meta.url), "utf8");
  const fn = src.slice(src.indexOf("export async function updateOriginalPriceAction"), src.indexOf("/** 자동생성옵션"));
  assert.match(fn, /message: "할인 기준가를 바꿨습니다\. 쿠팡 반영까지 몇 초 걸려 잠시 옛 값이 보일 수 있습니다\./);
});
