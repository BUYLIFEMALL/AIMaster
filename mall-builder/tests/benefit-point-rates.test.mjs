// B2B-IT12-GRADE-DIRECT-WRITE-P1 2단계 — 쿠폰 화면 등급별 적립률 저장이 등급 표 직접 쓰기 대신 0118 함수 한 번으로 가는지
// benefit-actions.ts를 그대로 옮겨 읽고(next·supabase는 가짜, 실제 DB 0), 저장 순서·부분 결과 문구·잘못된 값의 DB 호출 0을 본다
import { readFileSync } from "node:fs";
import assert from "node:assert/strict";
import test from "node:test";
import ts from "typescript";

const source = readFileSync(new URL("../src/lib/benefit-actions.ts", import.meta.url), "utf8");
const js = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, esModuleInterop: true } }).outputText;

const STORE = "10000000-0000-4000-8000-000000000001";
const G1 = "30000000-0000-4000-8000-000000000001";
const G2 = "30000000-0000-4000-8000-000000000002";
const G3 = "30000000-0000-4000-8000-000000000003";
const RPC = "mall_builder_grade_point_rates_save";
const CAN = "mall_builder_staff_can";

class Redirect extends Error { constructor(url) { super(url); this.url = url; } }

// can: 권한 확인(staff_can) 답 — 기본은 허용. store=false면 몰 없음
function fakeDb({ staff = true, store = true, can = () => ({ data: true, error: null }), settingsError = null, rpcResult = { data: { total: 1, changed: 1 }, error: null } } = {}) {
  const calls = [];
  const chain = (op, result) => {
    const q = {
      select(c) { op.select = c; return q; }, eq(k, v) { (op.eq ??= {})[k] = v; return q; }, maybeSingle() { return q; },
      update(row) { op.kind = "update"; op.row = row; return q; },
      then(ok, bad) { calls.push(op); return Promise.resolve(result(op)).then(ok, bad); },
    };
    return q;
  };
  const client = {
    from: (table) => ({
      select: (c) => chain({ table, kind: "select", select: c }, () => (table === "mall_builder_stores" ? { data: store ? { id: STORE } : null, error: null } : { data: [], error: null })),
      upsert: (row) => chain({ table, kind: "upsert", row }, () => ({ data: null, error: settingsError })),
      update: (row) => chain({ table, kind: "update", row }, () => ({ data: null, error: null })),
    }),
    rpc: (name, args) => chain({ kind: "rpc", name, args }, () => { if (name === "mall_builder_is_store_staff") return { data: staff, error: null }; if (name === CAN) return can(args); if (rpcResult instanceof Error) throw rpcResult; return rpcResult; }),
  };
  return { calls, client };
}

function load(db) {
  const revalidated = [];
  const modules = {
    "next/navigation": { redirect: (url) => { throw new Redirect(url); } },
    "next/cache": { revalidatePath: (p) => revalidated.push(p) },
    "@/lib/supabase/server": { createClient: async () => db.client },
    "@/lib/benefits": { validateCouponForm: () => null },
  };
  const mod = { exports: {} };
  new Function("require", "module", "exports", js)((n) => { assert.ok(n in modules, "예상 못한 의존 " + n); return modules[n]; }, mod, mod.exports);
  return { actions: mod.exports, revalidated };
}
async function run(fn) {
  try { await fn(); } catch (e) { if (e instanceof Redirect) { const u = new URL(e.url, "http://x"); return { error: u.searchParams.get("error"), ok: u.searchParams.get("ok"), msg: u.searchParams.get("msg") }; } throw e; }
  assert.fail("redirect 없이 끝남");
}
const base = { enabled: "on", earn_rate: "1", min_use: "0", use_unit: "100", max_use_rate: "100", expire_months: "12" };
const form = (extra = {}) => { const f = new FormData(); for (const [k, v] of Object.entries({ ...base, ...extra })) f.append(k, v); return f; };
const writes = (calls) => calls.filter((c) => c.kind === "upsert" || c.kind === "update" || (c.kind === "rpc" && c.name === RPC));

