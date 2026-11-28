// 내 PC 엔진 화면 — 음악 방식으로 옮긴 판단 함수(이 PC 검사·추천 구성·시스템 표·저장 공간·속도 표). 엔진·DB 없음.
import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { stripTypeScriptTypes } from "node:module";
import { newerThan } from "../src/lib/studio/engineDownload.ts";
import { parseRoot, shownPath } from "../src/lib/studio/folderView.ts";
import { SPEED_ROWS, needSpace, parsePc, recommended, recommendedRows, storageSummary, systemRows } from "../src/lib/studio/engineView.ts";

const GiB = 1024 ** 3;
const SYS = { system: { os: "Windows 11", arch: "x64", cpu: "Test CPU", cores: 22, ramGb: 32, gpu: "NVIDIA GeForce RTX 5080", gpuVendor: "NVIDIA", vramGb: 16, driver: "581.0", freeGb: 530 }, image: { build: { id: "cuda", label: "CUDA" }, recommendedId: "flux-q8", reason: "" } };
const MODELS = {
  recommendedId: "flux-q8",
  defaultId: "flux-q8",
  installed: ["flux-q8", "zimg-q8"],
  families: [
    { id: "flux", name: "FLUX.2 klein", variants: [{ id: "flux-q8", family: "flux", status: "available", quant: "Q8_0", installed: true, downloadBytes: 6 * GiB }, { id: "flux-q4", family: "flux", status: "available", quant: "Q4_0", downloadBytes: 3 * GiB }] },
    { id: "zimg", name: "Z-Image Turbo", variants: [{ id: "zimg-q8", family: "zimg", status: "available", quant: "Q8_0", installed: true, downloadBytes: 8 * GiB }] },
  ],
};

test("PC 정보 읽기 — 정해진 칸만, 이상한 값은 빈 값", () => {
  const pc = parsePc(SYS);
  assert.equal(pc.gpu, "NVIDIA GeForce RTX 5080");
  assert.equal(pc.build, "CUDA");
  assert.equal(pc.cores, 22);
  const bad = parsePc({ system: { ramGb: "32", vramGb: -1, gpu: 5, os: "x".repeat(500) }, image: null });
  assert.equal(bad.ram, null);
  assert.equal(bad.vram, null);
  assert.equal(bad.gpu, "");
  assert.equal(bad.os.length, 200);
  assert.equal(parsePc(null).build, "");
});

test("시스템 표 — NVIDIA는 좋음, 아니면 확인할 점, 값 없으면 확인 불가", () => {
  const ok = systemRows(parsePc(SYS));
  assert.ok(ok.every((r) => r.state === "ok"), JSON.stringify(ok.filter((r) => r.state !== "ok")));
  const arc = systemRows(parsePc({ system: { ...SYS.system, gpu: "Intel(R) Arc(TM) Graphics", gpuVendor: "Intel" } }));
  const g = arc.find((r) => r.label === "그래픽카드");
  assert.equal(g.state, "check");
  assert.match(g.note, /수 분/);
  const none = systemRows(parsePc({}));
  assert.ok(none.every((r) => r.state === "unknown" && r.value === "확인 불가"));
});

test("여유 공간 — 처음 받을 모델보다 적으면 확인할 점", () => {
  const pc = parsePc({ system: { ...SYS.system, freeGb: 2 } });
  const row = systemRows(pc, 6 * GiB).find((r) => r.label === "모델 폴더 여유 공간");
  assert.equal(row.state, "check");
  assert.match(row.note, /모델 폴더 옮기기/);
  assert.equal(systemRows(parsePc(SYS), 6 * GiB).find((r) => r.label === "모델 폴더 여유 공간").state, "ok");
});

test("추천 구성 — 엔진 추천 → PC 추천 → 기본 판 → 쓸 수 있는 첫 구성", () => {
  assert.equal(recommended(MODELS, null).variant.id, "flux-q8");
  assert.equal(recommended({ ...MODELS, recommendedId: null }, parsePc({ image: { recommendedId: "zimg-q8" } })).variant.id, "zimg-q8");
  assert.equal(recommended({ ...MODELS, recommendedId: null, defaultId: null }, null).variant.id, "flux-q8");
  assert.equal(recommended(null, null), null);
});

