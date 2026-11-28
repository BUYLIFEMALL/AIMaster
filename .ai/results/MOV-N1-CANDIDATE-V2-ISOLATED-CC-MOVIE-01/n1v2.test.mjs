// N1 후보 v2 정적·합성 시험 — 브라우저·설치·권한 요청·실제 녹화 없이 가짜 chrome·가짜 화면으로만 확인한다.
// 실행: node --test n1v2.test.mjs (환경 변수 N1_EXT=v2 확장 폴더, N1_BASE=정식 v1.35 폴더, N1_REAL_WEBM=실기 녹화 파일(선택))
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";

const HERE = import.meta.dirname;
const EXT = process.env.N1_EXT ?? path.resolve(HERE, "../v2/extension");
const BASE = process.env.N1_BASE ?? path.resolve(HERE, "../orig/extension");
const REAL = process.env.N1_REAL_WEBM ?? "";
const read = (d, f) => fs.readFileSync(path.join(d, f), "utf8");
const plain = (v) => JSON.parse(JSON.stringify(v));

function loadPlan() {
  const ctx = {};
  ctx.self = ctx;
  vm.createContext(ctx);
  vm.runInContext(read(EXT, "recordPlan.js"), ctx);
  return ctx.RecordPlan;
}
const P = loadPlan();

// ── 합성 WebM(EBML) 만들기 ──
const id = (n) => { const a = []; while (n) { a.unshift(n & 0xff); n = Math.floor(n / 256); } return a; };
const size8 = (v) => { const a = [0x01]; for (let i = 6; i >= 0; i--) a.push(Math.floor(v / 2 ** (8 * i)) & 0xff); return a; };
const el = (i, data, s = null) => [...id(i), ...(s ?? [0x80 | data.length]), ...data];
function synthWebm({ withDuration = false, segmentKnown = false, scale = 1000000 } = {}) {
  const ebml = el(0x1a45dfa3, [...el(0x4282, [...Buffer.from("webm")])]);
  const infoKids = [...el(0x2ad7b1, id(scale)), ...el(0x4d80, [...Buffer.from("t")])];
  if (withDuration) infoKids.push(0x44, 0x89, 0x88, ...new Uint8Array(new Float64Array([1]).buffer).reverse());
  const info = el(0x1549a966, infoKids);
  const cluster = [0x1f, 0x43, 0xb6, 0x75, 0x01, 0xff, 0xff, 0xff, 0xff, 0xff, 0xff, 0xff, 0xe7, 0x81, 0x00];
  const body = [...info, ...cluster];
  const segSize = segmentKnown ? size8(body.length) : [0x01, 0xff, 0xff, 0xff, 0xff, 0xff, 0xff, 0xff];
  return new Uint8Array([...ebml, 0x18, 0x53, 0x80, 0x67, ...segSize, ...body]);
}
function readDuration(bytes) {
  for (let i = 0; i + 11 <= bytes.length; i++) {
    if (bytes[i] === 0x44 && bytes[i + 1] === 0x89 && bytes[i + 2] === 0x88) return new DataView(bytes.buffer, bytes.byteOffset + i + 3, 8).getFloat64(0, false);
  }
  return null;
}

test("manifest: 정식 v1.35 대비 action·optional_permissions(tabCapture·offscreen·activeTab)만 추가", () => {
  const b = JSON.parse(read(BASE, "manifest.json"));
  const c = JSON.parse(read(EXT, "manifest.json"));
  for (const k of ["key", "permissions", "externally_connectable", "background", "version", "version_name", "name"]) assert.deepEqual(c[k], b[k], k);
  assert.deepEqual(c.permissions, ["nativeMessaging"]);
  assert.deepEqual(c.optional_permissions, ["tabCapture", "offscreen", "activeTab"]);
  assert.deepEqual(Object.keys(c).filter((k) => !(k in b)).sort(), ["action", "optional_permissions"]);
  assert.deepEqual([...P.REC_PERMISSIONS], c.optional_permissions, "팝업이 요청하는 권한 = 선택 권한 목록");
});

