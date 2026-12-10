// 「포스팅됨」 2단계 R7 — INSTA 포스팅 게시 성공 때 insta-post-images 본인 폴더 사진만 기록(2026-11-30, CC-SNS-01, Master msg_ef834bcb7854).
// INSTA는 게시 뒤에도 슬라이드 사진을 지우지 않으므로 그 글의 사진 전부(본인 폴더·인스타 버킷만)를 기록한다. 실제 DB·인스타 0.
import test from "node:test";
import assert from "node:assert/strict";
import { register } from "node:module";

const SRC = new URL("../src/", import.meta.url).href;
const stub = (code) => "data:text/javascript," + encodeURIComponent(code);
const STUBS = {
  "@/lib/supabase/admin": stub("export const createAdminClient = () => globalThis.__admin;"),
  "@/lib/instagram/client": stub("export const graphBaseFor = () => 'https://graph.test'; const go = async () => globalThis.__publish(); export const publishInstagramPost = go; export const publishInstagramCarousel = go;"),
};
// 경로가 풀린 뒤의 파일 주소로도 가로챈다 — `--import tsx`로 돌리면 tsx가 `@/` 별칭을 먼저 풀어
// 위 이름 그대로 들어오지 않으므로(2026-12-10 정리), 풀린 주소가 src 안 같은 파일이면 같은 가짜 모듈을 준다.
const STUB_FILES = Object.fromEntries(Object.entries(STUBS).map(([k, v]) => [SRC + k.slice(2) + ".ts", v]));
register(stub(`
const SRC = ${JSON.stringify(SRC)}; const STUBS = ${JSON.stringify(STUBS)}; const STUB_FILES = ${JSON.stringify(STUB_FILES)};
const byFile = (r) => { const u = r.url.split("?")[0]; return STUB_FILES[u] ? { url: STUB_FILES[u], shortCircuit: true } : r; };
export async function resolve(s, c, n) {
  if (STUBS[s]) return { url: STUBS[s], shortCircuit: true };
  if (s === "server-only") return { url: "data:text/javascript,", shortCircuit: true };
  if (s.startsWith("@/")) return byFile(await n(SRC + s.slice(2) + ".ts", c));
  try { return byFile(await n(s, c)); } catch (e) { if (s.startsWith(".") && !/\\.[a-z]+$/.test(s)) return byFile(await n(s + ".ts", c)); throw e; }
}`));

process.env.NEXT_PUBLIC_SUPABASE_URL = "https://proj.supabase.co";
const R = await import("../src/lib/posts/recordPosted.ts");
const { publishPost } = await import("../src/lib/posts/publish-core.ts");

const USER = "55555555-5555-4555-8555-555555555555";
const OTHER = "66666666-6666-4666-8666-666666666666";
const pub = (path) => `https://proj.supabase.co/storage/v1/object/public/insta-post-images/${path}`;
const URLS = [
  pub(`${USER}/slides/a%20b.jpg`),
  pub(`${USER}/slides/2.jpg?v=3`),
  `https://proj.supabase.co/storage/v1/object/public/post-images/${USER}/x.jpg`,
  pub(`${OTHER}/slides/3.jpg`),
  "https://cdn.example.com/photo.jpg",
  pub(`${USER}/slides/2.jpg`),
];

function admin({ rpcResult = { data: 1, error: null }, rpcThrows = false } = {}) {
  const calls = [];
  globalThis.__admin = { rpc: async (name, args) => { calls.push({ name, args }); if (rpcThrows) throw new Error("down"); return rpcResult; } };
  return calls;
}

/** 회원 세션 흉내(즉시 게시) — insta_posts 갱신과 슬라이드 조회만 */
function sessionDb(urls) {
  const updates = [];
  const db = {
    from(table) {
      const st = { op: "select", payload: null };
      const b = {
        update: (p) => { st.op = "update"; st.payload = p; return b; },
        select: () => b, eq: () => b, order: () => b,
        then: (res, rej) => {
          if (st.op === "update") { updates.push({ table, ...st.payload }); return Promise.resolve({ error: null }).then(res, rej); }
          return Promise.resolve({ data: urls.map((u) => ({ image_url: u })), error: null }).then(res, rej);
        },
      };
      return b;
    },
  };
  return { db, updates };
}

const params = (supabase) => ({ supabase, postId: "post1", userId: USER, caption: "글", hashtags: ["a"], igUserId: "ig", accessToken: "tok", authMethod: "facebook_login" });

test("R7 instaObjectNames: 인스타 버킷·본인 폴더만, 주소 뒤 ?·%인코딩 처리, 중복 제거", () => {
  assert.deepEqual(R.instaObjectNames(URLS, USER), [`${USER}/slides/a b.jpg`, `${USER}/slides/2.jpg`]);
  assert.deepEqual(R.instaObjectNames([null, 3, ""], USER), []);
});

