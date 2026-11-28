import { test } from "node:test";
import assert from "node:assert/strict";
import { buildTreemapView } from "../src/lib/dashboard.mjs";
import { syntheticMarket, SOURCE_SYNTHETIC } from "../src/data/synthetic.mjs";

const DATA = syntheticMarket({ from: "2026-11-01", to: "2026-12-04", missing: ["2026-11-20"] });
const SIZE = { width: 800, height: 480 };

test("합성 자료: 같은 날짜면 같은 값, 출처는 synthetic, 주말·휴장일·빠진 날은 없음", () => {
  const again = syntheticMarket({ from: "2026-11-01", to: "2026-12-04", missing: ["2026-11-20"] });
  assert.deepEqual(DATA.KR.get("2026-11-27"), again.KR.get("2026-11-27"));
  assert.equal(DATA.KR.get("2026-11-27").source, SOURCE_SYNTHETIC);
  assert.equal(DATA.KR.has("2026-11-28"), false);
  assert.equal(DATA.KR.has("2026-11-20"), false);
  assert.equal(DATA.US.has("2026-11-26"), true);
});

test("정상 날짜: 칸·표·요약이 모두 있고 합성 표시가 붙는다", () => {
  const v = buildTreemapView({ market: "KR", requestedDate: "2026-11-27", days: DATA.KR, ...SIZE });
  assert.equal(v.isEmpty, false);
  assert.equal(v.tiles.length, 14);
  assert.equal(v.rows.length, 14);
  assert.equal(v.summary.up + v.summary.down + v.summary.flat, v.summary.total);
  assert.match(v.sourceNote, /합성 데이터/);
  for (const t of v.tiles) assert.match(t.ariaLabel, /비중 \d+\.\d%/);
  // 표는 등락률 높은 순
  const pct = (txt) => (txt.includes("▼") ? -1 : 1) * parseFloat(txt.replace(/[^\d.]/g, ""));
  for (let i = 1; i < v.rows.length; i++) assert.ok(pct(v.rows[i - 1].changeText) >= pct(v.rows[i].changeText));
});

test("주말을 고르면 직전 거래일 자료로 보여 주고 알린다", () => {
  const v = buildTreemapView({ market: "KR", requestedDate: "2026-11-29", days: DATA.KR, ...SIZE });
  assert.equal(v.base.baseDate, "2026-11-27");
  assert.equal(v.base.status, "weekend");
  assert.equal(v.isEmpty, false);
});

test("수집이 빠진 거래일은 빈 상태(다른 날로 대체하지 않음)", () => {
  const v = buildTreemapView({ market: "KR", requestedDate: "2026-11-20", days: DATA.KR, ...SIZE });
  assert.equal(v.isEmpty, true);
  assert.equal(v.base.status, "no-data");
  assert.equal(v.tiles.length, 0);
});

test("자료 범위 밖 날짜도 빈 상태", () => {
  const v = buildTreemapView({ market: "KR", requestedDate: "2026-10-15", days: DATA.KR, ...SIZE });
  assert.equal(v.isEmpty, true);
});

test("업종이 모두 비중 0이면 빈 상태", () => {
  const days = new Map([["2026-11-27", { date: "2026-11-27", source: "synthetic", sectors: [{ code: "a", name: "가", weight: 0, changePct: 1 }] }]]);
  const v = buildTreemapView({ market: "KR", requestedDate: "2026-11-27", days, ...SIZE });
  assert.equal(v.isEmpty, true);
  assert.equal(v.base.status, "no-data");
});

test("미국 섹터는 한국 휴장일 목록을 쓰지 않는다(평일이면 자료를 보여 줌)", () => {
  const v = buildTreemapView({ market: "US", requestedDate: "2026-12-03", days: DATA.US, ...SIZE });
  assert.equal(v.isEmpty, false);
  assert.equal(v.tiles.length, 11);
  const kr = new Map([["2026-12-25", { date: "2026-12-25", source: "synthetic", sectors: [{ code: "x", name: "가", weight: 1, changePct: 0 }] }]]);
  assert.equal(buildTreemapView({ market: "US", requestedDate: "2026-12-25", days: kr, ...SIZE }).base.status, "ok");
  assert.equal(buildTreemapView({ market: "KR", requestedDate: "2026-12-25", days: kr, ...SIZE }).base.status, "holiday");
});

test("작은 칸은 이름을 숨기되 읽기 문구는 남긴다", () => {
  const v = buildTreemapView({ market: "KR", requestedDate: "2026-11-27", days: DATA.KR, width: 320, height: 300 });
  const hidden = v.tiles.filter((t) => !t.showLabel);
  assert.ok(hidden.length > 0, "320px 폭에서는 숨는 칸이 있어야");
  for (const t of hidden) assert.ok(t.ariaLabel.length > 0);
});
