// AVS 트랙 디코드 격리 모듈 — 합성 디코더로 회귀(2026-11-25 MOV-M2-2-TRACK-DECODE)
import test from "node:test";
import assert from "node:assert/strict";
import { collectSamples, createTrackMeasureRunner, defaultLoadBlob, measureProjectTracks, sampleWindow } from "../lib/edit/trackDecode.ts";
import { samplePeak } from "../lib/audio/loudness.ts";
import { measureLoudness } from "../lib/audio/loudness.ts";

const RATE = 8000;
const sine = (peakDb, seconds, rate = RATE, hz = 440) => {
  const a = Math.pow(10, peakDb / 20), n = Math.round(seconds * rate), x = new Float32Array(n);
  for (let i = 0; i < n; i++) x[i] = a * Math.sin((2 * Math.PI * hz * i) / rate);
  return x;
};
const clip = (id, extra = {}) => ({ id, src: `blob:${id}`, name: id, duration: 6, trimStart: 1, trimEnd: 2, caption: "", narration: "", ...extra });
const proj = (extra = {}) => ({ clips: [clip("a"), clip("b")], clipAudio: true, music: null, clipVolume: 1, voiceVolume: 1, ...extra });

/** 합성 환경: blob 주소별 소리(원본 전체), 호출·열림/닫힘 기록 */
function fakeEnv(sources, opts = {}) {
  const log = { loads: [], decodes: [], open: 0, closed: 0 };
  const loadBlob = async (src) => { log.loads.push(src); if (!(src in sources)) throw new Error("없음"); return { src }; };
  const decode = async (blob, part, ctx) => {
    log.decodes.push({ src: blob.src, ...part, remaining: ctx.remainingSeconds });
    log.open++;
    try {
      if (opts.delay) await new Promise((r) => setTimeout(r, opts.delay(blob.src)));
      if (ctx.signal.aborted) return { hold: "cancelled" };
      const s = sources[blob.src];
      if (s === "noaudio") return { hold: "noaudio" };
      if (s === "broken") throw new Error("손상");
      const from = Math.round((part.from ?? 0) * RATE), to = part.to === undefined ? s[0].length : Math.round(part.to * RATE);
      if ((to - from) / RATE > ctx.remainingSeconds) return { hold: "too-long" };
      return { channels: s.map((c) => c.slice(from, to)), rate: RATE };
    } finally { log.closed++; }
  };
  return { log, deps: { decode, loadBlob } };
}
const sig = () => new AbortController().signal;

test("세 트랙: 원음은 들리는 구간만(앞뒤 큰 소리 무시)·내레이션·배경음악 각각 측정·제안", async () => {
  const loud = sine(-3, 1), mid = sine(-20, 3), tail = sine(-3, 2), src = new Float32Array(6 * RATE);
  src.set(loud); src.set(mid, RATE); src.set(tail, 4 * RATE);
  const { log, deps } = fakeEnv({ "blob:a": [src], "blob:b": [src], "blob:v": [sine(-6, 3), sine(-6, 3)], "blob:m": [sine(-10, 5), sine(-10, 5)] });
  const p = proj({ clips: [clip("a"), clip("img", { kind: "image" }), clip("b", { voice: { src: "blob:v", duration: 3, starts: null } })], music: { src: "blob:m", name: "곡", volume: 0.4, fadeOut: true, duck: true }, voiceVolume: 0.9 });
  const r = await measureProjectTracks(p, sig(), deps);
  assert.ok(Math.abs(r.clip.rawLufs - measureLoudness([mid], RATE).lufs) < 0.3, `원음 ${r.clip.rawLufs}`);
  assert.deepEqual(log.decodes.filter((d) => d.src === "blob:a")[0], { src: "blob:a", from: 1, to: 4, remaining: 180 });
  assert.equal(r.voice.current, 0.9); assert.ok(r.voice.rawLufs !== undefined);
  assert.equal(r.music.current, 0.4); assert.deepEqual(r.music.mixNotes, ["duck", "fadeOut"]);
  assert.ok(!log.loads.includes("blob:img"), "사진 장면은 읽지 않음");
  assert.equal(log.open, log.closed, "디코드 자원 모두 닫힘");
});

