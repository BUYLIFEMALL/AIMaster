// 기간 빠른 선택 A3 두 경계 — 함수 + 버튼 줄 실제 HTML 구조 시험(2026-11-20). 실화면 아님.
import { test } from "node:test";
import assert from "node:assert/strict";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { quickEnabled, dateBounds, quickRange, validSpan, QUICK_RANGES } from "../src/lib/report/quickRange.ts";
import { QuickRangeBar } from "../src/components/report/QuickRangeBar.tsx";
import { inRange } from "../src/lib/report/aggregate.ts";

const draw = (span, quick) => renderToStaticMarkup(createElement(QuickRangeBar, { span, quick, onPick: () => {} }));
const buttons = (html) => [...html.matchAll(/<button([^>]*)>([^<]*)<\/button>/g)].map((m) => ({ label: m[2], disabled: /\sdisabled=""/.test(m[1]), pressed: /aria-pressed="true"/.test(m[1]) }));

test("경계 1 — 실제 날짜가 하나도 없으면 「전체」만 누를 수 있음(disabled = 키보드 포커스 제외), 눌림도 일치", () => {
  const span = validSpan(["2026-13-03", "bad", ""]);
  assert.deepEqual(span, { first: "", last: "" });
  for (const r of QUICK_RANGES) assert.equal(quickEnabled(r.id, span), r.id === "all");
  // 예전에 「최근 7일」을 눌러 둔 상태로 날짜가 없는 파일로 바뀌어도 눌림 표시가 남지 않음
  const b = buttons(draw(span, "7d"));
  assert.equal(b.length, 5);
  assert.deepEqual(b.filter((x) => !x.disabled).map((x) => x.label), ["전체"]);
  assert.equal(b.some((x) => x.pressed), false);
  assert.deepEqual(buttons(draw(span, "all")).filter((x) => x.pressed).map((x) => x.label), ["전체"]);
  assert.match(draw(span, null), /기준 날짜 없음\(전체만\)/);
});

test("경계 1 — 날짜가 있으면 다섯 버튼 모두 사용, 누른 버튼 하나만 aria-pressed", () => {
  const span = { first: "2026-10-01", last: "2026-10-24" };
  const b = buttons(draw(span, "thisMonth"));
  assert.equal(b.filter((x) => x.disabled).length, 0);
  assert.deepEqual(b.filter((x) => x.pressed).map((x) => x.label), ["이번 달"]);
  assert.match(draw(span, null), /기준 2026-10-24\(마지막 주문일\)/);
});

test("경계 2 — 주문 없는 지난달을 골라도 날짜 칸 min/max 가 그 날짜를 포함(범위 밖으로 막히지 않음)", () => {
  const span = { first: "2026-10-02", last: "2026-10-24" };
  const q = quickRange("lastMonth", span.first, span.last);
  assert.deepEqual(q, { from: "2026-09-01", to: "2026-09-30" });
  const b = dateBounds(span, q.from, q.to);
  assert.deepEqual(b, { min: "2026-09-01", max: "2026-10-24" });
  assert.ok(b.min <= q.from && q.to <= b.max);
  // 필터 의미는 그대로 — 0건
  assert.equal(inRange([{ orderedAt: "2026-10-02" }, { orderedAt: "2026-10-24" }], q.from, q.to).length, 0);
});

test("경계 2 — 평소에는 올린 기간 그대로, 빈 칸·잘못된 값은 무시, 날짜가 없으면 제한 없음", () => {
  const span = { first: "2026-09-27", last: "2026-10-24" };
  assert.deepEqual(dateBounds(span, "", ""), { min: "2026-09-27", max: "2026-10-24" });
  assert.deepEqual(dateBounds(span, "2026-10-05", "2026-10-10"), { min: "2026-09-27", max: "2026-10-24" });
  assert.deepEqual(dateBounds(span, "2026-13-03", ""), { min: "2026-09-27", max: "2026-10-24" });
  assert.deepEqual(dateBounds({ first: "", last: "" }, "", ""), {});
  // 직접 넣은 날짜가 범위 밖이어도 그 값이 칸에서 유효하게 남음(수동 필터 의미 유지)
  assert.deepEqual(dateBounds(span, "", "2026-11-05"), { min: "2026-09-27", max: "2026-11-05" });
});
