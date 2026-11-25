// AVS 트랙별 소리 크기 제안 순수 계산 — 합성 자료만(2026-11-25 MOV-M2-2-TRACK-PLAN)
import test from "node:test";
import assert from "node:assert/strict";
import { audibleRange, currentVolume, measureTrack, planTrackSources, proposeVolume, sliceRange } from "../lib/edit/trackLoudness.ts";
import { clipSeconds } from "../lib/edit/timeline.ts";
import { measureLoudness } from "../lib/audio/loudness.ts";

const sine = (peakDb, seconds, rate = 48000, hz = 997) => {
  const a = Math.pow(10, peakDb / 20), n = Math.round(seconds * rate), x = new Float32Array(n);
  for (let i = 0; i < n; i++) x[i] = a * Math.sin((2 * Math.PI * hz * i) / rate);
  return x;
};
const clip = (id, extra = {}) => ({ id, src: `blob:${id}`, name: id, duration: 6, trimStart: 1, trimEnd: 2, caption: "", narration: "", ...extra });
const proj = (extra = {}) => ({ clips: [clip("a"), clip("b")], clipAudio: true, music: null, ...extra });
const near = (v, want, tol, why) => assert.ok(Math.abs(v - want) <= tol, `${why}: ${v} ≠ ${want}±${tol}`);

test("들리는 구간 = 시간표 clipSeconds와 같은 경계(trimEnd는 뒤에서 자른 초)", () => {
  for (const c of [clip("x"), clip("y", { trimStart: 0, trimEnd: 0 }), clip("z", { trimStart: 5.8, trimEnd: 3 }), clip("w", { duration: 0.4 }), clip("v", { trimStart: -1, trimEnd: Number.NaN })]) {
    const r = audibleRange(c);
    near(r.to - r.from, clipSeconds(c), 1e-9, c.id);
    assert.ok(r.from >= 0 && r.to <= c.duration);
  }
  assert.deepEqual(audibleRange(clip("q")), { from: 1, to: 4 });
});

test("무엇을 잴지: 원음은 장면별 구간, 사진 장면 제외, 내레이션·배경음악은 파일 전체", () => {
  const p = proj({ clips: [clip("a"), clip("img", { kind: "image" }), clip("b", { voice: { src: "blob:va", duration: 2, starts: null } })], music: { src: "blob:m", name: "곡", volume: 0.5, fadeOut: true } });
  const s = planTrackSources(p);
  assert.deepEqual(s.clip.parts.map((x) => x.clipId), ["a", "b"]);
  assert.deepEqual(s.clip.parts[0], { clipId: "a", src: "blob:a", from: 1, to: 4 });
  assert.deepEqual(s.voice.parts, [{ clipId: "b", src: "blob:va" }]);
  assert.deepEqual(s.music.parts, [{ src: "blob:m" }]);
});

test("보류: 원음 꺼짐·트랙 없음·미확인(blob 아님 — 하나라도 있으면 트랙 전체)", () => {
  assert.equal(planTrackSources(proj({ clipAudio: false })).clip.hold, "off");
  assert.equal(planTrackSources(proj({ clips: [clip("img", { kind: "image" })] })).clip.hold, "none");
  assert.equal(planTrackSources(proj({ clips: [clip("a"), clip("b", { src: "https://signed/x.mp4" })] })).clip.hold, "unavailable");
  assert.equal(planTrackSources(proj()).voice.hold, "none");
  assert.equal(planTrackSources(proj({ clips: [clip("a", { voice: { src: "blob:v1", duration: 1, starts: null } }), clip("b", { voice: { src: "", duration: 1, starts: null } })] })).voice.hold, "unavailable");
  assert.equal(planTrackSources(proj()).music.hold, "none");
  assert.equal(planTrackSources(proj({ music: { src: "https://x/m.mp3", name: "m", volume: 0.8, fadeOut: true } })).music.hold, "unavailable");
});

test("구간 자르기는 복사 없이·범위 안으로", () => {
  const x = sine(-20, 2);
  const [s] = sliceRange([x], 48000, 0.5, 1.5);
  assert.equal(s.length, 48000); assert.equal(s.buffer, x.buffer);
  assert.equal(sliceRange([x], 48000, -1, 99)[0].length, x.length);
  assert.equal(sliceRange([x], 48000, 1.5, 0.5)[0].length, 0);
});

test("여러 장면: 들리는 구간만 이어 붙여 한 번에 잼(앞뒤 잘린 부분은 무시)", () => {
  // 장면 원본 6초: 0~1초 큰 소리(-3), 1~4초 -20, 4~6초 큰 소리 → 들리는 1~4초만 재야 -20 근처
  const loud = sine(-3, 1), mid = sine(-20, 3), tail = sine(-3, 2), src = new Float32Array(loud.length + mid.length + tail.length);
  src.set(loud); src.set(mid, loud.length); src.set(tail, loud.length + mid.length);
  const parts = [{ channels: [src, src], rate: 48000, ...audibleRange(clip("a")) }, { channels: [src, src], rate: 48000, ...audibleRange(clip("b")) }];
  const m = measureTrack(parts);
  near(m.lufs, measureLoudness([mid, mid], 48000).lufs, 0.2, "구간만");
});

