// 매일 같은 시각 묶음 예약(쓰레드, A안) — 2026-11-24, CC-SNS-01. 무료 시험(실제 게시·DB 0).
// ★ 알 수 없는 것: 운영 DB 실제 저장·실제 예약 실행(배포 뒤 실제 묶음 시험 2일 × 쓰레드).
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { register } from "node:module";

register("data:text/javascript," + encodeURIComponent(`export async function resolve(s, c, n) {
  try { return await n(s, c); } catch (e) { if (s.startsWith(".")) return n(s + ".ts", c); throw e; }
}`));
const D = await import("../src/lib/dailySchedule.ts");
const read = (p) => readFileSync(new URL(`../src/${p}`, import.meta.url), "utf8");
const NOW = Date.parse("2026-11-24T06:00:00Z"); // 한국 15:00

test("날짜 계산: 한국 시간 기준 매일 같은 시각, 하루씩", () => {
  const r = D.dailySlots("2026-11-25", "09:00", 3, NOW);
  assert.equal(r.ok, true);
  assert.deepEqual(r.slots, ["2026-11-25T00:00:00.000Z", "2026-11-26T00:00:00.000Z", "2026-11-27T00:00:00.000Z"]);
  // 자정 넘김·월 넘김
  const m = D.dailySlots("2026-11-29", "23:30", 3, NOW);
  assert.deepEqual(m.slots, ["2026-11-29T14:30:00.000Z", "2026-11-30T14:30:00.000Z", "2026-12-01T14:30:00.000Z"]);
});

test("규칙: 최대 14일, 첫 예약 10분 뒤 이후, 마지막 60일 안, 형식·없는 날짜 거절", () => {
  assert.equal(D.DAILY_MAX_DAYS, 14);
  assert.equal(D.dailySlots("2026-11-25", "09:00", 14, NOW).ok, true);
  assert.match(D.dailySlots("2026-11-25", "09:00", 15, NOW).error, /1~14일/);
  assert.match(D.dailySlots("2026-11-25", "09:00", 0, NOW).error, /1~14일/);
  assert.match(D.dailySlots("2026-11-24", "15:05", 1, NOW).error, /10분 뒤/);
  assert.equal(D.dailySlots("2026-11-24", "15:11", 1, NOW).ok, true);
  assert.match(D.dailySlots("2027-01-20", "09:00", 5, NOW).error, /60일 안/);
  assert.match(D.dailySlots("2026-02-30", "09:00", 1, NOW).error, /날짜/);
  assert.match(D.dailySlots("2026/11/25", "09:00", 1, NOW).error, /시작 날짜/);
  assert.match(D.dailySlots("2026-11-25", "9:00", 1, NOW).error, /시각/);
});

test("게시물마다 다른 글: 사진의 저장된 첫 캡션, 없으면 빈 글, 500자(이모지 바이트)로 자름", () => {
  assert.equal(D.photoCaption(["  첫 글 ", "둘째"]), "첫 글");
  assert.equal(D.photoCaption(["", "  ", "셋째"]), "셋째");
  assert.equal(D.photoCaption(undefined), "");
  const long = "가".repeat(600);
  assert.equal(D.fitThreadsText(long).length, 500);
  const emoji = "😀".repeat(200); // 이모지 하나 = 4바이트로 셈 → 125개까지
  assert.equal([...D.fitThreadsText(emoji)].length, 125);
  assert.equal(D.dailyItemOk({ path: "u/a.jpg", text: "글" }), true);
  assert.equal(D.dailyItemOk({ path: "u/a.jpg", text: "  " }), false);
  assert.equal(D.dailyItemOk({ path: "", text: "글" }), false);
  assert.equal(D.dailyItemOk({ path: "u/a.jpg", text: "가".repeat(501) }), false);
});

test("서버 묶음 예약: 전부 검사 → 한 번의 insert(모두 아니면 0), 실패면 올린 사진 모두 삭제, 시각 순서·한도·연결 확인", () => {
  const s = read("lib/platformSchedule.ts");
  const fn = s.slice(s.indexOf("export async function scheduleDailyThreads"), s.indexOf("export const CANCELABLE_PLATFORMS"));
  assert.match(fn, /items\.length > DAILY_MAX_DAYS \|\| slots\.length !== items\.length/);
  assert.match(fn, /new Set\(media\)\.size !== media\.length/);
  assert.match(fn, /validateScheduleTime\(slot\)/);
  assert.match(fn, /when\.at\.getTime\(\) <= times\[times\.length - 1\]\.getTime\(\)/);
  assert.match(fn, /\(count \?\? 0\) \+ items\.length > MAX_PENDING_PER_USER/);
  assert.match(fn, /\.insert\(valid\)\.select\("id, scheduled_at"\)/);
  assert.equal((fn.match(/\.insert\(/g) || []).length, 1, "insert는 한 번");
  assert.match(fn, /예약을 모두 취소했습니다/);
  assert.match(read("app/api/platform-posts/route.ts"), /b\?\.action === "schedule_daily"/);
});

test("화면: 쓰레드 칸에 붙고, AI 글은 누를 때만(글 없는 사진만), 10장씩 나눠 올리기, 확인 체크", () => {
  const ui = read("components/DailyThreadsSchedule.tsx");
  assert.match(ui, /async function makeMissing\(\)/);
  assert.match(ui, /for \(let i = 0; i < missing\.length; i\+\+\)/);
  assert.match(ui, /i \+= MAX_INSTA_PHOTOS/);
  assert.match(ui, /action: "schedule_daily", items, slots: plan\.slots/);
  assert.match(ui, /const canSubmit = !!chosen\.length && !!plan\?\.ok && !missing\.length && !tooLong && confirmed && !busy;/);
  assert.match(read("components/ThreadsPublishPanel.tsx"), /<DailyThreadsSchedule[\s\S]*caption: h\.captions\?\.\[0\] \?\? ""/);
});
