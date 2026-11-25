// 공용 모듈 browser-loudness 집중 합성 시험 (2026-11-25, 영상 자동화 플랜 M2-1, Master msg_dbb6dea31c9d)
import test from "node:test";
import assert from "node:assert/strict";
import { LOUDNESS_DEFAULTS, applyGain, gainForTarget, kWeighting, measureLoudness, samplePeak } from "../src/lib/audio/loudness.ts";

const sine = (peakDb: number, seconds: number, rate = 48000, hz = 997) => {
  const a = Math.pow(10, peakDb / 20), n = Math.round(seconds * rate), x = new Float32Array(n);
  for (let i = 0; i < n; i++) x[i] = a * Math.sin((2 * Math.PI * hz * i) / rate);
  return x;
};
const near = (v: number | null, want: number, tol: number, why: string) => { assert.ok(v !== null, `${why}: null`); assert.ok(Math.abs((v as number) - want) <= tol, `${why}: ${v} ≠ ${want}±${tol}`); };

// 참조 실측(재실행하지 않음): Master msg_624821fb43ef, Windows ffmpeg ebur128, 997Hz·48kHz·4초·채널별 같은 피크
const REF = [
  { peakDb: 0, ch: 1, lufs: -3.0 }, { peakDb: 0, ch: 2, lufs: 0.0 },
  { peakDb: -20, ch: 1, lufs: -23.0 }, { peakDb: -20, ch: 2, lufs: -20.0 },
];

test("참조 사인파 4종: ffmpeg ebur128 실측과 ±0.1 LU", () => {
  for (const r of REF) {
    const x = sine(r.peakDb, 4);
    const m = measureLoudness(Array.from({ length: r.ch }, () => x), 48000);
    near(m.lufs, r.lufs, 0.1, `${r.peakDb} dBFS ${r.ch}채널`);
  }
});

test("모노와 같은 신호 스테레오는 약 3 LU 차이", () => {
  const x = sine(-10, 4);
  const mono = measureLoudness([x], 48000).lufs!, st = measureLoudness([x, x], 48000).lufs!;
  near(st - mono, 3.01, 0.02, "차이");
});

test("다른 표본률(44.1kHz)도 같은 값(필터 계수 재계산)", () => {
  near(measureLoudness([sine(-20, 4, 44100)], 44100).lufs, -23.0, 0.1, "44.1kHz 모노");
  const [s48] = kWeighting(48000); // 48kHz 표준 표 값
  near(s48.b0, 1.53512485958697, 1e-9, "1단 b0"); near(s48.a1, -1.69065929318241, 1e-9, "1단 a1");
});

test("무음: 측정 불가 → 배율 1", () => {
  const m = measureLoudness([new Float32Array(48000 * 2)], 48000);
  assert.equal(m.lufs, null); assert.equal(m.samplePeak, 0); assert.equal(m.samplePeakDb, null);
  assert.deepEqual(gainForTarget(m), { gain: 1, gainDb: 0, limitedBy: "unmeasurable" });
});

test("400ms 경계: 399ms 측정 불가, 400ms 블록 1개", () => {
  const short = measureLoudness([sine(-20, 0.399)], 48000);
  assert.equal(short.lufs, null); assert.equal(short.blocks, 0);
  const one = measureLoudness([sine(-20, 0.4)], 48000);
  assert.equal(one.blocks, 1); assert.notEqual(one.lufs, null);
  assert.equal(measureLoudness([sine(-20, 0.5)], 48000).blocks, 2);
});

test("게이트: 절대(-70) 아래 무음 구간·상대(-10 LU) 아래 작은 구간은 빠짐", () => {
  const tone = sine(-20, 2), quiet = sine(-60, 2), joined = new Float32Array(tone.length * 2);
  // 경계에 걸친 블록(소리 일부만 든 400ms)은 게이트를 통과해 평균에 들어가 조금 낮아진다(BS.1770 표준 동작, 실측 약 -23.35) → ±0.5
  joined.set(tone); joined.set(new Float32Array(tone.length), tone.length); // 뒤 2초 무음
  near(measureLoudness([joined], 48000).lufs, -23.0, 0.5, "뒤 무음");
  joined.set(quiet, tone.length); // 뒤 2초 -60 dBFS
  near(measureLoudness([joined], 48000).lufs, -23.0, 0.5, "뒤 작은 소리");
  // 게이트가 없으면(소리 2초 + 무음 2초를 그냥 평균) 약 -26이 되므로 게이트가 작동한 것
  assert.ok(measureLoudness([joined], 48000).lufs! > -24);
});

test("피크 제한: 조용한 소리 + 큰 표본 하나 → 샘플 피크 -1 dBFS를 넘지 않음", () => {
  const x = sine(-30, 4); x[1000] = 0.9;
  const m = measureLoudness([x, x], 48000);
  const g = gainForTarget(m);
  assert.equal(g.limitedBy, "peak");
  const out = applyGain([x, x], g.gain);
  assert.ok(samplePeak(out) <= Math.pow(10, -1 / 20) + 1e-6, `${samplePeak(out)}`);
});

test("최대 키움 +12 dB에서 멈춤", () => {
  const m = measureLoudness([sine(-50, 4)], 48000);
  const g = gainForTarget(m);
  assert.equal(g.limitedBy, "max"); near(g.gainDb, 12, 1e-9, "dB");
});