test("원음 꺼짐·미확인(원격 주소)·트랙 없음은 읽기 없이 보류, 원격 조회 0", async () => {
  const { log, deps } = fakeEnv({ "blob:a": [sine(-20, 6)] });
  const r1 = await measureProjectTracks(proj({ clipAudio: false }), sig(), deps);
  assert.equal(r1.clip.hold, "off"); assert.equal(r1.voice.hold, "none"); assert.equal(r1.music.hold, "none");
  const r2 = await measureProjectTracks(proj({ clips: [clip("a"), clip("b", { src: "https://signed.example/x.mp4" })], music: { src: "https://x/m.mp3", name: "m", volume: 0.5, fadeOut: true } }), sig(), deps);
  assert.equal(r2.clip.hold, "unavailable"); assert.equal(r2.music.hold, "unavailable"); assert.equal(r2.music.proposed, 0.5);
  assert.ok(log.loads.every((s) => s.startsWith("blob:")), "blob 외 주소 읽기 0");
  await assert.rejects(() => defaultLoadBlob("https://example.com/a.mp4"), /blob: 주소만/);
});

test("소리 트랙 없음·손상은 그 트랙만 보류, 다른 트랙은 계속", async () => {
  const { log, deps } = fakeEnv({ "blob:a": "noaudio", "blob:b": [sine(-20, 6)], "blob:v": "broken", "blob:m": [sine(-10, 4)] });
  const p = proj({ clips: [clip("a"), clip("b", { voice: { src: "blob:v", duration: 2, starts: null } })], music: { src: "blob:m", name: "m", volume: 0.8, fadeOut: true }, voiceVolume: 0.3 });
  const r = await measureProjectTracks(p, sig(), deps);
  assert.equal(r.clip.hold, "noaudio"); assert.equal(r.clip.proposed, 1);
  assert.equal(r.voice.hold, "decode"); assert.equal(r.voice.proposed, 0.3, "지금 값 유지");
  assert.equal(r.music.hold, undefined); assert.ok(r.music.rawLufs !== undefined, "배경음악은 측정됨");
  assert.equal(log.open, log.closed);
});

test("디코드 누적 180초 상한: 남은 초를 넘겨 받고, 넘으면 그 트랙 too-long", async () => {
  const long = sine(-20, 100);
  const { log, deps } = fakeEnv({ "blob:a": [long], "blob:b": [long] });
  const p = proj({ clips: [clip("a", { duration: 100, trimStart: 0, trimEnd: 0 }), clip("b", { duration: 100, trimStart: 0, trimEnd: 0 })] });
  const r = await measureProjectTracks(p, sig(), deps);
  assert.equal(r.clip.hold, "too-long");
  assert.deepEqual(log.decodes.map((d) => d.remaining), [180, 80], "두 번째 조각은 남은 80초만");
  const ok = await measureProjectTracks(proj({ clips: [clip("a", { duration: 100, trimStart: 0, trimEnd: 10 }), clip("b", { duration: 100, trimStart: 0, trimEnd: 10 })] }), sig(), fakeEnv({ "blob:a": [long], "blob:b": [long] }).deps);
  assert.equal(ok.clip.hold, undefined, "90+90 = 180초는 측정");
});

test("취소: 미리 취소되면 읽기 없이 cancelled, 진행 중 취소도 cancelled·자원 닫힘", async () => {
  const pre = new AbortController(); pre.abort();
  const a = fakeEnv({ "blob:a": [sine(-20, 6)], "blob:b": [sine(-20, 6)] });
  const r1 = await measureProjectTracks(proj(), pre.signal, a.deps);
  assert.equal(r1.clip.hold, "cancelled"); assert.equal(a.log.loads.length, 0);
  const ac = new AbortController();
  const b = fakeEnv({ "blob:a": [sine(-20, 6)], "blob:b": [sine(-20, 6)] }, { delay: () => 20 });
  const pr = measureProjectTracks(proj(), ac.signal, b.deps);
  setTimeout(() => ac.abort(), 5);
  const r2 = await pr;
  assert.equal(r2.clip.hold, "cancelled"); assert.equal(b.log.open, b.log.closed);
});

