// aif_library_items·aif_library_requests 적용 전 격리 트랜잭션 시험 (2026-11-25, CC-SNS-01, Master AIF-PERSONA-DDL-LOCAL msg_01bf09d34654).
// 대상: supabase/migrations/20261125120000_aif_library_items.sql — 고정 SHA-256(아래 FIXED_SHA, 파일이 바뀌면 시험을 시작하지 않는다).
// 설계: docs/DESIGN_20261125_PERSONA_RETENTION.md §8-9·§8-10(342ee4a35).
// 실행: node --test tests/sql/library_items.test.mjs   (npm test에는 포함되지 않는다 — tests/*.test.mjs 밖)
// 격리: 로컬 Docker aww-pg-test(_fixtureGuard로 이 PC 엔진·컨테이너 지문 확인)에 새 DB qa_aif_library_20261125만 만들고(이미 있으면 중단)
//       끝나면 그 DB만(oid 일치 확인) 지운다. 역할은 만들거나 바꾸지 않는다(set role만). 운영 DB 접속 0.
// 재현: 운영 public 표 기본 권한(anon·authenticated·service_role 각각 전부, 2026-11-19 운영에서 본 값).
// ★ 한계: 대역 위 통과다. PostgREST·실제 Supabase auth·저장소 업로드/삭제는 재현하지 않는다(앱 연결은 이번 범위 밖).
import test, { before, after } from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { requireLocalFixtureTarget } from "./_fixtureGuard.mjs";

const HERE = dirname(fileURLToPath(import.meta.url));
const DB = "qa_aif_library_20261125";
const SQL_PATH = join(HERE, "..", "..", "supabase", "migrations", "20261125120000_aif_library_items.sql");
const RAW = readFileSync(SQL_PATH);
const FIXED_SHA = "827B4E4D3D36AC6684B5561FA0F5C40D30DD82BE1190CB485215D088E9E913A1";
if (createHash("sha256").update(RAW).digest("hex").toUpperCase() !== FIXED_SHA) throw new Error("고정 SQL과 파일이 다릅니다 — 시험을 시작하지 않습니다.");
const MIGRATION = RAW.toString("utf8").replace(/\r\n/g, "\n");
const A1_FIXTURE = readFileSync(join(HERE, "a1_fixture.sql"), "utf8").replace(/\r\n/g, "\n");
const PROD_LIKE_DEFAULTS = `alter default privileges for role postgres in schema public grant all on tables to anon, authenticated, service_role;`;
const EXTRA_FIXTURE = `create table if not exists auth.users (id uuid primary key, email text);`;

