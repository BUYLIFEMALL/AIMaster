// 본인 Claude 키 지우기(2026-11-24, CC-SNS-01, Master msg_93e1be0a614b). 실제 키 읽기·삭제·DB·네트워크 0.
// 서버: 실제 /api/prompt-ideas 라우트와 실제 lib/apiKeys.ts를 부르고 권한 확인·Supabase 클라이언트만 가짜로 바꾼다.
// 화면: 실제 TextKeyCard.tsx를 typescript로 변환해 가짜 React(훅만 흉내)로 그리고, 버튼의 onClick을 직접 눌러 본다.
import test from "node:test";
import assert from "node:assert/strict";
import { register } from "node:module";
import { readFileSync } from "node:fs";
import ts from "typescript";

const SRC = new URL("../src/", import.meta.url).href;
const stub = (code) => "data:text/javascript," + encodeURIComponent(code);
const G = "globalThis.__ck";

// 화면 컴포넌트: TSX → JS(import는 그대로 두고 아래 해석기가 가짜로 돌린다)
const cardJs = ts.transpileModule(readFileSync(new URL("../src/components/TextKeyCard.tsx", import.meta.url), "utf8"), {
  compilerOptions: { jsx: ts.JsxEmit.ReactJSX, module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 },
}).outputText;

const STUBS = {
  "server-only": stub("export {};"),
  "@/lib/access": stub(`export const checkProgramAccessApi = (...a) => ${G}.checkAccess(...a);`),
  "@/lib/supabase/admin": stub(`export const createAdminClient = () => ${G}.db();`),
  "@/lib/promptIdeas": stub("export const checkIdeaInput = () => ({ ok: false, error: 'x' }); export const ideaModel = () => null; export const makeIdeas = async () => ({ ok: false, error: 'x' });"),
  "@/lib/textChoice": stub("export const providerLabel = () => 'x';"),
  "@/lib/textAccess": stub("export const resolveTextAccess = async () => { throw new Error('호출되면 안 됨'); };"),
  "@/lib/textClient": stub("export const textClient = () => { throw new Error('호출되면 안 됨'); };"),
  "@/lib/textOutput": stub("export const classifyTextFailure = () => 'x'; export const textFailureMessage = () => 'x';"),
  "@/lib/textRoute": stub("export const TEXT_FAILURE_STATUS = {};"),
  "@/lib/imageModels": stub("export const IMAGE_PROVIDERS = ['gemini', 'openai', 'replicate', 'fal'];"),
  // 가짜 React: 훅 상태를 순서대로 보관하고, 상태가 바뀌면 바로 다시 그린다
  react: stub(`export const useState = (i) => ${G}.r.useState(i); export const useEffect = (f, d) => ${G}.r.useEffect(f, d); export const useRef = (i) => ${G}.r.useRef(i);`),
  "react/jsx-runtime": stub("export const jsx = (type, props) => ({ type, props }); export const jsxs = jsx; export const Fragment = 'Fragment';"),
  "lucide-react": stub("export const ExternalLink = () => null;"),
  "./secretInput": stub("export const SECRET_INPUT = {};"),
  "@/components/TextKeyCard": "data:text/javascript," + encodeURIComponent(cardJs),
};
register(stub(`
const SRC = ${JSON.stringify(SRC)}; const STUBS = ${JSON.stringify(STUBS)};
export async function resolve(s, c, n) {
  if (STUBS[s]) return { url: STUBS[s], shortCircuit: true };
  if (s === "next/server") return n("next/server.js", c);
  if (s.startsWith("@/")) return n(SRC + s.slice(2) + ".ts", c);
  try { return await n(s, c); } catch (e) { if (s.startsWith(".") && !/\\.[a-z]+$/.test(s)) return n(s + ".ts", c); throw e; }
}`));

const U = "abcdef01-2345-4789-8abc-def012345678";
const flush = async () => { for (let i = 0; i < 20; i++) await new Promise((r) => setImmediate(r)); };

