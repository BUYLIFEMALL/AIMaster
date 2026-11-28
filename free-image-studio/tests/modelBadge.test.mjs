// 작업 줄 모델 배지(FIS-JOB-MODEL-BADGE, 2026-11-28 주인님 캡처 「제목 우측에 잘보이게 어떤 모델을 사용했는지」). 엔진·DB 없음.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { jobModelBadge, variantLabel } from "../src/lib/studio/modelBadge.ts";

test("구성 번호 → 이름 — 엔진 계열 이름과 판, 모르는 계열은 번호, 이상한 값은 빈 글자", () => {
  assert.equal(variantLabel("animagine-xl4:fp16"), "Animagine XL 4.0 FP16");
  assert.equal(variantLabel("z-image-turbo:q8_0"), "Z-Image Turbo Q8_0");
  assert.equal(variantLabel("flux2-klein-4b:q4_0"), "FLUX.2 klein 4B Q4_0");
  assert.equal(variantLabel("new-family:bf16"), "new-family BF16");
  for (const bad of [undefined, null, 3, "", "z-image-turbo", "a:b:c", "<b>:x", "x:y z"]) assert.equal(variantLabel(bad), "", String(bad));
});

test("배지 — 완료는 엔진이 쓴 모델, 그 전은 고른 구성, 안 골랐으면 엔진이 정함, 완료인데 정보 없으면 숨김", () => {
  assert.deepEqual(jobModelBadge("done", "Animagine XL 4.0 FP16", "z-image-turbo:q8_0"), { text: "Animagine XL 4.0 FP16", kind: "used" });
  assert.deepEqual(jobModelBadge("done", "Z-Image Turbo Q4_0 (메모리 부족으로 Q8_0 대신)", undefined).kind, "used");
  assert.deepEqual(jobModelBadge("queued", "무시", "animagine-xl4:fp16"), { text: "Animagine XL 4.0 FP16", kind: "picked" });
  assert.deepEqual(jobModelBadge("running", undefined, undefined), { text: "엔진이 정함", kind: "auto" });
  assert.deepEqual(jobModelBadge("done", "", "flux2-klein-4b:q8_0"), { text: "FLUX.2 klein 4B Q8_0", kind: "picked" });
  assert.equal(jobModelBadge("done", undefined, undefined), null);
  assert.equal(jobModelBadge("done", "a\u0000b".repeat(50), undefined).text.length <= 80, true, "제어문자 제거·80자 안");
});

test("대기열 줄 — 「걸린 시간」 배지 바로 오른쪽에 모델 배지, 대기열 보기는 아래 작은 모델 줄을 빼고 갤러리는 그대로", () => {
  const s = readFileSync(new URL("../src/components/studio/JobsScreen.tsx", import.meta.url), "utf8");
  const took = s.indexOf("⏱ {took}");
  const badge = s.indexOf('data-testid="job-model-badge"');
  assert.ok(took > 0 && badge > took && badge - took < 400, "걸린 시간 배지 다음");
  assert.match(s, /jobModelBadge\(r\.phase, r\.result\?\.model, variantOf\.get\(r\.requestId\)\)/);
  assert.match(s, /\{mode !== "queue" && r\.phase === "done" && r\.result\?\.seconds != null &&/);
});
