// 캐릭터 저장 R1 — AIF_PERSONA_STORE off/read/v2 모드 라우트 시험(2026-11-30, CC-SNS-01, Master msg_388633d9e980).
// read: 새 표+구형 합쳐 읽기, 쓰기는 구형, 새 표에 행이 있는 항목의 수정·삭제는 거부. v2→read 롤백 때 v2에서 만든 항목이 목록·상세에 남는다.
// 실제 versioned.ts(합치기·한 건 보기)를 쓰고 DB·저장소·구형 store만 가짜. 실제 DB·저장소 0.
import test from "node:test";
import assert from "node:assert/strict";
import { register } from "node:module";

const SRC = new URL("../src/", import.meta.url).href;
const stub = (code) => "data:text/javascript," + encodeURIComponent(code);
const STUBS = {
  "next/server": stub("export const NextResponse = { json: (body, init) => ({ body, status: init?.status ?? 200 }) };"),
  "@/lib/access": stub("export const checkProgramAccessApi = async () => ({ allowed: true, user: { id: globalThis.__uid } });"),
  "@/lib/historyStore": stub("export const BUCKET = 'aif-history';"),
  "@/lib/referenceImage": stub("export const JSON_BODY_MAX_BYTES = 1e6; export const readJsonBodyLimited = async (req) => ({ ok: true, value: await req.json() });"),
  "@/lib/storage/storageQuota": stub("export const checkStorageQuota = async () => ({ allowed: true, message: null });"),
  "@/lib/supabase/admin": stub("export const createAdminClient = () => globalThis.__admin;"),
  "@/lib/library/store": stub(`
    const log = (...a) => globalThis.__legacy.push(a);
    export const listLibrary = async () => { log('list'); return { status: 200, body: { items: globalThis.__legacyItems } }; };
    export const getLibraryItem = async (_d, id) => { log('get', id); const it = globalThis.__legacyItems.find((i) => i.id === id); return it ? { status: 200, body: { item: it, image: null } } : { status: 404, body: { error: 'x' } }; };
    export const saveLibrary = async (_d, body) => { log('save', body?.id ?? null); return { status: 200, body: { ok: true, item: { id: body?.id ?? 'new-legacy' } } }; };
    export const deleteLibrary = async (_d, id) => { log('delete', id); return { status: 200, body: { ok: true } }; };`),
};
register(stub(`
const SRC = ${JSON.stringify(SRC)}; const STUBS = ${JSON.stringify(STUBS)};
export async function resolve(s, c, n) {
  if (STUBS[s]) return { url: STUBS[s], shortCircuit: true };
  if (s === "server-only") return { url: "data:text/javascript,", shortCircuit: true };
  if (s.startsWith("@/")) return n(SRC + s.slice(2) + ".ts", c);
  try { return await n(s, c); } catch (e) { if (s.startsWith(".") && !/\\.[a-z]+$/.test(s)) return n(s + ".ts", c); throw e; }
}`));

const route = await import("../src/app/api/library/route.ts");

const USER = "77777777-7777-4777-8777-777777777777";
const V2_ID = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa"; // v2에서 만든 항목(새 표 행)
const OLD_ID = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb"; // 구형만 있는 항목
const DUP_ID = "cccccccc-cccc-4ccc-8ccc-cccccccccccc"; // 새 표에도 있는 구형 사본(숨겨져야 함)

