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
  // 2026-11-24 인스타 피드 확장 뒤: 공통 검사 checkDailyBatch + 플랫폼별 함수(같은 구간을 함께 본다)
  const fn = s.slice(s.indexOf("async function checkDailyBatch"), s.indexOf("export const CANCELABLE_PLATFORMS"));
  const threadsFn = s.slice(s.indexOf("export async function scheduleDailyThreads"), s.indexOf("export const CANCELABLE_PLATFORMS"));
  assert.match(threadsFn, /checkDailyBatch\(userId, body, "threads"\)/);
  assert.match(fn, /items\.length > DAILY_MAX_DAYS \|\| slots\.length !== items\.length/);
  assert.match(fn, /new Set\(media\)\.size !== media\.length/);
  assert.match(fn, /validateScheduleTime\(slot\)/);
  assert.match(fn, /when\.at\.getTime\(\) <= times\[times\.length - 1\]\.getTime\(\)/);
  assert.match(fn, /\(count \?\? 0\) \+ items\.length > MAX_PENDING_PER_USER/);
  assert.match(fn, /\.insert\(valid\)\.select\("id, scheduled_at"\)/);
  assert.equal((threadsFn.match(/\.insert\(/g) || []).length, 1, "insert는 한 번");
  assert.match(fn, /예약을 모두 취소했습니다/);
  assert.match(read("app/api/platform-posts/route.ts"), /b\?\.action === "schedule_daily"/);
});

test("화면: 쓰레드 칸에 붙고, AI 글은 누를 때만(글 없는 사진만), 10장씩 나눠 올리기, 확인 체크", () => {
  const ui = read("components/DailyThreadsSchedule.tsx");
  assert.match(ui, /async function makeMissing\(\)/);
  assert.match(ui, /for \(let i = 0; i < missing\.length; i\+\+\)/);
  assert.match(ui, /i \+= MAX_INSTA_PHOTOS/);
  assert.match(ui, /action: "schedule_daily", platform, items, slots: plan\.slots/);
  assert.match(ui, /const canSubmit = !!chosen\.length && !!plan\?\.ok && !missing\.length && !tooLong && confirmed && !busy;/);
  assert.match(read("components/ThreadsPublishPanel.tsx"), /<DailyThreadsSchedule[\s\S]*caption: h\.captions\?\.\[0\] \?\? ""/);
});

test("인스타 피드 확장: 글 상한 2200자(글자 수), 쓰레드는 500(이모지 바이트), 플랫폼별 자르기·검사", () => {
  assert.deepEqual([...D.DAILY_PLATFORMS], ["threads", "insta"]);
  assert.equal(D.dailyTextMax("insta"), 2200); assert.equal(D.dailyTextMax("threads"), 500);
  assert.equal(D.fitDailyText("insta", "가".repeat(2500)).length, 2200);
  assert.equal(D.fitDailyText("threads", "가".repeat(2500)).length, 500);
  assert.equal(D.dailyItemOk({ path: "u/a.jpg", text: "가".repeat(1000) }, "insta"), true);
  assert.equal(D.dailyItemOk({ path: "u/a.jpg", text: "가".repeat(1000) }, "threads"), false);
  assert.equal(D.dailyItemOk({ path: "u/a.jpg", text: "가".repeat(2201) }, "insta"), false);
});

