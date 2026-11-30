// 「포스팅됨」 표식 2단계 — 인스타 게시 성공 때만 남길 첫 장을 기록하는지 시험(2026-11-30, CC-SNS-01, Master msg_ef834bcb7854).
// 공용 기준 insta-posting(기준 ai-webtoon-studio, 사본 인플루언서·4컷)의 실제 코드를 불러 가짜 DB·가짜 게시 API로 확인한다. 실제 DB·저장소·인스타 0.
// ★ 이 시험으로 알 수 없는 것: 운영 member_record_posted가 실제로 쌓는 행(1단계 운영 적용 20261130111204는 별도 확인).
import test from "node:test";
import assert from "node:assert/strict";
import { register } from "node:module";

const SRC = new URL("../src/", import.meta.url).href;
const stub = (code) => "data:text/javascript," + encodeURIComponent(code);
const STUBS = {
  "@/lib/programAccess": stub("export const checkProgramAccess = async () => globalThis.__access;"),
  "@/lib/supabase/admin": stub("export const createAdminClient = () => globalThis.__db;"),
  "./schedulerConfig": stub("export const SCHEDULER_POSTS_TABLE = 'posts_t'; export const SCHEDULER_PROGRAM_SLUG = 'prog-slug'; export const dispatchProgramExtras = async () => [];"),
  "./memberAccount": stub("export const getMemberInstagramAccount = async () => globalThis.__account;"),
  "./publish": stub("export const graphBaseFor = () => 'https://graph.test'; const go = async () => globalThis.__publish(); export const publishInstagramPost = go; export const publishInstagramCarousel = go;"),
};
register(stub(`
const SRC = ${JSON.stringify(SRC)}; const STUBS = ${JSON.stringify(STUBS)};
export async function resolve(s, c, n) {
  if (STUBS[s]) return { url: STUBS[s], shortCircuit: true };
  if (s === "server-only") return { url: "data:text/javascript,", shortCircuit: true };
  if (s.startsWith("@/")) return n(SRC + s.slice(2) + ".ts", c);
  try { return await n(s, c); } catch (e) { if (s.startsWith(".") && !/\\.[a-z]+$/.test(s)) return n(s + ".ts", c); throw e; }
}`));

const P = await import("../src/lib/instagram/posting.ts");

const USER = "33333333-3333-4333-8333-333333333333";
const PATHS = [`${USER}/webtoon-insta/a/1.jpg`, `${USER}/webtoon-insta/a/2.jpg`, `${USER}/webtoon-insta/a/3.jpg`];

/** 가짜 DB — 일어난 일을 순서대로 log에 남긴다 */
function setup({ due, rpcResult = { data: 1, error: null }, rpcThrows = false }) {
  const log = [];
  const rpcCalls = [];
  const removed = [];
  globalThis.__db = {
    rpc: async (name, args) => {
      log.push("rpc");
      rpcCalls.push({ name, args });
      if (rpcThrows) throw new Error("network down");
      return rpcResult;
    },
    storage: { from: () => ({
      remove: async (paths) => { log.push("remove"); removed.push(...paths); return {}; },
      getPublicUrl: (p) => ({ data: { publicUrl: `https://cdn.test/${p}` } }),
    }) },
    from() {
      const st = { op: "select", payload: null };
      const b = {
        select: () => b, eq: () => b, lte: () => b, not: () => b, order: () => b, limit: () => b,
        update: (payload) => { st.op = "update"; st.payload = payload; return b; },
        maybeSingle: async () => ({ data: { id: "claimed" } }),
        then: (res, rej) => {
          if (st.op === "update") { log.push(`update:${st.payload.status}`); return Promise.resolve({ data: null, error: null }).then(res, rej); }
          return Promise.resolve({ data: due, error: null }).then(res, rej);
        },
      };
      return b;
    },
  };
  return { log, rpcCalls, removed };
}

function baseGlobals() {
  globalThis.__access = { allowed: true };
  globalThis.__account = { username: "tester", accessToken: "tok", igUserId: "ig1", authMethod: "facebook", expired: false };
  globalThis.__publish = async () => ({ permalink: "https://instagram.com/p/NEW" });
}
const duePost = (over = {}) => ({ id: "p1", user_id: USER, image_paths: PATHS, caption: "글", error_message: null, updated_at: new Date().toISOString(), scheduled_at: new Date().toISOString(), ...over });

