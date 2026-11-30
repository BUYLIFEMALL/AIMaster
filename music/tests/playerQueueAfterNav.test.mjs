// 2026-11-30 메뉴 이동 뒤 다음 곡 회귀 시험(Master msg_7c7e2e6c4b52·보완 msg_74fbbd5d6817, QA msg_4a64b7633820·Mac msg_3d66b5f01271·v3 msg_1990418630ce).
// 카드가 화면에서 빠질 때 WaveformAudio의 정리 함수 = register()가 돌려준 해제 함수다(components/WaveformAudio.tsx 136~139행).
// 여기서는 그 해제 함수를 그대로 불러 메뉴 이동(리믹스 상세 → /guide)을 흉내 낸다. 틀은 tests/playerProvider.test.mjs와 같다.
import { test } from "node:test";
import assert from "node:assert/strict";
import * as ReactNS from "react";

const React = ReactNS.default ?? ReactNS;
globalThis.React = React;
globalThis.IS_REACT_ACT_ENVIRONMENT = true;

globalThis.document = {
  addEventListener: () => {},
  removeEventListener: () => {},
  querySelectorAll: () => [],
};
globalThis.localStorage = { getItem: () => null, setItem: () => {} };
globalThis.window = globalThis;
globalThis.window.addEventListener ??= () => {};
globalThis.window.removeEventListener ??= () => {};
for (const n of ["Node", "Element", "HTMLElement", "HTMLIFrameElement", "HTMLMediaElement", "Text", "Comment"]) globalThis[n] ??= class {};

class FakeAudio {
  static all = [];
  constructor() { this.src = ""; this.paused = true; this.currentTime = 0; this.duration = 100; this.error = null; this.l = new Map(); this.plays = []; FakeAudio.all.push(this); }
  addEventListener(t, f) { if (!this.l.has(t)) this.l.set(t, new Set()); this.l.get(t).add(f); }
  removeEventListener(t, f) { this.l.get(t)?.delete(f); }
  emit(t) { for (const f of [...(this.l.get(t) ?? [])]) f({ type: t, target: this }); }
  play() {
    this.paused = false; this.error = null; this.emit("play");
    let res, rej; const p = new Promise((a, b) => { res = a; rej = b; });
    this.plays.push({ res, rej }); return p;
  }
  pause() { if (!this.paused) { this.paused = true; this.emit("pause"); } }
}
globalThis.Audio = FakeAudio;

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
// 목록 이름(list) = 카드가 있는 화면 주소(WaveformAudio의 usePathname). 곡을 올릴 때와 누를 때 모두 붙는다.
const T = (k, list) => ({ key: k, url: `https://x/${k}.mp3?sig=1`, title: k, subtitle: "", list });

/** 한 화면(주소 path)의 카드 목록 등록(leave = 그 화면을 떠날 때 카드 정리 함수 실행) */
function page(m, path, keys) {
  let offs = [];
  return {
    pick: (k) => act(async () => { m.p.toggle(T(k, path), true); }),
    enter: () => act(async () => { offs = keys.map((k) => m.p.register(T(k, path))); }),
    leave: () => act(async () => { offs.forEach((f) => f()); offs = []; }),
  };
}
async function playing(m, key) {
  const a = m.audio();
  await act(async () => { a.plays.at(-1)?.res(); });
  assert.equal(m.p.current?.key, key);
}
const A = "/remix/a"; // 원곡 A 상세(리믹스 c1·c2)
const B = "/remix/b"; // 원곡 B 상세 — 같은 매시업 변주 c1이 함께 나옴

test("이동 없음: 같은 화면에서 #1이 끝나면 #2 자동 재생", async () => {
  const m = await mount();
  const remix = page(m, A, ["c1", "c2"]);
  await remix.enter();
  await remix.pick("c1");
  await playing(m, "c1");
  await act(async () => { m.audio().emit("ended"); });
  assert.equal(m.p.current?.key, "c2", "이동 없이 다음 곡");
  assert.equal(m.p.playing, true);
  await act(async () => { m.root.unmount(); });
});

test("/guide 이동 뒤: 현재 곡은 그대로 이어서 재생(멈춤·주소 교체 없음)", async () => {
  const m = await mount();
  const remix = page(m, A, ["c1", "c2"]);
  await remix.enter();
  await remix.pick("c1");
  await playing(m, "c1");
  const a = m.audio();
  const plays = a.plays.length;
  await remix.leave();
  assert.equal(m.p.current?.key, "c1");
  assert.equal(m.p.playing, true);
  assert.equal(a.paused, false);
  assert.equal(a.src, T("c1").url);
  assert.equal(a.plays.length, plays, "다시 재생 요청하지 않음");
  await act(async () => { m.root.unmount(); });
});

