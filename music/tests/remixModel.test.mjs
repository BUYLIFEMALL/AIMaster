// 리믹스 Suno 모델 선택(2026-11-29, docs/PLAN_20261129_REMIX_MODEL_SELECT.md) — DB·Suno 호출 없음.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { REMIX_MODEL_OPTIONS, REMIX_DEFAULT_MODEL, pickRemixModel, remixModelSelectable } from "../lib/remixModel.ts";

const src = (p) => readFileSync(new URL(`../${p}`, import.meta.url), "utf8");

test("목록이 lib/ai/suno.ts SUNO_MODELS와 같은 순서·같은 값", () => {
  const suno = src("lib/ai/suno.ts");
  const ids = [...suno.matchAll(/\{ id: "(V6[A-Z_]*)", label:/g)].map((m) => m[1]);
  assert.deepEqual(REMIX_MODEL_OPTIONS.map((m) => m.id), ids);
  assert.equal(REMIX_DEFAULT_MODEL, "V6");
  assert.match(suno, /DEFAULT_SUNO_MODEL: SunoModel = "V6"/);
});

test("고른 값 그대로 — 커버·보컬 추가·반주 추가", () => {
  for (const mode of ["cover", "add_vocals", "add_instrumental"]) {
    assert.equal(remixModelSelectable(mode), true, mode);
    for (const id of ["V6", "V6_WILD", "V6_MINI"]) assert.equal(pickRemixModel(id, mode), id, `${mode} ${id}`);
  }
});

test("모르는 값·빈 값·옛 모델은 V6", () => {
  for (const raw of ["", null, undefined, "V5_5", "V4", "v6_wild", " V6_WILD", "V7", 6, {}]) {
    assert.equal(pickRemixModel(raw, "cover"), "V6", String(raw));
  }
});

test("매시업은 무엇을 보내도 V6(공식 문서 미확인)", () => {
  assert.equal(remixModelSelectable("mashup"), false);
  for (const id of ["V6_WILD", "V6_MINI", "V6"]) assert.equal(pickRemixModel(id, "mashup"), "V6");
});

test("서버 액션이 고른 모델을 저장·두 요청에 넘기고, 화면이 name=sunoModel로 보낸다", () => {
  const action = src("lib/actions/remix.ts");
  assert.match(action, /const sunoModel = pickRemixModel\(String\(formData\.get\("sunoModel"\) \?\? ""\), mode\);/);
  assert.match(action, /suno_model: sunoModel,/);
  assert.equal(action.match(/\bmodel: sunoModel,/g)?.length, 2, "커버·다른 방식 요청 두 곳(suno_model 저장 줄은 따로)");
  assert.doesNotMatch(action, /DEFAULT_SUNO_MODEL/);
  const form = src("components/remix/RemixForm.tsx");
  assert.match(form, /name="sunoModel"/);
  assert.match(form, /remixModelSelectable\(mode\) \?/);
});

test("자동 연장은 저장된 리믹스 모델을 그대로 쓴다", () => {
  assert.match(src("lib/remixExtendRequest.ts"), /model: remix\.suno_model,/);
});
