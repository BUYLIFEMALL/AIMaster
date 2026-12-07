// v1.38 상황판(첫 화면) — 순수 계산 함수와 화면 연결 원문 시험(무료, 외부 호출 없음)
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  stepProgress, nextStep, characterSheetCount, cutImageCount, ratioText, upcomingScheduled, weekPublishedCount, weekStartMs,
  latestFailure, recentPublished, schedulerTone, oneLine, updatedText, projectAccess, boardUpcoming, schedulerFix,
} from "../src/lib/boardMetrics.ts";

const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), "utf8");
const proj = (over = {}) => ({ title: "첫 화", synopsis: "줄거리", characters: [], scriptText: "", cuts: [], updatedAt: "2026-12-07T01:00:00.000Z", ...over });
const cut = (img, error) => ({ imageUrl: img ? "data:image/png;base64,x" : undefined, error });
const post = (over) => ({ id: Math.random().toString(36).slice(2), status: "published", scheduled_at: null, published_at: null, created_at: "2026-12-01T00:00:00.000Z", permalink: null, error_message: null, ...over });

test("작품 없음: 모든 단계 안 끝남, 다음 할 일은 STEP 1, 숫자는 지어내지 않고 「없음」", () => {
  const steps = stepProgress(proj({ characters: [{ characterSheetUrl: "s" }], cuts: [cut(true)] }), false);
  assert.deepEqual(steps.map((s) => s.done), [false, false, false, false], "저장 안 된 기본 예시 작품은 진행으로 세지 않음");
  assert.equal(nextStep(steps).id, "concept");
  assert.equal(characterSheetCount(proj({ characters: [{ characterSheetUrl: "s" }] }), false), null);
  assert.equal(cutImageCount(proj({ cuts: [cut(true)] }), false), null);
  assert.equal(ratioText(null, "캐릭터 없음"), "캐릭터 없음");
  assert.equal(ratioText(null, "컷 없음"), "컷 없음");
  assert.equal(updatedText(proj(), false, (s) => s), null);
  assert.equal(stepProgress(null, true)[0].done, false);
});

test("진행 단계 판정과 다음 할 일", () => {
  const p1 = proj({ characters: [{ characterSheetUrl: "a" }, {}] });
  let steps = stepProgress(p1, true);
  assert.deepEqual(steps.map((s) => s.done), [true, false, false, false]);
  assert.equal(nextStep(steps).id, "character");
  assert.equal(nextStep(stepProgress(proj({ title: " " }), true)).id, "concept", "빈 제목은 STEP 1 미완");
  steps = stepProgress(proj({ characters: [{ characterSheetUrl: "a" }], cuts: [cut(true), cut(false)] }), true);
  assert.deepEqual(steps.map((s) => s.done), [true, true, true, false]);
  assert.equal(nextStep(steps).id, "canvas");
  steps = stepProgress(proj({ characters: [{ characterSheetUrl: "a" }], cuts: [cut(true), cut(true)] }), true);
  assert.equal(nextStep(steps), null, "모두 끝나면 null(화면은 게시하러 가기)");
  // 캐릭터가 하나도 없으면 STEP 2 미완(앞 단계가 안 끝나도 뒤 단계는 각자 판정)
  steps = stepProgress(proj({ characters: [], cuts: [cut(true)] }), true);
  assert.deepEqual(steps.map((s) => s.done), [true, false, true, true]);
  assert.equal(nextStep(steps).id, "character");
});

test("캐릭터 시트·컷 그림 집계, 오류 컷은 그림이 없는 컷만", () => {
  assert.deepEqual(characterSheetCount(proj({ characters: [{ characterSheetUrl: "a" }, { characterSheetUrl: "" }, {}] }), true), { done: 1, total: 3 });
  assert.equal(characterSheetCount(proj({ characters: [] }), true), null);
  const c = cutImageCount(proj({ cuts: [cut(true), cut(false, "시간 초과"), cut(false), cut(true, "예전 오류")] }), true);
  assert.deepEqual(c, { done: 2, total: 4, errors: 1 });
  assert.equal(ratioText(c, "컷 없음"), "2 / 4");
  assert.equal(cutImageCount(proj({ cuts: [] }), true), null);
});

