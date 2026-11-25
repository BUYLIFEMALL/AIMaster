import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createEngineClient, IMAGE_OUTPUT_PICK_PATH } from "../src/lib/engine.ts";
import { EngineError } from "../src/lib/engine.ts";
import { folderError, folderLabel, moveBusy, moveHold, moveLine, parseMove, parseOutput, parseRoot, parseSaved, rootSummary } from "../src/lib/studio/folderView.ts";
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

test("옮기기 상태 — 진행 단계만 폴링, 대기·일반 실패·idle은 열림, 계약에 없는 상태는 unknown(쓰기 보류)", () => {
  assert.equal(parseMove({ state: "launching-rockets" }).state, "unknown");
  assert.equal(parseMove(undefined).state, "idle");
  for (const st of ["preparing", "copying", "renaming", "verifying", "committing", "cleaning", "recovering"]) assert.equal(moveBusy(parseMove({ state: st })), true, st);
  for (const st of ["idle", "pending", "failed", "launching-rockets"]) assert.equal(moveBusy(parseMove({ state: st })), false, `${st} 폴링 안 함`);
  assert.equal(moveHold(parseMove({ state: "launching-rockets" })), true, "모르는 상태 → 보류");
  assert.equal(moveHold(parseMove({ state: "failed", reason: "needs-check" })), true, "확인 필요 → 보류");
  for (const v of [{ state: "idle" }, { state: "pending", reason: "size-unknown" }, { state: "failed", reason: "no-space" }, { state: "copying" }]) assert.equal(moveHold(parseMove(v)), false, JSON.stringify(v));
  assert.match(moveLine(parseMove({ state: "copying", kind: "music", done: 25, total: 100 })), /^음악 모델 복사 중 25%\. 끝날 때까지/);
  assert.equal(moveLine(parseMove({ state: "failed", reason: "no-space" })), "옮기지 못함 — 드라이브 남은 공간이 모자랍니다. 원래 폴더는 그대로이며 다시 시도할 수 있습니다.");
  assert.equal(moveLine(parseMove({ state: "pending", reason: "size-unknown" })), "크기·남은 공간 확인 대기 — 옮길 크기를 아직 재는 중입니다.");
  assert.match(moveLine(parseMove({ state: "recovering" })), /되돌리는 중/);
  assert.equal(moveLine(parseMove({ state: "idle" })), "");
});

test("확인 필요(needs-check) — 원래 폴더 그대로·다시 시도를 말하지 않고 엔진 확인·쓰기 보류만, 결과 파일 유지 안내", () => {
  const line = moveLine(parseMove({ state: "failed", reason: "needs-check", message: "D:\\AIMaster\\ImageModels 이름 바꾸기 실패" }));
  assert.match(line, /^폴더 상태를 확인해야 합니다\. 엔진 창에서 폴더를 확인해 주세요\./);
  assert.match(line, /막아 두었습니다/);
  assert.match(line, /완성한 그림 파일과 내려받기는 그대로입니다/);
  assert.ok(!/원래 폴더는 그대로|다시 시도/.test(line), line);
  const unk = moveLine(parseMove({ state: "half-done", message: "C:\\x" }));
  assert.match(unk, /알 수 없습니다/);
  assert.match(unk, /상태 다시 읽기/);
  assert.ok(!/다시 시도/.test(unk));
});

test("합성 경로 섞인 응답 — 엔진 문장·전체 경로는 화면 문구에 하나도 안 남음(고정 문구만)", () => {
  const dirty = ["C:\\Users\\Kim Min\\AIMaster", "\\\\nas\\share\\모델", "\\\\?\\D:\\x", "/Users/me/AIMaster", "D:/a b/c"];
  const LEAK = /[A-Za-z]:[\\/]|\\\\|\/Users\/|Kim Min|nas|share/;
  for (const p of dirty) {
    for (const st of ["failed", "pending", "copying", "zzz"]) {
      const line = moveLine(parseMove({ state: st, reason: p, message: p, kind: p }));
      assert.ok(!LEAK.test(line), `${st}: ${line}`);
    }
    const sv = parseSaved({ saveError: { reason: p, message: p } });
    assert.deepEqual(sv, { kind: "failed", reason: "failed", message: "저장하지 못했습니다" });
    assert.ok(!LEAK.test(folderLabel({ name: p, drive: p })), folderLabel({ name: p, drive: p }));
  }
  assert.equal(folderLabel({ name: "C:\\Users\\Kim Min\\AIMaster", drive: "c" }), "C: … \\ AIMaster", "pick 결과를 그대로 넘겨도 한 칸만");
  // 폴더 동작 오류: 엔진 문장 버리고 상태별 고정 문구
  for (const p of dirty) {
    for (const [kind, status] of [["invalid", 400], ["conflict", 409], ["error", 500], ["needPair", 401], ["busy", 429]]) {
      const out = folderError(new EngineError(kind, `실패: ${p}`, status));
      assert.ok(out instanceof EngineError && !LEAK.test(out.message) && !out.message.includes("실패:"), `${status} ${out.message}`);
      assert.equal(out.status, status);
    }
  }
  const mine = new EngineError("invalid", "폴더를 다시 골라 주세요.");
  assert.equal(folderError(mine), mine, "화면이 만든 번호 검사 오류는 그대로");
  assert.equal(folderError(new TypeError("C:\\x")).message, "처리하지 못했습니다. 잠시 뒤 다시 시도해 주세요.");
});

