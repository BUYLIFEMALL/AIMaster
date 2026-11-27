import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import test from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import ts from "typescript";
import * as archive from "../src/lib/music/renderArchive.ts";
import * as storageQuota from "../src/lib/storage/storageQuota.ts";

const require = createRequire(import.meta.url);
const userId = "526da72d-0000-4000-8000-000000000001";
const id = "11111111-2222-4333-8444-555555555555";
const path = archive.renderPath(userId, id);
const bytes = archive.MAX_RENDER_BYTES;
const upgradeUrl = "https://www.buylife.xyz/storage";

function loadModule(file, mocks) {
  const url = new URL(file, import.meta.url);
  const { outputText } = ts.transpileModule(readFileSync(url, "utf8"), {
    fileName: url.pathname,
    compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX, target: ts.ScriptTarget.ES2022 },
  });
  const module = { exports: {} };
  const localRequire = (name) => Object.hasOwn(mocks, name) ? mocks[name] : require(name);
  new Function("require", "module", "exports", outputText)(localRequire, module, module.exports);
  return module.exports;
}

function loadRenders({ quota = { allowed: true, used_bytes: 0, quota_bytes: 500 * 1024 * 1024 }, row, files, storageError } = {}) {
  const calls = [];
  const admin = {
    from(table) {
      assert.equal(table, "mvs_renders");
      let selected;
      let update;
      const filters = {};
      const query = {
        select(columns) { selected = columns; return this; },
        eq(column, value) { filters[column] = value; return this; },
        lt() { return this; },
        insert(record) { calls.push(["insert", record]); return Promise.resolve({}); },
        update(values) { update = values; return this; },
        maybeSingle() {
          calls.push(["lookup", filters]);
          return Promise.resolve({ data: row, error: null });
        },
        then(resolve) {
          if (update) calls.push(["update", update, filters]);
          return Promise.resolve(selected === "id" ? { count: 0 } : { data: [] }).then(resolve);
        },
      };
      return query;
    },
    async rpc(name, args) {
      calls.push(["rpc", name, args]);
      return { data: [quota], error: null };
    },
    storage: {
      from(bucket) {
        assert.equal(bucket, archive.RENDER_BUCKET);
        return {
          async createSignedUploadUrl(...args) {
            calls.push(["signedUpload", ...args]);
            return { data: { token: "mock-token" } };
          },
          async list(dir, options) {
            assert.equal(dir, `${userId}/renders`);
            assert.equal(options.search, `${id}.mp4`);
            calls.push(["list"]);
            return { data: files, error: storageError };
          },
        };
      },
    },
  };
  const renders = loadModule("../src/lib/music/renders.ts", {
    "server-only": {},
    "@/lib/supabase/admin": { createAdminClient: () => admin },
    "@/lib/storage/storageQuota": storageQuota,
    "./renderArchive": archive,
  });
  return { renders, calls };
}

test("50.5MB와 300MB 완성본은 바이트를 확인한 뒤 본인 경로에 서명 업로드를 연다", async () => {
  for (const size of [52_953_088, bytes]) {
    const { renders, calls } = loadRenders();
    const result = await renders.startRender(userId, { bytes: size });
    assert.equal(result.path, archive.renderPath(userId, result.id));
    assert.equal(result.bucket, archive.RENDER_BUCKET);
    assert.deepEqual(calls, [
      ["rpc", "member_storage_check", { uid: userId, add_bytes: size }],
      ["insert", {
        id: result.id, user_id: userId, title: "뮤직비디오", song_title: null,
        output_path: result.path, output_bytes: size, duration_s: null, width: null, height: null,
      }],
      ["signedUpload", result.path],
    ]);
  }
});

test("300MB보다 1바이트 크면 서명 업로드를 열지 않는다", async () => {
  const { renders, calls } = loadRenders();
  await assert.rejects(renders.startRender(userId, { bytes: bytes + 1 }), { status: 400, message: /300MB/ });
  assert.deepEqual(calls, []);
});

test("일반 회원 총량 초과는 API에서 거절하고 보관 행과 업로드 주소를 만들지 않는다", async () => {
  const { renders, calls } = loadRenders({
    quota: { allowed: false, used_bytes: 250 * 1024 * 1024, quota_bytes: 500 * 1024 * 1024, message: "저장공간이 가득 찼습니다." },
  });
  const { POST } = loadModule("../src/app/api/music/renders/route.ts", {
    "@/lib/apiGuard": { authorize: async () => ({ ok: true, auth: { user: { id: userId } } }), rec: (value) => value },
    "@/lib/music/renders": renders,
    "@/lib/storage/storageQuota": storageQuota,
  });
  const response = await POST(new Request("https://example.test/api/music/renders", { method: "POST", body: JSON.stringify({ bytes }) }));
  assert.equal(response.status, 403);
  assert.deepEqual(await response.json(), { error: "저장공간이 가득 찼습니다.", code: "STORAGE_FULL", upgradeUrl });
  assert.deepEqual(calls, [["rpc", "member_storage_check", { uid: userId, add_bytes: bytes }]]);
});

