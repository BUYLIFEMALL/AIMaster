// aif_library_items·aif_library_requests 적용 전 격리 트랜잭션 시험 (2026-11-25, CC-SNS-01).
// 시도 1: Master AIF-PERSONA-DDL-LOCAL msg_01bf09d34654 · 시도 2: msg_7630b6212605(Mac msg_e3ab75c6f2e2 반례 3건 — R1~R4) · 시도 3: msg_a4d780f6743d(B1~B3).
// staged 경로 규약(SQL aif_library_expected_path와 같음, 요청 번호는 소문자 정규 UUID):
//   persona JSON  {회원}/library/persona/{항목}/r-{요청}.json   persona 사진  {회원}/library/persona/{항목}/p-{요청}.{jpg|png|webp}
//   place·prompt  {회원}/library/{항목}.r-{요청}.json            사진          {회원}/library/{항목}.p-{요청}.{jpg|png|webp}  (루트 = 일반 보관 그대로)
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
const FIXED_SHA = "6074FD19E902AE3C29369081BBAE0F2DCD2CDF901E39AE1488FB773A087107D7";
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
/** 요청마다 고유한 staged 경로(요청 번호 포함 — 시도 2 규칙) */
const jp = (user, item, req) => `${user}/library/persona/${item}/r-${req}.json`;
const pp = (user, item, req) => `${user}/library/persona/${item}/p-${req}.jpg`;
/** prepare 호출식 */
function prep({ user, req, item, op = "create", kind = "persona", base = 0, fp = FP, mode = "none", json, photo = null, legacy = [] }) {
  return `select public.aif_library_prepare('${user}', '${req}', '${item}', '${op}', '${kind}', ${base}, '${fp}', '${mode}', ${lit(json)}, ${lit(photo)}, array[${legacy.map((x) => `'${x}'`).join(",")}]::uuid[], null)`;
}
const st = (j) => JSON.parse(j).status;
const mark = (user, req, which, state) => JSON.parse(svcOk(`select public.aif_library_mark_upload('${user}', '${req}', '${which}', '${state}');`));
/** 업로드 시작·완료 표시(json, 필요하면 photo) */
function finish(user, req, photo = false) {
  for (const w of photo ? ["json", "photo"] : ["json"]) { mark(user, req, w, "started"); mark(user, req, w, "finished"); }
}
const commit = (user, req) => JSON.parse(svcOk(`select public.aif_library_commit('${user}', '${req}');`));
const reqRow = (user, req, cols) => q(`select ${cols} from public.aif_library_requests where user_id = '${user}' and request_id = '${req}';`);
const itemRow = (user, item, cols) => q(`select ${cols} from public.aif_library_items where user_id = '${user}' and id = '${item}';`);
const old = (user, req) => q(`update public.aif_library_requests set created_at = now() - interval '2 hours' where user_id = '${user}' and request_id = '${req}';`);
/** 만들기 1건 끝까지(준비 → 업로드 완료 표시 → 커밋) */
function created(user, { photo = false } = {}) {
  const item = uuid("b"), req = uuid("c");
  assert.equal(st(svcOk(prep({ user, req, item, mode: photo ? "new" : "none", json: jp(user, item, req), photo: photo ? pp(user, item, req) : null }))), "prepared");
  finish(user, req, photo);
  assert.equal(commit(user, req).status, "committed");
  return { item, req };
}
/** 수정 준비(업로드 표시 전) */
function prepSave(user, item, base, { mode = "keep" } = {}) {
  const req = uuid("c");
  const r = JSON.parse(svcOk(prep({ user, req, item, op: "save", base, mode, json: jp(user, item, req), photo: mode === "new" ? pp(user, item, req) : null })));
  return { req, r };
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
      `select public.aif_library_mark_upload('${u}', '${uuid("c")}', 'json', 'started')`,
    ]) {
      const r = as(role, role === "authenticated" ? u : null, sql);
      assert.equal(r.ok, false, `${role}가 막혀야 함: ${sql}`);
      assert.match(errOf(r), /permission denied/);
    }
  }
  assert.equal(q(`select count(*) from pg_policies where tablename in ('aif_library_items', 'aif_library_requests');`), "0");
});

test("회원 경계: 다른 회원 폴더 경로는 거절, 다른 회원 번호로 커밋·업로드 표시하면 missing(남의 요청 변경 0)", SKIP, () => {
  const a = mkUser(), b = mkUser();
  const item = uuid("b"), req = uuid("c");
  assert.match(errOf(svc(prep({ user: a, req, item, json: jp(b, item, req) }))), /AIF_LIBRARY_BAD_PATH/);
  assert.match(errOf(svc(prep({ user: a, req, item, json: `${a}/library/../${b}/${req}.json` }))), /AIF_LIBRARY_BAD_PATH/);
  assert.equal(st(svcOk(prep({ user: a, req, item, json: jp(a, item, req) }))), "prepared");
  assert.equal(mark(b, req, "json", "started").status, "missing");
  assert.equal(commit(b, req).status, "missing");
  assert.equal(reqRow(a, req, "status || '|' || coalesce(json_upload, '-')"), "prepared|-");
  finish(a, req);
  assert.equal(commit(a, req).status, "committed");
});

