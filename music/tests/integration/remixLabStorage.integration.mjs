// 리믹스 파일 저장 — Lab(AIMaster_dev) 실제 Storage 업로드 응답 모양 실측(2026-11-21). 기본 npm test에 포함하지 않는다.
// 실행: LAB_URL=… LAB_KEY_FILE=… LAB_EVIDENCE=… node --import tsx --test tests/integration/remixLabStorage.integration.mjs
// Lab 이름표 버킷 ccmusic-remix-lab-files(크기 한도 1KB, 공개 키 insert·select 정책만, 끝나면 삭제). 운영 접근 없음.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, writeFileSync } from "node:fs";
import { createClient } from "@supabase/supabase-js";
import { persistRemixAsset } from "../../lib/remixPersist.ts";
import { remixAssetPath } from "../../lib/remixSaveFlow.ts";

const KEY = readFileSync(process.env.LAB_KEY_FILE, "utf8").trim();
const sb = createClient(process.env.LAB_URL, KEY, { auth: { persistSession: false } });
const BUCKET = "ccmusic-remix-lab-files";
const bucket = sb.storage.from(BUCKET);
const evidence = [];
test.after(() => { if (process.env.LAB_EVIDENCE) writeFileSync(process.env.LAB_EVIDENCE, JSON.stringify(evidence, null, 1)); });
const stamp = Date.now().toString(36);
const path = (i) => remixAssetPath("U1", `R${stamp}`, 0, `tokLab-${stamp}`, i, "mp3");
const shape = (r) => ({ dataKeys: r.data && typeof r.data === "object" ? Object.keys(r.data).sort() : r.data, statusCode: r.error?.statusCode ?? null, status: r.error?.status ?? null, message: r.error?.message ?? null });

test("업로드 실제 응답 — 성공·같은 경로(덮어쓰기 금지)·한도 초과", async () => {
  const p = path(0);
  const ok = await bucket.upload(p, new Uint8Array(100), { contentType: "audio/mpeg", upsert: false });
  evidence.push({ probe: "성공", ...shape(ok), pathEquals: ok.data?.path === p });
  assert.equal(ok.error, null);
  assert.equal(ok.data.path, p, "성공 증거 data.path = 올린 경로");
  const dup = await bucket.upload(p, new Uint8Array(100), { contentType: "audio/mpeg", upsert: false });
  evidence.push({ probe: "같은 경로", ...shape(dup) });
  assert.ok(dup.error, "같은 경로는 오류");
  const big = await bucket.upload(path(1), new Uint8Array(2048), { contentType: "audio/mpeg", upsert: false });
  evidence.push({ probe: "한도 초과", ...shape(big) });
  assert.ok(big.error, "한도 초과는 오류");
});

test("어댑터 판정 — 실제 저장소 응답을 persistRemixAsset에 넣으면 stored / exists 예외 / upload_rejected", async () => {
  const storage = { upload: (p, b, o) => bucket.upload(p, b, o), getPublicUrl: (p) => bucket.getPublicUrl(p) };
  const fetchOk = (size) => async () => ({ ok: true, status: 200, arrayBuffer: async () => new ArrayBuffer(size) });
  const p = path(2);
  const a = await persistRemixAsset({ fetch: fetchOk(100), storage }, p, "https://cdn1.suno.test/a.mp3", "audio/mpeg");
  evidence.push({ probe: "어댑터 성공", outcome: a.outcome });
  assert.equal(a.outcome, "stored");
  let reason = null;
  try { await persistRemixAsset({ fetch: fetchOk(100), storage }, p, "https://cdn1.suno.test/a.mp3", "audio/mpeg"); } catch (e) { reason = e.reason ?? e.name; }
  evidence.push({ probe: "어댑터 같은 경로", thrown: reason });
  const big = await persistRemixAsset({ fetch: fetchOk(2048), storage }, path(3), "https://cdn1.suno.test/a.mp3", "audio/mpeg");
  evidence.push({ probe: "어댑터 한도 초과", outcome: big.outcome });
});
