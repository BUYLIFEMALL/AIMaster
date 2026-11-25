import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { ACTIVE_PHASES, DONE_LIMIT, elapsedLabel, splitQueue, thumbTargets } from "../src/lib/studio/queueView.ts";

const row = (id, phase, at, seconds) => ({ requestId: id, title: id, prompt: "", at, phase, inScope: true, actions: [], result: seconds == null ? undefined : { seconds } });

test("대기열 나누기 — 대기·진행은 먼저 넣은 순, 끝난 작업은 최근 순·최대 100개", () => {
  const rows = [row("a", "queued", 30), row("b", "done", 10, 90), row("c", "running", 20), row("d", "failed", 40), row("e", "unknown", 5), row("f", "cancelled", 50)];
  const q = splitQueue(rows);
  assert.deepEqual(q.active.map((r) => r.requestId), ["e", "c", "a"]);
  assert.deepEqual(q.done.map((r) => r.requestId), ["f", "d", "b"]);
  assert.equal(q.doneTotal, 3);
  for (const p of ["sending", "unknown", "waiting", "queued", "running"]) assert.ok(ACTIVE_PHASES.includes(p), p);
  for (const p of ["done", "failed", "cancelled", "interrupted", "gone", "rejected"]) assert.ok(!ACTIVE_PHASES.includes(p), p);
  const many = Array.from({ length: 130 }, (_, i) => row(`x${i}`, "done", i));
  const m = splitQueue(many);
  assert.equal(m.done.length, DONE_LIMIT);
  assert.equal(m.doneTotal, 130);
  assert.equal(m.done[0].requestId, "x129");
});

test("걸린 시간 표시", () => {
  assert.equal(elapsedLabel(90), "걸린 시간 1분 30초");
  assert.equal(elapsedLabel(8.4), "걸린 시간 8초");
  assert.equal(elapsedLabel(undefined), "");
  assert.equal(elapsedLabel(-1), "");
});

test("화면 — 좌측 메뉴 「작업 대기열」, /queue는 갤러리와 같은 화면을 대기열 보기로, 버튼·기록은 공용", () => {
  const sb = readFileSync(new URL("../src/components/Sidebar.tsx", import.meta.url), "utf8");
  assert.match(sb, /href: "\/create"[^\n]*\n\s*\{ href: "\/queue", icon: "📋", label: "작업 대기열"/, "이미지 생성 바로 아래");
  const page = readFileSync(new URL("../src/app/(dashboard)/queue/page.tsx", import.meta.url), "utf8");
  assert.match(page, /await requireProgramAccess\(\)/, "권한 판정");
  assert.match(page, /<JobsScreen memberId=\{user\.id\} mode="queue" \/>/);
  const s = readFileSync(new URL("../src/components/studio/JobsScreen.tsx", import.meta.url), "utf8");
  assert.match(s, /mode = "gallery"/, "갤러리는 기본 그대로");
  assert.equal((s.match(/\{renderInfo\(r\)\}/g) || []).length, 2, "카드·줄이 같은 설명·버튼");
  assert.match(s, /queue\.active\.map\(renderRow\)/);
  assert.match(s, /queue\.done\.map\(renderRow\)/);
  assert.match(s, /\{mode === "gallery" && \(\s*<span role="group" aria-label="보기"/, "묶음/전체 보기는 갤러리에서만");
});

test("대기열 미리보기 — 끝난 106·성공 103·표시 완료 97이면 요청 97, 화면 밖·다른 엔진·이미 받은 것 0 (Master msg_77e0a4c56284·msg_69afa988f511)", () => {
  // 오래된 6개(화면 밖)는 모두 성공, 최근 100개 안에 실패 3개 → 성공 103, 표시 완료 97
  const rows = Array.from({ length: 106 }, (_, i) => ({ ...row(`r${i}`, [10, 50, 90].includes(i) ? "failed" : "done", i), jobId: `j${i}` }));
  assert.equal(rows.filter((r) => r.phase === "done").length, 103);
  const q = splitQueue(rows);
  assert.equal(q.doneTotal, 106);
  assert.equal(q.done.length, 100);
  const targets = thumbTargets(q.done, {});
  assert.equal(targets.length, 97, "표시 완료만");
  const hidden = new Set(rows.slice(0, 6).map((r) => r.requestId));
  assert.equal(targets.filter((r) => hidden.has(r.requestId)).length, 0, "화면 밖 0");
  // 다른 엔진 소속·jobId 없음·이미 받은 미리보기는 요청하지 않음(캐시 재사용)
  const other = q.done.map((r, i) => (i === 0 ? { ...r, inScope: false } : i === 1 ? { ...r, jobId: undefined } : r));
  const have = { [q.done[2].requestId]: "blob:x" };
  const skipped = [q.done[0], q.done[1], q.done[2]].filter((r) => r.phase === "done").length;
  assert.equal(thumbTargets(other, have).length, 97 - skipped);
  assert.equal(rows.length, 106, "기록은 그대로");
});

test("화면 — 대기열 모드만 미리보기 대상을 표시 범위로, 갤러리는 그대로", () => {
  const s = readFileSync(new URL("../src/components/studio/JobsScreen.tsx", import.meta.url), "utf8");
  assert.match(s, /const targets = mode === "queue" \? thumbTargets\(queue\.done, thumbs\) : rows;\s*for \(const r of targets\) \{\s*if \(r\.phase !== "done" \|\| !r\.jobId \|\| thumbs\[r\.requestId\] \|\| thumbLoading\.current\.has\(r\.requestId\)\) continue;/);
  assert.match(s, /\}, \[engine, rows, thumbs, mode, queue\.done\]\);/);
});
