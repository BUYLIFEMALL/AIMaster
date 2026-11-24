// 블로그로 보내기 A안(열린 창끼리 postMessage) — 2026-11-24, CC-SNS-01, Master task_21f578f5cace 2단계·블로그 담당 CC-BLOG-01 받는 쪽 약속.
// 실제 창·블로그 호출 0. ★ 알 수 없는 것: 받는 쪽 배포 전이라 실제 두 창 사이 전달(블로그 배포 뒤 화면으로 확인).
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { register } from "node:module";

register("data:text/javascript," + encodeURIComponent(`export async function resolve(s, c, n) {
  try { return await n(s, c); } catch (e) { if (s.startsWith(".")) return n(s + ".ts", c); throw e; }
}`));
const S = await import("../src/lib/blogSend.ts").catch(() => ({}));
const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), "utf8");
const BODY = "가".repeat(120);

test("공용 규약 사본은 기준(ai-auto-blog)과 바이트까지 같다", () => {
  assert.equal(read("src/lib/blog/draftImport.ts"), readFileSync(new URL("../../ai-auto-blog/utils/draftImport.ts", import.meta.url), "utf8"));
});

test("받는 주소와 정확한 출처: 네이버·티스토리 /write/import", () => {
  assert.deepEqual(S.importTarget("https://ai-auto-blog.buylife.xyz"), { url: "https://ai-auto-blog.buylife.xyz/write/import", origin: "https://ai-auto-blog.buylife.xyz" });
  assert.deepEqual(S.importTarget("https://tistory-auto-blog.buylife.xyz"), { url: "https://tistory-auto-blog.buylife.xyz/write/import", origin: "https://tistory-auto-blog.buylife.xyz" });
});

test("보내기 전 검사: 받는 쪽과 같은 규칙(제목 1~200자, 본문 100~50,000자)", () => {
  const ok = S.blogDraftPayload("제목", BODY);
  assert.equal(ok.ok, true);
  assert.deepEqual(ok.message, { source: "aimaster-blog-import", type: "draft", title: "제목", body: BODY, from: "ai-influencer-studio" });
  assert.equal(S.blogDraftPayload("", BODY).ok, false);
  assert.equal(S.blogDraftPayload("제목", "짧음").ok, false);
  assert.equal(S.blogDraftPayload("가".repeat(201), BODY).ok, false);
});

test("준비 신호: 연 창·정확한 출처·약속한 모양일 때만 참", () => {
  const win = {};
  const origin = "https://ai-auto-blog.buylife.xyz";
  const ready = { source: "aimaster-blog-import", type: "ready" };
  assert.equal(S.isReadySignal({ source: win, origin, data: ready }, win, origin), true);
  assert.equal(S.isReadySignal({ source: {}, origin, data: ready }, win, origin), false, "다른 창");
  assert.equal(S.isReadySignal({ source: win, origin: "https://evil.example", data: ready }, win, origin), false, "다른 출처");
  assert.equal(S.isReadySignal({ source: win, origin: "https://tistory-auto-blog.buylife.xyz", data: ready }, win, origin), false, "다른 블로그");
  assert.equal(S.isReadySignal({ source: win, origin, data: { source: "aimaster-blog-import", type: "draft" } }, win, origin), false, "모양 다름");
  assert.equal(S.isReadySignal({ source: win, origin, data: null }, win, origin), false);
});

test("화면: noopener 없이 열고, 준비 신호 뒤 정확한 출처로 1회만 보내며, 30초 대기·복사 대비를 둔다", () => {
  const ui = read("src/components/PlatformTexts.tsx");
  assert.match(ui, /window\.open\(payload\.ok \? target\.url : url, "_blank"\)/);
  assert.doesNotMatch(ui, /window\.open\([^)]*noopener/);
  assert.match(ui, /isReadySignal\(event, win, target\.origin\)/);
  assert.match(ui, /win\.postMessage\(payload\.message, target\.origin\)/);
  assert.doesNotMatch(ui, /postMessage\([^)]*"\*"/);
  assert.match(ui, /if \(sent\) return;/);
  assert.match(ui, /IMPORT_WAIT_MS/);
  assert.match(ui, /navigator\.clipboard\.writeText\(blogClipboardText\(texts\)\)/);
});

test("순서(맥미니 검수 2026-11-24): 받는 창을 연 뒤 준비 신호 듣기를 먼저 시작하고, 대비용 클립보드 복사는 그 뒤에 한다", () => {
  const ui = read("src/components/PlatformTexts.tsx");
  const fn = ui.slice(ui.indexOf("async function sendBlog"), ui.indexOf("async function sendBlog") + 4000);
  const listen = fn.indexOf('window.addEventListener("message", onMessage)');
  const lateCopy = fn.indexOf("paste = pasteOf(await copyText())");
  assert.ok(listen > 0 && lateCopy > listen, "듣기 등록이 복사 기다림보다 앞이어야 합니다");
  // 정상 경로(창 열림·글 규칙 통과)에서 듣기 등록 전에 복사를 기다리지 않는다
  const beforeListen = fn.slice(fn.indexOf('setMessage(`${name} 받는 화면을 열었습니다'), listen);
  assert.doesNotMatch(beforeListen, /await copyText\(\)/);
});
