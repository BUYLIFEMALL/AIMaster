// 설정 창 인스타그램 연결 상태 한 줄(2026-11-24, CC-SNS-01) — 무료 시험
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), "utf8");

test("상태 문구: 확인 중 / 연결됨 @계정 / 만료 / 미연결", async () => {
  const { instaStatusText } = await import("../src/lib/instaStatus.ts");
  assert.equal(instaStatusText(null).tone, "wait");
  assert.deepEqual(instaStatusText({ connected: true, username: "buylife", expired: false, connectUrl: "" }), { tone: "ok", text: "연결됨 · @buylife" });
  assert.equal(instaStatusText({ connected: true, username: "x", expired: true, connectUrl: "" }).tone, "warn");
  assert.equal(instaStatusText({ connected: false, username: "", expired: false, connectUrl: "" }).tone, "warn");
});

test("원문: 게시 칸과 같은 /api/instagram 조회, 연결은 INSTA로 안내, 설정 창에 붙음", () => {
  const c = read("src/components/InstagramStatusLine.tsx") + read("src/lib/instaStatus.ts");
  assert.match(c, /fetch\("\/api\/instagram", \{ cache: "no-store" \}\)/);
  assert.match(c, /text: `연결됨 · @\$\{s\.username\}`/);
  assert.match(c, /tone === "warn" && \(\n\s+<a href=\{status\?\.connectUrl \|\| INSTA_CONNECT_FALLBACK\}/);
  assert.match(read("src/components/SettingsModal.tsx"), /<InstagramStatusLine \/>/);
});
