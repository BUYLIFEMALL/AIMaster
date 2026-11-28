// B2B-IT12-COUPON-POINTS-APP-PREFLIGHT(Master msg_45661ddec8c3) — 쿠폰 만들기·켜기/끄기·포인트 직접 조정이
// 같은 몰의 「유저·쿠폰·포인트」(customers) 서버 확인이 성공했을 때만 기존 쓰기를 부르는지 본다.
// benefit-actions.ts를 그대로 옮겨 읽고(next·supabase는 가짜, 실제 계정·DB 0)
import { readFileSync } from "node:fs";
import assert from "node:assert/strict";
import test from "node:test";
import ts from "typescript";

const source = readFileSync(new URL("../src/lib/benefit-actions.ts", import.meta.url), "utf8");
const js = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, esModuleInterop: true } }).outputText;

const STORE = "10000000-0000-4000-8000-000000000001";
const COUPON = "40000000-0000-4000-8000-000000000001";
const CUST = "50000000-0000-4000-8000-000000000001";
const CAN = "mall_builder_staff_can";
const ADJ = "mall_builder_points_adjust";

class Redirect extends Error { constructor(url) { super(url); this.url = url; } }

function fakeDb({ staff = true, store = true, can = () => ({ data: true, error: null }), writeResult = { data: null, error: null }, adjustResult = { data: 1500, error: null } } = {}) {
  const calls = [];
  const chain = (op, result) => {
    const q = {
      select(c) { op.select = c; return q; }, eq(k, v) { (op.eq ??= {})[k] = v; return q; }, maybeSingle() { return q; },
      then(ok, bad) { calls.push(op); return Promise.resolve(result(op)).then(ok, bad); },
    };
    return q;
  };
  const client = {
    from: (table) => ({
      select: (c) => chain({ table, kind: "select", select: c }, () => (table === "mall_builder_stores" ? { data: store ? { id: STORE } : null, error: null } : { data: [], error: null })),
      insert: (row) => chain({ table, kind: "insert", row }, () => writeResult),
      update: (row) => chain({ table, kind: "update", row }, () => writeResult),
      upsert: (row) => chain({ table, kind: "upsert", row }, () => writeResult),
    }),
    rpc: (name, args) => chain({ kind: "rpc", name, args }, () => {
      if (name === "mall_builder_is_store_staff") return { data: staff, error: null };
      if (name === CAN) return can(args);
      if (name === ADJ) return adjustResult;
      return { data: null, error: null };
    }),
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
  try { await fn(); } catch (e) { if (e instanceof Redirect) { const u = new URL(e.url, "http://x"); return { path: u.pathname, error: u.searchParams.get("error"), ok: u.searchParams.get("ok"), msg: u.searchParams.get("msg") }; } throw e; }
  assert.fail("redirect 없이 끝남");
}
const fd = (obj) => { const f = new FormData(); for (const [k, v] of Object.entries(obj)) f.append(k, v); return f; };
const seq = (calls) => calls.map((c) => c.kind === "rpc" ? c.name : `${c.kind}:${c.table}`);
const writes = (calls) => calls.filter((c) => ["insert", "update", "upsert"].includes(c.kind) || (c.kind === "rpc" && c.name === ADJ));

// 동작별: 부르는 법·기존 쓰기 이름·성공 문구·확인 실패/거부 문구
const ACTIONS = [
  {
    label: "쿠폰 만들기", write: "insert:mall_builder_coupons",
    call: (a) => a.createCouponAction("s1", fd({ name: "가을", discount_type: "amount", value: "1000", min_order: "0", target: "all", issue_mode: "download" })),
    okMsg: "쿠폰 「가을」을(를) 만들었습니다.",
    fail: "권한을 확인하지 못해 쿠폰을 만들지 않았습니다. 잠시 뒤 다시 시도해 주세요.",
    deny: "쿠폰은 「유저·쿠폰·포인트」 권한이 있는 직원만 만들 수 있습니다. 대표 운영사에게 권한을 요청해 주세요. 쿠폰을 만들지 않았습니다.",
  },
  {
    label: "쿠폰 켜기/끄기", write: "update:mall_builder_coupons",
    call: (a) => a.toggleCouponAction("s1", COUPON, false),
    okMsg: "쿠폰을 껐습니다. 이미 받은 유저도 쓸 수 없습니다.",
    fail: "권한을 확인하지 못해 쿠폰을 켜거나 끄지 않았습니다. 잠시 뒤 다시 시도해 주세요.",
    deny: "쿠폰 켜기·끄기는 「유저·쿠폰·포인트」 권한이 있는 직원만 할 수 있습니다. 대표 운영사에게 권한을 요청해 주세요. 쿠폰 상태는 그대로입니다.",
  },
  {
    label: "포인트 직접 조정", write: ADJ,
    call: (a) => a.adjustPointsAction("s1", CUST, fd({ amount: "1,000", sign: "plus", note: "이벤트" })),
    okMsg: "포인트를 지급했습니다. 잔액 1,500점",
    fail: "권한을 확인하지 못해 포인트를 지급·차감하지 않았습니다. 잠시 뒤 다시 시도해 주세요.",
    deny: "포인트 지급·차감은 「유저·쿠폰·포인트」 권한이 있는 직원만 할 수 있습니다. 대표 운영사에게 권한을 요청해 주세요. 포인트는 바뀌지 않았습니다.",
  },
];

for (const A of ACTIONS) {
  test(`${A.label} — 권한 허용: 주소 몰 기준 customers 확인 1회 뒤에만 기존 쓰기 1회`, async () => {
    const asked = [];
    const db = fakeDb({ can: (args) => { asked.push(args); return { data: true, error: null }; } });
    const { actions, revalidated } = load(db);
    const r = await run(() => A.call(actions));
    assert.equal(r.ok, "1");
    assert.equal(r.msg, A.okMsg);
    assert.deepEqual(asked, [{ p_store_id: STORE, p_perm: "customers" }]);
    assert.deepEqual(seq(db.calls), ["select:mall_builder_stores", "mall_builder_is_store_staff", CAN, A.write]);
    assert.equal(revalidated.length, 1);
  });

  test(`${A.label} — 권한 거부: 쓰기 0·화면 새로 0, 실행하지 않았다는 안내`, async () => {
    const db = fakeDb({ can: () => ({ data: false, error: null }) });
    const { actions, revalidated } = load(db);
    const r = await run(() => A.call(actions));
    assert.equal(r.ok, null);
    assert.equal(r.error, A.deny);
    assert.equal(writes(db.calls).length, 0);
    assert.equal(revalidated.length, 0);
  });

  test(`${A.label} — 비정상 답(null·'true'·1·undefined·객체)은 허용 아님`, async () => {
    for (const data of [null, "true", 1, undefined, { ok: true }]) {
      const db = fakeDb({ can: () => ({ data, error: null }) });
      const r = await run(() => A.call(load(db).actions));
      assert.equal(r.error, A.deny, JSON.stringify(data));
      assert.equal(writes(db.calls).length, 0, JSON.stringify(data));
    }
  });

  test(`${A.label} — 확인 실패: 권한 없음으로 단정하지 않고 쓰기 0, 다시 시도 안내`, async () => {
    for (const error of [{ code: "", message: "TypeError: fetch failed" }, { code: "PGRST202", message: "Could not find the function" }, { code: "57014", message: "canceling statement" }]) {
      const db = fakeDb({ can: () => ({ data: null, error }) });
      const { actions, revalidated } = load(db);
      const r = await run(() => A.call(actions));
      assert.equal(r.error, A.fail, error.message);
      assert.doesNotMatch(r.error, /권한이 있는 직원만/);
      assert.equal(writes(db.calls).length, 0, error.message);
      assert.equal(revalidated.length, 0);
    }
  });

  test(`${A.label} — 몰 없음·직원 아님: 권한 확인 0·쓰기 0`, async () => {
    for (const [opts, msg] of [[{ store: false }, "몰을 찾을 수 없습니다."], [{ staff: false }, "이 몰을 고칠 권한이 없습니다."]]) {
      const db = fakeDb(opts);
      const r = await run(() => A.call(load(db).actions));
      assert.equal(r.error, msg);
      assert.equal(db.calls.filter((c) => c.name === CAN).length, 0);
      assert.equal(writes(db.calls).length, 0);
    }
  });
}

test("쿠폰 만들기 — 허용 뒤 기존 계약 그대로(주소 몰 store_id, 코드 중복 문구)", async () => {
  let db = fakeDb();
  await run(() => ACTIONS[0].call(load(db).actions));
  assert.equal(db.calls.find((c) => c.kind === "insert").row.store_id, STORE);
  db = fakeDb({ writeResult: { data: null, error: { code: "23505", message: 'duplicate key value violates unique constraint "mall_builder_coupons_store_code"' } } });
  const r = await run(() => ACTIONS[0].call(load(db).actions));
  assert.equal(r.error, "이미 쓰고 있는 쿠폰 코드입니다.");
});

test("쿠폰 켜기/끄기 — 허용 뒤 기존 계약 그대로(쿠폰 id·주소 몰로 좁힘, 켜기 문구)", async () => {
  const db = fakeDb();
  const r = await run(() => load(db).actions.toggleCouponAction("s1", COUPON, true));
  assert.equal(r.msg, "쿠폰을 다시 켰습니다.");
  const u = db.calls.find((c) => c.kind === "update");
  assert.deepEqual(u.row, { is_active: true });
  assert.deepEqual(u.eq, { id: COUPON, store_id: STORE });
});

test("포인트 직접 조정 — 입력 오류는 DB 호출 0(기존 문구)", async () => {
  for (const amount of ["", "0", "-5", "1.5", "abc"]) {
    const db = fakeDb();
    const r = await run(() => load(db).actions.adjustPointsAction("s1", CUST, fd({ amount, sign: "plus", note: "x" })));
    assert.equal(r.error, "포인트를 1 이상으로 입력해 주세요.", amount);
    assert.equal(db.calls.length, 0, amount);
  }
});

test("포인트 직접 조정 — 허용 뒤 함수 인자·차감 부호 그대로, 함수의 대상 검사 거부는 그대로 전달", async () => {
  let db = fakeDb({ adjustResult: { data: 200, error: null } });
  let r = await run(() => load(db).actions.adjustPointsAction("s1", CUST, fd({ amount: "300", sign: "minus", note: "반품" })));
  assert.deepEqual(db.calls.find((c) => c.name === ADJ).args, { p_customer_id: CUST, p_amount: -300, p_note: "반품" });
  assert.equal(r.msg, "포인트를 차감했습니다. 잔액 200점");
  assert.equal(r.path, `/s/s1/admin/customers/${CUST}`);
  // 다른 몰 유저 id 등은 함수(0043d)가 거부 — 앱은 그 결과를 바꾸지 않는다
  db = fakeDb({ adjustResult: { data: null, error: { code: "P0001", message: "이 손님의 포인트를 바꿀 권한이 없습니다." } } });
  r = await run(() => load(db).actions.adjustPointsAction("s1", CUST, fd({ amount: "300", sign: "plus", note: "x" })));
  assert.equal(r.error, "이 손님의 포인트를 바꿀 권한이 없습니다.");
  assert.equal(db.calls.filter((c) => c.name === ADJ).length, 1);
});

test("직접 발급·쿠폰 받기·코드 등록은 이번 범위 밖 — 앱 권한 확인 호출 0", async () => {
  const db = fakeDb();
  const { actions } = load(db);
  await run(() => actions.issueCouponAction("s1", COUPON, fd({ scope: "all" })));
  await run(() => actions.downloadCouponAction("s1", COUPON, "/s/s1"));
  await run(() => actions.redeemCouponAction("s1", fd({ code: "ABC" })));
  assert.equal(db.calls.filter((c) => c.name === CAN).length, 0);
});

test("포인트 설정의 기존 선검사 문구는 그대로", () => {
  assert.ok(source.includes("권한을 확인하지 못해 포인트 설정을 저장하지 않았습니다. 잠시 뒤 다시 저장해 주세요."));
  assert.ok(source.includes("포인트 설정은 「유저·쿠폰·포인트」 권한이 있는 직원만 바꿀 수 있습니다. 대표 운영사에게 권한을 요청해 주세요. 저장한 칸은 없습니다."));
});