test("만들기 원자성 + 같은 요청 재전송: 항목 rev1과 요청 committed가 함께, 재전송은 처음 결과·다른 지문은 거절", SKIP, () => {
  const u = mkUser();
  const { item, req } = created(u);
  assert.equal(itemRow(u, item, `rev || '|' || state || '|' || created_request_id`), `1|active|${req}`);
  assert.equal(reqRow(u, req, "status || '|' || result_rev"), "committed|1");
  const again = JSON.parse(svcOk(prep({ user: u, req, item, json: jp(u, item, req) })));
  assert.deepEqual([again.status, again.replay, again.result_rev], ["committed", true, 1]);
  assert.equal(st(svcOk(prep({ user: u, req, item, fp: FP2, json: jp(u, item, req) }))), "fingerprint_mismatch");
  assert.equal(commit(u, req).result_rev, 1);
  assert.equal(q(`select count(*) from public.aif_library_requests where user_id = '${u}';`), "1");
});

test("수정 CAS 성공: rev+1, 현재 경로 전환, 밀려난 경로는 경로별 pending", SKIP, () => {
  const u = mkUser();
  const { item, req: first } = created(u, { photo: true });
  const { req } = prepSave(u, item, 1, { mode: "new" });
  finish(u, req, true);
  assert.equal(commit(u, req).result_rev, 2);
  assert.equal(itemRow(u, item, "rev || '|' || current_json_path || '|' || current_photo_path"), `2|${jp(u, item, req)}|${pp(u, item, req)}`);
  assert.equal(reqRow(u, req, "superseded_json_path || '|' || superseded_json_reclaim || '|' || superseded_photo_path || '|' || superseded_photo_reclaim"),
    `${jp(u, item, first)}|pending|${pp(u, item, first)}|pending`);
});

test("CAS 실패(T1·P4): 준비 뒤 다른 저장이 먼저 커밋 → 같은 트랜잭션에서 aborted·사유 rev·staged JSON·사진 회수 pending, 항목 그대로", SKIP, () => {
  const u = mkUser();
  const { item } = created(u);
  const { req: slow } = prepSave(u, item, 1, { mode: "new" });
  const { req: fast } = prepSave(u, item, 1);
  finish(u, fast);
  assert.equal(commit(u, fast).status, "committed");
  finish(u, slow, true);
  const r = commit(u, slow);
  assert.deepEqual([r.status, r.reason], ["aborted", "rev"]);
  assert.equal(reqRow(u, slow, "status || '|' || abort_reason || '|' || json_reclaim || '|' || photo_reclaim"), "aborted|rev|pending|pending");
  assert.equal(itemRow(u, item, "rev || '|' || current_json_path"), `2|${jp(u, item, fast)}`);
  assert.equal(commit(u, slow).status, "aborted", "늦은 재전송도 같은 결과 — 새 커밋 0");
});

test("삭제 표식: deleted 행은 남고, 같은 id로 만들기·수정은 막힘", SKIP, () => {
  const u = mkUser();
  const { item } = created(u);
  const d = uuid("c");
  svcOk(prep({ user: u, req: d, item, op: "delete", base: 1, mode: "none", json: null }));
  assert.equal(commit(u, d).result_rev, 2, "삭제는 올릴 파일이 없어 업로드 표시 없이 커밋");
  assert.equal(itemRow(u, item, "state || '|' || rev || '|' || coalesce(current_json_path, '-')"), "deleted|2|-");
  const r1 = uuid("c");
  assert.equal(JSON.parse(svcOk(prep({ user: u, req: r1, item, json: jp(u, item, r1) }))).reason, "exists");
  assert.equal(prepSave(u, item, 2).r.reason, "deleted");
});

test("잘못된 입력은 거절(삭제에 경로·새 사진인데 경로 없음·지문 모양)", SKIP, () => {
  const u = mkUser();
  const item = uuid("b");
  const r1 = uuid("c"), r2 = uuid("c"), r3 = uuid("c");
  assert.match(errOf(svc(prep({ user: u, req: r1, item, op: "delete", base: 1, json: jp(u, item, r1) }))), /AIF_LIBRARY_BAD_INPUT/);
  assert.match(errOf(svc(prep({ user: u, req: r2, item, mode: "new", json: jp(u, item, r2) }))), /AIF_LIBRARY_BAD_INPUT/);
  assert.match(errOf(svc(prep({ user: u, req: r3, item, fp: "xyz", json: jp(u, item, r3) }))), /check constraint|violates/);
});

