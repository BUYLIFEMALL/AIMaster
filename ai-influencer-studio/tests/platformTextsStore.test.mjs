// 플랫폼별 글 저장(표 aif_platform_texts) — 2026-11-24, CC-SNS-01, 주인님 「DB표 새로 만들어」. 실제 DB·AI 호출 0.
// ★ 알 수 없는 것: 운영 표 적용 전이라 실제 저장·조회(적용 뒤 맥미니 검수로 확인).
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { register } from "node:module";

register("data:text/javascript," + encodeURIComponent(`export async function resolve(s, c, n) {
  try { return await n(s, c); } catch (e) { if (s.startsWith(".")) return n(s + ".ts", c); throw e; }
}`));
const R = await import("../src/lib/platformTextsRow.ts").catch(() => ({}));
const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), "utf8");
const ID = "11111111-2222-3333-4444-555555555555";
const TEXTS = { threads: "쓰레드", blogTitle: "제목", blogBody: "본문", youtubeTitle: "유튜브", youtubeDescription: "설명" };

test("저장할 줄: 사진 번호(uuid)와 다섯 칸이 모두 글자일 때만 만든다", () => {
  const row = R.buildTextsRow("u1", ID, TEXTS);
  assert.deepEqual({ ...row, updated_at: undefined }, { user_id: "u1", history_id: ID, texts: TEXTS, updated_at: undefined });
  assert.equal(R.buildTextsRow("u1", "hist_123", TEXTS), null, "브라우저에만 있는 옛 사진 번호");
  assert.equal(R.buildTextsRow("u1", undefined, TEXTS), null);
  assert.equal(R.buildTextsRow("u1", ID, { ...TEXTS, blogBody: 3 }), null);
  assert.equal(R.buildTextsRow("u1", ID, { ...TEXTS, blogBody: "가".repeat(50001) }), null, "너무 긴 글");
  const extra = R.buildTextsRow("u1", ID, { ...TEXTS, hack: "x" });
  assert.equal("hack" in extra.texts, false, "약속한 다섯 칸만 저장");
});

test("읽은 줄: 다섯 칸이 온전할 때만 글로 돌려준다", () => {
  assert.deepEqual(R.textsFromRow({ texts: TEXTS }), TEXTS);
  assert.equal(R.textsFromRow({ texts: { threads: "만" } }), null);
  assert.equal(R.textsFromRow(null), null);
});

test("표: 사진이 지워지면 함께 지워지고, 사진당 한 줄, 본인만 읽고 쓰기는 서버만", () => {
  const sql = read("supabase/migrations/20261124120000_aif_platform_texts.sql");
  assert.match(sql, /references public\.aif_history\(id\) on delete cascade/);
  assert.match(sql, /references auth\.users\(id\) on delete cascade/);
  assert.match(sql, /unique \(history_id\)/);
  assert.match(sql, /enable row level security/);
  assert.match(sql, /for select to authenticated using \(auth\.uid\(\) = user_id\)/);
  assert.match(sql, /revoke all on public\.aif_platform_texts from anon/);
  assert.doesNotMatch(sql, /grant (insert|update|delete|all)[^;]*to authenticated/);
});

test("서버: 만든 뒤 본인 사진일 때만 저장, 저장 실패는 글 응답을 막지 않음, 조회 경로", () => {
  const route = read("src/app/api/platform-texts/route.ts");
  assert.ok(route.includes("export async function GET"));
  assert.ok(route.includes("saveTexts(access.user.id"));
  assert.ok(route.includes("loadTexts(access.user.id"));
  const store = read("src/lib/platformTextsStore.ts");
  assert.ok(store.includes('.eq("user_id", userId)'), "사진 주인 확인·본인 행 조회");
  assert.ok(store.includes('onConflict: "history_id"'));
  assert.ok(store.includes("catch"), "표가 아직 없어도 오류를 던지지 않음");
});

test("화면: 사진을 고르면 저장된 글을 불러오고, 만들 때 사진 번호를 보낸다", () => {
  const panel = read("src/components/PlatformPublishPanel.tsx");
  assert.ok(panel.includes("/api/platform-texts?historyId="));
  const ui = read("src/components/PlatformTexts.tsx");
  assert.ok(ui.includes("historyId: photoId"));
  assert.ok(!ui.includes("갤러리에 저장되지 않으니"), "저장 안 된다는 옛 안내 제거");
});
