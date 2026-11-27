// 구형 페르소나 복사·검증 모의 시험 — 2026-11-25, CC-SNS-01, Master AIF-PERSONA-COPY-LOCAL msg_0e5bd2d4b1fe(범위 msg_6d1061c75a59).
// 대상: src/lib/library/migrate.ts. 가짜 저장소·가짜 rpc(SQL 66da40065 계약 흉내). 라우트 연결·스위치·운영 0. 원본 삭제 0.
// ★ 알 수 없는 것: 실제 Supabase list 응답의 수정 정보 모양, 실제 업로드·재다운로드.
import test from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { register } from "node:module";

register("data:text/javascript," + encodeURIComponent(`export async function resolve(s, c, n) {
  try { return await n(s, c); } catch (e) { if (s.startsWith(".")) return n(s + ".ts", c); throw e; }
}`));
const { migrateLegacyPersonas, migrateRequestId, MIGRATE_BATCH } = await import("../src/lib/library/migrate.ts");

const U = "11111111-1111-4111-8111-111111111111";
const OTHER = "22222222-2222-4222-8222-222222222222";
const id = (n) => `aaaaaaaa-0000-4000-8000-${String(n).padStart(12, "0")}`;
const JPG = Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.alloc(40, 7)]);
const sha = (b) => createHash("sha256").update(b).digest("hex");

/** 구형 항목 하나: JSON(+사진) */
function legacyPersona(n, { photo = true, kind = "persona", ts = 1700000000000 } = {}) {
  const item = { kind, name: `인물${n}`, note: "", look: {}, id: id(n), updatedAt: ts, ...(photo ? { photo: `${id(n)}.${ts}.jpg` } : {}) };
  return { [`${U}/library/${id(n)}.json`]: Buffer.from(JSON.stringify(item)), ...(photo ? { [`${U}/library/${id(n)}.${ts}.jpg`]: JPG } : {}) };
}

function fake(initial = {}, { rows = {}, listError = false, listCount = null } = {}) {
  const files = new Map(Object.entries(initial));
  const items = new Map(Object.entries(rows)); // `${user}|${id}` → {state}
  const reqs = new Map();
  const calls = { upload: [], rpc: [], list: 0, quota: [] };
  const k = (u, x) => `${u}|${x}`;
  const bucket = {
    list: async (dir, opts) => {
      calls.list += 1;
      if (listError) return { data: null, error: { message: "x" } };
      if (calls.listHook) { const h = calls.listHook(calls.list); if (h) return h; } // 회차별 오류·불완전 주입
      const names = [...files.keys()].filter((p) => p.startsWith(`${dir}/`) && !p.slice(dir.length + 1).includes("/")).map((p) => ({ name: p.slice(dir.length + 1), updated_at: calls.updatedAt?.[p.slice(dir.length + 1)] ?? "2026-11-23T00:00:00Z", metadata: { size: files.get(p).length, eTag: calls.eTag?.[p.slice(dir.length + 1)] ?? `"${sha(files.get(p)).slice(0, 8)}"` } }));
      const padded = listCount ? Array.from({ length: listCount }, (_, i) => names[i] ?? { name: `pad${i}.bin`, metadata: { size: 1 } }) : names;
      return { data: padded.slice(0, opts?.limit ?? 100), error: null };
    },
    download: async (p) => (files.has(p) ? { data: new Blob([files.get(p)]), error: null } : { data: null, error: { message: "없음" } }),
    upload: async (p, bytes, opts) => {
      calls.upload.push(p);
      assert.equal(opts.upsert, false);
      if (files.has(p)) return { error: { statusCode: "409", message: "있음" } };
      files.set(p, Buffer.from(bytes));
      return { error: null };
    },
  };
  async function rpc(name, a) {
    calls.rpc.push(name);
    if (name === "aif_library_prepare") {
      assert.equal(a.p_op, "migrate"); assert.equal(a.p_kind, "persona"); assert.equal(a.p_user, U);
      const r = reqs.get(k(a.p_user, a.p_request));
      if (r) return r.p_fingerprint !== a.p_fingerprint ? { status: "fingerprint_mismatch" } : { status: r.status, replay: true, result_rev: r.result_rev };
      if (items.has(k(a.p_user, a.p_item))) return { status: "conflict", reason: "exists" };
      reqs.set(k(a.p_user, a.p_request), { ...a, status: "prepared", json: null, photo: null });
      return { status: "prepared" };
    }
    if (name === "aif_library_mark_upload") {
      const r = reqs.get(k(a.p_user, a.p_request));
      const cur = r[a.p_which];
      const ok = (a.p_state === "started" && cur === null && r.status === "prepared") || (a.p_state !== "started" && cur === "started");
      if (ok) r[a.p_which] = a.p_state;
      return { status: r.status, applied: ok, upload: r[a.p_which] };
    }
    if (name === "aif_library_commit") {
      const r = reqs.get(k(a.p_user, a.p_request));
      if (r.status !== "prepared") return { status: r.status, result_rev: r.result_rev };
      if ((r.p_staged_json && r.json === "failed") || (r.p_staged_photo && r.photo === "failed")) { r.status = "aborted"; return { status: "aborted", reason: "upload_failed" }; }
      if ((r.p_staged_json && r.json !== "finished") || (r.p_staged_photo && r.photo !== "finished")) return { status: "not_ready" };
      if (items.has(k(a.p_user, r.p_item))) { r.status = "aborted"; return { status: "aborted", reason: "exists" }; }
      items.set(k(a.p_user, r.p_item), { state: "active", json: r.p_staged_json, photo: r.p_staged_photo });
      r.status = "committed"; r.result_rev = 1;
      return { status: "committed", result_rev: 1 };
    }
    if (name === "aif_library_abort_source_changed") {
      // SQL e82fd32fe 계약 흉내: 회원·요청·지문 일치 + prepared migrate만 aborted(source_changed)
      calls.abort = (calls.abort ?? []).concat([a]);
      if (calls.abortThrows) throw new Error("lost");
      const r = reqs.get(k(a.p_user, a.p_request));
      if (!r) return { status: "missing", applied: false };
      if (r.p_fingerprint !== a.p_fingerprint) return { status: "fingerprint_mismatch", applied: false };
      if (r.status !== "prepared") return { status: r.status, reason: r.reason ?? null, applied: false };
      r.status = "aborted"; r.reason = "source_changed";
      return { status: "aborted", reason: "source_changed", applied: true };
    }
    throw new Error(name);
  }
  const deps = { bucket, rpc, userId: U, checkQuota: async (bytes) => { calls.quota.push(bytes); return { allowed: true, message: null }; } };
  return { deps, files, items, reqs, calls };
}
const run = (t, o) => migrateLegacyPersonas(t.deps, o);

