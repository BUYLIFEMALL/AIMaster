// 보관함 게시 상태 확정 전 표시(v1.88, Master msg_30a8dd667a66) — 요약을 불러오는 중·실패일 때
// 이미 게시한 카드가 「게시 전 + 게시하기」로 보이지 않게 한다. 합성 데이터만.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { archiveStatusView, acceptSummaryResponse, cardStatus } from "../../src/lib/cardnews/projectStatus.ts";

const page = readFileSync(fileURLToPath(new URL("../../src/app/(dashboard)/cardnews/page.tsx", import.meta.url)), "utf8").replace(/\r\n/g, "\n");
const complete = { complete: true, readyAt: null };
const published = { scheduledCount: 0, nextScheduledAt: null, publishing: false, lastPublishedAt: "2026-12-07T03:40:00.000Z", lastPermalink: "https://example.invalid/p/1", latestOutcome: "published", lastFailedMessage: null };

test("요약 확정 전(불러오는 중): 이미 게시한 카드도 「게시 전」이 아니라 「상태 확인 중」, 상태 버튼 없음", () => {
  const before = cardStatus(complete, undefined); // 기록 없이 계산하면 게시 전으로 나오는 상황
  assert.equal(before.kind, "ready");
  const v = archiveStatusView("loading", before);
  assert.equal(v.kind, "checking");
  assert.equal(v.label, "상태 확인 중");
  assert.equal(v.actions, false);
});

test("요약 실패: 「상태 확인 실패」, 상태 버튼 없음", () => {
  const v = archiveStatusView("failed", cardStatus(complete, undefined));
  assert.equal(v.kind, "unknown");
  assert.equal(v.actions, false);
});

test("요약 확정(ready): 기존 상태·라벨 그대로, 상태 버튼 보임", () => {
  const st = cardStatus(complete, published);
  assert.equal(st.kind, "published");
  const v = archiveStatusView("ready", st);
  assert.equal(v.kind, st.kind);
  assert.equal(v.label, st.label);
  assert.equal(v.actions, true);
});

test("겹친 요청: 마지막 요청의 응답만 받고 늦게 온 옛 응답은 버림", () => {
  let latest = 0;
  const first = ++latest; // 처음 불러오기
  const second = ++latest; // 다시 불러오기
  assert.equal(acceptSummaryResponse(second, latest), true);
  assert.equal(acceptSummaryResponse(first, latest), false);
});

test("화면: 상태 버튼 다섯 종류가 모두 확정 뒤에만 보임, 편집·삭제는 항상", () => {
  for (const k of ['st.kind === "draft"', 'st.kind === "ready"', '(st.kind === "scheduled" || st.kind === "publishing")', 'st.kind === "failed"', 'st.kind === "published"']) {
    assert.ok(page.includes(`{view.actions && ${k} && (`), `확정 조건 없음: ${k}`);
  }
  assert.match(page, /onClick=\{\(\) => void open\(p\.id\)\} className=\{CARD_BTN_SUB\}>\s*편집/);
});

test("화면: 확정 전에는 상태 칩 숨김·거르기는 전체, 불러오는 중과 실패 안내 구분, 다시 불러오기", () => {
  assert.ok(page.includes('if (k !== "all" && summaryLoad !== "ready") return null;'));
  assert.ok(page.includes('const shownFilter: CardKind | "all" = summaryLoad === "ready" ? filter : "all";'));
  assert.ok(page.includes('summaryLoad === "loading" &&'));
  assert.ok(page.includes('summaryLoad === "failed" &&'));
  assert.match(page, /onClick=\{\(\) => void loadSummaries\(\(projects \?\? \[\]\)\.map\(\(p\) => p\.id\)\)\}[^>]*>다시 불러오기/);
});

test("불러오기: 응답을 기다린 뒤 마지막 요청인지 확인하고 나서야 상태를 바꿈", () => {
  const i = page.indexOf("const loadSummaries = useCallback");
  const body = page.slice(i, page.indexOf("const load = useCallback", i));
  const awaitAt = body.indexOf("await fetch(");
  const guardAt = body.indexOf("acceptSummaryResponse(seq, summarySeq.current)");
  const readyAt = body.indexOf('setSummaryLoad("ready")', awaitAt);
  assert.ok(awaitAt > 0 && guardAt > awaitAt && readyAt > guardAt, "확인 순서가 맞지 않음");
  assert.ok(body.includes('setSummaryLoad("loading")'));
});
