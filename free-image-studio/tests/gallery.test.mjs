// 작업 결과 갤러리 — 묶음별 보기·묶음 일괄 저장(플랜 docs/PLAN_20261125_GALLERY_SEND_OVERLAY.md A). 엔진·DB 없음.
import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { SINGLE_KEY, batchKeyOf, bulkTargets, groupByBatch } from "../src/lib/studio/gallery.ts";

const row = (id, title, at, phase = "done", extra = {}) => ({ requestId: id, title, prompt: "p", at, phase, inScope: true, jobId: phase === "done" ? `job-${id}` : undefined, actions: phase === "done" ? ["save", "again", "dismiss"] : ["cancel"], ...extra });
const sub = (id, tag) => ({ requestId: id, trackId: id, link: "L", title: "t", task: { prompt: "p" }, state: "accepted", at: 0, ...(tag ? { tag } : {}) });

test("묶음 표시 읽기 — batch:<번호>:<장>만, 나머지는 낱장", () => {
  assert.equal(batchKeyOf("batch:abc-123:key1"), "abc-123");
  assert.equal(batchKeyOf(undefined), SINGLE_KEY);
  assert.equal(batchKeyOf("again:x"), SINGLE_KEY);
  assert.equal(batchKeyOf("batch::k"), SINGLE_KEY);
});

test("묶음으로 나누기 — 최근 묶음부터, 묶음 안 순서 그대로, 낱장은 맨 뒤, 이름은 용도", () => {
  const rows = [
    row("a1", "실사·블로그 1번", 100),
    row("b1", "상품 소개 1번-1", 300),
    row("s1", "다시 만들기", 50),
    row("a2", "실사·블로그 2번", 101, "running"),
    row("b2", "상품 소개 1번-2", 301),
  ];
  const subs = [sub("a1", "batch:A:k1"), sub("a2", "batch:A:k2"), sub("b1", "batch:B:k1"), sub("b2", "batch:B:k2"), sub("s1")];
  const g = groupByBatch(rows, subs);
  assert.deepEqual(g.map((x) => x.key), ["B", "A", SINGLE_KEY]);
  assert.deepEqual(g.map((x) => x.label), ["상품 소개", "실사·블로그", "낱장"]);
  assert.deepEqual(g[1].rows.map((r) => r.requestId), ["a1", "a2"]);
  assert.equal(g[1].at, 100);
  assert.equal(g[1].counts.done, 1);
  assert.equal(g[1].counts.active, 1);
  assert.deepEqual(groupByBatch([], []), []);
});

test("일괄 저장 대상 — 완료·그림 있음·저장 가능·아직 저장 안 한 장만", () => {
  const rows = [row("x1", "a 1번", 1), row("x2", "a 2번", 2), row("x3", "a 3번", 3, "running"), row("x4", "a 4번", 4, "done", { jobId: undefined }), row("x5", "a 5번", 5, "done", { actions: ["dismiss"] })];
  const [g] = groupByBatch(rows, rows.map((r) => sub(r.requestId, `batch:Z:${r.requestId}`)));
  assert.deepEqual(bulkTargets(g, {}).map((r) => r.requestId), ["x1", "x2"]);
  assert.deepEqual(bulkTargets(g, { x1: { name: "a.png" } }).map((r) => r.requestId), ["x2"]);
});

test("화면 연결 — 묶음별 기본·전체 전환, 묶음 저장은 기존 중복 막기 저장을 한 장씩, 한 장 실패해도 계속", async () => {
  const s = await readFile(new URL("../src/components/studio/JobsScreen.tsx", import.meta.url), "utf8");
  assert.ok(s.includes('useState<"batch" | "all">("batch")'));
  assert.ok(s.includes("groupByBatch(rows, subs)") && s.includes("{rows.map(renderCard)}") && s.includes("{g.rows.map(renderCard)}"));
  assert.ok(s.includes("await saves.saveOnce(r, () => engine.fetchArt(jobId), write)"));
  assert.ok(/catch \{\s*fail\+\+;/.test(s), "한 장 실패로 멈추지 않는다");
  assert.ok(s.includes("disabled={!n || working.has(`__bulk__${g.key}`)}"), "저장할 장이 없거나 저장 중이면 버튼을 끈다");
});