test("추천 구성 상자 줄 — 무료음악 순서(주 모델→판→기능→저장 형식→처음 받을 모델→동작 방식), 모르면 엔진이 정함", () => {
  const rows = recommendedRows(MODELS, parsePc(SYS));
  assert.deepEqual(rows.map(([k]) => k), ["그림 모델", "모델 판", "엔진 권장 그래픽 메모리", "기본 엔진", "고를 수 있는 그림 모델", "받아 둔 모델", "저장 형식", "처음 받을 모델", "동작 방식"]);
  const v = Object.fromEntries(rows);
  assert.equal(v["그림 모델"], "FLUX.2 klein");
  assert.equal(v["모델 판"], "Q8_0");
  assert.equal(v["엔진 권장 그래픽 메모리"], "엔진이 정함");
  assert.equal(v["고를 수 있는 그림 모델"], "2개 계열");
  assert.equal(v["받아 둔 모델"], "2개");
  assert.equal(v["처음 받을 모델"], "받아 둠");
  assert.equal(v["동작 방식"], "CUDA");
  const known = recommendedRows({ ...MODELS, families: [{ id: "z-image-turbo", name: "Z-Image Turbo", variants: [{ id: "z:q8", family: "z-image-turbo", status: "available", quant: "Q8_0", recVramGB: 12, downloadBytes: 8 * GiB }] }], recommendedId: "z:q8", installed: [] }, parsePc(SYS));
  assert.equal(known[0][0], "그림(상업용)");
  assert.equal(Object.fromEntries(known)["엔진 권장 그래픽 메모리"], "12GB 이상");
  const empty = Object.fromEntries(recommendedRows(null, parsePc({})));
  assert.equal(empty["그림 모델"], "엔진이 정함");
  assert.equal(empty["받아 둔 모델"], "모델 목록 확인 전");
  assert.equal(empty["동작 방식"], "확인 불가");
});

test("필요 공간 합계 경계 — 받아 둠일 때만 「없음(받아 둠)」, 받기 전 크기 모름은 「크기 모름」, 아는 크기는 실제 값 (Mac msg_6a4f42bc9292)", () => {
  const one = (variant, extra = {}) => ({ recommendedId: variant.id, defaultId: variant.id, installed: [], families: [{ id: "f", name: "F", variants: [variant] }], ...extra });
  const pc = parsePc(SYS); // 여유 530GB
  // 받기 전 · 크기 미상(칸 없음·0·음수·NaN) → 크기 모름, 모자람 판단 안 함
  for (const downloadBytes of [undefined, 0, -1, Number.NaN]) {
    const r = needSpace(one({ id: "v", family: "f", status: "available", downloadBytes }), pc);
    assert.deepEqual([r.kind, r.text, r.short], ["unknown", "크기 모름", false], String(downloadBytes));
    assert.notEqual(r.text, "없음(받아 둠)");
  }
  // 받아 둠(구성 칸 또는 엔진 목록) → 없음(받아 둠)
  assert.equal(needSpace(one({ id: "v", family: "f", status: "available", installed: true }), pc).text, "없음(받아 둠)");
  assert.equal(needSpace(one({ id: "v", family: "f", status: "available", downloadBytes: 6 * GiB }, { installed: ["v"] }), pc).kind, "installed");
  // 받기 전 · 아는 크기 → 실제 값, 여유가 크기+5GB보다 적을 때만 모자람
  const known = needSpace(one({ id: "v", family: "f", status: "available", downloadBytes: 6 * GiB }), pc);
  assert.deepEqual([known.kind, known.text, known.short], ["known", "약 6.0GB", false]);
  assert.equal(needSpace(one({ id: "v", family: "f", status: "available", downloadBytes: 6 * GiB }), parsePc({ system: { ...SYS.system, freeGb: 10 } })).short, true);
  assert.equal(needSpace(one({ id: "v", family: "f", status: "available", downloadBytes: 6 * GiB }), parsePc({ system: { ...SYS.system, freeGb: 11 } })).short, false);
  // 추천 없음 → 엔진이 정함
  assert.equal(needSpace(null, pc).text, "엔진이 정함");
  // 줄·합계 같은 판정 — Infinity(JSON 1e309 디코딩)·NaN·0·음수·문자열은 둘 다 「크기 모름」(Mac msg_66e72d313dea)
  const decoded = JSON.parse('{"downloadBytes":1e309}').downloadBytes;
  assert.equal(decoded, Infinity);
  for (const downloadBytes of [decoded, -Infinity, Number.NaN, 0, -1, "6"]) {
    const m = one({ id: "v", family: "f", status: "available", downloadBytes });
    assert.equal(needSpace(m, pc).text, "크기 모름", `합계 ${String(downloadBytes)}`);
    const row = Object.fromEntries(recommendedRows(m, pc))["처음 받을 모델"];
    assert.equal(row, "크기 모름", `줄 ${String(downloadBytes)}`);
    assert.ok(!/Infinity|NaN/.test(row));
    assert.ok(systemRows(pc, downloadBytes).every((r) => !/Infinity|NaN/.test(`${r.value}${r.note ?? ""}`)), `여유 공간 줄 ${String(downloadBytes)}`);
  }
  assert.equal(storageSummary(one({ id: "v", family: "f", status: "available", installed: true, downloadBytes: decoded }), pc).installedBytes, 0, "받아 둔 합계에 Infinity를 더하지 않음");
  // 받아 둠이면 크기가 Infinity여도 줄·합계 모두 받아 둠
  const inst = one({ id: "v", family: "f", status: "available", installed: true, downloadBytes: decoded });
  assert.equal(needSpace(inst, pc).text, "없음(받아 둠)");
  assert.equal(Object.fromEntries(recommendedRows(inst, pc))["처음 받을 모델"], "받아 둠");
  // 아는 크기는 줄·합계가 같은 값
  const k = one({ id: "v", family: "f", status: "available", downloadBytes: 6 * GiB });
  assert.equal(needSpace(k, pc).text, `약 ${Object.fromEntries(recommendedRows(k, pc))["처음 받을 모델"]}`);
  // 처음 받을 모델 줄도 엔진의 받아 둔 목록을 따른다
  assert.equal(Object.fromEntries(recommendedRows(one({ id: "v", family: "f", status: "available" }, { installed: ["v"] }), pc))["처음 받을 모델"], "받아 둠");
});

