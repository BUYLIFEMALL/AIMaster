// B2B-IT12-GRADE-SAVE-VALIDATION — 등급·카테고리 할인율·최소 마진 저장의 입력 검증과 실패 표시
// grade-actions.ts를 그대로 옮겨 읽고(next·supabase는 가짜), 잘못된 값은 DB에 닿지 않고, 실패 뒤에는 성공 문구가 나오지 않는지 본다
import { readFileSync } from "node:fs";
import assert from "node:assert/strict";
import test from "node:test";
import ts from "typescript";

const source = readFileSync(new URL("../src/lib/grade-actions.ts", import.meta.url), "utf8");
const js = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, esModuleInterop: true } }).outputText;

const STORE = "10000000-0000-4000-8000-000000000001";
const CAT = "20000000-0000-4000-8000-000000000001";
const CAT2 = "20000000-0000-4000-8000-000000000002";
const GRADE = "30000000-0000-4000-8000-000000000001";
const CAN = "mall_builder_staff_can";
const RLS = { code: "42501", message: 'new row violates row-level security policy for table "mall_builder_category_grade_rates"' };

class Redirect extends Error {
  constructor(url) { super(url); this.url = url; }
}

/** 가짜 supabase — 호출을 calls에 남기고, respond(op)가 { data, error }를 돌려준다 */
/** can(op): products 권한 함수(mall_builder_staff_can) 답 — 기본은 권한 있음 */
function fakeDb(respond = () => ({ data: null, error: null }), { can = () => ({ data: true, error: null }) } = {}) {
  const calls = [];
  const chain = (op) => {
    const q = {
      select(cols) { op.select = cols; return q; },
      eq(k, v) { (op.eq ??= {})[k] = v; return q; },
      maybeSingle() { op.single = true; return q; },
      then(ok, bad) { calls.push(op); return Promise.resolve(op.kind === "rpc" && op.name === CAN ? can(op) : respond(op)).then(ok, bad); },
    };
    return q;
  };
  return {
    calls,
    client: {
      from: (table) => ({
        select: (cols) => chain({ table, kind: "select", select: cols }),
        upsert: (rows, opts) => chain({ table, kind: "upsert", rows, opts }),
        delete: () => chain({ table, kind: "delete" }),
      }),
      rpc: (name, args) => chain({ kind: "rpc", name, args }),
    },
  };
}

function load(db) {
  const revalidated = [];
  const modules = {
    "next/navigation": { redirect: (url) => { throw new Redirect(url); } },
    "next/cache": { revalidatePath: (p) => revalidated.push(p) },
    "@/lib/supabase/server": { createClient: async () => db.client },
  };
  const mod = { exports: {} };
  new Function("require", "module", "exports", js)((n) => { assert.ok(n in modules, "예상 못한 의존 " + n); return modules[n]; }, mod, mod.exports);
  return { actions: mod.exports, revalidated };
}

async function run(fn) {
  try { await fn(); } catch (e) { if (e instanceof Redirect) return parse(e.url); throw e; }
  assert.fail("redirect 없이 끝남");
}
function parse(url) {
  const u = new URL(url, "http://x");
  return { path: u.pathname, hash: u.hash, error: u.searchParams.get("error"), ok: u.searchParams.get("ok"), msg: u.searchParams.get("msg") };
}
const form = (o) => { const f = new FormData(); for (const [k, v] of Object.entries(o)) f.append(k, v); return f; };
const storeRow = (op) => (op.table === "mall_builder_stores" ? { data: { id: STORE }, error: null } : null);
const writes = (calls) => calls.filter((c) => (c.kind === "rpc" && c.name !== CAN) || c.kind === "upsert" || c.kind === "delete");

// ── 등급 저장 ──
test("등급 저장 — 빈칸 순서·할인율은 기존처럼 0, 숫자·쉼표·끝 %는 받는다", async () => {
  const db = fakeDb((op) => storeRow(op) ?? { data: GRADE, error: null });
  const { actions, revalidated } = load(db);
  let r = await run(() => actions.saveGradeAction("s1", null, form({ name: "도매", type: "business", rank: "", default_rate: "" })));
  assert.equal(r.ok, "1");
  assert.equal(r.msg, "등급을 추가했습니다.");
  assert.deepEqual(db.calls.at(-1).args, { p_store_id: STORE, p_id: null, p_name: "도매", p_is_business: true, p_rank: 0, p_default_rate: 0 });
  r = await run(() => actions.saveGradeAction("s1", GRADE, form({ name: "VIP", type: "consumer", rank: "1,000", default_rate: "15%" })));
  assert.equal(r.msg, "등급을 저장했습니다.");
  assert.equal(db.calls.at(-1).args.p_rank, 1000);
  assert.equal(db.calls.at(-1).args.p_default_rate, 15);
  assert.equal(revalidated.length, 2);
});

