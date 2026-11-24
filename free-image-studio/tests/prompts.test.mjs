// 화풍 프롬프트 게시판 — 가짜 DB로만 확인한다(실제 DB·AI 호출 없음).
import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { ENGINE_PROMPT_LIMIT, appendToCompose, fitForEngine, isPromptId, validateCustomPrompt } from "../src/lib/prompts/board.ts";
import { PROMPT_STYLES, isStyleId } from "../src/lib/prompts/styles.ts";
import { createPromptHandlers } from "../src/lib/prompts/handlers.ts";
import { memoryStorage } from "./mockEngine.mjs";

const A = "aaaaaaaa-1111-4111-8111-aaaaaaaaaaaa";
const B = "bbbbbbbb-2222-4222-8222-bbbbbbbbbbbb";
const P1 = "11111111-1111-4111-8111-111111111111";
const ORIGIN = "https://free-image-studio.buylife.xyz";
const read = (rel) => readFile(new URL(`../src/${rel}`, import.meta.url), "utf8");

/** 아주 작은 가짜 DB — 쓰인 조건(eq·gt)을 기록하고, 행은 조건대로 거른다 */
function fakeDb(tables) {
  const calls = [];
  const from = (table) => {
    const state = { table, op: "select", filters: [], payload: null };
    const rows = () => (tables[table] ?? []).filter((r) => state.filters.every(([k, op, v]) => (op === "eq" ? r[k] === v : r[k] > v)));
    const done = (single) => {
      calls.push({ ...state });
      if (state.op === "insert") {
        const row = { id: "99999999-9999-4999-8999-999999999999", ...state.payload, expires_at: "2099-01-01T00:00:00.000Z" };
        (tables[table] ??= []).push(row);
        return { data: row, error: null };
      }
      const found = rows();
      if (state.op === "update") found.forEach((r) => Object.assign(r, state.payload));
      if (state.op === "delete") tables[table] = (tables[table] ?? []).filter((r) => !found.includes(r));
      return { data: single ? found[0] ?? null : found, error: null };
    };
    const q = {
      select: () => q,
      insert: (p) => ((state.op = "insert"), (state.payload = p), q),
      update: (p) => ((state.op = "update"), (state.payload = p), q),
      delete: () => ((state.op = "delete"), q),
      eq: (k, v) => (state.filters.push([k, "eq", v]), q),
      gt: (k, v) => (state.filters.push([k, "gt", v]), q),
      order: () => q,
      single: async () => done(true),
      maybeSingle: async () => done(true),
      then: (res, rej) => Promise.resolve(done(false)).then(res, rej),
    };
    return q;
  };
  return { from, calls };
}

function setup({ user = A, allowed = true } = {}) {
  const tables = {
    style_preset_prompts: [
      { id: P1, style_id: "photorealistic", label: "#카페 인물", prompt: "A Korean woman reading in a sunlit cafe, natural window light.", display_order: 1 },
      { id: "22222222-2222-4222-8222-222222222222", style_id: "not_a_style", label: "#x", prompt: "x y z", display_order: 1 },
    ],
    ais_user_style_prompts: [
      { id: "33333333-3333-4333-8333-333333333333", user_id: A, style_id: "photorealistic", label: "#mine", prompt: "a b c d", expires_at: "2099-01-01T00:00:00.000Z" },
      { id: "44444444-4444-4444-8444-444444444444", user_id: B, style_id: "photorealistic", label: "#other", prompt: "e f g h", expires_at: "2099-01-01T00:00:00.000Z" },
      { id: "55555555-5555-4555-8555-555555555555", user_id: A, style_id: "photorealistic", label: "#old", prompt: "i j k l", expires_at: "2000-01-01T00:00:00.000Z" },
    ],
  };
  const db = fakeDb(tables);
  const h = createPromptHandlers({
    authorize: async () => (allowed ? { allowed: true, userId: user } : { allowed: false, error: "이 프로그램 이용 권한이 없습니다.", status: 403 }),
    client: async () => db,
    now: () => new Date("2026-11-25T00:00:00Z"),
  });
  return { h, db, tables };
}
const req = (method, path, body, origin = ORIGIN) =>
  new Request(`${ORIGIN}${path}`, { method, headers: { "content-type": "application/json", ...(origin ? { origin } : {}) }, body: body === undefined ? undefined : JSON.stringify(body) });

