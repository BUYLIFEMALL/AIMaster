// 플랫폼별 글 한 번에 만들기 시험(모의 호출) — 2026-11-23, CC-SNS-01, 주인님 「화보 한 장으로 플랫폼별 글을 한 번에」.
// 실제 AI 호출 0. ★ 이 시험으로 알 수 없는 것: 실제 글 품질·요금.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { checkTextsInput, makeTexts, textsRequest, TEXT_FIELDS } from "../src/lib/platformTexts.ts";
import * as M from "../src/lib/platformTexts.ts";

const read = (p) => readFileSync(new URL(`../src/${p}`, import.meta.url), "utf8");
const input = { caption: "오늘의 카페", story: "창가에서 커피", location: "성수 카페", outfit: "니트", personaName: "하린", personaNote: "다정한 말투", productName: "" };
const full = { threads: "쓰레드 글", blogTitle: "블로그 제목", blogBody: "블로그 본문", youtubeTitle: "쇼츠 제목", youtubeDescription: "설명" };

test("입력: 캡션이나 장면이 있어야, 길이 상한", () => {
  assert.equal(checkTextsInput(input).ok, true);
  for (const bad of [{}, { caption: " " }, { caption: "가".repeat(3001) }, { caption: 3 }]) assert.equal(checkTextsInput(bad).ok, false);
});

test("요청: 다섯 칸, 플랫폼 한도, 지금 연도, 광고 표시 규칙", () => {
  const r = textsRequest(input, new Date("2026-11-23T03:00:00Z"));
  assert.deepEqual(Object.keys(r.schema.properties), TEXT_FIELDS.map((f) => f.key));
  assert.match(r.system, /500/); assert.match(r.system, /100/); assert.match(r.system, /2026년 11월/); assert.match(r.system, /#광고/);
  assert.match(r.prompt, /성수 카페[\s\S]*하린/);
});

test("정상: 다섯 글, 한 번만", async () => {
  let n = 0;
  assert.deepEqual(await makeTexts(input, async () => { n++; return { text: JSON.stringify(full) }; }), { ok: true, texts: full });
  assert.equal(n, 1);
});

test("거절·잘림·빈 칸·깨진 응답은 실패, 다시 부르지 않는다", async () => {
  for (const reply of [{ text: "", stop: "refusal" }, { text: "", stop: "max_tokens" }, { text: JSON.stringify({ ...full, threads: "" }) }, { text: "{" }]) {
    let n = 0;
    assert.equal((await makeTexts(input, async () => { n++; return reply; })).ok, false);
    assert.equal(n, 1);
  }
});

test("연결: 저장한 모델, 올리기 칸에 자동으로 채움", () => {
  assert.match(read("app/api/platform-texts/route.ts"), /await resolveTextAccess\(/);
  const p = read("components/PlatformPublishPanel.tsx");
  assert.match(p, /<PlatformTexts/);
  assert.match(p, /caption=\{texts\?\.threads \?\? props\.caption\}/);
  assert.match(p, /title=\{texts\?\.youtubeTitle\}/);
});

// 주인님 결정(2026-11-23) 「네이버·티스토리는 블로그 자동화로 보내기」 — 글은 웹에서 완성하고 블로그 프로그램 확장이 입력한다.
test("블로그로 보내기: 네이버·티스토리 두 곳, 우리 프로그램 주소만", () => {
  assert.deepEqual(M.BLOG_TARGETS.map((t) => t.key), ["naver", "tistory"]);
  for (const t of M.BLOG_TARGETS) assert.match(t.url, /^https:\/\/[a-z-]+\.buylife\.xyz$/);
});

test("블로그로 보내기: 제목과 본문을 한 덩어리로 복사한다", () => {
  assert.equal(M.blogClipboardText(full), "블로그 제목\n\n블로그 본문");
  assert.equal(M.blogClipboardText({ ...full, blogTitle: "  " }), "블로그 본문");
});