test("등급 저장 — 글자·음수·소수·범위 초과는 DB에 닿지 않고 거부", async () => {
  for (const [rank, rate, want] of [
    ["abc", "0", "순서는"], ["-5", "0", "순서는"], ["1001", "0", "순서는"], ["1.5", "0", "순서는"],
    ["0", "abc", "기본 할인율은"], ["0", "-5", "기본 할인율은"], ["0", "12.7", "기본 할인율은"], ["0", "91", "기본 할인율은"], ["0", "1e2", "기본 할인율은"],
  ]) {
    const db = fakeDb((op) => storeRow(op) ?? { data: GRADE, error: null });
    const { actions, revalidated } = load(db);
    const r = await run(() => actions.saveGradeAction("s1", GRADE, form({ name: "VIP", type: "consumer", rank, default_rate: rate })));
    assert.equal(r.ok, null, `${rank}/${rate}`);
    assert.ok(r.error?.startsWith(want), `${rank}/${rate} → ${r.error}`);
    assert.equal(db.calls.length, 0, `${rank}/${rate} DB 호출 0`);
    assert.equal(revalidated.length, 0);
  }
});

test("등급 저장 — DB 거부는 그 문구 그대로, 성공 문구 없음", async () => {
  const db = fakeDb((op) => storeRow(op) ?? { data: null, error: { message: "등급 관리는 손님 권한이 있는 운영자만 할 수 있습니다." } });
  const { actions, revalidated } = load(db);
  const r = await run(() => actions.saveGradeAction("s1", GRADE, form({ name: "VIP", type: "consumer", rank: "10", default_rate: "5" })));
  assert.equal(r.error, "등급 관리는 손님 권한이 있는 운영자만 할 수 있습니다.");
  assert.equal(r.ok, null);
  assert.equal(revalidated.length, 0);
});

// ── 카테고리 할인율 ──
const rateKey = (c, g = GRADE) => `rate_${c}_${g}`;
function ratesDb(current, { upsert, del, can } = {}) {
  return fakeDb((op) => {
    if (op.table === "mall_builder_stores") return { data: { id: STORE }, error: null };
    if (op.kind === "select") return { data: current, error: null };
    if (op.kind === "upsert") return upsert ? upsert(op) : { data: op.rows.map((x) => ({ category_id: x.category_id })), error: null };
    if (op.kind === "delete") return del ? del(op) : { data: [{ category_id: op.eq.category_id }], error: null };
    return { data: null, error: null };
  }, can ? { can } : {});
}

test("카테고리 할인율 — 바뀐 칸만 저장·지우고, 원래 없던 빈칸은 건드리지 않는다", async () => {
  const db = ratesDb([{ category_id: CAT, grade_id: GRADE, discount_rate: 10 }, { category_id: CAT2, grade_id: GRADE, discount_rate: 5 }]);
  const { actions, revalidated } = load(db);
  const other = "20000000-0000-4000-8000-000000000003";
  const r = await run(() => actions.saveCategoryRatesAction("s1", form({ [rateKey(CAT)]: "12", [rateKey(CAT2)]: "", [rateKey(other)]: "" })));
  assert.equal(r.ok, "1");
  assert.equal(r.msg, "카테고리 할인율을 저장했습니다(저장 1칸·지움 1칸).");
  assert.equal(r.hash, "#category-rates");
  const w = writes(db.calls);
  assert.equal(w.length, 2);
  assert.deepEqual(w[0].rows, [{ store_id: STORE, category_id: CAT, grade_id: GRADE, discount_rate: 12 }]);
  assert.deepEqual(w[1].eq, { store_id: STORE, category_id: CAT2, grade_id: GRADE });
  assert.equal(revalidated.length, 1);
});

test("카테고리 할인율 — 같은 값·원래 빈칸만이면 쓰지 않고 「바뀐 할인율이 없습니다」", async () => {
  const db = ratesDb([{ category_id: CAT, grade_id: GRADE, discount_rate: 10 }]);
  const { actions } = load(db);
  const r = await run(() => actions.saveCategoryRatesAction("s1", form({ [rateKey(CAT)]: "10", [rateKey(CAT2)]: "" })));
  assert.equal(r.msg, "바뀐 할인율이 없습니다.");
  assert.equal(writes(db.calls).length, 0);
});

