// 페르소나 버전 저장(로컬 연동 1단계) 모의 시험 — 2026-11-25, CC-SNS-01, Master AIF-PERSONA-APP-LOCAL msg_e02cbaacbd4f.
// 대상: src/lib/library/versioned.ts · src/app/api/library/route.ts(스위치 분기). DB 함수는 가짜 rpc가 SQL 계약(66da40065, Mac PASS msg_f786dbb666a5)을 흉내낸다.
// 운영 DB·저장소·유료 호출 0. ★ 알 수 없는 것: 실제 Supabase rpc 응답 모양·실제 저장소 업로드(로컬 연동 뒤 별도 검수).
import test from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { register } from "node:module";

register("data:text/javascript," + encodeURIComponent(`export async function resolve(s, c, n) {
  try { return await n(s, c); } catch (e) { if (s.startsWith(".")) return n(s + ".ts", c); throw e; }
}`));
const { saveVersioned, deleteVersioned, versionedEnabled, requestFingerprint } = await import("../src/lib/library/versioned.ts");

const U = "11111111-1111-4111-8111-111111111111";
const OTHER = "22222222-2222-4222-8222-222222222222";
const ITEM = "aaaaaaaa-0000-4000-8000-000000000001";
const req = (n) => `cccccccc-0000-4000-8000-${String(n).padStart(12, "0")}`;
const JPG = `data:image/jpeg;base64,${Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.alloc(64)]).toString("base64")}`;
const persona = (over = {}) => ({ kind: "persona", name: "하린", note: "밝고 다정한 말투", look: { gender: "female" }, ...over });
const read = (p) => readFileSync(new URL(`../src/${p}`, import.meta.url), "utf8");

/** SQL 계약을 흉내내는 가짜 DB + 가짜 저장소 */
function fake({ uploadFail = null, commitThrows = false, legacy = [] } = {}) {
  const files = new Map();
  const items = new Map();
  const reqs = new Map();
  const calls = { upload: 0, rpc: [], list: 0, getRequest: 0, prepareArgs: [] };
  const key = (u, r) => `${u}|${r}`;
  const bucket = {
    // 구형 루트 목록(createGate 후보 열거) — CREATE-HANDOFF
    list: async (dir, opts) => { calls.list += 1; assert.equal(dir, `${U}/library`); return { data: legacy.map((x) => ({ name: `${x}.json`, metadata: { size: 1 } })).slice(0, opts.limit), error: null }; },
    upload: async (path, bytes, opts) => {
      calls.upload += 1;
      if (uploadFail && path.endsWith(uploadFail)) return { error: { message: "x", statusCode: "400" } };
      if (!opts.upsert && files.has(path)) return { error: { message: "있음", statusCode: "409" } };
      assert.equal(opts.upsert, false, "새 경로는 항상 upsert false");
      files.set(path, Buffer.from(bytes));
      return { error: null };
    },
  };
  async function rpc(name, a) {
    calls.rpc.push(name);
    if (name === "aif_library_prepare") {
      calls.prepareArgs.push(a);
      const r = reqs.get(key(a.p_user, a.p_request));
      if (r) return r.p_fingerprint !== a.p_fingerprint ?{ status: "fingerprint_mismatch" } : { status: r.status, replay: true, result_rev: r.result_rev };
      const it = items.get(key(a.p_user, a.p_item));
      if (a.p_op === "create" && it) return { status: "conflict", reason: "exists" };
      if (a.p_op === "create") {
        const active = [...items.entries()].filter(([k, v]) => k.startsWith(`${a.p_user}|`) && v.state === "active").length;
        const prepared = [...reqs.values()].filter((x) => x.p_user === a.p_user && x.status === "prepared" && x.p_op === "create").length;
        const leg = [...new Set(a.p_legacy_ids ?? [])].filter((x) => !items.has(key(a.p_user, x))).length;
        if (active + prepared + leg >= 50) return { status: "limit" };
      }
      if (a.p_op !== "create" && (!it || it.state !== "active")) return { status: "conflict", reason: it ? "deleted" : "missing" };
      if (a.p_op !== "create" && it.kind && it.kind !== a.p_kind) return { status: "conflict", reason: "kind" };
      if (a.p_op !== "create" && it.rev !== a.p_base_rev) return { status: "conflict", reason: "rev", current_rev: it.rev };
      reqs.set(key(a.p_user, a.p_request), { ...a, status: "prepared", json: null, photo: null });
      return { status: "prepared" };
    }
    if (name === "aif_library_mark_upload") {
      const r = reqs.get(key(a.p_user, a.p_request));
      if (!r) return { status: "missing", applied: false, upload: null };
      const cur = r[a.p_which];
      const ok = (a.p_state === "started" && cur === null && r.status === "prepared") || (a.p_state !== "started" && cur === "started");
      if (ok) r[a.p_which] = a.p_state;
      return { status: r.status, applied: ok, upload: r[a.p_which] };
    }
    if (name === "aif_library_commit") {
      if (commitThrows) throw new Error("network");
      const r = reqs.get(key(a.p_user, a.p_request));
      if (!r) return { status: "missing" };
      if (r.status !== "prepared") return { status: r.status, result_rev: r.result_rev };
      if ((r.p_staged_json && r.json === "failed") || (r.p_staged_photo && r.photo === "failed")) { r.status = "aborted"; return { status: "aborted", reason: "upload_failed" }; }
      if ((r.p_staged_json && r.json !== "finished") || (r.p_staged_photo && r.photo !== "finished")) return { status: "not_ready" };
      const k = key(a.p_user, r.p_item);
      if (r.p_op === "create") items.set(k, { rev: 1, state: "active", kind: r.p_kind, json: r.p_staged_json, photo: r.p_staged_photo });
      else if (r.p_op === "delete") Object.assign(items.get(k), { rev: items.get(k).rev + 1, state: "deleted", json: null, photo: null });
      else Object.assign(items.get(k), { rev: items.get(k).rev + 1, json: r.p_staged_json, photo: r.p_photo_mode === "new" ? r.p_staged_photo : r.p_photo_mode === "remove" ? null : items.get(k).photo });
      r.status = "committed"; r.result_rev = items.get(k).rev;
      return { status: "committed", result_rev: r.result_rev };
    }
    throw new Error(`알 수 없는 rpc ${name}`);
  }
  const deps = {
    bucket, rpc, userId: U, checkQuota: async () => ({ allowed: true, message: null }),
    getRequestRow: async (rid) => { calls.getRequest += 1; const r = reqs.get(key(U, rid)); return r ? { fingerprint: r.p_fingerprint, status: r.status, result_rev: r.result_rev ?? null } : null; },
  };
  return { deps, files, items, reqs, calls };
}
const create = (t, over = {}) => saveVersioned(t.deps, { ...persona(), itemId: ITEM, requestId: req(1), ...over });

test("스위치: 환경 변수 AIF_PERSONA_STORE=v2일 때만 켜짐(기본 꺼짐)", () => {
  assert.equal(versionedEnabled({}), false);
  assert.equal(versionedEnabled({ AIF_PERSONA_STORE: "on" }), false);
  assert.equal(versionedEnabled({ AIF_PERSONA_STORE: "v2" }), true);
});