test("R1 경로 귀속(Mac 반례 1): staged 경로는 자기 요청 번호를 포함해야 하고, 다른 요청·현재 파일 경로 재사용은 거절", SKIP, () => {
  const u = mkUser();
  const { item, req: first } = created(u);
  // 현재 파일 경로(앞 요청 번호가 든 경로)를 새 요청이 그대로 쓰려 함 → 후보 조회 뒤 경합의 원인
  const r = uuid("c");
  assert.match(errOf(svc(prep({ user: u, req: r, item, op: "save", base: 1, mode: "keep", json: jp(u, item, first) }))), /AIF_LIBRARY_BAD_PATH/);
  // 요청 번호가 없는 경로
  const r2 = uuid("c");
  assert.match(errOf(svc(prep({ user: u, req: r2, item, op: "save", base: 1, mode: "keep", json: `${u}/library/persona/${item}/same.json` }))), /AIF_LIBRARY_BAD_PATH/);
  // 사진도 같은 규칙
  const r3 = uuid("c");
  assert.match(errOf(svc(prep({ user: u, req: r3, item, op: "save", base: 1, mode: "new", json: jp(u, item, r3), photo: pp(u, item, first) }))), /AIF_LIBRARY_BAD_PATH/);
  // 표 단위 고유성(같은 회원 안에서 staged 경로는 한 요청에만)
  assert.equal(q(`select count(*) from pg_indexes where tablename = 'aif_library_requests' and indexdef ilike '%unique%staged_json_path%';`), "1");
  assert.equal(q(`select count(*) from pg_indexes where tablename = 'aif_library_requests' and indexdef ilike '%unique%staged_photo_path%';`), "1");
});

test("R2 완료 표시 전 커밋 금지(Mac 반례 2): JSON·새 사진이 finished가 아니면 not_ready·변경 0, failed면 aborted·회수 pending", SKIP, () => {
  const u = mkUser();
  const item = uuid("b"), req = uuid("c");
  svcOk(prep({ user: u, req, item, mode: "new", json: jp(u, item, req), photo: pp(u, item, req) }));
  assert.equal(commit(u, req).status, "not_ready", "업로드 표시 0");
  mark(u, req, "json", "started"); mark(u, req, "json", "finished");
  assert.equal(commit(u, req).status, "not_ready", "사진이 아직");
  mark(u, req, "photo", "started");
  assert.equal(commit(u, req).status, "not_ready", "사진 started");
  assert.equal(q(`select count(*) from public.aif_library_items where user_id = '${u}' and id = '${item}';`), "0");
  assert.equal(reqRow(u, req, "status"), "prepared");
  mark(u, req, "photo", "finished");
  assert.equal(commit(u, req).status, "committed");
  // 업로드 실패
  const { item: it2 } = created(u);
  const { req: bad } = prepSave(u, it2, 1);
  mark(u, bad, "json", "started"); mark(u, bad, "json", "failed");
  const r = commit(u, bad);
  assert.deepEqual([r.status, r.reason], ["aborted", "upload_failed"]);
  assert.equal(reqRow(u, bad, "json_reclaim"), "pending");
  assert.equal(itemRow(u, it2, "rev"), "1");
});

test("R3 업로드 상태 역전·중복 진행 차단(Mac 반례 2): started 두 번째·finished 뒤 started·failed 뒤 finished는 적용 0, 같은 결과 재전송은 같은 값", SKIP, () => {
  const u = mkUser();
  const item = uuid("b"), req = uuid("c");
  svcOk(prep({ user: u, req, item, json: jp(u, item, req) }));
  assert.deepEqual(mark(u, req, "json", "finished"), { status: "prepared", applied: false, upload: null }, "started 없이 finished 불가");
  assert.deepEqual(mark(u, req, "json", "started"), { status: "prepared", applied: true, upload: "started" });
  assert.deepEqual(mark(u, req, "json", "started"), { status: "prepared", applied: false, upload: "started" }, "중복 진행 차단");
  assert.deepEqual(mark(u, req, "json", "finished"), { status: "prepared", applied: true, upload: "finished" });
  assert.deepEqual(mark(u, req, "json", "finished"), { status: "prepared", applied: false, upload: "finished" }, "같은 결과 재전송");
  assert.deepEqual(mark(u, req, "json", "started"), { status: "prepared", applied: false, upload: "finished" }, "역전 금지");
  assert.deepEqual(mark(u, req, "json", "failed"), { status: "prepared", applied: false, upload: "finished" }, "끝난 뒤 실패로 바꾸기 금지");
  const r2 = uuid("c"), it2 = uuid("b");
  svcOk(prep({ user: u, req: r2, item: it2, json: jp(u, it2, r2) }));
  mark(u, r2, "json", "started"); mark(u, r2, "json", "failed");
  assert.deepEqual(mark(u, r2, "json", "finished"), { status: "prepared", applied: false, upload: "failed" });
  // 사진이 없는 요청(mode none)에 사진 표시 금지
  assert.deepEqual(mark(u, r2, "photo", "started"), { status: "prepared", applied: false, upload: null });
});