test("카테고리 할인율 — 잘못된 칸이 하나라도 있으면 아무 칸도 쓰지 않는다", async () => {
  for (const bad of ["abc", "-5", "12.7", "91", "1e2"]) {
    const db = ratesDb([]);
    const { actions } = load(db);
    const r = await run(() => actions.saveCategoryRatesAction("s1", form({ [rateKey(CAT)]: "10", [rateKey(CAT2)]: bad })));
    assert.equal(r.ok, null, bad);
    assert.match(r.error, /0~90 사이 정수.*저장한 칸은 없습니다/, bad);
    assert.equal(db.calls.length, 0, `${bad} DB 호출 0`);
  }
});

test("카테고리 할인율 — 보안 규칙 거부는 한국어 안내, 저장 0칸, 지우기 진행 안 함", async () => {
  const db = ratesDb([{ category_id: CAT2, grade_id: GRADE, discount_rate: 5 }], { upsert: () => ({ data: null, error: RLS }) });
  const { actions, revalidated } = load(db);
  const r = await run(() => actions.saveCategoryRatesAction("s1", form({ [rateKey(CAT)]: "10", [rateKey(CAT2)]: "" })));
  assert.equal(r.ok, null);
  assert.equal(r.error, "카테고리 할인율을 저장할 권한이 없습니다. 대표 운영사에게 권한을 요청해 주세요. 저장한 칸은 없습니다.");
  assert.doesNotMatch(r.error, /row-level/);
  assert.equal(writes(db.calls).filter((c) => c.kind === "delete").length, 0);
  assert.equal(revalidated.length, 0);
});

test("카테고리 할인율 — 지우기 오류는 확인하고, 앞서 저장한 칸 수를 함께 알린다", async () => {
  const db = ratesDb([{ category_id: CAT2, grade_id: GRADE, discount_rate: 5 }], { del: () => ({ data: null, error: { message: "connection reset" } }) });
  const { actions, revalidated } = load(db);
  const r = await run(() => actions.saveCategoryRatesAction("s1", form({ [rateKey(CAT)]: "10", [rateKey(CAT2)]: "" })));
  assert.equal(r.ok, null);
  assert.equal(r.error, "저장 1칸·지움 0칸까지 처리하고 멈췄습니다. connection reset");
  assert.equal(revalidated.length, 1, "저장된 칸이 있으니 화면은 새로");
});

test("카테고리 할인율 — 보이던 칸이 0행 지워지면 성공 문구 없이 일부 미반영으로", async () => {
  const db = ratesDb([{ category_id: CAT2, grade_id: GRADE, discount_rate: 5 }], { del: () => ({ data: [], error: null }) });
  const { actions } = load(db);
  const r = await run(() => actions.saveCategoryRatesAction("s1", form({ [rateKey(CAT2)]: "" })));
  assert.equal(r.ok, null);
  assert.equal(r.error, "일부 칸이 반영되지 않았습니다(저장 0칸·지움 0/1칸). 새로고침해 지금 값을 확인해 주세요.");
});

test("카테고리 할인율 — 현재 값 읽기 실패면 쓰지 않는다", async () => {
  const db = fakeDb((op) => storeRow(op) ?? (op.kind === "select" ? { data: null, error: { message: "읽기 실패" } } : { data: [], error: null }));
  const { actions } = load(db);
  const r = await run(() => actions.saveCategoryRatesAction("s1", form({ [rateKey(CAT)]: "10" })));
  assert.equal(r.error, "읽기 실패");
  assert.equal(writes(db.calls).length, 0);
});

// ── 최소 마진 ──
function marginDb(result, can) {
  return fakeDb((op) => storeRow(op) ?? (op.kind === "upsert" ? result(op) : { data: null, error: null }), can ? { can } : {});
}

test("최소 마진 — 빈칸은 기존처럼 0, 소수 둘째 자리 반올림·끝 % 허용", async () => {
  for (const [raw, want] of [["", 0], ["0", 0], ["5", 5], ["5.555", 5.56], ["7.5%", 7.5], ["100", 100]]) {
    const db = marginDb((op) => ({ data: [{ store_id: op.rows.store_id }], error: null }));
    const { actions } = load(db);
    const r = await run(() => actions.saveMinMarginAction("s1", form({ min_margin: raw })));
    assert.equal(r.ok, "1", raw);
    assert.equal(r.msg, `최소 마진을 ${want}%로 저장했습니다.`, raw);
    assert.equal(writes(db.calls)[0].rows.min_margin_rate, want, raw);
  }
});

