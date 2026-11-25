import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createEngineClient, IMAGE_OUTPUT_PICK_PATH } from "../src/lib/engine.ts";
import { folderLabel, moveBusy, moveLine, parseMove, parseOutput, parseRoot, parseSaved, rootSummary } from "../src/lib/studio/folderView.ts";
import { createMockEngine, memoryStorage } from "./mockEngine.mjs";

const A = "11111111-1111-4111-8111-111111111111";
const PICK = "0123456789abcdef0123456789abcdef";

test("루트·결과 폴더 해석 — 모델과 결과 상태 분리, 전체 경로는 화면에 오지 않음 (계약 §10·§11)", () => {
  assert.equal(parseRoot({ families: [] }), null, "0.8.8 이하(root 칸 없음) → 새 화면 안 씀");
  const r = parseRoot({ root: { name: "D:\\Users\\me\\AIMaster", drive: "d", modelsTogether: true, outputsUnderRoot: false, move: { state: "idle" } } });
  assert.deepEqual([r.name, r.drive, r.modelsTogether, r.outputsUnderRoot], ["AIMaster", "D:", true, false]);
  assert.equal(folderLabel(r), "D: … \\ AIMaster");
  assert.deepEqual(rootSummary(r), { models: "그림·음악 모델이 이 루트 아래에 함께 있습니다", outputs: "완성 그림·노래는 루트 밖 폴더에 저장됩니다" });
  assert.equal(parseRoot({ root: { name: "x", drive: "C:\\evil" } }).drive, "", "드라이브 칸에 경로가 오면 버림");
  const o = parseOutput({ ok: true, name: "/home/me/그림", drive: "C", set: true, underRoot: true, exists: false });
  assert.deepEqual(o, { name: "그림", drive: "C:", set: true, underRoot: true, exists: false });
  assert.equal(parseOutput({ name: "a" }).exists, true, "exists가 없으면 있다고 봄(0.8.9 초기 응답)");
});

test("옮기기 상태 — 진행 중이면 버튼 잠금, 대기·실패·idle은 잠그지 않음, 모르는 상태는 failed, 문구에 경로 없음", () => {
  assert.equal(parseMove({ state: "launching-rockets" }).state, "failed");
  assert.equal(parseMove(undefined).state, "idle");
  for (const st of ["preparing", "copying", "renaming", "verifying", "committing", "cleaning", "recovering"]) assert.equal(moveBusy(parseMove({ state: st })), true, st);
  for (const st of ["idle", "pending", "failed"]) assert.equal(moveBusy(parseMove({ state: st })), false, st);
  assert.match(moveLine(parseMove({ state: "copying", kind: "music", done: 25, total: 100 })), /^음악 모델 복사 중 25%\. 끝날 때까지/);
  assert.match(moveLine(parseMove({ state: "failed", message: "남은 공간이 모자랍니다" })), /옮기지 못함 — 남은 공간이 모자랍니다\. 원래 폴더는 그대로이며 다시 시도할 수 있습니다\./);
  assert.match(moveLine(parseMove({ state: "pending", message: "크기를 재는 중" })), /크기·남은 공간 확인 대기 — 크기를 재는 중\./);
  assert.match(moveLine(parseMove({ state: "recovering" })), /되돌리는 중/);
  assert.equal(moveLine(parseMove({ state: "idle" })), "");
});

test("그림 결과 저장 표시 — saved는 파일 이름만, saveError는 이유 문구, 둘 다 없으면 표시 없음", () => {
  assert.deepEqual(parseSaved({ saved: { ok: true, name: "C:\\Users\\me\\그림\\cat-1024.png" } }), { kind: "saved", name: "cat-1024.png" });
  assert.deepEqual(parseSaved({ saveError: { reason: "no-space" } }), { kind: "failed", reason: "no-space", message: "저장 폴더 공간이 모자랍니다" });
  assert.equal(parseSaved({ saveError: { reason: "x", message: "권한이 없습니다" } }).message, "권한이 없습니다");
  assert.equal(parseSaved({ seconds: 8 }), null);
  assert.equal(parseSaved(null), null);
});