test("background: 정식 v1.35 중계 59줄 글자 그대로", () => {
  assert.ok(read(EXT, "background.js").startsWith(read(BASE, "background.js")));
});

test("녹화 대상: 웹페이지만 녹화, 브라우저·확장·새 탭 화면은 막음, 정보 없으면 「앞에 보이는 탭」 안내", () => {
  assert.equal(P.describeTarget(null).ok, false);
  const unknown = P.describeTarget({ id: 3 });
  assert.equal(unknown.ok, true);
  assert.equal(unknown.known, false);
  for (const url of ["ego://extensions/", "chrome://newtab/", "chrome-extension://abc/popup.html", "edge://settings", "about:blank", "devtools://x"]) {
    const t = P.describeTarget({ id: 1, url, title: "확장 프로그램" });
    assert.equal(t.ok, false, url);
    assert.match(t.label, /녹화할 수 없는 화면/);
  }
  for (const url of ["http://127.0.0.1:8765/", "https://www.buylife.xyz/", "file:///D:/a.html"]) assert.equal(P.describeTarget({ id: 1, url, title: "N1 녹화 시험 페이지" }).ok, true, url);
  assert.equal(P.describeTarget({ id: 1, url: "https://a.b/", title: "N1 녹화 시험 페이지" }).label, "녹화할 탭: N1 녹화 시험 페이지");
  assert.equal(P.shortTitle("가".repeat(50)).length, 40);
});

test("완료 문구: 탭 이름·끝난 시각·초·MB로 옛 결과와 새 결과 구분", () => {
  const endedAt = new Date(2026, 10, 29, 0, 21, 27).getTime();
  assert.equal(P.doneText({ title: "N1 녹화 시험 페이지", endedAt, sec: 14.6, bytes: 4766022 }), "녹화 완료: 「N1 녹화 시험 페이지」 00:21:27 · 14.6초 · 4.5MB");
  assert.equal(P.doneText({ endedAt: NaN, sec: 1, bytes: 0 }), "녹화 완료: · 1초 · 0.0MB");
  assert.equal(P.fileName(new Date(endedAt)), "tab-recording-20261129-002127.webm");
});

test("WebM 길이 보정(합성): Duration 없으면 추가, 있으면 그대로, WebM 아니면 그대로", () => {
  const src = synthWebm();
  assert.equal(readDuration(src), null);
  const r = P.fixWebmDuration(src, 14625);
  assert.equal(r.changed, true);
  assert.equal(readDuration(r.bytes), 14625);
  assert.equal(r.bytes.length, src.length + 11 + 7, "Duration 11바이트 + Info 크기 1→8바이트");
  assert.equal(P.fixWebmDuration(r.bytes, 14625).changed, false, "두 번 적용해도 그대로");
  assert.equal(P.fixWebmDuration(synthWebm({ withDuration: true }), 5).reason, "이미 Duration 있음");
  assert.equal(P.fixWebmDuration(new Uint8Array([1, 2, 3, 4]), 5).changed, false);
  assert.equal(P.fixWebmDuration(src, 0).changed, false);
  const tail = src.slice(-15);
  assert.deepEqual([...r.bytes.slice(-15)], [...tail], "Info 뒤(Cluster) 바이트는 그대로");
});

test("WebM 길이 보정(합성): Segment 크기가 정해진 파일은 크기도 늘림, TimecodeScale 반영", () => {
  const src = synthWebm({ segmentKnown: true });
  const r = P.fixWebmDuration(src, 2000);
  assert.equal(r.changed, true);
  const segAt = src.indexOf(0x18) ; // EBML 헤더 뒤 첫 Segment ID 위치
  const before = Number(new DataView(src.buffer).getBigUint64(segAt + 4) & 0x00ffffffffffffffn);
  const after = Number(new DataView(r.bytes.buffer).getBigUint64(segAt + 4) & 0x00ffffffffffffffn);
  assert.equal(after - before, 18);
  assert.equal(readDuration(P.fixWebmDuration(synthWebm({ scale: 1000 }), 2).bytes), 2000, "TimecodeScale 1µs면 2ms = 2000틱");
});

