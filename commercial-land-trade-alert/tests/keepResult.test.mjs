import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { mergeLastResult, KEEP_MAX_AGE_MS, MAX_TABLE_ROWS } from "../extension/lib/keepResult.js";
import { COLUMNS } from "../extension/lib/sheet.js";

const W = COLUMNS.indexOf("감시 화면");
const U = COLUMNS.indexOf("네이버 매물 주소");
const NOW = Date.parse("2026-11-19T12:00:00Z");
const T0 = "2026-11-19T03:00:00.000Z"; // 이전 회차
const T1 = "2026-11-19T11:00:00.000Z"; // 이번 회차

const tgt = (id, name, url = `https://new.land.naver.com/offices?ms=${id}`) => ({ id, name, url });
const row = (name, no, url) => { const r = COLUMNS.map(() => ""); r[W] = name; r[U] = `${url}&articleNo=${no}`; return r; };
const per = (t, at, extra = {}) => ({ id: t.id, url: t.url, at, name: t.name, total: 1, events: 0, complete: true, ...extra });

// 이전 회차: A·B·C 세 화면을 모두 읽은 결과
function prevOf(ts) {
  const table = [], rowTargetIds = [], places = {}, sggByWatch = {};
  ts.forEach((t, i) => { table.push(row(t.name, `${i}01`, t.url)); rowTargetIds.push(t.id); places[`${i}01`] = [37 + i, 127]; sggByWatch[t.name] = `1111${i}`; });
  return { at: T0, columns: COLUMNS, table, rowTargetIds, places, sggByWatch, perTarget: ts.map((t) => per(t, T0)) };
}
const nextOf = (ts) => ({ at: T1, columns: COLUMNS, table: ts.map((t) => row(t.name, "999", t.url)), rowTargetIds: ts.map((t) => t.id), places: { 999: [1, 1] }, sggByWatch: {}, perTarget: ts.map((t) => per(t, T1)) });

test("1. 일부만 읽음: 읽은 화면은 새 결과, 못 읽은 화면은 이전 결과·이전 시각·사유", () => {
  const [a, b, c] = [tgt("a", "역삼 상가"), tgt("b", "백석 건물"), tgt("c", "장항 토지")];
  const out = mergeLastResult(prevOf([a, b, c]), nextOf([a]), { targets: [a, b, c], unread: new Map([["b", "limit"], ["c", "blocked"]]), now: NOW });
  assert.deepEqual(out.rowTargetIds, ["a", "b", "c"]);
  assert.equal(out.table[0][U].endsWith("articleNo=999"), true, "이번 회차 줄이 맨 앞");
  const pb = out.perTarget.find((p) => p.id === "b");
  assert.deepEqual([pb.stale, pb.at, pb.reason], [true, T0, "limit"]);
  assert.equal(out.perTarget.find((p) => p.id === "c").reason, "blocked", "막힘도 보존(주인님 결정)");
  assert.equal(out.perTarget.find((p) => p.id === "a").stale, undefined);
  assert.deepEqual(out.places["101"], [38, 127], "남긴 줄의 좌표만 가져옴");
  assert.equal(out.sggByWatch["백석 건물"], "11111");
  assert.equal(out.partial, true);
});

test("2. 모두 읽음: 이전 결과를 섞지 않음", () => {
  const ts = [tgt("a", "A"), tgt("b", "B")];
  const out = mergeLastResult(prevOf(ts), nextOf(ts), { targets: ts, unread: new Map(), now: NOW });
  assert.equal(out.table.length, 2);
  assert.equal(out.partial, false);
  assert.ok(out.table.every((r) => r[U].endsWith("articleNo=999")));
});

test("3. 같은 이름 두 화면: id로 나눠 못 읽은 쪽만 남김", () => {
  const a = tgt("a", "상가"), b = tgt("b", "상가");
  const prev = prevOf([a, b]);
  const out = mergeLastResult(prev, nextOf([a]), { targets: [a, b], unread: new Map([["b", "error"]]), now: NOW });
  assert.deepEqual(out.rowTargetIds, ["a", "b"]);
  assert.equal(out.table[1][U], prev.table[1][U], "b의 이전 줄");
  assert.ok(!out.table.some((r) => r[U] === prev.table[0][U]), "a의 이전 줄은 섞이지 않음");
});

