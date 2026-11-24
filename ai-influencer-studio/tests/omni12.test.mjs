// Gemini Omni 1.2 전환 대비(2026-11-24, CC-SNS-01, 영상 담당 기준 b2bff264f 사본) — 무료 시험(실제 호출 없음)
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { register } from "node:module";

register("data:text/javascript," + encodeURIComponent(`export async function resolve(s, c, n) {
  try { return await n(s, c); } catch (e) { if (s.startsWith(".")) return n(s + ".ts", c); throw e; }
}`));
const V = await import("../src/lib/video/videoChoices.ts");
const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), "utf8");

test("Omni: 목록에는 1.2만, 예전 1.1 이름은 1.2 줄로 찾는다(저장된 기록 보호), 5초 약 $0.35", () => {
  const ids = V.VIDEO_CHOICES.map((m) => m.id);
  assert.ok(ids.includes("gemini-omni-1.2-flash"));
  assert.ok(!ids.includes("gemini-omni-1.1-flash"));
  assert.equal(V.findVideoChoice("gemini-omni-1.1-flash")?.id, "gemini-omni-1.2-flash");
  assert.equal(V.findVideoChoice("gemini-omni-1.2-flash")?.perSec, 0.07);
  assert.ok(Math.abs(V.videoCost("gemini-omni-1.2-flash", 5) - 0.35) < 1e-9);
  assert.match(V.findVideoChoice("gemini-omni-1.2-flash")?.note ?? "", /1\.2로 자동 전환/);
});

test("Seedance 1.5 Pro는 목록에 없다(업체 2026-11-11 제거)", () => {
  assert.ok(!V.VIDEO_CHOICES.some((m) => m.id.includes("seedance/v1.5")));
});

test("사본이 기준과 바이트까지 같다(영상 담당 기준 ai-video-studio)", () => {
  for (const f of ["videoModels.ts", "videoProviders.ts"]) {
    assert.equal(read(`src/lib/video/${f}`), readFileSync(new URL(`../../ai-video-studio/lib/video/${f}`, import.meta.url), "utf8"), f);
  }
});
