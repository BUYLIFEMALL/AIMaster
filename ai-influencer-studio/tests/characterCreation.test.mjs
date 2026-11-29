import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { register } from "node:module";
import test from "node:test";
import ts from "typescript";

const src = new URL("../src/", import.meta.url).href;
const stub = (code) => `data:text/javascript,${encodeURIComponent(code)}`;
const libraryJs = ts.transpileModule(readFileSync(new URL("components/LibraryView.tsx", src), "utf8"), {
  compilerOptions: { jsx: ts.JsxEmit.ReactJSX, module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 },
}).outputText;
const adapter = (module, error, provider) => stub(`export { ${error} } from ${JSON.stringify(`${src}lib/${module}.ts`)};
  export const generate${error.replace(/Error$/, "")} = (req) => globalThis.characterTest.generate(${provider}, req);`);
const stubs = {
  "@/components/LibraryView": stub(libraryJs),
  "@/lib/access": stub("export const checkProgramAccessApi = () => globalThis.characterTest.access();"),
  "@/lib/apiKeys": stub(`
    export const getUserGeminiApiKey = (id) => globalThis.characterTest.key(id, 'gemini');
    export const getUserOpenAIApiKey = (id) => globalThis.characterTest.key(id, 'openai');
    export const getUserHostedApiKey = (id, provider) => globalThis.characterTest.key(id, provider);`),
  "@/lib/supabase/admin": stub("export const createAdminClient = () => ({ rpc: (name, args) => ({ abortSignal: (signal) => globalThis.characterTest.quota(name, args, signal) }) });"),
  "./geminiImage": adapter("geminiImage", "GeminiImageError", "'gemini'"),
  "./openaiImage": adapter("openaiImage", "OpenAIImageError", "'openai'"),
  "./hostedImage": adapter("hostedImage", "HostedImageError", "req.provider"),
  "@google/genai": stub("export const GoogleGenAI = undefined; export const Type = undefined;"),
  "./textClient": stub("export const textClient = undefined;"),
  "@/lib/historyImage": stub("export const loadHistoryImage = () => null;"),
  "./PromptHelper": stub("export const PromptHelper = () => null;"),
  react: stub("export const useState = (x) => globalThis.characterTest.hooks.useState(x); export const useRef = (x) => globalThis.characterTest.hooks.useRef(x); export const useEffect = (f) => globalThis.characterTest.hooks.useEffect(f);"),
  "react/jsx-runtime": stub("export const jsx = (type, props) => ({ type, props }); export const jsxs = jsx;"),
  "lucide-react": stub("export const Pencil = 'pencil', Plus = 'plus', Trash2 = 'trash', Upload = 'upload';"),
};
register(stub(`
const src = ${JSON.stringify(src)};
const stubs = ${JSON.stringify(stubs)};
export async function resolve(spec, context, next) {
  if (stubs[spec]) return { url: stubs[spec], shortCircuit: true };
  if (spec === "next/server") return next("next/server.js", context);
  if (spec.startsWith("@/")) return next(src + spec.slice(2) + ".ts", context);
  try { return await next(spec, context); }
  catch (error) {
    if (spec.startsWith(".") && !/\\.[a-z]+$/.test(spec)) return next(spec + ".ts", context);
    throw error;
  }
}`));

const { POST } = await import("../src/app/api/character-preview/route.ts");
const { LibraryView } = await import("@/components/LibraryView");
const { JSON_BODY_MAX_BYTES, PER_IMAGE_MAX_BYTES } = await import("../src/lib/referenceImage.ts");
const { DEFAULT_IMAGE_TIER } = await import("../src/lib/imageModels.ts");
const { applyItem } = await import("../src/lib/library/model.ts");
const { buildInfluencerPrompt } = await import("../src/lib/influencer-engine.ts");
const base64 = "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==";
const previewImage = `data:image/png;base64,${base64}`;
const referenceBase64 = "/9j/4AAQSkZJRgABAQAAAQABAAD/2Q==";
const referenceImage = `data:image/jpeg;base64,${referenceBase64}`;
const req = (body, signal) => new Request("http://local/api/character-preview", {
  method: "POST", body: JSON.stringify({ imageModel: DEFAULT_IMAGE_TIER, ...body }), signal,
});

function server({ allowed = true, missingKey, generatedBase64 = base64, quota = { data: [{ allowed: true }], error: null }, onQuota } = {}) {
  const calls = [];
  globalThis.characterTest = {
    access: async () => allowed ? { allowed: true, user: { id: "member" } } : { allowed: false, status: 401, error: "로그인이 필요합니다." },
    key: async (id, provider) => { calls.push({ id, provider }); return provider === missingKey ? null : `member-${provider}-key`; },
    quota: async (name, args, signal) => { calls.push({ name, args }); onQuota?.(signal); return quota; },
    generate: async (provider, input) => { calls.push({ provider, input }); return { mimeType: "image/png", base64: generatedBase64 }; },
  };
  return calls;
}
const quotaCall = { name: "member_storage_check", args: { uid: "member", add_bytes: PER_IMAGE_MAX_BYTES } };

test("설명 모드는 회원 본인 키로 설명만 전달해 미리보기 한 장을 돌려준다", async () => {
  const calls = server();
  const response = await POST(req({ mode: "description", description: "  곱슬머리와 주근깨  ", userId: "other" }));
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), { imageUrl: previewImage });
  assert.deepEqual(calls.slice(0, 2), [{ id: "member", provider: "gemini" }, quotaCall]);
  assert.equal(calls.length, 3);
  const { provider, input } = calls[2];
  assert.equal(provider, "gemini");
  assert.equal(input.modelName, "gemini-3-pro-image");
  assert.equal(input.apiKey, "member-gemini-key");
  assert.equal(input.retries, 0);
  assert.equal(input.imageSize, "1K");
  assert.equal(input.parts.length, 1);
  assert.match(input.parts[0].text, /\n곱슬머리와 주근깨$/);
});

