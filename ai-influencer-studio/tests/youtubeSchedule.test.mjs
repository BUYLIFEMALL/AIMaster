// 유튜브 예약 공개 + 예약 취소 한정 — 2026-11-24, CC-SNS-01, 주인님 「진행하고」(SNS 후보 「유튜브 예약」).
// 실제 유튜브·DB 호출 0. ★ 알 수 없는 것: 실제 채널에서 예약 공개가 그 시각에 되는지(실제 업로드 시험으로만 확인).
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { register } from "node:module";

register("data:text/javascript," + encodeURIComponent(`export async function resolve(s, c, n) {
  try { return await n(s, c); } catch (e) { if (s.startsWith(".")) return n(s + ".ts", c); throw e; }
}`));
const P = await import("../src/lib/platformPosts.ts").catch(() => ({}));
const Y = await import("../src/lib/youtube/schedule.ts").catch(() => ({}));
const read = (p) => readFileSync(new URL(`../src/${p}`, import.meta.url), "utf8");
const U = "11111111-1111-1111-1111-111111111111";
const NOW = Date.parse("2026-11-24T03:00:00Z");

test("youtubePublishAt: 비우면 바로 올리기, 5분 뒤~1년 안만 허용", () => {
  assert.deepEqual(Y.youtubePublishAt(undefined, NOW), { ok: true, value: null });
  assert.deepEqual(Y.youtubePublishAt("", NOW), { ok: true, value: null });
  assert.deepEqual(Y.youtubePublishAt("2026-11-24T04:00:00Z", NOW), { ok: true, value: "2026-11-24T04:00:00.000Z" });
  assert.equal(Y.youtubePublishAt("2026-11-24T03:01:00Z", NOW).ok, false);
  assert.equal(Y.youtubePublishAt("2028-01-01T00:00:00Z", NOW).ok, false);
  assert.equal(Y.youtubePublishAt("엉뚱한 값", NOW).ok, false);
  assert.equal(Y.youtubePublishAt(123, NOW).ok, false);
});

test("게시 기록: 유튜브 예약 공개는 올라간 것(published)·비공개로 남기고 공개 예정 시각을 적는다", () => {
  const row = P.buildPlatformPostRow(U, { platform: "youtube", status: "published", privacy: "private", scheduledAt: "2026-11-24T04:00:00Z", text: "t" }, NOW);
  assert.equal(row.status, "published");
  assert.equal(row.privacy, "private");
  assert.equal(row.scheduled_at, "2026-11-24T04:00:00.000Z");
  const plain = P.buildPlatformPostRow(U, { platform: "youtube", status: "published", privacy: "public", text: "t" }, NOW);
  assert.equal(plain.scheduled_at, null);
  const bad = P.buildPlatformPostRow(U, { platform: "youtube", status: "published", privacy: "private", scheduledAt: "x", text: "t" }, NOW);
  assert.equal(bad.scheduled_at, null);
});

test("서버: 유튜브 올리기 경로가 예약 시각을 검사해 publishAt으로 넘긴다", () => {
  const route = read("app/api/shorts/youtube/route.ts");
  assert.match(route, /youtubePublishAt\(body\?\.publishAt\)/);
  assert.match(route, /publishAt: when\.value/);
});

test("화면: 쇼츠 칸에 예약 공개 시각 칸이 있고, 기록에 공개 예정 시각을 보낸다", () => {
  const ui = read("components/ShortsPublishPanel.tsx");
  assert.match(ui, /data-youtube-publish-at/);
  assert.match(ui, /publishAt: ytAt \? new Date\(ytAt\)\.toISOString\(\) : undefined/);
  assert.match(ui, /scheduledAt: publishAt/);
});

test("예약 취소는 우리가 직접 올리는 쓰레드·릴스만 — 서버와 화면 모두", () => {
  const core = read("lib/platformSchedule.ts");
  assert.match(core, /\.eq\("status", "scheduled"\)\.in\("platform", CANCELABLE_PLATFORMS\)\.select\("media_paths"\)/);
  const act = read("components/PersonaActivity.tsx");
  assert.match(act, /p\.status === "scheduled" && CANCELABLE\.has\(p\.platform\)/);
  assert.match(act, /블로그 관리 화면에서/);
  assert.match(act, /공개 예약/);
});

test("화면도 입력하자마자 예약 시각을 검사: 4분 뒤면 오류 문구·버튼 잠금(맥미니 검수 2026-11-24)", async () => {
  const { youtubePublishAt } = await import("../src/lib/youtube/schedule.ts");
  const now = Date.parse("2026-11-24T06:00:00Z");
  const r = youtubePublishAt(new Date(now + 4 * 60_000).toISOString(), now);
  assert.equal(r.ok, false); assert.match(r.error, /5분 뒤 이후/);
  const ui = readFileSync(new URL("../src/components/ShortsPublishPanel.tsx", import.meta.url), "utf8");
  assert.match(ui, /const ytAtCheck = ytAt \? youtubePublishAt\(ytAt\) : null;/);
  assert.match(ui, /const ytInvalid = checkYoutubeMeta\(title, text\) \|\| \(ytAtCheck && !ytAtCheck\.ok \? ytAtCheck\.error : null\);/);
  assert.match(ui, /disabled=\{!!busy \|\| !ytOk \|\| !!ytInvalid\}/);
});
