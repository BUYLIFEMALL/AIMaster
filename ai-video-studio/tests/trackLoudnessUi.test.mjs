// AVS 트랙 소리 크기 제안 화면 — 순수 로직·정적 렌더 회귀(2026-11-25 MOV-M2-2-TRACK-UI, Master msg_d621a37e7e46)
import test from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { applyTrackProposals, holdText, isApplicable, makeApplyUpdater, mixNoteText, summarizeApply, trackSignature } from "../lib/edit/trackLoudnessUi.ts";

const clip = (id, extra = {}) => ({ id, src: `blob:${id}`, name: id, duration: 6, trimStart: 1, trimEnd: 2, caption: "", narration: "", ...extra });
const base = (extra = {}) => ({
  clips: [clip("a", { voice: { src: "blob:v", duration: 2, starts: null } }), clip("img", { kind: "image" })],
  aspect: "9:16", quality: "hd", transition: "none", captionPosition: "bottom", captionStyle: "basic", clipAudio: true,
  clipVolume: 0.9, voiceVolume: 1, music: { src: "blob:m", name: "곡", volume: 0.8, fadeOut: true, duck: true }, lang: "ko", ...extra,
});
const prop = (kind, status, current, proposed, extra = {}) => ({ kind, scope: "track", status, current, proposed, rawLufs: -18, rawPeakDb: -6, trackLufsAtProposed: -14, limitedBy: "target", ...extra });
const measuredFor = (p, gen = 0, results) => ({
  sig: trackSignature(p), gen,
  results: results ?? { clip: prop("clip", "change", 0.9, 0.62), voice: prop("voice", "keep", 1, 1), music: prop("music", "change", 0.8, 0.41, { mixNotes: ["duck", "fadeOut"] }) },
});

test("지문: 측정에 영향을 주는 편집만 바뀜(자막·화면 비율은 그대로, 자르기·원음·볼륨·음악·내레이션은 바뀜)", () => {
  const p = base(), s = trackSignature(p);
  assert.equal(trackSignature({ ...p, aspect: "16:9", captionStyle: "bold", clips: p.clips.map((c) => ({ ...c, caption: "새 자막" })) }), s);
  const changed = [
    { ...p, clips: p.clips.map((c, i) => (i === 0 ? { ...c, trimStart: 1.5 } : c)) },
    { ...p, clips: [...p.clips].reverse() },
    { ...p, clipAudio: false },
    { ...p, clipVolume: 0.5 },
    { ...p, voiceVolume: 0.3 },
    { ...p, music: { ...p.music, volume: 0.2 } },
    { ...p, music: { ...p.music, duck: false } },
    { ...p, music: null },
    { ...p, clips: p.clips.map((c, i) => (i === 0 ? { ...c, voice: null } : c)) },
    { ...p, clips: p.clips.map((c, i) => (i === 0 ? { ...c, src: "blob:a2" } : c)) },
  ];
  for (const q of changed) assert.notEqual(trackSignature(q), s);
});

test("적용: 고른 change 트랙만, 세 볼륨 칸만 바꾸고 나머지 필드·객체는 그대로", () => {
  const p = base(), m = measuredFor(p);
  const r = applyTrackProposals(p, m, 0, ["clip", "voice", "music"]);
  assert.deepEqual(r.applied, ["clip", "music"], "keep(내레이션)은 골라도 적용 안 함");
  assert.equal(r.project.clipVolume, 0.62); assert.equal(r.project.voiceVolume, 1); assert.equal(r.project.music.volume, 0.41);
  assert.equal(r.project.clips, p.clips, "장면 배열 그대로");
  for (const k of ["aspect", "quality", "transition", "captionPosition", "captionStyle", "clipAudio", "lang"]) assert.equal(r.project[k], p[k]);
  assert.deepEqual({ ...r.project.music, volume: 0.8 }, p.music, "음악은 volume만 바뀜");
  assert.equal(p.clipVolume, 0.9, "원래 프로젝트 객체는 바꾸지 않음");
  const one = applyTrackProposals(p, m, 0, ["music"]);
  assert.deepEqual(one.applied, ["music"]); assert.equal(one.project.clipVolume, 0.9, "고르지 않은 트랙 지금 값 보존");
});