test("WebM 길이 보정(실기 녹화 파일, 있으면): duration 추가·크기 +18바이트", { skip: !REAL || !fs.existsSync(REAL) }, () => {
  const src = new Uint8Array(fs.readFileSync(REAL));
  const r = P.fixWebmDuration(src, 14625);
  assert.equal(r.changed, true);
  assert.equal(r.bytes.length, src.length + 18);
  assert.equal(readDuration(r.bytes), 14625);
});

// ── 오프스크린 흐름(가짜 미디어) ──
// 시계: Date.now()를 부를 때마다 1초씩 흐름(가짜 녹화가 0초로 끝나지 않게)
let tick = Date.UTC(2026, 10, 28, 15, 21, 0);
class TickDate extends Date {
  static now() { tick += 1000; return tick; }
}

function loadOffscreen() {
  const listeners = [];
  let recorder;
  const urls = [];
  const revoked = [];
  // fail.media: 화면 획득 실패, fail.recorder: 녹화기 생성 실패, hold: 화면 획득을 붙잡아 두기(시작 겹침 시험)
  const fail = { media: false, recorder: false, start: false, hold: null };
  const stopped = [];
  class FakeRecorder {
    constructor(stream, opts) {
      if (fail.recorder) throw new Error("NotSupportedError");
      this.mimeType = opts?.mimeType || "video/webm"; this.state = "inactive"; recorder = this;
    }
    static isTypeSupported(m) { return m === "video/webm;codecs=vp9,opus"; }
    start() { if (fail.start) throw new Error("InvalidStateError: start failed"); this.state = "recording"; }
    stop() { this.state = "inactive"; this.ondataavailable({ data: new Blob([synthWebm()]) }); this.onstop(); }
  }
  const track = { stop() { stopped.push("track"); }, addEventListener() {} };
  const ctx = {
    chrome: { runtime: { id: "SELF", onMessage: { addListener: (f) => listeners.push(f) } } },
    navigator: { mediaDevices: { getUserMedia: async () => {
      if (fail.hold) await fail.hold;
      if (fail.media) throw new Error("AbortError: Error starting tab capture");
      return { getTracks: () => [track], getVideoTracks: () => [track] };
    } } },
    MediaRecorder: FakeRecorder,
    AudioContext: class { createMediaStreamSource() { return { connect() {} }; } get destination() { return {}; } close() { stopped.push("audio"); return Promise.resolve(); } },
    Blob,
    URL: { createObjectURL: (b) => { const u = "blob:x/" + urls.length; urls.push(b); return u; }, revokeObjectURL: (u) => revoked.push(u) },
    setTimeout: () => 1, clearTimeout() {}, Date: TickDate, Promise, Uint8Array, String, Math,
  };
  ctx.self = ctx;
  vm.createContext(ctx);
  vm.runInContext(read(EXT, "recordPlan.js"), ctx);
  vm.runInContext(read(EXT, "offscreen.js"), ctx);
  const call = (type, extra = {}) => new Promise((res) => listeners[0]({ target: "offscreen", type, ...extra }, { id: "SELF" }, res));
  return { call, urls, revoked, fail, stopped, get recorder() { return recorder; } };
}

async function recordOnce(o, title) {
  await o.call("rec-start", { streamId: "sid", maxSec: 10, title });
  await o.call("rec-stop");
  for (let i = 0; i < 4; i++) await new Promise((r) => setImmediate(r));
  return o.call("rec-status");
}

test("보완: 새 캡처 시작 전 실패(화면 획득 실패)면 이전 녹화 파일·내려받기 상태를 그대로 둠", async () => {
  const o = loadOffscreen();
  const done = await recordOnce(o, "첫 녹화");
  assert.equal(done.status, "done");
  o.stopped.length = 0;
  o.fail.media = true;
  const r = await o.call("rec-start", { streamId: "bad", maxSec: 10, title: "실패할 녹화" });
  assert.equal(r.ok, false);
  assert.equal(r.code, "CAPTURE_FAILED");
  const after = await o.call("rec-status");
  assert.equal(after.status, "done");
  assert.deepEqual(plain(after.result), plain(done.result), "이전 결과(주소·이름·탭 이름·시각) 그대로");
  assert.deepEqual(o.revoked, [], "이전 녹화 주소를 해제하지 않음");
  assert.deepEqual(o.stopped, [], "획득 전 실패라 정리할 새 자원 없음");
});