/** 가짜 Supabase: user_api_keys에 대한 delete 호출과 조건을 기록 */
function fakeDb({ error = null } = {}) {
  const log = [];
  const db = () => ({
    from(table) {
      const q = { table, op: null, eq: [] };
      log.push(q);
      const chain = {
        delete() { q.op = "delete"; return chain; },
        eq(k, v) { q.eq.push([k, v]); return chain; },
        then(res, rej) { return Promise.resolve({ error }).then(res, rej); },
      };
      return chain;
    },
  });
  return { db, log };
}

function serverWorld({ access = { allowed: true, user: { id: U } }, error = null } = {}) {
  const f = fakeDb({ error });
  const w = { n: { access: 0 }, log: f.log };
  globalThis.__ck = { ...(globalThis.__ck ?? {}), checkAccess: async () => { w.n.access++; return access; }, db: f.db };
  return w;
}

const Route = await import("../src/app/api/prompt-ideas/route.ts");
const UserKeyRoute = await import("../src/app/api/user-key/route.ts");
const Keys = await import("../src/lib/apiKeys.ts");

// ── 서버 ──
test("서버: 로그인 회원 본인 행의 provider anthropic만 지우고 { key: null }", async () => {
  const w = serverWorld();
  const res = await Route.DELETE(new Request("http://local/api/prompt-ideas", { method: "DELETE" }));
  assert.equal(res.status, 200);
  assert.deepEqual(await res.json(), { key: null });
  assert.equal(w.n.access, 1);
  assert.equal(w.log.length, 1);
  assert.deepEqual(w.log[0], { table: "user_api_keys", op: "delete", eq: [["user_id", U], ["provider", "anthropic"]] });
});

test("서버: 요청에 다른 회원 id·제공자·키 값을 실어도 무시하고 본인 anthropic 행만", async () => {
  const w = serverWorld();
  const req = new Request("http://local/api/prompt-ideas?userId=other&provider=gemini&apiKey=sk-ant-x", {
    method: "DELETE", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ userId: "other", provider: "openai", apiKey: "sk-ant-other" }),
  });
  const res = await Route.DELETE(req);
  assert.equal(res.status, 200);
  assert.deepEqual(w.log[0].eq, [["user_id", U], ["provider", "anthropic"]]);
});

test("서버: 권한이 없으면 그 상태·문구로 거절하고 DB 호출 0", async () => {
  const w = serverWorld({ access: { allowed: false, error: "이 프로그램 사용 권한이 없습니다.", status: 403 } });
  const res = await Route.DELETE(new Request("http://local/api/prompt-ideas", { method: "DELETE" }));
  assert.equal(res.status, 403);
  assert.deepEqual(await res.json(), { error: "이 프로그램 사용 권한이 없습니다." });
  assert.equal(w.log.length, 0);
});

test("서버: 지우기 실패면 500과 한국어 안내(원문 오류 없음)", async () => {
  serverWorld({ error: { message: "permission denied for table user_api_keys" } });
  const res = await Route.DELETE(new Request("http://local/api/prompt-ideas", { method: "DELETE" }));
  assert.equal(res.status, 500);
  const text = await res.text();
  assert.ok(text.includes("지우지 못했습니다"));
  assert.equal(text.includes("permission denied"), false);
});

test("서버: /api/user-key는 그대로 네 제공자만 — anthropic은 400, DB 호출 0", async () => {
  const w = serverWorld();
  const res = await UserKeyRoute.DELETE(new Request("http://local/api/user-key?provider=anthropic", { method: "DELETE" }));
  assert.equal(res.status, 400);
  assert.equal(w.log.length, 0);
  const ok = await UserKeyRoute.DELETE(new Request("http://local/api/user-key?provider=gemini", { method: "DELETE" }));
  assert.equal(ok.status, 200);
  assert.deepEqual(w.log[0].eq, [["user_id", U], ["provider", "gemini"]]);
});