test("오래된 제안은 적용 0: 세대 다름·지문 다름·지금 값 다름·고른 것 없음", () => {
  const p = base(), m = measuredFor(p, 3);
  assert.deepEqual(applyTrackProposals(p, m, 4, ["clip"]), { stale: "gen" }, "불러오기·새로 만들기 뒤");
  assert.deepEqual(applyTrackProposals(p, null, 3, ["clip"]), { stale: "gen" });
  assert.deepEqual(applyTrackProposals({ ...p, clips: p.clips.map((c, i) => (i === 0 ? { ...c, trimEnd: 0 } : c)) }, m, 3, ["clip"]), { stale: "sig" }, "편집 뒤");
  assert.deepEqual(applyTrackProposals({ ...p, clipVolume: 0.5 }, m, 3, ["clip"]), { stale: "sig" }, "볼륨을 손으로 바꾼 뒤");
  const odd = { ...m, results: { ...m.results, clip: prop("clip", "change", 0.7, 0.62) } }; // 지문은 같은데 current가 다른 제안(방어)
  assert.deepEqual(applyTrackProposals(p, odd, 3, ["clip"]), { stale: "current" });
  assert.deepEqual(applyTrackProposals(p, m, 3, []), { stale: "none" });
  assert.deepEqual(applyTrackProposals(p, m, 3, ["voice"]), { stale: "none" }, "keep만 고르면 적용 0");
});

test("적용 가능 판정: change·0~1 유한수·실제 차이만", () => {
  assert.equal(isApplicable(prop("clip", "change", 0.9, 0.62)), true);
  assert.equal(isApplicable(prop("clip", "keep", 0.9, 0.9)), false);
  assert.equal(isApplicable({ ...prop("clip", "hold", 1, 1), hold: "decode" }), false);
  for (const bad of [NaN, Infinity, -0.1, 1.2]) assert.equal(isApplicable(prop("clip", "change", 0.9, bad)), false, String(bad));
  assert.equal(isApplicable(prop("clip", "change", 0.28, 0.285)), false, "0.01보다 작은 차이");
  assert.equal(isApplicable(undefined), false);
});

test("보류 사유·배경음악 안내 문구(한국어)", () => {
  for (const h of ["off", "none", "unavailable", "mismatch", "invalid", "too-long", "rate", "channels", "length", "nonfinite", "short", "silent", "noaudio", "decode", "cancelled"]) {
    assert.match(holdText(h), /[가-힣]/, h);
  }
  assert.match(mixNoteText(["duck", "fadeOut"]), /내레이션 구간과 끝부분/);
  assert.match(mixNoteText(["duck"]), /내레이션 구간/);
  assert.equal(mixNoteText(undefined), "");
});

// Master msg_4e4493153eac: 적용 updater는 실행 순간의 최신 프로젝트·세대로 다시 확인하고, 안내는 실제로 바뀐 트랙만
test("적용 updater: 같은 지문 + 새 복구 세대면 거절·변경 0", () => {
  const p = base(), m = measuredFor(p, 0);
  let gen = 0;
  const upd = makeApplyUpdater(m, ["clip", "music"], () => gen);
  gen = 1; // 클릭 뒤·updater 실행 전에 같은 내용으로 복구(지문 같음, 세대만 올라감)
  const restored = { ...p, clips: p.clips.map((c) => ({ ...c })), music: { ...p.music } };
  assert.equal(trackSignature(restored), m.sig, "지문은 같음");
  const after = upd(restored);
  assert.equal(after, restored, "그대로 돌려줌");
  assert.deepEqual(summarizeApply(restored, after, m, ["clip", "music"]), [], "성공 안내 0");
});

test("적용 updater: 클릭 뒤 끼어든 편집(오래된 업데이트)이면 거절·볼륨 그대로, 정상이면 바뀐 트랙만 안내", () => {
  const p = base(), m = measuredFor(p, 0);
  const upd = makeApplyUpdater(m, ["clip", "voice", "music"], () => 0);
  const edited = { ...p, clips: p.clips.map((c, i) => (i === 0 ? { ...c, trimEnd: 0 } : c)) }; // 클릭 첫 렌더 사전검사는 통과했지만 그 사이 편집
  const rejected = upd(edited);
  assert.equal(rejected, edited);
  assert.equal(rejected.clipVolume, 0.9); assert.equal(rejected.music.volume, 0.8);
  assert.deepEqual(summarizeApply(p, rejected, m, ["clip", "voice", "music"]), [], "거절이면 성공 안내 0");
  const ok = upd(p);
  assert.deepEqual(summarizeApply(p, ok, m, ["clip", "voice", "music"]), ["clip", "music"], "keep(내레이션) 빼고 실제로 바뀐 트랙만");
  assert.deepEqual(summarizeApply(p, ok, m, ["music"]), ["music"]);
});

