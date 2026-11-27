import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createEngineClient, IMAGE_OUTPUT_PICK_PATH } from "../src/lib/engine.ts";
import { EngineError } from "../src/lib/engine.ts";
import { folderError, folderLabel, moveBusy, moveHold, moveLine, parseMove, parseOutput, parseRoot, parseSaved, rootSummary, shownPath } from "../src/lib/studio/folderView.ts";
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
  assert.deepEqual(o, { name: "그림", drive: "C:", shown: "", set: true, underRoot: true, exists: false });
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
  assert.equal(moveLine(parseMove({ state: "recovering" })), "폴더 옮기기 상태 확인 중. 끝날 때까지 그림 맡기기와 폴더 바꾸기를 잠시 쉬어 주세요.", "원인·동작을 단정하지 않는 문구(Master msg_ab08dbf1a76d)");
  assert.equal(moveBusy(parseMove({ state: "recovering" })), true, "잠금·폴링 그대로");
  assert.ok(!/되돌리는|멈췄던/.test(moveLine(parseMove({ state: "recovering" }))));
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
  assert.match(s, /hasRoot \? "📁 그림 모델만 다른 폴더로 옮기기" : "📁 그림 모델 폴더 옮기기\(다른 드라이브로\)"/);
  assert.equal((s.match(/onClick=\{\(\) => void pickFolder\(\)\}/g) || []).length, 1, "모델 폴더 바꾸기 버튼은 한 곳만(주인님 「왜 모델 변경 폴더가 두군데」)");
  // 화면에 전체 경로를 만드는 코드 없음(폴더 표시는 folderLabel 하나)
  assert.ok(!/\.path\b|fullPath|root\.root/.test(s));
  const j = readFileSync(new URL("../src/components/studio/JobsScreen.tsx", import.meta.url), "utf8");
  assert.match(j, /const sv = parseSaved\(r\.result\);/);
  assert.match(j, /아래 「저장」으로 받을 수 있습니다/, "저장 실패해도 결과·내려받기 유지 안내");
});

// 화면 소스에서 잠금 보관 함수(createLatch)를 그대로 떼어 와 실제로 돌린다(React 없이)
function loadLatch() {
  const src = readFileSync(new URL("../src/components/studio/EngineScreen.tsx", import.meta.url), "utf8");
  const a = src.indexOf("function createLatch() {");
  const b = src.indexOf("\n}\n", a);
  assert.ok(a > 0 && b > a, "createLatch 위치");
  const body = src.slice(a, b + 2).replace(/: (?:number|boolean)/g, "");
  return new Function(`${body}; return createLatch;`)();
}

