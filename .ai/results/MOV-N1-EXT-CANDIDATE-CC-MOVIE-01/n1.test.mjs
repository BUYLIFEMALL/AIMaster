// N1 후보 정적 시험 — 브라우저·설치·권한 요청 없이 가짜 chrome으로만 확인한다.
// 실행: node --test n1.test.mjs (cand/extension 과 base/extension 이 옆 폴더에 있어야 함)
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";

const EXT = process.env.N1_EXT ?? path.resolve(import.meta.dirname, "../cand/extension");
const BASE = process.env.N1_BASE ?? path.resolve(import.meta.dirname, "../base/extension");
const plain = (v) => JSON.parse(JSON.stringify(v));
const read = (d, f) => fs.readFileSync(path.join(d, f), "utf8");

function loadPlan() {
  const ctx = {};
  ctx.self = ctx;
  vm.createContext(ctx);
  vm.runInContext(read(EXT, "recordPlan.js"), ctx);
  return ctx.RecordPlan;
}

function fakeChrome({ offscreen = false } = {}) {
  const log = { native: [], portOut: [], created: 0, sent: [] };
  const L = (arr) => ({ addListener: (f) => arr.push(f) });
  const ext = [];
  const internal = [];
  const chrome = {
    runtime: {
      id: "SELF",
      getManifest: () => JSON.parse(read(EXT, "manifest.json")),
      onConnectExternal: L(ext),
      onMessage: L(internal),
      connectNative: () => ({ onMessage: L([]), onDisconnect: L([]), postMessage: (m) => log.native.push(m), disconnect() {} }),
      getContexts: async () => (log.created ? [{}] : []),
      getURL: (p) => "chrome-extension://SELF/" + p,
      sendMessage: async (m) => {
        log.sent.push(m);
        return { ok: true, status: m.type === "rec-start" ? "recording" : "idle" };
      },
      lastError: null,
    },
  };
  if (offscreen) {
    chrome.offscreen = {
      createDocument: async () => { log.created++; },
      closeDocument: async () => { log.created = 0; },
    };
  }
  const ctx = { chrome, URL, console };
  ctx.self = ctx;
  ctx.importScripts = (f) => vm.runInContext(read(EXT, f), ctx);
  vm.createContext(ctx);
  vm.runInContext(read(EXT, "background.js"), ctx);
  return { ext, internal, log };
}

function port(origin, log) {
  const on = [];
  return {
    sender: { origin },
    onMessage: { addListener: (f) => on.push(f) },
    onDisconnect: { addListener() {} },
    postMessage: (m) => log.portOut.push(m),
    disconnect: () => log.portOut.push("DISCONNECTED"),
    emit: (m) => on.forEach((f) => f(m)),
  };
}

function call(listener, message, sender) {
  return new Promise((resolve) => {
    const keep = listener(message, sender, resolve);
    if (keep !== true) resolve("IGNORED");
  });
}

test("manifest: 기존 key·필수 권한·연결 주소 그대로, 선택 권한과 팝업만 추가", () => {
  const b = JSON.parse(read(BASE, "manifest.json"));
  const c = JSON.parse(read(EXT, "manifest.json"));
  for (const k of ["key", "permissions", "externally_connectable", "background", "version", "version_name", "name"]) assert.deepEqual(c[k], b[k], k);
  assert.deepEqual(c.permissions, ["nativeMessaging"]);
  assert.deepEqual(c.optional_permissions, ["tabCapture", "offscreen"]);
  assert.equal(c.action.default_popup, "popup.html");
  assert.ok(!("host_permissions" in c) && !("content_scripts" in c));
  assert.deepEqual(Object.keys(c).filter((k) => !(k in b)).sort(), ["action", "optional_permissions"]);
});

test("background: 기존 내용이 글자 그대로 앞부분에 있음", () => {
  assert.ok(read(EXT, "background.js").startsWith(read(BASE, "background.js")));
});

for (const offscreen of [false, true]) {
  const label = offscreen ? "권한 허용 상태" : "권한 없음 상태";
  test(`${label}: 고속 변환 중계 회귀 — ext-hello·렌더러 명령 7개 그대로·남의 주소 차단`, () => {
    const { ext, log } = fakeChrome({ offscreen });
    const p = port("https://video-to-gif.buylife.xyz", log);
    ext[0](p);
    p.emit({ type: "ext-hello" });
    assert.deepEqual(plain(log.portOut[0]), { type: "ext-hello", version: "v1.35" });
    const cmds = ["ping", "gif", "audio", "loop", "normalize", "compress", "encode"].map((type, i) => ({ type, id: i }));
    cmds.forEach((m) => p.emit(m));
    assert.deepEqual(plain(log.native), cmds);
    ext[0](port("https://evil.example.com", log));
    assert.equal(log.portOut.at(-1), "DISCONNECTED");
  });
}