test("화풍 16개 — AI 이미지 스튜디오와 같은 id", () => {
  assert.equal(PROMPT_STYLES.length, 16);
  for (const id of ["photorealistic", "pixar_3d", "ghibli_anime", "japanese_anime", "3d_digital", "artistic_editorial", "vector_illustration", "cyberpunk_neon", "oriental_ink", "watercolor_pastel", "cinematic_film", "claymation", "webtoon_lineart", "architectural", "dark_fantasy", "minimal_flat"]) assert.ok(isStyleId(id), id);
  assert.equal(isStyleId("anime"), false);
});

test("입력 검사 — 원본과 같은 규칙(이름에 # 붙임, 길이·화풍·순서)", () => {
  assert.deepEqual(validateCustomPrompt({ style_id: "photorealistic", label: "카페", prompt: " a b c " }), { ok: true, data: { style_id: "photorealistic", label: "#카페", prompt: "a b c", display_order: 0 } });
  assert.equal(validateCustomPrompt({ style_id: "nope", label: "x", prompt: "y" }).ok, false);
  assert.equal(validateCustomPrompt({ style_id: "photorealistic", label: "x".repeat(121), prompt: "y" }).ok, false);
  assert.equal(validateCustomPrompt({ style_id: "photorealistic", label: "x", prompt: "y", display_order: 1.5 }).ok, false);
  assert.ok(isPromptId(P1) && !isPromptId("1; drop"));
});

test("내 PC 엔진에 맞게 다듬기 — 영문 ASCII만, 900자에서 단어 경계로 자름, 장수 표시처럼 보이는 끝은 마침표", () => {
  const ko = fitForEngine("한국 카페 A woman reading — “quiet” morning");
  assert.equal(ko.text, 'A woman reading - "quiet" morning');
  assert.equal(ko.removedNonAscii, true);
  assert.equal(fitForEngine("café latte art close up").removedNonAscii, false, "악센트 글자는 기본 글자만 남기고 「빠짐」으로 알리지 않는다");
  const long = fitForEngine(Array.from({ length: 300 }, (_, i) => `word${i}`).join(", "));
  assert.ok(long.truncated && long.text.length <= ENGINE_PROMPT_LIMIT && !long.text.endsWith(","));
  assert.equal(fitForEngine("a cat on the sofa x 3").text, "a cat on the sofa x 3.");
  assert.equal(fitForEngine("Prompt: two words").tooShort, true);
});

test("이미지 생성 칸에 덧붙이기 — 그 회원 칸에만, 다른 설정은 그대로", () => {
  const s = memoryStorage();
  s.setItem(`fis.compose.v1:${A}`, JSON.stringify({ v: 2, text: "first line here ok", presetId: "blog", sizeId: "wide", styleId: "x" }));
  assert.deepEqual(appendToCompose(s, A, "second prompt line here"), { ok: true });
  const d = JSON.parse(s.getItem(`fis.compose.v1:${A}`));
  assert.equal(d.text, "first line here ok\nsecond prompt line here");
  assert.equal(d.presetId, "blog");
  assert.equal(s.getItem(`fis.compose.v1:${B}`), null);
  assert.equal(appendToCompose(s, B, "너무 짧음").ok, false);
  assert.deepEqual(appendToCompose(s, B, "a fresh start line").ok, true);
  assert.equal(JSON.parse(s.getItem(`fis.compose.v1:${B}`)).text, "a fresh start line");
});