test("보완 R3: MediaRecorder.start 자체가 예외면 새 트랙·새 오디오를 정리하고 이전 완료 파일·상태 유지", async () => {
  const o = loadOffscreen();
  const done = await recordOnce(o, "첫 녹화");
  o.stopped.length = 0;
  o.fail.start = true;
  const r = await o.call("rec-start", { streamId: "sid", maxSec: 10, title: "시작 실패" });
  assert.equal(r.ok, false);
  assert.equal(r.code, "CAPTURE_FAILED");
  assert.match(r.message, /start failed/);
  assert.deepEqual(o.stopped, ["track", "audio"], "새 트랙과 새 오디오 자원 정리");
  const after = await o.call("rec-status");
  assert.equal(after.status, "done");
  assert.deepEqual(plain(after.result), plain(done.result));
  assert.deepEqual(o.revoked, [], "이전 주소 해제 없음");
  assert.equal((await o.call("rec-clear")).ok, true, "시작 중 표시(starting)가 남지 않아 지우기 가능");
  o.fail.start = false;
  const again = await recordOnce(o, "다시 성공");
  assert.equal(again.result.title, "다시 성공");
});

test("보완: 녹화기 생성 실패면 잡은 화면을 끊고 이전 결과는 그대로", async () => {
  const o = loadOffscreen();
  const done = await recordOnce(o, "첫 녹화");
  o.stopped.length = 0;
  o.fail.recorder = true;
  const r = await o.call("rec-start", { streamId: "sid", maxSec: 10, title: "x" });
  assert.equal(r.code, "CAPTURE_FAILED");
  assert.deepEqual(o.stopped, ["track", "audio"], "새로 잡은 탭 화면·오디오를 바로 정리");
  assert.deepEqual(plain((await o.call("rec-status")).result), plain(done.result));
  assert.deepEqual(o.revoked, []);
});

test("보완: 시작이 진행되는 동안 다시 시작·지우기는 BUSY, 이전 결과 유지", async () => {
  const o = loadOffscreen();
  const done = await recordOnce(o, "첫 녹화");
  let release;
  o.fail.hold = new Promise((r) => { release = r; });
  const pending = o.call("rec-start", { streamId: "sid", maxSec: 10, title: "느린 시작" });
  await new Promise((r) => setImmediate(r));
  assert.equal((await o.call("rec-start", { streamId: "sid2", maxSec: 10, title: "겹침" })).code, "BUSY");
  assert.equal((await o.call("rec-clear")).code, "BUSY");
  assert.deepEqual(o.revoked, []);
  assert.deepEqual(plain((await o.call("rec-status")).result), plain(done.result), "시작이 끝나기 전에는 이전 결과가 보임");
  o.fail.hold = null;
  release();
  assert.equal((await pending).ok, true);
  assert.deepEqual(o.revoked, [done.result.url], "새 캡처가 시작된 뒤에만 이전 주소 해제");
});

test("보완(성공 회귀): 실패 뒤 다시 성공하면 그때 이전 주소를 해제하고 새 결과를 만듦", async () => {
  const o = loadOffscreen();
  const first = await recordOnce(o, "첫 녹화");
  o.fail.media = true;
  await o.call("rec-start", { streamId: "bad", maxSec: 10, title: "실패" });
  o.fail.media = false;
  const second = await recordOnce(o, "두 번째 녹화");
  assert.equal(second.status, "done");
  assert.equal(second.result.title, "두 번째 녹화");
  assert.notEqual(second.result.url, first.result.url);
  assert.deepEqual(o.revoked, [first.result.url]);
});

