import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createEngineClient } from "../src/lib/engine.ts";
import { newerThan, parseLatest } from "../src/lib/studio/engineDownload.ts";
import { createMockEngine, memoryStorage } from "./mockEngine.mjs";

const A = "11111111-1111-4111-8111-111111111111";

test("최신 엔진 정보: 공개 manifest에서 필요한 칸만, 모양이 다르면 null", () => {
  const ok = parseLatest({ version: "0.8.6", url: "/downloads/AI-Free-Music-Engine-Setup-0.8.6.exe", sizeMb: 106.8, sha256: "c41093caeff0d7c8df5ef05df32414ee28677a63c8a1843077091b940315af41", releasedAt: "2026-11-24" });
  assert.deepEqual(ok, { version: "0.8.6", sizeMb: 106.8, sha256: "c41093caeff0d7c8df5ef05df32414ee28677a63c8a1843077091b940315af41", releasedAt: "2026-11-24" });
  assert.equal(parseLatest({ version: "0.8.6", url: "https://evil.example/a.exe" }), null);
  assert.deepEqual(parseLatest({ version: "0.8.6", url: "/downloads/a.exe", sizeMb: "x", sha256: "nope", releasedAt: "어제" }), { version: "0.8.6", sizeMb: null, sha256: null, releasedAt: null });
  assert.equal(newerThan("0.8.6", "0.8.5"), true);
  assert.equal(newerThan("0.8.6", "0.8.6"), false);
  assert.equal(newerThan("0.8.10", "0.8.9"), true);
  assert.equal(newerThan("0.7.9", "0.8.0"), false);
});

test("기본 판 정하기: 엔진에 허용된 주소로만 보내고, 이상한 이름은 보내지 않는다", async () => {
  const engine = createMockEngine();
  const c = createEngineClient({ memberId: A, storage: memoryStorage(), fetch: engine.fetch });
  await c.pair(engine.st.codes[0]);
  await c.setDefaultImageModel("z-image-turbo:q8_0");
  assert.equal((await c.getImageModels()).defaultId, "z-image-turbo:q8_0");
  const before = engine.st.calls.length;
  for (const bad of ["..", ".", "a/b", "../queue", "x".repeat(81), "", "a b"]) {
    await assert.rejects(c.setDefaultImageModel(bad), (e) => e.kind === "invalid", bad);
  }
  assert.equal(engine.st.calls.length, before, "막힌 이름은 엔진에 보내지 않는다");
});

test("내 PC 엔진 메뉴: 화면·메뉴가 있고 설치는 /api/engine-download, 최신 정보는 /api/engine-latest", () => {
  const screen = readFileSync(new URL("../src/components/studio/EngineScreen.tsx", import.meta.url), "utf8");
  assert.match(screen, /href="\/api\/engine-download"/);
  assert.match(screen, /loadLatestEngine\(\)/);
  assert.match(readFileSync(new URL("../src/lib/studio/engineDownload.ts", import.meta.url), "utf8"), /fetch\("\/api\/engine-latest"/);
  assert.ok(!/free-music-studio\.buylife\.xyz\/engine/.test(screen), "무료음악 로그인 화면으로 보내지 않는다");
  const sidebar = readFileSync(new URL("../src/components/Sidebar.tsx", import.meta.url), "utf8");
  assert.match(sidebar, /\{ href: "\/engine", label: "💻 내 PC 엔진" \}/);
});