test("예약 대기: 가까운 순, 최대 5건, 다음 게시 시각, 다른 상태·시각 없는 줄은 제외", () => {
  const rows = [
    post({ status: "scheduled", scheduled_at: "2026-12-09T03:00:00.000Z" }),
    post({ status: "scheduled", scheduled_at: "2026-12-08T03:00:00.000Z" }),
    post({ status: "scheduled", scheduled_at: null }),
    post({ status: "published", scheduled_at: "2026-12-01T03:00:00.000Z" }),
    ...Array.from({ length: 5 }, (_, i) => post({ status: "scheduled", scheduled_at: `2026-12-2${i}T00:00:00.000Z` })),
  ];
  const u = upcomingScheduled(rows, 5, Date.parse("2026-12-07T00:00:00.000Z"));
  assert.equal(u.count, 7);
  assert.equal(u.nextAt, "2026-12-08T03:00:00.000Z");
  assert.equal(u.items.length, 5);
  assert.equal(u.items[1].scheduled_at, "2026-12-09T03:00:00.000Z");
  assert.deepEqual(upcomingScheduled([], 5), { count: 0, nextAt: null, items: [] });
  // 예약 시각이 이미 지난 줄은 뺀다(2026-12-07 보완)
  const late = upcomingScheduled(rows, 5, Date.parse("2026-12-08T12:00:00.000Z"));
  assert.equal(late.count, 6);
  assert.equal(late.nextAt, "2026-12-09T03:00:00.000Z");
});

test("최근 7일 게시 수: 한국 시간 6일 전 0시부터 지금까지 게시 완료만", () => {
  const now = Date.parse("2026-12-07T05:00:00.000Z"); // 한국 12월 7일 14시
  assert.equal(new Date(weekStartMs(now)).toISOString(), "2026-11-30T15:00:00.000Z"); // 한국 12월 1일 0시
  const rows = [
    post({ published_at: "2026-11-30T15:00:00.000Z" }),
    post({ published_at: "2026-11-30T14:59:59.000Z" }),
    post({ published_at: "2026-12-07T04:00:00.000Z" }),
    post({ status: "failed", published_at: "2026-12-06T00:00:00.000Z" }),
    post({ published_at: null }),
  ];
  assert.equal(weekPublishedCount(rows, now), 2);
  assert.equal(weekPublishedCount([], now), 0);
});

test("최근 실패 사유: 실패 중 가장 최근 한 건을 한 줄로, 없으면 null", () => {
  const rows = [
    post({ status: "failed", error_message: "옛 실패", created_at: "2026-12-01T00:00:00.000Z" }),
    post({ status: "failed", error_message: "토큰이 만료되었습니다.\n다시 연결해 주세요.", scheduled_at: "2026-12-05T00:00:00.000Z" }),
    post({ status: "failed", error_message: "", created_at: "2026-12-06T00:00:00.000Z" }),
    post({ status: "scheduled", error_message: "다시 시도 예정", scheduled_at: "2026-12-08T00:00:00.000Z" }),
  ];
  assert.equal(latestFailure(rows).reason, "토큰이 만료되었습니다. 다시 연결해 주세요.");
  assert.equal(latestFailure([post({})]), null);
  assert.equal(oneLine("가".repeat(100), 10), `${"가".repeat(9)}…`);
});

test("최근 게시: 게시 완료만 최신순 n건, 주소 없는 성공 기록도 남김(2026-12-07)", () => {
  const rows = [
    post({ published_at: "2026-12-01T00:00:00.000Z", permalink: "https://instagram.com/p/a" }),
    post({ published_at: "2026-12-03T00:00:00.000Z", permalink: "https://instagram.com/p/b" }),
    post({ published_at: "2026-12-04T00:00:00.000Z", permalink: null }),
    post({ status: "failed", published_at: "2026-12-05T00:00:00.000Z", permalink: "https://instagram.com/p/c" }),
  ];
  assert.deepEqual(recentPublished(rows, 3).map((p) => p.permalink), [null, "https://instagram.com/p/b", "https://instagram.com/p/a"]);
});

test("예약 실행 상태 → 좋음/고칠 것/확인 중", () => {
  for (const s of ["platform", "running", "idle"]) assert.equal(schedulerTone(s), "ok");
  for (const s of ["paused", "platform-off", "no-key"]) assert.equal(schedulerTone(s), "warn");
  assert.equal(schedulerTone(undefined), "wait");
});