test("최소 마진 — 글자·음수·형식 오류·100 초과는 거부, DB 호출 0 (예전엔 abc가 0%로 저장)", async () => {
  for (const bad of ["abc", "-5", "1.2.3", "100.01", "5a", "."]) {
    const db = marginDb(() => ({ data: [{}], error: null }));
    const { actions } = load(db);
    const r = await run(() => actions.saveMinMarginAction("s1", form({ min_margin: bad })));
    assert.equal(r.ok, null, bad);
    assert.equal(r.error, "최소 마진은 0~100 사이 숫자(%)로 적어 주세요.", bad);
    assert.equal(db.calls.length, 0, bad);
  }
});

test("최소 마진 — 보안 규칙 거부·0행 저장은 성공 문구 없음", async () => {
  let db = marginDb(() => ({ data: null, error: { ...RLS, message: RLS.message.replace("category_grade_rates", "price_rules") } }));
  let r = await run(() => load(db).actions.saveMinMarginAction("s1", form({ min_margin: "5" })));
  assert.equal(r.ok, null);
  assert.equal(r.error, "최소 마진을 저장할 권한이 없습니다. 대표 운영사에게 권한을 요청해 주세요.");
  db = marginDb(() => ({ data: [], error: null }));
  r = await run(() => load(db).actions.saveMinMarginAction("s1", form({ min_margin: "5" })));
  assert.equal(r.ok, null);
  assert.equal(r.error, "최소 마진이 저장되지 않았습니다. 새로고침해 지금 값을 확인해 주세요.");
});

test("몰을 못 찾으면 어떤 저장도 하지 않는다", async () => {
  const db = fakeDb(() => ({ data: null, error: null }));
  const { actions } = load(db);
  for (const fn of [
    () => actions.saveGradeAction("none", null, form({ name: "a", type: "consumer", rank: "0", default_rate: "0" })),
    () => actions.saveCategoryRatesAction("none", form({ [rateKey(CAT)]: "10" })),
    () => actions.saveMinMarginAction("none", form({ min_margin: "5" })),
  ]) {
    const r = await run(fn);
    assert.equal(r.error, "몰을 찾을 수 없습니다.");
  }
  assert.equal(writes(db.calls).length, 0);
});

// ── 모양 오류(Master msg_b10964b82cbe): 쉼표·%만, 잘못 묶인 쉼표, 순서의 % → 빈칸 취급·다른 숫자 저장 없이 거부 ──
const SHAPE_BAD = ["%", ",", ",,", " % ", "1,00", "10,0", "1,0000", ",100", "100,", "0,500", "1,,000", "%10", "10%%", "10 % %"];

test("모양 오류 — 등급 순서·기본 할인율: RPC 0, 순서에는 % 불가", async () => {
  const cases = [...SHAPE_BAD.map((b) => ["rank", b]), ...SHAPE_BAD.map((b) => ["default_rate", b]), ["rank", "10%"], ["rank", "10 %"]];
  for (const [name, bad] of cases) {
    const db = fakeDb((op) => storeRow(op) ?? { data: GRADE, error: null });
    const { actions } = load(db);
    const f = { name: "VIP", type: "consumer", rank: "10", default_rate: "5", [name]: bad };
    const r = await run(() => actions.saveGradeAction("s1", GRADE, form(f)));
    assert.equal(r.ok, null, `${name}=${JSON.stringify(bad)}`);
    assert.ok(r.error, `${name}=${JSON.stringify(bad)}`);
    assert.equal(db.calls.length, 0, `${name}=${JSON.stringify(bad)} RPC 0`);
  }
});

test("모양 정상 — 명시 0 유지, 합법 천 단위·표시용 % 파싱", async () => {
  for (const [rank, rate, wantRank, wantRate] of [["0", "0", 0, 0], ["0", "0%", 0, 0], ["1,000", "90 %", 1000, 90], ["010", "05", 10, 5]]) {
    const db = fakeDb((op) => storeRow(op) ?? { data: GRADE, error: null });
    const { actions } = load(db);
    const r = await run(() => actions.saveGradeAction("s1", GRADE, form({ name: "VIP", type: "consumer", rank, default_rate: rate })));
    assert.equal(r.ok, "1", `${rank}/${rate}`);
    assert.equal(db.calls.at(-1).args.p_rank, wantRank);
    assert.equal(db.calls.at(-1).args.p_default_rate, wantRate);
  }
});

