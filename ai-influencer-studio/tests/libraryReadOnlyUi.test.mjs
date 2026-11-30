// 캐릭터 저장 4-2 — read 모드에서 새 표 항목 수정·삭제 버튼 숨김 (2026-11-30, CC-SNS-01, 주인님 「4-2 진행」).
// 대상: versioned.ts markReadOnly(순수), api/library/route.ts GET(소스 대조), LibraryView.tsx(소스 대조).
// 서버 쪽 409 차단(R1)은 그대로 두고, 화면에서 누를 수 없게 하는 보완이다.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { register } from "node:module";

register("data:text/javascript," + encodeURIComponent(`export async function resolve(s, c, n) {
  try { return await n(s, c); } catch (e) { if (s.startsWith(".")) return n(s + ".ts", c); throw e; }
}`));
const { markReadOnly } = await import("../src/lib/library/versioned.ts");

test("목록: 새 표 항목(versioned true)에만 readOnly, 구형 항목·다른 칸은 그대로", () => {
  const body = { items: [{ id: "a", versioned: true, rev: 2 }, { id: "b", name: "구형" }], unreadable: 1 };
  const out = markReadOnly(body);
  assert.deepEqual(out, { items: [{ id: "a", versioned: true, rev: 2, readOnly: true }, { id: "b", name: "구형" }], unreadable: 1 });
  assert.equal(body.items[0].readOnly, undefined, "원본은 바꾸지 않음");
});

test("한 건(실제 응답 { item, image }): item이 versioned true면 item에만 readOnly, 아니면 그대로", () => {
  assert.deepEqual(markReadOnly({ item: { id: "a", versioned: true }, image: null }), { item: { id: "a", versioned: true, readOnly: true }, image: null });
  assert.deepEqual(markReadOnly({ item: { id: "b" }, image: "x" }), { item: { id: "b" }, image: "x" });
  assert.deepEqual(markReadOnly({ id: "c", versioned: true }), { id: "c", versioned: true }, "최상위 항목 모양은 실제 응답이 아님 — 그대로");
});

test("이상한 값은 그대로 돌려줌(오류 응답 등)", () => {
  for (const v of [null, undefined, "x", 3, { error: "실패" }, { items: "x" }]) assert.deepEqual(markReadOnly(v), v);
});

test("라우트 GET: read 모드일 때만 성공 응답에 markReadOnly 적용", () => {
  const src = readFileSync(new URL("../src/app/api/library/route.ts", import.meta.url), "utf8");
  assert.match(src, /mode === "read" && v\.status === 200 \? markReadOnly\(v\.body\) : v\.body/);
});

test("화면: readOnly 항목은 수정·삭제 버튼 대신 안내, 그 밖 항목은 버튼 그대로", () => {
  const src = readFileSync(new URL("../src/components/LibraryView.tsx", import.meta.url), "utf8");
  assert.match(src, /readOnly\?: boolean/);
  assert.match(src, /\(item as Listed\)\.readOnly \?/);
  assert.match(src, /aria-label="수정"/);
  assert.match(src, /aria-label="삭제"/);
  assert.match(src, /점검 중이라 수정·삭제를 잠시 막아 두었습니다/);
});