test("정상 — 포인트 설정 저장 뒤 0118 함수 한 번, 빈칸은 null·소수 첫째 자리 반올림", async () => {
  const db = fakeDb({ rpcResult: { data: { total: 3, changed: 2 }, error: null } });
  const { actions, revalidated } = load(db);
  const r = await run(() => actions.savePointSettingsAction("s1", form({ [`grade_rate_${G1}`]: "1.25", [`grade_rate_${G2}`]: "", [`grade_rate_${G3}`]: " 5 " })));
  assert.equal(r.ok, "1");
  assert.equal(r.msg, "포인트 설정을 저장했습니다.");
  const w = writes(db.calls);
  assert.deepEqual(w.map((c) => c.kind === "rpc" ? c.name : `${c.kind}:${c.table}`), ["upsert:mall_builder_point_settings", RPC]);
  assert.deepEqual(w[1].args, { p_store_id: STORE, p_rates: [{ grade_id: G1, rate: 1.3 }, { grade_id: G2, rate: null }, { grade_id: G3, rate: 5 }] });
  assert.equal(revalidated.length, 1);
});

test("등급 표 직접 update는 없다(소스·실행 모두)", async () => {
  assert.doesNotMatch(source, /from\("mall_builder_customer_grades"\)/);
  const db = fakeDb();
  await run(() => load(db).actions.savePointSettingsAction("s1", form({ [`grade_rate_${G1}`]: "2" })));
  assert.equal(db.calls.filter((c) => c.table === "mall_builder_customer_grades").length, 0);
});

test("적립률 칸이 없으면 함수를 부르지 않는다", async () => {
  const db = fakeDb();
  const r = await run(() => load(db).actions.savePointSettingsAction("s1", form()));
  assert.equal(r.ok, "1");
  assert.equal(db.calls.filter((c) => c.name === RPC).length, 0);
});

test("같은 값을 다시 보내도(서버 changed 0) 성공으로 끝난다", async () => {
  const db = fakeDb({ rpcResult: { data: { total: 1, changed: 0 }, error: null } });
  const r = await run(() => load(db).actions.savePointSettingsAction("s1", form({ [`grade_rate_${G1}`]: "2" })));
  assert.equal(r.ok, "1");
  assert.equal(db.calls.filter((c) => c.name === RPC).length, 1);
});

test("잘못된 적립률은 어떤 저장보다 먼저 거부 — DB 호출 0", async () => {
  for (const bad of ["51", "-1", "abc", "Infinity"]) {
    const db = fakeDb();
    const r = await run(() => load(db).actions.savePointSettingsAction("s1", form({ [`grade_rate_${G1}`]: "2", [`grade_rate_${G2}`]: bad })));
    assert.equal(r.ok, null, bad);
    assert.equal(r.error, "등급별 적립률은 0~50%로 입력해 주세요.", bad);
    assert.equal(db.calls.length, 0, `${bad} DB 호출 0`);
  }
});

test("함수가 확실히 거부(코드 있음)하면 성공 문구 없이 부분 결과를 정확히 알린다", async () => {
  const db = fakeDb({ rpcResult: { data: null, error: { code: "P0001", message: "등급 적립률은 유저 권한이 있는 운영사만 바꿀 수 있습니다." } } });
  const { actions, revalidated } = load(db);
  const r = await run(() => actions.savePointSettingsAction("s1", form({ [`grade_rate_${G1}`]: "2" })));
  assert.equal(r.ok, null);
  assert.equal(r.error, "포인트 설정은 저장했지만 등급별 적립률은 하나도 저장하지 못했습니다. 등급 적립률은 유저 권한이 있는 운영사만 바꿀 수 있습니다.");
  assert.equal(revalidated.length, 1, "저장된 포인트 설정이 있으니 화면은 새로");
});

test("포인트 설정 저장이 실패하면 적립률 함수는 부르지 않는다", async () => {
  const db = fakeDb({ settingsError: { message: "설정 저장 실패" } });
  const r = await run(() => load(db).actions.savePointSettingsAction("s1", form({ [`grade_rate_${G1}`]: "2" })));
  assert.equal(r.error, "설정 저장 실패");
  assert.equal(db.calls.filter((c) => c.name === RPC).length, 0);
});

test("직원이 아니면 아무것도 저장하지 않는다", async () => {
  const db = fakeDb({ staff: false });
  const r = await run(() => load(db).actions.savePointSettingsAction("s1", form({ [`grade_rate_${G1}`]: "2" })));
  assert.equal(r.error, "이 몰을 고칠 권한이 없습니다.");
  assert.equal(writes(db.calls).length, 0);
});

