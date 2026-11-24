// 2026-11-24 (CC-BLOG-01): 공통 로그인 정책 두 가지(docs/HANDOFF_20261113_LOGIN_POLICY_ROLLOUT.md 2-1·2-2) —
// 로그아웃은 이 기기만(scope local), 서버가 대신 로그인할 때 브라우저 기기 정보(User-Agent)를 Supabase에 넘긴다.
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const read = (rel) => fs.readFileSync(path.join(root, rel), "utf8");

test("sign out ends only this device's session", () => {
  const src = read("src/app/api/auth/logout/route.ts");
  assert.match(src, /auth\.signOut\(\{ scope: "local" \}\)/);
  assert.doesNotMatch(src, /auth\.signOut\(\)/);
});

test("server Supabase client forwards the browser User-Agent", () => {
  const server = read("src/lib/supabase/server.ts");
  assert.match(server, /global: \{ headers: \{ "User-Agent": headerStore\.get\("user-agent"\) \?\? "" \} \}/);
});
