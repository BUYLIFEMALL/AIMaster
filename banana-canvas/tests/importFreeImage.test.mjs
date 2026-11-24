// 2026-11-25 무료 이미지 → 바나나 캔버스 보내기 받는 경로 — 소스 연결 확인(실제 DB·저장소 없음)
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = (rel) => readFileSync(new URL(`../src/${rel}`, import.meta.url), "utf8");

test("무료 이미지 받는 경로: 그 주소만 CORS·다른 출처 403·권한 확인·공용 본문 읽기·같은 저장 규칙", () => {
  const api = read("app/api/import-free-image/route.ts");
  assert.match(api, /const FREE_IMAGE_ORIGIN = "https:\/\/free-image-studio\.buylife\.xyz";/);
  assert.doesNotMatch(api, /export const FREE_IMAGE_ORIGIN/, "경로 파일은 정해진 이름만 내보낸다");
  assert.doesNotMatch(api, /Access-Control-Allow-Origin": "\*"/);
  assert.match(api, /if \(request\.headers\.get\("origin"\) !== FREE_IMAGE_ORIGIN\) return json\(\{ error: "AI 무료 이미지 화면에서만 보낼 수 있습니다\." \}, 403\);/);
  assert.ok(api.indexOf("!== FREE_IMAGE_ORIGIN) return") < api.indexOf("checkProgramAccessApi()"), "출처를 먼저 본다");
  assert.match(api, /readResaveBody\(await request\.text\(\), MAX_IMPORT_B64\)/);
  assert.match(api, /importedFrom: "free-image-studio"/);
  assert.match(api, /export const dynamic = "force-dynamic";/);
  const save = read("lib/bnc/importSave.ts");
  assert.match(save, /sharp\(img\.bytes\)\.metadata\(\)/);
  assert.match(save, /kind: "import"/);
  assert.match(save, /\.range\(MAX_HISTORY, MAX_HISTORY \+ 100\)/);
  assert.match(save, /export const MAX_IMPORT_B64 = 3_000_000;/);
  // 기존 변환 스튜디오 경로·공용 사본은 그대로
  assert.match(read("lib/bnc/resaveReceiver.ts"), /export const RESAVE_ORIGIN = "https:\/\/image-convert-studio\.buylife\.xyz";/);
});