// 2026-11-28 주인님: 성별부터 캐릭터를 정의하는 기존 사전 옵션을 살리고, 직접 텍스트 설명은 그 아래에 더한다.
test("설명 모드는 사전 옵션만으로도 생성하고, 옵션과 직접 설명을 함께 지시문에 넣는다", async () => {
  const look = { gender: "female", ethnicity: "kr", age: "20s_early", hairStyle: "wave_bob", faceStyle: "elegant" };
  const { GENDERS, ETHNICITIES, AGES, HAIR_STYLES, FACE_STYLES } = await import("../src/data/influencer-options.ts");
  const valid = Object.fromEntries([["gender", GENDERS], ["ethnicity", ETHNICITIES], ["age", AGES], ["hairStyle", HAIR_STYLES], ["faceStyle", FACE_STYLES]]
    .map(([key, list]) => [key, list.some((o) => o.id === look[key]) ? look[key] : list[0].id]));

  const onlyOptions = server();
  const res1 = await POST(req({ mode: "description", look: valid }));
  assert.equal(res1.status, 200);
  const text1 = onlyOptions[2].input.parts[0].text;
  assert.match(text1, /Character options:\n- Gender: /);
  for (const label of ["Gender", "Nationality / ethnicity", "Age", "Hairstyle", "Facial mood"]) assert.match(text1, new RegExp(`- ${label.replace("/", "\\/")}: `));
  assert.doesNotMatch(text1, /Character description:/);

  const both = server();
  const res2 = await POST(req({ mode: "description", description: "웨이브 단발, 눈웃음", look: { gender: valid.gender, age: valid.age } }));
  assert.equal(res2.status, 200);
  const text2 = both[2].input.parts[0].text;
  assert.ok(text2.indexOf("Character options:") < text2.indexOf("Character description:"), "옵션이 먼저, 직접 설명은 그 아래");
  assert.match(text2, /Character description:\n웨이브 단발, 눈웃음$/);

  const reference = server();
  const res3 = await POST(req({ mode: "reference", referenceImage, look: { gender: valid.gender } }));
  assert.equal(res3.status, 200);
  assert.match(reference[2].input.parts[1].text, /Character options:\n- Gender: /);
  assert.match(reference[2].input.parts[1].text, /head-and-shoulders/, "포즈가 없으면 상반신 그대로");
});

test("외형 옵션 전부 — 표정·포즈·피부 텍스처도 받아 넣고, 포즈를 고르면 넓게 잡는다", async () => {
  const { EXPRESSIONS, POSES, SKIN_TEXTURES } = await import("../src/data/influencer-options.ts");
  for (const [mode, extra] of [["description", {}], ["reference", { referenceImage }]]) {
    const calls = server();
    const look = { expression: EXPRESSIONS[0].id, pose: POSES[0].id, skin: [SKIN_TEXTURES[0].id, SKIN_TEXTURES[1].id] };
    const response = await POST(req({ mode, look, ...extra }));
    assert.equal(response.status, 200, mode);
    const parts = calls[2].input.parts;
    const text = parts[parts.length - 1].text;
    assert.match(text, /- Expression: /);
    assert.match(text, /- Pose: /);
    assert.match(text, new RegExp(`- Skin texture: ${SKIN_TEXTURES[0].detail}, ${SKIN_TEXTURES[1].detail}`));
    assert.match(text, /framed wide enough to show the selected pose/);
    assert.doesNotMatch(text, /head-and-shoulders/);
  }
});

test("사전 옵션은 목록 안의 값만 받고, 옵션도 설명도 없으면 유료 생성 0", async () => {
  const calls = server();
  for (const body of [
    { mode: "description" },
    { mode: "description", look: {} },
    { mode: "description", look: { gender: "" } },
    { mode: "description", look: { gender: "robot" } },
    { mode: "description", look: { skin: "pore" } },
    { mode: "description", look: { skin: ["robot"] } },
    { mode: "description", look: { skin: ["pore", "pore"] } },
    { mode: "description", look: { expression: "robot" } },
    { mode: "description", look: { pose: 3 } },
    { mode: "description", look: { lighting: "studio" } },
    { mode: "description", look: { gender: 1 } },
    { mode: "description", look: ["female"] },
    { mode: "description", look: "female" },
    { mode: "reference", referenceImage, look: { age: "999" } },
  ]) assert.equal((await POST(req(body))).status, 400, JSON.stringify(body));
  assert.deepEqual(calls, []);
});

for (const [imageModel, provider, model] of [
  ["balanced", "gemini", "gemini-nano-banana-2.1"],
  ["openai-25-sunburst", "openai", "gpt-image-2.5-sunburst"],
  ["replicate-grok-2", "replicate", "grok"],
  ["fal-z-image-turbo", "fal", "z-image-turbo"],
]) {
  test(`참고 모드는 ${provider}의 선택 모델·회원 키·사진을 전달한다`, async () => {
    const calls = server();
    const response = await POST(req({ mode: "reference", imageModel, referenceImage, provider: "other", apiKey: "other" }));
    assert.equal(response.status, 200);
    assert.deepEqual(calls.slice(0, 2), [{ id: "member", provider }, quotaCall]);
    assert.equal(calls.length, 3);
    assert.equal(calls[2].provider, provider);
    const { input } = calls[2];
    assert.equal(input.apiKey, `member-${provider}-key`);
    assert.equal(input.modelName ?? input.model ?? input.family, model);
    if (provider === "gemini") {
      assert.deepEqual(input.parts[0], { inlineData: { data: referenceBase64, mimeType: "image/jpeg" } });
      assert.match(input.parts[1].text, /primary reference/);
    } else {
      assert.deepEqual(input.images, [referenceImage]);
      assert.match(input.prompt, /primary reference/);
    }
  });

  test(`${provider} 회원 키가 없으면 다른 키 조회와 생성 전에 거절한다`, async () => {
    const calls = server({ missingKey: provider });
    const response = await POST(req({ mode: "reference", imageModel, referenceImage }));
    assert.equal(response.status, 400);
    const data = await response.json();
    assert.equal(data.needApiKey, true);
    assert.equal(data.code, `${provider.toUpperCase()}_KEY_REQUIRED`);
    assert.deepEqual(calls, [{ id: "member", provider }]);
  });
}

test("권한·모드·설명·참고 이미지·요청 크기 검증에서 유료 생성을 막는다", async () => {
  const denied = server({ allowed: false });
  assert.equal((await POST(req({ mode: "description", description: "캐릭터" }))).status, 401);
  assert.deepEqual(denied, []);

  const calls = server();
  for (const body of [
    { mode: "unknown" },
    { mode: "description", description: "  " },
    { mode: "description", description: "설명", referenceImage },
    { mode: "reference" },
    { mode: "reference", referenceImage: "https://example.test/person.png" },
    { mode: "reference", referenceImage, description: 1 },
    { mode: "description", description: "가".repeat(601) },
  ]) assert.equal((await POST(req(body))).status, 400);
  assert.equal((await POST(req({ mode: "description", description: "x".repeat(JSON_BODY_MAX_BYTES) }))).status, 413);
  assert.deepEqual(calls, []);

  for (const imageModel of [undefined, null, "", "unknown-model", 42]) {
    const response = await POST(req({ mode: "reference", imageModel, referenceImage }));
    assert.equal(response.status, 400);
    assert.equal((await response.json()).code, "IMAGE_MODEL_INVALID");
  }
  assert.deepEqual(calls, []);
});

