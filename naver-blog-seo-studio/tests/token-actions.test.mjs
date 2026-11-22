import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import ts from "typescript";

// 확장 연결 코드 서버 액션이 공통 판정을 먼저 거치는지(실제 코드, 가짜 DB, 외부 호출 0).
function load(access) {
  const writes = [];
  const query = (change) => {
    const filters = [];
    writes.push({ change, filters });
    const q = {
      eq(key, value) { filters.push([key, value]); return q; },
      is: () => q,
      like: () => q,
      neq: () => q,
      or: () => q,
      select: () => q,
      single: async () => ({ data: { id: "token-1", created_at: "2026-11-23T00:00:00.000Z" }, error: null }),
      then: (resolve) => resolve({ error: null }),
    };
    return q;
  };
  const modules = {
    "@/lib/access": { checkProgramAccessApi: async () => access },
    "@/lib/supabase/service": { createServiceClient: () => ({ from: () => ({ insert: query, update: query }) }) },
    // 로그인만 된 회원
    "@/lib/supabase/server": { createClient: async () => ({ auth: { getUser: async () => ({ data: { user: { id: "member-1" } } }) } }) },
  };
  const real = createRequire(import.meta.url);
  const source = readFileSync(new URL("../lib/tokenActions.ts", import.meta.url), "utf8");
  const code = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, esModuleInterop: true } }).outputText;
  const actions = {};
  new Function("exports", "require", code)(actions, (id) => modules[id] ?? real(id));
  return { actions, writes };
}

const CALLS = [["createExtensionToken", "내 확장"], ["retireStaleAutoTokens", "token-1"], ["revokeExtensionToken", "token-1"]];

for (const [name, argument] of CALLS) {
  test(`${name}: a denied member gets the access error and writes nothing`, async () => {
    const { actions, writes } = load({ allowed: false, status: 403, error: "이 프로그램의 이용 권한이 없습니다." });
    assert.deepEqual(await actions[name](argument), { error: "이 프로그램의 이용 권한이 없습니다." });
    assert.equal(writes.length, 0);
  });

  test(`${name}: an allowed member writes only their own row`, async () => {
    const { actions, writes } = load({ allowed: true, user: { id: "member-1" } });
    const result = await actions[name](argument);
    assert.ok(!("error" in result));
    assert.equal(writes.length, 1);
    const owner = writes[0].change.user_id ?? writes[0].filters.find(([key]) => key === "user_id")?.[1];
    assert.equal(owner, "member-1");
  });
}