test("그림 결과 저장 표시 — saved는 파일 이름만, saveError는 이유 문구, 둘 다 없으면 표시 없음", () => {
  assert.deepEqual(parseSaved({ saved: { ok: true, name: "C:\\Users\\me\\그림\\cat-1024.png" } }), { kind: "saved", name: "cat-1024.png" });
  assert.deepEqual(parseSaved({ saveError: { reason: "no-space" } }), { kind: "failed", reason: "no-space", message: "저장 폴더 공간이 모자랍니다" });
  assert.deepEqual(parseSaved({ saveError: { reason: "x", message: "권한이 없습니다" } }), { kind: "failed", reason: "failed", message: "저장하지 못했습니다" }, "엔진 문장은 쓰지 않음");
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
  assert.match(s, /const id = rootPick\.pickId;\s*setRootPick\(null\);[^\n]*\n\s*if \(!usable\(rootPick\)\) throw new Error\(STALE_PICK\);\n[^\n]*\n\s*await folderCall\(engine!\.setModelRoot\(id\)\)\.catch\(async \(e: unknown\) => \{\s*await refresh\(\);\s*throw e;/, "실패해도 같은 번호 재전송 없이 읽기 한 번");
  assert.match(s, /const id = outPick\.pickId;\s*setOutPick\(null\);\s*if \(!usable\(outPick\)\) throw new Error\(STALE_PICK\);\s*await folderCall\(engine!\.setImageOutput\(id\)\);/);
  // 엔진 오류 문장 버리기 — 새 폴더 주소는 모두 folderCall로만
  for (const call of ["pickModelRoot()", "pickImageOutput()", "setModelRoot(id)", "setImageOutput(id)", "openImageOutput()"]) assert.ok(s.includes(`folderCall(engine!.${call})`), call);
  // 보류: 폴더 버튼·확인·지우기 잠금, 「상태 다시 읽기」는 읽기 한 번(폴링 아님)
  assert.match(s, /const hold = moveHold\(root\?\.move\);\s*const locked = moving \|\| hold;/);
  assert.match(s, /disabled=\{!!busy \|\| locked\} onClick=\{\(\) => void confirmRoot\(\)\}/);
  assert.match(s, /disabled=\{!!busy \|\| locked\} onClick=\{\(\) => void confirmOutput\(\)\}/);
  assert.equal((s.match(/hold \? undefined : act\(/g) || []).length, 2, "모델 지우기 두 곳 보류");
  assert.match(s, /\{hold && \(\s*<button type="button" disabled=\{!!busy\} onClick=\{\(\) => void refresh\(\)\}/);
  assert.match(s, /pollOff \|\| !\(watchMove \|\| moving\)\) return;/, "폴링 조건에 hold 없음");
  // 진행 중이면 폴더 버튼 잠금, 진행 보기는 루트 옮기기도 포함
  assert.match(s, /const moving = !!models\?\.moving \|\| moveBusy\(root\?\.move\);/);
  assert.match(s, /disabled=\{!!busy \|\| locked\} onClick=\{\(\) => void pickRoot\(\)\}/);
  // 나뉘어 있을 때만 「한 루트로 합치기」, 그림만 옮기기는 기존 pick-folder
  assert.match(s, /\{!root\.modelsTogether && \(/);
  assert.match(s, /hasRoot \? "그림 모델만 다른 폴더로" : "📁 모델 폴더 바꾸기\(다른 드라이브로\)"/);
  // 화면에 전체 경로를 만드는 코드 없음(폴더 표시는 folderLabel 하나)
  assert.ok(!/\.path\b|fullPath|root\.root/.test(s));
  const j = readFileSync(new URL("../src/components/studio/JobsScreen.tsx", import.meta.url), "utf8");
  assert.match(j, /const sv = parseSaved\(r\.result\);/);
  assert.match(j, /아래 「저장」으로 받을 수 있습니다/, "저장 실패해도 결과·내려받기 유지 안내");
});

test("반례(Mac msg_ef864981c054) — 확인창이 열린 채 상태가 보류로 바뀌면 세 확인 모두 보내지 않고, 복구돼도 새로 골라야 한다", () => {
  const s = readFileSync(new URL("../src/components/studio/EngineScreen.tsx", import.meta.url), "utf8");
  // 잠금 판정: 그림 폴더 옮기는 중·루트 진행·모르는 상태·확인 필요
  assert.match(s, /const lockedBy = \(m: EngineModels \| null\) => \{\s*const mv = parseRoot\(m\)\?\.move;\s*return !!m\?\.moving \|\| moveBusy\(mv\) \|\| moveHold\(mv\);/);
  // 상태를 읽는 두 곳(수동 재조회 refresh·진행 보기) 모두 최신 잠금을 바로 적고, 잠금이면 열린 확인창 셋을 닫는다
  const latch = /lock\.set\(lockedBy\(m\)\);\s*if \(lock\.get\(\)\) \{\s*setPicked\(null\);\s*setRootPick\(null\);\s*setOutPick\(null\);\s*\}/g;
  assert.equal((s.match(latch) || []).length, 2, "refresh·진행 보기 두 곳");
  // 고를 때 연결 세대를 기록
  for (const n of ["setPicked", "setRootPick", "setOutPick"]) assert.match(s, new RegExp(`${n}\\(p \\? \\{ \\.\\.\\.p, gen: reader\\.generation \\} : null\\)`), n);
  // 누른 순간의 최신 값으로 다시 확인(같은 세대·연결됨·잠금 아님), 번호는 먼저 비우므로 보내지 않으면 버려짐
  assert.match(s, /const usable = \(p: Pick\) => p\.gen === reader\.generation && !lock\.get\(\) && !!engine\?\.isPaired\(\);/);
  assert.match(s, /const p = picked;\s*setPicked\(null\);[^\n]*\n\s*if \(!usable\(p\)\) throw new Error\(STALE_PICK\);\s*await engine!\.moveModelFolder\(p\.pickId, moveMode\);/, "기존 이미지 전용 이동");
  assert.equal((s.match(/if \(!usable\((?:p|rootPick|outPick)\)\) throw new Error\(STALE_PICK\);/g) || []).length, 3, "세 확인 모두");
  // 열린 확인창 버튼도 잠금
  assert.match(s, /disabled=\{!!busy \|\| locked\} onClick=\{\(\) => void moveFolder\(\)\}/);
  assert.match(s, /고른 폴더: <b>\{folderLabel\(picked\)\}<\/b>/, "기존 확인창도 경로 없는 표시");
});

test("반례 동작 흉내 — 잠금 보관·세대 비교 순서대로 돌리면 보류 뒤 이동 호출 0, 정상이면 1회", () => {
  // 화면 코드와 같은 규칙을 작은 모형으로 돌린다(React 없이 순서만)
  const run = (steps) => {
    let v = false;
    const lock = { set: (x) => void (v = x), get: () => v };
    let gen = 1;
    let picked = null;
    const calls = [];
    const usable = (p) => p.gen === gen && !lock.get();
    for (const st of steps) {
      if (st === "pick") picked = { pickId: "a".repeat(32), gen };
      if (st.startsWith("read:")) {
        lock.set(st !== "read:ok");
        if (lock.get()) picked = null;
      }
      if (st === "reconnect") gen++;
      if (st === "confirm-stale-click") {
        // 화면이 다시 그려지기 전 키보드로 눌린 클릭 — 예전 확인창의 번호를 그대로 들고 온다
        const p = { pickId: "a".repeat(32), gen: 1 };
        if (usable(p)) calls.push(p.pickId);
      }
      if (st === "confirm" && picked) {
        const p = picked;
        picked = null;
        if (usable(p)) calls.push(p.pickId);
      }
    }
    return calls.length;
  };
  assert.equal(run(["pick", "read:needs-check", "confirm-stale-click"]), 0, "Mac 반례: 보류 뒤 늦은 클릭");
  assert.equal(run(["pick", "read:needs-check", "read:ok", "confirm"]), 0, "복구돼도 열린 창은 닫혀 있음 → 새로 골라야");
  assert.equal(run(["pick", "read:unknown", "read:ok", "pick", "confirm"]), 1, "복구 뒤 새로 골라 확인하면 1회");
  assert.equal(run(["pick", "reconnect", "confirm"]), 0, "연결이 바뀌면 보내지 않음");
  assert.equal(run(["pick", "confirm", "confirm"]), 1, "정상 선택·확인 1회");
});