test("두 모드 모두 저장 한도 부족을 확인하면 외부 생성을 시작하지 않는다", async () => {
  const model = "fal-seedream-55";
  for (const body of [{ mode: "description", description: "캐릭터" }, { mode: "reference", referenceImage }]) {
    const calls = server({ quota: { data: [{ allowed: false, message: "저장공간 부족" }], error: null } });
    const response = await POST(req({ ...body, imageModel: model }));
    assert.equal(response.status, 507);
    assert.deepEqual(await response.json(), { error: "저장공간 부족", code: "STORAGE_LIMIT", upgradeUrl: "https://www.buylife.xyz/storage" });
    assert.deepEqual(calls, [{ id: "member", provider: "fal" }, quotaCall]);
  }
});

test("저장 한도 판정을 확인할 수 없거나 확인 중 요청이 끊겨도 외부 생성 0", async () => {
  const payload = { mode: "reference", imageModel: "openai-26-sunburst", referenceImage };
  const expected = [{ id: "member", provider: "openai" }, quotaCall];
  for (const quota of [{ data: null, error: { message: "unavailable" } }, { data: [{ allowed: "true" }], error: null }]) {
    const calls = server({ quota });
    const response = await POST(req(payload));
    assert.equal(response.status, 503);
    assert.equal((await response.json()).code, "STORAGE_CHECK_UNAVAILABLE");
    assert.deepEqual(calls, expected);
  }
  const controller = new AbortController();
  const calls = server({ onQuota: (signal) => { controller.abort(); assert.equal(signal.aborted, true); } });
  assert.equal((await POST(req(payload, controller.signal))).status, 400);
  assert.deepEqual(calls, expected);
});

test("미리보기가 응답 한도를 넘으면 이미지를 빼고 생성 여부를 알린다", async () => {
  const calls = server({ generatedBase64: "X".repeat(4_000_000) });
  const response = await POST(req({ mode: "description", description: "캐릭터" }));
  assert.equal(response.status, 422);
  const data = await response.json();
  assert.equal(data.imageOmitted, true);
  assert.equal(data.imageUrl, undefined);
  assert.equal(calls.length, 3);
});

// 실제 TSX 이벤트를 실행한다. DOM, 회원 데이터와 네트워크는 사용하지 않는다.
function ui(t, { versioned = false, applyFails = false, applyBlocked = false, firstSavePending = false, imageModel, keyError = false, losesSaveResponse = false, holdInitialList = false, previewFails = false, optionsError = "" } = {}) {
  const originalFetch = globalThis.fetch;
  const originalReader = globalThis.FileReader;
  t.after(() => { globalThis.fetch = originalFetch; globalThis.FileReader = originalReader; });
  globalThis.FileReader = class {
    readAsDataURL() { this.result = referenceImage; this.onloadend(); }
  };
  const calls = [];
  let stored;
  let applied;
  let openedSettings = false;
  let releaseInitialList;
  let pending = firstSavePending;
  globalThis.fetch = async (url, init) => {
    const body = init?.body ? JSON.parse(init.body) : undefined;
    calls.push({ url, body });
    if (url === "/api/character-preview") return keyError
      ? Response.json({ error: "OpenAI API 키를 등록해 주세요.", needApiKey: true }, { status: 400 })
      : previewFails ? Response.json({ error: "이미지 모델이 응답하지 않았습니다." }, { status: 502 })
      : Response.json({ imageUrl: previewImage });
    if (url === "/api/character-options") return optionsError === "422"
      ? Response.json({ error: "적은 내용에서 고를 수 있는 옵션을 찾지 못했습니다." }, { status: 422 })
      : optionsError === "key" ? Response.json({ error: "Claude API 키를 등록해 주세요.", needApiKey: true }, { status: 400 })
      : Response.json({ look: { gender: "female", hairStyle: "wave_bob", skin: ["freckle"] } });
    if (url.startsWith("/api/library?id=")) {
      return applyFails ? Response.json({ error: "x" }, { status: 503 }) : Response.json({ item: stored, image: previewImage });
    }
    assert.equal(url, "/api/library");
    if (!body) {
      if (holdInitialList && !releaseInitialList) {
        return new Promise((resolve) => { releaseInitialList = () => resolve(Response.json({ items: [] })); });
      }
      return Response.json({ items: stored ? [stored] : [] });
    }
    if (pending) { pending = false; return Response.json({}, { status: 202 }); }
    stored = { kind: body.kind, name: body.name, note: body.note, look: body.look, id: versioned ? body.itemId : "legacy-id" };
    if (losesSaveResponse) throw new Error("응답 유실");
    return Response.json(versioned ? { status: "committed", rev: 1 } : { item: stored });
  };

  const slots = [];
  let next = 0;
  let effect;
  const props = {
    history: [],
    imageModel,
    onApply: (item, image) => {
      if (applyBlocked) return false;
      applied = applyItem({}, item, image);
      return true;
    },
    onOpenSettings: () => { openedSettings = true; },
    onRelease() {},
  };
  globalThis.characterTest = { hooks: {
    useState(initial) {
      const slot = next++;
      if (!(slot in slots)) slots[slot] = initial;
      return [slots[slot], (value) => { slots[slot] = typeof value === "function" ? value(slots[slot]) : value; }];
    },
    useRef(initial) {
      const slot = next++;
      return slots[slot] ??= { current: initial };
    },
    useEffect(fn) { effect ??= fn; },
  } };
  const render = () => { next = 0; return LibraryView(props); };
  const find = (predicate) => {
    function* nodes(node) {
      if (Array.isArray(node)) { for (const child of node) yield* nodes(child); return; }
      if (!node || typeof node !== "object") return;
      yield node;
      yield* nodes(node.props.children);
    }
    return [...nodes(render())].find(predicate)?.props;
  };
  render();
  t.after(effect());
  return {
    calls, find, tree: render, attr: (key) => find((n) => key in n.props),
    change: (type, value) => find((n) => n.type === type).onChange({ target: { value } }),
    applied: () => applied,
    openedSettings: () => openedSettings,
    releaseInitialList: () => releaseInitialList(),
  };
}
const settle = () => new Promise((resolve) => setImmediate(resolve));

