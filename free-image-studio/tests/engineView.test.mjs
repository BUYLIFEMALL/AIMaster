// 내 PC 엔진 화면 — 음악 방식으로 옮긴 판단 함수(이 PC 검사·추천 구성·시스템 표·저장 공간·속도 표). 엔진·DB 없음.
import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { SPEED_ROWS, parsePc, recommended, storageSummary, systemRows } from "../src/lib/studio/engineView.ts";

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

test("저장 공간 요약 — 받아 둔 것 합·기본 판이 아닌 것(돌려받을 수 있는 공간)·여유", () => {
  const st = storageSummary(MODELS, parsePc(SYS));
  assert.equal(st.installedCount, 2);
  assert.equal(st.installedBytes, 14 * GiB);
  assert.equal(st.removableBytes, 8 * GiB);
  assert.equal(st.free, 530);
  assert.deepEqual(storageSummary(null, null), { installedCount: 0, installedBytes: 0, removableBytes: 0, free: null });
});

test("속도 표 — 실측값과 「아직 측정 전」만", () => {
  assert.equal(SPEED_ROWS.length, 4);
  for (const r of SPEED_ROWS) assert.ok(/약 \d/.test(r.speed) || r.speed === "아직 측정 전", r.pc);
});

test("화면 연결 — 묶음 머리 두 개, PC 보호 카드, 검사 결과·저장 공간은 관리 칸 안, 속도 표", async () => {
  const s = await readFile(new URL("../src/components/studio/EngineScreen.tsx", import.meta.url), "utf8");
  assert.ok(s.includes('<SectionHead title="⚙️ 공통 — 엔진 설치·연결"') && s.includes('<SectionHead title="🎨 그림용"'));
  assert.ok(s.indexOf("<PcProtectionNotice />") < s.indexOf("스마트 앱 컨트롤이 … 앱을 차단했습니다"));
  assert.ok(s.includes("<PcCheckView pc={pc} models={models} />") && s.includes("<StorageView pc={pc} models={models} />") && s.includes("<SpeedTable />"));
  assert.ok(s.indexOf("<PcCheckView") > s.indexOf("{!manage ? ("), "PC 검사는 관리 기능이 있는 엔진(0.8.7)에서만");
  assert.ok(!/function parsePc/.test(s), "사양 해석은 engineView 한 곳");
});
