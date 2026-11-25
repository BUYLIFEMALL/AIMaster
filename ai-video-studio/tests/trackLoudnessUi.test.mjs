// AVS 트랙 소리 크기 제안 화면 — 순수 로직·정적 렌더 회귀(2026-11-25 MOV-M2-2-TRACK-UI, Master msg_d621a37e7e46)
import test from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { applyOutcome, applyTrackProposals, holdText, isApplicable, mixNoteText, prepareApply, summarizeApply, trackSignature } from "../lib/edit/trackLoudnessUi.ts";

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
  const req = prepareApply(p, m, 0, ["clip", "music"], () => gen);
  gen = 1; // 클릭 뒤·updater 실행 전에 같은 내용으로 복구(지문 같음, 세대만 올라감)
  const restored = { ...p, clips: p.clips.map((c) => ({ ...c })), music: { ...p.music } };
  assert.equal(trackSignature(restored), m.sig, "지문은 같음");
  const after = req.updater(restored);
  assert.equal(after, restored, "그대로 돌려줌");
  assert.deepEqual(applyOutcome(req, after), [], "성공 안내 0");
  assert.equal(req.updater(p), p, "같은 객체라도 세대가 다르면 그대로");
});

test("적용 updater: 클릭 뒤 끼어든 편집(오래된 업데이트)이면 거절·볼륨 그대로, 정상이면 바뀐 트랙만 안내", () => {
  const p = base(), m = measuredFor(p, 0);
  const req = prepareApply(p, m, 0, ["clip", "voice", "music"], () => 0);
  const edited = { ...p, clips: p.clips.map((c, i) => (i === 0 ? { ...c, trimEnd: 0 } : c)) }; // 클릭 첫 렌더 사전검사는 통과했지만 그 사이 편집
  const rejected = req.updater(edited);
  assert.equal(rejected, edited);
  assert.equal(rejected.clipVolume, 0.9); assert.equal(rejected.music.volume, 0.8);
  assert.deepEqual(applyOutcome(req, rejected), [], "거절이면 성공 안내 0");
  const ok = req.updater(p);
  assert.deepEqual(applyOutcome(req, ok), ["clip", "music"], "keep(내레이션) 빼고 실제로 바뀐 트랙만");
  assert.deepEqual(summarizeApply(p, ok, m, ["music"]), ["music"]);
});

test("두 번 적용: 두 번째 updater는 지문이 바뀌어 변경 0·안내 0", () => {
  const p = base(), m = measuredFor(p, 0);
  const req = prepareApply(p, m, 0, ["clip", "music"], () => 0);
  const once = req.updater(p);
  const twice = req.updater(once);
  assert.equal(twice, once, "두 번째는 그대로");
  assert.equal(twice.clipVolume, 0.62); assert.equal(twice.music.volume, 0.41);
  // 같은 프로젝트에 updater 두 개가 한 번에 쌓여도(두 번 클릭) 결과는 한 번 적용과 같음
  assert.equal(req.updater(req.updater(p)), once);
  assert.deepEqual(prepareApply(once, m, 0, ["clip", "music"], () => 0), { stale: "sig" }, "두 번째 요청은 준비 단계에서 거절(변경 0)");
});

// Master msg_608e7208252b: 성공 안내는 이 적용 요청이 만든 프로젝트가 실제로 반영됐을 때만(같은 값이 다른 경로로 기록돼도 성공 0)
test("적용 요청 연결: 복구(세대 1→2)·다른 편집이 제안과 같은 값을 기록해도 적용 0·성공 0", () => {
  const p = base(), m = measuredFor(p, 1);
  let gen = 1;
  const req = prepareApply(p, m, 1, ["clip"], () => gen);
  assert.ok(req && !("stale" in req));
  // Master 재현: 세대 1→2 복구, 복구 객체의 원음이 마침 제안값 0.62
  gen = 2;
  const restored = { ...p, clipVolume: 0.62 };
  const afterRestore = req.updater(restored);
  assert.equal(afterRestore, restored, "복구 객체 그대로(적용 0)");
  assert.deepEqual(applyOutcome(req, afterRestore), [], "성공 0");
  // 다른 편집이 같은 세대에서 원음을 0.62로 기록
  gen = 1;
  const otherEdit = { ...p, clipVolume: 0.62 };
  const afterEdit = req.updater(otherEdit);
  assert.equal(afterEdit, otherEdit);
  assert.deepEqual(applyOutcome(req, afterEdit), [], "같은 값이어도 이 요청 결과가 아니면 성공 0");
});

test("적용 요청 연결: 정상 선택·연속 적용은 그 요청이 실제로 바꾼 트랙만 알림", () => {
  const p = base(), m1 = measuredFor(p, 0);
  const a = prepareApply(p, m1, 0, ["clip", "voice"], () => 0); // voice는 keep이라 빠짐
  const s1 = a.updater(p);
  assert.equal(s1, a.next); assert.equal(s1.clipVolume, 0.62);
  assert.deepEqual(applyOutcome(a, s1), ["clip"]);
  assert.equal(a.updater(a.updater(p)), a.next, "두 번 실행돼도 같은 결과(엄격 모드 두 번 호출 포함)");
  // 연속 적용: 다시 재서 배경음악만
  const m2 = measuredFor(s1, 0, { clip: prop("clip", "keep", 0.62, 0.62), voice: prop("voice", "keep", 1, 1), music: prop("music", "change", 0.8, 0.41) });
  const b = prepareApply(s1, m2, 0, ["music"], () => 0);
  const s2 = b.updater(s1);
  assert.deepEqual(applyOutcome(b, s2), ["music"], "두 번째 요청은 자기 트랙만");
  assert.equal(s2.clipVolume, 0.62); assert.equal(s2.music.volume, 0.41);
  assert.deepEqual(applyOutcome(a, s2), [], "앞 요청의 결과로 다시 세지 않음");
  assert.deepEqual(prepareApply(s1, m1, 0, ["clip"], () => 0), { stale: "sig" }, "적용 뒤 옛 제안은 준비 단계에서 거절");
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
