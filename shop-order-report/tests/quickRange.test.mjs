// 리포트 기간 빠른 선택 시험(2026-11-20). 기준일 = 올린 주문의 마지막 날짜.
import { test } from "node:test";
import assert from "node:assert/strict";
import { quickRange, activeQuickRange, QUICK_RANGES, isRealDay, validSpan, quickSelect } from "../src/lib/report/quickRange.ts";
import { inRange } from "../src/lib/report/aggregate.ts";
import { sampleOrders } from "../src/lib/sample.ts";

const line = (orderedAt) => ({ orderedAt });
const apply = (id, lines) => { const s = [...lines].sort((a, b) => a.orderedAt.localeCompare(b.orderedAt)); const q = quickRange(id, s[0]?.orderedAt ?? "", s[s.length - 1]?.orderedAt ?? ""); return inRange(s, q.from, q.to); };

test("최근 7일·30일은 양끝 날짜를 포함하고 그 하루 앞은 뺀다(기존 inRange 필터 그대로)", () => {
  const lines = ["2026-09-24", "2026-09-25", "2026-10-17", "2026-10-18", "2026-10-24"].map(line);
  assert.deepEqual(apply("7d", lines).map((l) => l.orderedAt), ["2026-10-18", "2026-10-24"]);
  assert.deepEqual(apply("30d", lines).map((l) => l.orderedAt), ["2026-09-25", "2026-10-17", "2026-10-18", "2026-10-24"]);
});

test("월 경계 — 이번 달은 1일부터, 지난달은 전달 1일~말일(전달 말일 주문 포함·이번 달 1일 주문 제외)", () => {
  const lines = ["2026-08-31", "2026-09-01", "2026-09-30", "2026-10-01", "2026-10-24"].map(line);
  assert.deepEqual(apply("thisMonth", lines).map((l) => l.orderedAt), ["2026-10-01", "2026-10-24"]);
  assert.deepEqual(apply("lastMonth", lines).map((l) => l.orderedAt), ["2026-09-01", "2026-09-30"]);
});

test("주문 없음 — 어느 버튼이든 기간 제한 없음(빈 글자), 필터 결과도 빈 목록", () => {
  for (const r of QUICK_RANGES) assert.deepEqual(quickRange(r.id, "", ""), { from: "", to: "" });
  assert.deepEqual(apply("7d", []), []);
  // 지난달에 주문이 없으면 그 달 범위를 그대로 주고 결과는 0건(화면은 주문 없음 표시)
  assert.equal(apply("lastMonth", ["2026-10-02", "2026-10-24"].map(line)).length, 0);
});

test("오래된 예시 파일(2026-09-27~10-24, 오늘보다 한참 전)도 마지막 주문일 기준이라 빈 리포트가 되지 않음", () => {
  const lines = sampleOrders("smartstore").map((r) => line(r[2].slice(0, 10)));
  assert.equal(lines[0].orderedAt, "2026-09-27");
  const q7 = quickRange("7d", "2026-09-27", "2026-10-24");
  assert.deepEqual(q7, { from: "2026-10-18", to: "2026-10-24" });
  const in7 = apply("7d", lines);
  assert.ok(in7.length > 0 && in7.length < lines.length, `7일 ${in7.length} / 전체 ${lines.length}`);
  assert.equal(apply("all", lines).length, lines.length);
  assert.equal(apply("30d", lines).length, lines.length); // 28일치라 30일은 전체와 같음(첫 주문일로 잘림)
});

test("수동 설정은 그대로 — 직접 고친 기간은 어느 버튼에도 해당하지 않고 기존 필터 의미 유지", () => {
  const lines = ["2026-10-01", "2026-10-10", "2026-10-24"].map(line);
  assert.equal(activeQuickRange("2026-10-05", "", "2026-10-01", "2026-10-24"), null);
  assert.deepEqual(inRange(lines, "2026-10-05", "").map((l) => l.orderedAt), ["2026-10-10", "2026-10-24"]);
  assert.deepEqual(inRange(lines, "", "").length, 3);
});

test("최근 7일·30일은 마지막 주문일 포함해 거꾸로 센다", () => {
  assert.deepEqual(quickRange("7d", "2026-01-01", "2026-10-24"), { from: "2026-10-18", to: "2026-10-24" });
  assert.deepEqual(quickRange("30d", "2026-01-01", "2026-10-24"), { from: "2026-09-25", to: "2026-10-24" });
});

test("이번 달·지난달은 마지막 주문일이 속한 달 기준(지난달은 그 달 말일까지)", () => {
  assert.deepEqual(quickRange("thisMonth", "2026-01-01", "2026-10-24"), { from: "2026-10-01", to: "2026-10-24" });
  assert.deepEqual(quickRange("lastMonth", "2026-01-01", "2026-10-24"), { from: "2026-09-01", to: "2026-09-30" });
  // 1월이면 지난해 12월, 윤년 2월 말일
  assert.deepEqual(quickRange("lastMonth", "2025-01-01", "2026-01-10"), { from: "2025-12-01", to: "2025-12-31" });
  assert.deepEqual(quickRange("lastMonth", "2028-01-01", "2028-03-05"), { from: "2028-02-01", to: "2028-02-29" });
});

