// M2-1 원스톱 공통 출력 연결(2026-11-25, Master msg_d2610ca20bb0·msg_3e3d660e1e9c MOV-M2-1-EXPORT)
// 설정 정규화 · 최종 혼합 버퍼 적용(applyLoudnessToBuffer) · export.ts 호출 순서와 진입점
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { LOUDNESS_TARGET, normalizeAudio } from "../src/lib/voice.ts";
import { applyLoudnessToBuffer, measureLoudness, samplePeak } from "../src/lib/audio/loudness.ts";

const sine = (peakDb: number, seconds: number, rate = 48000, hz = 997) => {
  const a = Math.pow(10, peakDb / 20), n = Math.round(seconds * rate), x = new Float32Array(n);
  for (let i = 0; i < n; i++) x[i] = a * Math.sin((2 * Math.PI * hz * i) / rate);
  return x;
};
const near = (v: number | null, want: number, tol: number, why: string) => { assert.ok(v !== null, `${why}: null`); assert.ok(Math.abs((v as number) - want) <= tol, `${why}: ${v} ≠ ${want}±${tol}`); };

// ── 설정 정규화 ──
test("설정 없음(기존 대본)·빈 설정은 끔, 목표 -14", () => {
  assert.deepEqual(normalizeAudio(undefined).loudness, { on: false, target: -14 });
  assert.deepEqual(normalizeAudio({}).loudness, { on: false, target: -14 });
  assert.deepEqual(normalizeAudio({ loudness: undefined }).loudness, { on: false, target: -14 });
});

test("명시적으로 true일 때만 켬", () => {
  assert.equal(normalizeAudio({ loudness: { on: true, target: -14 } }).loudness?.on, true);
  for (const on of [false, "true", 1, null, undefined]) assert.equal(normalizeAudio({ loudness: { on, target: -14 } as never }).loudness?.on, false, String(on));
});

test("목표값: 범위 -24~-8로 자르고, 숫자 아니면 -14", () => {
  assert.equal(LOUDNESS_TARGET.default, -14);
  const t = (target: unknown) => normalizeAudio({ loudness: { on: true, target } as never }).loudness?.target;
  assert.equal(t(-16), -16); assert.equal(t(-30), -24); assert.equal(t(0), -8);
  for (const bad of [Number.NaN, Number.POSITIVE_INFINITY, "-12", null]) assert.equal(t(bad), -14, String(bad));
});

test("다른 소리 설정은 그대로(회귀)", () => {
  const a = normalizeAudio({ sfx: { on: true, volume: 0.4 }, bgm: { path: "u/bgm/a.mp3", name: "곡", volume: 0.2 } });
  assert.deepEqual(a.sfx, { on: true, volume: 0.4 });
  assert.deepEqual(a.bgm, { path: "u/bgm/a.mp3", name: "곡", volume: 0.2 });
  assert.equal(normalizeAudio(undefined).sfx?.on, false);
  assert.equal(normalizeAudio(undefined).bgm, undefined);
});

// ── 최종 혼합 버퍼 적용 ──
const fakeBuffer = (chs: Float32Array[], rate = 48000) => {
  let reads = 0;
  return {
    numberOfChannels: chs.length, sampleRate: rate, length: chs[0]?.length ?? 0,
    getChannelData(k: number) { reads++; return chs[k]; },
    get reads() { return reads; },
  };
};

test("버퍼 적용: 끔·설정 없음·null 버퍼는 측정 0(표본 읽기 0)·그대로", () => {
  const x = sine(-30, 2), copy = x.slice();
  for (const setting of [undefined, null, { on: false, target: -14 }, { on: "true", target: -14 } as never, normalizeAudio(undefined).loudness]) {
    const b = fakeBuffer([x, x]);
    assert.deepEqual(applyLoudnessToBuffer(b, setting), { applied: false, measured: null, plan: null });
    assert.equal(b.reads, 0); assert.deepEqual(x, copy);
  }
  assert.deepEqual(applyLoudnessToBuffer(null, { on: true, target: -14 }), { applied: false, measured: null, plan: null });
});

