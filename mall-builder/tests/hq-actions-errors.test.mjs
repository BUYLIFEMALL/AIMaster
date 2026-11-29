// E12 M12(Master msg_d4bdd83f6970·msg_36c561c9c18e) — 본사 템플릿 서버 동작의 DB 오류 처리(합성 대역만, 실제 DB·네트워크 0)
// 화면에는 고정 안내만, 서버 기록에는 「동작 이름 + 형식이 맞는 오류 코드」만. 원문·SQL·행·식별자·비밀은 어디에도 싣지 않는다
// next/cache·@/lib/supabase/server·@/lib/store·@/lib/builder/hq-store는 합성 대역으로 바꾸고,
// hq-admin-rules·hq-templates·businessInfo(순수 함수)는 실제 판을 쓴다. 외부 패키지(sanitize-html)는 MB_NODE_MODULES_BASE에서만 찾는다
import { test, beforeEach, afterEach, mock } from "node:test";
import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import { existsSync, readFileSync } from "node:fs";
import { fileURLToPath, pathToFileURL } from "node:url";
import { dirname, join } from "node:path";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const NM_BASE = process.env.MB_NODE_MODULES_BASE ? pathToFileURL(join(process.env.MB_NODE_MODULES_BASE, "package.json")).href : null;
const js = (src) => "data:text/javascript," + encodeURIComponent(src);
const STUBS = {
  "next/cache": js(`export const revalidatePath = (p) => globalThis.__hq.revalidated.push(p);`),
  "@/lib/supabase/server": js(`export async function createClient() { return { rpc: async (fn, args) => { const h = globalThis.__hq; h.rpcCalls.push({ fn, args }); return h.rpcResult; } }; }`),
  "@/lib/store": js(`export async function getMyStores() { return globalThis.__hq.stores; } export async function getCurrentUser() { return globalThis.__hq.user; }`),
  "@/lib/builder/hq-store": js(`export async function isHqAdmin() { return globalThis.__hq.admin; } export async function getHqTemplate() { return globalThis.__hq.row; } export async function readSourceSnapshot() { return globalThis.__hq.src; }`),
};
registerHooks({
  resolve(spec, ctx, next) {
    if (STUBS[spec]) return { url: STUBS[spec], shortCircuit: true };
    if (spec.startsWith("@/")) {
      for (const ext of ["", ".ts", ".tsx"]) {
        const p = join(ROOT, "src", spec.slice(2) + ext);
        if (existsSync(p)) return { url: pathToFileURL(p).href, shortCircuit: true };
      }
    }
    try {
      return next(spec, ctx);
    } catch (e) {
      if (NM_BASE && !spec.startsWith(".") && !spec.startsWith("node:")) return next(spec, { ...ctx, parentURL: NM_BASE });
      throw e;
    }
  },
});

const A = await import("../src/app/hq/templates/actions.ts");
const { LAYOUTS, applyTemplate } = await import("../src/lib/builder/templates.ts");

const STORE = "11111111-1111-4111-8111-111111111111";
const TID = "22222222-2222-4222-8222-222222222222";
const FIXED = {
  denied: "권한이 없어 처리하지 않았습니다. 본사 관리자 계정인지 확인해 주세요.",
  state: "지금 상태에서는 처리할 수 없습니다. 새로 고침한 뒤 상태와 점검표를 다시 확인해 주세요.",
  conflict: "다른 판과 겹치거나 저장 조건에 맞지 않아 처리하지 않았습니다. 새로 고침한 뒤 다시 확인해 주세요.",
  other: "처리하지 못했습니다. 잠시 뒤 다시 시도하고, 계속되면 본사 관리자에게 알려 주세요.",
};
// 원문에 섞어 넣는 「새면 안 되는 것」 — SQL·표/제약/함수 이름·행 값·id·연락처·비밀
const LEAK = ["mall_builder_hq_templates", "check constraint", "select ", "Failing row", TID, STORE, "010-1234-5678", "sk-synth-SECRET", "auth.uid"];
const rawError = (code) => ({
  code,
  message: `new row for relation "mall_builder_hq_templates" violates check constraint "x" — select * from auth.uid()`,
  details: `Failing row contains (${TID}, ${STORE}, 010-1234-5678, sk-synth-SECRET).`,
  hint: "select * from public.mall_builder_hq_templates",
});
const meta = { name: "봄 도매", description: "", industries: ["b2b"], moods: ["깔끔"], default_color: "navy", color_picker: true };
const snapshot = applyTemplate(LAYOUTS[0].id, undefined, { now: 0, storeName: "합성몰" });
const fullChecklist = { m375: true, d1280: true, identity: true, claims: true, contrast: true };

