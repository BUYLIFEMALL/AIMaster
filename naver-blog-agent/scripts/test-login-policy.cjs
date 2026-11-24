// 2026-11-24 (CC-BLOG-01): 공통 로그인 정책 두 가지(docs/HANDOFF_20261113_LOGIN_POLICY_ROLLOUT.md 2-1·2-2) —
// 로그아웃은 이 기기만(scope local), 서버가 대신 로그인할 때 브라우저 기기 정보(User-Agent)를 Supabase에 넘긴다.
const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const read = (rel) => fs.readFileSync(path.join(__dirname, "..", rel), "utf8");

test("sign out ends only this device's session", () => {
  const auth = read("src/lib/actions/auth.ts");
  assert.match(auth, /auth\.signOut\(\{ scope: "local" \}\)/);
  assert.doesNotMatch(auth, /auth\.signOut\(\)/);
});

test("server Supabase client forwards the browser User-Agent", () => {
  const server = read("src/lib/supabase/server.ts");
  assert.match(server, /global: \{ headers: \{ "User-Agent": headerStore\.get\("user-agent"\) \?\? "" \} \}/);
});