test("이미 목표 근처면 배율 ≈ 1, 너무 크면 줄임, 목표값 바꾸면 그만큼", () => {
  const x = sine(-11, 4); // 모노 -14.0 근처
  const m = measureLoudness([x], 48000);
  near(gainForTarget(m).gainDb, 0, 0.1, "≈0");
  assert.ok(gainForTarget(measureLoudness([sine(-1, 4), sine(-1, 4)], 48000)).gainDb < 0);
  const d16 = gainForTarget(m, { ...LOUDNESS_DEFAULTS, target: -16 }).gainDb, d12 = gainForTarget(m, { ...LOUDNESS_DEFAULTS, target: -12 }).gainDb;
  near(d12 - d16, 4, 1e-9, "-12 대 -16");
});

test("입력 불변·채널 수와 길이 유지", () => {
  const a = sine(-20, 1), b = sine(-26, 1), ca = a.slice(), cb = b.slice();
  measureLoudness([a, b], 48000);
  const out = applyGain([a, b], 2);
  assert.deepEqual(a, ca); assert.deepEqual(b, cb);
  assert.equal(out.length, 2); assert.equal(out[0].length, a.length); assert.equal(out[1].length, b.length);
  assert.ok(Math.abs(out[0][100] - a[100] * 2) < 1e-6);
});

test("빈 입력·0 표본률은 측정 불가", () => {
  assert.equal(measureLoudness([], 48000).lufs, null);
  assert.equal(measureLoudness([sine(-20, 1)], 0).lufs, null);
});

// Master 재현 msg_b3215b3d78cb: Float32Array(4)·0.1Hz → RangeError, 3채널도 수치가 나옴
test("입력 경계: 잘못된 입력은 예외 없이 측정 불가·배율 1(할당·필터 전)", () => {
  const bad = (ch: unknown, rate: unknown, why: string) => {
    const m = measureLoudness(ch as Float32Array[], rate as number);
    assert.equal(m.lufs, null, why); assert.equal(m.unmeasurable, why.split(":")[0]);
    assert.deepEqual(gainForTarget(m), { gain: 1, gainDb: 0, limitedBy: "unmeasurable" });
  };
  bad([new Float32Array(4)], 0.1, "rate: 0.1Hz");
  for (const r of [0, -48000, 7999, 192001, Number.NaN, Number.POSITIVE_INFINITY, "48000"]) bad([sine(-20, 1)], r, `rate: ${String(r)}`);
  const x = sine(-20, 1);
  bad([x, x, x], 48000, "channels: 3채널");
  bad([], 48000, "channels: 0채널");
  bad([Array.from(x)], 48000, "channels: 일반 배열");
  bad(null, 48000, "channels: null");
  bad([x, x.subarray(0, x.length - 1)], 48000, "length: 길이 다름");
  bad([new Float32Array(0)], 48000, "length: 0표본");
  const nan = x.slice(); nan[10] = Number.NaN; bad([nan], 48000, "nonfinite: NaN");
  const inf = x.slice(); inf[10] = Number.POSITIVE_INFINITY; bad([x, inf], 48000, "nonfinite: Infinity");
});

test("입력 경계: 지원 범위 끝값과 기존 유효 입력은 그대로 측정", () => {
  for (const r of [8000, 44100, 48000, 96000, 192000]) assert.notEqual(measureLoudness([sine(-20, 1, r, 440)], r).lufs, null, `${r}Hz`);
  assert.equal(measureLoudness([sine(-20, 0.3)], 48000).unmeasurable, "short");
  assert.equal(measureLoudness([new Float32Array(48000)], 48000).unmeasurable, "silent");
  assert.equal(measureLoudness([sine(-20, 4)], 48000).unmeasurable, undefined);
  near(measureLoudness([sine(-20, 4), sine(-20, 4)], 48000).lufs, -20.0, 0.1, "스테레오 그대로");
});

// Mac·Master 재현 msg_1c72f9e4712b: 빈 슬롯은 every가 건너뛰어 TypeError
test("입력 경계: 채널 배열의 빈 슬롯(처음·끝)은 channels·측정 불가·배율 1", () => {
  const x = sine(-20, 1);
  const cases: [unknown, string][] = [
    [Array(1), "Array(1)"],
    [Object.assign(Array(2), { 0: x }), "끝 슬롯 빔"],
    [Object.assign(Array(2), { 1: x }), "처음 슬롯 빔"],
    [Array(2), "두 슬롯 모두 빔"],
  ];
  for (const [ch, why] of cases) {
    let m;
    assert.doesNotThrow(() => { m = measureLoudness(ch as Float32Array[], 48000); }, why);
    assert.equal(m!.lufs, null, why); assert.equal(m!.unmeasurable, "channels", why);
    assert.deepEqual(gainForTarget(m!), { gain: 1, gainDb: 0, limitedBy: "unmeasurable" }, why);
  }
});

test("입력 경계 회귀: 정상 44.1kHz·48kHz 모노·스테레오는 그대로", () => {
  near(measureLoudness([sine(-20, 4, 44100)], 44100).lufs, -23.0, 0.1, "44.1k 모노");
  near(measureLoudness([sine(-20, 4, 44100), sine(-20, 4, 44100)], 44100).lufs, -20.0, 0.1, "44.1k 스테레오");
  near(measureLoudness([sine(-20, 4)], 48000).lufs, -23.0, 0.1, "48k 모노");
  near(measureLoudness([sine(-20, 4), sine(-20, 4)], 48000).lufs, -20.0, 0.1, "48k 스테레오");
});

test("applyGain: 잘못된 배율은 그대로(복사본)", () => {
  const x = sine(-20, 0.5);
  for (const g of [Number.NaN, Number.POSITIVE_INFINITY, 0, -1]) {
    const out = applyGain([x], g);
    assert.deepEqual(out[0], x); assert.notEqual(out[0], x);
  }
});