let logs;
beforeEach(() => {
  globalThis.__hq = {
    admin: true,
    user: { id: "u-synth" },
    stores: [{ id: STORE, name: "합성몰", slug: "synth", business_info: null }],
    src: { ok: true, snapshot },
    row: null,
    rpcCalls: [],
    rpcResult: { data: TID, error: null },
    revalidated: [],
  };
  logs = [];
  mock.method(console, "error", (...a) => logs.push(a.map(String).join(" ")));
});
afterEach(() => mock.restoreAll());

const noLeak = (s, label) => {
  for (const x of LEAK) assert.equal(String(s).includes(x), false, `${label}: ${x}`);
};
const draftRow = () => {
  return { id: TID, template_key: "spring", version: 1, status: "draft", ...meta, design: null, timesale_days: {}, revision: 1, source_store_id: STORE, checklist: null, reject_reason: null, updated_at: "", published_at: null };
};
// capture로 만든 실제 정리본 design을 저장 동작 시험의 행에 쓴다(저장 전 검사를 통과하는 design)
async function realDesign() {
  const r = await A.captureHqTemplateAction(STORE, "spring", meta);
  assert.equal(r.ok, true, `capture 성공이어야 함: ${JSON.stringify(r)}`);
  const call = globalThis.__hq.rpcCalls.at(-1);
  globalThis.__hq.rpcCalls = [];
  globalThis.__hq.revalidated = [];
  logs.length = 0;
  return { design: call.args.p_design, days: call.args.p_timesale_days };
}

test("1. 성공 — capture·saveMeta·newVersion·상태 전환 5종: 결과 정상, 기록 0, 경로 갱신 1회, RPC 이름·인자 이름 그대로", async () => {
  const r = await A.captureHqTemplateAction(STORE, "spring", meta);
  assert.equal(r.ok, true);
  assert.equal(r.id, TID);
  assert.equal(globalThis.__hq.rpcCalls.length, 1);
  assert.equal(globalThis.__hq.rpcCalls[0].fn, "mall_builder_hq_template_save");
  assert.deepEqual(Object.keys(globalThis.__hq.rpcCalls[0].args), ["p_id", "p_template_key", "p_meta", "p_design", "p_source_store_id", "p_timesale_days"]);
  assert.deepEqual(globalThis.__hq.revalidated, ["/hq/templates"]);
  assert.equal(logs.length, 0);

  const { design, days } = await realDesign();
  globalThis.__hq.row = { ...draftRow(), design, timesale_days: days };
  assert.deepEqual(await A.saveHqMetaAction(TID, meta), { ok: true });
  assert.equal(globalThis.__hq.rpcCalls[0].args.p_id, TID);
  const nv = await A.newHqVersionAction(TID);
  assert.equal(nv.ok, true);
  assert.equal(globalThis.__hq.rpcCalls[1].args.p_id, null);

  const cases = [
    ["submit", () => A.submitHqTemplateAction(TID), ["p_id"]],
    ["reject", () => A.rejectHqTemplateAction(TID, " 문구 확인 "), ["p_id", "p_reason"]],
    ["publish", () => A.publishHqTemplateAction(TID, fullChecklist, 3), ["p_id", "p_checklist", "p_revision"]],
    ["withdraw", () => A.withdrawHqTemplateAction(TID), ["p_id"]],
    ["republish", () => A.republishHqTemplateAction(TID), ["p_id"]],
  ];
  for (const [name, run, keys] of cases) {
    globalThis.__hq.rpcCalls = [];
    assert.deepEqual(await run(), { ok: true }, name);
    assert.equal(globalThis.__hq.rpcCalls.length, 1, name);
    assert.equal(globalThis.__hq.rpcCalls[0].fn, `mall_builder_hq_template_${name}`, name);
    assert.deepEqual(Object.keys(globalThis.__hq.rpcCalls[0].args), keys, name);
  }
  assert.equal(globalThis.__hq.rpcCalls[0].args.p_id, TID);
  assert.equal(logs.length, 0, "성공에서는 기록 0");
});