test("lib: deleteUserAnthropicApiKey는 기존 삭제 로직으로 본인 anthropic 행만, 성공 여부를 true/false로", async () => {
  let w = serverWorld();
  assert.equal(await Keys.deleteUserAnthropicApiKey(U), true);
  assert.deepEqual(w.log[0], { table: "user_api_keys", op: "delete", eq: [["user_id", U], ["provider", "anthropic"]] });
  w = serverWorld({ error: { message: "x" } });
  assert.equal(await Keys.deleteUserAnthropicApiKey(U), false);
});

// ── 화면 ──
/** 가짜 React 렌더러: 컴포넌트 함수를 부르고, 상태가 바뀌면 다시 부른다 */
function mount(Component) {
  const slots = [];
  const effects = [];
  let i = 0;
  let tree = null;
  globalThis.__ck ??= {};
  const render = () => {
    i = 0;
    tree = Component();
    const run = effects.splice(0);
    for (const f of run) f();
  };
  globalThis.__ck.r = {
    useState(init) {
      const k = i++;
      if (!(k in slots)) slots[k] = { v: typeof init === "function" ? init() : init };
      const s = slots[k];
      return [s.v, (nv) => { s.v = typeof nv === "function" ? nv(s.v) : nv; render(); }];
    },
    useRef(init) {
      const k = i++;
      if (!(k in slots)) slots[k] = { current: init };
      return slots[k];
    },
    useEffect(f, deps) {
      const k = i++;
      const prev = slots[k];
      const same = prev && deps && prev.deps && deps.length === prev.deps.length && deps.every((d, j) => Object.is(d, prev.deps[j]));
      if (!same) { slots[k] = { deps }; effects.push(f); }
    },
  };
  render();
  return { get tree() { return tree; } };
}

function walk(node, out = []) {
  if (node == null || typeof node === "boolean") return out;
  if (Array.isArray(node)) { for (const c of node) walk(c, out); return out; }
  if (typeof node === "object") { out.push(node); walk(node.props?.children, out); }
  return out;
}
const text = (node) => {
  if (node == null || typeof node === "boolean") return "";
  if (typeof node === "string" || typeof node === "number") return String(node);
  if (Array.isArray(node)) return node.map(text).join("");
  return text(node.props?.children);
};
const find = (m, attr) => walk(m.tree).find((n) => n.props && attr in n.props);
const allText = (m) => text(m.tree);

/** 가짜 fetch: GET은 등록 상태, DELETE는 plan대로 */
function fakeFetch({ saved = "sk-ant••••••••abcd", del }) {
  const calls = [];
  globalThis.fetch = async (url, init = {}) => {
    calls.push({ url, method: init.method ?? "GET", body: init.body });
    if ((init.method ?? "GET") === "GET") return new Response(JSON.stringify({ key: saved }), { status: 200 });
    if (init.method === "DELETE") return del(calls.filter((c) => c.method === "DELETE").length);
    throw new Error("예상 밖 요청");
  };
  return calls;
}
const deletes = (calls) => calls.filter((c) => c.method === "DELETE");

const { TextKeyCard } = await import("@/components/TextKeyCard");

test("화면: 등록된 키가 없으면 지우기 버튼이 없다", async () => {
  fakeFetch({ saved: null, del: () => { throw new Error("x"); } });
  const m = mount(TextKeyCard);
  await flush();
  assert.ok(allText(m).includes("키 필요"));
  assert.equal(find(m, "data-claude-key-delete"), undefined);
});