test("목록이 1000건 이상(다음 쪽이 있을 수 있음)이거나 목록 오류면 복사 전체 보류 — DB 호출 0", async () => {
  const a = fake(legacyPersona(1), { listCount: 1000 });
  const r = await run(a);
  assert.deepEqual([r.held, r.copied], ["incomplete_list", 0]);
  assert.equal(a.calls.rpc.length, 0);
  const b = fake(legacyPersona(1), { listError: true });
  assert.equal((await run(b)).held, "list_error");
  assert.equal(b.calls.rpc.length, 0);
});

test("정상 복사: 정해진 새 경로·upsert false, 새 JSON은 사진 이름만 새 이름, 사진 바이트 동일, 원본 그대로·삭제 0", async () => {
  const init = legacyPersona(1);
  const t = fake(init);
  const r = await run(t);
  assert.equal(r.copied, 1);
  const rid = [...t.reqs.values()][0].p_request;
  const jp = `${U}/library/persona/${id(1)}/r-${rid}.json`, pp = `${U}/library/persona/${id(1)}/p-${rid}.jpg`;
  assert.deepEqual(t.calls.upload.sort(), [jp, pp].sort());
  assert.deepEqual(JSON.parse(t.files.get(jp)).photo, `p-${rid}.jpg`);
  assert.equal(JSON.parse(t.files.get(jp)).name, "인물1");
  assert.equal(sha(t.files.get(pp)), sha(JPG));
  for (const [p, b] of Object.entries(init)) assert.equal(sha(t.files.get(p)), sha(b), "원본 그대로");
  assert.equal(t.items.get(`${U}|${id(1)}`).state, "active");
});