test("R4 밀려난 JSON·사진 독립 회수(Mac 반례 3): 한쪽 done 뒤에도 다른 쪽은 pending·후보로 남고, 각자 done", SKIP, () => {
  const u = mkUser();
  const { item } = created(u, { photo: true });
  const { req } = prepSave(u, item, 1, { mode: "new" });
  finish(u, req, true);
  commit(u, req);
  q(`update public.aif_library_requests set superseded_at = now() - interval '11 minutes' where user_id = '${u}' and request_id = '${req}';`);
  const cand = () => svcOk(`select coalesce(string_agg(which, ',' order by which), '') from public.aif_library_reclaim_candidates(100, 600) c where c.request_id = '${req}' and c.ready;`);
  assert.equal(cand(), "superseded_json,superseded_photo");
  assert.equal(svcOk(`select public.aif_library_reclaim_done('${u}', '${req}', 'superseded_json', true);`), "t");
  assert.equal(reqRow(u, req, "superseded_json_reclaim || '|' || superseded_photo_reclaim"), "done|pending", "사진 회수 실패(아직 안 함) 시 사진은 보류 그대로");
  assert.equal(cand(), "superseded_photo");
  assert.equal(svcOk(`select public.aif_library_reclaim_done('${u}', '${req}', 'superseded_json', true);`), "f", "이미 done은 다시 바꾸지 않음");
  assert.equal(svcOk(`select public.aif_library_reclaim_done('${u}', '${req}', 'superseded_photo', true);`), "t");
  assert.equal(cand(), "");
});

test("B1 정확한 경로 규약(시도 3): 회원·종류·항목·요청이 맞는 경로 하나만, JSON·사진 역할 간 재사용·대문자·다른 항목 폴더·종류 다른 위치는 거절", SKIP, () => {
  const u = mkUser();
  const item = uuid("b"), other = uuid("b");
  const bad = (args) => errOf(svc(prep(args)));
  const r = () => uuid("c");
  let x = r();
  assert.match(bad({ user: u, req: x, item, json: `${u}/library/persona/${item}/x-${x}.json` }), /AIF_LIBRARY_BAD_PATH/, "접두어 다름(요청 번호는 포함)");
  x = r(); assert.match(bad({ user: u, req: x, item, json: `${u}/library/persona/${other}/r-${x}.json` }), /AIF_LIBRARY_BAD_PATH/, "다른 항목 폴더");
  x = r(); assert.match(bad({ user: u, req: x, item, json: `${u}/library/persona/${item}/r-${x}.json.bak` }), /AIF_LIBRARY_BAD_PATH/, "꼬리 추가");
  x = r(); assert.match(bad({ user: u, req: x, item, json: `${u}/library/persona/${item}/r-${x.toUpperCase()}.json` }), /AIF_LIBRARY_BAD_PATH/, "정규형 아닌 요청 번호");
  x = r(); assert.match(bad({ user: u, req: x, item, mode: "new", json: jp(u, item, x), photo: jp(u, item, x) }), /AIF_LIBRARY_BAD_PATH/, "사진 자리에 JSON 경로");
  x = r(); assert.match(bad({ user: u, req: x, item, mode: "new", json: jp(u, item, x), photo: `${u}/library/persona/${item}/r-${x}.jpg` }), /AIF_LIBRARY_BAD_PATH/, "사진에 JSON 접두어");
  x = r(); assert.match(bad({ user: u, req: x, item, mode: "new", json: jp(u, item, x), photo: `${u}/library/persona/${item}/p-${x}.gif` }), /AIF_LIBRARY_BAD_PATH/, "허용 밖 확장자");
  x = r(); assert.match(bad({ user: u, req: x, item, kind: "place", json: jp(u, item, x) }), /AIF_LIBRARY_BAD_PATH/, "place인데 persona 폴더");
  x = r(); assert.match(bad({ user: u, req: x, item, json: `${u}/library/${item}.r-${x}.json` }), /AIF_LIBRARY_BAD_PATH/, "persona인데 루트");
  x = r(); assert.equal(st(svcOk(prep({ user: u, req: x, item, kind: "place", mode: "new", json: `${u}/library/${item}.r-${x}.json`, photo: `${u}/library/${item}.p-${x}.png` }))), "prepared", "place 루트 규약은 통과(일반 보관 유지)");
  x = r(); assert.equal(st(svcOk(prep({ user: u, req: x, item: other, mode: "new", json: jp(u, other, x), photo: `${u}/library/persona/${other}/p-${x}.webp` }))), "prepared");
});