test("화면 연결: 처음 화면은 상황판, 사이드바 대시보드 메인도 상황판, ?step=board 허용, 예약 요약 이동", () => {
  const ws = read("src/components/StudioWorkspace.tsx");
  assert.match(ws, /useState<ActiveTab>\("board"\)/);
  assert.match(ws, /\["board", "concept", "character", "script", "canvas", "guide"\]\.includes\(stepParam\)/);
  assert.match(ws, /activeTab === "board" && \(\s*<StatusBoard/);
  assert.doesNotMatch(ws, /ScheduledSummary|<InstaWeekPosts/, "예약 요약·7일 게시는 상황판으로 옮김");
  const sb = read("src/components/Sidebar.tsx");
  assert.match(sb, /export type ActiveTab = "board" \|/);
  assert.equal((sb.match(/onSelectTab\("board"\)/g) || []).length, 2, "로고와 「대시보드 메인」");
  const board = read("src/components/StatusBoard.tsx");
  for (const url of ["/api/user/key", "/api/instagram", "/api/instagram/scheduler", "/api/instagram/board"]) {
    assert.ok(board.includes(`"${url}"`), url);
  }
  assert.match(board, /새 웹툰 시작하기/);
  assert.match(read("src/lib/storage.ts"), /export function hasStoredProject\(\): boolean/);
  assert.match(read("src/components/GuideSection.tsx"), /data-guide-board/);
});

// ── 2026-12-07 보완(Master msg_9fee4afe5dbb·msg_48a4819592da) ──
const A = "11111111-1111-4111-8111-111111111111";
const B = "22222222-2222-4222-8222-222222222222";

test("계정 범위: 내 작품만 제목·시각, 다른 회원·소유 표시 없음·계정 미확인은 중립", () => {
  assert.equal(projectAccess({ stored: true, corrupt: false, owner: A }, A), "mine");
  assert.equal(projectAccess({ stored: true, corrupt: false, owner: A }, B), "other", "계정 A 작품을 계정 B가 열면");
  assert.equal(projectAccess({ stored: true, corrupt: false, owner: null }, B), "unverified", "소유 표시 없는 옛 저장값");
  assert.equal(projectAccess({ stored: true, corrupt: false, owner: A }, null), "unverified", "계정 미확인·무효화");
  assert.equal(projectAccess({ stored: false, corrupt: false, owner: null }, A), "none");
  assert.equal(projectAccess({ stored: true, corrupt: true, owner: null }, A), "corrupt");
  assert.equal(projectAccess(null, A), "none");
  // 내 것이 아니면 진행·숫자·시각 모두 「저장 안 됨」처럼 계산(화면은 중립 문구)
  const p = proj({ characters: [{ characterSheetUrl: "s" }], cuts: [cut(true)] });
  const mine = projectAccess({ stored: true, corrupt: false, owner: A }, B) === "mine";
  assert.equal(characterSheetCount(p, mine), null);
  assert.equal(updatedText(p, mine, (x) => x), null);
});

test("깨진·옛 형식 값에서도 계산이 멈추지 않음", () => {
  const bad = { title: 3, characters: "x", cuts: { a: 1 } };
  assert.deepEqual(stepProgress(bad, true).map((s) => s.done), [false, false, false, false]);
  assert.equal(characterSheetCount(bad, true), null);
  assert.equal(cutImageCount(bad, true), null);
  assert.deepEqual(stepProgress(proj({ characters: [null, 5], cuts: [null] }), true).map((s) => s.done), [true, false, false, false]);
});

test("서버 예약 구역 맞추기: 30건 밖 예약도 서버 전체 수 그대로, 화면을 연 뒤 지난 줄은 빼고 수도 줄임, 못 받으면 null", () => {
  const now = Date.parse("2026-12-07T00:00:00.000Z");
  const items = [1, 2, 3, 4, 5].map((d) => post({ status: "scheduled", scheduled_at: `2026-12-1${d}T00:00:00.000Z` }));
  const u = boardUpcoming({ count: 41, items }, 5, now);
  assert.equal(u.count, 41, "게시 기록 최신 30건 밖의 예약까지 정확히(서버 count)");
  assert.equal(u.items.length, 5);
  assert.equal(u.nextAt, "2026-12-11T00:00:00.000Z");
  const later = boardUpcoming({ count: 41, items }, 5, Date.parse("2026-12-12T12:00:00.000Z"));
  assert.equal(later.count, 39);
  assert.equal(later.nextAt, "2026-12-13T00:00:00.000Z");
  assert.equal(boardUpcoming(null), null);
  assert.equal(boardUpcoming(undefined), null);
});

test("최근 실패: updated_at(마지막 변경) 최신순이 우선", () => {
  const rows = [
    post({ status: "failed", error_message: "예약 시각 늦음", scheduled_at: "2026-12-06T00:00:00.000Z", updated_at: "2026-12-01T00:00:00.000Z" }),
    post({ status: "failed", error_message: "방금 실패", scheduled_at: "2026-11-20T00:00:00.000Z", updated_at: "2026-12-06T10:00:00.000Z" }),
  ];
  assert.equal(latestFailure(rows).reason, "방금 실패");
});

test("예약 실행 버튼: 재개해도 게시되지 않는 상태는 설정 안내", () => {
  assert.deepEqual(schedulerFix({ state: "paused", mode: "vercel", platformAvailable: true, hasKey: false }), { kind: "resume" });
  assert.deepEqual(schedulerFix({ state: "paused", mode: "cronjob", platformAvailable: true, hasKey: true }), { kind: "resume" });
  assert.equal(schedulerFix({ state: "paused", mode: "cronjob", platformAvailable: true, hasKey: false }).kind, "settings", "키 없음");
  assert.equal(schedulerFix({ state: "paused", mode: "vercel", platformAvailable: false }).kind, "settings", "사이트 호출 꺼짐");
  assert.equal(schedulerFix({ state: "no-key", mode: "cronjob", hasKey: false }).kind, "settings");
  assert.equal(schedulerFix({ state: "platform-off", mode: "vercel", platformAvailable: false }).kind, "settings");
  for (const st of ["platform", "running", "idle"]) assert.equal(schedulerFix({ state: st, mode: "vercel", platformAvailable: true }), null);
  assert.equal(schedulerFix(null), null);
});

test("화면 연결(보완): 7일 GET 한 번·공용 사본 미사용·완료 버튼은 게시 칸·포커스·aria-current·준비 상태 다시 읽기", () => {
  const board = read("src/components/StatusBoard.tsx");
  assert.doesNotMatch(board, /\/api\/instagram\/posts/, "상황판은 공용 게시 기록 라우트를 부르지 않음");
  assert.doesNotMatch(board, /<InstaWeekPosts/, "스스로 ?week=1을 다시 부르는 공용 사본은 상황판에서 쓰지 않음");
  assert.equal((board.match(/getJson\("\/api\/instagram\/board"/g) || []).length, 1);
  assert.match(board, /<WeekReplyPanel /);
  assert.match(board, /next \? onGoToStep\(next\.id\) : onOpenSchedule\(\)/);
  assert.match(board, /data-board-nolink/);
  assert.match(board, /const failureError = board === null \|\| \(board !== undefined && !board\.failure\?\.ok\);/, "실패 없음(null)을 오류로 보이지 않음");
  assert.match(board, /addEventListener\("focus"/);
  assert.match(board, /\[loadReady, refreshKey\]/);
  const ws = read("src/components/StudioWorkspace.tsx");
  assert.match(ws, /focusTarget\("insta-publish"\)/);
  assert.match(ws, /focusTarget\("studio-main"\)/);
  assert.match(ws, /id="studio-main" tabIndex=\{-1\}/);
  assert.match(ws, /setReadyRefresh\(\(n\) => n \+ 1\)/);
  assert.match(ws, /queueMicrotask\(\(\) => setProjectMeta\(readStoredProjectMeta\(\)\)\)/);
  assert.match(ws, /window\.confirm\(/, "저장값 삭제는 회원 확인 뒤에만");
  const sb = read("src/components/Sidebar.tsx");
  assert.equal((sb.match(/aria-current=/g) || []).length, 3);
  assert.match(read("src/components/InstagramPublishPanel.tsx"), /id="insta-publish"/);
});