test("모양 오류 — 카테고리 할인율: 다른 칸이 정상이어도 읽기·저장·삭제 0", async () => {
  for (const bad of SHAPE_BAD) {
    const db = ratesDb([{ category_id: CAT, grade_id: GRADE, discount_rate: 10 }]);
    const { actions } = load(db);
    const r = await run(() => actions.saveCategoryRatesAction("s1", form({ [rateKey(CAT)]: "12", [rateKey(CAT2)]: bad })));
    assert.equal(r.ok, null, JSON.stringify(bad));
    assert.equal(db.calls.length, 0, `${JSON.stringify(bad)} DB 호출 0`);
  }
});

test("카테고리 할인율 — 명시 0과 끝 %는 값으로 저장(빈칸=지우기와 구분)", async () => {
  const db = ratesDb([{ category_id: CAT, grade_id: GRADE, discount_rate: 10 }]);
  const { actions } = load(db);
  const r = await run(() => actions.saveCategoryRatesAction("s1", form({ [rateKey(CAT)]: "0", [rateKey(CAT2)]: "7%" })));
  assert.equal(r.msg, "카테고리 할인율을 저장했습니다(저장 2칸·지움 0칸).");
  const w = writes(db.calls);
  assert.deepEqual(w.map((c) => c.kind), ["upsert"]);
  assert.deepEqual(w[0].rows.map((x) => x.discount_rate), [0, 7]);
});

test("모양 오류 — 최소 마진: 저장 0, 정상 소수 마진은 유지", async () => {
  for (const bad of [...SHAPE_BAD, "1,000.5", "5.", ".5", "5..5", "5.5%%"]) {
    const db = marginDb(() => ({ data: [{}], error: null }));
    const { actions } = load(db);
    const r = await run(() => actions.saveMinMarginAction("s1", form({ min_margin: bad })));
    assert.equal(r.ok, null, JSON.stringify(bad));
    assert.equal(db.calls.length, 0, `${JSON.stringify(bad)} 저장 0`);
  }
  for (const [raw, want] of [["0", 0], ["0.5", 0.5], ["12.25 %", 12.25], ["99.999", 100]]) {
    const db = marginDb((op) => ({ data: [{ store_id: op.rows.store_id }], error: null }));
    const r = await run(() => load(db).actions.saveMinMarginAction("s1", form({ min_margin: raw })));
    assert.equal(r.ok, "1", raw);
    assert.equal(writes(db.calls)[0].rows.min_margin_rate, want, raw);
  }
});

// ── P2 서버 선검사(Master msg_1504bda22c05): 두 저장은 staff_can(몰,'products')를 먼저 묻고, 아니면 읽기·쓰기 0 ──
const NO_CAN = () => ({ data: false, error: null });
const canCalls = (calls) => calls.filter((c) => c.kind === "rpc" && c.name === CAN);

test("products 권한 있음 — 두 저장 모두 권한 함수 1회(몰·products) 뒤 기존대로 저장", async () => {
  let db = ratesDb([]);
  let r = await run(() => load(db).actions.saveCategoryRatesAction("s1", form({ [rateKey(CAT)]: "10" })));
  assert.equal(r.msg, "카테고리 할인율을 저장했습니다(저장 1칸·지움 0칸).");
  assert.deepEqual(canCalls(db.calls).map((c) => c.args), [{ p_store_id: STORE, p_perm: "products" }]);
  assert.ok(db.calls.indexOf(canCalls(db.calls)[0]) < db.calls.findIndex((c) => c.table === "mall_builder_category_grade_rates"), "권한 확인이 읽기보다 먼저");
  db = marginDb((op) => ({ data: [{ store_id: op.rows.store_id }], error: null }));
  r = await run(() => load(db).actions.saveMinMarginAction("s1", form({ min_margin: "5" })));
  assert.equal(r.msg, "최소 마진을 5%로 저장했습니다.");
  assert.deepEqual(canCalls(db.calls).map((c) => c.args), [{ p_store_id: STORE, p_perm: "products" }]);
});