test("오프스크린: 녹화 → 저장 중 → 완료(탭 이름·시각·길이 보정), 완료 뒤 바로 새 녹화 가능·옛 주소 해제", async () => {
  const o = loadOffscreen();
  const s1 = await o.call("rec-start", { streamId: "sid", maxSec: 99, title: "N1 녹화 시험 페이지" });
  assert.deepEqual(plain(s1), { ok: true, status: "recording", maxSec: 30 });
  assert.equal((await o.call("rec-status")).title, "N1 녹화 시험 페이지");
  assert.equal((await o.call("rec-clear")).code, "BUSY");
  await o.call("rec-stop");
  await new Promise((r) => setImmediate(r));
  await new Promise((r) => setImmediate(r));
  const done = await o.call("rec-status");
  assert.equal(done.status, "done");
  assert.equal(done.result.title, "N1 녹화 시험 페이지");
  assert.match(done.result.name, /^tab-recording-\d{8}-\d{6}\.webm$/);
  assert.equal(typeof done.result.endedAt, "number");
  const saved = new Uint8Array(await o.urls[0].arrayBuffer());
  assert.notEqual(readDuration(saved), null, "내려받을 파일에 Duration이 들어감");
  const again = await o.call("rec-start", { streamId: "sid2", maxSec: 10, title: "두 번째" });
  assert.equal(again.ok, true, "완료 상태에서 바로 새 녹화");
  assert.deepEqual(o.revoked, [done.result.url], "옛 녹화 주소는 해제");
  assert.equal((await o.call("rec-status")).result, null, "새 녹화 중에는 옛 결과가 보이지 않음");
});

// ── 팝업 흐름(가짜 화면) ──
function loadPopup({ tab, granted = true, status = { ok: true, status: "idle" }, captureFail = false }) {
  const els = {};
  const mk = (name) => (els[name] ??= { hidden: true, disabled: false, textContent: "", className: "", href: "", download: "", handlers: {}, addEventListener(t, f) { this.handlers[t] = f; } });
  const sent = [];
  let requested = null;
  const ctx = {
    document: { getElementById: mk },
    chrome: {
      runtime: { sendMessage: async (m) => { sent.push(m); return m.type === "rec-status" ? status : { ok: true }; } },
      permissions: { request: async (p) => { requested = p; return granted; } },
      tabs: { query: async () => [tab] },
      tabCapture: { getMediaStreamId: async () => { if (captureFail) throw new Error("Cannot capture a tab with an active stream."); return "SID"; } },
    },
    setInterval: () => 1, setTimeout: () => 1, Promise,
  };
  ctx.self = ctx;
  vm.createContext(ctx);
  vm.runInContext(read(EXT, "recordPlan.js"), ctx);
  vm.runInContext(read(EXT, "popup.js"), ctx);
  const tick = () => new Promise((r) => setImmediate(r));
  return { els, sent, get requested() { return requested; }, tick, click: async (n) => { await els[n].handlers.click(); await tick(); } };
}

test("팝업: 웹페이지 탭이면 탭 이름을 보여 주고, 시작 때 권한 3개 요청 후 탭 이름과 함께 녹화 시작", async () => {
  const p = loadPopup({ tab: { id: 7, url: "http://127.0.0.1:8765/", title: "N1 녹화 시험 페이지" } });
  await p.tick(); await p.tick();
  assert.equal(p.els.target.textContent, "녹화할 탭: N1 녹화 시험 페이지");
  assert.equal(p.els.start.hidden, false);
  await p.click("start");
  assert.deepEqual(plain(p.requested), { permissions: ["tabCapture", "offscreen", "activeTab"] });
  const start = p.sent.find((m) => m.type === "rec-start");
  assert.deepEqual(plain(start), { target: "background", type: "rec-start", streamId: "SID", maxSec: 30, title: "N1 녹화 시험 페이지" });
});

test("팝업: 확장 화면(ego://extensions)에서는 시작 버튼이 꺼지고, 눌러도 녹화하지 않음", async () => {
  const p = loadPopup({ tab: { id: 7, url: "ego://extensions/", title: "확장 프로그램" } });
  await p.tick(); await p.tick();
  assert.match(p.els.target.textContent, /녹화할 수 없는 화면/);
  assert.equal(p.els.target.className, "bad");
  assert.equal(p.els.start.disabled, true);
  await p.click("start");
  assert.equal(p.sent.some((m) => m.type === "rec-start"), false);
  assert.match(p.els.msg.textContent, /녹화할 수 없습니다/);
});

