// 인스타 게시·일과 예약의 만료 주소 갱신 시험(글자 확인) — 2026-11-23, CC-SNS-01, 주인님 「1시간 지난 사진 주소를 새로」.
// 받기·갱신 자체는 historyRefine.test.mjs가 실제로 실행한다. ★ 이 시험으로 알 수 없는 것: 실제 만료·실제 게시.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = (f) => readFileSync(new URL(`../src/components/${f}.tsx`, import.meta.url), "utf8");

test("게시용 변환: 히스토리 사진은 새 주소까지 시도해 받은 바이트로, 못 받으면 올리지 않는다", () => {
  const s = read("InstagramPublishPanel");
  const fn = s.slice(s.indexOf("export async function toFeedJpeg"), s.indexOf("export function InstagramPublishPanel"));
  assert.match(fn, /const fresh = await loadHistoryImage\(url\);/);
  assert.match(fn, /if \(!fresh && historyObjectPath\(url, /);
  assert.match(fn, /img\.src = src;/);
  assert.match(fn, /finally \{\s*if \(fresh\) URL\.revokeObjectURL\(src\);/);
});

test("일과 예약도 같은 변환을 쓴다", () => {
  assert.match(read("RoutineSchedulePanel"), /await toFeedJpeg\(h\.imageUrl\)/);
});