test("B2 시작했지만 종료 불명(시도 3): 재확인 대상으로 조회되지만 ready=false, done은 부재 확인과 상관없이 항상 거절, 부재 확인 없는 done·참조 중 경로 done도 거절", SKIP, () => {
  const u = mkUser();
  const item = uuid("b"), req = uuid("c");
  svcOk(prep({ user: u, req, item, mode: "new", json: jp(u, item, req), photo: pp(u, item, req) }));
  mark(u, req, "json", "started");
  old(u, req);
  svcOk(`select count(*) from public.aif_library_abort_stale(60, 10);`);
  const rows = () => svcOk(`select coalesce(string_agg(which || ':' || ready, ',' order by which), '') from public.aif_library_reclaim_candidates(100) c where c.request_id = '${req}';`);
  assert.equal(rows(), "json:false,photo:true");
  assert.equal(svcOk(`select public.aif_library_reclaim_done('${u}', '${req}', 'json', true);`), "f", "started는 부재 확인이 와도 done 불가");
  assert.equal(svcOk(`select public.aif_library_reclaim_done('${u}', '${req}', 'photo', false);`), "f", "부재 확인 없이 done 불가");
  assert.equal(reqRow(u, req, "json_reclaim || '|' || photo_reclaim"), "pending|pending");
  const { item: live } = created(u);
  q(`update public.aif_library_items set current_photo_path = '${pp(u, item, req)}' where user_id = '${u}' and id = '${live}';`);
  assert.equal(svcOk(`select public.aif_library_reclaim_done('${u}', '${req}', 'photo', true);`), "f", "참조 중이면 done 거절");
  q(`update public.aif_library_items set current_photo_path = null where user_id = '${u}' and id = '${live}';`);
  assert.equal(svcOk(`select public.aif_library_reclaim_done('${u}', '${req}', 'photo', true);`), "t");
});

test("B3 잘못된 null·상태·종류 입력(시도 3): 빈 값·종류 불일치·작업별 사진 방식 어긋남은 거절", SKIP, () => {
  const u = mkUser();
  const { item } = created(u);
  const x = () => uuid("c");
  let r = x();
  const call = (sql) => errOf(svc(sql));
  assert.match(call(`select public.aif_library_prepare('${u}', '${r}', '${item}', null, 'persona', 1, '${FP}', 'keep', '${jp(u, item, r)}', null)`), /AIF_LIBRARY_BAD_INPUT/, "op null");
  r = x(); assert.match(call(`select public.aif_library_prepare('${u}', '${r}', '${item}', 'save', null, 1, '${FP}', 'keep', '${jp(u, item, r)}', null)`), /AIF_LIBRARY_BAD_INPUT/, "kind null");
  r = x(); assert.match(call(`select public.aif_library_prepare('${u}', '${r}', '${item}', 'save', 'persona', 1, '${FP}', null, '${jp(u, item, r)}', null)`), /AIF_LIBRARY_BAD_INPUT/, "photo_mode null");
  r = x(); assert.match(call(`select public.aif_library_prepare('${u}', '${r}', '${item}', 'save', 'persona', 1, null, 'keep', '${jp(u, item, r)}', null)`), /AIF_LIBRARY_BAD_INPUT/, "지문 null");
  r = x(); assert.match(call(`select public.aif_library_prepare('${u}', '${r}', '${item}', 'save', 'persona', null, '${FP}', 'keep', '${jp(u, item, r)}', null)`), /AIF_LIBRARY_BAD_INPUT/, "수정인데 base null");
  r = x(); assert.match(call(prep({ user: u, req: r, item, op: "delete", base: 1, mode: "keep", json: null })), /AIF_LIBRARY_BAD_INPUT/, "삭제는 사진 방식 none만");
  r = x(); const ni = uuid("b"); assert.match(call(prep({ user: u, req: r, item: ni, mode: "keep", json: jp(u, ni, r) })), /AIF_LIBRARY_BAD_INPUT/, "만들기는 none·new만");
  r = x(); const pi = uuid("b"); assert.match(call(prep({ user: u, req: r, item: pi, op: "migrate", kind: "place", json: `${u}/library/${pi}.r-${r}.json` })), /AIF_LIBRARY_BAD_INPUT/, "이관은 persona만");
  r = x(); assert.equal(JSON.parse(svcOk(prep({ user: u, req: r, item, op: "save", kind: "place", base: 1, mode: "keep", json: `${u}/library/${item}.r-${r}.json` }))).reason, "kind", "항목 종류와 다른 수정은 conflict");
  r = x(); svcOk(prep({ user: u, req: r, item, op: "save", base: 1, mode: "keep", json: jp(u, item, r) }));
  assert.match(call(`select public.aif_library_mark_upload('${u}', '${r}', null, 'started')`), /AIF_LIBRARY_BAD_INPUT/, "which null");
  assert.match(call(`select public.aif_library_mark_upload('${u}', '${r}', 'json', null)`), /AIF_LIBRARY_BAD_INPUT/, "state null");
  assert.match(call(`select public.aif_library_reclaim_done('${u}', '${r}', null, true)`), /AIF_LIBRARY_BAD_INPUT/, "회수 which null");
  assert.match(call(`select public.aif_library_reclaim_done('${u}', '${r}', 'json', null)`), /AIF_LIBRARY_BAD_INPUT/, "부재 확인 null");
  assert.match(call(`select * from public.aif_library_abort_stale(null, 1)`), /AIF_LIBRARY_BAD_INPUT/, "임대 null");
  assert.match(call(`select * from public.aif_library_reclaim_candidates(null)`), /AIF_LIBRARY_BAD_INPUT/, "한도 null");
});