const TARGET = requireLocalFixtureTarget();
const AVAILABLE = TARGET.available;
const SKIP = AVAILABLE ? {} : { skip: TARGET.reason };
function run(sql, db = DB) {
  const r = TARGET.docker.runSync(TARGET.docker.psqlArgs(db), { input: sql });
  return { ok: r.status === 0, out: (r.stdout ?? "").trim(), err: (r.stderr ?? "").trim() };
}
function q(sql, db = DB) { const r = run(sql, db); assert.equal(r.ok, true, `SQL 실패: ${r.err}\n${sql.slice(0, 300)}`); return r.out; }
const errOf = (r) => r.err.replace(/^[\s\S]*?ERROR:\s*/, "").split("\n")[0];
const svc = (sql) => run(`set role service_role;\n${sql}`);
const svcOk = (sql) => { const r = svc(sql); assert.equal(r.ok, true, `service 호출 실패: ${r.err}\n${sql.slice(0, 300)}`); return r.out; };
const as = (role, sub, sql) => run(`begin; set local role ${role}; ${sub ? `set local request.jwt.claim.sub = '${sub}';` : ""} ${sql}; commit;`);
function runAsync(sql, app) {
  return new Promise((resolve) => {
    const p = TARGET.docker.spawn(TARGET.docker.psqlArgs(DB));
    let out = "", err = "";
    p.stdout.on("data", (d) => (out += d));
    p.stderr.on("data", (d) => (err += d));
    p.on("close", (code) => resolve({ ok: code === 0, out: out.trim(), err: err.trim() }));
    p.stdin.end(`set application_name = '${app}';\n${sql}`);
  });
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function waitRow(sql, timeoutMs = 8000) {
  const t0 = Date.now();
  while (Date.now() - t0 < timeoutMs) {
    const out = q(sql);
    if (out) return out.split("\n")[0];
    await sleep(100);
  }
  throw new Error(`대기 시간 초과: ${sql.slice(0, 120)}`);
}
const lockWaiter = (app) => waitRow(`select a.wait_event_type || '|' || array_length(pg_blocking_pids(a.pid), 1)
  from pg_stat_activity a where a.datname = current_database() and a.application_name = '${app}' and a.wait_event_type = 'Lock' limit 1;`);

const FP = "a".repeat(64);
const FP2 = "b".repeat(64);
let seq = 0;
const uuid = (tag) => `00000000-0000-4000-8000-${tag}${String(++seq).padStart(12 - tag.length, "0")}`;
function mkUser() { const id = uuid("a"); q(`insert into auth.users (id) values ('${id}');`); return id; }
const lit = (v) => (v === null || v === undefined ? "null" : `'${v}'`);
const jp = (user, item, rev = 1) => `${user}/library/persona/${item}/r${rev}-x.json`;
const pp = (user, item, n = 1) => `${user}/library/persona/${item}/p${n}.jpg`;
/** prepare 호출식 */
function prep({ user, req, item, op = "create", kind = "persona", base = 0, fp = FP, mode = "none", json, photo = null, legacy = [] }) {
  return `select public.aif_library_prepare('${user}', '${req}', '${item}', '${op}', '${kind}', ${base}, '${fp}', '${mode}', ${lit(json)}, ${lit(photo)}, array[${legacy.map((x) => `'${x}'`).join(",")}]::uuid[], null)`;
}
const st = (j) => JSON.parse(j).status;
const reqRow = (user, req, cols) => q(`select ${cols} from public.aif_library_requests where user_id = '${user}' and request_id = '${req}';`);
const itemRow = (user, item, cols) => q(`select ${cols} from public.aif_library_items where user_id = '${user}' and id = '${item}';`);
/** 만들기 1건 끝까지(준비 → 커밋) */
function created(user) {
  const item = uuid("b"), req = uuid("c");
  assert.equal(st(svcOk(prep({ user, req, item, json: jp(user, item) }))), "prepared");
  assert.equal(st(svcOk(`select public.aif_library_commit('${user}', '${req}');`)), "committed");
  return { item, req };
}

let createdOid = null;
before(() => {
  if (!AVAILABLE) return;
  assert.equal(q(`select count(*) from pg_database where datname = '${DB}';`, "postgres"), "0", `${DB}가 이미 있습니다 — 건드리지 않고 중단합니다.`);
  q(`create database ${DB};`, "postgres");
  const oid = run(`select oid from pg_database where datname = '${DB}';`, "postgres");
  if (!oid.ok || !/^[0-9]+$/.test(oid.out)) throw new Error(`${DB}를 만들었지만 oid를 확인하지 못했습니다: ${oid.err || oid.out}`);
  createdOid = oid.out;
  q(A1_FIXTURE);
  q(PROD_LIKE_DEFAULTS);
  q(EXTRA_FIXTURE);
  q(MIGRATION);
});
after(() => {
  if (!AVAILABLE) return;
  if (!createdOid) throw new Error(`[수동 확인 필요] ${DB}를 이 실행이 만들었으나 oid를 확보하지 못해 자동 삭제하지 않았습니다.`);
  const now = run(`select oid from pg_database where datname = '${DB}';`, "postgres");
  if (!now.ok) throw new Error(`${DB}의 oid를 다시 읽지 못했습니다 — 지우지 않았습니다: ${now.err}`);
  if (now.out !== createdOid) throw new Error(`${DB}의 oid가 만든 것(${createdOid})과 다릅니다(${now.out || "없음"}) — 지우지 않았습니다.`);
  const drop = run(`drop database ${DB} with (force);`, "postgres");
  if (!drop.ok) throw new Error(`${DB}를 지우지 못했습니다: ${drop.err}`);
  const left = run(`select count(*) from pg_database where datname = '${DB}' or oid = ${createdOid};`, "postgres");
  if (!left.ok || left.out !== "0") throw new Error(`${DB}가 남아 있습니다: ${left.err || left.out}`);
});

test("재실행: 같은 SQL을 다시 적용해도 오류 없이 같은 상태, 기존 행 유지", SKIP, () => {
  const u = mkUser();
  const { item } = created(u);
  q(MIGRATION);
  assert.equal(itemRow(u, item, "rev || '|' || state"), "1|active");
  assert.equal(q(`select relrowsecurity from pg_class where oid in ('public.aif_library_items'::regclass, 'public.aif_library_requests'::regclass);`), "t\nt");
});

test("회원 경계·권한: anon·authenticated는 표 읽기·쓰기·함수 실행이 모두 막히고, 정책 0", SKIP, () => {
  const u = mkUser();
  created(u);
  for (const role of ["anon", "authenticated"]) {
    for (const sql of [
      "select count(*) from public.aif_library_items",
      "select count(*) from public.aif_library_requests",
      `insert into public.aif_library_items (user_id, id, kind, rev, state, current_json_path, created_request_id) values ('${u}', '${uuid("b")}', 'persona', 1, 'active', 'x', '${uuid("c")}')`,
      `select public.aif_library_commit('${u}', '${uuid("c")}')`,
      `select public.aif_library_abort_stale(60, 1)`,
    ]) {
      const r = as(role, role === "authenticated" ? u : null, sql);
      assert.equal(r.ok, false, `${role}가 막혀야 함: ${sql}`);
      assert.match(errOf(r), /permission denied/);
    }
  }
  assert.equal(q(`select count(*) from pg_policies where tablename in ('aif_library_items', 'aif_library_requests');`), "0");
});

test("회원 경계: 다른 회원 폴더 경로는 거절, 다른 회원 번호로 커밋하면 missing(남의 요청 변경 0)", SKIP, () => {
  const a = mkUser(), b = mkUser();
  const item = uuid("b"), req = uuid("c");
  const bad = svc(prep({ user: a, req, item, json: jp(b, item) }));
  assert.equal(bad.ok, false);
  assert.match(errOf(bad), /AIF_LIBRARY_BAD_PATH/);
  const up = svc(prep({ user: a, req, item, json: `${a}/library/../${b}/x.json` }));
  assert.match(errOf(up), /AIF_LIBRARY_BAD_PATH/);
  assert.equal(st(svcOk(prep({ user: a, req, item, json: jp(a, item) }))), "prepared");
  assert.equal(st(svcOk(`select public.aif_library_commit('${b}', '${req}');`)), "missing");
  assert.equal(reqRow(a, req, "status"), "prepared");
  assert.equal(st(svcOk(`select public.aif_library_commit('${a}', '${req}');`)), "committed");
});

test("만들기 원자성 + 같은 요청 재전송: 항목 rev1과 요청 committed가 함께, 재전송은 처음 결과·다른 지문은 거절", SKIP, () => {
  const u = mkUser();
  const { item, req } = created(u);
  assert.equal(itemRow(u, item, `rev || '|' || state || '|' || created_request_id`), `1|active|${req}`);
  assert.equal(reqRow(u, req, "status || '|' || result_rev"), "committed|1");
  const again = JSON.parse(svcOk(prep({ user: u, req, item, json: jp(u, item) })));
  assert.deepEqual([again.status, again.replay, again.result_rev], ["committed", true, 1]);
  assert.equal(st(svcOk(prep({ user: u, req, item, fp: FP2, json: jp(u, item) }))), "fingerprint_mismatch");
  assert.equal(JSON.parse(svcOk(`select public.aif_library_commit('${u}', '${req}');`)).result_rev, 1);
  assert.equal(q(`select count(*) from public.aif_library_requests where user_id = '${u}';`), "1");
});

test("수정 CAS 성공: rev+1, 현재 경로 전환, 밀려난 경로는 pending", SKIP, () => {
  const u = mkUser();
  const { item } = created(u);
  const req = uuid("c");
  assert.equal(st(svcOk(prep({ user: u, req, item, op: "save", base: 1, mode: "new", json: jp(u, item, 2), photo: pp(u, item, 2) }))), "prepared");
  assert.equal(JSON.parse(svcOk(`select public.aif_library_commit('${u}', '${req}');`)).result_rev, 2);
  assert.equal(itemRow(u, item, "rev || '|' || current_json_path || '|' || current_photo_path"), `2|${jp(u, item, 2)}|${pp(u, item, 2)}`);
  assert.equal(reqRow(u, req, "superseded_json_path || '|' || superseded_reclaim"), `${jp(u, item)}|pending`);
});

test("CAS 실패(T1·P4): 준비 뒤 다른 저장이 먼저 커밋 → 같은 트랜잭션에서 aborted·사유 rev·staged JSON·사진 회수 pending, 항목 그대로", SKIP, () => {
  const u = mkUser();
  const { item } = created(u);
  const slow = uuid("c"), fast = uuid("c");
  svcOk(prep({ user: u, req: slow, item, op: "save", base: 1, mode: "new", json: jp(u, item, 2), photo: pp(u, item, 2) }));
  svcOk(prep({ user: u, req: fast, item, op: "save", base: 1, mode: "keep", json: `${u}/library/persona/${item}/r2-y.json` }));
  assert.equal(st(svcOk(`select public.aif_library_commit('${u}', '${fast}');`)), "committed");
  const r = JSON.parse(svcOk(`select public.aif_library_commit('${u}', '${slow}');`));
  assert.deepEqual([r.status, r.reason], ["aborted", "rev"]);
  assert.equal(reqRow(u, slow, "status || '|' || abort_reason || '|' || json_reclaim || '|' || photo_reclaim"), "aborted|rev|pending|pending");
  assert.equal(itemRow(u, item, "rev || '|' || current_json_path"), `2|${u}/library/persona/${item}/r2-y.json`);
  // 늦은 재전송도 같은 결과(aborted) — 새 커밋 0
  assert.equal(st(svcOk(`select public.aif_library_commit('${u}', '${slow}');`)), "aborted");
});

test("삭제 표식: deleted 행은 남고, 같은 id로 만들기·수정은 막힘", SKIP, () => {
  const u = mkUser();
  const { item } = created(u);
  const d = uuid("c");
  svcOk(prep({ user: u, req: d, item, op: "delete", base: 1, mode: "none", json: null }));
  assert.equal(JSON.parse(svcOk(`select public.aif_library_commit('${u}', '${d}');`)).result_rev, 2);
  assert.equal(itemRow(u, item, "state || '|' || rev || '|' || coalesce(current_json_path, '-')"), "deleted|2|-");
  assert.equal(JSON.parse(svcOk(prep({ user: u, req: uuid("c"), item, json: jp(u, item, 9) }))).reason, "exists");
  assert.equal(JSON.parse(svcOk(prep({ user: u, req: uuid("c"), item, op: "save", base: 2, mode: "keep", json: jp(u, item, 3) }))).reason, "deleted");
});

test("잘못된 입력은 거절(삭제에 경로·새 사진인데 경로 없음 등)", SKIP, () => {
  const u = mkUser();
  const item = uuid("b");
  assert.match(errOf(svc(prep({ user: u, req: uuid("c"), item, op: "delete", base: 1, json: jp(u, item) }))), /AIF_LIBRARY_BAD_INPUT/);
  assert.match(errOf(svc(prep({ user: u, req: uuid("c"), item, mode: "new", json: jp(u, item) }))), /AIF_LIBRARY_BAD_INPUT/);
  assert.match(errOf(svc(prep({ user: u, req: uuid("c"), item, fp: "xyz", json: jp(u, item) }))), /check constraint|violates/);
});

test("느린 정리(T2·T3): 커밋이 행을 잠근 동안 폐기는 건너뛰고(skip locked), 폐기가 먼저면 늦은 커밋은 변경 0", SKIP, async () => {
  const u = mkUser();
  const item = uuid("b"), req = uuid("c");
  svcOk(prep({ user: u, req, item, json: jp(u, item) }));
  q(`update public.aif_library_requests set created_at = now() - interval '2 hours' where user_id = '${u}' and request_id = '${req}';`);
  const holder = runAsync(`set role service_role; begin; select public.aif_library_commit('${u}', '${req}'); select pg_sleep(2); commit;`, "lib_commit_holder");
  await waitRow(`select 1 from pg_stat_activity where datname = current_database() and application_name = 'lib_commit_holder' and query like '%pg_sleep%';`);
  const skipped = svcOk(`select count(*) from public.aif_library_abort_stale(60, 10) s where s.request_id = '${req}';`);
  assert.equal(skipped, "0", "커밋이 잠근 행은 폐기하지 않음");
  assert.equal((await holder).ok, true);
  assert.equal(reqRow(u, req, "status"), "committed");
  assert.equal(svcOk(`select count(*) from public.aif_library_abort_stale(60, 10) s where s.request_id = '${req}';`), "0", "이미 committed라 폐기 0");
  // 폐기가 먼저 확정된 경우
  const item2 = uuid("b"), req2 = uuid("c");
  svcOk(prep({ user: u, req: req2, item: item2, json: jp(u, item2) }));
  q(`update public.aif_library_requests set created_at = now() - interval '2 hours' where user_id = '${u}' and request_id = '${req2}';`);
  assert.equal(svcOk(`select count(*) from public.aif_library_abort_stale(60, 10) s where s.request_id = '${req2}';`), "1");
  assert.equal(st(svcOk(`select public.aif_library_commit('${u}', '${req2}');`)), "aborted");
  assert.equal(q(`select count(*) from public.aif_library_items where user_id = '${u}' and id = '${item2}';`), "0");
});

test("커밋 중 폐기 시도는 같은 행 잠금을 기다리지 않고 지나가고, 커밋과 폐기가 둘 다 성립하는 경우 0", SKIP, async () => {
  const u = mkUser();
  const item = uuid("b"), req = uuid("c");
  svcOk(prep({ user: u, req, item, json: jp(u, item) }));
  q(`update public.aif_library_requests set created_at = now() - interval '2 hours' where user_id = '${u}' and request_id = '${req}';`);
  const [c, a] = await Promise.all([
    runAsync(`set role service_role; select public.aif_library_commit('${u}', '${req}');`, "lib_c"),
    runAsync(`set role service_role; select count(*) from public.aif_library_abort_stale(60, 10) s where s.request_id = '${req}';`, "lib_a"),
  ]);
  assert.equal(c.ok && a.ok, true);
  const status = reqRow(u, req, "status");
  const items = q(`select count(*) from public.aif_library_items where user_id = '${u}' and id = '${item}';`);
  assert.ok((status === "committed" && items === "1") || (status === "aborted" && items === "0"), `${status}/${items}`);
});

test("업로드 종료 입증 전에는 회수 후보 0(P3), 폐기 뒤 started 기록 거절, finished 뒤 후보 → done", SKIP, () => {
  const u = mkUser();
  const item = uuid("b"), req = uuid("c");
  svcOk(prep({ user: u, req, item, mode: "new", json: jp(u, item), photo: pp(u, item) }));
  assert.equal(svcOk(`select public.aif_library_mark_upload('${u}', '${req}', 'json', 'started');`), "prepared");
  q(`update public.aif_library_requests set created_at = now() - interval '2 hours' where user_id = '${u}' and request_id = '${req}';`);
  svcOk(`select count(*) from public.aif_library_abort_stale(60, 10);`);
  const cand = () => svcOk(`select string_agg(which, ',' order by which) from public.aif_library_reclaim_candidates(100) c where c.request_id = '${req}';`);
  assert.equal(cand(), "photo", "JSON은 started라 후보 아님, 사진은 업로드를 시작하지 않아(null) 후보");
  assert.equal(svcOk(`select public.aif_library_mark_upload('${u}', '${req}', 'photo', 'started');`), "aborted");
  assert.equal(reqRow(u, req, "coalesce(photo_upload, '-')"), "-", "폐기 뒤 started는 기록되지 않음");
  assert.equal(svcOk(`select public.aif_library_reclaim_done('${u}', '${req}', 'json');`), "f", "started 상태면 done 불가");
  assert.equal(svcOk(`select public.aif_library_mark_upload('${u}', '${req}', 'json', 'finished');`), "aborted");
  assert.equal(cand(), "json,photo");
  assert.equal(svcOk(`select public.aif_library_reclaim_done('${u}', '${req}', 'json');`), "t");
  assert.equal(cand(), "photo");
});

test("참조 보호(P7): 회수 대상 경로가 어떤 항목의 현재 경로나 prepared 요청의 staged 경로면 후보에서 빠짐", SKIP, () => {
  const u = mkUser();
  const { item } = created(u);
  const loser = uuid("c");
  const shared = jp(u, item);
  // 일부러 현재 경로와 같은 staged 경로로 준비한 요청을 폐기 → 현재 파일이라 회수 후보가 되면 안 됨
  svcOk(prep({ user: u, req: loser, item, op: "save", base: 1, mode: "keep", json: shared }));
  q(`update public.aif_library_requests set created_at = now() - interval '2 hours' where user_id = '${u}' and request_id = '${loser}';`);
  svcOk(`select count(*) from public.aif_library_abort_stale(60, 10);`);
  assert.equal(reqRow(u, loser, "json_reclaim"), "pending");
  assert.equal(svcOk(`select count(*) from public.aif_library_reclaim_candidates(100) c where c.request_id = '${loser}';`), "0");
});

test("밀려난 파일은 유예(10분) 뒤에만 후보", SKIP, () => {
  const u = mkUser();
  const { item } = created(u);
  const req = uuid("c");
  svcOk(prep({ user: u, req, item, op: "save", base: 1, mode: "keep", json: jp(u, item, 2) }));
  svcOk(`select public.aif_library_commit('${u}', '${req}');`);
  const cnt = () => svcOk(`select count(*) from public.aif_library_reclaim_candidates(100, 600) c where c.request_id = '${req}';`);
  assert.equal(cnt(), "0");
  q(`update public.aif_library_requests set superseded_at = now() - interval '11 minutes' where user_id = '${u}' and request_id = '${req}';`);
  assert.equal(cnt(), "1");
});

test("50개 상한(T11·P8): 49개에서 두 연결이 동시에 만들기 → 회원 잠금으로 줄 서고 하나만 prepared", SKIP, async () => {
  const u = mkUser();
  // 항목 47개 + 행 없는 루트(legacy) 2개 = 49
  for (let i = 0; i < 47; i += 1) created(u);
  const legacy = [uuid("d"), uuid("d")];
  const i1 = uuid("b"), i2 = uuid("b"), r1 = uuid("c"), r2 = uuid("c");
  const first = runAsync(`set role service_role; begin; ${prep({ user: u, req: r1, item: i1, json: jp(u, i1), legacy })}; select pg_sleep(1.5); commit;`, "lib_cap_1");
  await waitRow(`select 1 from pg_stat_activity where datname = current_database() and application_name = 'lib_cap_1' and query like '%pg_sleep%';`);
  const second = runAsync(`set role service_role; ${prep({ user: u, req: r2, item: i2, kind: "place", json: `${u}/library/${i2}.json`, legacy })};`, "lib_cap_2");
  const waited = await lockWaiter("lib_cap_2");
  assert.match(waited, /^Lock\|1$/, "두 번째는 회원 잠금을 기다림");
  const [a, b] = await Promise.all([first, second]);
  assert.match(a.out, /"status": "prepared"/);
  assert.match(b.out, /"status": "limit"/);
  assert.equal(q(`select count(*) from public.aif_library_requests where user_id = '${u}' and status = 'prepared';`), "1");
});

test("회원 탈퇴: auth.users 삭제 시 그 회원의 항목·요청만 함께 삭제", SKIP, () => {
  const a = mkUser(), b = mkUser();
  created(a); created(b);
  q(`delete from auth.users where id = '${a}';`);
  assert.equal(q(`select count(*) from public.aif_library_items where user_id = '${a}';`), "0");
  assert.equal(q(`select count(*) from public.aif_library_requests where user_id = '${a}';`), "0");
  assert.equal(q(`select count(*) from public.aif_library_items where user_id = '${b}';`), "1");
});
