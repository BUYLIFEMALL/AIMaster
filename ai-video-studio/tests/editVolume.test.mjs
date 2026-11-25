// AVS M2-2 원음·내레이션 볼륨 호환 연결(2026-11-25, Master msg_f05940c69a35 MOV-M2-2-VOLUME)
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { duckRanges, layout, musicVolume, normalizeVolume, sanitizeSaved, toSaved, totalSeconds } from "../lib/edit/timeline.ts";

const clip = (id, extra = {}) => ({ id, src: `blob:${id}`, name: id, duration: 5, trimStart: 0, trimEnd: 5, caption: "", narration: "", ...extra });
const base = { clips: [clip("a"), clip("b")], aspect: "9:16", quality: "720p", transition: "fade", captionPosition: "bottom", captionStyle: "band", clipAudio: true, music: null };
const music = { src: "blob:m", name: "곡", volume: 0.35, fadeOut: true, source: { kind: "local" }, duck: true };

test("정규화: 0~1 유한 값은 그대로(명시 0 보존), 범위 밖은 자름, 숫자 아님·NaN·Infinity·없음은 1", () => {
  for (const v of [0, 0.25, 0.5, 1]) assert.equal(normalizeVolume(v), v);
  assert.equal(normalizeVolume(-0.2), 0); assert.equal(normalizeVolume(1.7), 1);
  for (const v of [undefined, null, "0.5", Number.NaN, Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY, {}, true]) assert.equal(normalizeVolume(v), 1, String(v));
});

test("저장: 두 칸이 저장되고 없으면 1", () => {
  const s = toSaved({ ...base, clipVolume: 0.4, voiceVolume: 0 }, {});
  assert.equal(s.clipVolume, 0.4); assert.equal(s.voiceVolume, 0);
  const d = toSaved(base, {});
  assert.equal(d.clipVolume, 1); assert.equal(d.voiceVolume, 1);
});

test("서버 정리(복구 입력): 왕복 보존, 옛 저장본·잘못된 값은 1, 명시 0 보존", () => {
  const round = sanitizeSaved(toSaved({ ...base, clipVolume: 0.3, voiceVolume: 0.75 }, {}), "u/");
  assert.equal(round.clipVolume, 0.3); assert.equal(round.voiceVolume, 0.75);
  const old = { ...toSaved(base, {}) }; delete old.clipVolume; delete old.voiceVolume; // 칸이 없는 옛 저장본
  const o = sanitizeSaved(old, "u/");
  assert.equal(o.clipVolume, 1); assert.equal(o.voiceVolume, 1);
  const bad = sanitizeSaved({ ...toSaved(base, {}), clipVolume: "loud", voiceVolume: Number.NaN }, "u/");
  assert.equal(bad.clipVolume, 1); assert.equal(bad.voiceVolume, 1);
  const zero = sanitizeSaved({ ...toSaved(base, {}), clipVolume: 0, voiceVolume: 0 }, "u/");
  assert.equal(zero.clipVolume, 0); assert.equal(zero.voiceVolume, 0);
});

test("원음 끔 유지·배경음악 볼륨·duck·페이드 그대로", () => {
  const s = sanitizeSaved(toSaved({ ...base, clipAudio: false, clipVolume: 0.5, music }, {}), "u/");
  assert.equal(s.clipAudio, false); assert.equal(s.clipVolume, 0.5);
  assert.deepEqual({ v: s.music.volume, d: s.music.duck, f: s.music.fadeOut }, { v: 0.35, d: true, f: true });
  // 배경음악 볼륨 계산은 새 칸과 무관
  assert.equal(musicVolume(10, 300, 0.35, true, []), musicVolume(10, 300, 0.35, true, []));
});

test("시간표 불변: 볼륨만 달라도 장면·길이·duck 구간 같음", () => {
  const withVoice = (p) => ({ ...p, clips: p.clips.map((c) => ({ ...c, narration: "말", voice: { src: "blob:v", duration: 2, starts: null } })) });
  const a = withVoice(base), b = withVoice({ ...base, clipVolume: 0.2, voiceVolume: 0.6 });
  assert.deepEqual(layout(a), layout(b)); assert.equal(totalSeconds(a), totalSeconds(b)); assert.deepEqual(duckRanges(a), duckRanges(b));
});

// 구조(React 컴포넌트는 소스로 확인)
const src = (p) => readFileSync(new URL(`../${p}`, import.meta.url), "utf8");

test("Composition: 원음은 끔(muted) 그대로 + volume, 내레이션 volume, 배경음악은 기존 musicVolume 그대로", () => {
  const c = src("components/edit/Composition.tsx");
  assert.ok(c.includes("muted={!project.clipAudio} volume={normalizeVolume(project.clipVolume)}"));
  assert.ok(c.includes("<Audio src={seg.clip.voice.src} volume={normalizeVolume(project.voiceVolume)} />"));
  assert.ok(c.includes("musicVolume(f, totalFrames, project.music?.volume ?? 0.8, project.music?.fadeOut ?? true, ducks)"));
  // 흐림 배경 영상은 늘 소리 끔(두 번 들리지 않게)
  assert.ok(/\{blur && <Video [^>]*muted loop=/.test(c));
});

test("EditStudio 불러오기: 저장본의 두 칸을 그대로 프로젝트에 넣음(그 한 곳만)", () => {
  const e = src("components/edit/EditStudio.tsx");
  assert.ok(e.includes("clipAudio: saved.clipAudio, clipVolume: saved.clipVolume, voiceVolume: saved.voiceVolume, music, lang: saved.lang });"));
  assert.equal(e.split("clipVolume").length - 1, 2, "EditStudio에서 clipVolume은 불러오기 한 곳만");
});

test("불러오기·저장 교차: 명시 0 유지, 누락·잘못된 옛 값은 1 → 다시 저장해도 같은 값", () => {
  // 불러오기 = sanitizeSaved(서버) → EditStudio가 saved.clipVolume·voiceVolume을 그대로 프로젝트에 → 다시 toSaved
  const reload = (stored) => { const s = sanitizeSaved(stored, "u/"); return toSaved({ ...base, clipVolume: s.clipVolume, voiceVolume: s.voiceVolume }, {}); };
  const zero = reload({ ...toSaved(base, {}), clipVolume: 0, voiceVolume: 0 });
  assert.equal(zero.clipVolume, 0); assert.equal(zero.voiceVolume, 0);
  const old = { ...toSaved(base, {}) }; delete old.clipVolume; delete old.voiceVolume;
  const o = reload(old); assert.equal(o.clipVolume, 1); assert.equal(o.voiceVolume, 1);
  const bad = reload({ ...toSaved(base, {}), clipVolume: -3, voiceVolume: "x" });
  assert.equal(bad.clipVolume, 0); assert.equal(bad.voiceVolume, 1);
  const kept = reload(reload({ ...toSaved(base, {}), clipVolume: 0.45, voiceVolume: 0.8 }));
  assert.equal(kept.clipVolume, 0.45); assert.equal(kept.voiceVolume, 0.8);
});

test("미리보기 Player와 렌더 renderMediaOnWeb는 같은 EditComposition·같은 project", () => {
  const e = src("components/edit/EditStudio.tsx");
  assert.ok(e.includes("<Player component={EditComposition} inputProps={{ project }}"));
  assert.ok(e.includes("composition: { component: EditComposition") && e.includes("defaultProps: { project } }"));
});