// ── Master msg_0cea8fcbf5cb 보완 (1) 등급 id 모양·대소문자 중복·20개 상한을 포인트 설정 저장 전에 ──
const many = (n) => Object.fromEntries(Array.from({ length: n }, (_, i) => [`grade_rate_30000000-0000-4000-8000-${String(i).padStart(12, "0")}`, "1"]));

test("등급 id 모양 오류는 포인트 설정 저장 전에 거부 — DB 호출 0", async () => {
  for (const bad of ["abc", "", "30000000-0000-4000-8000-00000000000", "30000000-0000-4000-8000-00000000000g", `${G1} `, `{${G1}}`]) {
    const db = fakeDb();
    const r = await run(() => load(db).actions.savePointSettingsAction("s1", form({ [`grade_rate_${G1}`]: "2", [`grade_rate_${bad}`]: "3" })));
    assert.equal(r.ok, null, JSON.stringify(bad));
    assert.equal(r.error, "등급을 찾을 수 없습니다. 화면을 새로 열어 다시 저장해 주세요.", JSON.stringify(bad));
    assert.equal(db.calls.length, 0, `${JSON.stringify(bad)} DB 호출 0`);
  }
});

const GX = "3000000a-bcde-4f00-8a00-00000000abcd";
test("대문자 UUID는 소문자로 맞춰 보내고, 대소문자만 다른 같은 등급은 중복으로 거부", async () => {
  let db = fakeDb();
  let r = await run(() => load(db).actions.savePointSettingsAction("s1", form({ [`grade_rate_${GX.toUpperCase()}`]: "2" })));
  assert.equal(r.ok, "1");
  assert.deepEqual(db.calls.find((c) => c.name === RPC).args.p_rates, [{ grade_id: GX, rate: 2 }]);
  db = fakeDb();
  r = await run(() => load(db).actions.savePointSettingsAction("s1", form({ [`grade_rate_${GX}`]: "2", [`grade_rate_${GX.toUpperCase()}`]: "3" })));
  assert.equal(r.error, "같은 등급이 두 번 들어 있습니다. 화면을 새로 열어 다시 저장해 주세요.");
  assert.equal(db.calls.length, 0);
});

test("등급 20개는 저장, 21개는 포인트 설정 저장 전에 거부", async () => {
  let db = fakeDb({ rpcResult: { data: { total: 20, changed: 20 }, error: null } });
  let r = await run(() => load(db).actions.savePointSettingsAction("s1", form(many(20))));
  assert.equal(r.ok, "1");
  assert.equal(db.calls.find((c) => c.name === RPC).args.p_rates.length, 20);
  db = fakeDb();
  r = await run(() => load(db).actions.savePointSettingsAction("s1", form(many(21))));
  assert.equal(r.error, "등급별 적립률은 한 번에 20개까지 저장할 수 있습니다.");
  assert.equal(db.calls.length, 0);
});

// ── (2) 확인된 DB 거부와 연결 단절·결과 불명확 구분 ──
const UNKNOWN = "포인트 설정은 저장했지만 등급별 적립률이 저장됐는지 확인하지 못했습니다(연결 문제). 다시 누르지 말고 이 화면을 새로 열어 지금 값을 확인해 주세요.";

test("결과 불명확(연결 끊김·예외·응답 모양 다름)은 성공도 미저장도 단정하지 않고, 다시 보내지 않는다", async () => {
  for (const [label, rpcResult] of [
    ["fetch 실패(코드 없음)", { data: null, error: { code: "", message: "TypeError: fetch failed" } }],
    ["코드 칸 없음", { data: null, error: { message: "network timeout" } }],
    ["예외", new Error("socket hang up")],
    ["응답 비어 있음", { data: null, error: null }],
    ["줄 수 다름", { data: { total: 1, changed: 1 }, error: null }],
  ]) {
    const db = fakeDb({ rpcResult });
    const { actions, revalidated } = load(db);
    const r = await run(() => actions.savePointSettingsAction("s1", form({ [`grade_rate_${G1}`]: "2", [`grade_rate_${G2}`]: "3" })));
    assert.equal(r.ok, null, label);
    assert.equal(r.error, UNKNOWN, label);
    assert.doesNotMatch(r.error, /하나도 저장하지 못했습니다/, label);
    assert.equal(db.calls.filter((c) => c.name === RPC).length, 1, `${label} 재시도 0`);
    assert.equal(revalidated.length, 1, `${label} 다시 읽게 화면 새로`);
  }
});