test("느린 정리(T2·T3): 커밋이 행을 잠근 동안 폐기는 건너뛰고(skip locked), 폐기가 먼저면 늦은 커밋은 변경 0", SKIP, async () => {
  const u = mkUser();
  const item = uuid("b"), req = uuid("c");
  svcOk(prep({ user: u, req, item, json: jp(u, item, req) }));
  finish(u, req);
  old(u, req);
  const holder = runAsync(`set role service_role; begin; select public.aif_library_commit('${u}', '${req}'); select pg_sleep(2); commit;`, "lib_commit_holder");
  await waitRow(`select 1 from pg_stat_activity where datname = current_database() and application_name = 'lib_commit_holder' and query like '%pg_sleep%';`);
  assert.equal(svcOk(`select count(*) from public.aif_library_abort_stale(60, 10) s where s.request_id = '${req}';`), "0", "커밋이 잠근 행은 폐기하지 않음");
  assert.equal((await holder).ok, true);
  assert.equal(reqRow(u, req, "status"), "committed");
  assert.equal(svcOk(`select count(*) from public.aif_library_abort_stale(60, 10) s where s.request_id = '${req}';`), "0", "이미 committed라 폐기 0");
  const item2 = uuid("b"), req2 = uuid("c");
  svcOk(prep({ user: u, req: req2, item: item2, json: jp(u, item2, req2) }));
  finish(u, req2);
  old(u, req2);
  assert.equal(svcOk(`select count(*) from public.aif_library_abort_stale(60, 10) s where s.request_id = '${req2}';`), "1");
  assert.equal(commit(u, req2).status, "aborted");
  assert.equal(q(`select count(*) from public.aif_library_items where user_id = '${u}' and id = '${item2}';`), "0");
});

test("커밋과 폐기가 동시에 와도 둘 중 하나만 성립", SKIP, async () => {
  const u = mkUser();
  const item = uuid("b"), req = uuid("c");
  svcOk(prep({ user: u, req, item, json: jp(u, item, req) }));
  finish(u, req);
  old(u, req);
  const [c, a] = await Promise.all([
    runAsync(`set role service_role; select public.aif_library_commit('${u}', '${req}');`, "lib_c"),
    runAsync(`set role service_role; select count(*) from public.aif_library_abort_stale(60, 10) s where s.request_id = '${req}';`, "lib_a"),
  ]);
  assert.equal(c.ok && a.ok, true);
  const status = reqRow(u, req, "status");
  const items = q(`select count(*) from public.aif_library_items where user_id = '${u}' and id = '${item}';`);
  assert.ok((status === "committed" && items === "1") || (status === "aborted" && items === "0"), `${status}/${items}`);
});

test("업로드 종료 입증 전 회수 후보 0(P3)·done 불가, 폐기 뒤 started 거절, finished 기록 뒤 후보 → done", SKIP, () => {
  const u = mkUser();
  const item = uuid("b"), req = uuid("c");
  svcOk(prep({ user: u, req, item, mode: "new", json: jp(u, item, req), photo: pp(u, item, req) }));
  assert.equal(mark(u, req, "json", "started").applied, true);
  old(u, req);
  svcOk(`select count(*) from public.aif_library_abort_stale(60, 10);`);
  const cand = () => svcOk(`select coalesce(string_agg(which, ',' order by which), '') from public.aif_library_reclaim_candidates(100) c where c.request_id = '${req}' and c.ready;`);
  assert.equal(cand(), "photo", "JSON은 started라 완료 가능 후보 아님, 사진은 시작하지 않아(null) 후보");
  assert.equal(svcOk(`select which || '|' || ready from public.aif_library_reclaim_candidates(100) c where c.request_id = '${req}' and not c.ready;`), "json|false", "started는 재확인 대상으로 따로 표시돼 조회됨");
  assert.equal(reqRow(u, req, "json_reclaim"), "pending");
  assert.deepEqual(mark(u, req, "photo", "started"), { status: "aborted", applied: false, upload: null }, "폐기 뒤 started는 기록되지 않음");
  assert.equal(svcOk(`select public.aif_library_reclaim_done('${u}', '${req}', 'json', true);`), "f", "started 상태면 done 불가");
  assert.equal(mark(u, req, "json", "finished").applied, true, "폐기 뒤에도 끝났다는 기록은 받음");
  assert.equal(cand(), "json,photo");
  assert.equal(svcOk(`select public.aif_library_reclaim_done('${u}', '${req}', 'json', true);`), "t");
  assert.equal(cand(), "photo");
});

