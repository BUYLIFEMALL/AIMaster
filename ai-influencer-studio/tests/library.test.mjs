// 페르소나·소재 시험(가짜 저장소) — 2026-11-23, CC-SNS-01, 주인님 「가상의 캐릭터(페르소나)를 설정」·「캐릭터 일관성」.
// 운영 DB·저장소·유료 호출 0. ★ 이 시험으로 알 수 없는 것: 실제로 같은 얼굴이 나오는지(유료 생성 시험 필요).
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { applyItem, checkLibraryInput, identityBlock, keepLook, personaCaptionLine, LIBRARY_MAX } from "../src/lib/library/model.ts";
import { register } from "node:module";

// 확장자 없는 상대 경로 불러오기
register("data:text/javascript," + encodeURIComponent(`export async function resolve(s, c, n) {
  try { return await n(s, c); } catch (e) { if (s.startsWith(".")) return n(s + ".ts", c); throw e; }
}`));
const { deleteLibrary, getLibraryItem, listLibrary, saveLibrary } = await import("../src/lib/library/store.ts");

const U = "11111111-1111-1111-1111-111111111111";
const OTHER = "22222222-2222-2222-2222-222222222222";
const id = (n) => `aaaaaaaa-0000-0000-0000-${String(n).padStart(12, "0")}`;
const JPG = `data:image/jpeg;base64,${Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.alloc(64)]).toString("base64")}`;
const read = (p) => readFileSync(new URL(`../src/${p}`, import.meta.url), "utf8");
const persona = { kind: "persona", name: "하린", note: "밝고 다정한 말투", look: { gender: "female", ethnicity: "kr", age: "24", hairStyle: "l_str_b", faceStyle: "elegant" }, image: JPG };

function fake({ allow = true, failJson = false, listPage = null } = {}) {
  const files = new Map();
  const bucket = {
    upload: async (path, bytes, opts) => {
      if (failJson && path.endsWith(".json")) return { error: { message: "x" } };
      if (!opts.upsert && files.has(path)) return { error: { message: "있음" } };
      files.set(path, Buffer.from(bytes));
      return { error: null };
    },
    download: async (path) => (files.has(path) ? { data: new Blob([files.get(path)]), error: null } : { data: null, error: { message: "없음" } }),
    // 실제 저장소처럼 이름순·offset·limit 페이지(LEGACY-PAGES). listPage(offset)로 특정 페이지 응답을 바꿀 수 있다
    list: async (dir, opts = {}) => {
      const override = listPage?.(opts.offset ?? 0);
      if (override !== undefined) return override;
      const names = [...files.keys()].filter((p) => p.startsWith(`${dir}/`)).map((p) => p.slice(dir.length + 1)).sort();
      const from = opts.offset ?? 0, n = opts.limit ?? 100;
      return { data: names.slice(from, from + n).map((name) => ({ name })), error: null };
    },
    remove: async (paths) => { paths.forEach((p) => files.delete(p)); return { error: null }; },
    createSignedUrls: async (paths) => ({ data: paths.map((path) => ({ path, signedUrl: `https://s/${path}` })), error: null }),
  };
  let n = 0;
  return { files, deps: (userId = U) => ({ bucket, userId, checkQuota: async () => ({ allowed: allow, message: "가득" }), newId: () => id(++n), now: () => 1000 + n }) };
}

test("입력: 종류·이름·길이, 공간과 프롬프트는 내용이 있어야", () => {
  assert.equal(checkLibraryInput(persona).ok, true);
  for (const bad of [{ ...persona, kind: "x" }, { ...persona, name: " " }, { ...persona, note: "가".repeat(601) }, { kind: "prompt", name: "빈 글", note: "" }]) {
    assert.equal(checkLibraryInput(bad).ok, false);
  }
});