test("PostgREST 코드(PGRST…)도 확인된 거부 — 예: 0118 미적용 시 함수 없음", async () => {
  const db = fakeDb({ rpcResult: { data: null, error: { code: "PGRST202", message: "Could not find the function public.mall_builder_grade_point_rates_save" } } });
  const r = await run(() => load(db).actions.savePointSettingsAction("s1", form({ [`grade_rate_${G1}`]: "2" })));
  assert.equal(r.error, "포인트 설정은 저장했지만 등급별 적립률은 하나도 저장하지 못했습니다. Could not find the function public.mall_builder_grade_point_rates_save");
});

// ── Master msg_47913d4bf942: 코드가 있어도 DB가 결과를 모른다고 하는 08007·40003은 결과 불명 ──
test("SQLSTATE 08007·40003은 결과 불명 — 재조회 안내, 재시도 0, 미저장 단정 없음", async () => {
  for (const code of ["08007", "40003"]) {
    const db = fakeDb({ rpcResult: { data: null, error: { code, message: code === "08007" ? "transaction resolution unknown" : "statement completion unknown" } } });
    const { actions, revalidated } = load(db);
    const r = await run(() => actions.savePointSettingsAction("s1", form({ [`grade_rate_${G1}`]: "2" })));
    assert.equal(r.ok, null, code);
    assert.equal(r.error, UNKNOWN, code);
    assert.doesNotMatch(r.error, /하나도 저장하지 못했습니다/, code);
    assert.equal(db.calls.filter((c) => c.name === RPC).length, 1, `${code} 재시도 0`);
    assert.equal(revalidated.length, 1, code);
  }
});

test("확인된 권한·값 거부 코드는 그대로 「하나도 저장하지 못했습니다」", async () => {
  for (const [code, message] of [["42501", "permission denied for function mall_builder_grade_point_rates_save"], ["P0001", "등급을 찾을 수 없습니다."], ["22023", "invalid parameter value"]]) {
    const db = fakeDb({ rpcResult: { data: null, error: { code, message } } });
    const r = await run(() => load(db).actions.savePointSettingsAction("s1", form({ [`grade_rate_${G1}`]: "2" })));
    assert.equal(r.error, `포인트 설정은 저장했지만 등급별 적립률은 하나도 저장하지 못했습니다. ${message}`, code);
    assert.equal(db.calls.filter((c) => c.name === RPC).length, 1, code);
  }
});

// ── B2B-IT12-POINT-SETTINGS-APP-PREFLIGHT(Master msg_29c5c481b1b8): 포인트 설정 저장 전 customers 서버 선검사 ──
const DENY = "포인트 설정은 「유저·쿠폰·포인트」 권한이 있는 직원만 바꿀 수 있습니다. 대표 운영사에게 권한을 요청해 주세요. 저장한 칸은 없습니다.";
const CHECK_FAIL = "권한을 확인하지 못해 포인트 설정을 저장하지 않았습니다. 잠시 뒤 다시 저장해 주세요.";
const seq = (calls) => calls.map((c) => c.kind === "rpc" ? c.name : `${c.kind}:${c.table}`);

test("권한 있음 — customers 확인 1회(몰·직원 확인 뒤, 어떤 저장보다 먼저) 후 정상 저장", async () => {
  const asked = [];
  const db = fakeDb({ can: (args) => { asked.push(args); return { data: true, error: null }; }, rpcResult: { data: { total: 1, changed: 1 }, error: null } });
  const r = await run(() => load(db).actions.savePointSettingsAction("s1", form({ [`grade_rate_${G1}`]: "2" })));
  assert.equal(r.ok, "1");
  assert.deepEqual(asked, [{ p_store_id: STORE, p_perm: "customers" }]);
  assert.deepEqual(seq(db.calls), ["select:mall_builder_stores", "mall_builder_is_store_staff", CAN, "upsert:mall_builder_point_settings", RPC]);
});

