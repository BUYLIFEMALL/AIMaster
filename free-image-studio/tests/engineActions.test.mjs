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
  const base = { manage: true, tries: 0, hasPc: false, busy: false };
  assert.equal(shouldAutoCheck(base), true);
  assert.equal(shouldAutoCheck({ ...base, busy: true }), false, "다른 작업 중이면 시작하지 않음");
  // 건너뛴 뒤 횟수는 그대로 → 작업이 끝나면 다시 시작 가능
  assert.equal(shouldAutoCheck({ ...base, busy: false }), true);
  assert.equal(shouldAutoCheck({ ...base, tries: 1 }), true, "첫 시도가 결과를 못 받았으면 한 번 더(누르지 않아도 보이게)");
  assert.equal(shouldAutoCheck({ ...base, tries: 2 }), false, "두 번까지만 — 끝없이 다시 부르지 않음");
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
  const sum = deleteSummary("Z-Image Turbo", run, label, fail.message, "ok");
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
  assert.match(deleteSummary("Z", run3, label, null, "ok").text, /남은 1개\(Q4_K\)는 건드리지 않았습니다/);
  // 첫 항목부터 실패 → 지운 것 없음 문구
  const run0 = await deleteSequential(["z-q8"], async () => {
    throw new Error("x");
  });
  assert.doesNotMatch(deleteSummary("Z", run0, label, null, "ok").text, /지웠고/);
  // 모두 성공
  const ok = deleteSummary("Z", await deleteSequential(["z-q8", "z-q4"], async () => {}), label, null, "ok");
  assert.equal(ok.ok, true);
  assert.match(ok.text, /지우기 요청 2개\(Q8_0·Q4_K\)가 성공했습니다\. 목록을 다시 읽었습니다\./);
});

