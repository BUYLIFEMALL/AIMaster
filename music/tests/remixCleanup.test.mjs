// 30일 정리 리믹스 단계 대상 계산(2026-11-22, 리믹스 가사 보존 5단계).
import test from "node:test";
import assert from "node:assert/strict";
import { remixCleanupTargets } from "../lib/remixCleanup.ts";

const U = "11111111-1111-1111-1111-111111111111";
const R1 = "22222222-2222-2222-2222-222222222222";
const R2 = "33333333-3333-3333-3333-333333333333";

test("결과 행 파일 주소와 리믹스 폴더를 함께 돌려준다", () => {
  const r = remixCleanupTargets([
    { id: R1, user_id: U, music_track_remix_variants: [{ audio_url: "a1", image_url: "i1" }, { audio_url: "a2", image_url: null }] },
    { id: R2, user_id: U, music_track_remix_variants: [] },
  ]);
  assert.deepEqual(r.urls, ["a1", "i1", "a2", null]);
  assert.deepEqual(r.folders, [`${U}/remix/${R1}`, `${U}/remix/${R2}`]);
});

test("결과 행이 없어도(생성 중에 멈춘 리믹스) 폴더는 지운다", () => {
  const r = remixCleanupTargets([{ id: R1, user_id: U, music_track_remix_variants: null }]);
  assert.deepEqual(r.urls, []);
  assert.deepEqual(r.folders, [`${U}/remix/${R1}`]);
});

test("폴더는 리믹스 고유 번호 아래만 — 사용자 폴더 전체·다른 리믹스로 넓어지지 않음", () => {
  const r = remixCleanupTargets([{ id: R1, user_id: U }]);
  for (const f of r.folders) assert.match(f, new RegExp(`^${U}/remix/${R1}$`));
});

test("경로 조각이 안전하지 않으면 폴더를 건너뛴다(행이 가리키는 파일만)", () => {
  for (const [id, user_id] of [["", U], [R1, ""], ["../x", U], [R1, "a/b"], [`${R1}/..`, U], [R1, " "], ["x".repeat(65), U]]) {
    const r = remixCleanupTargets([{ id, user_id, music_track_remix_variants: [{ audio_url: "a", image_url: "i" }] }]);
    assert.deepEqual(r.folders, [], `${id} / ${user_id}`);
    assert.deepEqual(r.urls, ["a", "i"]);
  }
});

test("같은 리믹스가 두 번 와도 폴더는 한 번", () => {
  const r = remixCleanupTargets([{ id: R1, user_id: U }, { id: R1, user_id: U }]);
  assert.deepEqual(r.folders, [`${U}/remix/${R1}`]);
});

test("새 저장 흐름 경로(remixAssetPath)와 기존 저장 경로가 모두 이 폴더 안", async () => {
  const { remixAssetPath } = await import("../lib/remixSaveFlow.ts");
  const [folder] = remixCleanupTargets([{ id: R1, user_id: U }]).folders;
  assert.ok(remixAssetPath(U, R1, 2, "tokA-0001", 0, "mp3").startsWith(`${folder}/`));
  assert.ok(`${U}/remix/${R1}/h1-0.mp3`.startsWith(`${folder}/`)); // 옛 lib/remixSync.ts(삭제됨)가 쓰던 경로 모양 — 예전 파일도 폴더 안
});