test("서버: 묶음 입구가 platform insta면 인스타 피드, 공통 검사 재사용, 공용 사본 라우트는 그대로(같은 표·같은 행 모양 한 번 insert)", () => {
  const s = read("lib/platformSchedule.ts");
  assert.match(s, /return body\.platform === "insta" \? scheduleDailyInsta\(userId, body\) : scheduleDailyThreads\(userId, body\);/);
  const fn = s.slice(s.indexOf("export async function scheduleDailyInsta"), s.indexOf("export async function scheduleDailyThreads"));
  assert.match(fn, /checkDailyBatch\(userId, body, "insta"\)/);
  assert.match(fn, /\.from\(INSTA_POSTS_TABLE\)\.insert\(rows\)\.select\("id, scheduled_at"\)/);
  assert.equal((fn.match(/\.insert\(/g) || []).length, 1);
  assert.match(fn, /image_paths: \[String\(i\.path\)\], page_count: 1, caption,/);
  assert.match(fn, /\(count \?\? 0\) \+ items\.length > MAX_PENDING_PER_USER/);
  assert.match(read("app/api/platform-posts/route.ts"), /await scheduleDaily\(access\.user\.id, b\)/);
  const ui = read("components/DailyThreadsSchedule.tsx");
  assert.match(ui, /action: "schedule_daily", platform, items, slots: plan\.slots/);
  assert.match(ui, /data-daily-platform=\{k\}/);
});

// ── 매일 예약 릴스(2026-11-29, CC-SNS-01, Master msg_855bf39d9819) — 실제 예약·발행·저장소 0, 가짜 저장소로만 ──
const U = "4a82ff77-97f7-474d-866e-8e9431858ed3";
const V = ["11111111-1111-4111-8111-111111111111", "22222222-2222-4222-8222-222222222222", "33333333-3333-4333-8333-333333333333"];
const reelItems = (ids) => ids.map((videoId, i) => ({ videoId, text: `릴스 ${i + 1}일째` }));

test("릴스 검사: 1~14일·시각 수 일치·영상 번호·글 1~2200자·같은 영상 두 번 금지", () => {
  const slots = D.dailySlots("2026-11-25", "09:00", 3, NOW).slots;
  assert.equal(D.checkDailyReels(reelItems(V), slots), null);
  assert.match(D.checkDailyReels([], []), /1~14일/);
  assert.match(D.checkDailyReels(reelItems(V), slots.slice(0, 2)), /1~14일/);   // 시각 수 불일치
  const many = Array.from({ length: 15 }, (_, i) => `${String(i).padStart(8, "0")}-0000-4000-8000-000000000000`);
  assert.match(D.checkDailyReels(reelItems(many), Array(15).fill(slots[0])), /1~14일/);
  assert.match(D.checkDailyReels([{ videoId: "../x", text: "a" }], [slots[0]]), /올바르지 않습니다/);   // 경로 조작
  assert.match(D.checkDailyReels([{ videoId: V[0], text: "  " }], [slots[0]]), /올바르지 않습니다/);
  assert.match(D.checkDailyReels([{ videoId: V[0], text: "가".repeat(2201) }], [slots[0]]), /올바르지 않습니다/);
  assert.equal(D.checkDailyReels([{ videoId: V[0], text: "가".repeat(2200) }], [slots[0]]), null);
  assert.match(D.checkDailyReels(reelItems([V[0], V[1], V[0]]), slots), /같은 영상을 두 번/);   // 중복 방지
});

test("릴스 슬롯: 고른 순서대로 하루 하나씩 같은 시각(기존 dailySlots 그대로)", () => {
  const r = D.dailySlots("2026-11-25", "21:00", 3, NOW);
  assert.deepEqual(r.slots, ["2026-11-25T12:00:00.000Z", "2026-11-26T12:00:00.000Z", "2026-11-27T12:00:00.000Z"]);
});

function fakeStorage({ failAt = -1 } = {}) {
  const st = { copied: [], removed: [], ids: 0 };
  const deps = {
    newId: () => `${String(++st.ids).padStart(8, "c")}-0000-4000-8000-000000000000`,
    copy: async (from, to) => { if (st.copied.length === failAt) return false; st.copied.push({ from, to }); return true; },
    remove: async (paths) => { st.removed.push(...paths); return []; },
  };
  return { st, deps };
}

test("사본 만들기: 원본은 회원 보관함 영상, 사본은 기존 릴스 예약 경로 모양 — 고른 순서 그대로", async () => {
  const { st, deps } = fakeStorage();
  const res = await D.makeReelCopies(U, V, deps);
  assert.equal(res.ok, true);
  const out = res.copies;
  assert.equal(out.length, 3);
  assert.deepEqual(st.copied.map((c) => c.from), V.map((v) => `${U}/videos/${v}.mp4`));
  for (const p of out) assert.match(p, new RegExp(`^${U}/influencer-insta/[^/]+/reel\\.mp4$`));
  assert.deepEqual(out, st.copied.map((c) => c.to));
  assert.deepEqual(st.removed, []);
  assert.equal(D.reelCopyPath(U, V[0]), `${U}/influencer-insta/${V[0]}/reel.mp4`);
});

test("사본 실패: 중간에 하나라도 못 만들면 만든 사본만 모두 지우고 0건(원본 영상은 지우지 않음)", async () => {
  const { st, deps } = fakeStorage({ failAt: 2 });
  const out = await D.makeReelCopies(U, V, deps);
  assert.deepEqual(out, { ok: false, leftover: [] });
  assert.equal(st.copied.length, 2);
  assert.deepEqual(st.removed, st.copied.map((c) => c.to));
  assert.equal(st.removed.some((p) => p.includes("/videos/")), false);
  const t = fakeStorage();
  t.deps.copy = async () => { throw new Error("network"); };
  assert.deepEqual(await D.makeReelCopies(U, V, t.deps), { ok: false, leftover: [] });   // 만든 사본 0 → 지울 것 0
});

// ── 사본 정리 실패 드러내기(Master msg_176d33f8c4bb) — 실삭제 0, 가짜 저장소 ──
test("정리 실패를 호출자에 드러냄: 지우기가 남긴 경로·예외면 leftover로 돌려준다", async () => {
  const a = fakeStorage({ failAt: 2 });
  a.deps.remove = async (paths) => paths.slice(1);          // 원격에서 일부만 지워짐
  const ra = await D.makeReelCopies(U, V, a.deps);
  assert.equal(ra.ok, false);
  assert.deepEqual(ra.leftover, [a.st.copied[1].to]);
  const b = fakeStorage({ failAt: 2 });
  b.deps.remove = async () => { throw new Error("storage down"); };
  const rb = await D.makeReelCopies(U, V, b.deps);
  assert.deepEqual(rb.leftover, b.st.copied.map((c) => c.to));   // 예외 → 만든 사본 전부 남은 것으로
});

test("결과의 실제 확인: 오류·예외·응답 없음은 전부 남음, 응답 목록에 있는 것만 지운 것으로", () => {
  const asked = [D.reelCopyPath(U, V[0]), D.reelCopyPath(U, V[1])];
  assert.deepEqual(D.leftoverAfterRemove(asked, "threw"), asked);
  assert.deepEqual(D.leftoverAfterRemove(asked, { error: { message: "x" }, data: null }), asked);
  assert.deepEqual(D.leftoverAfterRemove(asked, { data: null }), asked);              // 결과 확인 불가 → 남은 것으로
  assert.deepEqual(D.leftoverAfterRemove(asked, { data: [{ name: asked[0] }] }), [asked[1]]);   // 일부만
  assert.deepEqual(D.leftoverAfterRemove(asked, { data: asked.map((name) => ({ name })) }), []);
  assert.deepEqual(D.leftoverAfterRemove(asked, { data: [{ name: "other" }] }), asked);   // 이름 형식이 달라도 덜 세지 않음
});

test("원본·다른 회원 삭제 차단: 이 회원 게시용 사본 모양만 지우기에 넘긴다", () => {
  const OTHER = "99999999-9999-4999-8999-999999999999";
  const mine = D.reelCopyPath(U, V[0]);
  const input = [mine, `${U}/videos/${V[1]}.mp4`, D.reelCopyPath(OTHER, V[2]), `${U}/influencer-insta/../videos/${V[1]}.mp4`, `${U}/influencer-insta/${V[2]}/01.jpg`, null, 42];
  assert.deepEqual(D.onlyReelCopies(U, input), [mine]);
  const s = read("lib/platformSchedule.ts");
  const fn = s.slice(s.indexOf("async function removeReelCopiesStrict"), s.indexOf("async function recordCleanupPending"));
  assert.match(fn, /const asked = onlyReelCopies\(userId, paths\);/);
  assert.match(fn, /createAdminClient\(\)\.storage\.from\(INSTA_BUCKET\)\.remove\(asked\)/);   // 게시용 버킷 고정
  assert.doesNotMatch(fn, /VIDEO_BUCKET/);
});

test("기록까지 실패하면 재정리를 장담하지 않음 — 안내 문구가 기록 여부로 갈린다", () => {
  assert.equal(D.cleanupNotice(0, false), "");
  const yes = D.cleanupNotice(2, true);
  assert.match(yes, /2개는 정리 대상으로 기록해 두었습니다/);
  assert.match(yes, /지워지지 않을 수 있습니다/);   // v3: 30일 정리는 회원·조회 조건에 따른 대상 기록일 뿐, 삭제 보장 아님
  assert.doesNotMatch(yes, /다시 지웁니다/);
  assert.doesNotMatch(D.CLEANUP_RECORD_ERROR, /다시 지움/);
  assert.match(D.CLEANUP_RECORD_ERROR, /정리 대상 기록/);
  const no = D.cleanupNotice(2, false);
  assert.match(no, /기록도 남기지 못했습니다\. 관리자에게 알려 주세요/);
  assert.doesNotMatch(no, /다시 지웁니다/);
  const s = read("lib/platformSchedule.ts");
  const rec = s.slice(s.indexOf("async function recordCleanupPending"), s.indexOf("function withCleanup"));
  assert.match(rec, /if \(!left\.length\) return true;/);
  assert.match(rec, /status: "failed", error: CLEANUP_RECORD_ERROR/);
  assert.match(rec, /insert\(\{ \.\.\.row, media_paths: \[\.\.\.left\] \}\)/);
  assert.match(rec, /console\.error\("\[daily-reels\] cleanup record failed", \{ userId, pending: left\.length \}\);/);   // 경로 문자열은 로그에 없음
  const wc = s.slice(s.indexOf("function withCleanup"));
  assert.match(wc, /cleanupNotice\(left\.length, recorded\)/);
  assert.match(wc, /cleanupPending: left\.length, cleanupRecorded: recorded/);
});

test("재시도 추적 조건: 남은 사본은 failed·canceled 줄의 media_paths로 남아 30일 정리 대상, 예약·게시 중은 대상 아님", async () => {
  const P = await import("../src/lib/platformPosts.ts");
  const old = "2026-10-01T00:00:00.000Z";
  const now = Date.parse("2026-11-29T00:00:00Z");
  const row = (status) => ({ platform: "reels", status, media_paths: [D.reelCopyPath(U, V[0])], created_at: old, published_at: null, scheduled_at: null });
  assert.equal(P.postRowExpired(row("failed"), now), true);
  assert.equal(P.postRowExpired(row("canceled"), now), true);
  assert.equal(P.postRowExpired(row("scheduled"), now), false);
  assert.equal(P.postRowExpired(row("publishing"), now), false);
  assert.equal(P.postRowExpired({ ...row("failed"), created_at: "2026-11-20T00:00:00.000Z" }, now), false);   // 30일 전엔 아직
  assert.equal(P.shouldCleanup("exempt"), false);    // 경계: 보관 열외 회원은 정리 안 함
  assert.equal(P.shouldCleanup("unknown"), false);   // 경계: 열외 확인 실패면 정리 안 함
  // cron 실패: 취소가 확인된 줄의 사본만 지우고, 실제로 지워진 줄만 media_paths를 비운다(v3)
  const s = read("lib/platformSchedule.ts");
  const fn = s.slice(s.indexOf("export async function scheduleDailyReels"), s.indexOf("async function removeReelCopiesStrict"));
  assert.match(fn, /const split = splitCronFailRows\(saved, canceled\);/);
  assert.match(fn, /removeReelCopiesStrict\(userId, split\.removePaths\)/);
  assert.match(fn, /clearableRows\(saved, split\.canceledIds, left\)/);
  assert.match(fn, /update\(\{ media_paths: \[\] \}\)\.in\("id", clearedIds\)\.eq\("user_id", userId\)\.eq\("status", "canceled"\)/);
  assert.doesNotMatch(fn, /removeImages\(/, "릴스 실패 정리는 공용 removeImages(실패 숨김)를 쓰지 않는다");
});

// 등록 뒤 한 건씩 취소 — 서버의 취소(cancelPlatformPost)가 하는 일을 가짜 표로 재현: 본인·예약 상태·쓰레드/릴스만, 그 행의 사본만 지운다
test("등록 후 각 예약 취소: 한 건씩 취소되고 그 건의 게시용 사본만 지워지며 원본·다른 예약은 그대로", async () => {
  const { deps } = fakeStorage();
  const copies = (await D.makeReelCopies(U, V, deps)).copies;
  const slots = D.dailySlots("2026-11-25", "09:00", 3, NOW).slots;
  const rows = copies.map((p, i) => ({ id: `r${i}`, user_id: U, platform: "reels", status: "scheduled", media_paths: [p], scheduled_at: slots[i] }));
  const removed = [];
  const cancel = (userId, id) => {
    const row = rows.find((r) => r.id === id && r.user_id === userId && r.status === "scheduled" && ["threads", "reels"].includes(r.platform));
    if (!row) return { status: 404 };
    row.status = "canceled";
    removed.push(...row.media_paths);
    return { status: 200 };
  };
  assert.equal(cancel("someone-else", "r1").status, 404);       // 다른 회원은 취소 못 함
  assert.equal(cancel(U, "r1").status, 200);
  assert.deepEqual(rows.map((r) => r.status), ["scheduled", "canceled", "scheduled"]);
  assert.equal(cancel(U, "r1").status, 404);                    // 두 번 취소 안 됨
  assert.equal(cancel(U, "r0").status, 200);
  assert.equal(cancel(U, "r2").status, 200);
  assert.deepEqual([...removed].sort(), [...copies].sort());
  assert.equal(removed.some((p) => p.includes("/videos/")), false);
  // 실제 취소 함수가 같은 조건·같은 지우기를 쓰는지 글자로 확인
  const s = read("lib/platformSchedule.ts");
  const fn = s.slice(s.indexOf("export async function cancelPlatformPost"), s.indexOf("async function publishRow"));
  assert.match(fn, /\.eq\("id", id\)\.eq\("user_id", userId\)\.eq\("status", "scheduled"\)\.in\("platform", CANCELABLE_PLATFORMS\)/);
  assert.match(fn, /await removeImages\(data\.media_paths \?\? \[\]\);/);
  assert.match(s, /export const CANCELABLE_PLATFORMS = \["threads", "reels"\];/);
});

test("서버: 릴스 묶음 입구·검사 순서·상한 공유·한 번 insert·실패 시 사본 정리, 원본 버킷에서 게시용 버킷으로 복사", () => {
  const s = read("lib/platformSchedule.ts");
  assert.match(s, /if \(body\.platform === "reels"\) return scheduleDailyReels\(userId, body\);/);
  const fn = s.slice(s.indexOf("export async function scheduleDailyReels"), s.indexOf("async function removeReelCopiesStrict"));
  assert.ok(fn.indexOf("checkDailyReels(") < fn.indexOf("makeReelCopies("), "검사를 모두 통과한 뒤에만 사본을 만든다");
  assert.ok(fn.indexOf("MAX_PENDING_PER_USER") < fn.indexOf("makeReelCopies("), "상한 확인 뒤에 사본");
  assert.match(fn, /\.in\("platform", \["threads", "reels"\]\)/);
  assert.match(fn, /\(count \?\? 0\) \+ items\.length > MAX_PENDING_PER_USER/);
  assert.match(fn, /admin\.storage\.from\(VIDEO_BUCKET\)/);
  assert.match(fn, /source\.copy\(from, to, \{ destinationBucket: INSTA_BUCKET \}\)/);
  assert.match(fn, /platform: "reels", text: String\(i\.text\)\.trim\(\), mediaPaths: \[copies\[n\]\]/);
  assert.equal((fn.match(/\.insert\(/g) || []).length, 1);
  assert.match(fn, /let saved = matchSavedRows\(copies, ins\);/);
  assert.match(fn, /if \(v\.state === "not_saved"\) return drop\(/);   // 미저장이 확정될 때만 사본 정리
  assert.doesNotMatch(fn, /source\.remove\(/, "원본 영상을 지우는 코드가 없다");
  const ui = read("components/DailyThreadsSchedule.tsx");
  assert.match(ui, /action: "schedule_daily", platform: "reels", items, slots: plan\.slots/);
  assert.match(ui, /videoId: p\.id, text: textOf\(p\)\.trim\(\), personaId: p\.personaId/);
  assert.match(ui, /v\.state === "done" && !!v\.url/);
  assert.match(ui, /\["threads", "insta", "reels"\]/);
});

// ── v3 보완(Master msg_62bc33ed32c7) — 실제 Storage·DB 0, 가짜 결과로 판정 ──
test("v3 부분 취소: 취소가 확인된 줄의 사본만 지우고, 확인 안 된 줄의 사본은 보존·재예약을 권하지 않는다", async () => {
  const { st, deps } = fakeStorage();
  const copies = (await D.makeReelCopies(U, V, deps)).copies;
  const rows = copies.map((p, i) => ({ id: `r${i}`, media_paths: [p] }));
  const part = D.splitCronFailRows(rows, { data: [{ id: "r0" }, { id: "r2" }] });
  assert.deepEqual(part.canceledIds, ["r0", "r2"]);
  assert.deepEqual(part.uncertainIds, ["r1"]);
  assert.deepEqual(part.removePaths, [copies[0], copies[2]]);
  assert.deepEqual(part.keptPaths, [copies[1]]);
  // 지우기는 removePaths만 받는다 → r1 사본은 그대로
  await deps.remove(part.removePaths);
  assert.equal(st.removed.includes(copies[1]), false);
  // 취소 결과를 모르면(오류·예외·응답 없음) 어떤 줄도 취소된 것으로 보지 않는다
  for (const o of ["threw", { error: { message: "x" }, data: null }, { data: null }]) {
    const u = D.splitCronFailRows(rows, o);
    assert.deepEqual(u.removePaths, []);
    assert.deepEqual(u.uncertainIds, ["r0", "r1", "r2"]);
  }
  // 응답에 다른 번호가 섞여도 요청한 줄만 인정
  assert.deepEqual(D.splitCronFailRows(rows, { data: [{ id: "zz" }, null, { id: 7 }] }).canceledIds, []);
  // media_paths를 비울 줄: 취소 확인 + 그 줄 사본이 모두 지워짐
  assert.deepEqual(D.clearableRows(rows, part.canceledIds, [copies[2]]), ["r0"]);
  assert.deepEqual(D.clearableRows(rows, part.canceledIds, []), ["r0", "r2"]);
  // 안내: 모두 취소면 다시 예약 안내, 일부라도 불명이면 다시 예약하지 말라고
  assert.match(D.cronFailMessage(3, 0), /모두 취소했습니다.*다시 예약해 주세요/);
  const m = D.cronFailMessage(3, 1);
  assert.match(m, /3건 중 1건은 취소됐는지 확인하지 못해/);
  assert.match(m, /다시 예약하지 말고/);
  assert.doesNotMatch(m, /다시 예약해 주세요/);
  const s = read("lib/platformSchedule.ts");
  const fn = s.slice(s.indexOf("export async function scheduleDailyReels"), s.indexOf("async function removeReelCopiesStrict"));
  assert.match(fn, /\.in\("id", ids\)\.eq\("user_id", userId\)\.eq\("status", "scheduled"\)\.select\("id"\)/);   // 같은 회원 범위로만 취소
  assert.match(fn, /cronFailMessage\(ids\.length, split\.uncertainIds\.length\)/);
  assert.doesNotMatch(fn, /removeReelCopiesStrict\(userId, copies\)\;\s*let recorded/, "v2처럼 모든 사본을 지우지 않는다");
});

// ── v4 저장 불명 보완(Master msg_aeec11b8756a, 맥미니 검수 .ai/results/SNS-DAILY-REELS-SCHEDULE-V3-MAC-QA-CX-QA-01) ──
test("v4 판정 함수: 요청 사본마다 정확한 예약 줄 1개·요청 순서, 미저장 확정은 DB 거절 코드 + 다시 읽기 0건일 때만", () => {
  const c = [D.reelCopyPath(U, V[0]), D.reelCopyPath(U, V[1]), D.reelCopyPath(U, V[2])];
  const row = (id, p) => ({ id, scheduled_at: "2026-11-25T00:00:00.000Z", media_paths: p });
  // 순서가 섞여 와도 요청 순서로 돌려준다
  const ok = D.matchSavedRows(c, { data: [row("b", [c[1]]), row("c", [c[2]]), row("a", [c[0]])] });
  assert.deepEqual(ok.map((r) => r.id), ["a", "b", "c"]);
  // 같은 사본을 세 줄이 가리킴 / 한 줄에 사본 둘 / 빠진 사본 / 남는 줄 / 같은 번호 두 줄 → 저장 확인 아님
  assert.equal(D.matchSavedRows(c, { data: [row("a", [c[0]]), row("b", [c[0]]), row("c", [c[0]])] }), null);
  assert.equal(D.matchSavedRows(c, { data: [row("a", [c[0], c[1]]), row("c", [c[2]]), row("d", [c[2]])] }), null);
  assert.equal(D.matchSavedRows(c, { data: [row("a", [c[0]]), row("b", [c[1]])] }), null);
  assert.equal(D.matchSavedRows(c, { data: [row("a", [c[0]]), row("b", [c[1]]), row("c", [c[2]]), row("x", [c[2]])] }), null);
  assert.equal(D.matchSavedRows(c, { data: [row("a", [c[0]]), row("a", [c[1]]), row("c", [c[2]])] }), null);
  assert.equal(D.matchSavedRows(c, "threw"), null);
  assert.equal(D.matchSavedRows(c, { error: { message: "x" }, data: null }), null);
  // 미저장 확정: insert가 DB 거절 코드(22·23·42 계열)로 실패했고, 다시 읽기가 정상 0건일 때만
  assert.equal(D.insertDefinitelyRejected({ error: { code: "23514", message: "check" } }), true);
  assert.equal(D.insertDefinitelyRejected({ error: { code: "42501" } }), true);
  assert.equal(D.insertDefinitelyRejected({ error: { code: "PGRST301" } }), false);
  assert.equal(D.insertDefinitelyRejected({ error: { message: "fetch failed" } }), false);
  assert.equal(D.insertDefinitelyRejected("threw"), false);
  const rej = { error: { code: "23514" } };
  assert.deepEqual(D.judgeSave(c, rej, { data: [] }), { state: "not_saved" });
  assert.deepEqual(D.judgeSave(c, "threw", { data: [] }), { state: "unknown" });                  // 직접 예외 + 0건 → 불명
  assert.deepEqual(D.judgeSave(c, { error: { message: "timeout" } }, { data: [] }), { state: "unknown" });   // 늦게 반영될 수 있음
  assert.deepEqual(D.judgeSave(c, rej, "threw"), { state: "unknown" });
  assert.deepEqual(D.judgeSave(c, rej, { data: [row("a", [c[0]])] }), { state: "unknown" });     // 일부만 보임
  const saved = D.judgeSave(c, "threw", { data: [row("c", [c[2]]), row("a", [c[0]]), row("b", [c[1]])] });
  assert.equal(saved.state, "saved");
  assert.deepEqual(saved.rows.map((r) => r.id), ["a", "b", "c"]);
  const n = D.saveUnknownNotice(3);
  assert.match(n, /사본 3개는 지우지 않고 남겨 두었습니다/);
  assert.match(n, /다시 예약하지 마세요/);
});

// 실제 scheduleDailyReels 진입 — 서버 전용 모듈은 가짜로 바꾸고 판정·정리 코드는 진짜를 쓴다(실제 Storage·DB·cron 0)
const { registerHooks } = await import("node:module");
const FAKES = {
  "server-only": "",
  "@/lib/supabase/admin": "export const createAdminClient = () => globalThis.__F.client;",
  "@/lib/programAccess": "export const checkProgramAccess = async () => ({ allowed: true });",
  "@/lib/memberIntegrations": "export const getMemberAccount = async () => ({ status: 'none' });",
  "@/lib/instagram/feedImage": "export const validInstaPaths = () => true;",
  "@/lib/instagram/memberAccount": "export const getMemberInstagramAccount = async () => ({ expired: false, username: 't' });",
  "@/lib/instagram/posting": "export const INSTA_BUCKET = 'insta-post-images'; export const POSTS_TABLE = 'aif_insta_posts'; export const removeImages = async (p) => { globalThis.__F.sharedRemove.push(p); }; export const fetchRecentMedia = async () => [];",
  "@/lib/instagram/publish": "export const graphBaseFor = () => '';",
  "@/lib/instagram/schedulerConfig": "export const SCHEDULER_PROGRAM_SLUG = 'x';",
  "@/lib/instagram/memberScheduler": "export const memberSchedulerMode = async () => 'cronjob'; export const memberCronjobKey = async () => 'k'; export const platformSchedulerEnabled = () => true; export const ensureMemberSchedulerRunning = async () => globalThis.__F.ensure();",
  "@/lib/shorts/plan": "export const validReelPath = () => true;",
  "@/lib/shorts/reels": "export const publishReelOnce = async () => ({});",
  "@/lib/threads/publish": "export const publishThreadsOnce = async () => ({});",
  "@/lib/video/videoLibrary": "export const VIDEO_BUCKET = 'aif-history';",
};
const REAL = { "@/lib/instagram/schedule": "../src/lib/instagram/schedule.ts", "@/lib/threads/text": "../src/lib/threads/text.ts" };
registerHooks({
  resolve(spec, ctx, next) {
    if (spec in FAKES) return { url: "data:text/javascript," + encodeURIComponent(FAKES[spec]), shortCircuit: true };
    if (spec in REAL) return { url: new URL(REAL[spec], import.meta.url).href, shortCircuit: true };
    return next(spec, ctx);
  },
});
const S = await import("../src/lib/platformSchedule.ts");

/** 가짜 DB·저장소: 호출을 모두 기록하고, 장면(scene)이 insert·다시 읽기·취소 결과를 정한다. 장면 함수가 던지면 그 호출이 예외로 끝난다 */
function harness(scene) {
  const log = { db: [], copies: [], removed: [] };
  const kind = (q) => (q.ops.some(([m]) => m === "insert") ? (Array.isArray(q.ops.find(([m]) => m === "insert")[1][0]) ? "insert" : "record")
    : q.ops.some(([m]) => m === "update") ? (q.ops.find(([m]) => m === "update")[1][0].status ? "cancel" : "clear")
    : q.ops.some(([m]) => m === "overlaps") ? "recheck" : "count");
  const from = (table) => {
    const q = { table, ops: [] };
    const c = {};
    for (const m of ["select", "eq", "in", "overlaps", "insert", "update", "order", "limit", "lte", "not", "maybeSingle", "single"]) c[m] = (...a) => { q.ops.push([m, a]); return c; };
    c.then = (res, rej) => Promise.resolve().then(() => { q.kind = kind(q); log.db.push(q); return (scene[q.kind] ?? (() => ({ data: [], error: null, count: 0 })))(q); }).then(res, rej);
    return c;
  };
  const storage = { from: (bucket) => ({
    copy: async (f, t, o) => { log.copies.push({ bucket, f, t, o }); return { error: null }; },
    remove: async (paths) => { log.removed.push({ bucket, paths }); return { data: paths.map((name) => ({ name })), error: null }; },
  }) };
  globalThis.__F = { client: { from, storage }, sharedRemove: [], ensure: scene.ensure ?? (async () => {}) };
  return log;
}
const DAY = 86_400_000;
const reelBody = () => ({ platform: "reels", items: reelItems(V), slots: [1, 2, 3].map((d) => new Date(Date.now() + d * DAY).toISOString()) });
/** insert에 실제로 넘어간 줄로 정상 응답을 만든다(요청 순서 그대로) */
const echo = (q) => q.ops.find(([m]) => m === "insert")[1][0].map((r, i) => ({ id: `r${i}`, scheduled_at: r.scheduled_at, media_paths: r.media_paths }));
const madeCopies = (log) => log.copies.map((c) => c.t);
const removedPaths = (log) => log.removed.flatMap((r) => r.paths);

test("진입 모의 1 — 부분 취소: cron 실패 뒤 r0·r2만 취소 확인 → 그 둘의 사본만 지우고 r1 사본 보존, 재예약 권하지 않음", async () => {
  const log = harness({ insert: (q) => ({ data: echo(q), error: null }), ensure: async () => { throw new Error("cron down"); }, cancel: () => ({ data: [{ id: "r0" }, { id: "r2" }], error: null }) });
  const r = await S.scheduleDailyReels(U, reelBody());
  const copies = madeCopies(log);
  assert.equal(r.status, 502);
  assert.deepEqual(removedPaths(log), [copies[0], copies[2]]);
  assert.equal(log.removed.every((x) => x.bucket === "insta-post-images"), true);
  assert.equal(r.body.cancelUncertain, 1);
  assert.match(r.body.error, /다시 예약하지 말고/);
  assert.doesNotMatch(r.body.error, /다시 예약해 주세요/);
  const cancel = log.db.find((q) => q.kind === "cancel");
  assert.deepEqual(cancel.ops.filter(([m]) => m === "eq").map(([, a]) => a), [["user_id", U], ["status", "scheduled"]]);
  assert.deepEqual(globalThis.__F.sharedRemove, []);   // 공용 removeImages(실패 숨김)는 쓰지 않음
});

test("진입 모의 2 — insert 직접 예외: 호출자에게 던지지 않고 다시 읽어 판정, 0건이어도 미저장 근거가 없어 사본 보존·불명 안내", async () => {
  const log = harness({ insert: () => { throw new Error("socket hang up"); }, recheck: () => ({ data: [], error: null }) });
  const r = await S.scheduleDailyReels(U, reelBody());
  assert.equal(r.status, 500);
  assert.equal(r.body.saveUncertain, true);
  assert.equal(r.body.copiesKept, 3);
  assert.match(r.body.error, /저장 결과를 확인하지 못했습니다/);
  assert.deepEqual(log.removed, []);                               // 사본 삭제 0
  assert.equal(log.db.some((q) => q.kind === "record"), false);   // 정리 기록도 남기지 않음(살아 있는 예약 사본을 30일 정리가 지울 수 있어서)
  const re = log.db.find((q) => q.kind === "recheck");
  assert.deepEqual(re.ops.filter(([m]) => m === "eq").map(([, a]) => a), [["user_id", U], ["platform", "reels"]]);
  assert.deepEqual(re.ops.find(([m]) => m === "overlaps")[1], ["media_paths", madeCopies(log)]);
});

test("진입 모의 3 — 불명 응답 뒤 다시 읽기 0건과 늦은 반영: 사본을 지우지 않아 늦게 생긴 예약 줄이 살아 있는 사본을 가리킨다", async () => {
  let pending = null;
  const table = [];
  const log = harness({
    insert: (q) => { pending = echo(q); return { data: null, error: { message: "upstream timeout" } }; },
    recheck: () => ({ data: [...table], error: null }),           // 아직 0건
  });
  const r = await S.scheduleDailyReels(U, reelBody());
  table.push(...pending);                                          // 그 뒤 쓰기가 늦게 끝남
  assert.equal(r.status, 500);
  assert.equal(r.body.saveUncertain, true);
  assert.deepEqual(log.removed, []);
  const copies = madeCopies(log);
  assert.deepEqual(table.map((t) => t.media_paths[0]), copies);   // 늦게 생긴 줄이 가리키는 사본이 모두 남아 있음
  assert.equal(copies.some((p) => removedPaths(log).includes(p)), false);
});

test("진입 모의 4 — 응답 줄 수는 같지만 같은 사본 경로 중복: 저장 성공으로 보지 않고 다시 읽어도 같으면 불명·사본 보존", async () => {
  const dup = (q) => { const e = echo(q); return e.map((x) => ({ ...x, media_paths: [e[0].media_paths[0]] })); };
  const log = harness({ insert: (q) => ({ data: dup(q), error: null }), recheck: () => ({ data: dup({ ops: log.db.find((x) => x.kind === "insert").ops }), error: null }) });
  const r = await S.scheduleDailyReels(U, reelBody());
  assert.notEqual(r.status, 200);
  assert.equal(r.body.saveUncertain, true);
  assert.deepEqual(log.removed, []);
  assert.equal(log.db.some((q) => q.kind === "cancel"), false);   // 저장 확인 전에는 cron 단계로 가지 않음
});

test("진입 모의 보강 — 거절 코드 + 0건이면 미저장 확정으로 정리, 직접 예외 뒤 다시 읽기로 전부 확인되면 요청 순서로 정상 진행", async () => {
  const a = harness({ insert: () => ({ data: null, error: { code: "23514", message: "check violation" } }), recheck: () => ({ data: [], error: null }) });
  const ra = await S.scheduleDailyReels(U, reelBody());
  assert.equal(ra.status, 500);
  assert.equal(ra.body.error, "예약을 저장하지 못했습니다.");
  assert.deepEqual(removedPaths(a), madeCopies(a));
  let rows = null;
  const b = harness({ insert: (q) => { rows = echo(q); throw new Error("reset"); }, recheck: () => ({ data: [rows[2], rows[0], rows[1]], error: null }) });
  const rb = await S.scheduleDailyReels(U, reelBody());
  assert.equal(rb.status, 200);
  assert.deepEqual(rb.body.ids, ["r0", "r1", "r2"]);
  assert.deepEqual(b.removed, []);
});

test("v4 서버 글자 확인: insert 예외를 잡고, 응답·다시 읽기 모두 사본별 대조, 미저장 확정 한 곳에서만 drop", () => {
  const s = read("lib/platformSchedule.ts");
  const fn = s.slice(s.indexOf("export async function scheduleDailyReels"), s.indexOf("async function removeReelCopiesStrict"));
  const save = fn.slice(fn.indexOf("let ins:"), fn.indexOf("if (ready.cronjobKey)"));
  assert.match(save, /try \{\s*ins = await admin\.from\(PLATFORM_POSTS_TABLE\)\.insert\(valid\)/);
  assert.match(save, /\} catch \{\s*ins = "threw";/);
  assert.match(save, /\.eq\("user_id", userId\)\.eq\("platform", "reels"\)\.overlaps\("media_paths", copies\)/);
  assert.match(save, /const v = judgeSave\(copies, ins, found\);/);
  assert.match(save, /if \(v\.state === "unknown"\) return fail\(500, saveUnknownNotice\(copies\.length\), \{ saveUncertain: true, copiesKept: copies\.length \}\);/);
  assert.equal((save.match(/return drop\(/g) || []).length, 1);
  assert.match(fn, /return \{ status: 200, body: \{ ids: saved\.map\(\(d\) => d\.id\), slots: saved\.map\(\(d\) => d\.scheduled_at\) \} \};/);
  assert.doesNotMatch(fn, /judgeSavedRows/, "행 수만 비교하던 v3 판정은 쓰지 않는다");
});