for (const versioned of [false, true]) {
  test(`설명 → 미리보기 → 저장하고 적용 (${versioned ? "버전 저장" : "기존 저장"})`, async (t) => {
    const w = ui(t, { versioned, firstSavePending: versioned });
    w.attr("data-character-start").onClick();
    assert.equal(w.attr("data-character-preview").disabled, true);
    w.change("textarea", "주근깨와 검은 단발");
    w.find((n) => n.props["aria-label"] === "이름").onChange({ target: { value: "미나" } });
    assert.equal(w.attr("data-character-save-apply").disabled, true);
    const generate = w.attr("data-character-preview").onClick;
    await Promise.all([generate(), generate()]);
    assert.deepEqual(w.calls.filter((c) => c.body), [{ url: "/api/character-preview", body: { mode: "description", imageModel: DEFAULT_IMAGE_TIER, aspectRatio: "3:4", quality: "1K", description: "주근깨와 검은 단발" } }]);
    assert.equal(w.find((n) => n.props.alt === "생성한 캐릭터 미리보기").src, previewImage);
    w.attr("data-character-save-apply").onClick();
    await settle();
    if (versioned) {
      assert.equal(w.applied(), undefined);
      assert.equal(w.attr("data-character-save-apply").disabled, false);
      w.attr("data-character-save-apply").onClick();
      await settle();
    }
    const saves = w.calls.filter((c) => c.body && c.url === "/api/library");
    assert.equal(saves.length, versioned ? 2 : 1);
    if (versioned) assert.deepEqual(saves[0], saves[1]);
    const { itemId, requestId, ...item } = saves[0].body;
    assert.ok(itemId && requestId);
    // 미리보기를 만든 이미지 모델(기본 top)을 함께 저장한다(2026-11-28 카드에 사용 모델 표시).
    assert.deepEqual(item, { kind: "persona", name: "미나", note: "주근깨와 검은 단발", look: { model: "top" }, image: previewImage });
    const id = versioned ? itemId : "legacy-id";
    assert.equal(w.calls.at(-1).url, `/api/library?id=${id}`);
    assert.deepEqual(w.applied(), { personaId: id, personaName: "미나", personaNote: item.note, personImage: previewImage });
  });
}

test("참고 사진은 입력에만 쓰고 모드·설명 변경 시 마지막 결과를 다시 확인하도록 한다", async (t) => {
  const imageModel = "fal-z-image-turbo";
  const w = ui(t, { imageModel });
  w.attr("data-character-start").onClick();
  w.change("textarea", "첫 설명");
  await w.attr("data-character-preview").onClick();
  w.find((n) => n.props.value === "reference").onChange();
  assert.equal(w.find((n) => n.props.alt === "생성한 캐릭터 미리보기"), undefined);
  w.change("textarea", "");
  assert.equal(w.attr("data-character-preview").disabled, true);
  w.find((n) => n.props.type === "file").onChange({ target: { files: [new File([Buffer.from(referenceBase64, "base64")], "reference.jpg", { type: "image/jpeg" })] } });
  await settle();
  assert.equal(w.find((n) => n.props.alt === "입력한 참고 이미지").src, referenceImage);
  assert.equal(w.attr("data-library-save").disabled, true);
  await w.attr("data-character-preview").onClick();
  assert.deepEqual(w.calls.at(-1).body, { mode: "reference", imageModel, aspectRatio: "3:4", quality: "1K", description: "", referenceImage });
  w.find((n) => n.props["aria-label"] === "이름").onChange({ target: { value: "나나" } });
  w.change("textarea", "안경 추가");
  assert.equal(w.attr("data-library-save").disabled, true);
  await w.attr("data-character-preview").onClick();
  w.attr("data-library-save").onClick();
  await settle();
  const save = w.calls.find((c) => c.url === "/api/library" && c.body);
  assert.equal(save.body.image, previewImage);
  assert.equal(save.body.referenceImage, undefined);
  assert.equal(w.applied(), undefined);
  w.attr("data-library-use").onClick();
  await settle();
  assert.equal(w.applied().personImage, previewImage);
});

test("생성 화면에도 기존 사전 옵션이 보이고, 옵션만 골라도 미리보기에 함께 보낸다", async (t) => {
  const w = ui(t);
  w.attr("data-character-start").onClick();
  assert.ok(w.attr("data-character-options"), "설명으로 생성에서도 성별부터 사전 옵션이 보인다");
  const selects = () => {
    const found = [];
    (function walk(node) {
      if (Array.isArray(node)) return node.forEach(walk);
      if (!node || typeof node !== "object") return;
      if (node.type === "select") found.push(node.props);
      walk(node.props.children);
    })(w.find((n) => "data-character-options" in n.props) && [w.attr("data-character-options")].map((p) => ({ type: "div", props: p })));
    return found;
  };
  assert.equal(selects().length, 8, "성별·국적·나이·헤어스타일·얼굴 분위기·표정·포즈·의상");
  assert.ok(w.attr("data-character-skin"), "피부 텍스처 & 디테일도 보인다");
  assert.equal(w.attr("data-character-preview").disabled, true);
  // <select> 하위 = [「선택 안 함」 항목, 옵션 배열]
  const firstOption = (select) => select.children[1][0].props.value;
  const gender = selects()[0];
  const first = firstOption(gender);
  assert.ok(first);
  gender.onChange({ target: { value: first } });
  assert.equal(w.attr("data-character-preview").disabled, false, "옵션만 골라도 생성 가능");
  await w.attr("data-character-preview").onClick();
  assert.deepEqual(w.calls.filter((c) => c.body).at(-1).body, { mode: "description", imageModel: DEFAULT_IMAGE_TIER, aspectRatio: "3:4", quality: "1K", description: "", look: { gender: first } });
  assert.equal(w.find((n) => n.props.alt === "생성한 캐릭터 미리보기").src, previewImage);
  selects()[2].onChange({ target: { value: firstOption(selects()[2]) } });
  assert.equal(w.find((n) => n.props.alt === "생성한 캐릭터 미리보기"), undefined, "옵션을 바꾸면 이전 미리보기를 다시 만들게 한다");
});

test("작업 모드를 전달하고 키 오류에는 선택한 플랫폼의 설정 바로가기를 표시한다", async (t) => {
  const studio = readFileSync(new URL("components/InfluencerStudio.tsx", src), "utf8");
  assert.match(studio, /<LibraryView\s[^>]*\bimageModel=\{config\.imageModel\}/);
  const w = ui(t, { imageModel: "openai-26-sunburst", keyError: true });
  w.attr("data-character-start").onClick();
  w.change("textarea", "햇빛을 닮은 금발");
  await w.attr("data-character-preview").onClick();
  assert.equal(w.calls.at(-1).body.imageModel, "openai-26-sunburst");
  const setup = w.find((n) => n.type === "button" && Array.isArray(n.props.children)
    && n.props.children.join("") === "OpenAI API 키 설정 열기");
  assert.ok(setup);
  setup.onClick();
  assert.equal(w.openedSettings(), true);
  assert.equal(w.attr("data-library-save").disabled, true);
});