test("비로그인 상태에서는 목록과 저장 API 모두 데이터에 접근하지 않는다", async () => {
  const { GET, POST } = loadModule("../src/app/api/music/renders/route.ts", {
    "@/lib/apiGuard": { authorize: async () => ({ ok: false, response: new Response(null, { status: 401 }) }) },
    "@/lib/music/renders": {},
    "@/lib/storage/storageQuota": storageQuota,
  });
  assert.equal((await GET()).status, 401);
  assert.equal((await POST(new Request("https://example.test/api/music/renders", { method: "POST" }))).status, 401);
});

test("관리자·시험 계정의 공용 총량 무제한 판정을 그대로 따른다", async () => {
  for (const account of [userId, "526da72d-0000-4000-8000-000000000002"]) {
    const { renders, calls } = loadRenders({ quota: { allowed: true, used_bytes: 2 * 1024 ** 3, quota_bytes: null } });
    const result = await renders.startRender(account, { bytes });
    assert.equal(result.path, archive.renderPath(account, result.id));
    assert.deepEqual(calls[0], ["rpc", "member_storage_check", { uid: account, add_bytes: bytes }]);
    assert.equal(calls.at(-1)[0], "signedUpload");
  }
});

test("완료는 소유자 행에서 300MB 실제 파일 크기를 확인하고 재요청에도 성공한다", async () => {
  const row = { output_path: path, output_bytes: bytes, uploaded: false };
  const { renders, calls } = loadRenders({ row, files: [{ name: `${id}.mp4`, metadata: { size: bytes } }] });
  await renders.finishRender(userId, id);
  assert.deepEqual(calls, [
    ["lookup", { id, user_id: userId }],
    ["list"],
    ["update", { uploaded: true }, { id, user_id: userId }],
  ]);

  const retry = loadRenders({ row: { ...row, uploaded: true } });
  await retry.renders.finishRender(userId, id);
  assert.deepEqual(retry.calls, [["lookup", { id, user_id: userId }]]);
});

test("실제 파일의 크기가 승인과 다르거나 확인할 수 없으면 보관 완료 처리하지 않는다", async () => {
  const row = { output_path: path, output_bytes: bytes, uploaded: false };
  for (const fixture of [
    { files: [{ name: `${id}.mp4`, metadata: { size: bytes + 1 } }], status: 409 },
    { files: [{ name: `${id}.mp4`, metadata: {} }], status: 409 },
    { files: [], status: 409 },
    { storageError: { message: "mock outage" }, status: 500 },
  ]) {
    const { renders, calls } = loadRenders({ row, ...fixture });
    await assert.rejects(renders.finishRender(userId, id), { status: fixture.status });
    assert.deepEqual(calls.map(([name]) => name), ["lookup", "list"]);
  }
});

test("작업 메뉴의 보관함 링크가 활성화되고 별도 화면에 공용 목록이 표시된다", () => {
  const { Sidebar } = loadModule("../src/components/layout/Sidebar.tsx", {
    "next/link": { default: (props) => createElement("a", props) },
    "next/navigation": { usePathname: () => "/archive" },
    "@/lib/version": { APP_NAME: "뮤직비디오 자동화", APP_VERSION: "v1.32" },
  });
  const sidebar = renderToStaticMarkup(createElement(Sidebar));
  assert.match(sidebar, /href="\/archive" aria-current="page"[^>]*>.*?<span>보관함<\/span>/);
  assert.ok(sidebar.indexOf("장면 영상 제작") < sidebar.indexOf('href="/archive"'));
  assert.ok(sidebar.indexOf('href="/archive"') < sidebar.indexOf("API키등록"));

  const component = loadModule("../src/components/studio/RenderArchive.tsx", {
    "@/lib/music/renderArchive": archive,
    "@/components/studio/ui": { BTN_GHOST: "" },
  });
  const { default: Page } = loadModule("../src/app/(dashboard)/archive/page.tsx", {
    "@/components/studio/RenderArchive": component,
  });
  const page = renderToStaticMarkup(createElement(Page));
  assert.match(page, /<h1[^>]*>.*보관함<\/h1>/);
  assert.match(page, /불러오는 중/);
});

