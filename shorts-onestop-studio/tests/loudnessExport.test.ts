// M2-1 원스톱 공통 출력 연결(2026-11-25, Master msg_d2610ca20bb0·msg_3e3d660e1e9c MOV-M2-1-EXPORT)
// 설정 정규화 · 최종 혼합 버퍼 적용(applyLoudnessToBuffer) · export.ts 호출 순서와 진입점
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { LOUDNESS_TARGET, normalizeAudio } from "../src/lib/voice.ts";
import { applyLoudnessToBuffer, loudnessReport, measureLoudness, samplePeak } from "../src/lib/audio/loudness.ts";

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
  const sfx = body.indexOf("await withSfx("), setting = body.indexOf("const loudSetting = normalizeAudio(s.audio).loudness"), apply = body.indexOf("applyLoudnessToBuffer(audio, loudSetting)"), enc = body.indexOf("encodeMp4({");
  assert.ok(sfx > 0 && setting > sfx && apply > setting && enc > apply, `${sfx} ${setting} ${apply} ${enc}`);
  assert.equal(e.split("applyLoudnessToBuffer(").length - 1, 1, "호출은 한 곳");
  // 결과는 선택 콜백으로만(반환 Blob 계약 그대로)
  assert.ok(body.includes("const loudStage = applyLoudnessToBuffer(audio, loudSetting)"));
  assert.ok(body.includes("if (o.onLoudness) o.onLoudness(loudnessReport(loudStage, loudSetting, audio))"), "콜백 있을 때만 표시값 계산");
  assert.ok(e.includes("}): Promise<Blob> {"));
});

// ── 완성 카드 표시값(MOV-M2-1-UI) ──
const reportOf = (chs: Float32Array[] | null, setting: { on: boolean; target: number }) => {
  const b = chs ? fakeBuffer(chs) : null;
  return loudnessReport(applyLoudnessToBuffer(b, setting), setting, b);
};
test("표시값: 꺼짐·측정 안 함은 표시 없음(null)", () => {
  const x = sine(-30, 2);
  assert.equal(reportOf([x, x], { on: false, target: -14 }), null);
  assert.equal(reportOf(null, { on: true, target: -14 }), null);
});

test("표시값: 측정 불가는 이유만(무음·짧음·채널)", () => {
  const on = { on: true, target: -14 };
  const r = (chs: Float32Array[]) => reportOf(chs, on);
  assert.deepEqual(r([new Float32Array(48000), new Float32Array(48000)]), { kind: "unmeasurable", reason: "silent" });
  assert.deepEqual(r([sine(-20, 0.3)]), { kind: "unmeasurable", reason: "short" });
  assert.deepEqual(r([sine(-20, 1), sine(-20, 1), sine(-20, 1)]), { kind: "unmeasurable", reason: "channels" });
});

test("표시값: 조정 뒤 실제 값 = 버퍼를 다시 잰 값(목표 도달)", () => {
  const on = { on: true, target: -16 };
  const x = sine(-20, 4), y = x.slice();
  const rep = reportOf([x, y], on);
  assert.equal(rep?.kind, "measured");
  if (rep?.kind !== "measured") return;
  const again = measureLoudness([x, y], 48000);
  near(rep.lufs, again.lufs!, 0.01, "통합"); near(rep.samplePeakDb, again.samplePeakDb!, 0.01, "피크");
  assert.equal(rep.reachedTarget, true); assert.equal(rep.target, -16);
});

test("표시값: 피크·최대 상한으로 목표에 못 미치면 실제 값과 사유만", () => {
  const on = { on: true, target: -14 };
  const quiet = sine(-30, 4); quiet[1000] = 0.9; // 피크 상한
  const p = reportOf([quiet, quiet.slice()], on);
  assert.ok(p?.kind === "measured" && !p.reachedTarget && p.limitedBy === "peak" && p.lufs < -20);
  const tiny = sine(-50, 4); // 최대 +12 상한
  const m = reportOf([tiny], on);
  assert.ok(m?.kind === "measured" && !m.reachedTarget && m.limitedBy === "max");
  near(m.kind === "measured" ? m.lufs : null, measureLoudness([tiny], 48000).lufs!, 0.01, "실제 값");
});