test("연결 계층 — 새 주소는 정해진 곳으로만, 번호 모양이 틀리면 보내지 않음, 취소는 null, 재시도 0", async () => {
  const engine = createMockEngine();
  const sent = [];
  const replies = {
    "POST /image-models/pick-root": { ok: true, pickId: PICK, name: "AIMaster", drive: "D:" },
    "POST /image-models/root": { ok: true },
    "GET /image-output": { ok: true, name: "그림", drive: "D:", set: true, underRoot: true, exists: true },
    [`POST ${IMAGE_OUTPUT_PICK_PATH}`]: { ok: true, pickId: null },
    "POST /image-output": { ok: true, name: "그림", drive: "D:", set: true, underRoot: true },
    "POST /image-output/open": { ok: true },
  };
  const fetch = async (url, init = {}) => {
    const u = new URL(String(url));
    const key = `${(init.method || "GET").toUpperCase()} ${u.pathname}`;
    if (key in replies) {
      sent.push({ key, body: init.body ? JSON.parse(init.body) : null });
      return new Response(JSON.stringify(replies[key]), { status: 200, headers: { "content-type": "application/json" } });
    }
    return engine.fetch(url, init);
  };
  const c = createEngineClient({ memberId: A, storage: memoryStorage(), fetch });
  await c.pair(engine.st.codes[0]);
  assert.equal(IMAGE_OUTPUT_PICK_PATH, "/image-output/pick", "계약 d3c4a2f18 §11-1");
  assert.deepEqual(await c.pickModelRoot(), { pickId: PICK, name: "AIMaster", drive: "D:" });
  await c.setModelRoot(PICK);
  assert.deepEqual(sent.at(-1), { key: "POST /image-models/root", body: { pickId: PICK } });
  assert.equal(await c.pickImageOutput(), null, "취소(pickId null) → null");
  for (const bad of ["", "x", PICK.toUpperCase(), `${PICK}0`, "../root"]) {
    const n = sent.length;
    await assert.rejects(c.setModelRoot(bad), (e) => e.kind === "invalid");
    await assert.rejects(c.setImageOutput(bad), (e) => e.kind === "invalid");
    assert.equal(sent.length, n, "틀린 번호는 보내지 않음");
  }
  await c.setImageOutput(PICK);
  assert.equal((await c.getImageOutput()).exists, true);
  await c.openImageOutput();
  const keys = sent.map((x) => x.key);
  assert.equal(keys.filter((k) => k === "POST /image-models/root").length, 1, "한 번 보낸 번호는 다시 보내지 않음(재시도 0)");
  assert.equal(keys.filter((k) => k === "POST /image-output").length, 1);
});

test("화면 — 0.8.8 이하 새 기능 호출 0, 고른 번호는 확인 뒤 한 번만, 루트·결과 상태 따로, 경로 없음", () => {
  const s = readFileSync(new URL("../src/components/studio/EngineScreen.tsx", import.meta.url), "utf8");
  assert.match(s, /const hasRoot = paired && features\.includes\("model-root"\);/);
  assert.match(s, /const hasOutput = paired && features\.includes\("image-output"\);/);
  assert.match(s, /const root = hasRoot \? parseRoot\(models\) : null;/);
  // 그림 저장 폴더는 image-output 기능이 있을 때만 읽음
  assert.match(s, /s\.features\.includes\("image-output"\)\) \{\s*try \{\s*out = parseOutput\(await engine\.getImageOutput\(\)\);/);
  // 새 버튼·칸은 기능 표시가 있을 때만
  assert.match(s, /\{hasRoot && root && \(/);
  assert.match(s, /\{!hasOutput \? \(/);
  // 확인 단계에서만 보내고, 보내기 전에 고른 번호를 비움(실패해도 같은 번호 재전송 없음)
  assert.match(s, /const id = rootPick\.pickId;\s*setRootPick\(null\);[^\n]*\n\s*await engine!\.setModelRoot\(id\);/);
  assert.match(s, /const id = outPick\.pickId;\s*setOutPick\(null\);\s*await engine!\.setImageOutput\(id\);/);
  // 진행 중이면 폴더 버튼 잠금, 진행 보기는 루트 옮기기도 포함
  assert.match(s, /const moving = !!models\?\.moving \|\| moveBusy\(root\?\.move\);/);
  assert.match(s, /disabled=\{!!busy \|\| moving\} onClick=\{\(\) => void pickRoot\(\)\}/);
  // 나뉘어 있을 때만 「한 루트로 합치기」, 그림만 옮기기는 기존 pick-folder
  assert.match(s, /\{!root\.modelsTogether && \(/);
  assert.match(s, /hasRoot \? "그림 모델만 다른 폴더로" : "📁 모델 폴더 바꾸기\(다른 드라이브로\)"/);
  // 화면에 전체 경로를 만드는 코드 없음(폴더 표시는 folderLabel 하나)
  assert.ok(!/\.path\b|fullPath|root\.root/.test(s));
  const j = readFileSync(new URL("../src/components/studio/JobsScreen.tsx", import.meta.url), "utf8");
  assert.match(j, /const sv = parseSaved\(r\.result\);/);
  assert.match(j, /아래 「저장」으로 받을 수 있습니다/, "저장 실패해도 결과·내려받기 유지 안내");
});