test("2. 오류 네 경로 — capture·saveMeta·newVersion·transition: 화면은 고정 안내, 기록은 「action=… code=…」 한 줄, 원문 0", async () => {
  const { design, days } = await realDesign();
  const sites = [
    ["capture", () => A.captureHqTemplateAction(STORE, "spring", meta)],
    ["saveMeta", () => A.saveHqMetaAction(TID, meta)],
    ["newVersion", () => A.newHqVersionAction(TID)],
    ["submit", () => A.submitHqTemplateAction(TID)],
  ];
  const codes = [
    ["42501", FIXED.denied],
    ["P0001", FIXED.state],
    ["23514", FIXED.conflict],
    ["23505", FIXED.conflict],
    ["PGRST202", FIXED.other],
    ["XX000", FIXED.other],
  ];
  let n = 0;
  for (const [action, run] of sites) {
    for (const [code, expected] of codes) {
      globalThis.__hq.row = { ...draftRow(), design, timesale_days: days };
      globalThis.__hq.rpcResult = { data: null, error: rawError(code) };
      globalThis.__hq.revalidated = [];
      logs.length = 0;
      const r = await run();
      assert.deepEqual(r, { ok: false, error: expected }, `${action}/${code}`);
      noLeak(JSON.stringify(r), `화면 ${action}/${code}`);
      assert.deepEqual(logs, [`[hq-templates] action=${action} code=${code}`], `기록 ${action}/${code}`);
      noLeak(logs.join("\n"), `기록 ${action}/${code}`);
      assert.deepEqual(globalThis.__hq.revalidated, [], `실패면 경로 갱신 0 ${action}/${code}`);
      n++;
    }
  }
  assert.equal(n, 24);
});

test("3. 상태 전환 5종 모두 같은 처리 — 동작 이름이 기록에 맞게 남는다", async () => {
  const runs = {
    submit: () => A.submitHqTemplateAction(TID),
    reject: () => A.rejectHqTemplateAction(TID, "사유"),
    publish: () => A.publishHqTemplateAction(TID, fullChecklist, 2),
    withdraw: () => A.withdrawHqTemplateAction(TID),
    republish: () => A.republishHqTemplateAction(TID),
  };
  for (const [action, run] of Object.entries(runs)) {
    globalThis.__hq.rpcResult = { data: null, error: rawError("P0001") };
    logs.length = 0;
    assert.deepEqual(await run(), { ok: false, error: FIXED.state }, action);
    assert.deepEqual(logs, [`[hq-templates] action=${action} code=P0001`], action);
  }
});

test("4. 형식이 안 맞는 코드는 기록에 싣지 않는다(unknown) — 원문이 code 칸에 섞여도 새지 않음", async () => {
  const bad = [undefined, null, 42501, "", "p0001", "P0001 ", "P000", "P00011", "PGRST20", "PGRST2021", `P0001;${TID}`, "42501\nselect 1", { x: 1 }];
  for (const code of bad) {
    globalThis.__hq.rpcResult = { data: null, error: { ...rawError("x"), code } };
    logs.length = 0;
    const r = await A.withdrawHqTemplateAction(TID);
    assert.deepEqual(r, { ok: false, error: FIXED.other }, JSON.stringify(code));
    assert.deepEqual(logs, ["[hq-templates] action=withdraw code=unknown"], JSON.stringify(code));
  }
  for (const err of ["문자열 오류", 7, true, [], {}]) {
    globalThis.__hq.rpcResult = { data: null, error: err };
    logs.length = 0;
    assert.deepEqual(await A.submitHqTemplateAction(TID), { ok: false, error: FIXED.other }, JSON.stringify(err));
    assert.deepEqual(logs, ["[hq-templates] action=submit code=unknown"]);
  }
});