test("권한 없으면 DB를 열지 않는다", async () => {
  const { h, db } = setup({ allowed: false });
  const r = await h.listPresets(req("GET", "/api/prompts"));
  assert.equal(r.status, 403);
  assert.equal(db.calls.length, 0);
});

test("기본 예시: 모르는 화풍 행은 빼고, 화풍 거르기 이름을 검사한다", async () => {
  const { h } = setup();
  const r = await h.listPresets(req("GET", "/api/prompts"));
  assert.equal(r.status, 200);
  assert.deepEqual(r.body.prompts.map((p) => p.id), [P1]);
  assert.equal((await h.listPresets(req("GET", "/api/prompts?style_id=../x"))).status, 400);
});

test("나만의 프롬프트: 본인 행·보관 기간 안의 것만", async () => {
  const { h, db } = setup();
  const r = await h.listCustom(req("GET", "/api/prompts/custom"));
  assert.deepEqual(r.body.prompts.map((p) => p.label), ["#mine"]);
  const c = db.calls.at(-1);
  assert.ok(c.filters.some(([k, op, v]) => k === "user_id" && op === "eq" && v === A));
  assert.ok(c.filters.some(([k, op]) => k === "expires_at" && op === "gt"));
});

test("저장: 다른 사이트 요청은 막고, 기본 예시를 바탕으로 본인 이름으로만 넣는다", async () => {
  const { h, tables } = setup();
  const body = { source_prompt_id: P1, style_id: "photorealistic", label: "내 카페", prompt: "my cafe prompt here", user_id: B };
  assert.equal((await h.createCustom(req("POST", "/api/prompts/custom", body, "https://evil.example"))).status, 403);
  assert.equal((await h.createCustom(req("POST", "/api/prompts/custom", body, null))).status, 403);
  assert.equal((await h.createCustom(req("POST", "/api/prompts/custom", { ...body, source_prompt_id: "66666666-6666-4666-8666-666666666666" }))).status, 404);
  const r = await h.createCustom(req("POST", "/api/prompts/custom", body));
  assert.equal(r.status, 201);
  const row = tables.ais_user_style_prompts.at(-1);
  assert.equal(row.user_id, A, "본문의 user_id는 무시하고 로그인한 회원으로");
  assert.equal(row.label, "#내 카페");
  assert.equal(row.source_prompt_id, P1);
});

test("고치기·지우기: 다른 회원 행은 「없음」, 내 행만 바뀐다", async () => {
  const { h, tables } = setup();
  const other = "44444444-4444-4444-8444-444444444444";
  const mine = "33333333-3333-4333-8333-333333333333";
  const up = await h.updateCustom(req("PUT", "/api/prompts/custom", { id: other, style_id: "photorealistic", label: "x", prompt: "hacked prompt text" }));
  assert.equal(up.status, 404);
  assert.equal(tables.ais_user_style_prompts.find((r) => r.id === other).prompt, "e f g h");
  assert.equal((await h.updateCustom(req("PUT", "/api/prompts/custom", { id: mine, style_id: "photorealistic", label: "new", prompt: "new prompt text" }))).status, 200);
  assert.equal((await h.deleteCustom(req("DELETE", `/api/prompts/custom?id=${other}`))).status, 404);
  assert.equal((await h.deleteCustom(req("DELETE", `/api/prompts/custom?id=${mine}`, undefined, "https://evil.example"))).status, 403);
  assert.equal((await h.deleteCustom(req("DELETE", `/api/prompts/custom?id=${mine}`))).status, 200);
  assert.ok(!tables.ais_user_style_prompts.some((r) => r.id === mine));
});

