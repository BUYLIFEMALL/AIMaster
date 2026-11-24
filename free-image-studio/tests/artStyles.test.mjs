import { test } from "node:test";
import assert from "node:assert/strict";
import { ART_STYLES, findArtStyle } from "../src/lib/studio/artStyles.ts";
import { PRESETS, buildPrompt, findPreset } from "../src/lib/studio/presets.ts";
import { buildPlan, loadCompose, saveCompose } from "../src/lib/studio/batch.ts";

test("화풍 9종: 무료음악 음악앨범과 같은 목록, 영문 문구", () => {
  assert.deepEqual(ART_STYLES.map((s) => s.id), ["photo", "cinematic", "film", "illustration", "anime", "watercolor", "oil", "render3d", "minimal"]);
  for (const s of ART_STYLES) assert.ok(!/[^\x20-\x7e]/.test(s.en), `${s.id} 영문만`);
  assert.equal(findArtStyle("nope"), null);
});

test("용도마다 기본 화풍이 있고, 고른 화풍이 설명 바로 뒤에 붙는다", () => {
  for (const p of PRESETS) assert.ok(findArtStyle(p.style), `${p.id} 기본 화풍`);
  const photo = findPreset("photo");
  assert.ok(buildPrompt(photo, "a red apple").includes(findArtStyle("photo").en), "고르지 않으면 용도 기본");
  const water = buildPrompt(photo, "a red apple", "watercolor");
  assert.ok(water.startsWith(`a red apple, ${findArtStyle("watercolor").en}`));
  assert.ok(!water.includes(findArtStyle("photo").en), "고른 화풍만");
  assert.match(water, /no text, no watermark$/);
  assert.equal(buildPrompt(photo, "a red apple", "bogus"), buildPrompt(photo, "a red apple"), "모르는 값은 용도 기본");
});

test("묶음 계획과 입력 저장이 화풍을 따른다", () => {
  const preset = findPreset("illustration");
  const [item] = buildPlan({ text: "a small house on a hill", preset, styleId: "anime", width: 1024, height: 1024 }).items;
  assert.equal(item.prompt, buildPrompt(preset, "a small house on a hill", "anime"));
  const mem = new Map();
  const storage = { getItem: (k) => mem.get(k) ?? null, setItem: (k, v) => mem.set(k, v), removeItem: (k) => mem.delete(k) };
  const id = "11111111-1111-4111-8111-111111111111";
  saveCompose(storage, id, { text: "a blue bird", presetId: "photo", sizeId: "wide", styleId: "oil" });
  assert.equal(loadCompose(storage, id).styleId, "oil");
  mem.set([...mem.keys()][0], JSON.stringify({ v: 2, text: "old", presetId: "photo", sizeId: "wide" }));
  assert.equal(loadCompose(storage, id).styleId, "", "예전 저장값은 용도 기본");
});
