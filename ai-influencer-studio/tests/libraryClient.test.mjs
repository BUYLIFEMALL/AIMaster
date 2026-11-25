// 페르소나·소재 화면 요청 조립(clientRequest.ts) 시험 — 2026-11-25, CC-SNS-01, 주인님 직접 승인 「진행해」(화면이 요청 번호를 보관).
// 운영·DB·유료 호출 0. 서버 계약: 요청 번호가 있는 POST·DELETE만 새 경로, 결과 불명(503·202)은 같은 번호로만 다시 확인.
import test from "node:test";
import assert from "node:assert/strict";
import { register } from "node:module";

register("data:text/javascript," + encodeURIComponent(`export async function resolve(s, c, n) {
  try { return await n(s, c); } catch (e) { if (s.startsWith(".")) return n(s + ".ts", c); throw e; }
}`));
const { buildSave, buildDelete, interpretResult } = await import("../src/lib/library/clientRequest.ts");

const ID = "aaaaaaaa-0000-4000-8000-000000000001";
let n = 0;
const newId = () => `cccccccc-0000-4000-8000-${String(++n).padStart(12, "0")}`;
const draft = (over = {}) => ({ kind: "place", name: "카페", note: "창가", look: {}, ...over });

test("C-1 신규: 새 itemId·requestId, id·baseRev 없음 — 같은 내용 재시도는 같은 두 번호, 내용이 바뀌면 새 번호", () => {
  const a = buildSave(draft(), null, newId);
  assert.ok(a.body.itemId && a.body.requestId && a.body.itemId !== a.body.requestId);
  assert.equal("id" in a.body, false);
  assert.equal("baseRev" in a.body, false);
  const b = buildSave(draft(), a.pending, newId);
  assert.deepEqual([b.body.itemId, b.body.requestId], [a.body.itemId, a.body.requestId]);
  const c = buildSave(draft({ note: "창가 자리" }), a.pending, newId);
  assert.notEqual(c.body.requestId, a.body.requestId);
});

test("C-2 새 방식 항목 수정: itemId=항목 id, baseRev=rev, requestId 보관 / 구형 항목 수정은 예전 모양(id만, 요청 번호 0)", () => {
  const v = buildSave(draft({ id: ID, rev: 3, versioned: true }), null, newId);
  assert.deepEqual([v.body.itemId, v.body.baseRev, typeof v.body.requestId], [ID, 3, "string"]);
  assert.equal("id" in v.body, false);
  const old = buildSave(draft({ id: ID }), null, newId);
  assert.deepEqual([old.body.id, "requestId" in old.body, "itemId" in old.body, old.pending], [ID, false, false, null]);
});

test("C-3 화면 전용 칸은 본문에 넣지 않음(preview·rev·versioned)", () => {
  const v = buildSave(draft({ id: ID, rev: 1, versioned: true, preview: "data:x", image: null }), null, newId);
  assert.deepEqual(Object.keys(v.body).sort(), ["baseRev", "image", "itemId", "kind", "look", "name", "note", "requestId"]);
});

test("C-4 삭제: 새 방식은 id·kind·requestId·baseRev, 같은 항목·버전 재시도는 같은 번호 / 구형은 id만", () => {
  const item = { id: ID, kind: "prompt", rev: 2, versioned: true };
  const a = buildDelete(item, null, newId);
  const q = new URL(`http://x${a.url}`).searchParams;
  assert.deepEqual([q.get("id"), q.get("kind"), q.get("baseRev"), !!q.get("requestId")], [ID, "prompt", "2", true]);
  const b = buildDelete(item, a.pending, newId);
  assert.equal(b.url, a.url);
  const old = buildDelete({ id: ID, kind: "place" }, null, newId);
  assert.deepEqual([old.url, old.pending], [`/api/library?id=${ID}`, null]);
});

test("C-5 결과 해석: 200 완료 / 202 처리 중·503 불명은 번호 유지 / 409·422·400·403은 번호 버림, 서버 문구 우선", () => {
  assert.deepEqual(interpretResult(200, { status: "committed" }), { done: true });
  assert.deepEqual(interpretResult(200, { item: {} }), { done: true });
  const p = interpretResult(202, { status: "processing" });
  assert.deepEqual([p.done, p.keep], [false, true]);
  const u = interpretResult(503, { error: "저장 결과를 확인하지 못했습니다.", status: "unknown" });
  assert.deepEqual([u.done, u.keep, u.message], [false, true, "저장 결과를 확인하지 못했습니다."]);
  for (const s of [400, 403, 409, 422]) {
    const r = interpretResult(s, { error: "x" });
    assert.deepEqual([r.done, r.keep, r.message], [false, false, "x"], String(s));
  }
  const bare = interpretResult(503, {});
  assert.ok(bare.keep && bare.message.includes("다시"));
});
