// 세 종류 공용 신규 예약 경계 모의 시험 — 2026-11-25, CC-SNS-01, Master AIF-PERSONA-CAP-LOCAL msg_74b52f199b59(설계 msg_0e8129dc398a).
// 대상: src/lib/library/createGate.ts(라우트 연결 0). 가짜 rpc가 SQL prepare(e82fd32fe 127~134줄)의 합산식·회원 잠금·replay 우선을 흉내.
// 업로드·커밋·실제 저장 0. ★ 알 수 없는 것: 실제 PostgREST 응답, 실제 advisory 잠금(SQL 격리 시험 P8이 별도로 검증).
import test from "node:test";
import assert from "node:assert/strict";
import { register } from "node:module";

register("data:text/javascript," + encodeURIComponent(`export async function resolve(s, c, n) {
  try { return await n(s, c); } catch (e) { if (s.startsWith(".")) return n(s + ".ts", c); throw e; }
}`));
const { reserveCreate, enumerateLegacyIds } = await import("../src/lib/library/createGate.ts");

const U = "11111111-1111-4111-8111-111111111111";
const OTHER = "22222222-2222-4222-8222-222222222222";
let seq = 0;
const uid = (tag) => `${tag.repeat(8)}-0000-4000-8000-${String(++seq).padStart(12, "0")}`;
const FP = "a".repeat(64), FP2 = "b".repeat(64);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/** SQL 계약 흉내: 회원 잠금(직렬화) 안에서 replay 우선 → 합산(active + prepared create + 행 없는 구형 id) ≥ 50이면 limit */
function fake({ active = [], tomb = [], legacyFiles = [], listError = false, listCount = null, requests = {} } = {}) {
  const items = new Map([...active.map((x) => [x, "active"]), ...tomb.map((x) => [x, "deleted"])]);
  const reqs = new Map(Object.entries(requests));
  const calls = { prepare: [], list: 0, getRequest: 0 };
  let lock = Promise.resolve();
  const rpc = async (name, a) => {
    assert.equal(name, "aif_library_prepare");
    calls.prepare.push(a);
    const run = lock.then(async () => {
      await sleep(5); // 잠금 안에서 시간이 걸려도 직렬화되는지
      const r = reqs.get(a.p_request);
      if (r) return r.fingerprint !== a.p_fingerprint ? { status: "fingerprint_mismatch" } : { status: r.status, replay: true, result_rev: r.result_rev };
      if (items.has(a.p_item)) return { status: "conflict", reason: "exists" };
      const prepared = [...reqs.values()].filter((x) => x.status === "prepared" && x.op === "create").length;
      const activeN = [...items.values()].filter((s) => s === "active").length;
      const legacyN = [...new Set(a.p_legacy_ids)].filter((x) => !items.has(x)).length;
      if (activeN + prepared + legacyN >= 50) return { status: "limit" };
      reqs.set(a.p_request, { fingerprint: a.p_fingerprint, status: "prepared", op: "create" });
      return { status: "prepared" };
    });
    lock = run.catch(() => {});
    return run;
  };
  const bucket = {
    list: async (dir, opts) => {
      calls.list += 1;
      assert.equal(dir, `${U}/library`);
      if (listError) return { data: null, error: { message: "x" } };
      const names = [...legacyFiles.map((x) => ({ name: `${x}.json` })), ...legacyFiles.map((x) => ({ name: `${x}.1700.jpg` })), { name: "persona" }, { name: "not-a-uuid.json" }];
      const out = listCount ? Array.from({ length: listCount }, (_, i) => names[i] ?? { name: `pad${i}.bin` }) : names;
      return { data: out.slice(0, opts.limit), error: null };
    },
  };
  const deps = {
    bucket, rpc, userId: U,
    getRequestRow: async (requestId) => { calls.getRequest += 1; const r = reqs.get(requestId); return r ? { fingerprint: r.fingerprint, status: r.status, result_rev: r.result_rev ?? null } : null; },
  };
  return { deps, calls, reqs, items };
}
const actives = (n) => Array.from({ length: n }, () => uid("e"));