test("R7 보완(맥 검수 msg_00097470e4af): 설정된 저장소 출처만 — 다른 저장소·쿼리 속 경로·설정 없음은 제외, 본인 정상 파일은 남김", () => {
  const own = pub(`${USER}/slides/ok.jpg`);
  const otherHost = `https://evil.supabase.co/storage/v1/object/public/insta-post-images/${USER}/slides/evil.jpg`;
  const inQuery = `https://cdn.example.com/x?u=/storage/v1/object/public/insta-post-images/${USER}/slides/q.jpg`;
  const httpSame = `http://proj.supabase.co/storage/v1/object/public/insta-post-images/${USER}/slides/http.jpg`;
  assert.deepEqual(R.instaObjectNames([otherHost, inQuery, httpSame, own], USER), [`${USER}/slides/ok.jpg`]);
  const saved = process.env.NEXT_PUBLIC_SUPABASE_URL;
  try {
    delete process.env.NEXT_PUBLIC_SUPABASE_URL;
    assert.deepEqual(R.instaObjectNames([own], USER), [], "저장소 설정이 없으면 아무것도 기록하지 않는다");
    // v3(맥 재검수 msg_cb49535583b9): 웹 주소가 아닌 설정(불투명 출처 "null")은 같은 불투명 출처 주소와도 맞추지 않는다
    for (const bad of ["foo://proj.supabase.co", "data:text/plain,x", "file:///etc/x", "not a url"]) {
      process.env.NEXT_PUBLIC_SUPABASE_URL = bad;
      const opaque = `foo://evil.example/storage/v1/object/public/insta-post-images/${USER}/slides/o.jpg`;
      assert.deepEqual(R.instaObjectNames([opaque, own], USER), [], `웹 주소가 아닌 설정 ${bad} → 0`);
    }
  } finally { process.env.NEXT_PUBLIC_SUPABASE_URL = saved; }
});

test("R7 게시 성공: 서버 클라이언트로 member_record_posted 한 번, 프로그램 auto-instagram-posting", async () => {
  const calls = admin();
  globalThis.__publish = async () => ({ mediaId: "m1", permalink: "https://instagram.com/p/I" });
  const s = sessionDb(URLS);
  const out = await publishPost(params(s.db));
  assert.deepEqual(out, { success: true });
  assert.equal(calls.length, 1);
  assert.equal(calls[0].name, "member_record_posted");
  const a = calls[0].args;
  assert.equal(a.p_user, USER);
  assert.equal(a.p_bucket, "insta-post-images");
  assert.deepEqual(a.p_names, [`${USER}/slides/a b.jpg`, `${USER}/slides/2.jpg`]);
  assert.equal(a.p_program, "auto-instagram-posting");
  assert.equal(a.p_url, "https://instagram.com/p/I");
  assert.ok(!Number.isNaN(Date.parse(a.p_posted_at)));
  assert.equal(s.updates.at(-1).status, "published");
});

test("R7 게시 실패: 기록 0, 글은 failed", async () => {
  const calls = admin();
  globalThis.__publish = async () => { throw new Error("400 bad"); };
  const s = sessionDb(URLS);
  const out = await publishPost(params(s.db));
  assert.equal(out.success, false);
  assert.equal(calls.length, 0);
  assert.equal(s.updates.at(-1).status, "failed");
});

test("R7 인스타 버킷 사진이 하나도 없으면 기록 호출 0, 게시는 성공", async () => {
  const calls = admin();
  globalThis.__publish = async () => ({ mediaId: "m2", permalink: "p" });
  const s = sessionDb(["https://cdn.example.com/only.jpg"]);
  const out = await publishPost(params(s.db));
  assert.deepEqual(out, { success: true });
  assert.equal(calls.length, 0);
});

test("R5(INSTA) 기록 오류·예외여도 게시 성공 유지, 오류는 로그만", async () => {
  for (const opt of [{ rpcResult: { data: null, error: { message: "AIF_RECORD_PROGRAM" } } }, { rpcThrows: true }]) {
    admin(opt);
    globalThis.__publish = async () => ({ mediaId: "m3", permalink: "p" });
    const errs = [];
    const realErr = console.error;
    console.error = (...a) => errs.push(a.join(" "));
    try {
      const s = sessionDb(URLS);
      const out = await publishPost(params(s.db));
      assert.deepEqual(out, { success: true });
      assert.equal(s.updates.at(-1).status, "published");
      assert.ok(errs.some((e) => e.includes("recordPostedInstaUrls")));
    } finally { console.error = realErr; }
  }
});