test("4. 지운·끈 화면, 주소 바뀐 화면은 남기지 않고, 이름만 바뀐 화면은 새 이름으로 남김", () => {
  const a = tgt("a", "A"), b = tgt("b", "옛 이름"), c = tgt("c", "C"), d = tgt("d", "D");
  const prev = prevOf([a, b, c, d]);
  const bRenamed = { ...b, name: "새 이름" };
  const cMoved = { ...c, url: "https://new.land.naver.com/offices?ms=other" };
  // d는 지웠거나 끔 → 이번 targets에 없음
  const out = mergeLastResult(prev, nextOf([a]), { targets: [a, bRenamed, cMoved], unread: new Map([["b", "limit"], ["c", "limit"], ["d", "limit"]]), now: NOW });
  assert.deepEqual(out.rowTargetIds, ["a", "b"]);
  assert.equal(out.table[1][W], "새 이름");
  assert.equal(out.perTarget.find((p) => p.id === "b").name, "새 이름");
  assert.equal(out.sggByWatch["새 이름"], "11111");
});

test("5. 7일 넘은 결과는 버리고, 남긴 것을 다시 남겨도 시각은 그대로", () => {
  const a = tgt("a", "A"), b = tgt("b", "B");
  const old = prevOf([a, b]);
  const tooOld = mergeLastResult(old, nextOf([a]), { targets: [a, b], unread: new Map([["b", "limit"]]), now: Date.parse(T0) + KEEP_MAX_AGE_MS + 1 });
  assert.deepEqual(tooOld.rowTargetIds, ["a"]);
  const once = mergeLastResult(old, nextOf([a]), { targets: [a, b], unread: new Map([["b", "limit"]]), now: NOW });
  const twice = mergeLastResult(once, nextOf([a]), { targets: [a, b], unread: new Map([["b", "blocked"]]), now: NOW + 3600_000 });
  const pb = twice.perTarget.find((p) => p.id === "b");
  assert.deepEqual([pb.at, pb.reason, twice.rowTargetIds.filter((x) => x === "b").length], [T0, "blocked", 1]);
});

test("6. 옛 모양 결과(id 없음)는 통째 교체, 2000줄 자르기는 이번 회차 줄 우선", () => {
  const a = tgt("a", "A"), b = tgt("b", "B");
  const legacy = { at: T0, columns: COLUMNS, table: [row("B", "1", b.url)], perTarget: [{ name: "B", total: 1, complete: true }] };
  const out = mergeLastResult(legacy, nextOf([a]), { targets: [a, b], unread: new Map([["b", "limit"]]), now: NOW });
  assert.deepEqual(out.rowTargetIds, ["a"]);
  assert.equal(out.partial, false);
  const prev = prevOf([b]);
  prev.table = Array.from({ length: MAX_TABLE_ROWS }, (_, i) => row("B", `5${i}`, b.url));
  prev.rowTargetIds = prev.table.map(() => "b");
  const next = nextOf([a]);
  next.table = Array.from({ length: 10 }, (_, i) => row("A", `7${i}`, a.url));
  next.rowTargetIds = next.table.map(() => "a");
  const cut = mergeLastResult(prev, next, { targets: [a, b], unread: new Map([["b", "limit"]]), now: NOW });
  assert.equal(cut.table.length, MAX_TABLE_ROWS);
  assert.equal(cut.rowTargetIds.length, MAX_TABLE_ROWS);
  assert.deepEqual(cut.rowTargetIds.slice(0, 10), Array(10).fill("a"));
});

test("7. 알림·기록 분리: 합치기는 이번 회차 입력을 바꾸지 않음", () => {
  const ts = [tgt("a", "A"), tgt("b", "B")];
  const next = nextOf([ts[0]]);
  const snap = JSON.stringify(next);
  mergeLastResult(prevOf(ts), next, { targets: ts, unread: new Map([["b", "limit"]]), now: NOW });
  assert.equal(JSON.stringify(next), snap);
});