test("버퍼 적용: 켜면 같은 버퍼를 그 자리에서 맞춤(길이·채널·표본률·채널 배열 그대로)", () => {
  const L = sine(-30, 4), R = sine(-30, 4), len = L.length;
  const b = fakeBuffer([L, R]);
  const r = applyLoudnessToBuffer(b, normalizeAudio({ loudness: { on: true, target: -14 } }).loudness);
  assert.equal(r.applied, true); assert.equal(r.plan?.limitedBy, "max"); // 약 -27 LUFS → +12 dB 상한
  assert.equal(b.getChannelData(0), L); assert.equal(b.getChannelData(1), R);
  assert.equal(L.length, len); assert.equal(b.numberOfChannels, 2); assert.equal(b.sampleRate, 48000);
  near(measureLoudness([L, R], 48000).lufs, r.measured!.lufs! + 12, 0.01, "+12 dB 뒤");
});

test("버퍼 적용: 목표값(-16)을 따르고 샘플 피크 상한 -1 dBFS를 지킴", () => {
  const x = sine(-20, 4), y = x.slice();
  applyLoudnessToBuffer(fakeBuffer([x, y]), { on: true, target: -16 });
  near(measureLoudness([x, y], 48000).lufs, -16, 0.05, "-16");
  assert.ok(samplePeak([x, y]) <= Math.pow(10, -1 / 20) + 1e-6);
});

test("버퍼 적용: 측정 불가(무음·짧음·3채널)와 배율 1은 표본 쓰기 없음", () => {
  for (const chs of [[new Float32Array(48000), new Float32Array(48000)], [sine(-20, 0.3)], [sine(-20, 1), sine(-20, 1), sine(-20, 1)]]) {
    const before = chs.map((c) => c.slice());
    const r = applyLoudnessToBuffer(fakeBuffer(chs), { on: true, target: -14 });
    assert.equal(r.applied, false); assert.equal(r.plan?.limitedBy, "unmeasurable");
    chs.forEach((c, k) => assert.deepEqual(c, before[k]));
  }
  const x = sine(-20, 4), y = x.slice(), keep = x.slice();
  const r = applyLoudnessToBuffer(fakeBuffer([x, y]), { on: true, target: measureLoudness([x, y], 48000).lufs! });
  assert.equal(r.applied, false); assert.deepEqual(x, keep);
});

// ── 호출 순서·진입점(소스 구조 확인 — export.ts는 @/ 경로라 node 시험에서 직접 불러오지 않음) ──
const src = (p: string) => readFileSync(new URL(`../${p}`, import.meta.url), "utf8");

test("export.ts: withSfx 뒤·encodeMp4 앞 한 곳에서만 적용, 설정은 normalizeAudio에서", () => {
  const e = src("src/lib/render/export.ts");
  const body = e.slice(e.indexOf("export async function exportMp4"), e.indexOf("async function withSfx"));
  const sfx = body.indexOf("await withSfx("), apply = body.indexOf("applyLoudnessToBuffer(audio, normalizeAudio(s.audio).loudness)"), enc = body.indexOf("encodeMp4({");
  assert.ok(sfx > 0 && apply > sfx && enc > apply, `${sfx} ${apply} ${enc}`);
  assert.equal(e.split("applyLoudnessToBuffer(").length - 1, 1, "호출은 한 곳");
});

test("단일(RenderView)·묶음(PlanView) 모두 같은 exportMp4를 거친다", () => {
  assert.ok(src("src/components/views/RenderView.tsx").includes("exportMp4({"));
  assert.ok(src("src/components/views/PlanView.tsx").includes("exportMp4({"));
});

test("공용 인코더·미리보기는 소리 크기 코드를 쓰지 않는다", () => {
  assert.ok(!src("src/lib/render/mp4Encoder.ts").includes("loudness"));
  assert.ok(!src("src/components/ui/useAudio.ts").includes("loudness"));
});
