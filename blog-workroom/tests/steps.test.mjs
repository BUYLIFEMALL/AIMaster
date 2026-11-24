// 2026-11-24 (CC-BLOG-01, IMP-03): 각 단계 화면 위 「n/8 · 다음 단계 →」 막대 — 좌측 메뉴와 같은 단계 목록에서 계산한다.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { STEPS, stepNav } from "../src/lib/steps.ts";

test("eight steps in the sidebar order", () => {
  assert.deepEqual(STEPS.map((s) => s.href), ["/style", "/keywords", "/trends", "/benchmark", "/research", "/write", "/review", "/images"]);
});

test("middle step has previous and next", () => {
  const n = stepNav("/trends");
  assert.equal(n.index, 2);
  assert.equal(n.total, 8);
  assert.equal(n.current.name, "트렌드 관측");
  assert.equal(n.prev.href, "/keywords");
  assert.equal(n.next.href, "/benchmark");
});

test("first and last steps", () => {
  assert.equal(stepNav("/style").prev, null);
  assert.equal(stepNav("/images").next, null);
  assert.equal(stepNav("/images").prev.href, "/review");
});

test("sub paths count, look-alike paths do not", () => {
  assert.equal(stepNav("/write/abc").current.href, "/write");
  assert.equal(stepNav("/writer"), null);
  assert.equal(stepNav("/settings"), null);
  assert.equal(stepNav("/guide"), null);
  assert.equal(stepNav(""), null);
});

test("sidebar and shell use the shared step list", () => {
  const sidebar = fs.readFileSync(new URL("../src/components/layout/Sidebar.tsx", import.meta.url), "utf8");
  const shell = fs.readFileSync(new URL("../src/components/layout/Shell.tsx", import.meta.url), "utf8");
  assert.match(sidebar, /from "@\/lib\/steps"/);
  assert.doesNotMatch(sidebar, /href: "\/style"/);
  assert.match(shell, /stepNav\(pathname\)/);
});
