// 레퍼런스 체험 버튼 판정 — 에드워드 관리자 「처리할 일」 바로 열기 (Claude-dev CC-REF-01, 2026-12-14 주인님 B안)
// 실행: node --test lib/references/demoButton.test.mjs
// 공용 권한 판정(checkProgramAccess)은 모의 모듈로 바꿔 끼우고, 프로필 is_admin 조회만 흉내 낸다.
import assert from "node:assert/strict";
import { register } from "node:module";
import test from "node:test";
import { fileURLToPath } from "node:url";

const accessMock = "data:text/javascript," + encodeURIComponent(
  "export async function checkProgramAccess(_s, _u, slug) { return { allowed: (globalThis.__allowedSlugs ?? new Set()).has(slug) }; }",
);
register(new URL("../../tests/ts-loader.mjs", import.meta.url), {
  data: { root: fileURLToPath(new URL("../../", import.meta.url)), aliases: { "@/lib/access/checkProgramAccess": accessMock } },
});

const { canShowDemoButtons } = await import("./demoButton.ts");
const { EDWARD_DEMO_PROGRAM_SLUG, SHINHWA_DEMO_PROGRAM_SLUG, DREAM_DEMO_PROGRAM_SLUG } = await import("./demoAccess.ts");

function fakeSupabase({ userId = "u1", isAdmin = false, profileError = null, profileThrows = false } = {}) {
  const calls = { profiles: 0 };
  return {
    calls,
    auth: { getUser: async () => ({ data: { user: userId ? { id: userId } : null } }) },
    rpc: async () => ({ data: false, error: null }),
    from(table) {
      assert.equal(table, "profiles");
      calls.profiles += 1;
      return {
        select(cols) { assert.equal(cols, "is_admin"); return this; },
        eq(col, value) { assert.equal(col, "id"); assert.equal(value, userId); return this; },
        async maybeSingle() {
          if (profileThrows) throw new Error("timeout");
          return profileError ? { data: null, error: profileError } : { data: { is_admin: isAdmin }, error: null };
        },
      };
    },
  };
}

const ALL = new Set([SHINHWA_DEMO_PROGRAM_SLUG, DREAM_DEMO_PROGRAM_SLUG, EDWARD_DEMO_PROGRAM_SLUG]);

test("관리자 + 에드워드 권한 → edwardAdmin true (버튼이 처리할 일로)", async () => {
  globalThis.__allowedSlugs = ALL;
  const result = await canShowDemoButtons(fakeSupabase({ isAdmin: true }));
  assert.deepEqual(result, { shinhwa: true, dream: true, edward: true, edwardAdmin: true });
});

test("관리자가 아닌 체험 회원 → edwardAdmin false (공개 홈 그대로)", async () => {
  globalThis.__allowedSlugs = ALL;
  assert.deepEqual(await canShowDemoButtons(fakeSupabase({ isAdmin: false })), { shinhwa: true, dream: true, edward: true, edwardAdmin: false });
});

test("에드워드 권한이 없으면 관리자여도 프로필을 읽지 않고 false", async () => {
  globalThis.__allowedSlugs = new Set([SHINHWA_DEMO_PROGRAM_SLUG]);
  const supabase = fakeSupabase({ isAdmin: true });
  assert.deepEqual(await canShowDemoButtons(supabase), { shinhwa: true, dream: false, edward: false, edwardAdmin: false });
  assert.equal(supabase.calls.profiles, 0);
});

test("프로필 조회 오류·예외 → edwardAdmin false, 다른 버튼은 그대로", async () => {
  globalThis.__allowedSlugs = ALL;
  assert.equal((await canShowDemoButtons(fakeSupabase({ isAdmin: true, profileError: { message: "x" } }))).edwardAdmin, false);
  const thrown = await canShowDemoButtons(fakeSupabase({ isAdmin: true, profileThrows: true }));
  assert.deepEqual(thrown, { shinhwa: true, dream: true, edward: true, edwardAdmin: false });
});

test("is_admin이 true가 아닌 값이면 false", async () => {
  globalThis.__allowedSlugs = ALL;
  assert.equal((await canShowDemoButtons(fakeSupabase({ isAdmin: "true" }))).edwardAdmin, false);
});

test("비로그인 → 모두 false", async () => {
  globalThis.__allowedSlugs = ALL;
  assert.deepEqual(await canShowDemoButtons(fakeSupabase({ userId: null })), { shinhwa: false, dream: false, edward: false, edwardAdmin: false });
});
