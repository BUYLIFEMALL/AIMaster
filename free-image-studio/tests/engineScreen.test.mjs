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

test("엔진 0.8.7 연결: PC 검사·지우기·폴더 고르기/옮기기 — 이상한 값은 보내지 않고, 실패해도 다시 보내지 않는다", async () => {
  const engine = createMockEngine();
  const c = createEngineClient({ memberId: A, storage: memoryStorage(), fetch: engine.fetch });
  await c.pair(engine.st.codes[0]);
  const sys = await c.getImageSystem();
  assert.equal(sys.system.gpu, "RTX 5080");
  await c.deleteImageModel("z-image-turbo:q4_k");
  const before = engine.st.calls.length;
  for (const bad of ["..", "a/b", ""]) await assert.rejects(c.deleteImageModel(bad), (e) => e.kind === "invalid");
  await assert.rejects(c.moveModelFolder("not-a-pick", "move"), (e) => e.kind === "invalid");
  await assert.rejects(c.moveModelFolder("a".repeat(32), "copy"), (e) => e.kind === "invalid");
  assert.equal(engine.st.calls.length, before, "막힌 값은 엔진에 보내지 않는다");
  engine.st.deleteFails = true;
  const n = engine.st.calls.length;
  await assert.rejects(c.deleteImageModel("flux2-klein-4b:q4_0"));
  assert.equal(engine.st.calls.length, n + 1, "실패해도 다시 보내지 않는다");
  engine.st.pickCancel = true;
  assert.equal(await c.pickModelFolder(), null, "취소하면 null");
  engine.st.pickCancel = false;
  const p = await c.pickModelFolder();
  assert.deepEqual(Object.keys(p).sort(), ["drive", "name", "pickId"]);
  await c.moveModelFolder(p.pickId, "move");
  await assert.rejects(c.moveModelFolder(p.pickId, "move"), "같은 번호는 한 번만");
});

test("내 PC 엔진 화면: 세 기능은 엔진이 image-manage를 알려 줄 때만, 지우기는 두 번 확인", () => {
  const s = readFileSync(new URL("../src/components/studio/EngineScreen.tsx", import.meta.url), "utf8");
  assert.match(s, /const manage = paired && features\.includes\("image-manage"\);/);
  assert.match(s, /\{!manage \? \(/, "0.8.6이면 안내만");
  assert.match(s, /manage && v\.installed && \(askDelete === v\.id/, "지우기는 받아 둔 판에만, 확인 단계");
  assert.match(s, /정말 지우기/);
  assert.ok(!/fetch\(/.test(s));
});

test("폴더 옮기기 진행 보기: 옮기는 중·접수 직후에만 2초마다 읽기만 하고, 끝·실패·연결 해제·화면 이탈이면 멈춘다", () => {
  const s = readFileSync(new URL("../src/components/studio/EngineScreen.tsx", import.meta.url), "utf8");
  const start = s.indexOf("// 옮기는 중(또는 접수 직후 첫 확인 전)에만");
  const end = s.indexOf("}, [engine, manage, pollOff, watchMove, moving]);", start);
  const body = s.slice(start, end);
  assert.ok(start > 0 && end > start);
  assert.match(body, /if \(!engine \|\| !manage \|\| pollOff \|\| !\(watchMove \|\| moving\)\) return;/, "0.8.6·옮기는 중 아님·실패로 멈춤이면 돌지 않는다");
  // Master msg_f4a7054df1dd: 실패하면 실제로 멈춤(엔진이 moving을 남겨도), 한 번에 GET 하나, 예전 응답이 최신을 덮지 않음, 「다시 확인」으로 다시 열기
  assert.match(body, /setWatchMove\(false\);\s*setPollOff\(true\);/, "실패하면 진행 보기를 끝낸다");
  assert.match(body, /if \(inFlight\) return;\s*inFlight = true;/, "한 번에 읽기 하나만");
  assert.match(body, /finally \{\s*inFlight = false;/);
  assert.match(body, /const my = \+\+modelSeq\.current;/);
  assert.match(body, /if \(stopped \|\| my !== modelSeq\.current\) return;/, "늦은 예전 응답은 버린다");
  assert.match(s, /const recheck = \(\) => \{\s*setPollOff\(false\);\s*void refresh\(\);/, "다시 확인하면 다시 연다");
  assert.match(s, /onClick=\{recheck\}/);
  assert.match(s, /setPollOff\(false\);\s*setWatchMove\(true\);/, "새로 옮기면 다시 연다");
  assert.match(body, /engine\.getImageModels\(\)/, "읽기만");
  assert.ok(!/deleteImageModel|moveModelFolder|pickModelFolder|setDefaultImageModel/.test(body), "지우기·옮기기를 다시 보내지 않는다");
  assert.match(body, /if \(!m\.moving\) \{\s*setWatchMove\(false\);/, "끝나면 멈춤");
  assert.match(body, /isKind\(e, "needPair"\)\) setPaired\(false\)/, "연결이 끊기면 멈춤");
  assert.match(body, /stopped = true;\s*window\.clearInterval\(t\);/, "화면을 떠나면 멈춤");
  assert.match(s, /setWatchMove\(true\);/, "옮기기 접수 직후부터 지켜본다");
});