test("G-1 세 종류 같은 입력·같은 호출 경계: 정해진 경로 규약, 세션 회원만, 구형 후보 id는 완전 열거·중복 제거·uuid .json만", async () => {
  const leg = [uid("d"), uid("d")];
  for (const kind of ["persona", "place", "prompt"]) {
    const t = fake({ legacyFiles: leg });
    const item = uid("b"), req = uid("c");
    const r = await reserveCreate(t.deps, { kind, itemId: item, requestId: req, fingerprint: FP, photoExt: "png", userId: OTHER });
    assert.equal(r.status, "reserved", kind);
    const a = t.calls.prepare[0];
    assert.equal(a.p_user, U, "세션 회원만");
    assert.deepEqual([a.p_op, a.p_kind, a.p_photo_mode], ["create", kind, "new"]);
    const base = kind === "persona" ? `${U}/library/persona/${item}/` : `${U}/library/${item}.`;
    assert.equal(a.p_staged_json, kind === "persona" ? `${base}r-${req}.json` : `${base}r-${req}.json`);
    assert.equal(a.p_staged_photo, `${base}p-${req}.png`);
    assert.deepEqual([...a.p_legacy_ids].sort(), [...leg].sort());
  }
  assert.deepEqual((await enumerateLegacyIds(fake({ legacyFiles: [leg[0], leg[0]] }).deps)).ids, [leg[0]]);
});

test("G-2 49개(활성 47 + 행 없는 구형 2)에서 서로 다른 종류 두 생성을 동시에 → 하나만 reserved, 하나는 limit", async () => {
  const t = fake({ active: actives(47), legacyFiles: [uid("d"), uid("d")] });
  const [a, b] = await Promise.all([
    reserveCreate(t.deps, { kind: "persona", itemId: uid("b"), requestId: uid("c"), fingerprint: FP }),
    reserveCreate(t.deps, { kind: "prompt", itemId: uid("b"), requestId: uid("c"), fingerprint: FP }),
  ]);
  assert.deepEqual([a.status, b.status].sort(), ["limit", "reserved"]);
  assert.equal([...t.reqs.values()].filter((x) => x.status === "prepared").length, 1);
});

test("G-3 신규인데 루트 목록이 오류·1000건 이상(불완전)이면 예약·파일 쓰기 0(prepare 호출 0)", async () => {
  for (const opt of [{ listError: true }, { listCount: 1000 }]) {
    const t = fake(opt);
    const r = await reserveCreate(t.deps, { kind: "place", itemId: uid("b"), requestId: uid("c"), fingerprint: FP });
    assert.deepEqual([r.status, r.httpStatus], ["legacy_unknown", 503], JSON.stringify(opt));
    assert.equal(t.calls.prepare.length, 0);
  }
});

test("G-4 기존 요청 재문의는 목록 실패와 무관하게 처음 결과(committed) — 지문이 다르면 422·prepare 0", async () => {
  const req = uid("c");
  const t = fake({ listError: true, requests: { [req]: { fingerprint: FP, status: "committed", op: "create", result_rev: 1 } } });
  const r = await reserveCreate(t.deps, { kind: "persona", itemId: uid("b"), requestId: req, fingerprint: FP });
  assert.deepEqual([r.status, r.replay, r.rev], ["committed", true, 1]);
  assert.equal(t.calls.list, 0, "재문의는 목록을 읽지 않음");
  const m = await reserveCreate(t.deps, { kind: "persona", itemId: uid("b"), requestId: req, fingerprint: FP2 });
  assert.deepEqual([m.status, m.httpStatus], ["fingerprint_mismatch", 422]);
  assert.equal(t.calls.prepare.length, 1, "지문 불일치는 prepare 0");
});

test("G-5 이관된 항목(활성 행 + 구형 파일)·삭제 표식(삭제 행 + 구형 파일)은 두 번 세지 않음", async () => {
  const migrated = uid("e"), tombId = uid("f");
  const t = fake({ active: [...actives(48), migrated], tomb: [tombId], legacyFiles: [migrated, tombId] });
  // 활성 49 + (구형 2개 모두 행 있음 → 0) = 49 → 하나 더 가능
  const r = await reserveCreate(t.deps, { kind: "place", itemId: uid("b"), requestId: uid("c"), fingerprint: FP });
  assert.equal(r.status, "reserved");
  const r2 = await reserveCreate(t.deps, { kind: "persona", itemId: uid("b"), requestId: uid("c"), fingerprint: FP });
  assert.equal(r2.status, "limit");
});

test("G-6 잘못된 종류·번호·지문·확장자는 400(호출 0), 요청 행 조회 예외는 503 unknown(prepare 0)", async () => {
  const t = fake();
  for (const bad of [{ kind: "video" }, { itemId: "x" }, { requestId: uid("c").toUpperCase() }, { fingerprint: "zz" }, { photoExt: "gif" }]) {
    const r = await reserveCreate(t.deps, { kind: "persona", itemId: uid("b"), requestId: uid("c"), fingerprint: FP, ...bad });
    assert.equal(r.httpStatus, 400, JSON.stringify(bad));
  }
  assert.deepEqual([t.calls.prepare.length, t.calls.getRequest, t.calls.list], [0, 0, 0]);
  const u = fake();
  u.deps.getRequestRow = async () => { throw new Error("db"); };
  const r = await reserveCreate(u.deps, { kind: "prompt", itemId: uid("b"), requestId: uid("c"), fingerprint: FP });
  assert.deepEqual([r.status, r.httpStatus], ["unknown", 503]);
  assert.equal(u.calls.prepare.length, 0);
});