test("표본률·채널 수가 장면끼리 다르면 보류(mismatch), 다른 트랙끼리는 각자 표본률", () => {
  assert.deepEqual(measureTrack([{ channels: [sine(-20, 1)], rate: 48000 }, { channels: [sine(-20, 1, 44100)], rate: 44100 }]), { hold: "mismatch" });
  assert.deepEqual(measureTrack([{ channels: [sine(-20, 1)], rate: 48000 }, { channels: [sine(-20, 1), sine(-20, 1)], rate: 48000 }]), { hold: "mismatch" });
  assert.deepEqual(measureTrack([]), { hold: "none" });
  near(measureTrack([{ channels: [sine(-20, 2, 44100)], rate: 44100 }]).lufs, -23, 0.1, "44.1kHz 트랙");
});

test("측정 불가(무음·짧음·3채널)는 보류, 지금 볼륨 그대로", () => {
  for (const [chs, why] of [[[new Float32Array(48000)], "silent"], [[sine(-20, 0.3)], "short"], [[sine(-20, 1), sine(-20, 1), sine(-20, 1)], "invalid"]]) { // 3채널은 이어 붙이기 전 입력 검사에서 걸러짐(msg_28e00624bbd5)
    const p = proposeVolume("voice", measureTrack([{ channels: chs, rate: 48000 }]), 0.7);
    assert.equal(p.status, "hold"); assert.equal(p.hold, why); assert.equal(p.proposed, 0.7); assert.equal(p.scope, "track");
  }
  const off = proposeVolume("clip", { hold: "off" }, 1);
  assert.deepEqual([off.status, off.hold, off.proposed], ["hold", "off", 1]);
});

test("제안: 큰 트랙은 줄이고, 작은 트랙은 키우지 않음(no-amplify), 0.01 단위", () => {
  const loud = proposeVolume("voice", measureTrack([{ channels: [sine(-3, 4), sine(-3, 4)], rate: 48000 }]), 1); // 약 0 LUFS
  assert.equal(loud.status, "change"); assert.equal(loud.limitedBy, "target");
  near(loud.trackLufsAtProposed, -14, 0.1, "트랙 -14"); assert.ok(Math.abs(loud.proposed * 100 - Math.round(loud.proposed * 100)) < 1e-9, "0.01 단위");
  const quiet = proposeVolume("voice", measureTrack([{ channels: [sine(-30, 4)], rate: 48000 }]), 0.5);
  assert.deepEqual([quiet.proposed, quiet.limitedBy, quiet.status], [1, "no-amplify", "change"]);
});

test("제안: 피크 상한(-1 dBFS)을 넘지 않게 줄이고, 이미 맞으면 keep", () => {
  // 통합은 작은데 큰 표본 하나 → 볼륨 1이면 피크 0 dBFS 근처 → 피크 때문에 줄임
  const x = sine(-30, 4); x[500] = 0.999;
  const p = proposeVolume("clip", measureTrack([{ channels: [x], rate: 48000 }]), 1);
  assert.equal(p.limitedBy, "peak"); assert.ok(p.proposed < 1);
  assert.ok(p.rawPeakDb + 20 * Math.log10(p.proposed) <= -1 + 1e-9);
  const keep = proposeVolume("voice", measureTrack([{ channels: [sine(-3, 4), sine(-3, 4)], rate: 48000 }]), loud());
  assert.equal(keep.status, "keep");
  function loud() { return proposeVolume("voice", measureTrack([{ channels: [sine(-3, 4), sine(-3, 4)], rate: 48000 }]), 1).proposed; }
});

test("배경음악: 지금 볼륨은 music.volume, duck·페이드 표시(최종 혼합은 더 작아짐)·트랙 단위 표시", () => {
  const p = { clipVolume: undefined, voiceVolume: 0, music: { src: "blob:m", name: "m", volume: 0.35, fadeOut: true, duck: true } };
  assert.equal(currentVolume("music", p), 0.35); assert.equal(currentVolume("voice", p), 0); assert.equal(currentVolume("clip", p), 1);
  const r = proposeVolume("music", measureTrack([{ channels: [sine(-10, 4), sine(-10, 4)], rate: 48000 }]), 0.35, undefined, p.music);
  assert.deepEqual(r.mixNotes, ["duck", "fadeOut"]); assert.equal(r.scope, "track");
  const noDuck = proposeVolume("music", { hold: "unavailable" }, 0.35, undefined, { duck: false, fadeOut: true });
  assert.deepEqual(noDuck.mixNotes, ["fadeOut"]);
});

