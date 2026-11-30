// 게시 전 「진행 중 저장 기다리기」 최소안 — 2026-11-29, CC-SNS-01, Master 배정 SNS-AIF-PREPOST-RESAVE-MINIMUM.
// 판정 함수(src/lib/pendingSave.ts)는 실제로 실행하고(가짜 타이머), 화면 연결은 글자로 확인한다.
// ★ 이 시험으로 알 수 없는 것: 실제 화면 모양, 실제 저장 API 응답 시간(가짜 Promise로만 확인).
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const P = await import("../src/lib/pendingSave.ts");
const read = (f) => readFileSync(new URL(`../src/components/${f}.tsx`, import.meta.url), "utf8");

/** 직접 풀 수 있는 Promise */
function deferred() {
  let resolve, reject;
  const promise = new Promise((a, b) => { resolve = a; reject = b; });
  return { promise, resolve, reject };
}
/** 가짜 타이머: fire()로 시간 초과를 일으킨다. 걸린 타이머 수·지운 수를 센다 */
function fakeTimer() {
  const t = { set: 0, cleared: 0, fns: [] };
  t.api = {
    set: (fn) => { t.set++; t.fns.push(fn); return t.fns.length; },
    clear: () => { t.cleared++; },
  };
  t.fire = () => t.fns.forEach((fn) => fn());
  return t;
}
const SESSION = { name: "session-1" };

test("저장 확인 번호: 서버 번호만 인정(임시 hist_·빈 값·문자 아닌 값은 아님)", () => {
  assert.equal(P.confirmedId("3f2c-uuid"), true);
  for (const v of [undefined, null, "", "  ", "hist_1732870000000", 7, {}]) assert.equal(P.confirmedId(v), false, String(v));
  assert.equal(P.SAVE_WAIT_MS, 20_000);
});

test("이미 시작된 저장만 기다림: 기록이 없거나 다른 사진·다른 세션이면 기다리지 않고 바로 게시(none)", async () => {
  const t = fakeTimer();
  assert.deepEqual(await P.waitPendingSave(null, "blob:a", SESSION, 20_000, t.api), { state: "none" });
  const p = P.makePendingSave(["blob:a", "data:a"], SESSION, deferred().promise);
  assert.deepEqual(await P.waitPendingSave(p, "blob:b", SESSION, 20_000, t.api), { state: "none" });          // 다른 사진
  assert.deepEqual(await P.waitPendingSave(p, "blob:a", { name: "other" }, 20_000, t.api), { state: "none" });  // 세션 교체
  assert.deepEqual(await P.waitPendingSave(p, "", SESSION, 20_000, t.api), { state: "none" });
  assert.equal(t.set, 0, "기다리지 않을 때는 타이머도 걸지 않는다");
  // 빈 주소는 열쇠로 쓰지 않는다
  assert.deepEqual(P.makePendingSave([null, undefined, "", "blob:a"], SESSION, Promise.resolve("x")).keys, ["blob:a"]);
});

test("저장 성공: 서버 번호를 돌려주고 타이머를 지운다 / 실패·불명(null·hist_·예외)은 failed", async () => {
  const t = fakeTimer();
  const d = deferred();
  const p = P.makePendingSave(["blob:a"], SESSION, d.promise);
  const w = P.waitPendingSave(p, "blob:a", SESSION, 20_000, t.api);
  d.resolve("srv-1");
  assert.deepEqual(await w, { state: "saved", id: "srv-1" });
  assert.equal(t.cleared, 1);
  for (const bad of [null, "hist_1", undefined]) {
    const q = P.makePendingSave(["blob:a"], SESSION, Promise.resolve(bad));
    assert.deepEqual(await P.waitPendingSave(q, "blob:a", SESSION, 20_000, fakeTimer().api), { state: "failed" });
  }
  const r = P.makePendingSave(["blob:a"], SESSION, Promise.reject(new Error("network")));
  assert.deepEqual(await P.waitPendingSave(r, "blob:a", SESSION, 20_000, fakeTimer().api), { state: "failed" });
});

test("시간 초과: 20초가 지나면 기다림을 끝내고 게시를 이어 간다(timeout), 늦게 끝난 저장은 이 기다림 결과를 바꾸지 않는다", async () => {
  const t = fakeTimer();
  const d = deferred();
  const p = P.makePendingSave(["blob:a"], SESSION, d.promise);
  const w = P.waitPendingSave(p, "blob:a", SESSION, 20_000, t.api);
  t.fire();
  assert.deepEqual(await w, { state: "timeout" });
  d.resolve("srv-late");                          // 늦게 끝남
  assert.deepEqual(await w, { state: "timeout" });
  assert.equal(await p.promise, "srv-late");     // 저장 자체는 그대로 끝난다(화면 반영은 기존 저장 함수가 같은 사진일 때만)
});