test("만들기: 정해진 경로·upsert false·업로드 완료 표시 뒤 커밋, 회원 번호는 세션 값만(본문의 userId 무시)", async () => {
  const t = fake();
  const r = await create(t, { image: JPG, userId: OTHER });
  assert.equal(r.status, 200);
  assert.deepEqual([r.body.status, r.body.rev], ["committed", 1]);
  const j = `${U}/library/persona/${ITEM}/r-${req(1)}.json`, p = `${U}/library/persona/${ITEM}/p-${req(1)}.jpg`;
  assert.deepEqual([...t.files.keys()].sort(), [j, p].sort());
  assert.ok(![...t.files.keys()].some((k) => k.includes(OTHER)));
  assert.equal(t.reqs.get(`${U}|${req(1)}`).p_user, U);
  assert.deepEqual(t.calls.rpc, ["aif_library_prepare", "aif_library_mark_upload", "aif_library_mark_upload", "aif_library_mark_upload", "aif_library_mark_upload", "aif_library_commit"]);
  assert.equal(JSON.parse(t.files.get(j).toString()).name, "하린");
});

test("요청 번호·항목 번호는 소문자 정규 UUID만(대문자·형식 틀림은 400, DB 호출 0)", async () => {
  const t = fake();
  for (const bad of [req(1).toUpperCase(), "x", ""]) {
    const r = await create(t, { requestId: bad });
    assert.equal(r.status, 400);
  }
  assert.equal((await create(t, { itemId: "nope" })).status, 400);
  assert.equal(t.calls.rpc.length, 0);
});

test("persona만 이 경로(place·prompt는 null을 돌려 기존 저장으로) — 현재 라우트처럼 주입 없음", async () => {
  const t = fake();
  delete t.deps.getRequestRow; // 현재 route.ts는 getRequestRow를 주입하지 않음(3KINDS: 주입된 격리 신규만 place·prompt 처리)
  assert.equal(await saveVersioned(t.deps, { kind: "place", name: "카페", note: "", requestId: req(1), itemId: ITEM }), null);
  assert.equal(t.calls.rpc.length, 0);
});

test("같은 요청 재문의: 커밋된 결과를 그대로 재사용, 업로드 0·커밋 0", async () => {
  const t = fake();
  await create(t, { image: JPG });
  const before = t.calls.upload;
  const r = await create(t, { image: JPG });
  assert.deepEqual([r.status, r.body.status, r.body.rev, r.body.replay], [200, "committed", 1, true]);
  assert.equal(t.calls.upload, before);
  assert.equal(t.calls.rpc.filter((n) => n === "aif_library_commit").length, 1);
});

test("같은 요청 번호에 다른 내용은 422(지문 불일치), 지문은 사진 내용까지 반영", async () => {
  const t = fake();
  await create(t, { image: JPG });
  assert.equal((await create(t, { image: JPG, name: "다른 이름" })).status, 422);
  const a = requestFingerprint({ op: "create", itemId: ITEM, baseRev: 0, input: persona(), photo: { mode: "new", bytes: Buffer.from("a") } });
  const b = requestFingerprint({ op: "create", itemId: ITEM, baseRev: 0, input: persona(), photo: { mode: "new", bytes: Buffer.from("b") } });
  assert.notEqual(a, b);
  assert.match(a, /^[0-9a-f]{64}$/);
});

test("업로드 중복 0: 준비만 남은 요청을 재문의하면 started가 이미 있는 쪽은 다시 올리지 않고 처리 중(202)", async () => {
  const t = fake();
  // 첫 시도: JSON started 표시 뒤 서버가 멈춘 상황을 흉내
  await t.deps.rpc("aif_library_prepare", { p_user: U, p_request: req(2), p_item: ITEM, p_op: "create", p_kind: "persona", p_base_rev: 0,
    p_fingerprint: requestFingerprint({ op: "create", itemId: ITEM, baseRev: 0, input: { kind: "persona", name: "하린", note: "밝고 다정한 말투", look: { gender: "female" } }, photo: { mode: "none" } }),
    p_photo_mode: "none", p_staged_json: `${U}/library/persona/${ITEM}/r-${req(2)}.json`, p_staged_photo: null });
  await t.deps.rpc("aif_library_mark_upload", { p_user: U, p_request: req(2), p_which: "json", p_state: "started" });
  const r = await create(t, { requestId: req(2) });
  assert.deepEqual([r.status, r.body.status], [202, "processing"]);
  assert.equal(t.calls.upload, 0);
});

test("업로드 실패: failed 표시 → 커밋이 aborted(409), 항목 생성 0", async () => {
  const t = fake({ uploadFail: ".json" });
  const r = await create(t);
  assert.deepEqual([r.status, r.body.status, r.body.reason], [409, "aborted", "upload_failed"]);
  assert.equal(t.items.size, 0);
  assert.equal(t.reqs.get(`${U}|${req(1)}`).json, "failed");
});

test("커밋 응답 유실(예외): 503 결과 불확실 + 같은 요청 번호 안내, 자동 재시도 0", async () => {
  const t = fake({ commitThrows: true });
  const r = await create(t);
  assert.deepEqual([r.status, r.body.status, r.body.requestId], [503, "unknown", req(1)]);
  assert.equal(t.calls.rpc.filter((n) => n === "aif_library_commit").length, 1);
});

test("수정: 버전이 어긋나면 409(현재 버전 안내)·원본(현재 파일) 그대로, 맞으면 사진 그대로 두고 rev 2", async () => {
  const t = fake();
  await create(t, { image: JPG });
  const cur = { ...t.items.get(`${U}|${ITEM}`) };
  const stale = await saveVersioned(t.deps, { ...persona({ name: "새 이름" }), itemId: ITEM, requestId: req(3), baseRev: 5 });
  assert.deepEqual([stale.status, stale.body.reason, stale.body.currentRev], [409, "rev", 1]);
  assert.deepEqual(t.items.get(`${U}|${ITEM}`), cur);
  const ok = await saveVersioned(t.deps, { ...persona({ name: "새 이름" }), itemId: ITEM, requestId: req(4), baseRev: 1 });
  assert.deepEqual([ok.status, ok.body.rev], [200, 2]);
  assert.equal(t.items.get(`${U}|${ITEM}`).photo, cur.photo, "image가 없으면 사진 유지(keep)");
});

test("삭제: 올릴 파일 없이 커밋, 같은 요청 재문의는 같은 결과", async () => {
  const t = fake();
  await create(t);
  const r = await deleteVersioned(t.deps, { itemId: ITEM, requestId: req(5), baseRev: 1 });
  assert.deepEqual([r.status, r.body.status, r.body.rev], [200, "committed", 2]);
  assert.equal(t.items.get(`${U}|${ITEM}`).state, "deleted");
  const again = await deleteVersioned(t.deps, { itemId: ITEM, requestId: req(5), baseRev: 1 });
  assert.equal(again.body.replay, true);
});