test("화면·경로 연결: 메뉴, 권한 확인, 캐시 끔, 회원 번호", async () => {
  const sidebar = await read("components/Sidebar.tsx");
  assert.match(sidebar, /\{ href: "\/prompts", icon: "📝", label: "화풍 프롬프트 게시판"/);
  const page = await read("app/(dashboard)/prompts/page.tsx");
  assert.ok(page.includes("await requireProgramAccess()") && page.includes("<PromptBoard memberId={user.id} />"));
  for (const rel of ["app/api/prompts/route.ts", "app/api/prompts/custom/route.ts"]) {
    const s = await read(rel);
    assert.ok(s.includes('export const dynamic = "force-dynamic";') && s.includes('export const fetchCache = "force-no-store";'), rel);
  }
  const deps = await read("app/api/prompts/_deps.ts");
  assert.ok(deps.includes("checkProgramAccessApi()") && deps.includes('from "@/lib/supabase/server"'), "로그인 세션 DB(RLS) — 관리자 키를 쓰지 않는다");
  assert.ok(!deps.includes("createAdminClient"));
  const board = await read("components/studio/PromptBoard.tsx");
  assert.ok(board.includes("appendToCompose(window.localStorage, memberId, p.prompt)") && board.includes('router.push("/create")'));
});

test("한 줄 상한: 가장 긴 프롬프트를 어떤 용도 틀·화풍으로 감싸도 엔진 900자 안", async () => {
  const { PRESETS, buildPrompt } = await import("../src/lib/studio/presets.ts");
  const { ART_STYLES } = await import("../src/lib/studio/artStyles.ts");
  const { PROMPT_LIMIT } = await import("../src/lib/engine.ts");
  const line = fitForEngine(Array.from({ length: 400 }, () => "portrait").join(" ")).text;
  assert.ok(line.length <= ENGINE_PROMPT_LIMIT && line.length > ENGINE_PROMPT_LIMIT - 12);
  for (const p of PRESETS) for (const st of [undefined, ...ART_STYLES.map((a) => a.id)]) assert.ok(buildPrompt(p, line, st).length <= PROMPT_LIMIT, `${p.id}/${st}`);
});

test("치환 기호가 든 정상 입력 — 게시판 넣기→적던 내용 읽기→묶음 계획, 글자 그대로·모든 틀×화풍 900자 안 (Master msg_35d38beca2aa)", async () => {
  const { PRESETS, buildPrompt } = await import("../src/lib/studio/presets.ts");
  const { ART_STYLES } = await import("../src/lib/studio/artStyles.ts");
  const { PROMPT_LIMIT } = await import("../src/lib/engine.ts");
  const { loadCompose, buildPlan } = await import("../src/lib/studio/batch.ts");
  const tricky = ["A price tag reading $' sale on a wooden table", "Neon sign with $& and $` symbols at night", "A poster that says $$ and $1 in bold letters"];
  for (const t of tricky) {
    for (const p of PRESETS) for (const st of [undefined, ...ART_STYLES.map((a) => a.id)]) {
      const out = buildPrompt(p, t, st);
      assert.ok(out.includes(t), `${p.id}/${st}: 글자 그대로`);
      assert.equal(out.split(t).length - 1, 1);
      assert.ok(!out.includes("{subject}"));
    }
  }
  // 상한 근처의 긴 입력에 치환 기호를 섞어도 900자 안
  const long = fitForEngine(`${"word ".repeat(150)}$' $& $\` end`).text;
  for (const p of PRESETS) for (const st of [undefined, ...ART_STYLES.map((a) => a.id)]) assert.ok(buildPrompt(p, long, st).length <= PROMPT_LIMIT, `${p.id}/${st}`);
  // 게시판 append → loadCompose → buildPlan
  const s = memoryStorage();
  for (const t of tricky) assert.equal(appendToCompose(s, A, t).ok, true);
  const c = loadCompose(s, A);
  assert.equal(c.text, tricky.join("\n"));
  const plan = buildPlan({ text: c.text, preset: PRESETS[0], width: 1024, height: 1024, copies: 1 });
  assert.equal(plan.errors.length, 0, JSON.stringify(plan.errors));
  assert.equal(plan.items.length, 3);
  plan.items.forEach((it, i) => assert.ok(it.prompt.includes(tricky[i]) && it.prompt.length <= PROMPT_LIMIT));
});
