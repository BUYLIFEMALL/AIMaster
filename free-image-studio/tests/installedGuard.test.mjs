// 비교 생성 「받아 둔 구성만」 웹 보호(FREE-IMAGE-COMPARE-INSTALLED-GUARD)
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { INSTALLED_ONLY_FEATURE, UNSUPPORTED_MESSAGE, buildComparePlan, sameCompareTargets, supportsInstalledOnly } from "../src/lib/studio/compare.ts";
import { saveDraft, submitRemaining } from "../src/lib/studio/batch.ts";
import { again, restart } from "../src/lib/studio/jobsView.ts";
import { PRESETS } from "../src/lib/studio/presets.ts";
import { checkArtInput, createEngineClient } from "../src/lib/engine.ts";
import { createMockEngine, memoryStorage } from "./mockEngine.mjs";

const A = "aaaaaaaa-1111-4111-8111-aaaaaaaaaaaa";
const photo = PRESETS.find((p) => p.id === "photo");
const MODELS = { families: [{ id: "z-image-turbo", name: "Z-Image Turbo", variants: [{ id: "z-image-turbo:q8_0", family: "z-image-turbo", status: "available", installed: true }] }] };
const PROMPT = "a red apple on a wooden table";
const mk = (extra = {}) => buildComparePlan({ text: PROMPT, preset: photo, width: 1024, height: 1024, models: MODELS, picks: { "z-image-turbo": 2 }, ...extra });
const posts = (engine) => engine.st.calls.filter((x) => x.method === "POST" && x.path === "/queue");

test("지원 표시 없는 엔진이면 비교 계획을 비움(0장) — undefined·false 모두", () => {
  for (const supported of [undefined, false]) {
    const p = mk({ supported });
    assert.equal(p.items.length, 0);
    assert.ok(p.errors.some((e) => e.message === UNSUPPORTED_MESSAGE));
  }
  const ok = mk({ supported: true });
  assert.equal(ok.items.length, 2);
  assert.ok(ok.items.every((i) => i.installedOnly === true && i.variantId === "z-image-turbo:q8_0"));
});

test("기능 표시 판정 — 읽지 못하거나 없으면 false", async () => {
  assert.equal(INSTALLED_ONLY_FEATURE, "image-installed-only");
  assert.equal(await supportsInstalledOnly({ getStatus: async () => ({ features: ["queue", "image-installed-only"] }) }), true);
  assert.equal(await supportsInstalledOnly({ getStatus: async () => ({ features: ["queue"] }) }), false);
  assert.equal(await supportsInstalledOnly({ getStatus: async () => null }), false);
  assert.equal(await supportsInstalledOnly({ getStatus: async () => { throw new Error("x"); } }), false);
});

test("시작 직전 다시 읽은 목록과 대조 — 구성·장수가 달라지면 다름", () => {
  const a = [{ variantId: "z:a" }, { variantId: "f:b" }];
  assert.equal(sameCompareTargets(a, [{ variantId: "z:a" }, { variantId: "f:b" }]), true);
  assert.equal(sameCompareTargets(a, [{ variantId: "z:a" }]), false, "모델이 사라짐");
  assert.equal(sameCompareTargets(a, [{ variantId: "z:a" }, { variantId: "f:c" }]), false, "구성이 바뀜");
});

test("입력 검사 — installedOnly는 true만, 구성 이름 필수", () => {
  const base = { title: "t", prompt: PROMPT };
  assert.equal(checkArtInput({ ...base, variantId: "z-image-turbo:q8_0", installedOnly: true }), null);
  assert.match(checkArtInput({ ...base, installedOnly: true }), /구성을 정해야/);
  assert.match(checkArtInput({ ...base, variantId: "z-image-turbo:q8_0", installedOnly: "yes" }), /구성을 정해야/);
});

test("남은 장 보내기 — 엔진이 표시를 모르면 비교 장은 한 장도 안 보냄, 알면 installedOnly를 실어 보냄", async () => {
  for (const [features, expectSent] of [[["queue", "local-art"], 0], [["queue", "local-art", "image-installed-only"], 2]]) {
    const engine = createMockEngine();
    engine.st.features = features;
    const storage = memoryStorage();
    const c = createEngineClient({ memberId: A, storage, fetch: engine.fetch });
    await c.pair(engine.st.codes[0]);
    saveDraft(storage, A, mk({ supported: true }).items);
    const r = await submitRemaining(c, storage);
    assert.equal(posts(engine).length, expectSent, features.join(","));
    if (!expectSent) {
      assert.equal(r.stopped?.kind, "unsupported");
      assert.equal(r.remaining, 2, "보내지 않은 장은 남아 있음(엔진을 올린 뒤 이어 맡김)");
    } else {
      assert.ok(posts(engine).every((p) => p.body.task.installedOnly === true));
    }
  }
});

test("다시 그리기·다시 시작 — 비교 장은 표시를 실어 다시 보내고, 엔진이 표시를 잃으면(되돌림) 보내지 않음", async () => {
  const engine = createMockEngine();
  engine.st.features = ["queue", "local-art", "image-installed-only"];
  const storage = memoryStorage();
  const c = createEngineClient({ memberId: A, storage, fetch: engine.fetch });
  await c.pair(engine.st.codes[0]);
  saveDraft(storage, A, mk({ supported: true }).items.slice(0, 1));
  await submitRemaining(c, storage);
  const first = c.submissions()[0];
  assert.equal(first.task.installedOnly, true, "접수 기록에도 표시");
  engine.finish(engine.st.jobs[0].id);
  await again(c, first.requestId);
  assert.equal(posts(engine).at(-1).body.task.installedOnly, true, "다시 그리기도 표시를 실음");
  engine.st.features = ["queue", "local-art"];
  const before = posts(engine).length;
  await assert.rejects(again(c, first.requestId), (e) => e.message === UNSUPPORTED_MESSAGE);
  const failed = engine.st.jobs.at(-1);
  failed.status = "failed";
  const sub = c.submissions().find((s) => s.jobId === failed.id) ?? c.submissions().at(-1);
  await assert.rejects(restart(c, sub.requestId), (e) => e.message === UNSUPPORTED_MESSAGE);
  assert.equal(posts(engine).length, before, "표시를 모르는 엔진에는 다시 보내지 않음");
});

test("화면 연결 — 기능 표시 읽기·지원 안내·시작 직전 다시 읽기(다르면 0장)", () => {
  const s = readFileSync(new URL("../src/components/studio/CreateScreen.tsx", import.meta.url), "utf8");
  assert.match(s, /const s = await engine\.getStatus\(\)\.catch\(\(\) => null\);[\s\S]{0,200}if \(!gone\) setFeatures\(list\);/);
  assert.match(s, /compareOn && !features\.includes\(INSTALLED_ONLY_FEATURE\) &&/);
  const run = s.slice(s.indexOf("const run = async"), s.indexOf("const discardLeft"));
  assert.ok(run.indexOf("await engine.getImageModels(") > -1 && run.indexOf("await engine.getImageModels(") < run.indexOf("saveDraft("), "다시 읽기가 보관보다 먼저");
  assert.match(run, /if \(again\.errors\.length \|\| !sameCompareTargets\(plan\.items, again\.items\)\) \{/);
  assert.match(run, /맡기지 않았습니다\(0장\)/);
});
