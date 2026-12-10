// 글감 카테고리 관리 창 — 375px에서 이름이 읽히고(잘라내기 없음·줄바꿈), 버튼 44px 유지, 열 때 초기 포커스.
// 2026-11-28 CC-SNS-01 (Master THREADS-CONTENT-OPS-CATEGORY-MODAL-FIT). DOM·네트워크·서버 동작 0 — React를 가짜로 바꿔 화면 구조만 읽는다.
const assert = require("node:assert/strict");
const test = require("node:test");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const ts = require("typescript");

const root = path.resolve(__dirname, "../..");
const source = fs.readFileSync(path.join(root, "threads-content-ops/app/threads-content-ops/ViralCategoryManager.tsx"), "utf8");
const compiled = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX } }).outputText;

function load({ editingId = null } = {}) {
  const slots = [];
  const effects = [];
  let next = 0;
  const react = {
    useState(initial) { const i = next++; if (!(i in slots)) slots[i] = i === 1 && editingId ? editingId : initial; return [slots[i], (v) => { slots[i] = typeof v === "function" ? v(slots[i]) : v; }]; },
    useRef(initial) { const i = next++; if (!(i in slots)) slots[i] = { current: initial }; return slots[i]; },
    useEffect(fn) { effects.push(fn); },
  };
  const jsx = (type, props) => ({ type, props: props ?? {} });
  const icon = (name) => () => ({ type: name, props: {} });
  const mod = { exports: {} };
  const requireStub = (id) => {
    if (id === "react") return react;
    if (id === "react/jsx-runtime") return { jsx, jsxs: jsx, Fragment: "fragment" };
    if (id === "lucide-react") return new Proxy({}, { get: (_t, k) => icon(String(k)) });
    if (id === "./web-actions") return { createViralCategory: async () => ({ ok: true }), deleteViralCategory: async () => ({ ok: true }), renameViralCategory: async () => ({ ok: true }), reorderViralCategories: async () => ({ ok: true }) };
    throw new Error(`unexpected require ${id}`);
  };
  vm.runInNewContext(compiled, { module: mod, exports: mod.exports, require: requireStub, window: { addEventListener() {}, removeEventListener() {}, confirm: () => false } });
  const Manager = mod.exports.default;
  const categories = [{ id: "c1", name: "일상" }, { id: "c2", name: "아주아주긴카테고리이름스무자까지채움" }];
  const render = () => { next = 0; effects.length = 0; return Manager({ categories, counts: { c1: 1, c2: 3, none: 0 }, onClose() {} }); };
  return { render, effects };
}

function* walk(node) {
  if (Array.isArray(node)) { for (const c of node) yield* walk(c); return; }
  if (!node || typeof node !== "object") return;
  yield node;
  yield* walk(node.props.children);
}
const cls = (n) => String(n.props.className ?? "");
const textOf = (n) => [n.props.children].flat(Infinity).filter((c) => typeof c === "string").join("");

test("목록 줄: 이름은 잘라내지 않고 줄바꿈되며 버튼보다 먼저 오고, 줄은 좁으면 다음 줄로 넘어간다", () => {
  const { render } = load();
  const tree = render();
  const items = [...walk(tree)].filter((n) => n.type === "li");
  assert.equal(items.length, 2);
  for (const li of items) {
    assert.match(cls(li), /\bflex-wrap\b/, "줄이 좁으면 버튼이 다음 줄로");
    const nodes = [...walk(li)];
    const nameNode = nodes.find((n) => n.type === "span" && /일상|아주아주긴/.test(textOf(n)));
    assert.ok(nameNode, "이름 표시");
    assert.doesNotMatch(cls(nameNode), /\btruncate\b/, "이름을 잘라내지 않는다");
    assert.match(cls(nameNode), /\bbreak-(words|all)\b/, "긴 이름은 줄바꿈");
    const firstButton = nodes.findIndex((n) => n.type === "button");
    assert.ok(nodes.indexOf(nameNode) < firstButton, "이름이 위로·아래로 버튼보다 먼저");
  }
});

test("버튼은 모두 44px(아이콘 버튼은 가로도 44px)", () => {
  for (const editingId of [null, "c1"]) {
    const { render } = load({ editingId });
    for (const b of [...walk(render())].filter((n) => n.type === "button")) {
      assert.match(cls(b), /\bmin-h-11\b/, `${b.props["aria-label"] ?? textOf(b)} 높이 44px`);
      if (b.props["aria-label"] && !textOf(b)) assert.match(cls(b), /\bmin-w-11\b/, `${b.props["aria-label"]} 가로 44px`);
    }
  }
});

test("이름 고치는 줄: 입력 칸이 한 줄 전체를 쓰고 저장·취소는 좁으면 다음 줄로", () => {
  const { render } = load({ editingId: "c1" });
  const tree = render();
  const form = [...walk(tree)].find((n) => n.type === "form" && [...walk(n)].some((c) => c.props["aria-label"] === "카테고리 이름"));
  assert.ok(form);
  assert.match(cls(form), /\bflex-wrap\b/);
  assert.match(cls(form), /\bw-full\b|\bbasis-full\b/);
  const input = [...walk(form)].find((n) => n.props["aria-label"] === "카테고리 이름");
  assert.match(cls(input), /\bbasis-full\b/, "입력 칸은 한 줄 전체");
});

test("창이 열리면 「새 카테고리 추가」 입력 칸으로 초기 포커스", () => {
  const { render, effects } = load();
  const tree = render();
  const input = [...walk(tree)].find((n) => n.props.id === "viral-cat-new");
  assert.ok(input && input.props.ref, "입력 칸에 ref");
  let focused = 0;
  input.props.ref.current = { focus: () => { focused += 1; } };
  for (const fn of effects) fn();
  assert.equal(focused, 1, "열 때 한 번 포커스");
});

// 두 진입점(보관함 DraftComposer·글감 수집 ViralCollector) 모두 창을 닫으면(Escape·닫기 버튼 모두 onClose) 「카테고리 관리」 버튼으로 포커스 복귀.
for (const file of ["DraftComposer.tsx", "ViralCollector.tsx"]) {
  test(`${file}: 창을 닫으면 카테고리 관리 버튼으로 포커스 복귀`, () => {
    const src = fs.readFileSync(path.join(root, "threads-content-ops/app/threads-content-ops", file), "utf8");
    const button = src.match(/<button ref=\{(\w+)\}[^>]*onClick=\{\(\) => setManaging\(true\)\}/);
    assert.ok(button, "관리 버튼에 ref");
    const close = src.match(/<ViralCategoryManager[^\n]*onClose=\{([^\n]*?)\}\s*\/>/);
    assert.ok(close, "ViralCategoryManager onClose");
    assert.match(close[1], /setManaging\(false\)/);
    assert.match(close[1], new RegExp(`${button[1]}\\.current\\?\\.focus\\(\\)`), "닫은 뒤 같은 버튼에 focus");
  });
}