test("시작이 첫 주문보다 앞이면 첫 주문일로 자른다", () => {
  assert.deepEqual(quickRange("30d", "2026-10-20", "2026-10-24"), { from: "2026-10-20", to: "2026-10-24" });
  assert.deepEqual(quickRange("lastMonth", "2026-09-15", "2026-10-24"), { from: "2026-09-15", to: "2026-09-30" });
});

test("전체·날짜 모름은 빈 글자(기간 제한 없음)", () => {
  assert.deepEqual(quickRange("all", "2026-01-01", "2026-10-24"), { from: "", to: "" });
  assert.deepEqual(quickRange("7d", "", ""), { from: "", to: "" });
  assert.deepEqual(quickRange("7d", "2026-01-01", "2026-10-24 10:00"), { from: "", to: "" });
});

test("월말·연말을 넘는 일수 계산", () => {
  assert.deepEqual(quickRange("7d", "2025-01-01", "2026-01-03"), { from: "2025-12-28", to: "2026-01-03" });
  assert.deepEqual(quickRange("30d", "2025-01-01", "2026-03-01"), { from: "2026-01-31", to: "2026-03-01" });
});

test("지금 기간이 어느 버튼과 같은지 알아낸다(직접 고친 기간이면 null)", () => {
  const f = "2026-01-01", l = "2026-10-24";
  for (const r of QUICK_RANGES) { const q = quickRange(r.id, f, l); assert.equal(activeQuickRange(q.from, q.to, f, l), r.id); }
  assert.equal(activeQuickRange("2026-10-02", "2026-10-24", f, l), null);
});

// ── A2(맥미니 msg_e2adf42bf551) 세 반례 ──
test("반례 1 — 옛 잘못된 날짜(2026-13-03 등)는 기준 산정에서 빼고 날짜 API 예외 없이 계산", () => {
  for (const bad of ["2026-13-03", "2026-02-30", "2026-00-10", "2026-1-3", "", null, undefined, "2026-10-24T00:00"]) assert.equal(isRealDay(bad), false, String(bad));
  assert.equal(isRealDay("2028-02-29"), true);
  const span = validSpan(["2026-09-27", "2026-13-03", "2026-10-24", "2026-02-30"]);
  assert.deepEqual(span, { first: "2026-09-27", last: "2026-10-24" });
  // 마지막 줄이 잘못된 날짜여도(기존 화면은 lines 마지막을 기준으로 씀) 예외 없이 유효한 마지막 날짜 기준
  for (const r of QUICK_RANGES) assert.doesNotThrow(() => quickRange(r.id, "2026-09-27", "2026-13-03"));
  assert.deepEqual(quickRange("7d", "2026-09-27", "2026-13-03"), { from: "", to: "" });
  assert.deepEqual(quickRange("7d", span.first, span.last), { from: "2026-10-18", to: "2026-10-24" });
  assert.deepEqual(validSpan(["2026-13-03", "bad"]), { first: "", last: "" });
});

test("반례 2 — 범위가 같은 두 버튼(최근 30일·이번 달)은 실제로 누른 쪽을 기억, 직접 고치면 선택 해제", () => {
  const first = "2026-10-01", last = "2026-10-24";
  assert.deepEqual(quickRange("30d", first, last), quickRange("thisMonth", first, last)); // 같은 범위
  const init = { from: "", to: "", quick: null };
  const a = quickSelect(init, { type: "quick", id: "thisMonth", first, last });
  assert.equal(a.quick, "thisMonth");
  const b = quickSelect(a, { type: "quick", id: "30d", first, last });
  assert.equal(b.quick, "30d"); // 범위는 같아도 누른 버튼이 유지
  assert.deepEqual({ from: b.from, to: b.to }, { from: "2026-10-01", to: "2026-10-24" });
  const c = quickSelect(b, { type: "from", value: "2026-10-05" });
  assert.deepEqual(c, { from: "2026-10-05", to: "2026-10-24", quick: null }); // 수동 수정 → 해제, 끝일 유지
  const d = quickSelect(c, { type: "to", value: "" });
  assert.deepEqual(d, { from: "2026-10-05", to: "", quick: null });
  // 직접 고친 값이 우연히 버튼 범위와 같아도 선택 표시는 하지 않음
  const e = quickSelect(init, { type: "from", value: "2026-10-01" });
  assert.equal(quickSelect(e, { type: "to", value: "2026-10-24" }).quick, null);
});