test("카탈로그에 없는 작업 모델은 UI에서도 생성할 수 없다", (t) => {
  const w = ui(t, { imageModel: "retired-model" });
  w.attr("data-character-start").onClick();
  w.change("textarea", "캐릭터");
  assert.equal(w.attr("data-character-preview").disabled, true);
  assert.ok(w.find((n) => n.type === "p" && typeof n.props.children === "string" && n.props.children.includes("모델을 다시 골라")));
  assert.equal(w.calls.some((call) => call.url === "/api/character-preview"), false);
});

test("새 캐릭터 저장 후 적용만 실패하면 저장된 목록에서 다시 적용할 수 있다", async (t) => {
  const w = ui(t, { applyFails: true });
  w.attr("data-character-start").onClick();
  w.change("textarea", "짧은 머리");
  w.find((n) => n.props["aria-label"] === "이름").onChange({ target: { value: "저장한 캐릭터" } });
  await w.attr("data-character-preview").onClick();
  w.attr("data-character-save-apply").onClick();
  await settle();
  assert.ok(w.attr("data-library-use"));
  assert.equal(w.find((n) => n.props.role === "alert").children, "캐릭터는 저장됐습니다. 목록에서 다시 적용해 주세요.");
  assert.equal(w.calls.filter((c) => c.url === "/api/library" && c.body).length, 1);
  assert.equal(w.applied(), undefined);
});

test("저장 응답이 끊긴 새 캐릭터는 같은 버튼을 눌러도 다시 저장하지 않는다", async (t) => {
  const w = ui(t, { losesSaveResponse: true });
  w.attr("data-character-start").onClick();
  w.change("textarea", "참고 설명");
  w.find((n) => n.props["aria-label"] === "이름").onChange({ target: { value: "저장 확인" } });
  await w.attr("data-character-preview").onClick();
  w.attr("data-character-save-apply").onClick();
  await settle();
  assert.equal(w.attr("data-character-save-apply").disabled, true);
  assert.match(w.find((n) => n.props.role === "alert").children, /목록에서 확인/);
  w.attr("data-character-save-apply").onClick();
  await settle();
  assert.equal(w.calls.filter((c) => c.url === "/api/library" && c.body).length, 1);
  assert.equal(w.applied(), undefined);
});

test("화보 생성 잠금으로 적용하지 못하면 저장한 카드를 다시 보여 준다", async (t) => {
  const w = ui(t, { applyBlocked: true });
  w.attr("data-character-start").onClick();
  w.change("textarea", "참고 설명");
  w.find((n) => n.props["aria-label"] === "이름").onChange({ target: { value: "잠금 중 저장" } });
  await w.attr("data-character-preview").onClick();
  w.attr("data-character-save-apply").onClick();
  await settle();
  assert.ok(w.attr("data-library-use"));
  assert.equal(w.applied(), undefined);
  assert.match(w.find((n) => n.props.role === "alert").children, /캐릭터는 저장됐습니다/);
});

test("직접 등록은 기존 외형 선택과 사진 없는 저장을 그대로 사용한다", async (t) => {
  const w = ui(t);
  w.attr("data-library-new").onClick();
  assert.equal(w.attr("data-character-preview"), undefined);
  assert.ok(w.find((n) => n.type === "select"));
  w.find((n) => n.props["aria-label"] === "이름").onChange({ target: { value: "직접 등록" } });
  w.attr("data-library-save").onClick();
  await settle();
  const save = w.calls.find((c) => c.url === "/api/library" && c.body);
  assert.equal(save.body.kind, "persona");
  assert.deepEqual(save.body.look, { ethnicity: "kr" });
  assert.equal(save.body.image, undefined);
  assert.ok(w.attr("data-library-use"));
});

test("늦게 도착한 첫 목록은 저장 후 목록을 덮어쓰지 않는다", async (t) => {
  const w = ui(t, { holdInitialList: true });
  w.attr("data-character-start").onClick();
  w.change("textarea", "참고 설명");
  w.find((n) => n.props["aria-label"] === "이름").onChange({ target: { value: "최근 저장" } });
  await w.attr("data-character-preview").onClick();
  w.attr("data-library-save").onClick();
  await settle();
  assert.ok(w.attr("data-library-use"));
  w.releaseInitialList();
  await settle();
  assert.ok(w.attr("data-library-use"));
});

test("저장 캐릭터 기준 사진은 이전 외형 지시와 섞이지 않는다", () => {
  const previousLook = {
    gender: "previous gender",
    ethnicity: "previous ethnicity",
    age: "18",
    faceStyle: "previous face",
    hairStyle: "ref_same",
    expression: "quiet smile",
    pose: "standing",
    outfit: "green coat",
  };
  const character = {
    kind: "persona",
    id: "generated-character",
    name: "테스트 캐릭터",
    note: "Older man with grey beard",
    look: {},
  };
  const subject = (config) => buildInfluencerPrompt(config).split(/\r?\n/).find((line) => line.startsWith("[Subject]"));
  const applied = applyItem(previousLook, character, referenceImage);
  const prompt = buildInfluencerPrompt(applied);
  assert.match(subject(applied), /The person in IMAGE 1/);
  assert.doesNotMatch(subject(applied), /previous gender|previous ethnicity|18-year-old|previous face/);
  assert.match(subject(applied), /EXACTLY MATCH THE HAIR STYLE.*Expression: quiet smile\. Pose: standing/);
  assert.match(prompt, /Outfit: green coat/);
  assert.match(prompt, /fixed reference of this virtual character/);
  assert.match(prompt, /Older man with grey beard/);
  for (const unchanged of [{ ...previousLook, personImage: referenceImage }, applyItem(previousLook, character, null)]) {
    assert.match(subject(unchanged), /previous gender, previous ethnicity, 18-year-old, previous face/);
  }
});

// 2026-11-28 주인님 「출력 설정 필요」「캐릭터 랜덤 생성 기능」
test("출력 설정: 비율·화질을 고르면 그대로 생성하고, 목록 밖 값은 유료 생성 0", async () => {
  const calls = server();
  const response = await POST(req({ mode: "description", description: "캐릭터", aspectRatio: "9:16", quality: "2K" }));
  assert.equal(response.status, 200);
  assert.equal(calls[2].input.imageSize, "2K");
  const bad = server();
  for (const body of [{ aspectRatio: "4:5" }, { quality: "8K" }, { aspectRatio: 1 }, { quality: null }]) {
    assert.equal((await POST(req({ mode: "description", description: "캐릭터", ...body }))).status, 400, JSON.stringify(body));
  }
  assert.deepEqual(bad, []);
});