test("표시값: 키운 뒤 -70 LUFS 절대 게이트를 새로 넘는 구간이 있으면 다시 잰 값(측정값 + dB 아님)", () => {
  const on = { on: true, target: -14 };
  // 앞 2초 약 -65 LUFS(모노 피크 -62 dBFS), 뒤 2초 약 -72 LUFS(피크 -69 dBFS, 처음엔 절대 게이트 아래) → +12 dB 뒤 둘 다 게이트 위
  const a = sine(-62, 2), q = sine(-69, 2), x = new Float32Array(a.length + q.length); x.set(a); x.set(q, a.length);
  const before = measureLoudness([x], 48000).lufs!;
  const b = fakeBuffer([x]);
  const st = applyLoudnessToBuffer(b, on);
  const r = loudnessReport(st, on, b);
  assert.ok(r?.kind === "measured" && st.plan?.limitedBy === "max");
  if (r?.kind !== "measured") return;
  near(r.lufs, measureLoudness([x], 48000).lufs!, 1e-9, "다시 잰 값");
  assert.ok(Math.abs(r.lufs - (before + 12)) > 1, `측정값+dB ${before + 12} 와 다시 잰 값 ${r.lufs}가 달라야 함`);
});

test("표시값: 배율 1이면 다시 재지 않고 기존 측정을 씀(표본 읽기 추가 0)", () => {
  const x = sine(-20, 4), y = x.slice();
  const target = measureLoudness([x, y], 48000).lufs!;
  const on = { on: true, target };
  const b = fakeBuffer([x, y]);
  const st = applyLoudnessToBuffer(b, on);
  const readsAfterApply = b.reads;
  const r = loudnessReport(st, on, b);
  assert.equal(st.applied, false); assert.equal(b.reads, readsAfterApply, "다시 읽지 않음");
  assert.ok(r?.kind === "measured"); near(r?.kind === "measured" ? r.lufs : null, target, 1e-9, "기존 측정");
});

test("RenderView: 켜기·목표 범위·결과 줄, 결과는 성공한 Blob에만 묶음", () => {
  const v = src("src/components/views/RenderView.tsx");
  assert.ok(v.includes("data-loudness-toggle") && v.includes("checked={a.loudness?.on === true}"));
  assert.ok(v.includes("min={LOUDNESS_TARGET.min} max={LOUDNESS_TARGET.max}") && v.includes("target: a.loudness?.target ?? LOUDNESS_TARGET.default"));
  // 회원에게 보이는 결과 문구: 인코딩 전 기준이라고 밝히고, MP4를 잰 값처럼 쓰지 않음
  const line = v.slice(v.indexOf("function loudnessLine"), v.indexOf("export function RenderView") > 0 ? v.indexOf("export function RenderView") : v.indexOf("function loudnessLine") + 1200);
  assert.ok(line.includes("인코딩 전 최종 혼합 기준") && !/MP4[^`]*(측정|잰)/.test(line));
  const fn = v.slice(v.indexOf("async function makeMp4"), v.indexOf("async function makeMp4") + 2500);
  const clear = fn.indexOf("setFile((f) =>"), local = fn.indexOf("let loud: LoudnessReport | null = null"), blob = fn.indexOf("await exportMp4("), set = fn.indexOf("blob, loud })");
  assert.ok(clear > 0 && local > clear && blob > local && set > blob, `${clear} ${local} ${blob} ${set}`);
  assert.ok(v.includes("{file?.loud && <small data-loudness-result"));
});

test("단일(RenderView)·묶음(PlanView) 모두 같은 exportMp4를 거친다", () => {
  assert.ok(src("src/components/views/RenderView.tsx").includes("exportMp4({"));
  assert.ok(src("src/components/views/PlanView.tsx").includes("exportMp4({"));
});

test("공용 인코더·미리보기는 소리 크기 코드를 쓰지 않는다", () => {
  assert.ok(!src("src/lib/render/mp4Encoder.ts").includes("loudness"));
  assert.ok(!src("src/components/ui/useAudio.ts").includes("loudness"));
});