test("잘못된 사진·한도 초과는 DB 호출 전에 거절", async () => {
  const t = fake();
  assert.equal((await create(t, { image: "data:image/gif;base64,AAAA" })).status, 400);
  const big = `data:image/jpeg;base64,${Buffer.concat([Buffer.from([0xff, 0xd8, 0xff]), Buffer.alloc(1200 * 1024)]).toString("base64")}`;
  assert.equal((await create(t, { image: big })).status, 400);
  assert.equal(t.calls.rpc.length, 0, "잘못된 사진은 DB 호출 전에 거절");
  // 시도 2(Master msg_2a194c0860af): 한도는 같은 요청의 기존 결과를 먼저 확인한 뒤 실제 업로드 직전에 검사 — 막히면 403·업로드 0
  const q = fake();
  q.deps.checkQuota = async () => ({ allowed: false, message: "저장공간이 부족합니다." });
  assert.equal((await create(q, { image: JPG })).status, 403);
  assert.deepEqual([q.calls.upload, q.calls.rpc.filter((n) => n !== "aif_library_prepare").length], [0, 0]);
});

test("라우트: 스위치가 켜졌을 때만 persona를 새 경로로, 회원 번호는 checkProgramAccessApi 세션 값", () => {
  const src = read("app/api/library/route.ts");
  assert.match(src, /versionedEnabled\(process\.env\)/);
  assert.match(src, /saveVersioned\(/);
  assert.match(src, /access\.user\.id/);
  assert.doesNotMatch(src, /body\.value\)?\.userId|userId:\s*body/);
});

// ── 2단계: 목록·한 건 보기(새 표 읽기 + 구형 병합) ──
const { listVersioned, getVersioned } = await import("../src/lib/library/versioned.ts");
const LEG = "bbbbbbbb-0000-4000-8000-000000000002";
const PLACE = "bbbbbbbb-0000-4000-8000-000000000003";
/** 읽기용 가짜: 새 표 행·저장소 파일·구형 목록 */
function readFake({ rows = [], files = {}, legacy = [] } = {}) {
  const store = new Map(Object.entries(files).map(([k, v]) => [k, Buffer.from(typeof v === "string" ? v : JSON.stringify(v))]));
  const bucket = {
    download: async (p) => (store.has(p) ? { data: new Blob([store.get(p)]), error: null } : { data: null, error: { message: "없음" } }),
    createSignedUrls: async (ps) => ({ data: ps.map((p) => ({ path: p, signedUrl: `https://signed/${p}` })), error: null }),
  };
  const legacyCalls = [];
  const deps = {
    bucket, userId: U, rpc: async () => { throw new Error("읽기에서 rpc 금지"); }, checkQuota: async () => ({ allowed: true, message: null }),
    // 읽기 경계(Master msg_578a51652633): 전체 행을 한 번에 읽지 않는다 — 활성 행 / 구형 후보 id의 행 / 한 건 직접
    listActiveRows: async (limit) => { const a = rows.filter((r) => r.state === "active"); deps.calls.push(`active:${limit}`); return a.slice(0, limit); },
    rowsForIds: async (ids) => { deps.calls.push(`ids:${[...ids].sort().join(",")}`); return rows.filter((r) => ids.includes(r.id)); },
    getItemRow: async (id) => { deps.calls.push(`row:${id}`); return rows.find((r) => r.id === id) ?? null; },
    calls: [],
  };
  const legacyApi = {
    list: async () => { legacyCalls.push("list"); return { status: 200, body: { items: legacy } }; },
    get: async (id) => { legacyCalls.push(`get:${id}`); return { status: 200, body: { item: { id, legacy: true }, image: null } }; },
  };
  return { deps, legacyApi, legacyCalls };
}
const jpath = (item, r) => `${U}/library/persona/${item}/r-${r}.json`;
const ppath = (item, r) => `${U}/library/persona/${item}/p-${r}.jpg`;

test("목록: 새 표 active persona + 구형 항목 병합, 같은 id는 새 표 우선, 지운 행은 구형 사본도 숨김, 최신순", async () => {
  const DEL = "bbbbbbbb-0000-4000-8000-000000000009";
  const rows = [
    { id: ITEM, kind: "persona", rev: 3, state: "active", current_json_path: jpath(ITEM, req(7)), current_photo_path: ppath(ITEM, req(7)) },
    { id: DEL, kind: "persona", rev: 2, state: "deleted", current_json_path: null, current_photo_path: null },
  ];
  const files = { [jpath(ITEM, req(7))]: { kind: "persona", name: "새 하린", note: "", look: {}, id: ITEM, updatedAt: 300, photo: `p-${req(7)}.jpg` } };
  const legacy = [
    { id: ITEM, kind: "persona", name: "옛 하린", note: "", look: {}, updatedAt: 100 },
    { id: DEL, kind: "persona", name: "지운 것", note: "", look: {}, updatedAt: 200 },
    { id: PLACE, kind: "place", name: "카페", note: "", look: {}, updatedAt: 250 },
  ];
  const t = readFake({ rows, files, legacy });
  const r = await listVersioned(t.deps, t.legacyApi);
  assert.equal(r.status, 200);
  assert.deepEqual(r.body.items.map((i) => [i.id, i.name, i.rev ?? null]), [[ITEM, "새 하린", 3], [PLACE, "카페", null]]);
  assert.equal(r.body.items[0].imageUrl, `https://signed/${ppath(ITEM, req(7))}`);
  assert.equal(r.body.items[0].versioned, true);
});

test("목록: 새 표 행의 현재 JSON을 못 읽으면 그 항목만 빠지고 unreadable 수를 알림(구형 사본으로 대체하지 않음)", async () => {
  const rows = [{ id: ITEM, kind: "persona", rev: 1, state: "active", current_json_path: jpath(ITEM, req(1)), current_photo_path: null }];
  const t = readFake({ rows, legacy: [{ id: ITEM, kind: "persona", name: "옛", note: "", look: {}, updatedAt: 1 }] });
  const r = await listVersioned(t.deps, t.legacyApi);
  assert.deepEqual([r.body.items.length, r.body.unreadable], [0, 1]);
});

test("목록: 새 표 조회가 실패하면 500(구형만 보여 주지 않음 — 지운 항목이 되살아나 보이지 않게)", async () => {
  const t = readFake();
  t.deps.listActiveRows = async () => { throw new Error("db"); };
  assert.equal((await listVersioned(t.deps, t.legacyApi)).status, 500);
});

test("읽기 경계 1: 목록은 활성 행 + 구형 후보 id의 행만 조회(전체 영구 표식 읽기 0), 후보 id 행에서만 찾은 삭제 표식도 구형 사본을 숨김", async () => {
  const DEL = "bbbbbbbb-0000-4000-8000-000000000019";
  // 오래된 삭제 표식이 아주 많아도(활성 0) 구형 후보 id에 대한 행만 읽으면 된다
  const many = Array.from({ length: 1500 }, (_, i) => ({ id: `dddddddd-0000-4000-8000-${String(i).padStart(12, "0")}`, kind: "persona", rev: 2, state: "deleted", current_json_path: null, current_photo_path: null }));
  const rows = [...many, { id: DEL, kind: "persona", rev: 2, state: "deleted", current_json_path: null, current_photo_path: null }];
  const legacy = [{ id: DEL, kind: "persona", name: "지운 것", note: "", look: {}, updatedAt: 9 }, { id: PLACE, kind: "place", name: "카페", note: "", look: {}, updatedAt: 8 }];
  const t = readFake({ rows, legacy });
  const r = await listVersioned(t.deps, t.legacyApi);
  assert.equal(r.status, 200);
  assert.deepEqual(r.body.items.map((i) => i.id), [PLACE], "1500개 표식 뒤의 삭제 행도 숨김");
  assert.deepEqual(t.deps.calls, ["active:51", `ids:${[DEL, PLACE].sort().join(",")}`]);
});