/** 새 표 행·저장소·RPC를 흉내 낸다. rowsError면 aif_library_items 조회가 실패한다 */
function arrange({ rows = [], rowsError = false } = {}) {
  globalThis.__uid = USER;
  globalThis.__legacy = [];
  globalThis.__legacyItems = [
    { id: OLD_ID, kind: "persona", name: "구형 캐릭터", updatedAt: 1 },
    { id: DUP_ID, kind: "persona", name: "구형 사본", updatedAt: 2 },
  ];
  const calls = { tableReads: 0, rpc: 0 };
  const files = new Map(rows.filter((r) => r.current_json_path).map((r) => [r.current_json_path, { name: `새 표 ${r.id.slice(0, 4)}`, kind: r.kind, updatedAt: 9 }]));
  const bucket = {
    download: async (p) => files.has(p) ? { data: { text: async () => JSON.stringify(files.get(p)), arrayBuffer: async () => new ArrayBuffer(1) }, error: null } : { data: null, error: { message: "없음" } },
    createSignedUrls: async (paths) => ({ data: paths.map((p) => ({ path: p, signedUrl: `https://signed/${p}` })) }),
  };
  globalThis.__admin = {
    storage: { from: () => bucket },
    rpc: async () => { calls.rpc++; return { data: {}, error: null }; },
    from(table) {
      const f = [];
      const b = {
        select: () => b, limit: () => b,
        eq: (k, v) => { f.push((r) => r[k] === v); return b; },
        in: (k, vs) => { f.push((r) => vs.includes(r[k])); return b; },
        maybeSingle: async () => { calls.tableReads++; if (rowsError) return { data: null, error: { message: "db" } }; return { data: rows.filter((r) => f.every((x) => x(r)))[0] ?? null, error: null }; },
        then: (res, rej) => { calls.tableReads++; const out = rowsError ? { data: null, error: { message: "db" } } : { data: table === "aif_library_items" ? rows.filter((r) => f.every((x) => x(r))) : [], error: null }; return Promise.resolve(out).then(res, rej); },
      };
      return b;
    },
  };
  return calls;
}
const v2Row = { id: V2_ID, user_id: USER, kind: "persona", rev: 1, state: "active", current_json_path: `${USER}/library/persona/${V2_ID}/r1.json`, current_photo_path: null };
const dupRow = { id: DUP_ID, user_id: USER, kind: "persona", rev: 2, state: "active", current_json_path: `${USER}/library/persona/${DUP_ID}/r2.json`, current_photo_path: null };
const req = (url, body) => ({ url, json: async () => body });
const withMode = async (mode, fn) => { const saved = process.env.AIF_PERSONA_STORE; if (mode === undefined) delete process.env.AIF_PERSONA_STORE; else process.env.AIF_PERSONA_STORE = mode; try { return await fn(); } finally { if (saved === undefined) delete process.env.AIF_PERSONA_STORE; else process.env.AIF_PERSONA_STORE = saved; } };

test("personaStoreMode: v2·read만 인정, 그 밖(없음·오타·대문자)은 off", async () => {
  const { personaStoreMode, versionedEnabled } = await import("../src/lib/library/versioned.ts");
  assert.equal(personaStoreMode({ AIF_PERSONA_STORE: "v2" }), "v2");
  assert.equal(personaStoreMode({ AIF_PERSONA_STORE: "read" }), "read");
  for (const v of [undefined, "", "on", "V2", "READ", " read"]) assert.equal(personaStoreMode({ AIF_PERSONA_STORE: v }), "off", String(v));
  assert.equal(versionedEnabled({ AIF_PERSONA_STORE: "read" }), false, "read는 쓰기 새 방식 아님");
  assert.equal(versionedEnabled({ AIF_PERSONA_STORE: "v2" }), true);
});

test("off 회귀: 목록·한 건·저장·삭제 모두 구형만, 새 표 조회 0", async () => {
  await withMode(undefined, async () => {
    const calls = arrange({ rows: [v2Row] });
    assert.equal((await route.GET(req("https://x/api/library"))).status, 200);
    await route.GET(req(`https://x/api/library?id=${OLD_ID}`));
    await route.POST(req("https://x/api/library", { id: V2_ID, requestId: "r1" }));
    await route.DELETE(req(`https://x/api/library?id=${V2_ID}&requestId=r2&baseRev=1`));
    assert.equal(calls.tableReads, 0);
    assert.equal(calls.rpc, 0);
    assert.deepEqual(globalThis.__legacy.map((c) => c[0]), ["list", "get", "save", "delete"]);
  });
});

test("read 목록: v2에서 만든 항목 + 구형 항목이 함께, 새 표에 있는 구형 사본은 숨김", async () => {
  await withMode("read", async () => {
    arrange({ rows: [v2Row, dupRow] });
    const res = await route.GET(req("https://x/api/library"));
    assert.equal(res.status, 200);
    const ids = res.body.items.map((i) => i.id).sort();
    assert.deepEqual(ids, [V2_ID, OLD_ID, DUP_ID].sort());
    assert.equal(res.body.items.find((i) => i.id === DUP_ID).versioned, true, "같은 id는 새 표가 우선");
    assert.equal(res.body.items.find((i) => i.id === OLD_ID).name, "구형 캐릭터");
  });
});

test("read 상세: v2 항목은 새 표에서, 구형 항목은 구형에서", async () => {
  await withMode("read", async () => {
    arrange({ rows: [v2Row] });
    const a = await route.GET(req(`https://x/api/library?id=${V2_ID}`));
    assert.equal(a.status, 200);
    assert.equal(a.body.item.versioned, true);
    const b = await route.GET(req(`https://x/api/library?id=${OLD_ID}`));
    assert.equal(b.status, 200);
    assert.equal(b.body.item.name, "구형 캐릭터");
  });
});