test("화면: 「등록한 키 지우기」 → 공용 키 안내와 「정말 지우기/취소」, 취소하면 DELETE 0", async () => {
  const calls = fakeFetch({ del: () => new Response("{}", { status: 200 }) });
  const m = mount(TextKeyCard);
  await flush();
  assert.ok(allText(m).includes("등록됨"));
  find(m, "data-claude-key-delete").props.onClick();
  assert.ok(allText(m).includes("다른 AIMaster 프로그램에서도"), "공용 키 안내");
  assert.ok(find(m, "data-claude-key-delete-confirm"));
  find(m, "data-claude-key-delete-cancel").props.onClick();
  await flush();
  assert.equal(find(m, "data-claude-key-delete-confirm"), undefined);
  assert.ok(find(m, "data-claude-key-delete"));
  assert.equal(deletes(calls).length, 0);
});

test("화면: 정말 지우기 → DELETE 1번(본문 없음), 처리 중 두 번째 클릭은 무시, 성공하면 「키 필요」·버튼 사라짐", async () => {
  let release;
  const calls = fakeFetch({ del: () => new Promise((r) => { release = () => r(new Response(JSON.stringify({ key: null }), { status: 200 })); }) });
  const m = mount(TextKeyCard);
  await flush();
  find(m, "data-claude-key-delete").props.onClick();
  const confirm = find(m, "data-claude-key-delete-confirm");
  void confirm.props.onClick();
  void confirm.props.onClick(); // 같은 화면에서 빠르게 두 번
  await flush();
  assert.equal(find(m, "data-claude-key-delete-confirm").props.disabled, true, "처리 중 버튼 잠김");
  void find(m, "data-claude-key-delete-confirm").props.onClick();
  await flush();
  assert.equal(deletes(calls).length, 1, "DELETE는 한 번만");
  assert.equal(deletes(calls)[0].url, "/api/prompt-ideas");
  assert.equal(deletes(calls)[0].body, undefined, "회원 id·제공자·키 값을 보내지 않음");
  release();
  await flush();
  assert.ok(allText(m).includes("키 필요"));
  assert.ok(allText(m).includes("Claude API 키를 지웠습니다"));
  assert.equal(find(m, "data-claude-key-delete"), undefined);
  assert.equal(find(m, "data-claude-key-delete-confirm"), undefined);
});

for (const [name, del, msg] of [
  ["서버 실패(500)", () => new Response(JSON.stringify({ error: "키를 지우지 못했습니다. 잠시 뒤 다시 시도해 주세요." }), { status: 500 }), "키를 지우지 못했습니다"],
  ["권한 없음(403)", () => new Response(JSON.stringify({ error: "이 프로그램 사용 권한이 없습니다." }), { status: 403 }), "사용 권한이 없습니다"],
  ["네트워크 오류", () => { throw new TypeError("Failed to fetch"); }, "지우지 못했습니다"],
]) {
  test(`화면: ${name}면 등록 표시를 그대로 두고 안내, 다시 지울 수 있다`, async () => {
    const calls = fakeFetch({ del });
    const m = mount(TextKeyCard);
    await flush();
    find(m, "data-claude-key-delete").props.onClick();
    await find(m, "data-claude-key-delete-confirm").props.onClick();
    await flush();
    assert.equal(deletes(calls).length, 1);
    assert.ok(allText(m).includes("등록됨"), "등록 표시 유지");
    assert.ok(allText(m).includes(msg), "안내 표시");
    assert.equal(allText(m).includes("Failed to fetch"), false, "원문 오류 없음");
    assert.ok(find(m, "data-claude-key-delete"), "다시 지울 수 있음");
  });
}

// ── 보완(2026-11-24, Master msg_3cdda02cbd31, CX-QA-01 반례) ──
/** 가짜 fetch 2: GET은 직접 풀어 주는 약속, PUT은 저장 성공, DELETE는 plan대로 */
function lateFetch({ del } = {}) {
  const calls = [];
  const get = {};
  globalThis.fetch = async (url, init = {}) => {
    const method = init.method ?? "GET";
    calls.push({ url, method, body: init.body });
    if (method === "GET") return new Promise((res, rej) => { get.ok = (key) => res(new Response(JSON.stringify({ key }), { status: 200 })); get.fail = () => rej(new TypeError("Failed to fetch")); });
    if (method === "PUT") return new Response(JSON.stringify({ key: "sk-ant••••••••0new" }), { status: 200 });
    if (method === "DELETE") return del();
    throw new Error("예상 밖 요청");
  };
  return { calls, get };
}
const typeKey = (m, v) => walk(m.tree).find((n) => n.type === "input").props.onChange({ target: { value: v } });
const saveBtn = (m) => walk(m.tree).find((n) => n.type === "button" && ["저장", "저장 중"].includes(text(n)));