// Master 재현 msg_28e00624bbd5: 빈 채널 슬롯 TypeError, 채널 길이가 다른데 조용히 계산
test("입력 경계: 빈 슬롯·채널 길이 다름·잘못된 표본률·구간은 이어 붙이기 전에 보류(invalid)", () => {
  const x = sine(-20, 1), y = sine(-20, 1);
  const cases = [
    [[{ channels: Array(1), rate: 48000 }], "빈 슬롯 1"],
    [[{ channels: Object.assign(Array(2), { 0: x }), rate: 48000 }], "끝 슬롯 빔"],
    [[{ channels: Object.assign(Array(2), { 1: x }), rate: 48000 }], "처음 슬롯 빔"],
    [[{ channels: [x, y.subarray(0, 100)], rate: 48000 }], "채널 길이 다름"],
    [[{ channels: [x], rate: 48000 }, { channels: [y, y.subarray(1)], rate: 48000 }], "뒤 조각 채널 길이 다름"],
    [[{ channels: [], rate: 48000 }], "채널 0개"],
    [[{ channels: [x, x, x], rate: 48000 }], "3채널"],
    [[{ channels: [Array.from(x)], rate: 48000 }], "일반 배열"],
    [[{ channels: [x], rate: 0.1 }], "표본률 0.1"],
    [[{ channels: [x], rate: Number.NaN }], "표본률 NaN"],
    [[{ channels: [x], rate: 48000, from: Number.NaN }], "구간 NaN"],
    [[null], "조각 null"],
  ];
  for (const [parts, why] of cases) {
    let r;
    assert.doesNotThrow(() => { r = measureTrack(parts); }, why);
    assert.deepEqual(r, { hold: "invalid" }, why);
    assert.equal(proposeVolume("voice", r, 0.6).proposed, 0.6, why);
  }
});

test("측정 길이 상한: 이어 붙인 길이가 시간표 180초를 넘으면 too-long 보류, 180초까지는 측정", () => {
  const rate = 8000; // 큰 배열을 피하려고 최소 지원 표본률
  const sec = (s) => sine(-20, s, rate, 440);
  assert.notEqual(measureTrack([{ channels: [sec(90)], rate }, { channels: [sec(90)], rate }]).lufs, null);
  assert.deepEqual(measureTrack([{ channels: [sec(90)], rate }, { channels: [sec(90.5)], rate }]), { hold: "too-long" });
  // 긴 원음이어도 들리는 구간만 세므로 상한 안이면 측정
  assert.notEqual(measureTrack([{ channels: [sec(200)], rate, from: 10, to: 100 }]).lufs, null);
});

// Master msg_64e6b6d143b1: 제안 0.28에 지금 0.27·0.29는 둘 다 정확히 한 눈금(0.01) 차이 → 둘 다 change(소수 오차 0.0099999…로 keep 되던 문제)
test("볼륨 한 눈금 변경: 정확히 0.01 차이는 양쪽 모두 change, 0·같은 값·0.01보다 작은 차이는 keep", () => {
  const lufsFor = (v) => -14 - 20 * Math.log10(v); // 볼륨 v를 제안하게 되는 측정값
  const m = (v) => ({ lufs: lufsFor(v), samplePeakDb: -40, blocks: 10 });
  const p28 = proposeVolume("voice", m(0.285), 0.28);
  assert.equal(p28.proposed, 0.28);
  assert.equal(proposeVolume("voice", m(0.285), 0.27).status, "change", "0.27 → 0.28");
  assert.equal(proposeVolume("voice", m(0.285), 0.29).status, "change", "0.29 → 0.28");
  assert.equal(p28.status, "keep", "같은 값");
  assert.equal(proposeVolume("voice", m(0.285), 0.275).status, "keep", "0.005 차이");
  assert.equal(proposeVolume("voice", m(0.285), 0.2899).status, "keep", "0.0099 차이");
  // 0: 제안 0(아주 큰 소리)과 지금 0은 keep, 지금 0.01이면 change
  const loudZero = { lufs: 40, samplePeakDb: -40, blocks: 10 };
  assert.equal(proposeVolume("voice", loudZero, 0).proposed, 0);
  assert.equal(proposeVolume("voice", loudZero, 0).status, "keep");
  assert.equal(proposeVolume("voice", loudZero, 0.01).status, "change");
  // 여러 눈금 값에서 위·아래 한 눈금 모두 change
  for (let k = 2; k <= 98; k++) {
    const v = k / 100;
    const mm = m(v + 0.005);
    assert.equal(proposeVolume("voice", mm, (k - 1) / 100).status, "change", `${(k - 1) / 100}→${v}`);
    assert.equal(proposeVolume("voice", mm, (k + 1) / 100).status, "change", `${(k + 1) / 100}→${v}`);
  }
});

test("멀쩡한 1·2채널·재생 구간은 그대로(회귀)", () => {
  near(measureTrack([{ channels: [sine(-20, 4)], rate: 48000 }]).lufs, -23, 0.1, "모노");
  near(measureTrack([{ channels: [sine(-20, 4), sine(-20, 4)], rate: 48000 }]).lufs, -20, 0.1, "스테레오");
  near(measureTrack([{ channels: [sine(-20, 6)], rate: 48000, from: 1, to: 5 }]).lufs, -23, 0.1, "구간");
});