test("랜덤 외형과 출력 설정이 생성 화면에서 동작한다", async (t) => {
  const { randomLook } = await import("@/components/LibraryView");
  const { SKIN_TEXTURES } = await import("../src/data/influencer-options.ts");
  for (let i = 0; i < 20; i += 1) {
    const look = randomLook();
    for (const key of ["gender", "ethnicity", "age", "hairStyle", "faceStyle", "expression", "pose", "outfit"]) assert.ok(look[key], key);
    assert.ok(look.skin.length >= 1 && look.skin.length <= 3 && new Set(look.skin).size === look.skin.length);
    assert.ok(look.skin.every((id) => SKIN_TEXTURES.some((o) => o.id === id)));
  }
  const w = ui(t);
  w.attr("data-character-start").onClick();
  w.attr("data-character-random").onClick();
  assert.equal(w.attr("data-character-preview").disabled, false, "랜덤 외형만으로 생성 가능");
  w.find((n) => n.props["aria-label"] === "출력 비율").onChange({ target: { value: "1:1" } });
  w.find((n) => n.props["aria-label"] === "출력 화질").onChange({ target: { value: "2K" } });
  await w.attr("data-character-preview").onClick();
  const body = w.calls.filter((c) => c.body).at(-1).body;
  assert.equal(body.aspectRatio, "1:1");
  assert.equal(body.quality, "2K");
  assert.equal(Object.keys(body.look).length, 9, "외형 8칸(의상 포함) + 피부");
});

test("적은 글로 외형 옵션 자동 선택: 글이 있어야 켜지고, 받은 옵션을 칸에 채우고 미리보기를 지운다", async (t) => {
  const w = ui(t);
  w.attr("data-character-start").onClick();
  assert.equal(w.attr("data-character-autopick").disabled, true, "글이 없으면 꺼짐");
  w.change("textarea", "주근깨 있는 웨이브 단발 여자");
  await w.attr("data-character-preview").onClick();
  assert.ok(w.find((n) => n.props.alt === "생성한 캐릭터 미리보기"));
  w.attr("data-character-autopick").onClick();
  await settle();
  const sent = w.calls.find((c) => c.url === "/api/character-options");
  assert.deepEqual(sent.body, { description: "주근깨 있는 웨이브 단발 여자" });
  assert.equal(w.find((n) => n.props.alt === "생성한 캐릭터 미리보기"), undefined, "옵션이 바뀌면 미리보기를 다시 만든다");
  await w.attr("data-character-preview").onClick();
  const body = w.calls.filter((c) => c.url === "/api/character-preview").at(-1).body;
  assert.deepEqual(body.look, { gender: "female", hairStyle: "wave_bob", skin: ["freckle"] });
});

// 오류 안내 위치(2026-11-28 Master AIF-CHARACTER-PREVIEW-ERROR-VISIBILITY-LOCAL) — 누른 버튼 바로 옆에 한 번만 보인다.
function* walkNodes(node) {
  if (Array.isArray(node)) { for (const child of node) yield* walkNodes(child); return; }
  if (!node || typeof node !== "object") return;
  yield node;
  yield* walkNodes(node.props.children);
}
const directChildren = (node) => [node.props.children].flat(Infinity).filter((c) => c && typeof c === "object");
const groupOf = (tree, key) => [...walkNodes(tree)].find((n) => directChildren(n).some((c) => key in c.props));
const alertsIn = (node) => [...walkNodes(node)].filter((n) => n.props.role === "alert");
const textOf = (node) => [node.props.children].flat(Infinity).filter((c) => typeof c === "string").join("");
const keyButtonsIn = (node) => [...walkNodes(node)].filter((n) => n.type === "button" && textOf(n).endsWith("API 키 설정 열기"));

test("미리보기 키 오류는 미리보기 버튼 바로 옆에 안내와 설정 버튼을 한 번만 보여 준다", async (t) => {
  const w = ui(t, { imageModel: "openai-26-sunburst", keyError: true });
  w.attr("data-character-start").onClick();
  w.change("textarea", "햇빛을 닮은 금발");
  await w.attr("data-character-preview").onClick();
  const tree = w.tree();
  const group = groupOf(tree, "data-character-preview");
  assert.equal(alertsIn(tree).length, 1, "안내는 한 번만");
  assert.equal(textOf(alertsIn(group)[0] ?? { props: {} }), "OpenAI API 키를 등록해 주세요.");
  assert.deepEqual(keyButtonsIn(tree).map(textOf), ["OpenAI API 키 설정 열기"]);
  assert.equal(keyButtonsIn(group).length, 1, "설정 버튼도 미리보기 버튼 옆");
  keyButtonsIn(group)[0].props.onClick();
  assert.equal(w.openedSettings(), true);
});

test("레퍼런스 모드의 미리보기 오류도 미리보기 버튼 옆에 보인다", async (t) => {
  const w = ui(t, { previewFails: true });
  w.attr("data-character-start").onClick();
  w.find((n) => n.props.value === "reference").onChange();
  w.find((n) => n.props.type === "file").onChange({ target: { files: [new File([Buffer.from(referenceBase64, "base64")], "reference.jpg", { type: "image/jpeg" })] } });
  await settle();
  await w.attr("data-character-preview").onClick();
  const tree = w.tree();
  assert.equal(alertsIn(tree).length, 1);
  assert.equal(textOf(alertsIn(groupOf(tree, "data-character-preview"))[0] ?? { props: {} }), "이미지 모델이 응답하지 않았습니다.");
  assert.equal(keyButtonsIn(tree).length, 0, "키 문제가 아니면 설정 버튼 없음");
});

test("자동 선택 실패(422)는 자동 선택 버튼 옆에 안내만 보이고 옵션은 그대로다", async (t) => {
  const w = ui(t, { optionsError: "422" });
  w.attr("data-character-start").onClick();
  w.change("textarea", "웨이브 단발");
  w.attr("data-character-autopick").onClick();
  await settle();
  const tree = w.tree();
  assert.equal(alertsIn(tree).length, 1);
  assert.equal(textOf(alertsIn(groupOf(tree, "data-character-autopick"))[0] ?? { props: {} }), "적은 내용에서 고를 수 있는 옵션을 찾지 못했습니다.");
  assert.equal(keyButtonsIn(tree).length, 0);
  assert.equal(w.attr("data-character-preview").disabled, false, "글은 남아 있어 미리보기는 가능");
});