test("저장 → 목록 → 사진까지 불러오기", async () => {
  const f = fake();
  const saved = await saveLibrary(f.deps(), persona);
  assert.equal(saved.status, 200);
  const { items } = (await listLibrary(f.deps())).body;
  assert.equal(items.length, 1); assert.equal(items[0].name, "하린"); assert.match(items[0].imageUrl, /^https:\/\/s\//);
  const one = await getLibraryItem(f.deps(), saved.body.item.id);
  assert.equal(one.body.image, JPG);
  for (const p of f.files.keys()) assert.ok(p.startsWith(`${U}/library/`));
});

test("남의 것은 읽기·수정·삭제 모두 안 된다", async () => {
  const f = fake();
  const { item } = (await saveLibrary(f.deps(), persona)).body;
  assert.equal((await getLibraryItem(f.deps(OTHER), item.id)).status, 404);
  assert.equal((await saveLibrary(f.deps(OTHER), { ...persona, id: item.id })).status, 404);
  assert.equal((await deleteLibrary(f.deps(OTHER), item.id)).status, 404);
  assert.equal((await getLibraryItem(f.deps(), "../../x")).status, 404);
  assert.equal(f.files.size, 2);
});

test("수정: 사진을 안 보내면 유지, 새 사진이면 옛 파일을 지운다", async () => {
  const f = fake();
  const { item } = (await saveLibrary(f.deps(), persona)).body;
  const keep = (await saveLibrary(f.deps(), { ...persona, id: item.id, name: "서연", image: undefined })).body.item;
  assert.equal(keep.name, "서연"); assert.equal(keep.photo, item.photo);
  const next = (await saveLibrary(f.deps(), { ...persona, id: item.id })).body.item;
  assert.notEqual(next.photo, item.photo);
  assert.equal(f.files.size, 2);
});

test("정보 저장에 실패하면 새 사진을 남기지 않는다", async () => {
  const f = fake({ failJson: true });
  assert.equal((await saveLibrary(f.deps(), persona)).status, 500);
  assert.equal(f.files.size, 0);
});

test("용량 부족·개수 상한이면 저장 0", async () => {
  const full = fake({ allow: false });
  assert.equal((await saveLibrary(full.deps(), persona)).status, 403);
  assert.equal(full.files.size, 0);
  const many = fake();
  for (let i = 0; i < LIBRARY_MAX; i++) await saveLibrary(many.deps(), { kind: "prompt", name: `p${i}`, note: "글" });
  assert.equal((await saveLibrary(many.deps(), { kind: "prompt", name: "더", note: "글" })).status, 400);
});

test("삭제: 사진과 정보 함께", async () => {
  const f = fake();
  const { item } = (await saveLibrary(f.deps(), persona)).body;
  assert.equal((await deleteLibrary(f.deps(), item.id)).status, 200);
  assert.equal(f.files.size, 0);
});

test("적용: 페르소나는 외형·얼굴, 공간·프롬프트는 페르소나를 유지", () => {
  const p = applyItem({ outfit: "니트" }, { id: "p", ...persona }, JPG);
  assert.equal(p.personaId, "p"); assert.equal(p.personImage, JPG); assert.equal(p.age, "24"); assert.equal(p.outfit, "니트");
  const q = applyItem(p, { id: "q", kind: "place", name: "거실", note: "햇살 드는 거실" }, JPG);
  assert.equal(q.personaId, "p"); assert.equal(q.placeImage, JPG); assert.equal(q.location, "햇살 드는 거실");
  assert.equal(applyItem(q, { id: "r", kind: "prompt", name: "아침", note: "커피 내리는 아침" }, null).storyContext, "커피 내리는 아침");
});

test("외형 옵션 저장: 피부는 목록 여러 개, 표정·포즈는 저장·적용하되 고정하지 않는다", () => {
  const r = checkLibraryInput({ ...persona, look: { ...persona.look, expression: "smile", pose: "selfie", skin: ["pore", "pore", "freckle", 7, ""] } });
  assert.ok(r.ok);
  assert.deepEqual(r.value.look.skin, ["pore", "freckle"]);
  assert.equal(r.value.look.expression, "smile");
  assert.equal(r.value.look.pose, "selfie");
  assert.equal(checkLibraryInput({ ...persona, look: { skin: "pore" } }).value.look.skin, undefined);
  const applied = applyItem({ skin: ["old"], expression: "x" }, { id: "p", ...persona, look: r.value.look }, JPG);
  assert.deepEqual(applied.skin, ["pore", "freckle"]);
  assert.equal(applied.pose, "selfie");
  const kept = keepLook({ personaId: "p", gender: "female", skin: ["pore"], expression: "smile", pose: "selfie" });
  assert.deepEqual(kept, { gender: "female", skin: ["pore"] }, "표정·포즈는 사진마다 바꿀 수 있게 고정 안 함");
});

test("페르소나를 쓰는 동안 랜덤·일과 기획이 외형을 바꾸지 않는다", () => {
  assert.deepEqual(keepLook({ gender: "female", age: "24" }), {});
  assert.equal(keepLook({ personaId: "p", gender: "female", age: "24" }).age, "24");
  assert.equal((read("components/ControlPanel.tsx").match(/\.\.\.keepLook\(prev\)/g) ?? []).length, 2);
});

test("프롬프트: 같은 얼굴 지시는 페르소나 + 기준 사진일 때, 없으면 예전과 같다", () => {
  assert.equal(identityBlock({ personImage: JPG }), "");
  assert.match(identityBlock({ personaId: "p", personImage: JPG }), /IMAGE 1/);
  assert.equal(identityBlock({ personaId: "p" }).includes("IMAGE 1"), false);
  assert.match(identityBlock({ personaId: "p", personaNote: "밝은 성격" }), /밝은 성격/);
  assert.equal(personaCaptionLine({}), "");
  assert.match(personaCaptionLine({ personaName: "하린", personaNote: "다정한 말투" }), /하린[\s\S]*다정한 말투/);
  assert.match(read("lib/influencer-engine.ts"), /identityBlock\(config\)/);
  assert.match(read("lib/gemini.ts"), /personaCaptionLine\(config\)/);
});

test("연결: 권한, 좌측 메뉴, 팝업 없음, 캡션 입력 상한", () => {
  const route = read("app/api/library/route.ts");
  assert.equal((route.match(/await checkProgramAccessApi\(\)/g) ?? []).length, 3);
  assert.match(read("components/Sidebar.tsx"), /👤 캐릭터 생성\/관리/);
  assert.equal(/fixed inset-0|\balert\(|\bconfirm\(/.test(read("components/LibraryView.tsx")), false);
  assert.match(read("app/api/generate-caption/route.ts"), /personaNote: c\.personaNote/);
});

// ── 연결 전 결함(2026-11-25): 같은 폴더의 새 형식 파일({item}.r-{req}.json)을 구형 항목으로 세지 않는다 ──
test("S-1 구형 목록·한도는 {uuid}.json만 — 새 형식 파일 60개가 있어도 구형 항목이 잘리지 않고 새 등록도 막히지 않음", async () => {
  const t = fake();
  await saveLibrary(t.deps(), { kind: "place", name: "카페", note: "창가" });
  const dir = `${U}/library`;
  for (let i = 0; i < 60; i += 1) {
    const item = `cccccccc-0000-4000-8000-${String(i).padStart(12, "0")}`;
    t.files.set(`${dir}/${item}.r-dddddddd-0000-4000-8000-000000000001.json`, Buffer.from("{}"));
  }
  const list = await listLibrary(t.deps());
  assert.deepEqual([list.status, list.body.items.map((i) => i.name)], [200, ["카페"]]);
  const s = await saveLibrary(t.deps(), { kind: "prompt", name: "아침", note: "커피" });
  assert.equal(s.status, 200);
});

// ── 구형 목록·한도 페이지(Master msg_c8f1e076fd79 · Mac msg_05ae4097f07c) ──
const verFile = (i) => `${U}/library/00000000-0000-4000-8000-${String(i).padStart(12, "0")}.r-dddddddd-0000-4000-8000-000000000001.json`;

test("P-1 앞쪽 버전 파일 1,200개 + 구형 49개: 목록에 49개 모두, 50번째 등록 허용·51번째 거절", async () => {
  const t = fake();
  for (let i = 0; i < 1200; i += 1) t.files.set(verFile(i), Buffer.from("{}"));
  for (let i = 0; i < 49; i += 1) { const id_ = id(1000 + i); t.files.set(`${U}/library/${id_}.json`, Buffer.from(JSON.stringify({ kind: "place", name: `공간${i}`, note: "x", look: {}, id: id_, updatedAt: i }))); }
  const list = await listLibrary(t.deps());
  assert.deepEqual([list.status, list.body.items.length], [200, 49]);
  assert.equal((await saveLibrary(t.deps(), { kind: "place", name: "50번째", note: "x" })).status, 200);
  const before = t.files.size;
  assert.equal((await saveLibrary(t.deps(), { kind: "place", name: "51번째", note: "x" })).status, 400);
  assert.equal(t.files.size, before);
});

test("P-2 뒤쪽 페이지 오류·예외·비배열은 0건으로 치지 않음 — 목록 500, 새 등록 거절·쓰기 0", async () => {
  for (const bad of [{ data: null, error: { message: "x" } }, { data: null, error: null }, { data: { name: "x" }, error: null }, "throw"]) {
    const t = fake({ listPage: (offset) => (offset >= 1000 ? (bad === "throw" ? (() => { throw new Error("net"); })() : bad) : undefined) });
    for (let i = 0; i < 1100; i += 1) t.files.set(verFile(i), Buffer.from("{}"));
    const list = await listLibrary(t.deps()).catch(() => ({ status: "threw" }));
    assert.equal(list.status, 500, JSON.stringify(bad));
    const before = t.files.size;
    const s = await saveLibrary(t.deps(), { kind: "place", name: "새것", note: "x" }).catch(() => ({ status: "threw" }));
    assert.equal(s.status, 500, JSON.stringify(bad));
    assert.equal(t.files.size, before);
  }
});

test("P-3 페이지가 끝없이 꽉 차면(상한 초과) 불완전으로 500 — 무한 반복 0", async () => {
  let calls = 0;
  const t = fake({ listPage: (offset) => { calls += 1; return { data: Array.from({ length: 1000 }, (_, i) => ({ name: `x${offset + i}.r-a.json` })), error: null }; } });
  assert.equal((await listLibrary(t.deps())).status, 500);
  assert.ok(calls <= 100, String(calls));
});

// ── 페이지 항목 형식(Master msg_7bf9aeaea98c · Mac msg_bf244128dcc8) ──
test("R-1 뒤쪽 페이지에 이름 없는·이름이 문자열 아닌·빈 이름·비객체 항목이 섞이면 페이지 전체 불완전 — 목록 500, 신규 500·쓰기 0", async () => {
  for (const bad of [null, {}, { name: 5 }, { name: "" }, "x.json", [1]]) {
    const t = fake({ listPage: (offset) => (offset >= 1000 ? { data: [{ name: `${id(9)}.json` }, bad], error: null } : undefined) });
    for (let i = 0; i < 1000; i += 1) t.files.set(verFile(i), Buffer.from("{}"));
    assert.equal((await listLibrary(t.deps())).status, 500, JSON.stringify(bad));
    const before = t.files.size;
    assert.equal((await saveLibrary(t.deps(), { kind: "place", name: "새것", note: "x" })).status, 500, JSON.stringify(bad));
    assert.equal(t.files.size, before);
  }
});

test("R-2 정상 폴더 항목(id·metadata null)과 신형 파일은 그대로 — 구형 49 + 폴더 항목이면 50번째 허용·51번째 거절", async () => {
  const t = fake();
  for (let i = 0; i < 1200; i += 1) t.files.set(verFile(i), Buffer.from("{}"));
  for (let i = 0; i < 49; i += 1) {
    const id_ = id(2000 + i);
    t.files.set(`${U}/library/${id_}.json`, Buffer.from(JSON.stringify({ kind: "place", name: `공간${i}`, note: "x", look: {}, id: id_, updatedAt: i })));
  }
  const deps = t.deps();
  const real = deps.bucket.list;
  deps.bucket = { ...deps.bucket, list: async (dir, opts) => { const r = await real(dir, opts); return (opts.offset ?? 0) === 0 ? { data: [{ name: "persona", id: null, metadata: null }, ...r.data], error: null } : r; } };
  const list = await listLibrary(deps);
  assert.deepEqual([list.status, list.body.items.length], [200, 49]);
  assert.equal((await saveLibrary(deps, { kind: "place", name: "50번째", note: "x" })).status, 200);
  assert.equal((await saveLibrary(deps, { kind: "place", name: "51번째", note: "x" })).status, 400);
});