test("저장 공간 요약 — 받아 둔 것 합·기본 판이 아닌 것(돌려받을 수 있는 공간)·여유", () => {
  const st = storageSummary(MODELS, parsePc(SYS));
  assert.equal(st.installedCount, 2);
  assert.equal(st.installedBytes, 14 * GiB);
  assert.equal(st.removableBytes, 8 * GiB);
  assert.equal(st.free, 530);
  assert.deepEqual(storageSummary(null, null), { known: false, installedCount: 0, installedBytes: 0, removableBytes: 0, free: null });
});

test("속도 표 — 실측값과 「아직 측정 전」만", () => {
  assert.equal(SPEED_ROWS.length, 4);
  for (const r of SPEED_ROWS) assert.ok(/약 \d/.test(r.speed) || r.speed === "아직 측정 전", r.pc);
});

test("화면 연결 — 묶음 머리 두 개, PC 보호 카드, 검사 결과·저장 공간은 관리 칸 안, 속도 표", async () => {
  const s = await readFile(new URL("../src/components/studio/EngineScreen.tsx", import.meta.url), "utf8");
  assert.ok(s.includes('<SectionHead title="⚙️ 공통 — 엔진 설치·연결"') && s.includes('<SectionHead title="🎨 그림용"'));
  assert.ok(s.indexOf("<PcProtectionNotice />") < s.indexOf("스마트 앱 컨트롤이 … 앱을 차단했습니다"));
  assert.ok(s.includes("<PcCheckView pc={pc} models={models} />") && s.includes("<StorageView pc={pc} models={models} savesToOutput={hasOutput} />") && s.includes("<SpeedTable />"));
  assert.match(s, /\{manage \? \([\s\S]{0,120}<PcCheckView pc=\{pc\} models=\{models\} \/>/, "PC 검사는 관리 기능이 있는 엔진(0.8.7+)에서만 — 맨 위 칸(2026-11-25 무료음악 배치)");
  assert.ok(!/function parsePc/.test(s), "사양 해석은 engineView 한 곳");
  const p = await readFile(new URL("../src/components/studio/EnginePanels.tsx", import.meta.url), "utf8");
  assert.match(p, /savesToOutput \? "완성 이미지는 위 「그림 저장 폴더」에 저장됩니다\." : "완성 이미지는 「작업 결과 갤러리」에서 저장하거나 내려받을 수 있습니다\."/);
  assert.match(s, /Windows 10·11 64비트용 공용 엔진입니다/);
  assert.match(s, /첫 생성에는 모델을 받는 시간이 더해지며, 진행은 작업 대기열에서 확인합니다/);
  assert.match(s, /const modelFolder = mine && paired \? reportedModelFolder\(mine, models\) : ""/);
  const modelFolder = s.indexOf("현재 그림 모델 폴더");
  assert.ok(modelFolder > s.indexOf("💾 그림 모델 저장 공간") && modelFolder < s.indexOf("그림 모델 폴더 옮기기(다른 드라이브로)", modelFolder));
  assert.match(s, /data-testid="current-image-model-folder"[^>]+>\{modelFolder\}/);
});

test("현재 모델 폴더는 0.9.1+의 가린 표시값만 허용하고 이동·예외·누락 시 표시하지 않는다", async () => {
  const s = await readFile(new URL("../src/components/studio/EngineScreen.tsx", import.meta.url), "utf8");
  const source = s.match(/function reportedModelFolder\([\s\S]*?\n\}/)?.[0];
  assert.ok(source, "화면이 쓰는 실제 경로 판단 함수");
  const show = new Function("newerThan", "parseRoot", "shownPath", stripTypeScriptTypes(source) + "\nreturn reportedModelFolder;")(newerThan, parseRoot, shownPath);
  const folderShown = "C:\\Users\\…\\AIMaster\\Image_Model";
  const dir = "C:\\Users\\private-name\\Stale";
  const root = { shown: "D:\\SharedRoot", move: { state: "idle" } };
  const models = { folderShown, dir, root };

  assert.equal(show("0.9.1", models), folderShown);
  assert.equal(show("0.9.2", { folderShown: "/Users/…/AIMaster/Image_Model" }), "/Users/…/AIMaster/Image_Model");
  assert.equal(show("0.9.0", { dir, root }), "");
  assert.equal(show("0.9.0", models), "");
  assert.equal(show("unknown", models), "");
  assert.equal(show("0.9.1", null), "");
  assert.equal(show("0.9.1", { dir, root }), "");
  assert.equal(show("0.9.1", { ...models, folderShown: dir }), "");
  assert.equal(show("0.9.1", { ...models, folderShown: "/Users/private-name/Models" }), "");
  assert.equal(show("0.9.1", { ...models, folderShown: "\\\\server\\private-share" }), "");
  assert.equal(show("0.9.1", { ...models, moving: { done: 1, total: 2 } }), "");
  assert.equal(show("0.9.1", { ...models, moveFailed: true }), "");
  assert.equal(show("0.9.1", { ...models, reason: "모델 조회 실패" }), "");
  for (const state of ["copying", "recovering", "failed", "unexpected"]) {
    assert.equal(show("0.9.1", { ...models, root: { ...root, move: { state } } }), "", state);
  }
});

test("누락값: 사양 {}·정보 부족은 확인 불가, 모델 목록 미확인과 확인된 0개를 구분 (msg_e12ce8a93d64)", async () => {
  const { pcVerdict } = await import("../src/lib/studio/engineView.ts");
  assert.equal(pcVerdict(systemRows(parsePc({}))), "unknown", "빈 사양");
  assert.equal(pcVerdict(systemRows(parsePc({ system: { os: "Windows 11", ramGb: 32 } }))), "unknown", "그래픽카드 모름");
  assert.equal(pcVerdict(systemRows(parsePc({ system: { gpu: "RTX 5080", gpuVendor: "NVIDIA" } }))), "unknown", "운영체제 모름");
  assert.equal(pcVerdict(systemRows(parsePc(SYS))), "ok");
  assert.equal(pcVerdict(systemRows(parsePc({ system: { ...SYS.system, gpu: "Intel Arc", gpuVendor: "Intel" } }))), "check");
  // 목록 미확인(null·families 없음) vs 확인된 0개
  assert.equal(storageSummary(null, null).known, false);
  assert.equal(storageSummary({ recommendedId: "x" }, null).known, false);
  const empty = storageSummary({ families: [], installed: [] }, null);
  assert.equal(empty.known, true);
  assert.equal(empty.installedCount, 0);
  assert.equal(storageSummary(MODELS, null).known, true);
  const ui = await readFile(new URL("../src/components/studio/EnginePanels.tsx", import.meta.url), "utf8");
  assert.ok(ui.includes("const verdict = pcVerdict(rows);") && ui.includes("확인 불가입니다"));
  assert.equal((ui.match(/!st\.known \? "모델 목록 확인 전"/g) ?? []).length, 2, "저장·회수 칸 둘 다");
  // 추천 구성 줄 계산은 engineView.ts recommendedRows로 옮김(2026-11-28 음악 화면 모양 맞추기) — 그 파일에서 같은 구분을 확인
  const view = await readFile(new URL("../src/lib/studio/engineView.ts", import.meta.url), "utf8");
  assert.ok(view.includes("st.known ? `${st.installedCount}개` : \"모델 목록 확인 전\""), "추천 구성 카드의 받아 둔 모델");
  assert.ok(ui.includes("recommendedRows(models, pc)"), "추천 구성 카드가 recommendedRows를 쓴다");
});

test("속도 표는 세 열을 표시하고 측정 근거는 표 아래 안내로 제공한다", async () => {
  const rtx = SPEED_ROWS.find((r) => r.pc.includes("RTX 5080"));
  const arc = SPEED_ROWS.find((r) => r.pc.includes("Arc"));
  assert.equal(rtx.speed, "FLUX.2 klein 약 8초 · Z-Image Turbo 약 14초");
  assert.match(rtx.basis, /48장 반복 측정의 가운데값/);
  assert.equal(arc.speed, "FLUX.2 klein 약 3분 20초 · Z-Image Turbo 약 8분 20초");
  assert.match(arc.basis, /1장씩 1회 측정/);
  assert.ok(!/가운데값/.test(arc.basis));
  for (const r of SPEED_ROWS.filter((x) => x.speed === "아직 측정 전")) assert.equal(r.basis, "—");
  const ui = await readFile(new URL("../src/components/studio/EnginePanels.tsx", import.meta.url), "utf8");
  const speedTable = ui.slice(ui.indexOf("export function SpeedTable()"), ui.indexOf("export function ModelStorageTable("));
  const headings = [...speedTable.matchAll(/<th scope="col"[^>]*>([^<]+)<\/th>/g)].map(([, title]) => title);
  assert.deepEqual(headings, ["PC 종류", "동작 방식", "한 장 (1024×1024)"]);
  assert.doesNotMatch(speedTable, /측정 근거|\br\.basis\b/);
  assert.match(speedTable, /RTX 5080은 모델마다 48장을 반복해 그린 가운데값/);
  assert.match(speedTable, /내장 그래픽\(Arc\)은 모델마다 1장씩 한 번 잰 값/);
});

test("그림 모델 구성 고르기·사용할 그림 엔진 — 무료음악 화면 방식(2026-11-25 주인님 「똑같이 기능 추가해놔」)", async () => {
  const { variantOptions, variantVerdict, engineCards } = await import("../src/lib/studio/engineView.ts");
  const models = {
    defaultId: "z-q8",
    recommendedId: "z-q8",
    installed: ["z-q8", "f-q4"],
    families: [
      { id: "z-image-turbo", name: "Z-Image Turbo", variants: [
        { id: "z-q8", family: "z-image-turbo", status: "available", quant: "Q8_0", note: "원본과 거의 같은 품질", installed: true, downloadBytes: 7 * 1024 ** 3 },
        { id: "z-bf16", family: "z-image-turbo", status: "available", quant: "BF16", tight: true, reason: "그래픽 메모리 빠듯", downloadBytes: 12 * 1024 ** 3 },
      ] },
      { id: "flux2-klein-4b", name: "FLUX.2 klein 4B", variants: [
        { id: "f-q4", family: "flux2-klein-4b", status: "slow", quant: "Q4_0", reason: "내장 그래픽", installed: true, downloadBytes: 3 * 1024 ** 3 },
        { id: "f-bf16", family: "flux2-klein-4b", status: "unavailable", quant: "BF16", reason: "그래픽 메모리 부족" },
      ] },
      { id: "new-model", name: "새 모델", variants: [] },
    ],
  };
  const opts = variantOptions(models, null);
  assert.equal(opts.length, 4);
  assert.match(opts[0].label, /^Z-Image Turbo · Q8_0 · 원본과 거의 같은 품질 · 이 PC에 추천 · 지금 사용 중$/);
  assert.ok(opts[0].isDefault && opts[0].isRecommended);
  assert.match(opts[3].label, /이 PC에서 못 씀/);
  // 판정은 엔진이 매긴 상태를 그대로 문장으로
  assert.equal(variantVerdict(opts[0].variant, "Z").title, "이 PC에서 쓸 수 있습니다");
  assert.equal(variantVerdict(opts[0].variant, "Z").need, "이미 받아 둠");
  assert.match(variantVerdict(opts[1].variant, "Z").title, /빠듯/);
  assert.match(variantVerdict(opts[1].variant, "Z").need, /약 12\.0GB 받기/);
  assert.equal(variantVerdict(opts[2].variant, "F").tone, "check");
  assert.equal(variantVerdict(opts[3].variant, "F").tone, "no");
  // 엔진 목록: 두 가족 상업용(Apache-2.0), 모르는 가족은 「사용 조건 확인 전」, 받아 둔 구성만 지우기 대상
  const cards = engineCards(models);
  assert.deepEqual(cards.map((c) => [c.id, c.use, c.isDefault, c.installedIds]), [
    ["z-image-turbo", "commercial", true, ["z-q8"]],
    ["flux2-klein-4b", "commercial", false, ["f-q4"]],
    ["new-model", "unknown", false, []],
  ]);
  assert.equal(cards[1].usableCount, 1);
  assert.deepEqual(engineCards(null), []);

  const s = await readFile(new URL("../src/components/studio/EngineScreen.tsx", import.meta.url), "utf8");
  // 맨 위 칸은 공통 묶음 머리 바로 아래, 연결 칸보다 앞(무료음악과 같은 자리)
  assert.ok(s.indexOf("🧪 이 PC 검사 · 그림 모델 고르기") > s.indexOf("⚙️ 공통 — 엔진 설치·연결") && s.indexOf("🧪 이 PC 검사 · 그림 모델 고르기") < s.indexOf("🔗 내 PC 엔진 연결"));
  // 관리 기능이 있으면 버튼 없이 한 번 자동 검사, 「다시 검사」로 다시
  assert.match(s, /if \(!shouldAutoCheck\(\{ manage, tries: autoTries, hasPc: !!pc, busy: !!busy \}\)\) return;/);
  assert.match(s, /setAutoTries\(\(n\) => n \+ 1\);\s*void checkPc\(\);\s*\}, autoTries === 0 \? 0 : 1500\);/, "들어오자마자 시작, 두 번째는 1.5초 뒤");
  assert.match(s, /const autoPending = manage && !pc && autoTries < AUTO_CHECK_TRIES;/);
  assert.match(s, /busy === "pc" \|\| autoPending \? "이 PC를 검사하는 중입니다…"/, "자동 검사가 남아 있으면 버튼 안내 대신 검사 중");
  assert.match(s, /setAutoTries\(0\);/, "연결을 끊으면 다시 자동 검사");
  assert.match(s, /onClick=\{recheckAll\}[\s\S]{0,120}🔄 다시 검사/);
  // 엔진별 지우기는 관리 기능이 있을 때만, 두 번 확인
  assert.match(s, /\{manage && c\.installedIds\.length > 0 && \(askFamily === c\.id \?/);
  assert.match(s, /정말 지우기\(\$\{c\.installedIds\.length\}개\)/);
  // 구성 고르기는 엔진 판정을 그대로(못 쓰는 구성은 「이 구성으로 쓰기」를 막음)
  assert.match(s, /disabled=\{!!busy \|\| cur\.variant\.status === "unavailable"\}/);
});

test("이 PC 검사 첫 표시(주인님 「무료음악 자동화처럼 바로 보이게」) — 첫 상태 읽기 전에는 연결 안내 대신 확인 중", async () => {
  const { readFileSync } = await import("node:fs");
  const s = readFileSync(new URL("../src/components/studio/EngineScreen.tsx", import.meta.url), "utf8");
  assert.match(s, /const \[statusRead, setStatusRead\] = useState\(false\);/);
  assert.match(s, /setFeatures\([^\n]*\n\s*setStatusRead\(true\);/, "상태를 읽으면 표시");
  assert.match(s, /if \(g !== reader\.generation \|\| !lock\.claim\(n\)\) return "stale";\s*setModels\(\(current\) => current\?\.folderShown \? \{ \.\.\.current, folderShown: undefined \} : current\);\s*setStatusRead\(true\);[^\n]*\n\s*return "failed";/, "엔진이 꺼져 있어도 읽기는 끝남");
  assert.match(s, /\{!statusRead \? \(\s*<p[^>]*>엔진 상태를 확인하는 중입니다…<\/p>\s*\) : !online \|\| !paired \? \(/);
});