test("5. 로컬 유효성 안내 — RPC 0회·기록 0, 앱이 만든 안내 그대로", async () => {
  const expect0 = async (label, p, error) => {
    globalThis.__hq.rpcCalls = [];
    logs.length = 0;
    const r = await p();
    assert.equal(r.ok, false, label);
    if (error) assert.equal(r.error, error, label);
    assert.equal(globalThis.__hq.rpcCalls.length, 0, `${label}: RPC 0`);
    assert.equal(logs.length, 0, `${label}: 기록 0`);
  };
  await expect0("key 형식", () => A.captureHqTemplateAction(STORE, "Spring!", meta), "템플릿 key는 영문 소문자·숫자·-로 1~40자입니다.");
  await expect0("이름 없음", () => A.captureHqTemplateAction(STORE, "spring", { ...meta, name: " " }), "이름은 1~30자로 적어 주세요.");
  await expect0("내 몰 아님", () => A.captureHqTemplateAction("33333333-3333-4333-8333-333333333333", "spring", meta), "내가 운영하는 몰만 원본으로 쓸 수 있습니다.");
  globalThis.__hq.src = { ok: false, error: "원본 몰의 게시 기록을 읽지 못해 저장하지 않았습니다." };
  await expect0("원본 읽기 실패", () => A.captureHqTemplateAction(STORE, "spring", meta), "원본 몰의 게시 기록을 읽지 못해 저장하지 않았습니다.");
  globalThis.__hq.row = { ...draftRow(), status: "review", design: {} };
  await expect0("작성 판 아님", () => A.saveHqMetaAction(TID, meta), "작성 중인 판만 고칠 수 있습니다.");
  globalThis.__hq.row = null;
  await expect0("판 없음", () => A.newHqVersionAction(TID), "템플릿을 찾지 못했습니다.");
  await expect0("id 형식", () => A.submitHqTemplateAction("not-an-id"), "템플릿을 찾지 못했습니다.");
  await expect0("반려 사유 0자", () => A.rejectHqTemplateAction(TID, "  "), "반려 사유를 1~200자로 적어 주세요.");
  await expect0("반려 사유 201자", () => A.rejectHqTemplateAction(TID, "가".repeat(201)), "반려 사유를 1~200자로 적어 주세요.");
  await expect0("점검표 4/5", () => A.publishHqTemplateAction(TID, { ...fullChecklist, contrast: false }, 1), "공개 전 점검표를 모두 체크해 주세요.");
  for (const rev of [0, 1.5, "1", null]) await expect0(`revision ${rev}`, () => A.publishHqTemplateAction(TID, fullChecklist, rev), "점검한 판 번호가 없습니다. 새로 고침해 주세요.");
});

test("6. 권한 거부 — 관리자 아님·로그인 없음이면 8개 동작 모두 RPC 0·기록 0", async () => {
  const all = [
    () => A.captureHqTemplateAction(STORE, "spring", meta),
    () => A.saveHqMetaAction(TID, meta),
    () => A.newHqVersionAction(TID),
    () => A.submitHqTemplateAction(TID),
    () => A.rejectHqTemplateAction(TID, "사유"),
    () => A.publishHqTemplateAction(TID, fullChecklist, 1),
    () => A.withdrawHqTemplateAction(TID),
    () => A.republishHqTemplateAction(TID),
  ];
  for (const [label, setup, error] of [
    ["관리자 아님", () => (globalThis.__hq.admin = false), "본사 관리자만 할 수 있습니다."],
    ["로그인 없음", () => (globalThis.__hq.user = null), "로그인이 필요합니다."],
  ]) {
    setup();
    for (const [i, run] of all.entries()) {
      globalThis.__hq.rpcCalls = [];
      logs.length = 0;
      assert.deepEqual(await run(), { ok: false, error }, `${label} #${i}`);
      assert.equal(globalThis.__hq.rpcCalls.length, 0, `${label} #${i}`);
      assert.equal(logs.length, 0, `${label} #${i}`);
    }
    globalThis.__hq.admin = true;
    globalThis.__hq.user = { id: "u-synth" };
  }
});

test("7. 정적 — actions.ts에 error.message·details·hint 반환 0, console 기록은 dbFail 한 곳뿐, 고정 안내 4종이 시험과 같다", () => {
  const src = readFileSync(join(ROOT, "src/app/hq/templates/actions.ts"), "utf8");
  assert.equal(/error\.(message|details|hint)/.test(src), false);
  assert.equal((src.match(/console\./g) || []).length, 1);
  assert.match(src, /console\.error\(`\[hq-templates\] action=\$\{action\} code=\$\{code\}`\)/);
  for (const t of Object.values(FIXED)) assert.ok(src.includes(JSON.stringify(t)), t);
  assert.equal((src.match(/dbFail\(/g) || []).length, 5, "정의 1 + 사용 4(capture·saveMeta·newVersion·transition)");
});
