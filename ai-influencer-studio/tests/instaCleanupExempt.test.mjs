// 인스타 게시 기록 30일 정리 — 관리자·시험 계정(profiles.retention_exempt) 제외 시험.
// 2026-11-23, CC-SNS-01, 주인님 「관리자,테스트 계정은 데이터 저장 30일 규칙 예외로 만들어」.
// 공용 기준 insta-posting(기준 ai-webtoon-studio)의 사본을 그대로 불러 가짜 DB로 확인한다. 실제 DB·저장소 0.
// ★ 이 시험으로 알 수 없는 것: 운영 DB에서 실제로 지워지는 행 수.
import test from "node:test";
import assert from "node:assert/strict";
import { register } from "node:module";

const SRC = new URL("../src/", import.meta.url).href;
const stub = (code) => "data:text/javascript," + encodeURIComponent(code);
const STUBS = {
  "@/lib/access": stub("export const THIS_PROGRAM_SLUG = 'ai-influencer-studio'; export const checkProgramAccessApi = () => ({});"),
  "@/lib/programAccess": stub("export const checkProgramAccess = () => ({ allowed: true });"),
  "@/lib/memberIntegrations": stub("export const getMemberAccount = () => null;"),
  "@/lib/supabase/admin": stub("export const createAdminClient = () => globalThis.__db;"),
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

const EXEMPT = "11111111-1111-4111-8111-111111111111";
const NORMAL = "22222222-2222-4222-8222-222222222222";

/** 가짜 DB: 표마다 행을 두고 select·필터·delete·update를 흉내 낸다 */
function fakeDb({ posts, profiles, profilesError = null }) {
  const removed = [];
  const deleted = [];
  const db = {
    storage: { from: () => ({ remove: async (paths) => { removed.push(...paths); return {}; } }) },
    from(table) {
      const q = { table, op: "select", filters: [] };
      const run = () => {
        if (table === "profiles") {
          if (profilesError) return { data: null, error: profilesError };
          return { data: profiles.filter((r) => q.filters.every((f) => f(r))).map((r) => ({ id: r.id, retention_exempt: r.retention_exempt })), error: null };
        }
        const rows = posts.filter((r) => q.filters.every((f) => f(r)));
        if (q.op === "delete") { deleted.push(...rows.map((r) => r.id)); return { data: null, error: null }; }
        if (q.op === "update") return { data: [], error: null };
        return { data: rows, error: null };
      };
      const b = {
        select: () => b,
        delete: () => { q.op = "delete"; return b; },
        update: () => { q.op = "update"; return b; },
        eq: (k, v) => { q.filters.push((r) => r[k] === v); return b; },
        lt: (k, v) => { q.filters.push((r) => r[k] < v); return b; },
        in: (k, vs) => { q.filters.push((r) => vs.includes(r[k])); return b; },
        not: (k, op, v) => { const ids = String(v).replace(/[()]/g, "").split(","); q.filters.push((r) => !ids.includes(r[k])); return b; },
        order: () => b,
        limit: () => b,
        then: (res, rej) => Promise.resolve(run()).then(res, rej),
      };
      return b;
    },
  };
  return { db, removed, deleted };
}

const old = new Date(Date.now() - 40 * 86400_000).toISOString();
const posts = [
  { id: "p-exempt", user_id: EXEMPT, created_at: old, image_paths: ["a/1.jpg"], status: "published" },
  { id: "p-normal", user_id: NORMAL, created_at: old, image_paths: ["b/1.jpg"], status: "published" },
];
const profiles = [{ id: EXEMPT, retention_exempt: true }, { id: NORMAL, retention_exempt: false }];

test("30일 지난 기록 중 관리자·시험 계정(예외 회원) 것은 지우지 않는다", async () => {
  const f = fakeDb({ posts, profiles });
  globalThis.__db = f.db;
  const out = await P.cleanupOldPosts();
  assert.deepEqual(f.deleted, ["p-normal"]);
  assert.deepEqual(f.removed, ["b/1.jpg"]);
  assert.equal(out.deleted, 1);
});

test("예외 회원 목록을 읽지 못하면 아무 기록도 지우지 않는다", async () => {
  const f = fakeDb({ posts, profiles, profilesError: { message: "x" } });
  globalThis.__db = f.db;
  const out = await P.cleanupOldPosts();
  assert.deepEqual(f.deleted, []);
  assert.deepEqual(f.removed, []);
  assert.equal(out.deleted, 0);
});