test("R2 예약 새 게시 성공: 남길 첫 장만 한 번 기록하고, 기록은 나머지 사본 삭제보다 먼저", async () => {
  baseGlobals();
  const s = setup({ due: [duePost()] });
  const out = await P.dispatchDuePosts();
  assert.deepEqual(out, [{ id: "p1", status: "published" }]);
  assert.equal(s.rpcCalls.length, 1);
  const { name, args } = s.rpcCalls[0];
  assert.equal(name, "member_record_posted");
  assert.equal(args.p_user, USER);
  assert.equal(args.p_bucket, "insta-post-images");
  assert.deepEqual(args.p_names, [PATHS[0]]);
  assert.equal(args.p_program, "prog-slug");
  assert.equal(args.p_url, "https://instagram.com/p/NEW");
  assert.ok(!Number.isNaN(Date.parse(args.p_posted_at)), "게시 시각(ISO)");
  assert.deepEqual(s.removed, PATHS.slice(1));
  assert.ok(s.log.indexOf("update:published") < s.log.indexOf("rpc") && s.log.indexOf("rpc") < s.log.indexOf("remove"), s.log.join(","));
});

test("R3 다시 시도 차례에 이미 올라가 있으면: 다시 올리지 않고, 인스타에 올라간 시각으로 한 번 기록", async () => {
  baseGlobals();
  let published = 0;
  globalThis.__publish = async () => { published++; return { permalink: "x" }; };
  const updatedAt = new Date(Date.now() - 20 * 60_000).toISOString();
  const igTime = new Date(Date.now() - 15 * 60_000).toISOString();
  const realFetch = globalThis.fetch;
  globalThis.fetch = async () => ({ ok: true, json: async () => ({ data: [{ caption: "글", timestamp: igTime, permalink: "https://instagram.com/p/OLD" }] }) });
  try {
    const s = setup({ due: [duePost({ error_message: "1차 실패", updated_at: updatedAt })] });
    const out = await P.dispatchDuePosts();
    assert.deepEqual(out, [{ id: "p1", status: "already_published" }]);
    assert.equal(published, 0, "중복 게시 0");
    assert.equal(s.rpcCalls.length, 1);
    assert.deepEqual(s.rpcCalls[0].args.p_names, [PATHS[0]]);
    assert.equal(s.rpcCalls[0].args.p_url, "https://instagram.com/p/OLD");
    assert.equal(new Date(s.rpcCalls[0].args.p_posted_at).getTime(), new Date(igTime).getTime());
  } finally { globalThis.fetch = realFetch; }
});

test("R4 게시 실패·연결 필요·권한 없음·밀린 예약: 기록 0, 사본은 기존처럼 전부 삭제", async () => {
  const cases = [
    ["게시 API 오류", () => { globalThis.__publish = async () => { throw new Error("400 bad"); }; }, {}],
    ["연결 없음", () => { globalThis.__account = null; }, {}],
    ["권한 없음", () => { globalThis.__access = { allowed: false }; }, {}],
    ["24시간 넘게 밀림", () => {}, { scheduled_at: new Date(Date.now() - 30 * 3600_000).toISOString() }],
  ];
  for (const [label, arrange, over] of cases) {
    baseGlobals();
    arrange();
    const s = setup({ due: [duePost(over)] });
    const out = await P.dispatchDuePosts();
    assert.equal(out[0].status, "failed", label);
    assert.equal(s.rpcCalls.length, 0, `${label}: 기록 0`);
    assert.deepEqual(s.removed, PATHS, `${label}: 사본 전부 삭제`);
  }
});

test("R5 기록 함수가 오류를 돌려주거나 던져도 게시 결과는 published, 사본 처리도 그대로", async () => {
  for (const opt of [{ rpcResult: { data: null, error: { message: "AIF_RECORD_PROGRAM" } } }, { rpcThrows: true }]) {
    baseGlobals();
    const s = setup({ due: [duePost()], ...opt });
    const errors = [];
    const realErr = console.error;
    console.error = (...a) => errors.push(a.join(" "));
    try {
      const out = await P.dispatchDuePosts();
      assert.deepEqual(out, [{ id: "p1", status: "published" }]);
      assert.deepEqual(s.removed, PATHS.slice(1));
      assert.ok(errors.some((e) => e.includes("recordPostedInsta")), "오류는 로그로만");
    } finally { console.error = realErr; }
  }
});

test("R8 recordPostedInsta: 첫 장만, 빈 목록·글자가 아닌 값은 호출 0, 버킷은 insta-post-images 고정", async () => {
  baseGlobals();
  let s = setup({ due: [] });
  await P.recordPostedInsta(USER, [], "u", undefined);
  await P.recordPostedInsta(USER, [null, 3], "u", undefined);
  await P.recordPostedInsta(USER, [""], "u", undefined);
  assert.equal(s.rpcCalls.length, 0);
  s = setup({ due: [] });
  const n = await P.recordPostedInsta(USER, PATHS, null, "2026-11-30T01:02:03.000Z");
  assert.equal(n, 1);
  assert.deepEqual(s.rpcCalls[0].args, { p_user: USER, p_bucket: "insta-post-images", p_names: [PATHS[0]], p_program: "prog-slug", p_url: null, p_posted_at: "2026-11-30T01:02:03.000Z" });
});