test("반례 3 — 주문이 없는 지난달은 뒤집힌 범위 없이 원래 달 날짜, 결과 0건", () => {
  const r = quickRange("lastMonth", "2026-10-02", "2026-10-24");
  assert.deepEqual(r, { from: "2026-09-01", to: "2026-09-30" });
  assert.ok(r.from <= r.to);
  assert.equal(inRange(["2026-10-02", "2026-10-24"].map(line), r.from, r.to).length, 0);
  // 첫 주문이 그 달 안이면 여전히 첫 주문일로 자름
  assert.deepEqual(quickRange("lastMonth", "2026-09-15", "2026-10-24"), { from: "2026-09-15", to: "2026-09-30" });
  // 어떤 버튼도 뒤집힌 범위를 만들지 않음(여러 경계 조합)
  for (const [f, l] of [["2026-10-24", "2026-10-24"], ["2026-10-02", "2026-10-24"], ["2026-01-01", "2026-01-01"], ["2026-03-31", "2026-03-31"]])
    for (const q of QUICK_RANGES) { const x = quickRange(q.id, f, l); if (x.from && x.to) assert.ok(x.from <= x.to, `${q.id} ${f}~${l}`); }
});

// ── A4(맥미니 msg_ad65ee1230e2) — 빠른 선택은 실제 날짜 줄만, 1~99년·최소 연도 4자리 경계 ──
import { quickScope, quickEnabled } from "../src/lib/report/quickRange.ts";
import { readFileSync } from "node:fs";

test("A4 반례 1 — 모양만 비슷한 옛 날짜(2026-09-1 등)가 빈 지난달에 끼지 않음, 전체·수동은 기존 그대로", () => {
  const lines = ["2026-09-1", "2026-09-2x", "2026-10-02", "2026-10-24"].map(line);
  const span = validSpan(lines.map((l) => l.orderedAt));
  const r = quickRange("lastMonth", span.first, span.last);
  assert.deepEqual(r, { from: "2026-09-01", to: "2026-09-30" });
  assert.equal(inRange(lines, r.from, r.to).length, 2); // 수정 전 화면: 글자 비교로 옛 값 2줄이 끼던 결함 재현
  assert.equal(inRange(quickScope(lines, "lastMonth"), r.from, r.to).length, 0); // 빠른 선택은 0건
  assert.equal(quickScope(lines, "all"), lines); // 전체 = 같은 배열(모든 줄)
  assert.equal(quickScope(lines, null), lines); // 직접 고친 날짜 = 기존 그대로
  assert.equal(inRange(quickScope(lines, null), "2026-09-01", "2026-09-30").length, 2);
});

test("A4 반례 2 — 1~99년은 1900년대로 바뀌지 않고 연도 4자리를 채움", () => {
  assert.deepEqual(quickRange("lastMonth", "0050-03-10", "0050-03-10"), { from: "0050-02-01", to: "0050-02-28" });
  assert.deepEqual(quickRange("lastMonth", "0048-03-10", "0048-03-10"), { from: "0048-02-01", to: "0048-02-29" }); // 48년 윤년
  assert.deepEqual(quickRange("lastMonth", "0001-01-05", "0001-01-05"), { from: "0000-12-01", to: "0000-12-31" });
  assert.deepEqual(quickRange("7d", "0099-12-30", "0100-01-02"), { from: "0099-12-30", to: "0100-01-02" });
  assert.deepEqual(quickRange("30d", "0005-01-01", "0005-01-10"), { from: "0005-01-01", to: "0005-01-10" });
  assert.equal(quickRange("7d", "", "0005-01-03").from, "0004-12-28");
  for (const y of ["0001", "0050", "0099", "0999", "2026"]) for (const q of QUICK_RANGES) {
    const x = quickRange(q.id, "", `${y}-01-15`);
    for (const d of [x.from, x.to]) if (d) assert.ok(isRealDay(d), `${q.id} ${y}: ${d}`);
  }
});

test("A4 — 가장 이른 날(0000년)에서 과거 경계는 0000-01-01로 자르고, 0000년 1월의 지난달 버튼은 꺼짐", () => {
  assert.deepEqual(quickRange("7d", "", "0000-01-03"), { from: "0000-01-01", to: "0000-01-03" });
  assert.deepEqual(quickRange("30d", "", "0000-01-10"), { from: "0000-01-01", to: "0000-01-10" });
  assert.deepEqual(quickRange("lastMonth", "", "0000-02-10"), { from: "0000-01-01", to: "0000-01-31" });
  assert.deepEqual(quickRange("lastMonth", "", "0000-01-10"), { from: "", to: "" });
  assert.equal(quickEnabled("lastMonth", { last: "0000-01-10" }), false);
  assert.equal(quickEnabled("lastMonth", { last: "0000-02-10" }), true);
  assert.equal(quickEnabled("7d", { last: "0000-01-10" }), true);
  for (const q of QUICK_RANGES) { const x = quickRange(q.id, "", "0000-01-03"); for (const d of [x.from, x.to]) if (d) assert.match(d, /^\d{4}-\d{2}-\d{2}$/); }
});

test("A4 구조 — 화면은 빠른 선택일 때만 quickScope로 거른 줄에 기존 inRange를 씀", () => {
  const p = readFileSync(new URL("../src/app/(dashboard)/report/page.tsx", import.meta.url), "utf8");
  assert.match(p, /inRange\(quickScope\(lines, range\.quick\), from, to\)/);
});