test("화면 연결 — PC 검사는 세대 비교, 자동 검사는 busy 확인, 묶음 지우기는 실패해도 목록 다시 읽기", async () => {
  const s = await readFile(new URL("../src/components/studio/EngineScreen.tsx", import.meta.url), "utf8");
  assert.match(s, /readAtGeneration\(\(\) => reader\.generation, \(\) => engine!\.getImageSystem\(\)\)/);
  assert.match(s, /if \(r\.stale\) return;\s*if \(!r\.ok\) throw r\.error;\s*setPc\(parsePc\(r\.value\)\);/);
  assert.ok(!/setPc\(parsePc\(await engine/.test(s), "세대 비교 없이 바로 넣는 경로가 없다");
  assert.match(s, /shouldAutoCheck\(\{ manage, tries: autoTries, hasPc: !!pc, busy: !!busy \}\)/);
  // deleteSequential 뒤 성공·실패와 상관없이 refresh, 그다음 요약(재호출 반복문 없음)
  assert.match(s, /const run = await deleteSequential\(ids, \(vid\) => engine!\.deleteImageModel\(vid\), alive\);\s*if \(run\.stopped \|\| !alive\(\)\) return;\s*const listed = await refresh\(\);\s*if \(listed === "stale" \|\| !alive\(\)\) return;\s*setDelNote\(\{ name, run, labels, reason: [\s\S]{0,60}, listed \}\);/);
  assert.ok(!/for \(const vid of ids\) await engine!\.deleteImageModel/.test(s));
  // 권한·두 단계 확인 유지
  assert.match(s, /\{manage && c\.installedIds\.length > 0 && \(askFamily === c\.id \?/);
});

test("지운 뒤 목록 확인 — 일부 삭제 성공 뒤 목록 GET 실패면 「다시 읽었습니다」를 붙이지 않음 (Master msg_1d3993455242)", async () => {
  const label = (id) => ({ "z-q8": "Q8_0", "z-bf16": "BF16" })[id] ?? id;
  // 1개 성공·1개 실패 뒤 목록 GET 실패
  const run = await deleteSequential(["z-q8", "z-bf16"], async (id) => {
    if (id === "z-bf16") throw new Error("그리는 중");
  });
  const part = deleteSummary("Z", run, label, "그리는 중", "failed");
  assert.equal(part.ok, false);
  assert.match(part.text, /1개\(Q8_0\)는 지웠고, BF16은\(는\) 지우지 못했습니다\(그리는 중\)\./);
  assert.doesNotMatch(part.text, /목록을 다시 읽었습니다/);
  assert.match(part.text, /목록을 다시 읽지 못해 지금 상태는 확인하지 못했습니다/);
  // 모두 성공했지만 목록 GET 실패 → 성공처럼 보이지 않게(ok=false, 요청 성공과 확인 불가를 나눠 말함)
  const all = deleteSummary("Z", await deleteSequential(["z-q8"], async () => {}), label, null, "failed");
  assert.equal(all.ok, false);
  assert.match(all.text, /지우기 요청 1개\(Q8_0\)가 성공했습니다\. 다만 그림 모델 목록을 다시 읽지 못해/);
  assert.doesNotMatch(all.text, /목록을 다시 읽었습니다|다시 받습니다/);
});

test("지우는 도중 연결·세대 전환 — 다음 DELETE 0, 결과는 stopped(화면 표시 안 함)", async () => {
  const reader = createModelReader();
  const g = reader.generation;
  const alive = () => reader.generation === g;
  const calls = [];
  const run = await deleteSequential(["a", "b", "c"], async (id) => {
    calls.push(id);
    if (id === "a") reader.reset(); // 첫 삭제 응답을 기다리는 동안 연결 해제
  }, alive);
  assert.deepEqual(calls, ["a"], "전환 뒤 추가 DELETE 0");
  assert.deepEqual(run, { deleted: ["a"], failed: null, notTried: ["b", "c"], stopped: true });
  // 시작 전에 이미 바뀌었으면 하나도 보내지 않음
  const calls2 = [];
  const run2 = await deleteSequential(["a"], async (id) => calls2.push(id), () => false);
  assert.deepEqual(calls2, []);
  assert.equal(run2.stopped, true);
  // 기존 흐름(alive 기본값) 유지
  assert.deepEqual((await deleteSequential(["a", "b"], async () => {})).deleted, ["a", "b"]);
});

test("화면 — refresh는 목록 GET 결과(ok·failed·stale)를 돌려주고, 떠난 화면엔 결과를 적지 않음", async () => {
  const s = await readFile(new URL("../src/components/studio/EngineScreen.tsx", import.meta.url), "utf8");
  assert.match(s, /const refresh = useCallback\(async \(\): Promise<"ok" \| "failed" \| "stale"> =>/);
  assert.match(s, /return m && isPaired \? "ok" : "failed";/);
  assert.match(s, /if \(r\.stale\) return "stale";/);
  assert.match(s, /const g = reader\.generation;\s*const alive = \(\) => reader\.generation === g;/);
});

test("목록 확인 실패 → 실제 버튼 「🔄 다시 확인」 → GET 성공 시 그 부분만 복구, 삭제 결과·DELETE 수 유지 (Master msg_00f305ed44c1)", async () => {
  const { recoverListed, noteSummary } = await import("../src/lib/studio/engineActions.ts");
  // 같은 모의 연결: A 지움 · B 실패 · C 미시도
  const deletes = [];
  const run = await deleteSequential(["a", "b", "c"], async (id) => {
    deletes.push(id);
    if (id === "b") throw new Error("그리는 중");
  });
  const labels = { a: "Q8_0", b: "BF16", c: "Q4_K" };
  // 목록 GET 실패
  let note = { name: "Z-Image Turbo", run, labels, reason: "그리는 중", listed: "failed" };
  const failed = noteSummary(note);
  assert.equal(failed.ok, false);
  assert.match(failed.text, /1개\(Q8_0\)는 지웠고, BF16은\(는\) 지우지 못했습니다\(그리는 중\)\. 남은 1개\(Q4_K\)는 건드리지 않았습니다\./);
  assert.match(failed.text, /바로 아래 「🔄 다시 확인」을 눌러 목록만 다시 읽어 주세요\(지우기 요청은 다시 보내지 않습니다\)/);
  assert.doesNotMatch(failed.text, /「다시 검사」/, "숨는 버튼 이름으로 안내하지 않는다");
  // 다시 확인했지만 또 실패 / 연결이 바뀜 → 그대로
  assert.equal(recoverListed(note, "failed"), note);
  assert.equal(recoverListed(note, "stale"), note);
  // 다시 확인 GET 성공 → 목록 확인 실패만 정리, 지운 것·못 지운 것·미시도 유지
  note = recoverListed(note, "ok");
  assert.equal(note.listed, "ok");
  assert.deepEqual(note.run, run);
  const fixed = noteSummary(note);
  assert.match(fixed.text, /1개\(Q8_0\)는 지웠고, BF16은\(는\) 지우지 못했습니다\(그리는 중\)\. 남은 1개\(Q4_K\)는 건드리지 않았습니다\. 목록을 다시 읽었습니다\./);
  assert.doesNotMatch(fixed.text, /확인하지 못했습니다/);
  assert.deepEqual(deletes, ["a", "b"], "다시 확인은 DELETE를 보내지 않는다");
  assert.equal(recoverListed(null, "ok"), null);

  const s = await readFile(new URL("../src/components/studio/EngineScreen.tsx", import.meta.url), "utf8");
  // 「다시 확인」은 목록 GET(refresh)만 하고 결과로 복구만 한다
  const start = s.indexOf("const recheck = () => {");
  const recheck = s.slice(start, s.indexOf("};", start));
  assert.match(recheck, /void refresh\(\)\.then\(\(r\) => setDelNote\(\(d\) => recoverListed\(d, r\)\)\);/);
  assert.ok(!/deleteImageModel|deleteSequential/.test(recheck));
  // 결과 안내와 버튼은 연결 여부 조건 밖(엔진이 꺼져도 보임), 버튼 이름이 안내문과 같다
  const top = s.slice(s.indexOf("🧪 이 PC 검사 · 그림 모델 고르기"), s.indexOf("🔗 내 PC 엔진 연결"));
  assert.match(top, /\)\}\s*\{\/\* 지우기 결과는 연결 상태와 상관없이[\s\S]*?\{delNote && delWhere === "top" && \(\(\) => \{/);
  assert.match(top, /delNote\.listed === "failed" && \([\s\S]{0,80}onClick=\{recheck\}[\s\S]{0,60}🔄 다시 확인/);
  assert.match(s, /setDelNote\(null\);\s*setRootPick\(null\);\s*setOutPick\(null\);\s*setOutput\(null\);\s*\};/, "연결 끊기 때 지난 결과·고른 폴더를 지운다");
});

test("저장 표 지우기 — 실패 뒤 목록 GET 실패 → 다시 확인 GET 1회로 회복, 결과 보존·추가 DELETE 0 (Master msg_bc4e3fc1fd9a)", async () => {
  const { recoverListed, noteSummary } = await import("../src/lib/studio/engineActions.ts");
  // 모의 엔진: DELETE·GET 횟수를 센다. 목록 GET은 처음 실패, 두 번째 성공
  let deletes = 0;
  let gets = 0;
  const listOk = [false, true];
  const del = async (id) => {
    deletes++;
    if (id === "f-bf16") throw new Error("그리는 중");
  };
  const refresh = async () => (listOk[gets++] ? "ok" : "failed");
  // 표에서 한 줄(그 구성 하나) 지우기 → 실패
  const run = await deleteSequential(["f-bf16"], del);
  const listed = await refresh(); // 지운 뒤 목록 GET(실패)
  let note = { name: "FLUX.2 klein 4B", run, labels: { "f-bf16": "BF16" }, reason: "그리는 중", listed };
  const before = noteSummary(note);
  assert.equal(before.ok, false);
  assert.match(before.text, /BF16은\(는\) 지우지 못했습니다\(그리는 중\)\./);
  assert.match(before.text, /목록을 다시 읽지 못해 지금 상태는 확인하지 못했습니다/);
  assert.equal(deletes, 1);
  assert.equal(gets, 1);
  // 「🔄 다시 확인」 = 목록 GET 한 번(DELETE 없음) → 회복
  note = recoverListed(note, await refresh());
  assert.equal(gets, 2, "다시 확인은 GET 한 번");
  assert.equal(deletes, 1, "다시 확인은 DELETE를 보내지 않는다");
  const after = noteSummary(note);
  assert.match(after.text, /BF16은\(는\) 지우지 못했습니다\(그리는 중\)\. 목록을 다시 읽었습니다\./, "기존 결과 문구 보존 + 확인 실패만 정리");

  const s = await readFile(new URL("../src/components/studio/EngineScreen.tsx", import.meta.url), "utf8");
  const sec = s.slice(s.indexOf("💾 그림 모델 저장 공간"), s.indexOf("{!manage ? (", s.indexOf("💾 그림 모델 저장 공간")));
  // 표 결과 블록은 목록 조건(!paired || !models || models.reason) 분기가 닫힌 뒤 — 표가 사라져도 남는다
  const cond = sec.indexOf("{!paired || !models || models.reason ? (");
  const block = sec.indexOf('{delNote && delWhere === "table" && (() => {');
  assert.ok(cond >= 0 && block > cond, "조건 뒤에 있다");
  assert.match(sec.slice(cond, block), /\n {8}\)\}\n/, "조건 분기가 닫힌 다음");
  assert.match(sec.slice(block), /delNote\.listed === "failed" && \([\s\S]{0,80}onClick=\{recheck\}[\s\S]{0,60}🔄 다시 확인/);
  // 상단 지우기 흐름·초점·취소 그대로
  assert.match(s, /\{delNote && delWhere === "top" && \(\(\) => \{/);
  assert.match(s, /autoFocus onClick=\{\(\) => setAskFamily\(null\)\}/);
});

test("저장 표 375px — 이름 한 줄 전체·크기/상태/지우기는 다음 줄, 넓은 화면은 4칸 격자 유지, 사용 중은 지우기 없음", async () => {
  const p = await readFile(new URL("../src/components/studio/EnginePanels.tsx", import.meta.url), "utf8");
  const t = p.slice(p.indexOf("export function ModelStorageTable"));
  assert.match(t, /const row = "flex flex-col gap-1\.5[^"]*sm:grid sm:grid-cols-\[minmax\(0,1fr\)_4\.5rem_5\.5rem_6\.5rem\]/, "좁으면 세로, sm 이상 4칸");
  assert.match(t, /className="hidden grid-cols-\[[^"]*sm:grid"/, "머리 줄은 넓은 화면에서만");
  assert.match(t, /block break-words font-bold sm:truncate/, "좁으면 이름을 자르지 않고 줄바꿈");
  assert.match(t, /flex flex-wrap items-center gap-2 sm:contents/, "크기·상태·지우기는 이름 아래 한 줄(줄바꿈 허용)");
  assert.match(t, /manage &&\s*r\.canDelete &&/, "지우기는 관리 기능 + 지금 안 씀만");
  const { storageGroups } = await import("../src/lib/studio/engineView.ts");
  const g = storageGroups({ defaultId: "a", installed: ["a", "b"], families: [{ id: "z-image-turbo", name: "Z", variants: [{ id: "a", status: "available", installed: true }, { id: "b", status: "available", installed: true }] }] });
  assert.deepEqual(g[0].rows.map((r) => [r.id, r.state, r.canDelete]), [["a", "in-use", false], ["b", "idle", true]]);
});