test("read 저장: 새로 만들기·구형 항목 수정은 구형 저장(요청 번호가 와도), 새 표 항목 수정은 409·구형 저장 0·RPC 0", async () => {
  await withMode("read", async () => {
    const calls = arrange({ rows: [v2Row] });
    assert.equal((await route.POST(req("https://x/api/library", { name: "새로", requestId: "q1" }))).status, 200);
    assert.equal((await route.POST(req("https://x/api/library", { id: OLD_ID, name: "수정", requestId: "q2" }))).status, 200);
    const blocked = await route.POST(req("https://x/api/library", { id: V2_ID, name: "수정", requestId: "q3" }));
    assert.equal(blocked.status, 409);
    assert.match(blocked.body.error, /새 저장 방식/);
    assert.deepEqual(globalThis.__legacy.filter((c) => c[0] === "save").map((c) => c[1]), [null, OLD_ID]);
    assert.equal(calls.rpc, 0);
  });
});

test("read 저장(맥 검수 msg_67c5a0ded8ae): 실제 화면 buildSave 요청 — 새 표 항목 수정(itemId·baseRev)은 409·구형 저장 0, 새로 만들기·구형 수정은 구형", async () => {
  const { buildSave } = await import("../src/lib/library/clientRequest.ts");
  let n = 0;
  const newId = () => `dddddddd-dddd-4ddd-8ddd-${String(++n).padStart(12, "0")}`;
  await withMode("read", async () => {
    const calls = arrange({ rows: [v2Row] });
    const edit = buildSave({ id: V2_ID, versioned: true, rev: 1, kind: "persona", name: "수정", note: "", look: {} }, null, newId).body;
    assert.equal(edit.itemId, V2_ID, "실제 화면은 새 표 항목을 itemId로 보낸다");
    assert.equal(edit.id, undefined);
    const blocked = await route.POST(req("https://x/api/library", edit));
    assert.equal(blocked.status, 409);
    const fresh = buildSave({ kind: "persona", name: "새로", note: "", look: {} }, null, newId).body;
    assert.equal((await route.POST(req("https://x/api/library", fresh))).status, 200);
    const legacyEdit = buildSave({ id: OLD_ID, versioned: false, kind: "persona", name: "구형 수정", note: "", look: {} }, null, newId).body;
    assert.equal((await route.POST(req("https://x/api/library", legacyEdit))).status, 200);
    // id는 구형, itemId는 새 표 — 둘 중 하나라도 새 표면 거부
    assert.equal((await route.POST(req("https://x/api/library", { id: OLD_ID, itemId: V2_ID, name: "x" }))).status, 409);
    assert.deepEqual(globalThis.__legacy.filter((c) => c[0] === "save").map((c) => c[1]), [null, OLD_ID]);
    assert.equal(calls.rpc, 0);
  });
});

test("off·v2 기존 동작(buildSave 요청): off는 모두 구형 저장·새 표 조회 0, v2는 새 표 항목 수정이 새 방식(구형 저장 0)·구형 수정은 구형", async () => {
  const { buildSave } = await import("../src/lib/library/clientRequest.ts");
  let n = 0;
  const newId = () => `eeeeeeee-eeee-4eee-8eee-${String(++n).padStart(12, "0")}`;
  const editV2 = () => buildSave({ id: V2_ID, versioned: true, rev: 1, kind: "persona", name: "수정", note: "", look: {} }, null, newId).body;
  const editOld = () => buildSave({ id: OLD_ID, versioned: false, kind: "persona", name: "구형 수정", note: "", look: {} }, null, newId).body;
  await withMode(undefined, async () => {
    const calls = arrange({ rows: [v2Row] });
    assert.equal((await route.POST(req("https://x/api/library", editV2()))).status, 200);
    assert.equal((await route.POST(req("https://x/api/library", editOld()))).status, 200);
    assert.equal(calls.tableReads, 0);
    assert.equal(calls.rpc, 0);
    assert.equal(globalThis.__legacy.filter((c) => c[0] === "save").length, 2, "off는 지금처럼 구형 저장");
  });
  await withMode("v2", async () => {
    arrange({ rows: [v2Row] });
    await route.POST(req("https://x/api/library", editV2()));
    assert.equal(globalThis.__legacy.filter((c) => c[0] === "save").length, 0, "v2 새 표 항목 수정은 구형으로 가지 않음");
    assert.equal((await route.POST(req("https://x/api/library", editOld()))).status, 200);
    assert.deepEqual(globalThis.__legacy.filter((c) => c[0] === "save").map((c) => c[1]), [OLD_ID]);
  });
});

test("read 저장: 지운 상태(deleted)인 새 표 행도 거부 — 구형 사본이 되살아나 숨겨지는 일 방지", async () => {
  await withMode("read", async () => {
    arrange({ rows: [{ ...v2Row, state: "deleted", current_json_path: null }] });
    const r = await route.POST(req("https://x/api/library", { id: V2_ID, name: "x" }));
    assert.equal(r.status, 409);
    assert.equal(globalThis.__legacy.filter((c) => c[0] === "save").length, 0);
  });
});

