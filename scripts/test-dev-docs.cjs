const assert = require("node:assert/strict");
const { createHash } = require("node:crypto");
const { readFileSync } = require("node:fs");
const path = require("node:path");
const { test } = require("node:test");
const ts = require("typescript");

function load(relativePath, mocks = {}) {
  const filename = path.resolve(__dirname, "..", relativePath);
  const { outputText } = ts.transpileModule(readFileSync(filename, "utf8"), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  });
  const module = { exports: {} };
  new Function("require", "module", "exports", outputText)(
    (name) => Object.hasOwn(mocks, name) ? mocks[name] : require(name),
    module,
    module.exports,
  );
  return module.exports;
}

const requests = load("lib/devDocs/requests.ts");

function serviceWithRows(rows, { missingColumns = false, failOpen = false } = {}) {
  return {
    from(table) {
      assert.equal(table, "admin_dev_requests");
      return {
        select(columns) {
          let filtered = rows;
          const ordering = [];
          const query = {
            order(key, { ascending = true } = {}) { ordering.push([key, ascending]); return query; },
            eq(key, value) { filtered = filtered.filter((row) => row[key] === value); return query; },
            neq(key, value) { filtered = filtered.filter((row) => row[key] !== value); return query; },
            gt(key, value) { filtered = filtered.filter((row) => row[key] > value); return query; },
            limit(size) { query.size = size; return query; },
            then(resolve) {
              if (missingColumns && columns.includes("category")) return resolve({ data: null, error: { code: "42703" } });
              if (failOpen && filtered.some((row) => row.status === "open")) return resolve({ data: null, error: { code: "NETWORK" } });
              const sorted = [...filtered].sort((a, b) => {
                for (const [key, ascending] of ordering) {
                  const diff = a[key].localeCompare(b[key]);
                  if (diff) return ascending ? diff : -diff;
                }
                return 0;
              });
              return resolve({ data: sorted.slice(0, query.size), error: null });
            },
          };
          return query;
        },
      };
    },
  };
}

test("all open requests survive 350 newer results and more than one pending page", async () => {
  const pending = Array.from({ length: 145 }, (_, i) => ({ id: `open-${String(i).padStart(3, "0")}`, status: "open", created_at: "2026-10-01T00:00:00.000Z" }));
  const history = Array.from({ length: 350 }, (_, i) => ({ id: `result-${String(i).padStart(3, "0")}`, status: "applied", created_at: "2026-11-01T00:00:00.000Z" }));
  const { data, error } = await requests.loadDevRequests(serviceWithRows([...pending, ...history]));
  assert.equal(error, null);
  assert.equal(data.length, 445);
  assert.equal(data.filter((row) => row.status === "open").length, 145);
  assert.equal(new Set(data.map((row) => row.id)).size, data.length);
  assert.ok(data.some(({ id }) => id === "open-000"));
  assert.equal(data[145].id, "result-349");
});

test("the request reader can use the original columns", async () => {
  const rows = [{ id: "old", status: "open", created_at: "2026-10-01T00:00:00.000Z" }];
  assert.deepEqual(await requests.loadDevRequests(serviceWithRows(rows, { missingColumns: true })), { data: rows, error: null });
});

test("a failed open-request read is distinguishable from an empty list", async () => {
  const rows = [{ id: "old", status: "open", created_at: "2026-10-01T00:00:00.000Z" }];
  assert.deepEqual(await requests.loadDevRequests(serviceWithRows(rows, { failOpen: true })), { data: null, error: { code: "NETWORK" } });
});

const contentHash = (str) => createHash("sha256").update(str.replace(/\r\n/g, "\n")).digest("hex");

function postRoute({ base, allowed = true }) {
  const writes = [];
  const { POST } = load("app/api/admin/dev-docs/requests/route.ts", {
    "next/server": { NextResponse: { json: (body, options) => ({ body, status: options?.status ?? 200 }) } },
    "@/lib/supabase/server": {
      createServiceClient: () => ({ from: () => ({
        insert: (row) => {
          writes.push(row);
          return { select: () => ({ single: async () => ({ data: row, error: null }) }) };
        },
      }) }),
    },
    "@/lib/devDocs/admin": { contentHash, requireAdmin: async () => allowed ? { userId: "admin" } : { error: "인증 필요", status: 401 } },
    "@/lib/devDocs/github": { fetchRepoText: async () => base, isAllowedDocPath: () => true },
    "@/lib/devDocs/requests": requests,
  });
  return { writes, post: (fields) => POST({ json: async () => ({ kind: "doc_edit", target_path: "docs/test.md", ...fields }) }) };
}

test("changes published while editing cause a conflict without an insert", async () => {
  const { post, writes } = postRoute({ base: "new original" });
  assert.equal((await post({ base_hash: contentHash("old original"), proposed_content: "my edit" })).status, 409);
  assert.equal(writes.length, 0);
});

test("a matching edit saves the server-verified base for the CLI merge", async () => {
  const { post, writes } = postRoute({ base: "original\r\n" });
  const baseHash = contentHash("original\n");
  assert.equal((await post({ base_hash: baseHash, proposed_content: "my edit" })).status, 200);
  assert.equal(writes[0].base_content, "original\r\n");
  assert.equal(writes[0].base_hash, baseHash);
});

test("missing base, oversized UTF-8 and unmanaged login all reject the edit", async () => {
  const { post, writes } = postRoute({ base: "original" });
  assert.equal((await post({ proposed_content: "my edit" })).status, 400);
  assert.equal((await post({ base_hash: contentHash("original"), proposed_content: "한".repeat(140000) })).status, 400);
  assert.equal(writes.length, 0);
  const denied = postRoute({ base: "original", allowed: false });
  assert.equal((await denied.post({ base_hash: contentHash("original"), proposed_content: "my edit" })).status, 401);
  assert.equal(denied.writes.length, 0);
});
