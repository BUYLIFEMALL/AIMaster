import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { sectionLabel, unsavedOthersMessage } from "../src/lib/unsavedForms.ts";

// 「쇼핑몰 정보」 저장 안 한 변경 감시(2026-11-22) — 문구 함수와 소스 계약. 실제 브라우저 동작은 Mac 실화면 검수.
const src = (p) => readFileSync(new URL(`../${p}`, import.meta.url), "utf8");
const code = (s) => s.replace(/\/\/.*$/gm, "");

test("sectionLabel: 공백 접기·빈 값 대체·40자 자르기", () => {
  assert.equal(sectionLabel("  입금 기한\n  자동 취소 "), "입금 기한 자동 취소");
  assert.equal(sectionLabel(""), "이름 없는 묶음");
  assert.equal(sectionLabel(null), "이름 없는 묶음");
  assert.equal(sectionLabel("가".repeat(41)), `${"가".repeat(40)}…`);
});

test("unsavedOthersMessage: 다른 묶음이 없으면 null, 있으면 이름(중복 1번)·최대 5개+외 N개", () => {
  assert.equal(unsavedOthersMessage([]), null);
  const one = unsavedOthersMessage(["몰 기본 정보", "몰 기본 정보"]);
  assert.match(one, /「몰 기본 정보」/); assert.equal(one.match(/「/g).length, 1);
  assert.match(one, /그래도 이 묶음만 저장할까요\?$/);
  const many = unsavedOthersMessage(["a", "b", "c", "d", "e", "f", "g"]);
  assert.equal(many.match(/「/g).length, 5); assert.match(many, /외 2개/);
  assert.match(unsavedOthersMessage([""]), /「이름 없는 묶음」/);
});

test("소스 계약: 설정 화면 전체 감쌈·캡처 단계 보내기 가로채기·브라우저 확인 창 0·떠날 때 경고·주소 바뀌면 초기화", () => {
  const page = src("src/app/s/[store]/admin/settings/page.tsx");
  assert.ok(page.indexOf("<UnsavedGuard>") < page.indexOf("<SettingsForm") && page.indexOf("<RestockForm") < page.indexOf("</UnsavedGuard>"));
  const g = code(src("src/app/s/[store]/admin/settings/unsaved-guard.tsx"));
  assert.match(g, /addEventListener\("submit", guard, true\)/);
  assert.match(g, /addEventListener\("input", mark, true\)/);
  assert.match(g, /e\.preventDefault\(\);\s*e\.stopPropagation\(\)/);
  assert.match(g, /requestSubmit\(/);
  assert.match(g, /"beforeunload"/);
  assert.match(g, /\[pathname, search\]/);
  assert.ok(!/window\.confirm|\bconfirm\(/.test(g));
  assert.match(g, /role="alertdialog"/); assert.match(g, /min-h-11/);
});