test("팝업: 권한 거부면 녹화하지 않고 「고속 변환은 그대로」 안내", async () => {
  const p = loadPopup({ tab: { id: 7 }, granted: false });
  await p.tick(); await p.tick();
  assert.match(p.els.target.textContent, /앞에 보이는 탭/);
  await p.click("start");
  assert.equal(p.sent.some((m) => m.type === "rec-start"), false);
  assert.match(p.els.msg.textContent, /고속 변환은 그대로/);
});

test("팝업: 완료 상태에서도 「이 탭 새로 녹화」가 보이고, 결과 문구에 탭 이름·시각, 새로 녹화하면 지워진다는 안내", async () => {
  const endedAt = new Date(2026, 10, 29, 0, 21, 27).getTime();
  const result = { url: "blob:x/0", bytes: 4766022, sec: 14.6, name: "tab-recording-20261129-002127.webm", title: "N1 녹화 시험 페이지", endedAt };
  const p = loadPopup({ tab: { id: 7, url: "http://127.0.0.1:8765/", title: "N1 녹화 시험 페이지" }, status: { ok: true, status: "done", result } });
  await p.tick(); await p.tick(); await p.tick();
  assert.equal(p.els.start.hidden, false);
  assert.equal(p.els.start.textContent, "● 이 탭 새로 녹화");
  assert.equal(p.els.save.hidden, false);
  assert.equal(p.els.save.download, "tab-recording-20261129-002127.webm");
  assert.equal(p.els.hint.hidden, false);
  assert.equal(p.els.msg.textContent, "녹화 완료: 「N1 녹화 시험 페이지」 00:21:27 · 14.6초 · 4.5MB");
});

test("팝업·오프스크린·recordPlan: 인라인 스크립트 없음, 외부 전송 없음", () => {
  for (const f of ["popup.html", "offscreen.html"]) {
    const h = read(EXT, f);
    for (const [, attrs, body] of h.matchAll(/<script([^>]*)>([\s\S]*?)<\/script>/g)) {
      assert.match(attrs, /\bsrc="/);
      assert.equal(body.trim(), "");
    }
    assert.doesNotMatch(h, /\son[a-z]+=/i);
  }
  for (const f of ["popup.js", "offscreen.js", "recordPlan.js"]) assert.doesNotMatch(read(EXT, f), /fetch\(|XMLHttpRequest|WebSocket|connectNative|chrome\.windows\.create/, f);
});

test("보완: 권한을 허용해도 탭 주소·제목을 확인할 수 없으면 제한 탭 안내로 멈추고 녹화하지 않음", async () => {
  const p = loadPopup({ tab: { id: 7 }, granted: true });
  await p.tick(); await p.tick();
  await p.click("start");
  assert.deepEqual(plain(p.requested), { permissions: ["tabCapture", "offscreen", "activeTab"] });
  assert.equal(p.sent.some((m) => m.type === "rec-start"), false);
  assert.match(p.els.msg.textContent, /녹화할 수 없습니다/);
  assert.equal(p.els.msg.className, "warn");
});

test("보완: 녹화 ID 받기 실패면 녹화 요청을 보내지 않고 안내(이전 결과는 오프스크린이 그대로 보관)", async () => {
  const endedAt = new Date(2026, 10, 29, 0, 21, 27).getTime();
  const result = { url: "blob:x/0", bytes: 10, sec: 1, name: "tab-recording-20261129-002127.webm", title: "첫 녹화", endedAt };
  const p = loadPopup({ tab: { id: 7, url: "http://127.0.0.1:8765/", title: "N1" }, captureFail: true, status: { ok: true, status: "done", result } });
  await p.tick(); await p.tick(); await p.tick();
  await p.click("start");
  assert.equal(p.sent.some((m) => m.type === "rec-start" || m.type === "rec-clear"), false, "시작·지우기 요청 없음");
  assert.match(p.els.msg.textContent, /녹화할 수 없습니다/);
  assert.equal(p.els.save.download, "tab-recording-20261129-002127.webm", "이전 내려받기 그대로");
});