test("read 삭제: 새 표 항목은 409·구형 삭제 0, 구형 항목은 구형 삭제", async () => {
  await withMode("read", async () => {
    const calls = arrange({ rows: [v2Row] });
    const blocked = await route.DELETE(req(`https://x/api/library?id=${V2_ID}&requestId=d1&baseRev=1`));
    assert.equal(blocked.status, 409);
    const ok = await route.DELETE(req(`https://x/api/library?id=${OLD_ID}`));
    assert.equal(ok.status, 200);
    assert.deepEqual(globalThis.__legacy.filter((c) => c[0] === "delete").map((c) => c[1]), [OLD_ID]);
    assert.equal(calls.rpc, 0);
  });
});

test("read: 새 표 조회 실패면 저장·삭제하지 않고 503", async () => {
  await withMode("read", async () => {
    arrange({ rows: [v2Row], rowsError: true });
    assert.equal((await route.POST(req("https://x/api/library", { id: OLD_ID, name: "x" }))).status, 503);
    assert.equal((await route.DELETE(req(`https://x/api/library?id=${OLD_ID}`))).status, 503);
    assert.equal(globalThis.__legacy.filter((c) => c[0] === "save" || c[0] === "delete").length, 0);
  });
});

test("롤백 v2→read: v2에서 만든 항목이 목록·상세에 그대로 보인다", async () => {
  const rows = [v2Row];
  const inV2 = await withMode("v2", async () => { arrange({ rows }); return route.GET(req("https://x/api/library")); });
  const inRead = await withMode("read", async () => { arrange({ rows }); return route.GET(req("https://x/api/library")); });
  const idsOf = (r) => r.body.items.map((i) => i.id).sort();
  assert.deepEqual(idsOf(inRead), idsOf(inV2));
  assert.ok(idsOf(inRead).includes(V2_ID));
  const detail = await withMode("read", async () => { arrange({ rows }); return route.GET(req(`https://x/api/library?id=${V2_ID}`)); });
  assert.equal(detail.status, 200);
});

test("4-2 실제 GET(맥 검수 msg_e08053c25a61): read는 목록·한 건({item}) 모두 새 표 항목에만 readOnly, 구형 항목·v2·off는 표시 없음", async () => {
  await withMode("read", async () => {
    arrange({ rows: [v2Row] });
    const list = await route.GET(req("https://x/api/library"));
    assert.equal(list.body.items.find((i) => i.id === V2_ID).readOnly, true);
    assert.equal(list.body.items.find((i) => i.id === OLD_ID).readOnly, undefined);
    const one = await route.GET(req(`https://x/api/library?id=${V2_ID}`));
    assert.equal(one.status, 200);
    assert.equal(one.body.item.readOnly, true, "한 건 응답의 item에도 표시");
    assert.equal("readOnly" in one.body, false, "최상위에는 붙이지 않음");
    const old = await route.GET(req(`https://x/api/library?id=${OLD_ID}`));
    assert.equal(old.body.item.readOnly, undefined);
  });
  for (const mode of ["v2", undefined]) {
    await withMode(mode, async () => {
      arrange({ rows: [v2Row] });
      const list = await route.GET(req("https://x/api/library"));
      assert.ok(list.body.items.every((i) => i.readOnly === undefined), `${mode} 목록`);
      const one = await route.GET(req(`https://x/api/library?id=${mode ? V2_ID : OLD_ID}`));
      assert.equal(one.body.item?.readOnly, undefined, `${mode} 한 건`);
    });
  }
});
test("4-2 실제 GET 오류 응답(맥 검수 msg_e08053c25a61·Master msg_455bd3c2f7eb): read에서 새 표 조회 실패·없는 id는 상태·본문 그대로, readOnly 없음", async () => {
  await withMode("read", async () => {
    arrange({ rows: [v2Row], rowsError: true });
    const list = await route.GET(req("https://x/api/library"));
    assert.notEqual(list.status, 200);
    assert.equal(JSON.stringify(list.body).includes("readOnly"), false);
    const one = await route.GET(req(`https://x/api/library?id=${V2_ID}`));
    assert.notEqual(one.status, 200);
    assert.equal(JSON.stringify(one.body).includes("readOnly"), false);
    arrange({ rows: [] });
    const missing = await route.GET(req("https://x/api/library?id=dddddddd-dddd-4ddd-8ddd-dddddddddddd"));
    assert.equal(missing.status, 404);
    assert.equal(JSON.stringify(missing.body).includes("readOnly"), false);
  });
});