// 2026-11-27 Claude-video(CC-MOVIE-01) MVS-ARCHIVE-DELETE-DB-ERROR — 보관 삭제의 조회·행 삭제 DB 오류를 성공으로 숨기지 않는다.
// 실제 저장소·DB 없음(모의). 「없는 파일 remove가 오류 없이 통과」는 Supabase Storage 동작을 모의로 가정한 것이라 실제 저장소로는 미검증.
const RAW_DB = "SYNTHETIC_DB_ERROR_DO_NOT_LEAK";
function loadDelete({ row = { output_path: path }, lookupError = null, removeError = null, deleteErrors = [null] } = {}) {
  const calls = [];
  let deletes = 0;
  const admin = {
    from(table) {
      assert.equal(table, "mvs_renders");
      const filters = {};
      let deleting = false;
      const query = {
        select() { return this; },
        delete() { deleting = true; return this; },
        eq(column, value) { filters[column] = value; return this; },
        maybeSingle() {
          calls.push(["lookup", { ...filters }]);
          return Promise.resolve(lookupError ? { data: null, error: { message: RAW_DB } } : { data: row, error: null });
        },
        then(resolve, reject) {
          if (!deleting) return Promise.resolve({ data: [] }).then(resolve, reject);
          calls.push(["delete", { ...filters }]);
          const err = deleteErrors[Math.min(deletes++, deleteErrors.length - 1)];
          return Promise.resolve({ error: err ? { message: RAW_DB } : null }).then(resolve, reject);
        },
      };
      return query;
    },
    storage: {
      from(bucket) {
        assert.equal(bucket, archive.RENDER_BUCKET);
        return {
          async remove(paths) {
            calls.push(["remove", paths]);
            return removeError ? { data: null, error: { message: RAW_DB } } : { data: [], error: null };
          },
        };
      },
    },
  };
  const renders = loadModule("../src/lib/music/renders.ts", {
    "server-only": {},
    "@/lib/supabase/admin": { createAdminClient: () => admin },
    "@/lib/storage/storageQuota": storageQuota,
    "./renderArchive": archive,
  });
  return { renders, calls };
}
async function rejectsWith(promise, status, pattern) {
  let caught;
  try { await promise; } catch (err) { caught = err; }
  assert.ok(caught, "예외가 나야 한다");
  assert.equal(caught.status, status);
  if (pattern) assert.match(caught.message, pattern);
  assert.ok(!String(caught.message).includes(RAW_DB), "DB 오류 원문을 싣지 않는다");
  return caught;
}

test("보관 삭제 정상: 본인 행 조회 → 파일 1회 → 본인 조건 행 삭제 1회", async () => {
  const { renders, calls } = loadDelete();
  await renders.deleteRender(userId, id);
  assert.deepEqual(calls, [
    ["lookup", { id, user_id: userId }],
    ["remove", [path]],
    ["delete", { id, user_id: userId }],
  ]);
});

test("보관 삭제: 저장소 오류는 500이고 행 삭제를 시도하지 않는다", async () => {
  const { renders, calls } = loadDelete({ removeError: true });
  await rejectsWith(renders.deleteRender(userId, id), 500, /파일을 지우지 못했습니다/);
  assert.equal(calls.filter((c) => c[0] === "delete").length, 0);
});

test("보관 삭제: 없는 행은 404이고 파일·행을 건드리지 않는다", async () => {
  const { renders, calls } = loadDelete({ row: null });
  await rejectsWith(renders.deleteRender(userId, id), 404);
  assert.deepEqual(calls.map((c) => c[0]), ["lookup"]);
});

test("보관 삭제: 조회 DB 오류는 404가 아니라 500이며 파일·행을 건드리지 않는다", async () => {
  const { renders, calls } = loadDelete({ lookupError: true });
  await rejectsWith(renders.deleteRender(userId, id), 500, /지우지 못했습니다/);
  assert.deepEqual(calls.map((c) => c[0]), ["lookup"]);
});

test("보관 삭제: 행 삭제 DB 오류는 성공으로 숨기지 않고 500", async () => {
  const { renders } = loadDelete({ deleteErrors: [true] });
  await rejectsWith(renders.deleteRender(userId, id), 500, /보관 기록을 지우지 못했습니다/);
});

test("보관 삭제: 행 삭제 실패 뒤 같은 요청을 다시 보내면 회복된다(모의: 없는 파일 remove는 오류 없음)", async () => {
  const { renders, calls } = loadDelete({ deleteErrors: [true, null] });
  await rejectsWith(renders.deleteRender(userId, id), 500);
  await renders.deleteRender(userId, id);
  assert.deepEqual(calls.map((c) => c[0]), ["lookup", "remove", "delete", "lookup", "remove", "delete"]);
});

test("보관 삭제 API: DB 오류면 ok:true 없이 500, 정상이면 200 ok:true, 없음 404", async () => {
  const json = (body, init = {}) => ({ status: init.status ?? 200, body });
  for (const [mode, status, ok] of [["db", 500, false], ["ok", 200, true], ["missing", 404, false]]) {
    const { renders } = loadDelete(mode === "db" ? { deleteErrors: [true] } : mode === "missing" ? { row: null } : {});
    const route = loadModule("../src/app/api/music/renders/[id]/route.ts", {
      "next/server": { NextResponse: { json } },
      "@/lib/apiGuard": { authorize: async () => ({ ok: true, auth: { user: { id: userId } } }), errorJson: (error, s) => json({ error }, { status: s }) },
      "@/lib/music/renders": renders,
      "@/lib/music/renderArchive": archive,
    });
    const res = await route.DELETE(new Request("http://x"), { params: Promise.resolve({ id }) });
    assert.equal(res.status, status, mode);
    assert.equal(res.body.ok === true, ok, mode);
    assert.ok(!JSON.stringify(res.body).includes(RAW_DB), mode);
  }
});
