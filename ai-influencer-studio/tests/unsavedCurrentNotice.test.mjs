// 저장 확인 전 「지금 사진」 게시 안내 시험 — 2026-11-29, CC-SNS-01, Master 배정 SNS-AIF-UNSAVED-CURRENT-NOTICE.
// 판단 함수는 실제로 실행하고(typescript 변환), 화면 연결은 글자로 확인한다.
// ★ 이 시험으로 알 수 없는 것: 실제 화면 모양, 실제 저장·게시(가짜 상태로만 확인).
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import ts from "typescript";

const read = (f) => readFileSync(new URL(`../src/components/${f}.tsx`, import.meta.url), "utf8");
const toJs = (src) => ts.transpileModule(src, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 } }).outputText;

function loadHelpers() {
  const s = read("InstagramPublishPanel");
  const block = s.slice(s.indexOf("export const UNSAVED_CURRENT_NOTICE"), s.indexOf("export function UnsavedCurrentNotice"));
  const exports = {};
  new Function("exports", toJs(block))(exports);
  return exports;
}

test("저장 확인: 서버 번호만 인정하고 임시 번호·빈 값은 인정하지 않는다", () => {
  const { isConfirmedSavedId } = loadHelpers();
  assert.equal(isConfirmedSavedId("3f2c-uuid"), true);
  for (const v of [undefined, null, "", "  ", "hist_1732870000000", 123]) assert.equal(isConfirmedSavedId(v), false, String(v));
});

test("안내 여부: 지금 사진을 골랐고 저장 확인이 없을 때만", () => {
  const { showUnsavedNotice } = loadHelpers();
  assert.equal(showUnsavedNotice(["current"], undefined), true);           // 저장 중·실패·결과 불명
  assert.equal(showUnsavedNotice(["current"], "hist_1"), true);            // 화면 임시 번호
  assert.equal(showUnsavedNotice(["current", "abc"], "saved-id"), false);  // 저장된 지금 사진
  assert.equal(showUnsavedNotice(["abc"], undefined), false);              // 갤러리 사진만 고름(이미 저장됨)
  assert.equal(showUnsavedNotice([], undefined), false);
});

test("세 칸이 같은 안내를 쓰고, 게시 흐름은 막지 않는다", () => {
  for (const f of ["InstagramPublishPanel", "ThreadsPublishPanel", "ShortsPublishPanel"]) {
    const s = read(f);
    assert.match(s, /<UnsavedCurrentNotice show=\{showUnsavedNotice\(picked, currentHistoryId\)\} \/>/, f);
    assert.doesNotMatch(s, /disabled=\{[^}]*showUnsavedNotice/, `${f}: 안내가 버튼을 막으면 안 된다`);
  }
  const p = read("PlatformPublishPanel");
  // 2026-11-29 SNS-AIF-PREPOST-RESAVE-MINIMUM: 인스타·쓰레드에는 진행 중 저장 기다리기(waitCurrentSave)가 더해짐
  assert.match(p, /<InstagramPublishPanel \{\.\.\.props\} currentHistoryId=\{currentHistoryId\} waitCurrentSave=\{waitCurrentSave\} \/>/);
  assert.match(p, /<ThreadsPublishPanel \{\.\.\.props\} currentHistoryId=\{currentHistoryId\} waitCurrentSave=\{waitCurrentSave\} caption=/);
  assert.match(p, /<ShortsPublishPanel \{\.\.\.props\} currentHistoryId=\{currentHistoryId\} caption=/);   // 쇼츠 인자 그대로
});

// 자산 번호 흐름: 늦게 끝난 저장이 지금 화면의 같은 사진에만 번호를 채우는지 — 소스의 갱신 함수를 그대로 잘라 실행
function loadDelayedUpdater() {
  const s = read("InfluencerStudio");
  const fn = s.slice(s.indexOf("const saveHistoryJpeg ="), s.indexOf("// [다시 불러오기]"));
  const m = fn.match(/setResult\(\((prev)\) => \((prev\.imageUrl && \(prev\.imageUrl === shown \|\| prev\.imageUrl === jpeg\) \? \{ \.\.\.prev, historyId: saved\.id \} : prev)\)\);/);
  assert.ok(m, "saveHistoryJpeg 안 갱신 함수를 찾지 못함");
  // 끝난 화면·바뀐 세션·임시 번호면 채우지 않는다
  assert.match(fn, /if \(saved && alive\(\) && sessionRef\.current === session && saved\.id && !saved\.id\.startsWith\("hist_"\)\) setResult\(/);
  return (prev, ctx) => new Function("prev", "shown", "jpeg", "saved", `return (${m[2]});`)(prev, ctx.shown, ctx.jpeg, ctx.saved);
}

test("늦은 저장 완료: 같은 사진·그 목록 항목이면 채우고, 다른 사진으로 바뀌었으면 건드리지 않는다", () => {
  const apply = loadDelayedUpdater();
  const ctx = { shown: "blob:photoA", jpeg: "data:image/jpeg;base64,AAA", saved: { id: "server-a" } };
  assert.equal(apply({ imageUrl: "blob:photoA" }, ctx).historyId, "server-a");                 // 그대로 보고 있음
  assert.equal(apply({ imageUrl: ctx.jpeg }, ctx).historyId, "server-a");                      // 목록의 그 항목을 골라 보고 있음
  const other = { imageUrl: "blob:photoB", historyId: "server-b" };
  assert.equal(apply(other, ctx), other);                                                       // 새 사진으로 바뀜 — 그대로
  const gallery = { imageUrl: "https://x/sign/old.jpg", historyId: "old" };
  assert.equal(apply(gallery, ctx), gallery);                                                   // 다른 갤러리 사진으로 바꿈 — 그대로
  const loading = { imageUrl: null };
  assert.equal(apply(loading, ctx), loading);                                                   // 새 생성 중 — 그대로
});

test("자산 번호 흐름 시작 때 앞 사진 번호를 비운다(다시 불러오기로 받은 새 사진에 남지 않게)", () => {
  const s = read("InfluencerStudio");
  const start = s.slice(s.indexOf("const handleGenerateWithAssets ="), s.indexOf("let flowCaptionNotice"));
  assert.match(start, /imageUrl: null, historyId: undefined,/);
  assert.match(s, /saveHistoryJpeg\(done\.historyImage, done\.captions, configToSubmit, session, done\.imageUrl\)/);
  // 저장 요청은 그대로 한 번: postHistoryJpeg 호출 수가 늘지 않는다
  assert.equal((s.match(/const saving = postHistoryJpeg\(/g) || []).length, 1);   // 2026-11-29: 진행 중 저장 기록을 위해 void 대신 변수로 받음(호출 수는 그대로 1)
  assert.equal((s.match(/void postHistoryJpeg\(/g) || []).length, 0);
});

test("기존 흐름은 그대로: 결과 불명(unknown)은 다시 저장하지 않고 번호도 채우지 않는다", () => {
  const s = read("InfluencerStudio");
  assert.match(s, /\.\.\.\(savedHistory \? \{ historyId: savedHistory\.id \} : \{\}\),/);
  assert.match(s, /else if \(imgData\.historySaved !== "unknown"\) saveToHistory\(/);
  assert.match(s, /historyId: item\.id\.startsWith\("hist_"\) \? undefined : item\.id,/);
});