test("자동 선택 키 없음은 버튼 옆에 글 모델 설정 버튼을 보여 주고, 다음 동작에서 안내가 지워진다", async (t) => {
  const w = ui(t, { optionsError: "key" });
  w.attr("data-character-start").onClick();
  w.change("textarea", "웨이브 단발");
  w.attr("data-character-autopick").onClick();
  await settle();
  let tree = w.tree();
  const group = groupOf(tree, "data-character-autopick");
  assert.equal(alertsIn(tree).length, 1);
  assert.equal(textOf(alertsIn(group)[0] ?? { props: {} }), "Claude API 키를 등록해 주세요.");
  assert.deepEqual(keyButtonsIn(group).map(textOf), ["글 모델 API 키 설정 열기"]);
  await w.attr("data-character-preview").onClick();
  tree = w.tree();
  assert.equal(alertsIn(tree).length, 0, "미리보기 성공 뒤 이전 안내 없음");
  assert.ok(w.find((n) => n.props.alt === "생성한 캐릭터 미리보기"));
});

test("저장 오류는 지금처럼 맨 위 한 곳에 보인다", async (t) => {
  const w = ui(t, { applyFails: true });
  w.attr("data-character-start").onClick();
  w.change("textarea", "짧은 머리");
  w.find((n) => n.props["aria-label"] === "이름").onChange({ target: { value: "저장한 캐릭터" } });
  await w.attr("data-character-preview").onClick();
  w.attr("data-character-save-apply").onClick();
  await settle();
  const tree = w.tree();
  assert.equal(alertsIn(tree).length, 1);
  assert.equal([...walkNodes(tree)].find((n) => "data-library-form" in n.props), undefined, "저장 뒤 입력 칸은 닫힌다");
  assert.match(textOf(alertsIn(tree)[0]), /캐릭터는 저장됐습니다/);
});

test("초안 A의 글 모델 키 안내는 새 초안·저장 캐릭터 B로 넘어가면 남지 않는다", async (t) => {
  const w = ui(t, { optionsError: "key" });
  // 저장 캐릭터 B를 하나 만들어 둔다(자동 선택 없이 미리보기·저장).
  w.attr("data-character-start").onClick();
  w.change("textarea", "짧은 머리");
  w.find((n) => n.props["aria-label"] === "이름").onChange({ target: { value: "캐릭터 B" } });
  await w.attr("data-character-preview").onClick();
  w.attr("data-library-save").onClick();
  await settle();
  assert.ok(w.attr("data-library-use"), "B 저장됨");
  const keyButtons = () => keyButtonsIn(w.tree()).map(textOf);
  const raiseKeyError = async () => {
    w.change("textarea", "웨이브 단발");
    w.attr("data-character-autopick").onClick();
    await settle();
    assert.deepEqual(keyButtons(), ["글 모델 API 키 설정 열기"]);
  };
  // 초안 A → 취소 → 새 생성 초안
  w.attr("data-character-start").onClick();
  await raiseKeyError();
  w.attr("data-library-cancel").onClick();
  w.attr("data-character-start").onClick();
  assert.deepEqual(keyButtons(), [], "새 초안에는 이전 키 버튼 없음");
  assert.equal(alertsIn(w.tree()).length, 0);
  // 초안 A → 저장 캐릭터 B 수정
  await raiseKeyError();
  w.attr("data-library-cancel").onClick();
  w.find((n) => n.props["aria-label"] === "수정").onClick();
  assert.equal(w.find((n) => n.props["aria-label"] === "이름").value, "캐릭터 B");
  assert.deepEqual(keyButtons(), [], "저장 캐릭터 B에도 이전 키 버튼 없음");
  assert.equal(alertsIn(w.tree()).length, 0);
});

