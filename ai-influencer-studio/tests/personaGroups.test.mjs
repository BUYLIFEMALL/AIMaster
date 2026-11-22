// 페르소나별 갤러리·게시 기록 묶음 시험 — 2026-11-23, CC-SNS-01, 주인님 「캐릭터마다 콘텐츠를 이어서 운영」.
// 실제 게시·DB 0. ★ 이 시험으로 알 수 없는 것: 실제 게시 뒤 기록에 남는 값.
import test from "node:test";
import assert from "node:assert/strict";
import { register } from "node:module";

register("data:text/javascript," + encodeURIComponent(`export async function resolve(s, c, n) {
  try { return await n(s, c); } catch (e) { if (s.startsWith(".")) return n(s + ".ts", c); throw e; }
}`));
const load = (p) => import(`../src/lib/${p}.ts`).catch(() => ({}));
const { NO_PERSONA, inGroup, personaGroups, personaOfPost, sharedPersona, uploadFolder } = await load("personaGroups");
const { validInstaPaths } = await load("instagram/feedImage");

const U = "11111111-1111-1111-1111-111111111111";
const A = "22222222-2222-2222-2222-222222222222";
const B = "33333333-3333-3333-3333-333333333333";
const BATCH = "44444444-4444-4444-4444-444444444444";
const photo = (id, personaId, personaName) => ({ id, config: { personaId, personaName } });
const post = (id, personaId) => ({ id, image_paths: [`${uploadFolder(U, personaId, BATCH)}/01.jpg`] });

test("페르소나 번호가 붙은 새 경로도 게시 서버의 본인 경로 검사를 통과한다", () => {
  assert.equal(validInstaPaths(U, [`${uploadFolder(U, A, BATCH)}/01.jpg`]), true);
});

test("게시 기록의 경로에서 페르소나를 되찾는다", () => {
  assert.equal(personaOfPost(post("p", A).image_paths), A);
});

test("예전 경로·없는 경로는 페르소나 없음", () => {
  for (const paths of [null, [], [`${U}/influencer-insta/${BATCH}/01.jpg`]]) assert.equal(personaOfPost(paths), undefined);
});

test("번호 모양이 아니면 경로에 넣지 않는다", () => {
  for (const bad of [undefined, 7, "../x", `${A}/x`]) assert.equal(uploadFolder(U, bad, BATCH), `${U}/influencer-insta/${BATCH}`);
});

test("여러 장이 같은 페르소나일 때만 그 페르소나의 게시로 본다", () => {
  assert.equal(sharedPersona([A, A]), A);
  for (const mixed of [[], [A, B], [A, undefined], [undefined]]) assert.equal(sharedPersona(mixed), undefined);
});

test("사진·게시 수를 페르소나마다 세고, 이름은 지금 등록된 이름이 먼저", () => {
  const groups = personaGroups([photo("1", A, "옛 이름"), photo("2", A, "옛 이름"), photo("3", B, "서아")], [post("p", A)], [{ id: A, name: "하린", kind: "persona" }]);
  assert.deepEqual(groups, [
    { id: A, name: "하린", photos: 2, posts: 1, registered: true },
    { id: B, name: "서아", photos: 1, posts: 0, registered: false },
  ]);
});

test("사진이 없는 등록 페르소나도 보인다", () => {
  assert.deepEqual(personaGroups([], [], [{ id: A, name: "하린", kind: "persona" }, { id: B, name: "카페", kind: "place" }]), [{ id: A, name: "하린", photos: 0, posts: 0, registered: true }]);
});

test("페르소나 없는 사진·기록은 따로 마지막에", () => {
  const groups = personaGroups([photo("1"), photo("2", A, "하린")], [post("p")], []);
  assert.deepEqual(groups.at(-1), { id: NO_PERSONA, name: "페르소나 없음", photos: 1, posts: 1, registered: false });
});

test("고른 묶음만 남기고, 전체는 모두", () => {
  assert.equal(inGroup(A, null), true);
  assert.equal(inGroup(A, A), true);
  assert.equal(inGroup(A, B), false);
  assert.equal(inGroup(undefined, NO_PERSONA), true);
});