test("8. 알림·기록 분리: background.js는 알림·통계·수익률에 이번 회차 table·perTarget만 넘김", () => {
  const src = readFileSync(new URL("../extension/background.js", import.meta.url), "utf8");
  const run = src.slice(src.indexOf("async function runCollection"), src.indexOf("async function deliver"));
  const merged = run.indexOf("mergeLastResult(");
  assert.ok(merged > 0);
  const after = run.slice(merged);
  assert.match(after, /deliver\(\{ settings, perTarget, table, result, errMsg, trigger, limitHit \}\)/);
  assert.match(after, /summarizeTable\(COLUMNS, table, startedAt, sggByWatch(\)|, perTarget\.)/); // 다섯째 칸(앞부분만 읽은 화면)도 이번 회차 perTarget에서
  assert.match(after, /pickEvents\(COLUMNS, table, startedAt\)/);
  assert.ok(run.indexOf("applyYields(yieldRows)") < merged, "수익률은 합치기 전 이번 회차 줄로만");
  assert.doesNotMatch(after, /deliver\([^)]*lastResult/);
});

// ── 맥미니 검수 보완(.ai/results/RE-20261119-PARTIAL-RESULT-CX-QA-01.md) ──
import { pruneLastResult } from "../extension/lib/keepResult.js";
import { rowSgg, targetSgg, sggList } from "../src/lib/rowSgg.ts";

test("9. [P2 재현] 상한 0곳 회차도 같은 규칙: 8일 전·지운/끈·주소 바뀐 화면 줄 제거, 남는 화면만 이전 결과", () => {
  const a = tgt("a", "8일전"), b = tgt("b", "지움"), c = tgt("c", "주소바뀜"), d = tgt("d", "정상");
  const prev = prevOf([a, b, c, d]);
  prev.perTarget[0].at = new Date(NOW - 8 * 24 * 3600_000).toISOString();
  const cMoved = { ...c, url: "https://new.land.naver.com/offices?ms=moved" };
  const active = [a, cMoved, d]; // b는 지웠거나 끔
  const unread = new Map(active.map((t) => [t.id, "limit"]));
  const out = pruneLastResult(prev, { at: T1, targets: active, unread, now: NOW });
  assert.deepEqual(out.rowTargetIds, ["d"]);
  assert.deepEqual(out.perTarget.map((p) => [p.id, p.stale, p.reason]), [["d", true, "limit"]]);
  assert.equal(out.at, T1);
  assert.deepEqual(Object.keys(out.places), ["301"]);
});

test("10. [P2 재현] 켜진 화면 0곳이면 결과 화면 비움, 옛 모양 결과는 상한 0곳에서 그대로", () => {
  const a = tgt("a", "A");
  const empty = pruneLastResult(prevOf([a]), { at: T1, targets: [], now: NOW });
  assert.deepEqual([empty.table.length, empty.perTarget.length, empty.partial], [0, 0, false]);
  const legacy = { at: T0, columns: COLUMNS, table: [row("A", "1", a.url)], perTarget: [{ name: "A", total: 1, complete: true }] };
  assert.equal(pruneLastResult(legacy, { at: T1, targets: [a], unread: new Map([["a", "limit"]]), now: NOW }), legacy, "id 없는 옛 결과는 추측하지 않고 그대로");
  assert.equal(pruneLastResult(legacy, { at: T1, targets: [], now: NOW }).table.length, 0);
  assert.equal(pruneLastResult(undefined, { at: T1, targets: [a] }), undefined);
});

