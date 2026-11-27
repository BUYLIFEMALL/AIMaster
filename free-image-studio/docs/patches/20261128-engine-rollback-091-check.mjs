// 되돌리기 모의 — 공개 0.9.1 엔진(20e54be85)의 실제 함수로, 새 엔진이 저장한 비교 작업을 읽힌다(네트워크 0)
import { pathToFileURL } from "node:url";
import { mkdtemp, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
const OLD = process.argv[2];
const { isScopedArtJob, cleanArtPrompt, createImageArt } = await import(pathToFileURL(path.join(OLD, "src/imageArt.mjs")).href);
const PLACEHOLDER = "새 엔진에서만 그릴 수 있는 그림 모델 작업입니다";
const job = {
  id: "11111111-1111-4111-8111-111111111111", kind: "art", title: "비교", site: "https://free-image-studio.buylife.xyz", scope: "s1",
  clientRequestId: "req-aaaaaaaa", digest: "0".repeat(64), track: { id: "x" },
  task: { prompt: PLACEHOLDER, promptV2: "a red apple on a wooden table", variantKey: "z-image-turbo:q8_0", installedOnly: true },
};
console.log("0.9.1 저장 검사 통과(대기열을 닫지 않음):", isScopedArtJob(job));
let promptErr = "";
try { cleanArtPrompt(job.task.prompt); } catch (e) { promptErr = e.message; }
console.log("0.9.1 prompt 칸 판정:", promptErr ? `그 건만 실패 — ${promptErr}` : "통과(위험)");
const calls = [];
globalThis.fetch = async (u) => { calls.push(String(u)); throw new Error("막음"); };
const dir = await mkdtemp(path.join(os.tmpdir(), "rb091-"));
try {
  const art = createImageArt({ dataDir: () => dir, getSystem: async () => ({ platform: "win32", arch: "x64", gpuVendor: "NVIDIA", vramGb: 16, ramGb: 32, freeGb: 500 }) });
  let runErr = "";
  try { await art.run(job, undefined, () => {}); } catch (e) { runErr = e.message; }
  console.log("0.9.1 실행 결과:", runErr || "(오류 없음)");
  console.log("0.9.1 네트워크 호출 수(받기 시작 여부):", calls.length);
} finally {
  await rm(dir, { recursive: true, force: true });
}