test("참조 보호(P7, 방어): 회수 대상 경로가 어떤 항목의 현재 경로와 같으면 후보에서 빠짐", SKIP, () => {
  const u = mkUser();
  const { item } = created(u);
  // 고유 경로 규칙 때문에 정상 흐름에서는 생길 수 없는 상태 — 슈퍼유저로 항목의 현재 경로를 폐기된 요청의 staged 경로로 바꿔 방어 조건만 확인
  const { req: ghost } = prepSave(u, item, 1);
  old(u, ghost);
  svcOk(`select count(*) from public.aif_library_abort_stale(60, 10);`);
  assert.equal(reqRow(u, ghost, "json_reclaim"), "pending");
  assert.equal(svcOk(`select count(*) from public.aif_library_reclaim_candidates(100) c where c.request_id = '${ghost}';`), "1");
  q(`update public.aif_library_items set current_json_path = '${jp(u, item, ghost)}' where user_id = '${u}' and id = '${item}';`);
  assert.equal(svcOk(`select count(*) from public.aif_library_reclaim_candidates(100) c where c.request_id = '${ghost}';`), "0");
});

test("밀려난 파일은 유예(10분) 뒤에만 후보", SKIP, () => {
  const u = mkUser();
  const { item } = created(u);
  const { req } = prepSave(u, item, 1);
  finish(u, req);
  commit(u, req);
  const cnt = () => svcOk(`select count(*) from public.aif_library_reclaim_candidates(100, 600) c where c.request_id = '${req}';`);
  assert.equal(cnt(), "0");
  q(`update public.aif_library_requests set superseded_at = now() - interval '11 minutes' where user_id = '${u}' and request_id = '${req}';`);
  assert.equal(cnt(), "1");
});