test("반례: 초기 조회가 저장 뒤 늦게 성공(null)해도 저장 결과·안내를 덮지 않는다", async () => {
  const { get } = lateFetch();
  const m = mount(TextKeyCard);
  typeKey(m, "sk-ant-api03-new");
  await saveBtn(m).props.onClick();
  await flush();
  assert.ok(allText(m).includes("저장했습니다"));
  get.ok(null);
  await flush();
  assert.ok(allText(m).includes("등록됨"), "늦은 null이 등록 표시를 지우면 안 됨");
  assert.ok(allText(m).includes("저장했습니다"), "안내 유지");
  assert.ok(find(m, "data-claude-key-delete"), "지우기 버튼 유지");
});

test("반례: 초기 조회가 저장 뒤 늦게 실패해도 안내를 덮지 않는다", async () => {
  const { get } = lateFetch();
  const m = mount(TextKeyCard);
  typeKey(m, "sk-ant-api03-new");
  await saveBtn(m).props.onClick();
  await flush();
  get.fail();
  await flush();
  assert.ok(allText(m).includes("저장했습니다"));
  assert.equal(allText(m).includes("불러오지 못했습니다"), false);
});

test("반례: 저장 → 삭제 성공 뒤 초기 조회가 옛 키로 늦게 와도 「키 필요」 유지", async () => {
  const { get } = lateFetch({ del: () => new Response(JSON.stringify({ key: null }), { status: 200 }) });
  const m = mount(TextKeyCard);
  typeKey(m, "sk-ant-api03-new");
  await saveBtn(m).props.onClick();
  await flush();
  find(m, "data-claude-key-delete").props.onClick();
  await find(m, "data-claude-key-delete-confirm").props.onClick();
  await flush();
  get.ok("sk-ant••••••••0old");
  await flush();
  assert.ok(allText(m).includes("키 필요"));
  assert.ok(allText(m).includes("지웠습니다"));
  assert.equal(find(m, "data-claude-key-delete"), undefined);
});

for (const [name, body] of [["비JSON 200", "<html>ok</html>"], ["모양이 다른 JSON 200", JSON.stringify({ success: true })], ["key가 남은 JSON 200", JSON.stringify({ key: "sk-ant••••••••abcd" })]]) {
  test(`반례: ${name}는 삭제 성공으로 보지 않고 등록 표시 유지`, async () => {
    fakeFetch({ del: () => new Response(body, { status: 200 }) });
    const m = mount(TextKeyCard);
    await flush();
    find(m, "data-claude-key-delete").props.onClick();
    await find(m, "data-claude-key-delete-confirm").props.onClick();
    await flush();
    assert.ok(allText(m).includes("등록됨"));
    assert.ok(allText(m).includes("확인하지 못했습니다"));
    assert.equal(allText(m).includes("지웠습니다"), false);
    assert.ok(find(m, "data-claude-key-delete"));
  });
}

test("반례: 서버 저장소 준비가 예외를 던져도 DELETE는 원문 없는 고정 500 JSON", async () => {
  serverWorld();
  globalThis.__ck.db = () => { throw new Error("SUPABASE_SECRET_KEY is required: secret-xyz"); };
  const res = await Route.DELETE(new Request("http://local/api/prompt-ideas", { method: "DELETE" }));
  assert.equal(res.status, 500);
  assert.deepEqual(await res.json(), { error: "키를 지우지 못했습니다. 잠시 뒤 다시 시도해 주세요." });
});