// ── 저장소 목록 항목 검증(Master msg_135adc765324 · Mac msg_5197bbd7b5a7) ──
test("G-7 후보 열거 목록에 null·비객체·빈/이상한 이름·충돌 중복이 있으면 legacy_unknown(prepare 0), 이미 완료 재문의는 그대로 복구", async () => {
  const bads = [null, 7, "x.json", { name: "" }, { name: 12 }, { name: "a/b.json" }];
  const dup = uid("d");
  for (const bad of [...bads, "DUP"]) {
    const t = fake({ legacyFiles: [dup] });
    const realList = t.deps.bucket.list;
    t.deps.bucket.list = async (dir, o) => {
      const r = await realList(dir, o);
      const extra = bad === "DUP" ? [{ name: `${dup}.json`, metadata: { size: 99 } }] : [bad];
      return { data: [...r.data.map((e) => (e.name === `${dup}.json` ? { ...e, metadata: { size: 1 } } : e)), ...extra], error: null };
    };
    const r = await reserveCreate(t.deps, { kind: "prompt", itemId: uid("b"), requestId: uid("c"), fingerprint: FP });
    assert.deepEqual([r.status, t.calls.prepare.length], ["legacy_unknown", 0], JSON.stringify(bad));
  }
  const req = uid("c");
  const u = fake({ requests: { [req]: { fingerprint: FP, status: "committed", op: "create", result_rev: 1 } } });
  u.deps.bucket.list = async () => ({ data: [null], error: null });
  assert.equal((await reserveCreate(u.deps, { kind: "persona", itemId: uid("b"), requestId: req, fingerprint: FP })).status, "committed");
});

test("G-8 정상 Supabase 형태(폴더 metadata null·정보가 같은 중복·metadata 옵션 누락)는 그대로 열거", async () => {
  const a = uid("d");
  const t = fake({ legacyFiles: [a] });
  const realList = t.deps.bucket.list;
  t.deps.bucket.list = async (dir, o) => { const r = await realList(dir, o); return { data: [...r.data, r.data[0], { name: "persona", id: null, metadata: null }], error: null }; };
  const e = await enumerateLegacyIds(t.deps);
  assert.deepEqual([e.ok, e.ids], [true, [a]]);
});

// ── 메타데이터 정규 비교·자료형(Master msg_0150f21419c1 · Mac msg_5fce51cf99b4) ──
test("G-9 같은 값의 메타데이터는 속성 순서가 달라도 같은 중복으로 정상 열거, 자료형이 틀리면 legacy_unknown(prepare 0)·완료 재문의는 복구", async () => {
  const a = uid("d");
  const t = fake({ legacyFiles: [a] });
  const real = t.deps.bucket.list;
  t.deps.bucket.list = async (dir, o) => {
    const r = await real(dir, o);
    return { data: [...r.data.map((e) => (e.name === `${a}.json` ? { name: e.name, metadata: { size: 3, eTag: '"e"' } } : e)), { name: `${a}.json`, metadata: { eTag: '"e"', size: 3 } }], error: null };
  };
  const e = await enumerateLegacyIds(t.deps);
  assert.deepEqual([e.ok, e.ids], [true, [a]]);
  for (const md of [{ size: "3" }, { size: -1 }, { size: 0.5 }, { eTag: 7 }]) {
    const u = fake({ legacyFiles: [a] });
    u.deps.bucket.list = async () => ({ data: [{ name: `${a}.json`, metadata: md }], error: null });
    const r = await reserveCreate(u.deps, { kind: "place", itemId: uid("b"), requestId: uid("c"), fingerprint: FP });
    assert.deepEqual([r.status, u.calls.prepare.length], ["legacy_unknown", 0], JSON.stringify(md));
  }
  const req = uid("c");
  const w = fake({ requests: { [req]: { fingerprint: FP, status: "committed", op: "create", result_rev: 1 } } });
  w.deps.bucket.list = async () => ({ data: [{ name: `${a}.json`, metadata: { size: "3" } }], error: null });
  assert.equal((await reserveCreate(w.deps, { kind: "persona", itemId: uid("b"), requestId: req, fingerprint: FP })).status, "committed");
});
