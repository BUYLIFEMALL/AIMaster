// 페르소나·소재 임시 파일 회수 실행기 모의 시험 — 2026-11-25, CC-SNS-01, Master AIF-PERSONA-RECLAIM-LOCAL msg_ca685c578bff(설계 msg_b8b46032ea29).
// 대상: src/lib/library/reclaim.ts(호출하는 곳 0). 가짜 rpc(SQL e82fd32fe의 abort_stale·reclaim_candidates·reclaim_done 계약 흉내)·가짜 저장소.
// 실제 저장소·파일 삭제·스케줄·라우트·SQL 0. ★ 알 수 없는 것: 실제 Supabase remove·list(search) 응답 모양(Lab 확인 필요 — 연결 차단 조건).
import test from "node:test";
import assert from "node:assert/strict";
import { register } from "node:module";

register("data:text/javascript," + encodeURIComponent(`export async function resolve(s, c, n) {
  try { return await n(s, c); } catch (e) { if (s.startsWith(".")) return n(s + ".ts", c); throw e; }
}`));
const { runReclaim, reclaimPathOk, RECLAIM_LIMIT } = await import("../src/lib/library/reclaim.ts");

let seq = 0;
const uid = (tag) => `${tag.repeat(8)}-0000-4000-8000-${String(++seq).padStart(12, "0")}`;
const U = uid("a"), OTHER = uid("a");
const pj = (u, item, req) => `${u}/library/persona/${item}/r-${req}.json`;
const pp = (u, item, req, ext = "jpg") => `${u}/library/persona/${item}/p-${req}.${ext}`;
const rj = (u, item, req) => `${u}/library/${item}.r-${req}.json`;
const rp = (u, item, req, ext = "png") => `${u}/library/${item}.p-${req}.${ext}`;

/** 후보 한 줄 */
const cand = (o) => ({ user_id: U, request_id: uid("c"), which: "json", ready: true, ...o });

function fake(candidates, { files = null } = {}) {
  const present = new Set(files ?? candidates.filter((c) => c && typeof c.path === "string").map((c) => c.path));
  const calls = { rpc: [], remove: [], list: [], done: [] };
  const log = [];
  const rpc = async (name, a) => {
    calls.rpc.push([name, a]);
    if (name === "aif_library_abort_stale") return [];
    if (name === "aif_library_reclaim_candidates") return candidates;
    if (name === "aif_library_reclaim_done") { calls.done.push(a); return true; }
    throw new Error(name);
  };
  const bucket = {
    remove: async (paths) => { calls.remove.push(...paths); for (const p of paths) present.delete(p); return { data: paths.map((p) => ({ name: p })), error: null }; },
    list: async (dir, opts) => {
      calls.list.push([dir, opts]);
      const names = [...present].filter((p) => p.startsWith(`${dir}/`) && !p.slice(dir.length + 1).includes("/")).map((p) => ({ name: p.slice(dir.length + 1), metadata: { size: 1 } }));
      return { data: names.filter((e) => !opts?.search || e.name.includes(opts.search)), error: null };
    },
  };
  const deps = { rpc, bucket, log: (m) => log.push(m) };
  return { deps, calls, present, log };
}

test("R-1 ready staged: 삭제 성공 + 정확한 이름 부재 확인 뒤에만 done 1회(부재 확인 true), 순서 abort_stale(3600,100) → candidates(100,600)", async () => {
  const item = uid("b"), req = uid("c");
  const t = fake([cand({ request_id: req, which: "json", path: pj(U, item, req) })]);
  const r = await runReclaim(t.deps);
  assert.deepEqual(t.calls.rpc.slice(0, 2), [
    ["aif_library_abort_stale", { p_lease_seconds: 3600, p_limit: 100 }],
    ["aif_library_reclaim_candidates", { p_limit: 100, p_superseded_grace_seconds: 600 }],
  ]);
  assert.deepEqual(t.calls.done, [{ p_user: U, p_request: req, p_which: "json", p_absent_confirmed: true }]);
  assert.deepEqual([r.removed, r.done], [1, 1]);
  assert.equal(RECLAIM_LIMIT, 100);
});

test("R-2 ready=false(시작만 기록)는 삭제·부재 확인까지만, done 0(kept)", async () => {
  const item = uid("b"), req = uid("c");
  const t = fake([cand({ request_id: req, which: "photo", ready: false, path: pp(U, item, req) })]);
  const r = await runReclaim(t.deps);
  assert.deepEqual([t.calls.remove.length, t.calls.done.length, r.kept, r.done], [1, 0, 1, 0]);
});