test("11. [P2] background.js: 켜진 화면 0곳·상한 0곳 분기가 pruneLastResult를 거치고 수집·알림·기록은 늘지 않음", () => {
  const src = readFileSync(new URL("../extension/background.js", import.meta.url), "utf8");
  const run = src.slice(src.indexOf("async function runCollection"), src.indexOf("async function deliver"));
  const zero = run.slice(run.indexOf("if (!targets.length)"), run.indexOf("const { states"));
  assert.match(zero, /pruneLastResult\(prevResult, \{ at: startedAt, targets \}\)/);
  assert.doesNotMatch(zero, /deliver\(|pushHistory|collectView/);
  const lim = run.slice(run.indexOf("if (limitHit && !perTarget.length)"), run.indexOf("applyYields(yieldRows)"));
  assert.match(lim, /pruneLastResult\(prevResult, \{ at: startedAt, targets, unread \}\)/);
  assert.match(lim, /deliver\(\{ settings, perTarget, table: \[\]/, "알림은 지금처럼 빈 결과로만");
  assert.doesNotMatch(lim, /pushHistory|pickEvents/);
});

test("12. [P3 재현] 같은 이름 다른 지역 A/B: 행정동 경계를 id로 연결해 B의 이전 줄이 A 지역을 쓰지 않음", () => {
  const a = { id: "a", name: "상가", url: "https://new.land.naver.com/offices?ms=gangnam" };
  const b = { id: "b", name: "상가", url: "https://new.land.naver.com/offices?ms=ilsan" };
  const prev = prevOf([a, b]);
  prev.sggById = { a: "11680", b: "41285" };
  prev.sggByWatch = { 상가: "11680" };
  const next = nextOf([a]);
  next.sggById = { a: "11680" };
  next.sggByWatch = { 상가: "11680" };
  const out = mergeLastResult(prev, next, { targets: [a, b], unread: new Map([["b", "error"]]), now: NOW });
  assert.deepEqual(out.sggById, { a: "11680", b: "41285" });
  const bRow = out.rowTargetIds.indexOf("b");
  assert.equal(rowSgg(out, bRow, "상가"), "41285", "B 줄은 B(일산) 경계");
  assert.equal(rowSgg(out, 0, "상가"), "11680", "A 줄은 A(강남) 경계");
  assert.equal(targetSgg(out, "b", "상가"), "41285");
  assert.deepEqual(sggList(out).sort(), ["11680", "41285"]);
});

test("13. [P3] 옛 결과(sggById 없음)는 이름으로 찾음 — 호환", () => {
  const legacy = { sggByWatch: { 역삼: "11680" } };
  assert.equal(rowSgg(legacy, 0, "역삼"), "11680");
  assert.equal(targetSgg(legacy, "x", "역삼"), "11680");
  assert.equal(targetSgg(null, "x", "역삼"), null);
  assert.equal(targetSgg({ sggById: {}, sggByWatch: { 역삼: "11680" } }, "x", "역삼"), null, "id 칸이 있으면 이름으로 추측하지 않음");
});

// ── 맥미니 재검수 잔여 P3: 통계 대체 분기 ──
import { statsHistory } from "../extension/lib/keepResult.js";
import { summarizeTable } from "../extension/lib/stats.js";

test("14. [잔여 P3] 통계: 기록이 있으면 그대로", () => {
  const h = [{ at: T0, groups: [] }];
  assert.equal(statsHistory(h, prevOf([tgt("a", "A")]), summarizeTable), h);
});

test("15. [잔여 P3] 통계: 기록이 비고 옛 결과(id 없음)면 기존처럼 마지막 결과로 대신 만듦", () => {
  const legacy = { at: T0, columns: COLUMNS, table: [row("A", "1", "https://new.land.naver.com/offices?ms=a")], perTarget: [{ name: "A", total: 1, complete: true }] };
  const list = statsHistory([], legacy, summarizeTable);
  assert.equal(list.length, 1);
  assert.deepEqual(list[0], summarizeTable(legacy.columns, legacy.table, legacy.at));
  assert.deepEqual(statsHistory([], { ...legacy, table: [] }, summarizeTable), []);
  assert.deepEqual(statsHistory(undefined, undefined, summarizeTable), []);
});

test("16. [잔여 P3 재현] 상한 0곳 직후 이전 회차 줄(stale)만 남은 새 결과는 이번 회차 통계로 합성하지 않음", () => {
  const a = tgt("a", "A");
  const staleOnly = pruneLastResult(prevOf([a]), { at: T1, targets: [a], unread: new Map([["a", "limit"]]), now: NOW });
  assert.equal(staleOnly.table.length, 1);
  assert.equal(staleOnly.perTarget[0].stale, true);
  let called = 0;
  assert.deepEqual(statsHistory([], staleOnly, (...x) => { called++; return summarizeTable(...x); }), []);
  assert.equal(called, 0);
  const src = readFileSync(new URL("../extension/background.js", import.meta.url), "utf8");
  assert.match(src, /const list = statsHistory\(history, lastResult, summarizeTable\);/);
});