test("읽기 경계 2: 활성 행이 상한(50)을 넘어 잘리거나 후보 id 조회가 실패하면 500 — 구형만 단독 노출 0", async () => {
  const act = Array.from({ length: 51 }, (_, i) => ({ id: `eeeeeeee-0000-4000-8000-${String(i).padStart(12, "0")}`, kind: "persona", rev: 1, state: "active", current_json_path: `${U}/library/persona/x/r-${i}.json`, current_photo_path: null }));
  const t = readFake({ rows: act, legacy: [{ id: PLACE, kind: "place", name: "카페", note: "", look: {}, updatedAt: 1 }] });
  assert.equal((await listVersioned(t.deps, t.legacyApi)).status, 500, "잘림");
  const u = readFake({ legacy: [{ id: PLACE, kind: "place", name: "카페", note: "", look: {}, updatedAt: 1 }] });
  u.deps.rowsForIds = async () => { throw new Error("db"); };
  assert.equal((await listVersioned(u.deps, u.legacyApi)).status, 500, "후보 id 조회 실패");
});

test("읽기 경계 3: 한 건 보기는 세션 회원+id 직접 조회만(목록 조회 0), 조회 실패는 500(구형으로 넘기지 않음)", async () => {
  const t = readFake({ rows: [] });
  const other = "bbbbbbbb-0000-4000-8000-000000000088";
  await getVersioned(t.deps, t.legacyApi, other);
  assert.deepEqual(t.deps.calls, [`row:${other}`]);
  t.deps.getItemRow = async () => { throw new Error("db"); };
  assert.equal((await getVersioned(t.deps, t.legacyApi, other)).status, 500);
  assert.deepEqual(t.legacyCalls, [`get:${other}`], "실패 때는 구형 조회 0");
});

test("현재 포인터 읽기 실패 시 행 재조회 1회: 그사이 바뀐 새 포인터로 읽고, 그래도 실패면 unreadable/500", async () => {
  const oldP = jpath(ITEM, req(1)), newP = jpath(ITEM, req(2));
  const rowsNow = [{ id: ITEM, kind: "persona", rev: 1, state: "active", current_json_path: oldP, current_photo_path: null }];
  const t = readFake({ rows: rowsNow, files: { [newP]: { kind: "persona", name: "새 버전", note: "", look: {}, id: ITEM, updatedAt: 2 } } });
  // 목록을 읽는 사이 다른 저장이 커밋되어 포인터가 바뀌고 예전 파일은 정리됨
  t.deps.getItemRow = async (id) => { t.deps.calls.push(`row:${id}`); return { ...rowsNow[0], rev: 2, current_json_path: newP }; };
  const r = await listVersioned(t.deps, t.legacyApi);
  assert.deepEqual(r.body.items.map((i) => [i.name, i.rev]), [["새 버전", 2]]);
  assert.equal(t.deps.calls.filter((c) => c === `row:${ITEM}`).length, 1, "재조회 1회");
  const g = await getVersioned(t.deps, t.legacyApi, ITEM);
  assert.deepEqual([g.status, g.body.item.name], [200, "새 버전"]);
  // 재조회해도 같은 포인터면 더 묻지 않고 실패
  const u = readFake({ rows: rowsNow });
  const lr = await listVersioned(u.deps, u.legacyApi);
  assert.equal(lr.body.unreadable, 1);
  assert.equal(u.deps.calls.filter((c) => c === `row:${ITEM}`).length, 1);
});

test("한 건 보기: 새 표 active면 현재 JSON·사진(data URL)과 rev, deleted면 404, 행이 없으면 구형으로", async () => {
  const rows = [
    { id: ITEM, kind: "persona", rev: 2, state: "active", current_json_path: jpath(ITEM, req(2)), current_photo_path: ppath(ITEM, req(2)) },
    { id: LEG, kind: "persona", rev: 2, state: "deleted", current_json_path: null, current_photo_path: null },
  ];
  const jpg = Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.alloc(8)]);
  const t = readFake({ rows, files: { [jpath(ITEM, req(2))]: { kind: "persona", name: "하린", note: "", look: {}, id: ITEM, updatedAt: 5 }, [ppath(ITEM, req(2))]: jpg.toString("latin1") } });
  t.deps.bucket.download = (orig => async (p) => p.endsWith(".jpg") ? { data: new Blob([jpg]), error: null } : orig(p))(t.deps.bucket.download);
  const a = await getVersioned(t.deps, t.legacyApi, ITEM);
  assert.deepEqual([a.status, a.body.item.name, a.body.item.rev], [200, "하린", 2]);
  assert.match(a.body.image, /^data:image\/jpeg;base64,/);
  assert.equal((await getVersioned(t.deps, t.legacyApi, LEG)).status, 404);
  const other = "bbbbbbbb-0000-4000-8000-000000000077";
  const c = await getVersioned(t.deps, t.legacyApi, other);
  assert.equal(c.body.item.legacy, true);
  assert.deepEqual(t.legacyCalls, [`get:${other}`]);
  assert.equal((await getVersioned(t.deps, t.legacyApi, "../x")).status, 404);
});