test("R-3 삭제 오류·예외는 done 0(다음 회차 재확인), 결과 값이 없는 응답도 보류", async () => {
  for (const mode of ["error", "throw", "empty"]) {
    const item = uid("b"), req = uid("c");
    const t = fake([cand({ request_id: req, path: pj(U, item, req) })]);
    t.deps.bucket.remove = async () => { if (mode === "throw") throw new Error("x"); return mode === "error" ? { data: null, error: { message: "x" } } : undefined; };
    const r = await runReclaim(t.deps);
    assert.deepEqual([t.calls.done.length, r.failed], [0, 1], mode);
  }
});

test("R-4 부재 확인이 오류·예외·불완전(100건 이상)·이상 항목·이름 아직 있음이면 done 0(unconfirmed)", async () => {
  const modes = {
    error: () => ({ data: null, error: { message: "x" } }),
    throw: () => { throw new Error("x"); },
    incomplete: () => ({ data: Array.from({ length: 100 }, (_, i) => ({ name: `p${i}` })), error: null }),
    nullEntry: () => ({ data: [null], error: null }),
    notObject: () => ({ data: "x", error: null }),
  };
  for (const [name, fn] of Object.entries(modes)) {
    const item = uid("b"), req = uid("c");
    const t = fake([cand({ request_id: req, path: pj(U, item, req) })]);
    t.deps.bucket.list = async () => fn();
    const r = await runReclaim(t.deps);
    assert.deepEqual([t.calls.done.length, r.unconfirmed], [0, 1], name);
  }
  // 삭제가 성공이라 했지만 목록에 정확한 이름이 남아 있음
  const item = uid("b"), req = uid("c"), path = pj(U, item, req);
  const t = fake([cand({ request_id: req, path })]);
  t.deps.bucket.remove = async (ps) => ({ data: ps, error: null }); // 실제로는 지우지 않음
  const r = await runReclaim(t.deps);
  assert.deepEqual([t.calls.done.length, r.unconfirmed], [0, 1]);
  // 비슷한 이름(접두어 같음)만 남아 있으면 정확한 이름 부재로 통과
  const item2 = uid("b"), req2 = uid("c"), path2 = pj(U, item2, req2);
  const u = fake([cand({ request_id: req2, path: path2 })], { files: [path2, `${path2}.bak`] });
  const r2 = await runReclaim(u.deps);
  assert.equal(r2.done, 1);
});

test("R-5 경로·역할 규약: 구형 원본·다른 회원·다른 요청 번호의 staged·역할 어긋남·잘못된 번호는 건너뜀(삭제 0)", async () => {
  const item = uid("b"), req = uid("c"), otherReq = uid("c");
  const bad = [
    cand({ request_id: req, path: `${U}/library/${item}.json` }), // 구형 원본 JSON
    cand({ request_id: req, which: "photo", path: `${U}/library/${item}.1700.jpg` }), // 구형 원본 사진
    cand({ request_id: req, path: pj(OTHER, item, req) }), // 다른 회원 폴더
    cand({ request_id: req, path: pj(U, item, otherReq) }), // staged인데 다른 요청 번호
    cand({ request_id: req, which: "photo", path: pj(U, item, req) }), // 사진 역할에 JSON 경로
    cand({ request_id: req, which: "json", path: pp(U, item, req) }), // JSON 역할에 사진 경로
    cand({ request_id: req, which: "photo", path: pp(U, item, req, "gif") }),
    cand({ user_id: "nope", request_id: req, path: pj(U, item, req) }),
    cand({ request_id: req.toUpperCase(), path: pj(U, item, req) }),
    cand({ request_id: req, which: "other", path: pj(U, item, req) }),
    cand({ request_id: req, ready: "yes", path: pj(U, item, req) }),
    null,
  ];
  const t = fake(bad);
  const r = await runReclaim(t.deps);
  assert.deepEqual([t.calls.remove.length, t.calls.done.length, r.skipped], [0, 0, bad.length]);
  // 규약 확인 함수 직접
  assert.equal(reclaimPathOk(cand({ request_id: req, which: "json", path: rj(U, item, req) })), true, "place·prompt 루트 규약");
  assert.equal(reclaimPathOk(cand({ request_id: req, which: "photo", path: rp(U, item, req) })), true);
});

test("R-6 superseded는 원래 요청의 파일 이름이라 다른 요청 번호여도 통과, 경로별 개별 완료(한쪽 실패해도 다른 쪽 done)", async () => {
  const item = uid("b"), req = uid("c"), orig = uid("c");
  const json = pj(U, item, orig), photo = pp(U, item, orig);
  const t = fake([cand({ request_id: req, which: "superseded_json", path: json }), cand({ request_id: req, which: "superseded_photo", path: photo })]);
  const realRemove = t.deps.bucket.remove;
  t.deps.bucket.remove = async (ps) => (ps[0] === photo ? { data: null, error: { message: "x" } } : realRemove(ps));
  const r = await runReclaim(t.deps);
  assert.deepEqual(t.calls.done.map((d) => d.p_which), ["superseded_json"]);
  assert.deepEqual([r.done, r.failed], [1, 1]);
});

