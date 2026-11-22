import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import ts from "typescript";

// 키워드 조회 API 2개가 다른 API와 같은 authorize()를 먼저 거치는지 실제 route 코드로 확인(외부 호출 0).
function load(name, gate) {
  const calls = { fetch: 0 };
  const json = (body, init) => ({ status: init?.status ?? 200, body });
  const modules = {
    "next/server": { NextResponse: { json } },
    "@/lib/apiAccess": { authorize: async () => gate },
  };
  const fakeFetch = async () => {
    calls.fetch += 1;
    return { ok: false };
  };
  const source = readFileSync(new URL(`../src/app/api/keywords/${name}/route.ts`, import.meta.url), "utf8");
  const code = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText;
  const exported = {};
  new Function("exports", "require", "fetch", code)(exported, (id) => modules[id] ?? assert.fail(`모르는 import: ${id}`), fakeFetch);
  return { route: exported, calls };
}

const request = { url: "https://example.com/api?query=test" };

for (const name of ["autocomplete", "news"]) {
  test(`keywords/${name}: denied member gets the gate response and nothing is fetched`, async () => {
    for (const status of [401, 403]) {
      const denied = { status };
      const { route, calls } = load(name, { ok: false, response: denied });
      assert.equal(await route.GET(request), denied);
      assert.equal(calls.fetch, 0);
    }
  });

  test(`keywords/${name}: allowed member still reaches the lookup`, async () => {
    const { route, calls } = load(name, { ok: true, userId: "member" });
    assert.equal((await route.GET(request)).status, 200);
    assert.equal(calls.fetch, 1);
  });

  test(`keywords/${name}: access result is never cached`, () => {
    const { route } = load(name, { ok: true, userId: "member" });
    assert.equal(route.dynamic, "force-dynamic");
    assert.equal(route.fetchCache, "force-no-store");
  });
}
