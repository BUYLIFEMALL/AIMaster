// 2026-11-29 하단 미니 플레이어 재생 실패 처리 시험(Master msg_7f34b2acb88e).
// 실제 PlayerProvider를 react-dom/client로 돌리고, 문서에 붙지 않는 Audio를 가짜로 바꿔 재생 거절·error 사건을 흉내 낸다.
// 플레이어는 화면 요소를 만들지 않으므로(자식 Probe가 null) 최소한의 가짜 문서·컨테이너로 충분하다.
// 가정: 받기 실패 때 실제 브라우저처럼 paused는 false로 남고 error 사건이 오며, 대기 중인 play() 약속은 거절된다.
import { test } from "node:test";
import assert from "node:assert/strict";
import * as ReactNS from "react";

const React = ReactNS.default ?? ReactNS;
globalThis.React = React; // 이 저장소 tsx 설정은 옛 JSX 변환(React.createElement)을 쓴다
globalThis.IS_REACT_ACT_ENVIRONMENT = true;

const docListeners = new Set();
globalThis.document = {
  addEventListener: (t, f, c) => docListeners.add(`${t}:${c === true}:${f.name}`) || (globalThis.__docFns ??= new Map()).set(f, t),
  removeEventListener: (t, f) => { globalThis.__docFns?.delete(f); },
  querySelectorAll: () => [],
};
globalThis.localStorage = { getItem: () => null, setItem: () => {} };
globalThis.window = globalThis; // react-dom/client가 window 존재를 확인한다(이벤트·스케줄러)
globalThis.window.addEventListener ??= () => {};
globalThis.window.removeEventListener ??= () => {};
// react-dom이 instanceof로 확인하는 화면 요소 종류(빈 종류 — 실제 요소는 만들지 않음)
for (const n of ["Node", "Element", "HTMLElement", "HTMLIFrameElement", "HTMLMediaElement", "Text", "Comment"]) globalThis[n] ??= class {};

class FakeAudio {
  static all = [];
  constructor() { this.src = ""; this.paused = true; this.currentTime = 0; this.duration = 100; this.error = null; this.l = new Map(); this.plays = []; FakeAudio.all.push(this); }
  addEventListener(t, f) { if (!this.l.has(t)) this.l.set(t, new Set()); this.l.get(t).add(f); }
  removeEventListener(t, f) { this.l.get(t)?.delete(f); }
  listenerCount() { let n = 0; for (const s of this.l.values()) n += s.size; return n; }
  emit(t) { for (const f of [...(this.l.get(t) ?? [])]) f({ type: t, target: this }); }
  play() {
    this.paused = false; this.error = null; this.emit("play");
    let res, rej; const p = new Promise((a, b) => { res = a; rej = b; });
    this.plays.push({ res, rej }); return p;
  }
  pause() { if (!this.paused) { this.paused = true; this.emit("pause"); } }
  /** 받기 실패: error 사건 + 대기 중인 play() 거절, paused는 false 그대로 */
  fail(i) { this.error = { code: 2 }; this.emit("error"); this.plays[i]?.rej(new Error("network")); }
}
globalThis.Audio = FakeAudio;

const unhandled = [];
process.on("unhandledRejection", (e) => unhandled.push(e));

const { act } = React;
const { createRoot } = await import("react-dom/client");
const { PlayerProvider, usePlayer } = await import("../components/player/PlayerProvider.tsx");

function makeContainer() {
  const noop = () => {};
  return { nodeType: 1, nodeName: "DIV", tagName: "DIV", ownerDocument: globalThis.document, addEventListener: noop, removeEventListener: noop, appendChild: noop, removeChild: noop, insertBefore: noop, textContent: "", childNodes: [], firstChild: null, namespaceURI: "http://www.w3.org/1999/xhtml", style: {} };
}

async function mount() {
  let p = null;
  function Probe() { p = usePlayer(); return null; }
  const root = createRoot(makeContainer());
  await act(async () => { root.render(React.createElement(PlayerProvider, null, React.createElement(Probe))); });
  return { get p() { return p; }, root, audio: () => FakeAudio.all.at(-1) };
}
const T = (k) => ({ key: k, url: `https://x/${k}.mp3?sig=1`, title: k, subtitle: "" });
const flush = () => act(async () => { await new Promise((r) => setTimeout(r, 0)); });