// 2026-11-28 주인님: 에디토리얼 패널의 캐릭터 생성 옵션(의상·표정/포즈/의상 직접 입력)과 이미지 플랫폼·서브 모델 선택, 카드에 사용 모델 표시.
test("미리보기는 의상과 표정·포즈·의상 직접 입력을 받고, 직접 입력이 목록 선택보다 앞선다", async () => {
  const { OUTFIT_CATEGORIES, EXPRESSIONS } = await import("../src/data/influencer-options.ts");
  const outfit = OUTFIT_CATEGORIES[0].options[0];
  const calls = server();
  const look = { expression: EXPRESSIONS[0].id, outfit: outfit.id, expressionText: " 수줍은 미소 ", poseText: "벤치에 앉아 책 읽기", outfitText: "베이지 트렌치코트" };
  const response = await POST(req({ mode: "description", look }));
  assert.equal(response.status, 200);
  const text = calls[2].input.parts[0].text;
  assert.match(text, new RegExp(`- Outfit: ${outfit.labelEn}`));
  assert.match(text, /- Expression \(member's own words, use instead of the list choice\): 수줍은 미소\n/);
  assert.match(text, /- Pose \(member's own words, use instead of the list choice\): 벤치에 앉아 책 읽기/);
  assert.match(text, /- Outfit \(member's own words, use instead of the list choice\): 베이지 트렌치코트/);
  assert.match(text, /framed wide enough to show the selected pose/, "직접 적은 포즈도 넓게 잡는다");
});

test("의상은 목록 값만, 직접 입력은 200자 문자열만 받고 그 밖이면 유료 생성 0", async () => {
  const calls = server();
  for (const look of [
    { outfit: "robot" },
    { outfit: 3 },
    { expressionText: "가".repeat(201) },
    { poseText: 7 },
    { outfitText: ["코트"] },
    { model: "fal-mai-27" },
  ]) assert.equal((await POST(req({ mode: "description", description: "x", look }))).status, 400, JSON.stringify(look));
  assert.deepEqual(calls, []);
});

test("저장값: 의상·직접 입력·사용 모델을 저장하고, 불러올 때 목록 번호를 설명 문장으로 바꾼다", async () => {
  const { checkLibraryInput } = await import("../src/lib/library/model.ts");
  const { OUTFIT_CATEGORIES, EXPRESSIONS, POSES } = await import("../src/data/influencer-options.ts");
  const outfit = OUTFIT_CATEGORIES[1].options[0];
  const base = { kind: "persona", name: "수아", note: "" };
  const r = checkLibraryInput({ ...base, look: { outfit: outfit.id, expression: EXPRESSIONS[0].id, pose: POSES[0].id, poseText: "  벤치에 앉아  ", outfitText: "가".repeat(201), model: "fal-mai-27" } });
  assert.equal(r.ok, true);
  assert.deepEqual(r.value.look, { outfit: outfit.id, expression: EXPRESSIONS[0].id, pose: POSES[0].id, poseText: "벤치에 앉아", model: "fal-mai-27" });
  assert.equal(checkLibraryInput({ ...base, look: { model: "Bad Model!" } }).value.look.model, undefined);

  const { studioLook } = await import("../src/lib/library/studioLook.ts");
  const studio = readFileSync(new URL("components/InfluencerStudio.tsx", src), "utf8");
  assert.match(studio, /applyItem\(prev, \{ \.\.\.item, look: studioLook\(item\.look \?\? \{\}\) \}, image\)/, "불러와서 사용은 변환을 거친다");
  const raw = applyItem({ outfit: "old coat" }, { id: "r", ...base, look: r.value.look }, null);
  for (const key of ["expressionText", "poseText", "outfitText", "model"]) assert.equal(key in raw, false, `${key}는 작업 설정에 넣지 않는다`);
  const applied = applyItem({ imageModel: "top", outfit: "old coat" }, { id: "p", ...base, look: studioLook(r.value.look) }, previewImage);
  assert.equal(applied.expression, EXPRESSIONS[0].detail, "목록 번호 → 설명 문장");
  assert.equal(applied.pose, "벤치에 앉아", "직접 입력이 우선");
  assert.equal(applied.outfit, outfit.detail);
  assert.equal(applied.imageModel, "top", "캐릭터의 생성 모델이 작업 모델을 바꾸지 않는다");
  for (const key of ["expressionText", "poseText", "outfitText", "model"]) assert.equal(key in applied, false, key);
  const legacy = applyItem({}, { id: "q", ...base, look: studioLook({ expression: "quiet smile" }) }, null);
  assert.equal(legacy.expression, "quiet smile", "예전 글 값은 그대로");
});

test("생성 화면: 의상·직접 입력 칸, 플랫폼·상세 모델 선택, 저장 카드에 사용 모델 표시", async (t) => {
  const { IMAGE_MODELS, PROVIDER_NAME } = await import("../src/lib/imageModels.ts");
  const { OUTFIT_CATEGORIES } = await import("../src/data/influencer-options.ts");
  const w = ui(t, { imageModel: "openai-26-sunburst" });
  w.attr("data-character-start").onClick();
  const byLabel = (label) => w.find((n) => n.props["aria-label"] === label);
  const optionValues = (select) => [select.children].flat(Infinity).filter((c) => c && c.type === "option").map((c) => c.props.value);
  const platform = byLabel("이미지 생성 플랫폼");
  const model = byLabel("이미지 상세 모델");
  assert.ok(platform && model, "플랫폼·상세 모델 칸");
  assert.deepEqual(optionValues(platform), [...new Set(IMAGE_MODELS.map((m) => m.provider))]);
  assert.equal(platform.value, "openai", "작업 화면 모델의 플랫폼이 기본");
  assert.deepEqual(optionValues(model), IMAGE_MODELS.filter((m) => m.provider === "openai").map((m) => m.tier));
  assert.equal(model.value, "openai-26-sunburst");

  byLabel("이미지 생성 플랫폼").onChange({ target: { value: "fal" } });
  const firstFal = IMAGE_MODELS.find((m) => m.provider === "fal");
  assert.equal(byLabel("이미지 상세 모델").value, firstFal.tier, "플랫폼을 바꾸면 그 플랫폼의 첫 모델");
  byLabel("의상").onChange({ target: { value: OUTFIT_CATEGORIES[0].options[0].id } });
  byLabel("의상 직접 입력").onChange({ target: { value: "베이지 트렌치코트" } });
  byLabel("표정 직접 입력").onChange({ target: { value: "수줍은 미소" } });
  assert.ok(byLabel("포즈 직접 입력"));
  w.find((n) => n.props["aria-label"] === "이름").onChange({ target: { value: "모델 시험" } });
  await w.attr("data-character-preview").onClick();
  const body = w.calls.filter((c) => c.url === "/api/character-preview").at(-1).body;
  assert.equal(body.imageModel, firstFal.tier);
  assert.equal(body.look.outfitText, "베이지 트렌치코트");
  assert.equal(body.look.model, undefined, "미리보기 요청에는 모델 기록을 보내지 않는다");
  w.attr("data-library-save").onClick();
  await settle();
  const saved = w.calls.filter((c) => c.url === "/api/library" && c.body).at(-1).body;
  assert.equal(saved.look.model, firstFal.tier, "미리보기를 만든 모델을 함께 저장");
  const badge = w.attr("data-character-model");
  assert.ok(badge, "카드 이름 오른쪽 표시");
  assert.equal([badge.children].flat(Infinity).join(""), `${PROVIDER_NAME.fal} · ${firstFal.label.replace(/^fal · /, "")}`);
});

// 2026-11-29 주인님: 「출력 설정」 자리에서 이미지 생성 플랫폼과 상세 모델을 골라 생성하게.
test("생성 화면: 플랫폼·상세 모델은 「출력 설정」 안에 있고, 화질은 고른 모델이 받는 값만 보인다", async (t) => {
  const { imageSizesOf } = await import("../src/lib/imageModels.ts");
  const w = ui(t, { imageModel: "top" });
  w.attr("data-character-start").onClick();
  function* nodes(node) {
    if (Array.isArray(node)) { for (const child of node) yield* nodes(child); return; }
    if (!node || typeof node !== "object") return;
    yield node;
    yield* nodes(node.props.children);
  }
  const output = [...nodes(w.tree())].find((n) => "data-character-output" in n.props);
  assert.ok(output, "출력 설정 칸");
  const labels = [...nodes(output)].map((n) => n.props["aria-label"]).filter(Boolean);
  assert.deepEqual(labels, ["이미지 생성 플랫폼", "이미지 상세 모델", "출력 비율", "출력 화질"], "플랫폼 → 상세 모델 → 비율 → 화질 순서");
  assert.equal(w.attr("data-character-model-picker"), undefined, "왼쪽 미리보기 아래에는 두지 않는다");

  const byLabel = (label) => w.find((n) => n.props["aria-label"] === label);
  const optionValues = (select) => [select.children].flat(Infinity).filter((c) => c && c.type === "option").map((c) => c.props.value);
  assert.deepEqual(optionValues(byLabel("출력 화질")), [...imageSizesOf("top")]);
  byLabel("출력 화질").onChange({ target: { value: "2K" } });
  byLabel("이미지 생성 플랫폼").onChange({ target: { value: "openai" } });
  assert.deepEqual(optionValues(byLabel("출력 화질")), ["1K"], "OpenAI는 1K만");
  assert.equal(byLabel("출력 화질").value, "1K", "받지 않는 화질은 받는 값으로 바뀐다");
  const text = [...nodes(w.tree())].map((n) => n.props.children).flat(Infinity).filter((c) => typeof c === "string").join("");
  assert.doesNotMatch(text, /왼쪽에서 플랫폼/);
});