test("요청 ID: 같은 원본이면 같은 ID(v5), 사진만 바뀌어도 다른 ID", () => {
  const g = { jsonSha: "a".repeat(64), jsonLen: 10, photoSha: "b".repeat(64), photoLen: 5, meta: "m" };
  const a = migrateRequestId(U, id(1), g);
  assert.equal(a, migrateRequestId(U, id(1), { ...g }));
  assert.notEqual(a, migrateRequestId(U, id(1), { ...g, photoSha: "c".repeat(64) }));
  assert.notEqual(a, migrateRequestId(U, id(1), { ...g, meta: "n" }));
  assert.match(a, /^[0-9a-f]{8}-[0-9a-f]{4}-5[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
});

test("한 번에 10건 이하, persona만(place·해석 불가 JSON은 건너뜀·원본 유지)", async () => {
  let init = {};
  for (let n = 1; n <= 12; n += 1) init = { ...init, ...legacyPersona(n, { photo: false }) };
  init = { ...init, ...legacyPersona(50, { kind: "place", photo: false }), [`${U}/library/${id(51)}.json`]: Buffer.from("{깨짐") };
  const t = fake(init);
  const r = await run(t);
  assert.equal(MIGRATE_BATCH, 10);
  assert.equal(r.copied, 10);
  assert.ok(![...t.reqs.values()].some((x) => x.p_item === id(50) || x.p_item === id(51)));
});

test("기존 행(active·deleted)이 있으면 복사 0·업로드 0·원본 유지(이중 계산 0)", async () => {
  const t = fake({ ...legacyPersona(1), ...legacyPersona(2) }, { rows: { [`${U}|${id(1)}`]: { state: "active" }, [`${U}|${id(2)}`]: { state: "deleted" } } });
  const r = await run(t);
  assert.deepEqual([r.copied, r.existing], [0, 2]);
  assert.equal(t.calls.upload.length, 0);
});

test("두 탭 동시 이관: 요청 하나·업로드 한 벌·커밋 하나", async () => {
  const t = fake(legacyPersona(1));
  const [a, b] = await Promise.all([run(t), run(t)]);
  assert.equal(t.reqs.size, 1);
  assert.equal(t.calls.upload.length, 2, "JSON·사진 한 벌");
  assert.equal(a.copied + b.copied + (a.inProgress ?? 0) + (b.inProgress ?? 0) >= 1, true);
  assert.equal(t.items.size, 1);
});

test("사진 이름이 규칙 밖이거나 예상 사진을 못 읽으면 실패(사진 없는 항목으로 복사하지 않음)", async () => {
  const bad = { [`${U}/library/${id(1)}.json`]: Buffer.from(JSON.stringify({ kind: "persona", name: "a", note: "", look: {}, id: id(1), updatedAt: 1, photo: "../../x.jpg" })) };
  const t = fake(bad);
  assert.deepEqual([(await run(t)).failed, t.calls.upload.length, t.calls.rpc.length], [1, 0, 0]);
  const missing = legacyPersona(2);
  delete missing[`${U}/library/${id(2)}.1700000000000.jpg`];
  const u = fake(missing);
  assert.deepEqual([(await run(u)).failed, u.calls.upload.length, u.items.size], [1, 0, 0]);
});

test("복사본 재읽기 해시가 다르면 failed 표시·커밋 aborted, 원본 유지", async () => {
  const t = fake(legacyPersona(1));
  const real = t.deps.bucket.upload;
  t.deps.bucket.upload = async (p, bytes, o) => real(p, p.endsWith(".jpg") ? Buffer.from("다른") : bytes, o);
  const r = await run(t);
  assert.deepEqual([r.copied, r.failed], [0, 1]);
  assert.equal([...t.reqs.values()][0].photo, "failed");
  assert.equal(t.items.size, 0);
});

test("커밋 직전 원본 재확인에서 세대가 바뀌면(사진만 바뀌어도) 커밋 0 — 즉시 폐기(abort_source_changed)로 aborted(ABORT-ADAPTER)", async () => {
  const t = fake(legacyPersona(1));
  const realDl = t.deps.bucket.download;
  let photoReads = 0;
  t.deps.bucket.download = async (p) => {
    if (p === `${U}/library/${id(1)}.1700000000000.jpg` && ++photoReads === 2) t.files.set(p, Buffer.concat([JPG, Buffer.from([1])]));
    return realDl(p);
  };
  const r = await run(t);
  assert.deepEqual([r.copied, r.changed], [0, 1]);
  assert.equal(t.calls.rpc.filter((n) => n === "aif_library_commit").length, 0);
  assert.equal([...t.reqs.values()][0].status, "aborted");
});

// ── 원본 변경 폐기 모의 연결(Master AIF-PERSONA-ABORT-ADAPTER msg_15b17f388d26) ──
/** 커밋 직전 재확인 때만 원본을 바꾸거나 읽기를 실패시키는 가짜 */
function recheckFake({ mode }) {
  const t = fake(legacyPersona(1));
  const realDl = t.deps.bucket.download;
  const photo = `${U}/library/${id(1)}.1700000000000.jpg`;
  let reads = 0;
  t.deps.bucket.download = async (p) => {
    if (p === photo && ++reads === 2) {
      if (mode === "change") t.files.set(p, Buffer.concat([JPG, Buffer.from([1])]));
      if (mode === "throw") throw new Error("network");
      if (mode === "error") return { data: null, error: { statusCode: "503" } };
    }
    return realDl(p);
  };
  return t;
}

test("A-1 재읽기 성공 + 명확한 세대 불일치에서만 abort 1회(세션 회원·기존 요청 ID·기대 지문) + 커밋 0", async () => {
  const t = recheckFake({ mode: "change" });
  const r = await run(t);
  const row = [...t.reqs.values()][0];
  assert.equal(t.calls.abort.length, 1);
  assert.deepEqual([t.calls.abort[0].p_user, t.calls.abort[0].p_request, t.calls.abort[0].p_fingerprint], [U, row.p_request, row.p_fingerprint]);
  assert.equal(t.calls.rpc.filter((n) => n === "aif_library_commit").length, 0);
  assert.deepEqual([r.changed, r.copied, row.status], [1, 0, "aborted"]);
});

test("A-2 재읽기 통신 실패(예외·불명 오류)는 abort 0·커밋 0·불명(unknown)으로 남김 — 요청은 prepared", async () => {
  for (const mode of ["throw", "error"]) {
    const t = recheckFake({ mode });
    const r = await run(t);
    assert.equal((t.calls.abort ?? []).length, 0, mode);
    assert.equal(t.calls.rpc.filter((n) => n === "aif_library_commit").length, 0, mode);
    assert.deepEqual([r.unknown, r.changed, [...t.reqs.values()][0].status], [1, 0, "prepared"], mode);
  }
});

test("A-3 abort 응답 유실은 같은 요청 ID 유지·자동 재시도 0·커밋 0(unknown)", async () => {
  const t = recheckFake({ mode: "change" });
  t.calls.abortThrows = true;
  const r = await run(t);
  assert.equal(t.calls.abort.length, 1, "재시도 0");
  assert.equal(t.calls.rpc.filter((n) => n === "aif_library_commit").length, 0);
  assert.deepEqual([r.unknown, r.changed], [1, 0]);
  // 다음 실행은 같은 원본 세대면 같은 요청 ID — 바뀐 원본이면 새 요청 ID(원본 세대 기반)
  const again = await run(t);
  assert.equal(again.copied + again.alreadyCopied + again.unknown + again.changed + again.inProgress >= 1, true);
});

test("A-4 abort가 이미 committed·다른 사유 aborted를 돌려주면 기존 결과 보존(새 복사로 세지 않음)", async () => {
  const t = recheckFake({ mode: "change" });
  const realRpc = t.deps.rpc;
  t.deps.rpc = async (n, a) => {
    if (n === "aif_library_abort_source_changed") { t.calls.abort = (t.calls.abort ?? []).concat([a]); return { status: "committed", applied: false }; }
    return realRpc(n, a);
  };
  const r = await run(t);
  assert.deepEqual([r.alreadyCopied, r.copied, r.changed], [1, 0, 0]);
  const u = recheckFake({ mode: "change" });
  const realU = u.deps.rpc;
  u.deps.rpc = async (n, a) => (n === "aif_library_abort_source_changed" ? { status: "aborted", reason: "stale", applied: false } : realU(n, a));
  const s = await run(u);
  assert.deepEqual([s.changed, s.copied], [1, 0]);
});

test("한도: 복사 직전 원본+복사본 크기로 검사, 막히면 그 항목 복사 0·나머지도 중단", async () => {
  const t = fake({ ...legacyPersona(1), ...legacyPersona(2) });
  t.deps.checkQuota = async (bytes) => { t.calls.quota.push(bytes); return { allowed: false, message: "부족" }; };
  const r = await run(t);
  assert.deepEqual([r.copied, r.quota], [0, 1]);
  assert.equal(t.calls.upload.length, 0);
  // 같은 요청의 기존 결과(이미 복사됨)를 먼저 확인한 뒤 실제 업로드 직전에 한도 — 막히면 업로드 표시·업로드 0(준비 상태로 남음)
  assert.deepEqual(t.calls.rpc, ["aif_library_prepare"]);
  assert.ok(t.calls.quota[0] >= JPG.length, "복사본 크기를 더해 검사");
});

test("다른 회원 폴더는 읽지도 쓰지도 않음", async () => {
  const t = fake({ ...legacyPersona(1), [`${OTHER}/library/${id(9)}.json`]: Buffer.from("{}") });
  await run(t);
  assert.ok(t.calls.upload.every((p) => p.startsWith(`${U}/`)));
  assert.ok(![...t.reqs.values()].some((x) => x.p_item === id(9)));
});

// ── 재개(Master msg_749cbbe91ab8): 상태 코드 정책 통일·예외 처리 ──
test("C-1 상태 코드는 정상 정수 또는 정확히 세 자리 숫자 문자열인 4xx(408·429 제외)만 확정 거절 — 배열·객체·자릿수 틀림은 unknown·started 보존·커밋 0", async () => {
  for (const [code, want] of [[[400], "started"], [{ v: 400 }, "started"], ["4000", "started"], [" 400", "started"], [400.5, "started"], ["408", "started"], [503, "started"], [400, "failed"], ["413", "failed"]]) {
    const t = fake(legacyPersona(1));
    t.deps.bucket.upload = async () => ({ error: { statusCode: code } });
    const r = await run(t);
    const row = [...t.reqs.values()][0];
    assert.equal(row.photo, want, JSON.stringify(code));
    if (want === "started") assert.deepEqual([r.unknown, r.copied, t.items.size], [1, 0, 0], JSON.stringify(code));
  }
});

test("C-2 목록 조회 예외는 전체 보류, 원본 내려받기 예외는 그 항목 실패(사진 없는 항목으로 복사 0)", async () => {
  const a = fake(legacyPersona(1));
  a.deps.bucket.list = async () => { throw new Error("network"); };
  assert.equal((await run(a)).held, "list_error");
  const b = fake(legacyPersona(1));
  const orig = b.deps.bucket.download;
  b.deps.bucket.download = async (p) => { if (p.endsWith(".jpg")) throw new Error("network"); return orig(p); };
  const r = await run(b);
  assert.deepEqual([r.failed, r.copied, b.calls.upload.length], [1, 0, 0]);
});

// ── 다음 묶음(Master msg_8d72fc2170dd): 10개 초과 대상의 이어 하기 ──
function many(n, { photo = false } = {}) { let o = {}; for (let i = 1; i <= n; i += 1) o = { ...o, ...legacyPersona(i, { photo }) }; return o; }

test("N-1 대상 12개: 1회차 새 복사 10·next 커서, 2회차(after=next) 나머지 2·next 없음 — 작업량은 회당 10 이하", async () => {
  const t = fake(many(12));
  const a = await run(t);
  assert.deepEqual([a.copied, a.alreadyCopied, typeof a.next], [10, 0, "string"]);
  const b = await run(t, { after: a.next });
  assert.deepEqual([b.copied, b.alreadyCopied, b.next], [2, 0, null]);
  assert.equal(t.items.size, 12);
});

test("N-2 커서 없이 같은 기본 순서로 다시 부르면 앞 10개는 이미 복사됨(replay)으로 따로 세고 새 복사 0 — 그래서 커서가 필요", async () => {
  const t = fake(many(12));
  const a = await run(t);
  const again = await run(t);
  assert.deepEqual([again.copied, again.alreadyCopied, again.next], [0, 10, a.next]);
});

test("N-3 같은 커서로 두 번(재진입·동시) 불러도 중복 복사 0 — 요청 ID가 원본 세대로 고정", async () => {
  const t = fake(many(12));
  const a = await run(t);
  const [b, c] = await Promise.all([run(t, { after: a.next }), run(t, { after: a.next })]);
  assert.equal(t.items.size, 12);
  assert.equal(b.copied + c.copied + b.alreadyCopied + c.alreadyCopied + (b.inProgress ?? 0) + (c.inProgress ?? 0), 4);
  assert.equal(new Set(t.calls.upload).size, t.calls.upload.length, "같은 경로 업로드 두 번 0");
});

test("N-4 기존 행·실패·대상 아님이 섞인 순서에서도 커서는 마지막으로 다룬 id, 다음 회차가 이어서 끝까지", async () => {
  let init = many(14);
  init = { ...init, ...legacyPersona(30, { kind: "place", photo: false }), [`${U}/library/${id(31)}.json`]: Buffer.from("{깨짐") };
  // 3번은 사진 이름이 규칙 밖 → 실패
  init[`${U}/library/${id(3)}.json`] = Buffer.from(JSON.stringify({ kind: "persona", name: "x", note: "", look: {}, id: id(3), updatedAt: 1, photo: "bad.jpg" }));
  const t = fake(init, { rows: { [`${U}|${id(5)}`]: { state: "active" }, [`${U}|${id(6)}`]: { state: "deleted" } } });
  const reports = [];
  let after;
  for (let i = 0; i < 4; i += 1) {
    const r = await run(t, after ? { after } : {});
    reports.push(r);
    if (!r.next) break;
    after = r.next;
  }
  const sum = (k) => reports.reduce((s, r) => s + (r[k] ?? 0), 0);
  assert.deepEqual([sum("copied"), sum("existing"), sum("failed")], [11, 2, 1]);
  assert.ok(reports.every((r) => r.copied + r.existing + r.failed + r.alreadyCopied <= 10));
  assert.equal(reports.at(-1).next, null);
  // 원본 삭제 0
  for (const p of Object.keys(init)) assert.ok(t.files.has(p));
});

test("N-5 한도에 막혀 멈추면 커서는 막힌 항목 앞에서 멈춰 다음 회차가 그 항목부터 다시", async () => {
  const t = fake(many(3));
  let calls = 0;
  t.deps.checkQuota = async () => ({ allowed: ++calls !== 2, message: "부족" });
  const a = await run(t);
  assert.deepEqual([a.copied, a.quota], [1, 1]);
  assert.equal(a.next, id(1), "막힌 2번 앞");
  t.deps.checkQuota = async () => ({ allowed: true, message: null });
  const b = await run(t, { after: a.next });
  assert.deepEqual([b.copied, b.next], [2, null]);
});

test("첫 항목의 한도 중단은 완료와 구분하고, 확인할 수 없는 응답으로 업로드하지 않는다", async () => {
  for (const [check, reason] of [
    [async () => ({ allowed: false }), "quota"],
    [async () => ({}), "quota_unavailable"],
    [async () => ({ allowed: "true" }), "quota_unavailable"],
    [async () => { throw new Error("quota check unavailable"); }, "quota_unavailable"],
  ]) {
    const t = fake(many(2));
    t.deps.checkQuota = check;
    const r = await run(t);
    assert.deepEqual([r.held, r.next, r.quota, r.copied], [reason, null, 1, 0]);
    assert.equal(t.calls.upload.length, 0);
    assert.deepEqual(t.calls.rpc, ["aif_library_prepare"]);
  }
});

test("용량 확인이 복구돼도 이미 폐기된 요청을 다시 만들거나 넘어가지 않는다", async () => {
  const t = fake(many(2));
  t.deps.checkQuota = async () => ({ allowed: false });
  assert.equal((await run(t)).held, "quota");
  const prepare = t.deps.rpc;
  t.deps.rpc = async (name, input) => name === "aif_library_prepare"
    ? { status: "aborted", reason: "stale" }
    : prepare(name, input);
  t.deps.checkQuota = async () => ({ allowed: true });
  const r = await run(t);
  assert.deepEqual([r.held, r.next, r.copied], ["needs_review", null, 0]);
  assert.equal(t.calls.upload.length, 0);
  assert.equal(t.reqs.size, 1);
});

// ── 최신 메타데이터·폐기 응답 판정(Master msg_cd943a7910da · Mac msg_c513419d5297) ──
const JNAME = (n) => `${id(n)}.json`;
const PNAME = (n) => `${id(n)}.1700000000000.jpg`;

test("M-1 원본 재판정은 최신 메타데이터로 — 바이트가 같아도 수정 시각이나 ETag가 바뀌면 확정 변경: abort 1·커밋 0", async () => {
  for (const change of ["updated_at", "eTag", "photoETag"]) {
    const t = fake(legacyPersona(1));
    t.calls.listHook = (n) => {
      if (n >= 2) {
        if (change === "updated_at") t.calls.updatedAt = { [JNAME(1)]: "2026-11-25T10:00:00Z" };
        if (change === "eTag") t.calls.eTag = { [JNAME(1)]: '"zzzz"' };
        if (change === "photoETag") t.calls.eTag = { [PNAME(1)]: '"yyyy"' };
      }
      return null;
    };
    const r = await run(t);
    assert.equal((t.calls.abort ?? []).length, 1, change);
    assert.equal(t.calls.rpc.filter((x) => x === "aif_library_commit").length, 0, change);
    assert.deepEqual([r.changed, r.copied], [1, 0], change);
  }
});

test("M-2 재판정 목록이 오류·불완전·해당 파일 누락(비일관)이면 unknown — abort 0·커밋 0", async () => {
  const cases = {
    error: (n) => (n >= 2 ? { data: null, error: { message: "x" } } : null),
    throws: (n) => { if (n >= 2) throw new Error("network"); return null; },
    incomplete: (n) => (n >= 2 ? { data: Array.from({ length: 1000 }, (_, i) => ({ name: `pad${i}.bin` })), error: null } : null),
    missing: (n) => (n >= 2 ? { data: [], error: null } : null),
  };
  for (const [name, hook] of Object.entries(cases)) {
    const t = fake(legacyPersona(1));
    t.calls.listHook = hook;
    const r = await run(t);
    assert.equal((t.calls.abort ?? []).length, 0, name);
    assert.equal(t.calls.rpc.filter((x) => x === "aif_library_commit").length, 0, name);
    assert.deepEqual([r.unknown, r.changed, r.copied], [1, 0, 0], name);
  }
});

test("M-3 abort 응답은 유효한 committed·aborted만 집계 — 빈 객체·status 누락·이상 값·null·missing은 같은 ID unknown, 재호출 0", async () => {
  for (const reply of [{}, { applied: true }, { status: "weird" }, null, { status: "missing", applied: false }, { status: "aborted" }]) {
    const t = recheckFake({ mode: "change" });
    const realRpc = t.deps.rpc;
    let n = 0;
    t.deps.rpc = async (name, a) => (name === "aif_library_abort_source_changed" ? (n += 1, reply) : realRpc(name, a));
    const r = await run(t);
    assert.equal(n, 1, JSON.stringify(reply));
    assert.deepEqual([r.unknown, r.changed, r.alreadyCopied], [1, 0, 0], JSON.stringify(reply));
  }
});

test("M-4 정상 재읽기(메타데이터 그대로)는 커밋하고, 12개 커서 이어 하기도 그대로", async () => {
  const t = fake(legacyPersona(1));
  const r = await run(t);
  assert.deepEqual([r.copied, (t.calls.abort ?? []).length], [1, 0]);
  let init = {};
  for (let n = 1; n <= 12; n += 1) init = { ...init, ...legacyPersona(n, { photo: false }) };
  const u = fake(init);
  const a = await run(u);
  const b = await run(u, { after: a.next });
  assert.deepEqual([a.copied, b.copied, b.next], [10, 2, null]);
});

// ── 저장소 목록 항목 검증(Master msg_135adc765324 · Mac msg_5197bbd7b5a7) ──
const BAD_ENTRIES = { null: null, number: 7, string: "x.json", emptyName: { name: "" }, numberName: { name: 12 }, slashName: { name: "a/b.json" } };

test("L-1 초기 목록에 null·비객체·빈/이상한 이름이 있으면 held(incomplete_list) — 예약·준비 0, 예외 0", async () => {
  for (const [label, bad] of Object.entries(BAD_ENTRIES)) {
    const t = fake(legacyPersona(1));
    t.calls.listHook = (n) => (n === 1 ? { data: [{ name: `${id(1)}.json`, metadata: { size: 1 } }, bad], error: null } : null);
    const r = await run(t);
    assert.deepEqual([r.held, r.copied], ["incomplete_list", 0], label);
    assert.equal(t.calls.rpc.length, 0, label);
  }
});

test("L-2 같은 이름이 충돌 정보로 두 번 나오면 held, 정보가 같은 중복·폴더(metadata null)·metadata 옵션 누락은 정상", async () => {
  const t = fake(legacyPersona(1));
  t.calls.listHook = (n) => (n === 1 ? { data: [{ name: `${id(1)}.json`, metadata: { size: 1, eTag: '"a"' } }, { name: `${id(1)}.json`, metadata: { size: 2, eTag: '"b"' } }], error: null } : null);
  assert.equal((await run(t)).held, "incomplete_list");
  const u = fake(legacyPersona(1));
  const realList = u.deps.bucket.list;
  u.deps.bucket.list = async (dir, o) => {
    const r = await realList(dir, o);
    return { data: [...r.data, r.data[0], { name: "persona", id: null, metadata: null }, { name: "x.bin" }], error: null };
  };
  const ok = await run(u);
  assert.equal(ok.held, undefined);
  assert.equal(ok.copied, 1);
});

test("L-3 최신(재판정) 목록에 null·이상 항목이 있으면 unknown — 현재 항목 abort 0·커밋 0, 예외 0", async () => {
  for (const [label, bad] of Object.entries(BAD_ENTRIES)) {
    const t = fake(legacyPersona(1));
    const realList = t.deps.bucket.list;
    let n = 0;
    t.deps.bucket.list = async (dir, o) => { n += 1; const r = await realList(dir, o); return n >= 2 ? { data: [...r.data, bad], error: null } : r; };
    const r = await run(t);
    assert.deepEqual([r.unknown, r.copied, (t.calls.abort ?? []).length], [1, 0, 0], label);
    assert.equal(t.calls.rpc.filter((x) => x === "aif_library_commit").length, 0, label);
  }
});

// ── 메타데이터 정규 비교·자료형(Master msg_0150f21419c1 · Mac msg_5fce51cf99b4) ──
test("T-1 같은 값의 메타데이터는 속성 순서가 달라도 같은 중복(정상 복사), 값이 다르면 held", async () => {
  const t = fake(legacyPersona(1));
  const real = t.deps.bucket.list;
  t.deps.bucket.list = async (dir, o) => {
    const r = await real(dir, o);
    const j = r.data.find((e) => e.name === `${id(1)}.json`);
    return { data: [...r.data, { name: j.name, metadata: { eTag: j.metadata.eTag, size: j.metadata.size }, updated_at: j.updated_at }], error: null };
  };
  assert.equal((await run(t)).copied, 1);
});

test("T-2 size는 음이 아닌 유한 정수만, eTag·updated_at은 문자열(또는 결측)만 — 아니면 초기 held·재판정 unknown(abort·커밋 0)", async () => {
  const bads = [{ size: "10" }, { size: -1 }, { size: 1.5 }, { size: Infinity }, { eTag: 5 }, { eTag: {} }];
  for (const md of bads) {
    const t = fake(legacyPersona(1));
    t.calls.listHook = (n) => (n === 1 ? { data: [{ name: `${id(1)}.json`, metadata: md }], error: null } : null);
    const r = await run(t);
    assert.deepEqual([r.held, t.calls.rpc.length], ["incomplete_list", 0], JSON.stringify(md));
  }
  for (const entry of [{ updated_at: 123 }, { updated_at: {} }]) {
    const t = fake(legacyPersona(1));
    t.calls.listHook = (n) => (n === 1 ? { data: [{ name: `${id(1)}.json`, ...entry }], error: null } : null);
    assert.equal((await run(t)).held, "incomplete_list", JSON.stringify(entry));
  }
  const u = fake(legacyPersona(1));
  const real = u.deps.bucket.list;
  let n = 0;
  u.deps.bucket.list = async (dir, o) => { n += 1; const r = await real(dir, o); return n >= 2 ? { data: r.data.map((e) => ({ ...e, metadata: { ...e.metadata, size: String(e.metadata.size) } })), error: null } : r; };
  const r = await run(u);
  assert.deepEqual([r.unknown, (u.calls.abort ?? []).length, u.calls.rpc.filter((x) => x === "aif_library_commit").length], [1, 0, 0]);
});

test("T-3 세대 지문은 분리된 구조 — 이어 붙이면 같아지는 두 메타데이터도 다른 요청 ID, 폴더 null·옵션 누락은 정상", async () => {
  const base = { jsonSha: "a".repeat(64), jsonLen: 1, photoSha: null, photoLen: 0 };
  const a = migrateRequestId(U, id(1), { ...base, meta: { json: { updated_at: "a|", size: null, eTag: "b" }, photo: null } });
  const b = migrateRequestId(U, id(1), { ...base, meta: { json: { updated_at: "a", size: null, eTag: "|b" }, photo: null } });
  assert.notEqual(a, b);
  const t = fake(legacyPersona(1, { photo: false }));
  const real = t.deps.bucket.list;
  t.deps.bucket.list = async (dir, o) => { const r = await real(dir, o); return { data: [...r.data.map((e) => ({ name: e.name })), { name: "persona", id: null, metadata: null }], error: null }; };
  assert.equal((await run(t)).copied, 1, "metadata·updated_at 없이도 정상");
});