// Master msg_c1bb1efeb707: 트림 경계가 디코드 묶음 중간일 때 구간 밖 표본이 피크·소리 크기에 들어가지 않고, 측정 단계에서 다시 자르지 않음
/** 가짜 표본 묶음: 원본(채널 배열)을 1000표본씩 나눔, close 횟수 기록 */
function fakeSamples(chs, rate, frameSize = 1000, log = { closed: 0 }) {
  const n = chs[0].length;
  return (async function* () {
    for (let at = 0; at < n; at += frameSize) {
      const len = Math.min(frameSize, n - at);
      yield {
        timestamp: at / rate, numberOfFrames: len, numberOfChannels: chs.length, sampleRate: rate,
        copyTo(dest, o) { dest.set(chs[o.planeIndex].subarray(at + o.frameOffset, at + o.frameOffset + o.frameCount)); },
        close() { log.closed++; },
      };
    }
  })();
}

test("묶음 중간 경계: 표본 단위로 정확히 자름(경계 바깥 큰 표본은 피크·소리 크기에 안 들어감)", async () => {
  // 8000Hz 6초: 0~1초 -20 소리, 그 안 묶음 중간(0.95초 = 7600) 큰 표본 0.9 / 1.05~3.95초 -20 / 4.0초 직후(32050) 큰 표본 0.9
  const x = sine(-20, 6); x[7600] = 0.9; x[32050] = 0.9;
  const part = { from: 1.05, to: 4.0 }; // 시작 8400(묶음 8000~9000 중간), 끝 32000(묶음 32000 시작) — 묶음 크기 1000
  const log = { closed: 0 };
  const r = await collectSamples(fakeSamples([x], RATE, 1000, log), part, 1, RATE, { signal: sig(), remainingSeconds: 180 });
  assert.equal(r.channels[0].length, Math.round((4.0 - 1.05) * RATE), "구간 표본 수 정확");
  assert.deepEqual(Array.from(r.channels[0].subarray(0, 3)), Array.from(x.subarray(8400, 8403)), "시작 표본 정확");
  assert.ok(samplePeak(r.channels) < 0.2, "구간 밖 큰 표본 제외");
  assert.equal(r.from, undefined); assert.equal(r.to, undefined);
  assert.ok(log.closed >= 6, "읽은 묶음 모두 닫힘");
  assert.deepEqual(sampleWindow({ timestamp: 1.0, numberOfFrames: 1000 }, RATE, 1.05, 4.0), { start: 400, end: 1000 });
  assert.deepEqual(sampleWindow({ timestamp: 3.9, numberOfFrames: 1000 }, RATE, 1.05, 4.0), { start: 0, end: 800 });
  // 묶음 중간 끝(3.95초)
  const mid = await collectSamples(fakeSamples([x], RATE), { from: 1.05, to: 3.95 }, 1, RATE, { signal: sig(), remainingSeconds: 180 });
  assert.equal(mid.channels[0].length, Math.round(2.9 * RATE));
});

