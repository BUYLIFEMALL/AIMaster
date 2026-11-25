import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { createModelReader } from "../src/lib/studio/modelReader.ts";
import { deleteSequential, deleteSummary, readAtGeneration, shouldAutoCheck } from "../src/lib/studio/engineActions.ts";

// 응답 시점을 시험이 정하는 모의 클라이언트
function deferred() {
  let resolve, reject;
  const promise = new Promise((res, rej) => ((resolve = res), (reject = rej)));
  return { promise, resolve, reject };
}

test("PC 검사 — 연결 해제·엔진/회원 전환 뒤 늦은 응답·오류는 버림 (Master msg_74a71990ee9a)", async () => {
  const reader = createModelReader();
  // 1) 정상: 세대가 그대로면 값을 쓴다
  const d1 = deferred();
  const p1 = readAtGeneration(() => reader.generation, () => d1.promise);
  d1.resolve({ system: { os: "Windows" } });
  assert.deepEqual(await p1, { stale: false, ok: true, value: { system: { os: "Windows" } } });
  // 2) 요청 뒤 연결 해제(reset) → 늦게 온 응답은 stale
  const d2 = deferred();
  const p2 = readAtGeneration(() => reader.generation, () => d2.promise);
  reader.reset();
  d2.resolve({ system: { os: "다른 회원 PC" } });
  assert.deepEqual(await p2, { stale: true });
  // 3) 요청 뒤 전환 → 늦게 온 오류도 stale(오류 안내를 띄우지 않음)
  const d3 = deferred();
  const p3 = readAtGeneration(() => reader.generation, () => d3.promise);
  reader.reset();
  d3.reject(new Error("엔진 꺼짐"));
  assert.deepEqual(await p3, { stale: true });
  // 4) 세대 그대로 오류 → 오류를 돌려 화면이 안내
  const err = new Error("PC 정보를 읽지 못했습니다");
  const r4 = await readAtGeneration(() => reader.generation, () => Promise.reject(err));
  assert.equal(r4.stale, false);
  assert.equal(r4.ok, false);
  assert.equal(r4.error, err);
});

test("자동 PC 검사 — 다른 작업 중이면 건너뛰고 「검사함」으로 적지 않음, 한 번만", () => {
  const base = { manage: true, autoChecked: false, hasPc: false, busy: false };
  assert.equal(shouldAutoCheck(base), true);
  assert.equal(shouldAutoCheck({ ...base, busy: true }), false, "다른 작업 중이면 시작하지 않음");
  // 건너뛴 뒤 autoChecked는 그대로 false → 작업이 끝나면 다시 시작 가능
  assert.equal(shouldAutoCheck({ ...base, busy: false }), true);
  assert.equal(shouldAutoCheck({ ...base, autoChecked: true }), false, "이미 시작했으면 중복 없음");
  assert.equal(shouldAutoCheck({ ...base, hasPc: true }), false);
  assert.equal(shouldAutoCheck({ ...base, manage: false }), false, "관리 기능 없는 엔진(0.8.6)은 부르지 않음");
});

test("받은 모델 묶음 지우기 — 2개 중 1개 성공·1개 실패: 멈춤·재호출 0·부분 결과 안내", async () => {
  const calls = [];
  const fail = new Error("그리는 중이라 지울 수 없습니다");
  const del = async (id) => {
    calls.push(id);
    if (id === "z-bf16") throw fail;
  };
  const run = await deleteSequential(["z-q8", "z-bf16"], del);
  assert.deepEqual(run, { deleted: ["z-q8"], failed: "z-bf16", error: fail, notTried: [] });
  assert.deepEqual(calls, ["z-q8", "z-bf16"], "각 항목 한 번씩만(실패·지운 항목 다시 부르지 않음)");
  const label = (id) => ({ "z-q8": "Q8_0", "z-bf16": "BF16", "z-q4": "Q4_K" })[id] ?? id;
  const sum = deleteSummary("Z-Image Turbo", run, label, fail.message);
  assert.equal(sum.ok, false);
  assert.match(sum.text, /1개\(Q8_0\)는 지웠고, BF16은\(는\) 지우지 못했습니다\(그리는 중이라 지울 수 없습니다\)\./);
  assert.match(sum.text, /목록을 다시 읽었습니다/);

  // 3개 중 둘째 실패 → 셋째는 부르지 않음
  const calls3 = [];
  const run3 = await deleteSequential(["z-q8", "z-bf16", "z-q4"], async (id) => {
    calls3.push(id);
    if (id === "z-bf16") throw new Error("x");
  });
  assert.deepEqual(calls3, ["z-q8", "z-bf16"]);
  assert.deepEqual(run3.notTried, ["z-q4"]);
  assert.match(deleteSummary("Z", run3, label).text, /남은 1개\(Q4_K\)는 건드리지 않았습니다/);
  // 첫 항목부터 실패 → 지운 것 없음 문구
  const run0 = await deleteSequential(["z-q8"], async () => {
    throw new Error("x");
  });
  assert.doesNotMatch(deleteSummary("Z", run0, label).text, /지웠고/);
  // 모두 성공
  const ok = deleteSummary("Z", await deleteSequential(["z-q8", "z-q4"], async () => {}), label);
  assert.equal(ok.ok, true);
  assert.match(ok.text, /2개\(Q8_0·Q4_K\)를 지웠습니다/);
});

test("화면 연결 — PC 검사는 세대 비교, 자동 검사는 busy 확인, 묶음 지우기는 실패해도 목록 다시 읽기", async () => {
  const s = await readFile(new URL("../src/components/studio/EngineScreen.tsx", import.meta.url), "utf8");
  assert.match(s, /readAtGeneration\(\(\) => reader\.generation, \(\) => engine!\.getImageSystem\(\)\)/);
  assert.match(s, /if \(r\.stale\) return;\s*if \(!r\.ok\) throw r\.error;\s*setPc\(parsePc\(r\.value\)\);/);
  assert.ok(!/setPc\(parsePc\(await engine/.test(s), "세대 비교 없이 바로 넣는 경로가 없다");
  assert.match(s, /shouldAutoCheck\(\{ manage, autoChecked, hasPc: !!pc, busy: !!busy \}\)/);
  // deleteSequential 뒤 성공·실패와 상관없이 refresh, 그다음 요약(재호출 반복문 없음)
  assert.match(s, /const run = await deleteSequential\(ids, \(vid\) => engine!\.deleteImageModel\(vid\)\);\s*await refresh\(\);\s*const sum = deleteSummary\(/);
  assert.ok(!/for \(const vid of ids\) await engine!\.deleteImageModel/.test(s));
  // 권한·두 단계 확인 유지
  assert.match(s, /\{manage && c\.installedIds\.length > 0 && \(askFamily === c\.id \?/);
});