test("재개 play() 거절 → 멈춤 표시, 곡·위치 유지", async () => {
  unhandled.length = 0;
  const m = await mount();
  await act(async () => { m.p.toggle(T("a")); });
  const a = m.audio();
  await act(async () => { a.plays[0].res(); a.currentTime = 42; a.emit("timeupdate"); });
  assert.equal(m.p.playing, true);
  await act(async () => { m.p.toggle(m.p.current); }); // 일시정지
  assert.equal(m.p.playing, false);
  await act(async () => { m.p.toggle(m.p.current); }); // 재개
  assert.equal(m.p.playing, true);
  await act(async () => { a.plays[1].rej(new Error("expired")); });
  await flush();
  assert.equal(m.p.playing, false, "재개가 거절되면 멈춤 표시");
  assert.equal(unhandled.length, 0, "재개 거절을 받아야 함(처리 안 된 거절 0)");
  assert.equal(m.p.current?.key, "a", "곡 유지");
  assert.equal(m.p.time, 42, "위치 유지");
  await act(async () => { m.root.unmount(); });
});

test("재생 중 error 사건 → 멈춤 표시, 다시 누르면 재생을 다시 시도", async () => {
  const m = await mount();
  await act(async () => { m.p.toggle(T("a")); });
  const a = m.audio();
  await act(async () => { a.plays[0].res(); a.currentTime = 10; a.emit("timeupdate"); });
  await act(async () => { a.fail(99); }); // 재생 도중 받기 실패(대기 중인 약속 없음)
  assert.equal(m.p.playing, false, "error 사건에서 멈춤 표시");
  assert.equal(m.p.time, 10, "위치 유지");
  await act(async () => { m.p.toggle(m.p.current); });
  assert.equal(a.plays.length, 2, "paused가 false로 남아도 재생 버튼은 pause가 아니라 play를 다시 부름");
  await act(async () => { a.plays[1].res(); });
  await act(async () => { m.root.unmount(); });
});

test("오래된 재생 요청이 늦게 실패해도 새 곡은 멈추지 않음", async () => {
  unhandled.length = 0;
  let unregA, unregB;
  const m = await mount();
  await act(async () => { unregA = m.p.register(T("a")); unregB = m.p.register(T("b")); });
  await act(async () => { m.p.toggle(T("a")); }); // a 재생 요청(대기)
  const a = m.audio();
  await act(async () => { m.p.next(); }); // b로 넘김
  assert.equal(m.p.current?.key, "b");
  await act(async () => { a.plays[1].res(); }); // b 재생 성공
  assert.equal(m.p.playing, true);
  await act(async () => { a.plays[0].rej(new Error("AbortError")); }); // a 요청이 늦게 실패
  await flush();
  assert.equal(m.p.playing, true, "오래된 요청 실패가 새 곡의 재생 표시를 끄면 안 됨");
  assert.equal(m.p.current?.key, "b");
  assert.equal(unhandled.length, 0);
  unregA(); unregB();
  await act(async () => { m.root.unmount(); });
});

test("기존 버튼·순서 보존: 다음·이전·반복·무작위·닫기", async () => {
  const m = await mount();
  await act(async () => { ["a", "b", "c"].forEach((k) => m.p.register(T(k))); });
  await act(async () => { m.p.toggle(T("a")); });
  await act(async () => { m.p.next(); });
  assert.equal(m.p.current?.key, "b");
  await act(async () => { m.p.prev(); });
  assert.equal(m.p.current?.key, "a");
  await act(async () => { m.p.cycleRepeat(); });
  assert.equal(m.p.repeat, "all");
  await act(async () => { m.p.toggleShuffle(); });
  assert.equal(m.p.shuffle, true);
  await act(async () => { m.p.seek(30); });
  assert.equal(m.audio().currentTime, 30);
  await act(async () => { m.p.close(); });
  assert.equal(m.p.current, null);
  await act(async () => { m.root.unmount(); });
});

test("리스너 정리: 언마운트하면 Audio·문서 리스너가 남지 않음", async () => {
  const before = globalThis.__docFns?.size ?? 0;
  const m = await mount();
  await act(async () => { m.p.toggle(T("a")); });
  const a = m.audio();
  assert.ok(a.listenerCount() > 0);
  await act(async () => { m.root.unmount(); });
  assert.equal(a.listenerCount(), 0, "Audio 리스너 0");
  assert.equal(globalThis.__docFns?.size ?? 0, before, "문서 리스너 원래대로");
});