test("두 번 적용: 두 번째 updater는 지문이 바뀌어 변경 0·안내 0", () => {
  const p = base(), m = measuredFor(p, 0);
  const upd = makeApplyUpdater(m, ["clip", "music"], () => 0);
  const once = upd(p);
  const twice = upd(once);
  assert.equal(twice, once, "두 번째는 그대로");
  assert.deepEqual(summarizeApply(once, twice, m, ["clip", "music"]), []);
  assert.equal(twice.clipVolume, 0.62); assert.equal(twice.music.volume, 0.41);
  // 같은 프로젝트에 updater 두 개가 한 번에 쌓여도(두 번 클릭) 결과는 한 번 적용과 같음
  assert.deepEqual(upd(upd(p)), once);
});

// 전체 시험은 react-server 조건으로 돌아 화면 컴포넌트를 그릴 수 없으므로, 정적 렌더만 일반 조건 하위 프로세스에서 한다
const RENDER = `
import React, { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
globalThis.React = React; // tsx가 JSX를 React.createElement로 바꾸므로 먼저 넣고 컴포넌트를 불러옴
const { TrackLoudnessPanel, TrackProposalList } = await import("./components/edit/TrackLoudnessPanel.tsx");
const { trackSignature } = await import("./lib/edit/trackLoudnessUi.ts");
const fx = JSON.parse(process.env.TLU_FIXTURE);
const m = { sig: trackSignature(fx.project), gen: 0, results: fx.results };
const noop = () => {};
console.log(JSON.stringify({
  first: renderToStaticMarkup(createElement(TrackLoudnessPanel, { project: fx.project, setProject: noop, disabled: false, generation: 0 })),
  list: renderToStaticMarkup(createElement(TrackProposalList, { measured: m, picked: [], disabled: false, onToggle: noop, onApply: noop })),
  picked: renderToStaticMarkup(createElement(TrackProposalList, { measured: m, picked: ["clip"], disabled: false, onToggle: noop, onApply: noop })),
}));
`;

test("정적 렌더: 처음 화면은 재기 버튼만(측정·제안 없음), 목록은 트랙 단위 문구·label 연결·change만 체크 가능", () => {
  const fixture = { project: base(), results: { clip: prop("clip", "change", 0.9, 0.62), voice: prop("voice", "keep", 1, 1), music: { ...prop("music", "hold", 0.8, 0.8), hold: "decode" } } };
  const out = spawnSync(process.execPath, ["--import", "tsx", "--input-type=module", "-e", RENDER], { encoding: "utf8", env: { ...process.env, TLU_FIXTURE: JSON.stringify(fixture) } });
  assert.equal(out.status, 0, out.stderr);
  const { first, list, picked } = JSON.parse(out.stdout.trim().split("\n").pop());
  assert.match(first, /트랙 소리 재기/); assert.doesNotMatch(first, /선택한 트랙 적용/); assert.doesNotMatch(first, /type="checkbox"/);
  assert.match(first, /role="status"/);
  assert.match(list, /최종 영상\(섞인 소리\)의 소리 크기가 아닙니다/);
  for (const k of ["clip", "voice", "music"]) assert.match(list, new RegExp(`for="track-apply-${k}"[\\s\\S]*?id="track-apply-${k}"`), k);
  const boxes = [...list.matchAll(/<input id="track-apply-(\w+)" type="checkbox"([^>]*)>/g)].map((x) => [x[1], /disabled/.test(x[2])]);
  assert.deepEqual(boxes, [["clip", false], ["voice", true], ["music", true]]);
  assert.match(list, /지금 90%/); assert.match(list, /제안 62%/); assert.match(list, /파일을 풀 수 없습니다/);
  assert.match(list, /볼륨 100%에서 실측 -18\.0 LUFS → 제안 볼륨에서 이 트랙만 약 -14\.0 LUFS\(계산 추정\)/, "실측과 계산 추정 구분");
  assert.match(list, /<button type="button" disabled=""[^>]*>선택한 트랙 적용/, "아무것도 안 고르면 적용 버튼 꺼짐");
  assert.doesNotMatch(picked, /disabled=""[^>]*>선택한 트랙 적용/);
});
