// 무료 대체 그림(외부 pollinations.ai 전송)을 회원이 고른 경우에만 쓰는지(2026-11-28, CC-SNS-01, 주인님 「회원이 고르게 해」)
// 무료 시험 — 실제 외부 전송·AI 호출 없음. 외부 호출은 가짜 함수로 횟수만 센다.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { allowsExternalFallback, runImageRoute, safeImageFailureReason, ImageGenerationError } from "../src/lib/aiModels.ts";

const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), "utf8");

function fakes({ paidResult }) {
  const calls = { paid: 0, external: 0 };
  return {
    calls,
    callPaid: async () => { calls.paid++; return paidResult; },
    callExternal: async () => { calls.external++; return "data:image/png;base64,EXT"; },
  };
}

test("동의 판정: 정확히 true로 저장한 경우만 허용, 없음·옛 설정·문자열·숫자는 거부(기본 꺼짐)", () => {
  assert.equal(allowsExternalFallback({ allowExternalFallback: true }), true);
  for (const s of [undefined, null, {}, { allowExternalFallback: false }, { allowExternalFallback: "true" }, { allowExternalFallback: 1 }, { imageModel: "nano-banana-2" }]) {
    assert.equal(allowsExternalFallback(s), false);
  }
});

test("유료 성공: 외부 요청 0회", async () => {
  const f = fakes({ paidResult: { ok: true, dataUrl: "data:image/png;base64,PAID" } });
  const out = await runImageRoute({ paid: true, allowFallback: false, ...f });
  assert.equal(out, "data:image/png;base64,PAID");
  assert.deepEqual(f.calls, { paid: 1, external: 0 });
});

test("유료 실패 + 동의 없음: 외부 요청 0회, 안전한 원인으로 실패", async () => {
  for (const status of [0, 400, 401, 403, 429, 500, 502, 504]) {
    const f = fakes({ paidResult: { ok: false, status, noKey: false } });
    await assert.rejects(runImageRoute({ paid: true, allowFallback: false, ...f }), (e) => {
      assert.ok(e instanceof ImageGenerationError);
      assert.ok(e.message.includes(safeImageFailureReason({ status })));
      assert.match(e.message, /설정에서 켠 경우에만/);
      return true;
    });
    assert.deepEqual(f.calls, { paid: 1, external: 0 });
  }
});

test("유료 실패 + 동의 있음: 외부 대체 1회, 안전한 원인만 알림", async () => {
  const f = fakes({ paidResult: { ok: false, status: 429 } });
  const reasons = [];
  const out = await runImageRoute({ paid: true, allowFallback: true, ...f, onFallback: (r) => reasons.push(r) });
  assert.equal(out, "data:image/png;base64,EXT");
  assert.deepEqual(f.calls, { paid: 1, external: 1 });
  assert.deepEqual(reasons, [safeImageFailureReason({ status: 429 })]);
});

test("유료 호출이 예외를 던져도(네트워크) 동의 없으면 외부 0회", async () => {
  const calls = { external: 0 };
  await assert.rejects(runImageRoute({
    paid: true, allowFallback: false,
    callPaid: async () => { throw new Error("raw upstream body with secret sk-XXXX"); },
    callExternal: async () => { calls.external++; return "x"; },
  }), (e) => { assert.doesNotMatch(e.message, /sk-|raw upstream/); return true; });
  assert.equal(calls.external, 0);
});

test("「무료 대체 렌더러」 직접 선택: 유료 0회·외부 1회(그 선택이 곧 동의)", async () => {
  const f = fakes({ paidResult: { ok: true, dataUrl: "x" } });
  const out = await runImageRoute({ paid: false, allowFallback: false, ...f });
  assert.equal(out, "data:image/png;base64,EXT");
  assert.deepEqual(f.calls, { paid: 0, external: 1 });
});

test("실패 안내: 상태로만 고른 고정 문구 — 서버 원문·컷 설명·키를 넣지 않음", () => {
  const leak = "프롬프트: 비밀 줄거리 / key AIzaSyXXXX / upstream {\"error\":\"quota\"}";
  const cases = [{ status: 0 }, { status: 400 }, { status: 400, noKey: true }, { status: 401 }, { status: 403 }, { status: 429 }, { status: 500 }, { status: 502 }, { status: 504 }, { status: 999, error: leak }];
  for (const c of cases) {
    const msg = safeImageFailureReason({ ...c, error: leak });
    assert.ok(msg.length > 0 && msg.length < 120);
    assert.doesNotMatch(msg, /비밀 줄거리|AIza|upstream|quota|프롬프트:/);
  }
  assert.notEqual(safeImageFailureReason({ status: 400, noKey: true }), safeImageFailureReason({ status: 429 }));
});

test("연결: 외부 주소는 runImageRoute의 callExternal 안에서만 부르고, 동의는 저장된 설정에서 읽는다", () => {
  const src = read("src/lib/imageGen.ts");
  assert.match(src, /runImageRoute\(\{/);
  // v2: 동의는 고정값이 아니라 외부 직전에 지금 계정·지금 설정으로 다시 읽는다(externalFallbackConsentV2.test.mjs가 동작 확인)
  // v3: 외부 직전 인증 서버 확인까지 하는 verifyExternalNow로(externalFallbackConsentV3.test.mjs가 동작 확인)
  assert.match(src, /externalAllowed: \(kind, ctx\) => verifyExternalNow\(/);
  assert.equal((src.match(/image\.pollinations\.ai/g) || []).length, 1);
  const extStart = src.indexOf("callExternal:");
  const polIdx = src.indexOf("image.pollinations.ai");
  assert.ok(extStart > 0 && polIdx > extStart, "외부 주소가 callExternal 안에 있어야 함");
  assert.doesNotMatch(src, /onFallback\?\.\(data\?\.error/);
});

test("설정 창: 기본 꺼짐 선택 칸과 전달 대상 안내, 저장 값에 포함", () => {
  const modal = read("src/components/SettingsModal.tsx");
  assert.match(modal, /allowExternalFallback/);
  assert.match(modal, /pollinations\.ai/);
  assert.match(read("src/lib/storage.ts"), /allowExternalFallback: false/);
  assert.match(read("src/lib/types.ts"), /allowExternalFallback\?: boolean/);
});

test("일괄 제작: 실패한 장 수를 세어 알린다(콘솔에만 남기지 않음)", () => {
  const canvas = read("src/components/WebtoonCanvasSection.tsx");
  assert.match(canvas, /failCount/);
});