test("반례(Mac msg_ef864981c054·msg_ea0d2c8a5b35) — 소스 계약: 모델 판정 즉시 잠금, 순번으로 늦은 읽기 무시, 선택 시작 때 표, 돌아올 때·누를 때 대조", () => {
  const s = readFileSync(new URL("../src/components/studio/EngineScreen.tsx", import.meta.url), "utf8");
  assert.match(s, /const lockedBy = \(m: EngineModels \| null\) => \{\s*const mv = parseRoot\(m\)\?\.move;\s*return !!m\?\.moving \|\| moveBusy\(mv\) \|\| moveHold\(mv\);/);
  // A: refresh — 순번을 받고, 모델 판정 직후(그림 저장 폴더 GET보다 앞)에 잠금·창 닫기
  const r0 = s.indexOf("const refresh = useCallback(");
  const body = s.slice(r0, s.indexOf("}, [engine, reader, lock]);", r0));
  assert.match(body, /const g = reader\.generation;\s*const n = lock\.begin\(\);/);
  const applyAt = body.indexOf("if (!lock.apply(n, lockedBy(m))) return \"stale\";");
  const outAt = body.indexOf("engine.getImageOutput()");
  assert.ok(applyAt > 0 && outAt > applyAt, "잠금 적용이 저장 폴더 GET보다 먼저");
  assert.match(body, /if \(!lock\.apply\(n, lockedBy\(m\)\)\) return "stale";[^\n]*\n\s*if \(lock\.get\(\)\) \{\s*setPicked\(null\);\s*setRootPick\(null\);\s*setOutPick\(null\);/);
  assert.ok(!/lock\.set\(/.test(s), "순번 없는 덮어쓰기 없음");
  // 진행 보기도 같은 순번 규칙
  assert.match(s, new RegExp("const n = lock\\.begin\\(\\);\\s*try \\{\\s*const r = await reader\\.read\\(\\(\\) => engine\\.getImageModels\\((?:\\{ all: [^}]+ \\})?\\)"));
  assert.equal((s.match(/if \(!lock\.apply\(n, lockedBy\(m\)\)\) return[^\n]*\n\s*if \(lock\.get\(\)\) \{\s*setPicked\(null\);\s*setRootPick\(null\);\s*setOutPick\(null\);/g) || []).length, 2, "refresh·진행 보기 두 곳");
  // B: 세 선택 모두 시작할 때 표를 받고, 돌아왔을 때 무효면 창을 열지 않음
  for (const [call, setter] of [["folderCall(engine!.pickModelRoot())", "setRootPick"], ["folderCall(engine!.pickImageOutput())", "setOutPick"], ["engine!.pickModelFolder()", "setPicked"]]) {
    const re = new RegExp(`const t = ticket\\(\\);\\s*if \\(!valid\\(t\\)\\) throw new Error\\(STALE_PICK\\);[^\\n]*\\n\\s*const p = await ${call.replace(/[()!.]/g, "\\$&")};\\s*if \\(!p\\) return "폴더 고르기를 취소했습니다\\.";\\s*if \\(!valid\\(t\\)\\) throw new Error\\(LATE_PICK\\);[^\\n]*\\n\\s*${setter}\\(\\{ \\.\\.\\.p, \\.\\.\\.t \\}\\);`);
    assert.match(s, re, setter);
  }
  assert.match(s, /const valid = \(t: Ticket\) => t\.gen === reader\.generation && t\.epoch === lock\.epoch\(\) && !lock\.get\(\) && !!engine\?\.isPaired\(\);/);
  assert.match(s, /const usable = \(p: Pick\) => valid\(p\);/);
  assert.equal((s.match(/if \(!usable\((?:p|rootPick|outPick)\)\) throw new Error\(STALE_PICK\);/g) || []).length, 3, "세 확인 모두 누를 때 다시 대조");
  assert.match(s, /const p = picked;\s*setPicked\(null\);[^\n]*\n\s*if \(!usable\(p\)\) throw new Error\(STALE_PICK\);\s*await engine!\.moveModelFolder\(p\.pickId, moveMode\);/);
  assert.match(s, /disabled=\{!!busy \|\| locked\} onClick=\{\(\) => void moveFolder\(\)\}/);
  assert.match(s, /고른 폴더: <b>\{folderLabel\(picked\)\}<\/b>/);
});

test("잠금 보관 실제 동작 — 늦게 온 옛 읽기는 새 잠금을 덮지 못하고, 잠금 진입은 그 전 표를 모두 무효로", () => {
  const createLatch = loadLatch();
  const l = createLatch();
  const n1 = l.begin(); // 느린 읽기(잠금 전 상태를 들고 있음)
  const n2 = l.begin(); // 새 읽기 — needs-check
  assert.equal(l.apply(n2, true), true);
  assert.equal(l.get(), true);
  assert.equal(l.apply(n1, false), false, "늦게 온 옛 응답은 무시");
  assert.equal(l.get(), true, "잠금 유지");
  const e = l.epoch();
  const n3 = l.begin();
  assert.equal(l.apply(n3, false), true, "새 읽기로 복구");
  assert.equal(l.get(), false);
  assert.equal(l.epoch(), e, "복구는 진입 횟수를 바꾸지 않음");
  l.apply(l.begin(), true);
  assert.equal(l.epoch(), e + 1, "다시 잠그면 진입 횟수 증가");
});

test("반례 재현(모형) — 지연 모델 GET·늦은 선택 완료·복구·재연결 뒤 3종 전송 0, 정상 새 선택 1회", () => {
  const createLatch = loadLatch();
  // 화면과 같은 규칙: 표 = {gen, epoch}, valid = 같은 세대·같은 진입 횟수·잠금 아님·연결됨
  const make = () => {
    const lock = createLatch();
    const st = { gen: 1, paired: true, open: { folder: null, root: null, output: null }, sent: [] };
    const ticket = () => ({ gen: st.gen, epoch: lock.epoch() });
    const valid = (t) => t.gen === st.gen && t.epoch === lock.epoch() && !lock.get() && st.paired;
    const closeAll = () => (st.open = { folder: null, root: null, output: null });
    return {
      lock,
      st,
      // 모델 읽기: 시작과 끝을 따로(지연 GET 재현)
      startRead: () => lock.begin(),
      endRead: (n, lockedState) => {
        if (lock.apply(n, lockedState) && lock.get()) closeAll();
      },
      startPick: () => ticket(),
      endPick: (kind, t) => {
        if (!valid(t)) return "late";
        st.open[kind] = { pickId: kind, ...t };
        return "open";
      },
      confirm: (kind) => {
        const p = st.open[kind];
        if (!p) return "none";
        st.open[kind] = null;
        if (!valid(p)) return "stale";
        st.sent.push(kind);
        return "sent";
      },
    };
  };
  const KINDS = ["folder", "root", "output"];
  for (const k of KINDS) {
    // 1. 지연 GET: 확인창이 열린 채, 늦게 시작한 읽기가 needs-check → 먼저 시작한 옛 읽기(정상)가 나중에 도착
    let x = make();
    x.endPick(k, x.startPick());
    const slow = x.startRead();
    const fresh = x.startRead();
    x.endRead(fresh, true);
    x.endRead(slow, false);
    assert.equal(x.lock.get(), true, `${k}: 옛 응답이 잠금을 풀지 못함`);
    assert.equal(x.confirm(k), "none", `${k}: 창이 닫혀 전송 없음`);
    // 2. 늦은 선택 완료: 선택 창이 열린 동안 잠금 → 복구 → 그 뒤 선택이 돌아옴
    x = make();
    const t = x.startPick();
    x.endRead(x.startRead(), true);
    x.endRead(x.startRead(), false);
    assert.equal(x.endPick(k, t), "late", `${k}: 복구 뒤라도 잠금 전 시작한 선택은 창을 열지 않음`);
    assert.equal(x.confirm(k), "none");
    // 3. 재연결: 선택 창이 열린 동안 연결 세대가 바뀜
    x = make();
    const t2 = x.startPick();
    x.st.gen++;
    assert.equal(x.endPick(k, t2), "late", `${k}: 재연결 뒤 선택 무효`);
    // 4. 열린 확인창 → 잠금·복구 → 같은 창으로 누름(창이 닫혔으므로 없음), 늦게 눌린 옛 번호도 무효
    x = make();
    x.endPick(k, x.startPick());
    const kept = x.st.open[k];
    x.endRead(x.startRead(), true);
    x.endRead(x.startRead(), false);
    x.st.open[k] = kept; // 다시 그리기 전에 눌린 클릭 흉내
    assert.equal(x.confirm(k), "stale", `${k}: 옛 번호는 복구 뒤에도 전송 안 함`);
    assert.equal(x.st.sent.length, 0);
    // 5. 정상: 복구 뒤 새로 골라 확인 → 1회
    x.endPick(k, x.startPick());
    assert.equal(x.confirm(k), "sent");
    assert.equal(x.confirm(k), "none", "같은 번호 두 번 없음");
    assert.deepEqual(x.st.sent, [k]);
  }
});

test("오래된 읽기의 화면 덮어쓰기(Master msg_804f5fa70cd2) — 소스 계약: 화면 쓰기는 모두 순번 기준", () => {
  const s = readFileSync(new URL("../src/components/studio/EngineScreen.tsx", import.meta.url), "utf8");
  const r0 = s.indexOf("const refresh = useCallback(");
  const body = s.slice(r0, s.indexOf("}, [engine, reader, lock]);", r0));
  // 엔진 정보 쓰기 전에 차지
  assert.match(body, /const s = await engine\.getStatus\(\);\s*if \(g !== reader\.generation\) return "stale";[^\n]*\n\s*if \(!lock\.claim\(n\)\) return "stale";[^\n]*\n\s*setMine\(/);
  // 오류 한 줄도 최신일 때만
  assert.match(body, /if \(text && lock\.current\(n\)\) setMsg\(/);
  // 저장 폴더 GET 뒤 연결·모델·저장 폴더를 쓰기 직전 다시 차지
  assert.match(body, /if \(!lock\.claim\(n\)\) return "stale";\s*setOutput\(out\);\s*setPaired\(isPaired\);\s*setModels\(m\);/);
  const outAt = body.indexOf("engine.getImageOutput()");
  const lastClaim = body.lastIndexOf("lock.claim(n)");
  assert.ok(outAt > 0 && lastClaim > outAt, "마지막 차지는 저장 폴더 GET 뒤");
  // 진행 보기: 판정이 밀리면 아무것도 쓰지 않고, 옛 실패도 적지 않음
  assert.match(s, /if \(!lock\.apply\(n, lockedBy\(m\)\)\) return;[^\n]*\n\s*if \(lock\.get\(\)\) \{[\s\S]{0,120}?\}\s*setModels\(m\);/);
  assert.match(s, /\} catch \(e\) \{\s*if \(stopped \|\| !lock\.current\(n\)\) return;/);
});

test("오래된 읽기 재현(모형) — 먼저 시작한 idle 읽기가 저장 폴더 GET을 기다린 뒤 와도 needs-check 화면·버튼을 덮지 못함, 그 뒤 선택·확인 0, 최신 복구 뒤 새 시도 1회", () => {
  const createLatch = loadLatch();
  // 화면 = 최신 읽기가 쓴 모델 상태. 실제 refresh·진행 보기와 같은 순서로 claim/apply/current 를 부른다
  const make = () => {
    const lock = createLatch();
    const ui = { move: "idle", paired: true, output: "기본", msg: "", open: null, sent: 0 };
    const refreshStart = () => {
      const n = lock.begin();
      return {
        status: () => lock.claim(n), // getStatus 뒤
        models: (state) => {
          if (!lock.apply(n, state !== "idle")) return false;
          if (lock.get()) ui.open = null;
          return true;
        },
        finish: (state, out) => {
          // 저장 폴더 GET 뒤
          if (!lock.claim(n)) return false;
          ui.output = out;
          ui.move = state;
          return true;
        },
        error: (text) => {
          if (lock.current(n)) ui.msg = text;
        },
      };
    };
    const pollRead = (state) => {
      const n = lock.begin();
      return () => {
        if (!lock.apply(n, state !== "idle")) return false;
        if (lock.get()) ui.open = null;
        ui.move = state;
        return true;
      };
    };
    const ticket = () => ({ epoch: lock.get() ? -1 : lock.epoch() });
    const valid = (t) => t.epoch === lock.epoch() && !lock.get();
    return { lock, ui, refreshStart, pollRead, ticket, valid };
  };

  // 1. 먼저 시작한 idle 다시 확인이 저장 폴더 GET에서 멈춘 사이, 진행 보기가 needs-check를 씀 → idle 읽기가 돌아와도 못 덮음
  let x = make();
  const old = x.refreshStart();
  assert.equal(old.status(), true);
  assert.equal(old.models("idle"), true);
  const poll = x.pollRead("needs-check");
  assert.equal(poll(), true);
  assert.equal(x.ui.move, "needs-check");
  assert.equal(old.finish("idle", "옛 폴더"), false, "옛 idle 읽기는 화면을 쓰지 않음");
  assert.equal(x.ui.move, "needs-check", "안내·버튼 상태 유지");
  assert.equal(x.ui.output, "기본", "저장 폴더 표시도 덮지 않음");
  assert.equal(x.lock.get(), true, "잠금 유지");
  old.error("옛 오류");
  assert.equal(x.ui.msg, "", "옛 오류 한 줄도 적지 않음");

  // 2. 두 다시 확인이 겹침: 먼저 시작한 idle이 늦게, 나중 시작한 needs-check가 먼저 끝남
  x = make();
  const a = x.refreshStart();
  const b = x.refreshStart();
  assert.equal(a.status(), true);
  assert.equal(b.status(), true);
  assert.equal(b.models("needs-check"), true);
  assert.equal(b.finish("needs-check", "새"), true);
  assert.equal(a.models("idle"), false, "옛 모델 판정은 잠금을 풀지 못함");
  assert.equal(a.finish("idle", "옛"), false);
  assert.equal(x.ui.move, "needs-check");
  assert.equal(x.lock.get(), true);

  // 3. 오래된 응답 뒤: 선택 창 열기·확인 0
  const t = x.ticket();
  assert.equal(x.valid(t), false, "잠금 중 선택 시작 무효");
  // 4. 최신 복구(새 읽기 idle) 뒤 새 시도 1회
  const fresh = x.refreshStart();
  assert.equal(fresh.status(), true);
  assert.equal(fresh.models("idle"), true);
  assert.equal(fresh.finish("idle", "새"), true);
  assert.equal(x.lock.get(), false);
  assert.equal(x.ui.move, "idle");
  const t2 = x.ticket();
  assert.equal(x.valid(t2), true, "복구 뒤 새 선택은 정상");
  assert.equal(x.valid(t), false, "옛 표는 복구 뒤에도 무효");

  // 5. 진행 보기 두 번: 옛 읽기 실패가 늦게 와도 최신 화면을 건드리지 않음(current)
  x = make();
  const nOld = x.lock.begin();
  const fresher = x.pollRead("copying");
  fresher();
  assert.equal(x.lock.current(nOld), false, "옛 실패는 적지 않음");
});

test("복구된 이동 보류 안내 정리(Master msg_9799197fa0a4) — 자동 진행 확인이 띄운 실패·보류 안내만 최신 정상에서 지움, 다른 안내·needs-check 유지·늦은 읽기 재표시 0", () => {
  const src = readFileSync(new URL("../src/components/studio/EngineScreen.tsx", import.meta.url), "utf8");
  // 화면 소스의 판정 함수를 그대로 떼어 실행
  const pick = (name) => {
    const a = src.indexOf(`const ${name} = `);
    const b = src.indexOf("\n};\n", a);
    const one = src.indexOf(";\n", a);
    const end = b > 0 && b < src.indexOf("\nconst ", a + 1) ? b + 3 : one + 1;
    return src.slice(a, end).replace(/: (?:EngineModels \| null|Msg \| null)/g, "");
  };
  const code = [pick("lockedBy"), pick("moveClean"), pick("dropMoveNotice")].join("\n");
  const { moveClean, dropMoveNotice } = new Function("parseRoot", "moveBusy", "moveHold", `${code}; return { moveClean, dropMoveNotice };`)(parseRoot, moveBusy, moveHold);
  const root = (state, reason) => ({ root: { name: "AIMaster", drive: "D:", modelsTogether: true, outputsUnderRoot: true, move: { state, reason } } });
  // 정상 판정
  assert.equal(moveClean(root("idle")), true);
  assert.equal(moveClean({}), true, "0.8.8(루트 없음)·옮기는 중 아님");
  assert.equal(moveClean(root("failed", "needs-check")), false, "확인 필요 유지");
  assert.equal(moveClean(root("failed", "no-space")), false, "일반 실패도 아직 정상 아님");
  assert.equal(moveClean(root("zzz")), false, "모르는 상태");
  assert.equal(moveClean(root("copying")), false);
  assert.equal(moveClean({ moving: { done: 1, total: 2 } }), false);
  assert.equal(moveClean({ moveFailed: true }), false, "지난 그림 폴더 옮기기 실패 표시");
  assert.equal(moveClean(null), false);
  // 지우는 대상: 자동 진행 확인이 띄운 실패·보류 두 위치만
  const holdFolder = { ok: false, text: "폴더 상태를 확인해야 합니다…", place: "folder", src: "move" };
  const legacyFail = { ok: false, text: "그림 모델 폴더를 옮기지 못했습니다…", src: "move" };
  assert.equal(dropMoveNotice(holdFolder), null, "폴더 칸 안내");
  assert.equal(dropMoveNotice(legacyFail), null, "기본 위치 안내");
  for (const keep of [
    { ok: true, text: "폴더 옮기기를 마쳤습니다.", place: "folder", src: "move" },
    { ok: false, text: "모델을 지우지 못했습니다.", place: "top" },
    { ok: true, text: "모델 파일을 지웠습니다." },
    { ok: false, text: "고를 수 없는 폴더입니다.", place: "folder" },
    { ok: true, text: "그림 저장 폴더를 바꿨습니다.", place: "folder" },
    { ok: false, text: "그림 모델 목록을 읽지 못했습니다." },
    null,
  ]) assert.equal(dropMoveNotice(keep), keep, JSON.stringify(keep));

  // 순서 모형: 진행 보기가 보류 안내를 띄움 → 최신 정상 읽기가 지움 → 늦게 온 옛 needs-check 읽기는 순번에 막혀 다시 띄우지 못함
  const createLatch = loadLatch();
  const lock = createLatch();
  let msg = null;
  const pollRead = (m) => {
    const n = lock.begin();
    return () => {
      if (!lock.apply(n, false === moveClean(m) && m.root?.move.state !== "idle")) return false;
      if (moveClean(m)) msg = dropMoveNotice(msg);
      else msg = { ok: false, text: "보류", place: "folder", src: "move" };
      return true;
    };
  };
  pollRead(root("failed", "needs-check"))();
  assert.ok(msg && msg.src === "move", "보류 안내 표시");
  const late = pollRead(root("failed", "needs-check")); // 먼저 시작했지만 늦게 도착할 옛 읽기
  pollRead(root("idle"))(); // 최신 정상
  assert.equal(msg, null, "정상 복구로 정리");
  assert.equal(late(), false, "늦게 온 옛 읽기는 안내를 다시 띄우지 못함");
  assert.equal(msg, null);
  // 실제 상태가 계속 needs-check면 안내 유지
  pollRead(root("failed", "needs-check"))();
  pollRead(root("failed", "needs-check"))();
  assert.ok(msg && !msg.ok, "needs-check 유지 시 계속 안내");

  // 소스 계약: 두 위치에 출처 표시, 정리는 최신 쓰기 직후 두 곳(refresh 마지막 차지 뒤·진행 보기 apply 뒤)
  assert.match(src, /text: moveLine\(rm\) \|\| "폴더 옮기기 상태를 확인했습니다\.", place: "folder", src: "move" \}/);
  assert.match(src, /text: "그림 모델 폴더를 옮기지 못했습니다\. 엔진 창을 확인한 뒤 다시 골라 주세요\.", src: "move" \}/);
  assert.match(src, /if \(!lock\.claim\(n\)\) return "stale";\s*setOutput\(out\);\s*setPaired\(isPaired\);\s*setModels\(m\);\s*if \(moveClean\(m\)\) setMsg\(dropMoveNotice\);/);
  assert.match(src, /if \(!lock\.apply\(n, lockedBy\(m\)\)\) return;[\s\S]{0,200}?setModels\(m\);\s*if \(moveClean\(m\)\) setMsg\(dropMoveNotice\);/);
  assert.equal((src.match(/setMsg\(dropMoveNotice\)/g) || []).length, 2);
});

test("폴더 이름 안내(주인님 11-25 결정) — Image_Model·Music_Model·Image_Output·Music_Output, 폴더마다 따로 바꾸기", () => {
  const s = readFileSync(new URL("../src/components/studio/EngineScreen.tsx", import.meta.url), "utf8");
  assert.ok(s.includes("엔진 0.8.9의 기본값은 엔진 모델 루트 아래 「Image_Output」이며, 원하는 위치로 바꿀 수 있습니다"), "0.8.9 기본값으로 명시");
  assert.ok(s.includes("기본 위치를 쓰는 그림·음악 모델을 이 폴더 아래 「Image_Model」·「Music_Model」로 함께 옮깁니다"), "기본 위치 모델만");
  assert.ok(s.includes("따로 정해 둔 모델 폴더·결과 폴더와 이미 저장한 그림·노래 파일은 그대로 둡니다"), "개별 지정·결과 파일 유지");
  assert.ok(s.includes("복사가 필요하면 모델 크기에 따라 시간이 걸릴 수 있으니"), "시간 표현");
  assert.ok(!s.includes("같은 드라이브면 바로"), "같은 드라이브 즉시 단정 없음(Master msg_75aa7a7a136f)");
  assert.ok(s.includes("새로 정하는 기본값(엔진 0.8.9): 루트 아래 「Image_Model」·「Music_Model」·「Image_Output」·「Music_Output」 — 지금 쓰는 폴더는 위에 보이는 그대로"), "현재 경로는 엔진 응답 그대로");
  // 0.8.8 실제 동작 설명 한 줄(고른 폴더 안 「ImageModels」)은 일부러 둔 것 — 그 줄을 빼고 검사
  const rest = s.split("\n").filter((l) => !l.includes("지금 엔진(0.8.8)은 고른 폴더 안에")).join("\n");
  assert.ok(!/「그림」\)|「ImageModels」|「MusicModels」/.test(rest), "옛 이름 안내 없음(함수 이름 getImageModels·0.8.8 설명 줄 제외)");
});

test("폴더 표시(주인님 「어느폴더 밑에 있는지 알수가 없는 상태」) — 드라이브 「E:\\」도 받고, 0.8.8 확인창에 실제로 옮겨질 위치", () => {
  assert.equal(folderLabel({ name: "Image_Model", drive: "E:\\" }), "E: … \\ Image_Model", "0.8.8 pick-folder 드라이브 모양");
  assert.equal(folderLabel({ name: "Image_Model", drive: "E:/" }), "E: … \\ Image_Model");
  assert.equal(folderLabel({ name: "x", drive: "e" }), "E: … \\ x");
  assert.equal(folderLabel({ name: "x", drive: "C:\\Users" }), "?: … \\ x", "경로는 버림");
  const s = readFileSync(new URL("../src/components/studio/EngineScreen.tsx", import.meta.url), "utf8");
  assert.ok(s.includes("{!hasRoot && (") && s.includes("옮겨질 위치: <b>{folderLabel(picked)} \\ ImageModels</b>"), "0.8.8에서만 실제 위치 미리 보기");
});

test("전체 경로 표시(주인님 「전체 경로, 사용자 이름만 가림」, 계약 13-2 213303880) — shown 있으면 그대로, 없거나 위험하면 드라이브 … 이름", () => {
  assert.equal(folderLabel({ name: "Image_Model", drive: "E:\\", shown: "E:\\Free_AI_Model\\Image_Model" }), "E:\\Free_AI_Model\\Image_Model");
  assert.equal(folderLabel({ name: "AI", drive: "C", shown: "C:\\Users\\…\\Documents\\AI" }), "C:\\Users\\…\\Documents\\AI", "사용자 이름 가린 모양");
  assert.equal(folderLabel({ name: "AI", drive: "C", shown: "C:\\Users\\Kim Min\\Documents\\AI" }), "C: … \\ AI", "가리지 않은 사용자 이름은 버림");
  assert.equal(folderLabel({ name: "x", drive: "", shown: "\\\\nas\\share\\x" }), "?: … \\ x", "UNC는 shown 없음과 같게");
  assert.equal(folderLabel({ name: "x", drive: "D:\\" }), "D: … \\ x", "0.8.8(shown 없음)은 지금 표시");
  assert.equal(shownPath("E:\\a\u0007b\nc"), "E:\\abc", "제어 글자 제거");
  assert.equal(shownPath("E:\\" + "a".repeat(400)).length, 260);
  assert.equal(shownPath(42), "");
  assert.equal(parseRoot({ root: { name: "Free_AI_Model", drive: "E:\\", shown: "E:\\Free_AI_Model" } }).shown, "E:\\Free_AI_Model");
  assert.equal(parseOutput({ name: "Image_Output", shown: "E:\\Free_AI_Model\\Image_Output" }).shown, "E:\\Free_AI_Model\\Image_Output");
});

test("연결 계층 — 세 폴더 선택 결과에 shown 전달(있을 때만)", () => {
  const e = readFileSync(new URL("../src/lib/engine.ts", import.meta.url), "utf8");
  assert.equal((e.match(/\.\.\.\(typeof d\.shown === "string" \? \{ shown: d\.shown \} : \{\}\)/g) || []).length, 3);
});

test("맥 경로 shown(음악 담당 msg_4fb45ae0df28, 13-2 규칙 5·6) — 「/」 경로도 같은 검사", () => {
  assert.equal(shownPath("/Users/…/Music/AI"), "/Users/…/Music/AI");
  assert.equal(shownPath("/Volumes/Data/Free_AI_Model"), "/Volumes/Data/Free_AI_Model");
  assert.equal(shownPath("/Users/kimmin/Music/AI"), "", "맥 사용자 이름 미가림은 버림");
  assert.equal(shownPath("//server/share"), "", "이중 슬래시 네트워크 경로 거절");
  assert.equal(shownPath("relative/path"), "");
  assert.equal(folderLabel({ name: "AI", drive: "", shown: "/Users/…/Music/AI" }), "/Users/…/Music/AI");
});

test("name 없는 응답(음악 담당 msg_5b2cf1e310c9, d92d6b35d) — shown 있으면 전체 경로, 없으면 드라이브만", () => {
  assert.equal(folderLabel({ drive: "C:\\" }), "C: … (폴더 이름 숨김)");
  assert.equal(folderLabel({ name: "", drive: "C" }), "C: … (폴더 이름 숨김)");
  assert.equal(folderLabel({ drive: "C", shown: "C:\\Users\\…" }), "C:\\Users\\…", "shown 우선");
  assert.equal(folderLabel(parseRoot({ root: { drive: "C" } })), "C: … (폴더 이름 숨김)");
  assert.equal(folderLabel(parseOutput({ drive: "C", set: true })), "C: … (폴더 이름 숨김)");
  assert.equal(folderLabel({ name: "", drive: "" }), "확인 전");
  assert.equal(folderLabel({ name: "Image_Model", drive: "E:\\" }), "E: … \\ Image_Model", "기존 표시 그대로");
});