test("/guide 이동 뒤: #1이 자연 종료되면 #2 자동 재생, 목록 끝은 멈춤", async () => {
  const m = await mount();
  const remix = page(m, A, ["c1", "c2"]);
  await remix.enter();
  await remix.pick("c1");
  await playing(m, "c1");
  await remix.leave();
  await act(async () => { m.audio().emit("ended"); });
  assert.equal(m.p.current?.key, "c2", "떠난 화면의 다음 곡으로 넘어가야 함");
  assert.equal(m.audio().src, T("c2").url);
  await playing(m, "c2");
  assert.equal(m.p.playing, true);
  await act(async () => { m.audio().emit("ended"); });
  assert.equal(m.p.playing, false, "목록 끝(반복 끔)이면 멈춤");
  await act(async () => { m.root.unmount(); });
});

test("/guide 이동 뒤: 수동 다음·이전 버튼", async () => {
  const m = await mount();
  const remix = page(m, A, ["c1", "c2"]);
  await remix.enter();
  await remix.pick("c1");
  await playing(m, "c1");
  await remix.leave();
  await act(async () => { m.p.next(); });
  assert.equal(m.p.current?.key, "c2", "수동 다음");
  await act(async () => { m.p.prev(); });
  assert.equal(m.p.current?.key, "c1", "수동 이전");
  await act(async () => { m.root.unmount(); });
});

test("다른 곡 목록(지금 곡 없음): 원래 목록 유지, 그 화면에서 곡을 고르면 그 목록으로 교체", async () => {
  const m = await mount();
  const remix = page(m, A, ["c1", "c2"]);
  const tracks = page(m, "/tracks", ["t1", "t2", "t3"]);
  await remix.enter();
  await remix.pick("c1");
  await playing(m, "c1");
  await remix.leave();
  await tracks.enter();
  await act(async () => { m.audio().emit("ended"); });
  assert.equal(m.p.current?.key, "c2", "새 화면 목록이 아니라 원래 목록의 다음 곡");
  await playing(m, "c2");
  await tracks.pick("t2");
  await playing(m, "t2");
  await act(async () => { m.audio().emit("ended"); });
  assert.equal(m.p.current?.key, "t3", "고른 화면 목록으로 교체");
  await act(async () => { m.root.unmount(); });
});

test("원래 화면으로 돌아오면 그 화면의 최신 순서를 따름", async () => {
  const m = await mount();
  const remix = page(m, A, ["c1", "c2"]);
  await remix.enter();
  await remix.pick("c1");
  await playing(m, "c1");
  await remix.leave();
  const back = page(m, A, ["c0", "c1", "c2"]);
  await back.enter();
  await act(async () => { m.p.prev(); });
  assert.equal(m.p.current?.key, "c0", "돌아온 뒤엔 그 화면의 갱신된 목록 기준");
  await act(async () => { m.root.unmount(); });
});

// ── 겹치는 목록: 같은 매시업 변주 c1이 원곡 A 상세 [c1,c2]와 원곡 B 상세 [x0,c1,x2]에 함께 나오는 경우(Mac 독립 검수 실패 경우)
async function overlapStart() {
  const m = await mount();
  const a = page(m, A, ["c1", "c2"]);
  const b = page(m, B, ["x0", "c1", "x2"]);
  await a.enter();
  await a.pick("c1");
  await playing(m, "c1");
  await a.leave();
  await b.enter(); // 이동만 함(곡을 고르지 않음)
  return { m, a, b };
}

test("겹침: 이동만으로는 목록이 바뀌지 않음 — 자연 종료 → 원래 목록 c2", async () => {
  const { m } = await overlapStart();
  await act(async () => { m.audio().emit("ended"); });
  assert.equal(m.p.current?.key, "c2", "x2가 아니라 원래 목록의 c2");
  await act(async () => { m.root.unmount(); });
});

test("겹침: 수동 다음·이전도 원래 목록", async () => {
  const { m } = await overlapStart();
  await act(async () => { m.p.next(); });
  assert.equal(m.p.current?.key, "c2", "수동 다음 = c2");
  await act(async () => { m.p.prev(); });
  assert.equal(m.p.current?.key, "c1", "수동 이전 = c1(x0 아님)");
  await act(async () => { m.root.unmount(); });
});

test("겹침: 새 목록에서 다른 곡을 직접 고르면 새 목록으로 전환", async () => {
  const { m, b } = await overlapStart();
  await b.pick("x0");
  await playing(m, "x0");
  await act(async () => { m.audio().emit("ended"); });
  assert.equal(m.p.current?.key, "c1", "B 순서 x0 → c1");
  await playing(m, "c1");
  await act(async () => { m.audio().emit("ended"); });
  assert.equal(m.p.current?.key, "x2", "B 순서 c1 → x2");
  await act(async () => { m.root.unmount(); });
});