test("라우트 GET: 스위치가 켜졌을 때만 새 표를 읽는 목록·한 건 보기", () => {
  const src = read("app/api/library/route.ts");
  assert.match(src, /listVersioned\(/);
  assert.match(src, /getVersioned\(/);
});

// ── 시도 2(Master msg_2a194c0860af): 재문의 용량 순서·응답 유실 ──
test("A2-1 완료된 같은 요청 재문의는 지금 용량이 꽉 차도 용량 검사·업로드 없이 처음 결과(200)", async () => {
  const t = fake();
  await create(t, { image: JPG });
  let quotaCalls = 0;
  t.deps.checkQuota = async () => { quotaCalls += 1; return { allowed: false, message: "저장공간이 부족합니다." }; };
  const up = t.calls.upload;
  const r = await create(t, { image: JPG });
  assert.deepEqual([r.status, r.body.status, r.body.replay, r.body.requestId], [200, "committed", true, req(1)]);
  assert.equal(quotaCalls, 0);
  assert.equal(t.calls.upload, up);
});

test("A2-2 새 사진은 실제로 올리기 직전에만 한도 검사 — 막히면 403·started 표시 0·업로드 0(요청은 준비 상태로 남아 정리 대상)", async () => {
  const t = fake();
  t.deps.checkQuota = async () => ({ allowed: false, message: "저장공간이 부족합니다." });
  const r = await create(t, { image: JPG });
  assert.deepEqual([r.status, r.body.requestId], [403, req(1)]);
  const row = t.reqs.get(`${U}|${req(1)}`);
  assert.deepEqual([row.status, row.photo, row.json], ["prepared", null, null]);
  assert.equal(t.calls.upload, 0);
});

test("A2-3 준비(prepare) 응답 유실은 503 unknown + 같은 requestId, 업로드·커밋 0", async () => {
  const t = fake();
  const real = t.deps.rpc;
  t.deps.rpc = async (n, a) => { if (n === "aif_library_prepare") throw new Error("lost"); return real(n, a); };
  const r = await create(t, { image: JPG });
  assert.deepEqual([r.status, r.body.status, r.body.requestId], [503, "unknown", req(1)]);
  assert.equal(t.calls.upload, 0);
});

test("A2-4 업로드 표시(mark) 응답 유실은 503 unknown, 업로드를 실패로 표시하지 않음", async () => {
  const t = fake();
  const real = t.deps.rpc;
  let n = 0;
  t.deps.rpc = async (name, a) => { if (name === "aif_library_mark_upload" && ++n === 2) throw new Error("lost"); return real(name, a); };
  const r = await create(t, { image: JPG });
  assert.deepEqual([r.status, r.body.status, r.body.requestId], [503, "unknown", req(1)]);
  assert.notEqual(t.reqs.get(`${U}|${req(1)}`).photo, "failed");
});

test("A2-5 업로드 호출이 예외(응답 유실)면 failed로 표시하지 않고 503 unknown, 올라간 파일은 그대로", async () => {
  const t = fake();
  t.deps.bucket.upload = async (path, bytes) => { t.files.set(path, Buffer.from(bytes)); throw new Error("timeout"); };
  const r = await create(t, { image: JPG });
  assert.deepEqual([r.status, r.body.status, r.body.requestId], [503, "unknown", req(1)]);
  assert.equal(t.reqs.get(`${U}|${req(1)}`).photo, "started", "종결 failed 표시 0 — 재확인 대상으로 남음");
  assert.equal(t.files.size, 1);
});

test("A2-6 업로드가 확정 실패(오류 응답)일 때만 failed 표시 → 커밋 aborted, 응답에 requestId", async () => {
  const t = fake({ uploadFail: ".jpg" });
  const r = await create(t, { image: JPG });
  assert.deepEqual([r.status, r.body.status, r.body.reason, r.body.requestId], [409, "aborted", "upload_failed", req(1)]);
  assert.equal(t.reqs.get(`${U}|${req(1)}`).photo, "failed");
});

test("A2-7 모든 실패 응답에 같은 requestId(지문 불일치·충돌·처리 중 포함)", async () => {
  const t = fake();
  await create(t);
  assert.equal((await create(t, { name: "다른 이름" })).body.requestId, req(1));
  assert.equal((await create(t, { requestId: req(9) })).body.requestId, req(9), "이미 있는 항목(conflict)");
});

// ── 저장 후속(Master msg_6840093ec14d): 저장소 불명 응답·사진 완료 뒤 재개 ──
test("S3-1 저장소가 예외 대신 {error:{statusCode:503}}(불명)을 돌려주면 503 unknown·started 보존·JSON 업로드·커밋 0", async () => {
  const t = fake();
  t.deps.bucket.upload = async () => { t.calls.upload += 1; return { error: { statusCode: "503", message: "Service Unavailable" } }; };
  const r = await create(t, { image: JPG });
  assert.deepEqual([r.status, r.body.status, r.body.requestId], [503, "unknown", req(1)]);
  const row = t.reqs.get(`${U}|${req(1)}`);
  assert.deepEqual([row.photo, row.json], ["started", null]);
  assert.equal(t.calls.upload, 1);
  assert.equal(t.calls.rpc.filter((n) => n === "aif_library_commit").length, 0);
});

test("S3-2 상태 코드 없는 오류·408·429·5xx는 불명(unknown), 확실한 거절(400·403·413 등)만 failed", async () => {
  for (const [err, want] of [[{ message: "x" }, "started"], [{ statusCode: "408" }, "started"], [{ statusCode: 429 }, "started"], [{ status: 500 }, "started"], [{ statusCode: "400" }, "failed"], [{ statusCode: "413" }, "failed"]]) {
    const t = fake();
    t.deps.bucket.upload = async () => ({ error: err });
    await create(t, { image: JPG });
    assert.equal(t.reqs.get(`${U}|${req(1)}`).photo, want, JSON.stringify(err));
  }
});

test("S3-3 같은 prepared 요청에서 사진은 finished·JSON 전 중단 → 지금 용량이 꽉 차도 사진 재업로드·한도 재검사 없이 JSON만 이어 커밋", async () => {
  const t = fake();
  // 첫 시도: 사진까지 올리고 JSON 업로드 직전에 끊김
  let n = 0;
  const realUpload = t.deps.bucket.upload;
  t.deps.bucket.upload = async (path, bytes, opts) => { if (path.endsWith(".json") && ++n === 1) throw new Error("lost"); return realUpload(path, bytes, opts); };
  const first = await create(t, { image: JPG });
  assert.equal(first.status, 503);
  // 위 끊김은 JSON started가 남는 경우 — 사진만 끝나고 JSON을 시작하기 전 끊긴 경우를 만들기 위해 JSON 표시를 되돌린다(가짜 상태 조작)
  t.reqs.get(`${U}|${req(1)}`).json = null;
  t.deps.bucket.upload = realUpload;
  let quotaCalls = 0;
  t.deps.checkQuota = async () => { quotaCalls += 1; return { allowed: false, message: "저장공간이 부족합니다." }; };
  const photoUploads = () => [...t.files.keys()].filter((k) => k.endsWith(".jpg")).length;
  const before = photoUploads();
  const r = await create(t, { image: JPG });
  assert.deepEqual([r.status, r.body.status], [200, "committed"]);
  assert.equal(quotaCalls, 0, "사진은 이미 finished — 한도 재검사 0");
  assert.equal(photoUploads(), before, "사진 재업로드 0");
});

test("S3-4 같은 prepared 요청인데 사진을 아직 시작하지 않았으면, 실제 업로드 경계에서 한도 적용 — 막히면 403·업로드 0·사진 failed(올리지 않음 확정)", async () => {
  const t = fake();
  t.deps.checkQuota = async () => ({ allowed: false, message: "저장공간이 부족합니다." });
  assert.equal((await create(t, { image: JPG })).status, 403); // 첫 시도: 준비만 남음(started 0)
  const r = await create(t, { image: JPG }); // 재문의: replay prepared
  assert.deepEqual([r.status, r.body.requestId], [403, req(1)]);
  assert.equal(t.calls.upload, 0);
  assert.equal(t.reqs.get(`${U}|${req(1)}`).photo, "failed");
});

// ── Mac 독립 반례 3건(Master msg_34a46ff1f67a · Mac msg_39072bba2c6e) ──
test("D-1 활성 목록 뒤 구형 후보 조회에서 같은 id의 삭제가 보이면 최신 행 우선 — 어느 사본도 표시 0", async () => {
  const rowsActive = [{ id: ITEM, kind: "persona", rev: 1, state: "active", current_json_path: jpath(ITEM, req(1)), current_photo_path: null }];
  const t = readFake({ rows: rowsActive, files: { [jpath(ITEM, req(1))]: { kind: "persona", name: "옛 버전", note: "", look: {}, id: ITEM, updatedAt: 1 } },
    legacy: [{ id: ITEM, kind: "persona", name: "구형", note: "", look: {}, updatedAt: 0 }] });
  // 두 조회 사이에 삭제 커밋: 후보 조회는 rev 2 deleted를 돌려줌
  t.deps.rowsForIds = async () => [{ id: ITEM, kind: "persona", rev: 2, state: "deleted", current_json_path: null, current_photo_path: null }];
  const r = await listVersioned(t.deps, t.legacyApi);
  assert.equal(r.status, 200);
  assert.deepEqual(r.body.items, []);
});

test("D-1b 후보 조회가 더 최신 active rev를 돌려주면 그 행의 포인터로 읽음", async () => {
  const t = readFake({
    rows: [{ id: ITEM, kind: "persona", rev: 1, state: "active", current_json_path: jpath(ITEM, req(1)), current_photo_path: null }],
    files: { [jpath(ITEM, req(1))]: { kind: "persona", name: "rev1", note: "", look: {}, id: ITEM, updatedAt: 1 }, [jpath(ITEM, req(3))]: { kind: "persona", name: "rev3", note: "", look: {}, id: ITEM, updatedAt: 3 } },
    legacy: [{ id: ITEM, kind: "persona", name: "구형", note: "", look: {}, updatedAt: 0 }],
  });
  t.deps.rowsForIds = async () => [{ id: ITEM, kind: "persona", rev: 3, state: "active", current_json_path: jpath(ITEM, req(3)), current_photo_path: null }];
  const r = await listVersioned(t.deps, t.legacyApi);
  assert.deepEqual(r.body.items.map((i) => [i.name, i.rev]), [["rev3", 3]]);
});

test("D-2 현재 JSON 내려받기가 예외(거절 Promise)여도 1회 포인터 재조회로 복구, 그래도 실패면 목록 unreadable·한 건 500(제어된 응답)", async () => {
  const newP = jpath(ITEM, req(2));
  const row = { id: ITEM, kind: "persona", rev: 1, state: "active", current_json_path: jpath(ITEM, req(1)), current_photo_path: null };
  const t = readFake({ rows: [row], files: { [newP]: { kind: "persona", name: "새", note: "", look: {}, id: ITEM, updatedAt: 2 } } });
  const orig = t.deps.bucket.download;
  t.deps.bucket.download = async (p) => { if (p === row.current_json_path) throw new Error("network"); return orig(p); };
  t.deps.getItemRow = async () => ({ ...row, rev: 2, current_json_path: newP });
  const r = await listVersioned(t.deps, t.legacyApi);
  assert.deepEqual(r.body.items.map((i) => i.name), ["새"]);
  // 재조회 뒤 포인터도 예외
  const u = readFake({ rows: [row] });
  u.deps.bucket.download = async () => { throw new Error("network"); };
  u.deps.getItemRow = async () => ({ ...row, rev: 2, current_json_path: newP });
  const lr = await listVersioned(u.deps, u.legacyApi);
  assert.deepEqual([lr.status, lr.body.unreadable], [200, 1]);
  const g = await getVersioned(u.deps, u.legacyApi, ITEM);
  assert.equal(g.status, 500);
  // 사진 내려받기 예외도 제어된 500
  const w = readFake({ rows: [{ ...row, current_photo_path: ppath(ITEM, req(1)) }], files: { [row.current_json_path]: { kind: "persona", name: "a", note: "", look: {}, id: ITEM, updatedAt: 1 } } });
  const wo = w.deps.bucket.download;
  w.deps.bucket.download = async (p) => { if (p.endsWith(".jpg")) throw new Error("network"); return wo(p); };
  assert.equal((await getVersioned(w.deps, w.legacyApi, ITEM)).status, 500);
});

test("D-3 확실한 거절은 정상 정수 또는 정확히 세 자리 숫자 문자열인 4xx(408·429 제외)만 — 배열·소수·자릿수 틀림·공백은 503 unknown·started 보존", async () => {
  const cases = [[[400], "started"], ["4000", "started"], [400.5, "started"], ["40", "started"], [" 400", "started"], [true, "started"], [{ v: 400 }, "started"],
    [400, "failed"], ["403", "failed"], ["408", "started"], [429, "started"]];
  for (const [code, want] of cases) {
    const t = fake();
    t.deps.bucket.upload = async () => ({ error: { statusCode: code } });
    const r = await create(t, { image: JPG });
    assert.equal(t.reqs.get(`${U}|${req(1)}`).photo, want, JSON.stringify(code));
    if (want === "started") assert.deepEqual([r.status, r.body.status, r.body.requestId], [503, "unknown", req(1)], JSON.stringify(code));
  }
});

// ── 공용 신규 예약 이어받기(Master AIF-PERSONA-CREATE-HANDOFF msg_11e36903008f) ──
const prepares = (t) => t.calls.rpc.filter((n) => n === "aif_library_prepare").length;

test("H-1 신규 만들기는 createGate로 한 번만 예약 — 요청 행 조회 → 구형 목록 1회 → prepare 1회(구형 후보 id 전달), 한 저장에 prepare 두 번 0", async () => {
  const L = ["dddddddd-0000-4000-8000-000000000001", "dddddddd-0000-4000-8000-000000000002"];
  const t = fake({ legacy: L });
  const r = await create(t, { image: JPG });
  assert.deepEqual([r.status, r.body.status], [200, "committed"]);
  assert.deepEqual([t.calls.getRequest, t.calls.list, prepares(t)], [1, 1, 1]);
  assert.deepEqual([...t.calls.prepareArgs[0].p_legacy_ids].sort(), L);
  assert.equal(t.calls.prepareArgs[0].p_user, U);
});

test("H-2 저장 완료 재문의는 목록·용량 조회 없이 같은 결과(prepare는 replay 1회)", async () => {
  const t = fake();
  await create(t, { image: JPG });
  let quota = 0;
  t.deps.checkQuota = async () => { quota += 1; return { allowed: false, message: "부족" }; };
  const before = { list: t.calls.list, prep: prepares(t) };
  const r = await create(t, { image: JPG });
  assert.deepEqual([r.status, r.body.status, r.body.replay, r.body.rev], [200, "committed", true, 1]);
  assert.deepEqual([t.calls.list - before.list, quota, prepares(t) - before.prep], [0, 0, 1]);
});

test("H-3 한도: 구형 50개(행 없음)면 limit 400 — 업로드 0", async () => {
  const L = Array.from({ length: 50 }, (_, i) => `dddddddd-0000-4000-8000-${String(i).padStart(12, "0")}`);
  const t = fake({ legacy: L });
  const r = await create(t, { image: JPG });
  assert.deepEqual([r.status, r.body.status, t.calls.upload], [400, "limit", 0]);
});

test("H-4 신규인데 구형 목록이 불완전·오류면 503 legacy_unknown — prepare·업로드 0", async () => {
  const t = fake();
  t.deps.bucket.list = async () => ({ data: null, error: { message: "x" } });
  const r = await create(t, { image: JPG });
  assert.deepEqual([r.status, r.body.status, r.body.requestId, prepares(t), t.calls.upload], [503, "legacy_unknown", req(1), 0, 0]);
});

test("H-5 기존 prepared에서 사진 finished·JSON 전 중단 → 재문의는 prepare replay 1회, 사진 재업로드·용량 재검사 0으로 JSON만 이어 커밋", async () => {
  const t = fake();
  let n = 0;
  const realUpload = t.deps.bucket.upload;
  t.deps.bucket.upload = async (path, bytes, opts) => { if (path.endsWith(".json") && ++n === 1) throw new Error("lost"); return realUpload(path, bytes, opts); };
  assert.equal((await create(t, { image: JPG })).status, 503);
  t.reqs.get(`${U}|${req(1)}`).json = null;
  t.deps.bucket.upload = realUpload;
  let quota = 0;
  t.deps.checkQuota = async () => { quota += 1; return { allowed: false, message: "부족" }; };
  const before = prepares(t);
  const r = await create(t, { image: JPG });
  assert.deepEqual([r.status, r.body.status, quota, prepares(t) - before], [200, "committed", 0, 1]);
});

test("H-6 미확정·충돌·지문 불일치 이어받기 + 기존 호출자 보존: 요청 행 조회 예외 503 unknown(prepare 0·기존 경로로 넘어가지 않음), 주입 없음은 기존 동작(목록 0·prepare 1·200), 이미 있는 항목 409, 지문 다름 422", async () => {
  const t = fake();
  t.deps.getRequestRow = async () => { throw new Error("db"); };
  const r = await create(t);
  assert.deepEqual([r.status, r.body.status, prepares(t)], [503, "unknown", 0]);
  const u = fake();
  delete u.deps.getRequestRow;
  const legacyCall = await create(u);
  assert.deepEqual([legacyCall.status, legacyCall.body.status, u.calls.list, prepares(u)], [200, "committed", 0, 1]);
  const w = fake();
  await create(w);
  assert.equal((await create(w, { requestId: req(2) })).status, 409);
  assert.equal((await create(w, { name: "다른 이름" })).status, 422);
});

test("H-7 일반 수정(baseRev)은 공용 신규 예약을 거치지 않음 — 요청 행 조회·구형 목록 0, prepare 1회", async () => {
  const t = fake();
  await create(t);
  const before = { g: t.calls.getRequest, l: t.calls.list, p: prepares(t) };
  const r = await saveVersioned(t.deps, { ...persona({ name: "새 이름" }), itemId: ITEM, requestId: req(3), baseRev: 1 });
  assert.equal(r.status, 200);
  assert.deepEqual([t.calls.getRequest - before.g, t.calls.list - before.l, prepares(t) - before.p], [0, 0, 1]);
});

// ── 세 종류 신규 저장 격리(Master AIF-LIBRARY-3KINDS-CREATE msg_829ee643b1a1) ──
const ITEM2 = "aaaaaaaa-0000-4000-8000-000000000002";
const ITEM3 = "aaaaaaaa-0000-4000-8000-000000000003";
const place = (over = {}) => ({ kind: "place", name: "한강 공원", note: "노을 지는 강변", ...over });
const promptItem = (over = {}) => ({ kind: "prompt", name: "아침 루틴", note: "출근 전 10분 루틴을 소개", ...over });
const rootJ = (item, r) => `${U}/library/${item}.r-${r}.json`;
const rootP = (item, r, ext = "jpg") => `${U}/library/${item}.p-${r}.${ext}`;

test("K-1 장소 신규(주입): 공용 예약 1회(p_kind place) → 루트 규약 경로 r-/p- → 커밋, JSON의 kind는 place", async () => {
  const t = fake();
  const r = await saveVersioned(t.deps, { ...place(), image: JPG, itemId: ITEM, requestId: req(1) });
  assert.deepEqual([r.status, r.body.status, r.body.rev], [200, "committed", 1]);
  assert.deepEqual([t.calls.getRequest, t.calls.list, prepares(t)], [1, 1, 1]);
  assert.equal(t.calls.prepareArgs[0].p_kind, "place");
  assert.deepEqual([...t.files.keys()].sort(), [rootJ(ITEM, req(1)), rootP(ITEM, req(1))].sort());
  assert.equal(JSON.parse(t.files.get(rootJ(ITEM, req(1))).toString()).kind, "place");
});

test("K-2 프롬프트 신규(주입): 사진 없이 JSON만, p_kind prompt — 기존 종류별 검증 유지(내용 없는 프롬프트 400·예약 0)", async () => {
  const t = fake();
  const r = await saveVersioned(t.deps, { ...promptItem(), itemId: ITEM, requestId: req(1) });
  assert.deepEqual([r.status, r.body.status], [200, "committed"]);
  assert.equal(t.calls.prepareArgs[0].p_kind, "prompt");
  assert.deepEqual([...t.files.keys()], [rootJ(ITEM, req(1))]);
  const u = fake();
  const bad = await saveVersioned(u.deps, { ...promptItem({ note: "" }), itemId: ITEM, requestId: req(1) });
  assert.deepEqual([bad.status, prepares(u), u.calls.list], [400, 0, 0]);
});

test("K-3 완료 재문의: 같은 kind·ID·경로·rev, 목록·용량·업로드 추가 0", async () => {
  const t = fake();
  await saveVersioned(t.deps, { ...place(), image: JPG, itemId: ITEM, requestId: req(1) });
  let quota = 0;
  t.deps.checkQuota = async () => { quota += 1; return { allowed: false, message: "부족" }; };
  const before = { list: t.calls.list, up: t.calls.upload, files: [...t.files.keys()].sort() };
  const r = await saveVersioned(t.deps, { ...place(), image: JPG, itemId: ITEM, requestId: req(1) });
  assert.deepEqual([r.status, r.body.status, r.body.replay, r.body.rev, r.body.requestId], [200, "committed", true, 1, req(1)]);
  assert.deepEqual([t.calls.list - before.list, t.calls.upload - before.up, quota], [0, 0, 0]);
  assert.deepEqual([...t.files.keys()].sort(), before.files);
  assert.equal(t.reqs.get(`${U}|${req(1)}`).p_kind, "place");
});

test("K-4 기존 경로 보존: 주입 없으면 장소·프롬프트는 신규·수정 모두 null(기존 store)", async () => {
  const u = fake();
  delete u.deps.getRequestRow;
  assert.equal(await saveVersioned(u.deps, { ...place(), itemId: ITEM, requestId: req(1) }), null);
  assert.equal(await saveVersioned(u.deps, { ...promptItem(), itemId: ITEM, requestId: req(1) }), null);
  assert.deepEqual([prepares(u), u.calls.list, u.calls.upload], [0, 0, 0]);
  assert.equal(await saveVersioned(u.deps, { ...place(), itemId: ITEM, requestId: req(1), baseRev: 1 }), null);
  assert.equal(prepares(u), 0);
});

test("K-5 세 종류 합산 50: 구형 49 + 장소 신규가 준비 상태로 남으면 다른 종류(프롬프트·페르소나) 신규는 limit·업로드 0", async () => {
  const L = Array.from({ length: 49 }, (_, i) => `dddddddd-0000-4000-8000-${String(i).padStart(12, "0")}`);
  const t = fake({ legacy: L });
  const realUpload = t.deps.bucket.upload;
  t.deps.bucket.upload = async (path, bytes, opts) => { if (path.endsWith(".json")) throw new Error("lost"); return realUpload(path, bytes, opts); };
  assert.equal((await saveVersioned(t.deps, { ...place(), itemId: ITEM, requestId: req(1) })).status, 503);
  t.deps.bucket.upload = realUpload;
  const up = t.calls.upload;
  const p2 = await saveVersioned(t.deps, { ...promptItem(), itemId: ITEM2, requestId: req(2) });
  const p3 = await saveVersioned(t.deps, { ...persona(), itemId: ITEM3, requestId: req(3) });
  assert.deepEqual([p2.status, p2.body.status, p3.status, p3.body.status, t.calls.upload - up], [400, "limit", 400, "limit", 0]);
});

test("K-6 장소 사진 재개·차단: 사진 finished 뒤 JSON 전 중단 → 재문의는 재업로드·용량 0으로 커밋, 새 사진 용량 부족은 403·업로드 0", async () => {
  const t = fake();
  let n = 0;
  const realUpload = t.deps.bucket.upload;
  t.deps.bucket.upload = async (path, bytes, opts) => { if (path.endsWith(".json") && ++n === 1) throw new Error("lost"); return realUpload(path, bytes, opts); };
  assert.equal((await saveVersioned(t.deps, { ...place(), image: JPG, itemId: ITEM, requestId: req(1) })).status, 503);
  t.reqs.get(`${U}|${req(1)}`).json = null;
  t.deps.bucket.upload = realUpload;
  let quota = 0;
  t.deps.checkQuota = async () => { quota += 1; return { allowed: false, message: "부족" }; };
  const photoUploads = () => [...t.files.keys()].filter((k) => k.includes(".p-")).length;
  const before = photoUploads();
  const r = await saveVersioned(t.deps, { ...place(), image: JPG, itemId: ITEM, requestId: req(1) });
  assert.deepEqual([r.status, r.body.status, quota, photoUploads() - before], [200, "committed", 0, 0]);
  const u = fake();
  u.deps.checkQuota = async () => ({ allowed: false, message: "부족" });
  const b = await saveVersioned(u.deps, { ...place(), image: JPG, itemId: ITEM, requestId: req(1) });
  assert.deepEqual([b.status, u.calls.upload], [403, 0]);
});

// ── 연결 1~2단계(주인님 직접 승인 2026-11-25 「진행해」) ──
test("W-1 목록: active 장소·프롬프트 행도 현재 JSON으로 보이고(versioned·rev·사진 주소), 행이 있는 구형 사본은 숨김", async () => {
  const PR = "bbbbbbbb-0000-4000-8000-000000000004";
  const rj = (item, r) => `${U}/library/${item}.r-${r}.json`, rp = (item, r) => `${U}/library/${item}.p-${r}.jpg`;
  const rows = [
    { id: PLACE, kind: "place", rev: 2, state: "active", current_json_path: rj(PLACE, req(3)), current_photo_path: rp(PLACE, req(3)) },
    { id: PR, kind: "prompt", rev: 1, state: "active", current_json_path: rj(PR, req(4)), current_photo_path: null },
  ];
  const files = {
    [rj(PLACE, req(3))]: { kind: "place", name: "새 카페", note: "창가", look: {}, id: PLACE, updatedAt: 300 },
    [rj(PR, req(4))]: { kind: "prompt", name: "아침", note: "커피", look: {}, id: PR, updatedAt: 200 },
  };
  const t = readFake({ rows, files, legacy: [{ id: PLACE, kind: "place", name: "옛 카페", note: "", look: {}, updatedAt: 100 }] });
  const r = await listVersioned(t.deps, t.legacyApi);
  assert.equal(r.status, 200);
  assert.deepEqual(r.body.items.map((i) => [i.id, i.kind, i.name, i.rev, i.versioned]), [[PLACE, "place", "새 카페", 2, true], [PR, "prompt", "아침", 1, true]]);
  assert.equal(r.body.items[0].imageUrl, `https://signed/${rp(PLACE, req(3))}`);
});

test("W-2 장소·프롬프트 수정(주입): 기준 버전으로 새 경로 저장 → rev 2, 새 요청 번호 경로, p_kind 실제 종류", async () => {
  const t = fake();
  await saveVersioned(t.deps, { kind: "place", name: "한강", note: "노을", image: JPG, itemId: ITEM, requestId: req(1) });
  const r = await saveVersioned(t.deps, { kind: "place", name: "한강 밤", note: "야경", itemId: ITEM, requestId: req(2), baseRev: 1 });
  assert.deepEqual([r.status, r.body.status, r.body.rev], [200, "committed", 2]);
  assert.equal(t.calls.prepareArgs.at(-1).p_kind, "place");
  assert.equal(t.items.get(`${U}|${ITEM}`).json, `${U}/library/${ITEM}.r-${req(2)}.json`);
  assert.equal(t.items.get(`${U}|${ITEM}`).photo, `${U}/library/${ITEM}.p-${req(1)}.jpg`, "사진을 안 보내면 그대로");
  const u = fake();
  await saveVersioned(u.deps, { kind: "prompt", name: "아침", note: "커피", itemId: ITEM, requestId: req(1) });
  const p = await saveVersioned(u.deps, { kind: "prompt", name: "아침", note: "차", itemId: ITEM, requestId: req(2), baseRev: 1 });
  assert.deepEqual([p.status, p.body.rev], [200, 2]);
});

test("W-3 삭제는 실제 종류로: kind 전달 시 장소 삭제 커밋, 빠지면 기존처럼 persona라 종류 충돌 409, 이상한 종류 400·DB 0", async () => {
  const t = fake();
  await saveVersioned(t.deps, { kind: "place", name: "한강", note: "노을", itemId: ITEM, requestId: req(1) });
  const miss = await deleteVersioned(t.deps, { itemId: ITEM, requestId: req(5), baseRev: 1 });
  assert.deepEqual([miss.status, miss.body.reason], [409, "kind"]);
  const ok = await deleteVersioned(t.deps, { itemId: ITEM, requestId: req(6), baseRev: 1, kind: "place" });
  assert.deepEqual([ok.status, ok.body.status, t.items.get(`${U}|${ITEM}`).state], [200, "committed", "deleted"]);
  const before = t.calls.rpc.length;
  assert.equal((await deleteVersioned(t.deps, { itemId: ITEM, requestId: req(7), baseRev: 2, kind: "video" })).status, 400);
  assert.equal(t.calls.rpc.length, before);
});