test("측정 단계에서 같은 트림을 다시 적용하지 않음(디코더가 자른 길이 그대로 측정)", async () => {
  // 디코더가 이미 잘라서 돌려준 3초 소리에, 측정이 from=1·to=4를 또 적용하면 2초만 남는다 → 3초 전체가 쓰였는지 확인
  const decoded = sine(-20, 3);
  let seen = null;
  const deps = {
    loadBlob: async (src) => ({ src }),
    decode: async (_b, part) => ({ channels: [decoded], rate: RATE, from: part.from, to: part.to }), // 일부러 from/to를 붙여 돌려줌
  };
  const r = await measureProjectTracks(proj({ clips: [clip("a")] }), sig(), deps);
  seen = r.clip.rawLufs;
  assert.ok(Math.abs(seen - measureLoudness([decoded], RATE).lufs) < 1e-9, "3초 전체로 측정");
  // 잘못 다시 자르면 앞 1초를 버린 2초 값이 되지만 사인파는 같은 값이므로, 길이로도 확인: 4초 소리에 1~4 재자르기면 3초
  const marker = new Float32Array(3 * RATE); marker.fill(0.001); marker.set(sine(-3, 1), 0); // 앞 1초만 큼
  const r2 = await measureProjectTracks(proj({ clips: [clip("a")] }), sig(), { loadBlob: deps.loadBlob, decode: async (_b, part) => ({ channels: [marker], rate: RATE, from: part.from, to: part.to }) });
  assert.ok(r2.clip.rawPeakDb > -4, "앞 1초(큰 소리)가 버려지지 않음");
});

// Master msg_10de117b1d7a: 로컬 Blob 읽기를 기다리는 동안 다음 요청으로 바뀌면, 늦게 온 Blob으로 디코드를 시작하지 않음
test("늦은 Blob: 읽기 중 다음 요청 전환·취소 뒤 도착한 Blob은 디코드 0·첫 결과 null·최신 요청 정상 1회", async () => {
  const decodes = [];
  let releaseFirst;
  const firstLoaded = new Promise((r) => { releaseFirst = r; });
  const deps = {
    loadBlob: async (src) => { if (src === "blob:slow") await firstLoaded; return { src }; },
    decode: async (blob) => { decodes.push(blob.src); return { channels: [sine(-20, 3)], rate: RATE }; },
  };
  const runner = createTrackMeasureRunner(deps);
  const first = runner.run(proj({ clips: [clip("slow")] }));
  await new Promise((r) => setTimeout(r, 5)); // 첫 요청이 Blob 읽기에서 기다리는 중
  const second = runner.run(proj({ clips: [clip("fast")] }));
  const r2 = await second;
  releaseFirst(); // 다음 요청으로 바뀐 뒤 늦게 Blob 도착
  const r1 = await first;
  assert.equal(r1, null, "첫 결과 버림");
  assert.ok(!decodes.includes("blob:slow"), "늦게 온 Blob으로 디코드 시작 안 함");
  assert.deepEqual(decodes, ["blob:fast"], "최신 요청만 1회 디코드");
  assert.equal(r2.results.clip.hold, undefined);
  // 직접 취소(cancel) 뒤 늦은 Blob도 디코드 0
  let rel;
  const wait = new Promise((r) => { rel = r; });
  const d2 = [];
  const runner2 = createTrackMeasureRunner({ loadBlob: async (src) => { await wait; return { src }; }, decode: async (b) => { d2.push(b.src); return { channels: [sine(-20, 3)], rate: RATE }; } });
  const p = runner2.run(proj({ clips: [clip("x")] }));
  await new Promise((r) => setTimeout(r, 5));
  runner2.cancel(); rel();
  assert.equal(await p, null); assert.equal(d2.length, 0);
});

test("요청 순번: 새 요청이 오면 이전 요청 취소·늦게 끝난 이전 결과는 null", async () => {
  const { deps } = fakeEnv({ "blob:a": [sine(-20, 6)], "blob:b": [sine(-20, 6)], "blob:c": [sine(-6, 6)] }, { delay: (src) => (src === "blob:a" ? 40 : 1) });
  const runner = createTrackMeasureRunner(deps);
  const first = runner.run(proj());
  const second = runner.run(proj({ clips: [clip("c")] }));
  const [r1, r2] = await Promise.all([first, second]);
  assert.equal(r1, null, "늦게 끝난 첫 요청은 버림");
  assert.equal(r2.requestId, 2); assert.equal(r2.results.clip.hold, undefined);
  runner.cancel();
  assert.equal(await runner.run(proj({ clips: [clip("c")] })).then((x) => x.requestId), 4);
});