test("겹침: 새 목록에서 지금 곡(c1)을 직접 누르면 재생·멈춤은 그대로, 목록은 새 목록으로", async () => {
  const { m, b } = await overlapStart();
  const a = m.audio();
  await b.pick("c1"); // 지금 곡이라 멈춤(기존 버튼 동작 그대로)
  assert.equal(a.paused, true);
  assert.equal(m.p.current?.key, "c1");
  await act(async () => { m.p.next(); });
  assert.equal(m.p.current?.key, "x2", "직접 고른 B 목록 기준 다음 곡");
  await act(async () => { m.root.unmount(); });
});

test("겹침 뒤 원래 화면 복귀: 그 화면의 갱신된 순서", async () => {
  const { m, b } = await overlapStart();
  await b.leave();
  const back = page(m, A, ["c0", "c1", "c2"]);
  await back.enter();
  await act(async () => { m.p.prev(); });
  assert.equal(m.p.current?.key, "c0");
  await act(async () => { m.root.unmount(); });
});

test("연결: WaveformAudio가 화면 주소를 목록 이름으로 올리기·누르기에 모두 붙임", async () => {
  const { readFileSync } = await import("node:fs");
  const src = readFileSync(new URL("../components/WaveformAudio.tsx", import.meta.url), "utf8");
  assert.match(src, /const list = usePathname\(\) \?\? undefined;/);
  assert.match(src, /register\(\{ key: peaksKey, url: src, title, subtitle: subtitle \?\? "", list \}\)/);
  assert.match(src, /player\.toggle\(\{ key: peaksKey, url: src, title: track\.title, subtitle: track\.subtitle, list \}, true\)/);
});

// ── v3: 미니 플레이어 재생·일시정지(toggle(current), pick 없음)는 목록을 바꾸지 않는다(Mac v2 추가 회귀 msg_ecba4aea22a6)
const mini = (m) => act(async () => { m.p.toggle(m.p.current); });

test("v3 미니: A 시작 → B에서 같은 c1 직접 선택·재개 → A 방문 → 미니 일시정지·재생 → 다음은 B의 x2", async () => {
  const { m, a, b } = await overlapStart();
  const au = m.audio();
  await b.pick("c1"); // B 선택(지금 곡이라 멈춤)
  assert.equal(au.paused, true);
  await b.pick("c1"); // 재개
  await playing(m, "c1");
  await b.leave();
  await a.enter(); // A 방문(곡을 고르지 않음)
  await mini(m); // 미니 일시정지
  assert.equal(au.paused, true);
  await mini(m); // 미니 재생
  await playing(m, "c1");
  await act(async () => { m.p.next(); });
  assert.equal(m.p.current?.key, "x2", "직접 고른 B 목록 유지");
  await act(async () => { m.root.unmount(); });
});

test("v3 미니: 같은 흐름에서 자연 종료도 B의 x2", async () => {
  const { m, a, b } = await overlapStart();
  await b.pick("c1");
  await b.pick("c1");
  await playing(m, "c1");
  await b.leave();
  await a.enter();
  await mini(m);
  await mini(m);
  await playing(m, "c1");
  await act(async () => { m.audio().emit("ended"); });
  assert.equal(m.p.current?.key, "x2");
  await act(async () => { m.root.unmount(); });
});

test("v3 미니: 선택 없이 B로 이동만 하고 미니 일시정지·재생 → 다음·이전은 원래 A 목록", async () => {
  const { m } = await overlapStart();
  await mini(m);
  await mini(m);
  await playing(m, "c1");
  await act(async () => { m.p.next(); });
  assert.equal(m.p.current?.key, "c2", "미니 조작만으로 B로 바뀌지 않음");
  await act(async () => { m.p.prev(); });
  assert.equal(m.p.current?.key, "c1");
  await act(async () => { m.root.unmount(); });
});

test("v3 미니: /guide에서 미니 일시정지·재생 뒤 자동 다음 c2(재생 위치·주소 유지)", async () => {
  const m = await mount();
  const remix = page(m, A, ["c1", "c2"]);
  await remix.enter();
  await remix.pick("c1");
  await playing(m, "c1");
  await remix.leave();
  const au = m.audio();
  au.currentTime = 42;
  await mini(m);
  await mini(m);
  await playing(m, "c1");
  assert.equal(au.currentTime, 42, "재개는 처음부터 다시가 아님");
  assert.equal(au.src, T("c1").url);
  await act(async () => { au.emit("ended"); });
  assert.equal(m.p.current?.key, "c2");
  await act(async () => { m.root.unmount(); });
});