test("products 권한 없음(customers만 등) — 한국어 안내, 표 읽기·쓰기·화면 갱신 0", async () => {
  let db = ratesDb([{ category_id: CAT2, grade_id: GRADE, discount_rate: 5 }], { can: NO_CAN });
  let l = load(db);
  let r = await run(() => l.actions.saveCategoryRatesAction("s1", form({ [rateKey(CAT)]: "10", [rateKey(CAT2)]: "" })));
  assert.equal(r.ok, null);
  assert.equal(r.error, "카테고리 할인율은 「상품·재고·공동구매」 권한이 있는 직원만 바꿀 수 있습니다. 대표 운영사에게 권한을 요청해 주세요. 저장한 칸은 없습니다.");
  assert.equal(r.hash, "#category-rates");
  assert.equal(db.calls.filter((c) => c.table === "mall_builder_category_grade_rates").length, 0);
  assert.equal(l.revalidated.length, 0);
  db = marginDb(() => ({ data: [{}], error: null }), NO_CAN);
  l = load(db);
  r = await run(() => l.actions.saveMinMarginAction("s1", form({ min_margin: "5" })));
  assert.equal(r.error, "최소 마진은 「상품·재고·공동구매」 권한이 있는 직원만 바꿀 수 있습니다. 대표 운영사에게 권한을 요청해 주세요. 저장한 칸은 없습니다.");
  assert.equal(r.hash, "#margin");
  assert.equal(writes(db.calls).length, 0);
  assert.equal(l.revalidated.length, 0);
});

test("권한 답이 true가 아니면(null·문자 'true'·빈 응답) 모두 거부 — 닫힌 쪽", async () => {
  for (const data of [null, "true", 1, undefined]) {
    const db = marginDb(() => ({ data: [{}], error: null }), () => ({ data, error: null }));
    const r = await run(() => load(db).actions.saveMinMarginAction("s1", form({ min_margin: "5" })));
    assert.match(r.error, /권한이 있는 직원만/, String(data));
    assert.equal(writes(db.calls).length, 0, String(data));
  }
});

test("권한 확인 자체가 실패(연결 등) — 권한 없음으로 단정하지 않고 저장 0, 다시 저장 안내", async () => {
  const fail = () => ({ data: null, error: { code: "", message: "fetch failed" } });
  let db = ratesDb([], { can: fail });
  let r = await run(() => load(db).actions.saveCategoryRatesAction("s1", form({ [rateKey(CAT)]: "10" })));
  assert.equal(r.error, "권한을 확인하지 못해 카테고리 할인율은 저장하지 않았습니다. 잠시 뒤 다시 저장해 주세요.");
  assert.doesNotMatch(r.error, /권한이 있는 직원만/);
  assert.equal(db.calls.filter((c) => c.table === "mall_builder_category_grade_rates").length, 0);
  db = marginDb(() => ({ data: [{}], error: null }), fail);
  r = await run(() => load(db).actions.saveMinMarginAction("s1", form({ min_margin: "5" })));
  assert.equal(r.error, "권한을 확인하지 못해 최소 마진은 저장하지 않았습니다. 잠시 뒤 다시 저장해 주세요.");
  assert.equal(writes(db.calls).length, 0);
});

test("입력 오류·몰 없음은 권한 확인보다 먼저 — 권한 함수 호출 0, 등급 저장은 권한 함수를 부르지 않는다", async () => {
  let db = ratesDb([]);
  await run(() => load(db).actions.saveCategoryRatesAction("s1", form({ [rateKey(CAT)]: "abc" })));
  assert.equal(canCalls(db.calls).length, 0);
  db = fakeDb(() => ({ data: null, error: null }));
  await run(() => load(db).actions.saveMinMarginAction("none", form({ min_margin: "5" })));
  assert.equal(canCalls(db.calls).length, 0);
  db = fakeDb((op) => storeRow(op) ?? { data: GRADE, error: null });
  const r = await run(() => load(db).actions.saveGradeAction("s1", GRADE, form({ name: "VIP", type: "consumer", rank: "10", default_rate: "5" })));
  assert.equal(r.ok, "1");
  assert.equal(canCalls(db.calls).length, 0, "등급 저장은 기존 RPC(customers 기준)만");
});

test("DB 보안 규칙은 그대로 마지막 방어 — 선검사를 통과해도 RLS 거부면 기존 안내", async () => {
  const db = ratesDb([], { upsert: () => ({ data: null, error: RLS }) });
  const r = await run(() => load(db).actions.saveCategoryRatesAction("s1", form({ [rateKey(CAT)]: "10" })));
  assert.equal(r.error, "카테고리 할인율을 저장할 권한이 없습니다. 대표 운영사에게 권한을 요청해 주세요. 저장한 칸은 없습니다.");
});