test("인스타·쓰레드 동시 요청: 같은 Promise 하나를 함께 기다리고 저장 POST는 1번뿐, 기다리기는 POST를 만들지 않는다", async () => {
  let posts = 0;
  const d = deferred();
  const save = () => { posts++; return d.promise; };
  const p = P.makePendingSave(["blob:a"], SESSION, save());
  const insta = P.waitPendingSave(p, "blob:a", SESSION, 20_000, fakeTimer().api);
  const threads = P.waitPendingSave(p, "blob:a", SESSION, 20_000, fakeTimer().api);
  d.resolve("srv-1");
  assert.deepEqual(await Promise.all([insta, threads]), [{ state: "saved", id: "srv-1" }, { state: "saved", id: "srv-1" }]);
  assert.equal(posts, 1);
  assert.equal(P.makePendingSave.length, 3);   // 저장 함수를 받지 않는다(다시 부를 수단이 없음 = 재시도 0)
});

test("안내 한 줄: 저장 성공·실패·시간 초과는 각각 다르게, 기다리지 않았으면 빈 글", () => {
  assert.equal(P.saveWaitNotice({ state: "none" }), "");
  assert.match(P.saveWaitNotice({ state: "saved", id: "x" }), /갤러리 저장이 끝나/);
  const f = P.saveWaitNotice({ state: "failed" });
  assert.match(f, /저장을 확인하지 못한 채 게시/);
  assert.match(f, /내려받아/);
  assert.match(P.saveWaitNotice({ state: "timeout" }), /20초 안에 끝나지 않아/);
});

test("화면 연결: 두 저장 함수가 진행 중 저장을 기록하고, 기다리기는 지금 세션으로 판정한다", () => {
  const s = read("InfluencerStudio");
  assert.match(s, /const pendingSaveRef = useRef<PendingSave \| null>\(null\);/);
  assert.match(s, /waitPendingSave\(pendingSaveRef\.current, image, sessionRef\.current\)/);
  const legacy = s.slice(s.indexOf("const saveToHistory"), s.indexOf("const showSavedHistory"));
  assert.match(legacy, /pendingSaveRef\.current = makePendingSave\(\[imageUrl\], null, saving\);/);
  const asset = s.slice(s.indexOf("const saveHistoryJpeg"), s.indexOf("// [다시 불러오기] — 누를 때마다"));
  assert.ok(asset.length > 200, "저장 함수 범위를 찾았다");
  assert.match(asset, /pendingSaveRef\.current = makePendingSave\(\[shown, jpeg\], session, saving\);/);
  // 기존 화면 반영 조건(같은 사진일 때만 번호)은 그대로
  assert.match(legacy, /prev\.imageUrl === imageUrl \? \{ \.\.\.prev, historyId: saved\.id \}/);
  assert.match(asset, /prev\.imageUrl === shown \|\| prev\.imageUrl === jpeg/);
  assert.match(s, /waitCurrentSave=\{waitCurrentSave\}/);
  const d = read("ImageDisplay");
  assert.match(d, /waitCurrentSave=\{waitCurrentSave\}/);
  const pp = read("PlatformPublishPanel");
  assert.match(pp, /<InstagramPublishPanel \{\.\.\.props\} currentHistoryId=\{currentHistoryId\} waitCurrentSave=\{waitCurrentSave\} \/>/);
  assert.match(pp, /<ThreadsPublishPanel \{\.\.\.props\} currentHistoryId=\{currentHistoryId\} waitCurrentSave=\{waitCurrentSave\}/);
  assert.doesNotMatch(pp, /<ShortsPublishPanel[^>]*waitCurrentSave/);
});

test("게시 칸: 안내가 뜰 때만, 사진 준비 전에 한 번 기다리고 결과와 상관없이 게시를 이어 간다(저장 POST 없음)", () => {
  for (const f of ["InstagramPublishPanel", "ThreadsPublishPanel"]) {
    const s = read(f);
    const sub = s.slice(s.indexOf("async function submit"), s.indexOf("setBusy(\"사진 준비 중...\")"));
    assert.match(sub, /if \(waitCurrentSave && showUnsavedNotice\(picked, currentHistoryId\)\) \{/, f);
    assert.match(sub, /const w = await waitCurrentSave\(currentImage\);/, f);
    assert.match(sub, /if \(imageRef\.current === currentImage\) setSaveNote\(saveWaitNotice\(w\)\);/, f);   // 다른 사진으로 바뀌었으면 결과를 보이지 않음
    assert.doesNotMatch(sub.slice(sub.indexOf("if (waitCurrentSave")), /throw|return/, `${f}: 저장 결과 때문에 게시를 멈추지 않는다`);
    assert.doesNotMatch(s, /\/api\/history/, `${f}: 게시 칸은 저장 요청을 보내지 않는다`);
    assert.match(s, /setSaveNote\(""\);/, f);
    assert.match(s, /\{saveNote && <p data-save-note/, f);
  }
});