test("권한 없음(customers 없음) — 저장 0·0118 함수 0·화면 새로 0, 한국어 안내", async () => {
  for (const withRates of [false, true]) {
    const db = fakeDb({ can: () => ({ data: false, error: null }) });
    const { actions, revalidated } = load(db);
    const r = await run(() => actions.savePointSettingsAction("s1", form(withRates ? { [`grade_rate_${G1}`]: "2" } : {})));
    assert.equal(r.ok, null);
    assert.equal(r.error, DENY);
    assert.equal(writes(db.calls).length, 0);
    assert.equal(db.calls.filter((c) => c.name === CAN).length, 1);
    assert.equal(revalidated.length, 0);
  }
});

test("비정상 답(null·'true'·1·undefined·객체)은 허용으로 보지 않는다 — 저장 0", async () => {
  for (const data of [null, "true", 1, undefined, { ok: true }]) {
    const db = fakeDb({ can: () => ({ data, error: null }) });
    const r = await run(() => load(db).actions.savePointSettingsAction("s1", form({ [`grade_rate_${G1}`]: "2" })));
    assert.equal(r.error, DENY, JSON.stringify(data));
    assert.equal(writes(db.calls).length, 0, JSON.stringify(data));
  }
});

test("권한 조회 실패 — 권한 없음으로 단정하지 않고 저장 0, 다시 저장 안내", async () => {
  for (const error of [{ code: "", message: "TypeError: fetch failed" }, { code: "PGRST202", message: "Could not find the function" }, { code: "57014", message: "canceling statement" }]) {
    const db = fakeDb({ can: () => ({ data: null, error }) });
    const { actions, revalidated } = load(db);
    const r = await run(() => actions.savePointSettingsAction("s1", form({ [`grade_rate_${G1}`]: "2" })));
    assert.equal(r.error, CHECK_FAIL, error.message);
    assert.doesNotMatch(r.error, /권한이 있는 직원만/);
    assert.equal(writes(db.calls).length, 0, error.message);
    assert.equal(revalidated.length, 0);
  }
});

test("입력 오류·몰 없음·직원 아님은 기존 문구 그대로, 권한 확인 호출 0", async () => {
  let db = fakeDb();
  let r = await run(() => load(db).actions.savePointSettingsAction("s1", form({ earn_rate: "51" })));
  assert.equal(r.error, "적립률은 0~50%로 입력해 주세요.");
  assert.equal(db.calls.length, 0);
  db = fakeDb({ store: false });
  r = await run(() => load(db).actions.savePointSettingsAction("s1", form({ [`grade_rate_${G1}`]: "2" })));
  assert.equal(r.error, "몰을 찾을 수 없습니다.");
  assert.equal(db.calls.filter((c) => c.name === CAN).length, 0);
  assert.equal(writes(db.calls).length, 0);
  db = fakeDb({ staff: false });
  r = await run(() => load(db).actions.savePointSettingsAction("s1", form()));
  assert.equal(r.error, "이 몰을 고칠 권한이 없습니다.");
  assert.equal(db.calls.filter((c) => c.name === CAN).length, 0);
});

test("선검사를 통과해도 표 규칙(RLS) 거부는 마지막 방어로 그대로 — 0118 함수 0", async () => {
  const db = fakeDb({ settingsError: { code: "42501", message: 'new row violates row-level security policy for table "mall_builder_point_settings"' } });
  const r = await run(() => load(db).actions.savePointSettingsAction("s1", form({ [`grade_rate_${G1}`]: "2" })));
  assert.match(r.error, /row-level security/);
  assert.equal(db.calls.filter((c) => c.name === RPC).length, 0);
});

test("선검사는 포인트 설정 저장에만 — 쿠폰·발급·포인트 가감 동작은 이번 범위 밖(호출 위치 1곳)", () => {
  assert.equal(source.match(/requireCustomers\(/g).length, 2, "정의 1 + 호출 1");
  const body = source.slice(source.indexOf("export async function savePointSettingsAction"), source.indexOf("export async function createCouponAction"));
  assert.match(body, /await requireCustomers\(supabase, storeId, back\);\n\s*const \{ error \} = await supabase\.from\("mall_builder_point_settings"\)/);
});