test("녹화 분기: 권한 없음이면 NO_PERMISSION, 오프스크린 만들지 않음", async () => {
  const { internal, log } = fakeChrome({ offscreen: false });
  const r = await call(internal[0], { target: "background", type: "rec-start", streamId: "s" }, { id: "SELF" });
  assert.equal(r.code, "NO_PERMISSION");
  assert.equal(log.created, 0);
});

test("녹화 분기: 남의 확장·웹페이지 탭·받는 곳 다름·모르는 종류는 무시", async () => {
  const { internal, log } = fakeChrome({ offscreen: true });
  const cases = [
    [{ target: "background", type: "rec-start" }, { id: "OTHER" }],
    [{ target: "background", type: "rec-start" }, { id: "SELF", tab: { id: 1 } }],
    [{ target: "offscreen", type: "rec-start" }, { id: "SELF" }],
    [{ target: "background", type: "gif" }, { id: "SELF" }],
    [null, { id: "SELF" }],
  ];
  for (const [m, s] of cases) assert.equal(await call(internal[0], m, s), "IGNORED");
  assert.equal(log.created, 0);
  assert.equal(log.sent.length, 0);
});

test("녹화 분기: 시작 → 오프스크린 1개 만들고 전달, 지우기 뒤 닫힘", async () => {
  const { internal, log } = fakeChrome({ offscreen: true });
  const me = { id: "SELF" };
  assert.deepEqual(plain(await call(internal[0], { target: "background", type: "rec-status" }, me)), { ok: true, status: "idle", elapsed: 0, result: null });
  assert.equal(log.created, 0);
  await call(internal[0], { target: "background", type: "rec-start", streamId: "sid", maxSec: 30 }, me);
  await call(internal[0], { target: "background", type: "rec-start", streamId: "sid2", maxSec: 30 }, me);
  assert.equal(log.created, 1, "이미 있으면 다시 만들지 않음");
  assert.deepEqual(plain(log.sent[0]), { target: "offscreen", type: "rec-start", streamId: "sid", maxSec: 30 });
  await call(internal[0], { target: "background", type: "rec-clear" }, me);
  assert.equal(log.created, 0);
});

test("recordPlan: 30초 상한·형식 고르기·오류 문구·파일 이름", () => {
  const P = loadPlan();
  assert.deepEqual([P.clampMaxSec(10), P.clampMaxSec(99), P.clampMaxSec(0), P.clampMaxSec("x"), P.clampMaxSec(2.9)], [10, 30, 30, 30, 2]);
  assert.equal(P.pickMime((m) => m === "video/webm"), "video/webm");
  assert.equal(P.pickMime((m) => m.includes("vp9")), "video/webm;codecs=vp9,opus");
  assert.equal(P.pickMime(() => false), "");
  assert.match(P.errorText("DENIED"), /고속 변환은 그대로/);
  assert.equal(P.fileName(new Date(2026, 10, 28, 9, 5, 7)), "tab-recording-20261128-090507.webm");
});

test("팝업·오프스크린: 인라인 스크립트·인라인 이벤트 없음, 같은 폴더 파일만, 외부 전송 없음", () => {
  for (const f of ["popup.html", "offscreen.html"]) {
    const h = read(EXT, f);
    for (const [, attrs, body] of h.matchAll(/<script([^>]*)>([\s\S]*?)<\/script>/g)) {
      assert.match(attrs, /\bsrc="/, `${f}: 스크립트는 src 파일만`);
      assert.equal(body.trim(), "", `${f}: 인라인 코드 없음`);
    }
    assert.doesNotMatch(h, /\son[a-z]+=/i);
    for (const [, src] of h.matchAll(/src="([^"]+)"/g)) assert.ok(fs.existsSync(path.join(EXT, src)), src);
  }
  for (const f of ["popup.js", "offscreen.js", "recordPlan.js"]) {
    assert.doesNotMatch(read(EXT, f), /fetch\(|XMLHttpRequest|WebSocket|connectNative|chrome\.windows\.create/, f);
  }
});