test("R-7 done 응답이 true가 아니거나 예외면 완료로 세지 않음", async () => {
  for (const reply of [false, null, undefined, "t", {}, "throw"]) {
    const item = uid("b"), req = uid("c");
    const t = fake([cand({ request_id: req, path: pj(U, item, req) })]);
    const real = t.deps.rpc;
    t.deps.rpc = async (n, a) => { if (n === "aif_library_reclaim_done") { if (reply === "throw") throw new Error("x"); return reply; } return real(n, a); };
    const r = await runReclaim(t.deps);
    assert.equal(r.done, 0, String(reply));
  }
});

test("R-8 상한 100·시간 상한: 후보가 150이어도 100까지만, 시간이 넘으면 그 자리에서 멈춤", async () => {
  const many = Array.from({ length: 150 }, () => { const item = uid("b"), req = uid("c"); return cand({ request_id: req, path: pj(U, item, req) }); });
  const t = fake(many);
  const r = await runReclaim(t.deps);
  assert.equal(t.calls.remove.length, 100);
  let now = 0;
  const u = fake(many.slice(0, 10));
  u.deps.now = () => (now += 100_000);
  const s = await runReclaim(u.deps, { timeBudgetMs: 250_000 });
  assert.ok(u.calls.remove.length < 10);
  assert.equal(s.stopped, "time");
});

test("R-9 후보 조회 실패·이상 응답이면 삭제 0, abort_stale 실패는 회수 진행에 영향 없음, 로그에 경로·회원 번호 0", async () => {
  const t = fake([]);
  t.deps.rpc = async (n) => { if (n === "aif_library_reclaim_candidates") return { not: "array" }; return []; };
  assert.equal((await runReclaim(t.deps)).stopped, "candidates_error");
  const item = uid("b"), req = uid("c");
  const u = fake([cand({ request_id: req, path: pj(U, item, req) })]);
  const real = u.deps.rpc;
  u.deps.rpc = async (n, a) => { if (n === "aif_library_abort_stale") throw new Error("x"); return real(n, a); };
  const r = await runReclaim(u.deps);
  assert.equal(r.done, 1);
  assert.ok(!u.log.join("\n").includes(U) && !u.log.join("\n").includes(item), "로그에 회원·경로 0");
});

// ── 검색 원시 상한·목록 계약 통일(Master msg_56df4275d055 · Mac msg_48bacdab316a) ──
test("R-10 검색 원시 응답이 100행이면 중복 제거 뒤 1행이 되어도 불완전 → unconfirmed·done 0", async () => {
  const item = uid("b"), req = uid("c"), path = pj(U, item, req);
  const t = fake([cand({ request_id: req, path })]);
  t.deps.bucket.list = async () => ({ data: Array.from({ length: 100 }, () => ({ name: "other.json", metadata: { size: 1 } })), error: null });
  const r = await runReclaim(t.deps);
  assert.deepEqual([r.unconfirmed, r.done, t.calls.done.length], [1, 0, 0]);
});

test("R-11 목록 계약 통일: 잘못된 메타 자료형은 확정 부재로 합치지 않음, 순서만 다른 같은 속성 중복은 정상 — 99행 완전 응답은 기존 정확 이름 대조", async () => {
  for (const md of [{ size: "1" }, { size: -1 }, { size: 1.5 }, { eTag: 3 }]) {
    const item = uid("b"), req = uid("c");
    const t = fake([cand({ request_id: req, path: pj(U, item, req) })]);
    t.deps.bucket.list = async () => ({ data: [{ name: "x.json", metadata: md }], error: null });
    const r = await runReclaim(t.deps);
    assert.deepEqual([r.unconfirmed, r.done], [1, 0], JSON.stringify(md));
  }
  const item = uid("b"), req = uid("c");
  const t = fake([cand({ request_id: req, path: pj(U, item, req) })]);
  t.deps.bucket.list = async () => ({ data: [{ name: "x.json", metadata: { size: 1, eTag: '"e"' } }, { name: "x.json", metadata: { eTag: '"e"', size: 1 } }], error: null });
  assert.equal((await runReclaim(t.deps)).done, 1, "순서만 다른 중복은 정상");
  const item2 = uid("b"), req2 = uid("c");
  const u = fake([cand({ request_id: req2, path: pj(U, item2, req2) })]);
  u.deps.bucket.list = async () => ({ data: Array.from({ length: 99 }, (_, i) => ({ name: `o${i}.json` })), error: null });
  assert.equal((await runReclaim(u.deps)).done, 1, "99행 완전 응답에 정확한 이름 없음 → 부재");
});