test("50개 상한(T11·P8): 49개에서 두 연결이 동시에 만들기 → 회원 잠금으로 줄 서고 하나만 prepared", SKIP, async () => {
  const u = mkUser();
  for (let i = 0; i < 47; i += 1) created(u);
  const legacy = [uuid("d"), uuid("d")];
  const i1 = uuid("b"), i2 = uuid("b"), r1 = uuid("c"), r2 = uuid("c");
  const first = runAsync(`set role service_role; begin; ${prep({ user: u, req: r1, item: i1, json: jp(u, i1, r1), legacy })}; select pg_sleep(1.5); commit;`, "lib_cap_1");
  await waitRow(`select 1 from pg_stat_activity where datname = current_database() and application_name = 'lib_cap_1' and query like '%pg_sleep%';`);
  const second = runAsync(`set role service_role; ${prep({ user: u, req: r2, item: i2, kind: "place", json: `${u}/library/${i2}.r-${r2}.json`, legacy })};`, "lib_cap_2");
  assert.match(await lockWaiter("lib_cap_2"), /^Lock\|1$/, "두 번째는 회원 잠금을 기다림");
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

// ── 원본 세대 변경 즉시 폐기(Master AIF-PERSONA-ABORT-LOCAL msg_7950bd2dbd59, 설계 §8-10 4) ──
const abortCall = (user, req, fp = FP) => `select public.aif_library_abort_source_changed('${user}', '${req}', '${fp}')`;
function prepMigrate(u, { photo = false } = {}) {
  const item = uuid("b"), req = uuid("c");
  assert.equal(st(svcOk(prep({ user: u, req, item, op: "migrate", mode: photo ? "new" : "none", json: jp(u, item, req), photo: photo ? pp(u, item, req) : null }))), "prepared");
  return { item, req };
}

test("X-1 prepared migrate + 회원·요청·지문 일치 → aborted(source_changed), staged 회수 pending(사진 없으면 none), 재호출 멱등, 뒤이은 커밋 0", SKIP, () => {
  const u = mkUser();
  const { item, req } = prepMigrate(u, { photo: true });
  const r = JSON.parse(svcOk(abortCall(u, req)));
  assert.deepEqual([r.status, r.reason], ["aborted", "source_changed"]);
  assert.equal(reqRow(u, req, "status || '|' || abort_reason || '|' || json_reclaim || '|' || photo_reclaim"), "aborted|source_changed|pending|pending");
  const again = JSON.parse(svcOk(abortCall(u, req)));
  assert.deepEqual([again.status, again.reason, again.applied], ["aborted", "source_changed", false]);
  assert.equal(commit(u, req).status, "aborted");
  assert.equal(q(`select count(*) from public.aif_library_items where user_id = '${u}' and id = '${item}';`), "0");
  const { req: r2 } = prepMigrate(u);
  svcOk(abortCall(u, r2));
  assert.equal(reqRow(u, r2, "json_reclaim || '|' || photo_reclaim"), "pending|none");
});

test("X-2 committed 요청은 그대로(적용 0), 다른 사유로 이미 aborted면 사유 유지", SKIP, () => {
  const u = mkUser();
  const { req } = prepMigrate(u);
  finish(u, req);
  assert.equal(commit(u, req).status, "committed");
  const r = JSON.parse(svcOk(abortCall(u, req)));
  assert.deepEqual([r.status, r.applied], ["committed", false]);
  assert.equal(reqRow(u, req, "status"), "committed");
  const { req: r2 } = prepMigrate(u);
  old(u, r2);
  svcOk(`select count(*) from public.aif_library_abort_stale(60, 10);`);
  const s = JSON.parse(svcOk(abortCall(u, r2)));
  assert.deepEqual([s.status, s.reason, s.applied], ["aborted", "stale", false]);
});

test("X-3 다른 회원·없는 요청·지문 불일치·migrate 아님은 변경 0", SKIP, () => {
  const a = mkUser(), b = mkUser();
  const { req } = prepMigrate(a);
  assert.equal(JSON.parse(svcOk(abortCall(b, req))).status, "missing");
  assert.equal(JSON.parse(svcOk(abortCall(a, uuid("c")))).status, "missing");
  assert.equal(JSON.parse(svcOk(abortCall(a, req, FP2))).status, "fingerprint_mismatch");
  assert.equal(reqRow(a, req, "status"), "prepared");
  const { item } = created(a);
  const { req: save } = prepSave(a, item, 1);
  assert.deepEqual(JSON.parse(svcOk(abortCall(a, save))), { status: "rejected", reason: "not_migrate", applied: false });
  assert.equal(reqRow(a, save, "status"), "prepared");
  assert.match(errOf(svc(`select public.aif_library_abort_source_changed(null, '${req}', '${FP}')`)), /AIF_LIBRARY_BAD_INPUT/);
});

test("X-4 service_role만 실행(anon·authenticated 거절)", SKIP, () => {
  const u = mkUser();
  const { req } = prepMigrate(u);
  for (const role of ["anon", "authenticated"]) {
    const r = as(role, role === "authenticated" ? u : null, abortCall(u, req));
    assert.equal(r.ok, false);
    assert.match(errOf(r), /permission denied/);
  }
  assert.equal(reqRow(u, req, "status"), "prepared");
});

test("X-5 커밋과 폐기가 동시에 와도 단일 종결(같은 행 잠금)", SKIP, async () => {
  for (let i = 0; i < 3; i += 1) {
    const u = mkUser();
    const { item, req } = prepMigrate(u);
    finish(u, req);
    const [c, a] = await Promise.all([
      runAsync(`set role service_role; ${`select public.aif_library_commit('${u}', '${req}')`};`, `lib_x5c_${i}`),
      runAsync(`set role service_role; ${abortCall(u, req)};`, `lib_x5a_${i}`),
    ]);
    assert.equal(c.ok && a.ok, true);
    const status = reqRow(u, req, "status");
    const items = q(`select count(*) from public.aif_library_items where user_id = '${u}' and id = '${item}';`);
    assert.ok((status === "committed" && items === "1") || (status === "aborted" && items === "0"), `${status}/${items}`);
  }
});

test("X-6 시작만 기록된(started) 파일은 폐기 뒤에도 완료 간주 0 — 후보 ready=false·done 거절", SKIP, () => {
  const u = mkUser();
  const { req } = prepMigrate(u, { photo: true });
  mark(u, req, "json", "started");
  svcOk(abortCall(u, req));
  assert.equal(svcOk(`select which || ':' || ready from public.aif_library_reclaim_candidates(100) c where c.request_id = '${req}' and c.which = 'json';`), "json:false");
  assert.equal(svcOk(`select public.aif_library_reclaim_done('${u}', '${req}', 'json', true);`), "f");
  assert.equal(svcOk(`select public.aif_library_reclaim_done('${u}', '${req}', 'photo', true);`), "t", "시작하지 않은 사진은 회수 완료 가능");
});
