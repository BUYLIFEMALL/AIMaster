// 주식 카드뉴스 초안 파일 가져오기(STOCK-S4-IMPORT-FILE, 2026-11-28, CC-SNS-01) — 받는 쪽 엄격 검사·원문 보존·서버 재검사 연결
// 실행: node --import tsx --experimental-test-module-mocks --test tests/cardnews/stockDraftImport.test.mjs (저장 API를 가짜 로그인·가짜 DB로 돌림)
// 입력: 보내는 쪽 stock-market-dashboard 8952d4812/70e4c0bbd 구조 v1 + 합성 견본(SHA-256 fe33da2c…7e0). 실제 회원·게시·DB 없음.
import test, { mock } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createHash } from "node:crypto";
import {
  STOCK_BANNED_PHRASES, STOCK_GUARD_SOURCE, STOCK_DRAFT_MAX_BYTES,
  isStockDraftFile, parseStockDraftFile, prepareStockDraftImport,
} from "../../src/lib/cardnews/stockDraftImport.ts";

const here = (p) => new URL(p, import.meta.url);
const SAMPLE_BYTES = readFileSync(here("../fixtures/stock-cardnews-2026-11-27-synthetic.json"));
const SAMPLE_TEXT = SAMPLE_BYTES.toString("utf8");
const sample = () => JSON.parse(SAMPLE_TEXT);
const CTX = { supabaseUrl: "https://example.supabase.co", userId: "aaaaaaaa-1111-4222-8333-444455556666" };
const prep = (raw, extra = {}) => prepareStockDraftImport(raw, { ...CTX, byteLength: Buffer.byteLength(JSON.stringify(raw)), ...extra });
const expectReject = (raw, re, extra) => {
  const r = prep(raw, extra);
  assert.equal(r.ok, false, "거부돼야 함");
  if (re) assert.match(r.error, re);
  return r;
};
const read = (p) => readFileSync(here(`../../${p}`), "utf8");

test("견본 사본은 보내는 쪽 고정 견본과 바이트가 같다", () => {
  assert.equal(createHash("sha256").update(SAMPLE_BYTES).digest("hex"), "fe33da2cdf76cf20736219ef2f7c6b72961d9cb1793ae19a03818bbcbc1947e0");
  assert.equal(SAMPLE_BYTES.length, 4447);
});

test("권유 표현 사본은 보내는 쪽 draftGuard 원본과 같다(고정 지문)", async () => {
  const src = readFileSync(here("../../../stock-market-dashboard/src/lib/draftGuard.mjs"));
  const blob = createHash("sha1").update(Buffer.concat([Buffer.from(`blob ${src.length}\0`), src])).digest("hex");
  assert.equal(blob, STOCK_GUARD_SOURCE.blob, "원본이 바뀌었으면 사본·지문을 함께 갱신");
  const { BANNED_PHRASES } = await import(here("../../../stock-market-dashboard/src/lib/draftGuard.mjs").href);
  assert.deepEqual([...STOCK_BANNED_PHRASES], [...BANNED_PHRASES]);
});

test("견본: 통과하고 제목·장·캡션이 원문 그대로 저장 데이터에 들어간다(수치 포함)", () => {
  const raw = sample();
  assert.equal(isStockDraftFile(raw), true);
  const r = prep(raw);
  assert.equal(r.ok, true, r.error);
  const d = raw.draft;
  assert.equal(r.data.title, d.title);
  assert.equal(r.data.pages.length, 7);
  r.data.pages.forEach((p, i) => {
    const s = d.pages[i];
    assert.equal(p.headline, s.headline);
    assert.equal(p.sub, s.sub);
    if (s.layout === "background") assert.equal(p.layout, undefined);
    else assert.equal(p.layout, s.layout);
    if (s.points) assert.deepEqual(p.points, s.points);
    if (s.number) assert.deepEqual(p.number, s.number);
    assert.equal(p.imageUrl, undefined);
  });
  assert.deepEqual(r.data.caption, d.caption);
  // 원문 수치·기호 그대로(유니코드 마이너스 −, 분수 표기)
  assert.equal(r.data.pages[1].number.value, "10/14");
  assert.equal(r.data.pages[3].points[0].desc, "▼ −1.45%");
  assert.equal(r.data.plan.pageCount, 7);
});

test("합성 표시는 내부 메타(plan.topic)에만, 게시 본문(장·캡션)에는 끼우지 않는다", () => {
  const raw = sample();
  const r = prep(raw);
  assert.equal(r.data.plan.topic, "주식 초안(합성) 2026-11-27");
  const pub = JSON.stringify({ pages: r.data.pages, caption: r.data.caption });
  assert.doesNotMatch(pub, /주식 초안\(합성\)/);
  const real = sample(); real.synthetic = false;
  assert.equal(prep(real).data.plan.topic, "주식 초안 2026-11-27");
});

test("종류·버전·JSON 형태가 다르면 거부", () => {
  expectReject({ ...sample(), kind: "other" }, /종류/);
  expectReject({ ...sample(), schemaVersion: 2 }, /버전/);
  expectReject({ ...sample(), schemaVersion: "1" }, /버전/);
  expectReject(null, /형식/);
  expectReject([], /형식/);
});

test("최상위 필수 칸 누락·형식 오류·모르는 칸이면 거부", () => {
  for (const k of ["generator", "baseDate", "baseDateLabel", "source", "sourceLabel", "synthetic", "disclaimer", "draft"]) {
    const raw = sample(); delete raw[k];
    expectReject(raw, new RegExp(k));
  }
  expectReject({ ...sample(), synthetic: "true" }, /synthetic/);
  expectReject({ ...sample(), generator: "else" }, /generator/);
  expectReject({ ...sample(), extra: 1 }, /extra/);
});

test("잘못된 날짜는 거부(형식·존재하지 않는 날)", () => {
  for (const bad of ["2026-02-30", "2026-13-01", "2026-11-27T00:00", "20261127", "2026-1-27"]) {
    expectReject({ ...sample(), baseDate: bad }, /baseDate/);
  }
  assert.equal(prep({ ...sample(), baseDate: "2024-02-29" }).ok, true, "윤년은 통과");
});

test("장 수 4~10장 밖이면 거부(자르지 않음)", () => {
  const three = sample(); three.draft.pages = three.draft.pages.slice(0, 3);
  expectReject(three, /4~10장/);
  const eleven = sample(); while (eleven.draft.pages.length < 11) eleven.draft.pages.push({ layout: "background", headline: "추가", sub: "" });
  expectReject(eleven, /4~10장/);
});

test("글자 수 제한을 넘으면 위치·글자 수를 밝혀 거부", () => {
  const cases = [
    [(r) => { r.draft.title = "가".repeat(81); }, /title.*81자/],
    [(r) => { r.draft.pages[0].headline = "가".repeat(121); }, /1번째 장.*headline.*121자/],
    [(r) => { r.draft.pages[0].sub = "가".repeat(301); }, /sub.*301자/],
    [(r) => { r.draft.pages[2].points[0].title = "가".repeat(61); }, /3번째 장.*points\[1\]\.title.*61자/],
    [(r) => { r.draft.pages[2].points[0].desc = "가".repeat(201); }, /desc.*201자/],
    [(r) => { r.draft.pages[1].number.value = "1".repeat(17); }, /number\.value.*17자/],
    [(r) => { r.draft.pages[1].number.label = "가".repeat(61); }, /number\.label.*61자/],
    [(r) => { r.draft.caption.headlineHook = "가".repeat(201); }, /headlineHook.*201자/],
    [(r) => { r.draft.caption.body = "가".repeat(1501); }, /body.*1501자/],
    [(r) => { r.draft.caption.cta = "가".repeat(301); }, /cta.*301자/],
    [(r) => { r.draft.caption.fullCaption = "가".repeat(2501); }, /fullCaption.*2501자/],
  ];
  for (const [mut, re] of cases) { const raw = sample(); mut(raw); expectReject(raw, re); }
});

test("장 모양: vs·모르는 모양 거부, list는 points 2~4개만, number는 number만", () => {
  const vs = sample(); vs.draft.pages[2].layout = "vs"; expectReject(vs, /layout/);
  const one = sample(); one.draft.pages[2].points = one.draft.pages[2].points.slice(0, 1); expectReject(one, /points.*2~4개/);
  const five = sample(); five.draft.pages[4].points.push({ title: "x", desc: "y" }); expectReject(five, /points.*2~4개/);
  const mixed = sample(); mixed.draft.pages[2].number = { value: "1", label: "x" }; expectReject(mixed, /number/);
  const mixed2 = sample(); mixed2.draft.pages[1].points = [{ title: "a", desc: "b" }, { title: "c", desc: "d" }]; expectReject(mixed2, /points/);
  const bgPts = sample(); bgPts.draft.pages[0].points = [{ title: "a", desc: "b" }, { title: "c", desc: "d" }]; expectReject(bgPts, /points/);
  const noNum = sample(); delete noNum.draft.pages[1].number; expectReject(noNum, /number/);
  const extraKey = sample(); extraKey.draft.pages[0].imageUrl = "https://x"; expectReject(extraKey, /imageUrl/);
});

test("해시태그: 35개 초과·#로 시작하지 않음·공백·빈 태그면 거부", () => {
  const many = sample(); many.draft.caption.hashtags = Array.from({ length: 36 }, (_, i) => `#t${i}`); expectReject(many, /hashtags.*35개/);
  for (const bad of ["주식", "#주 식", "#", " #주식", 7]) {
    const raw = sample(); raw.draft.caption.hashtags = ["#정상", bad]; expectReject(raw, /hashtags\[2\]/);
  }
});

test("권유 표현이 있으면 걸린 문구·위치를 밝혀 거부", () => {
  const raw = sample(); raw.draft.pages[5].points[0].desc = "지금이 기회, 매수 추천";
  const r = expectReject(raw, /권유 표현/);
  assert.match(r.error, /매수 추천|지금이 기회/);
  assert.match(r.error, /pages\[5\]\.points\[0\]\.desc/);
  const cap = sample(); cap.draft.caption.body += "\n목표가 10만원"; expectReject(cap, /목표가/);
  const ok = sample(); ok.draft.pages[0].sub = "변동성이 사라진 하루"; assert.equal(prep(ok).ok, true, "「사라진」은 권유 아님");
});

test("너무 큰 파일(UTF-8 바이트)은 검사 전에 거부", () => {
  expectReject(sample(), /너무 큽니다/, { byteLength: STOCK_DRAFT_MAX_BYTES + 1 });
  assert.equal(prep(sample(), { byteLength: STOCK_DRAFT_MAX_BYTES }).ok, true);
  // 한글 10만 자 = 30만 바이트 넘음 → 글자 수로는 작아 보여도 바이트로 거부
  const big = sample(); big.draft.caption.body = "가".repeat(100_001);
  expectReject(big, /너무 큽니다/);
});

test("저장 전 검사(sanitizeProject) 뒤 원문과 달라지면 저장 0 — 앞뒤 공백 제목·빈 제목", () => {
  const sp = sample(); sp.draft.title = " 앞 공백 제목"; expectReject(sp, /바뀌어|title/);
  const empty = sample(); empty.draft.title = ""; expectReject(empty, /title/);
});

test("서버 저장 경로 연결: 주식 파일이면 서버가 같은 검사를 다시 하고 통과한 데이터만 insert", () => {
  const route = read("src/app/api/projects/route.ts");
  assert.match(route, /import \{ isStockDraftFile, prepareStockDraftImport \} from "@\/lib\/cardnews\/stockDraftImport"/);
  assert.match(route, /isStockDraftFile\(raw\)\s*\?\s*prepareStockDraftImport\(raw, \{[^}]*byteLength: new TextEncoder\(\)\.encode\(text\)\.length/);
  assert.match(route, /: sanitizeProject\(raw, \{/);
  assert.match(route, /if \(!checked\.ok\) return NextResponse\.json\(\{ error: checked\.error \}, \{ status: 400 \}\)/);
  assert.match(route, /\.insert\(\{ user_id: userId, title: checked\.data\.title, data: checked\.data \}\)/);
  // 로그인·이용권 → 크기 → 한도 순서는 그대로, 검사가 insert보다 먼저
  const idx = (s) => route.indexOf(s);
  assert.ok(idx("authorize()") < idx("MAX_BODY) return") && idx("MAX_BODY) return") < idx("MAX_PROJECTS) {") && idx("isStockDraftFile(raw)") < idx(".insert("));
});

test("화면 연결: 회원이 고른 .json 1개만, 크기 먼저 확인, 같은 검사 후 기존 저장 API, 자동 발행 없음", () => {
  const page = read("src/app/(dashboard)/cardnews/page.tsx");
  assert.match(page, /type="file"[^>]*accept="application\/json,\.json"/);
  assert.match(page, /file\.size > STOCK_DRAFT_MAX_BYTES/);
  assert.match(page, /prepareStockDraftImport\(raw, \{/);
  assert.match(page, /fetch\("\/api\/projects", \{ method: "POST"/);
  assert.match(page, /openProject\(/);
  assert.match(page, /파일은 지워도 됩니다/);
  assert.doesNotMatch(page, /dispatch|instagram\/publish/i);
});

// ── 저장 API(POST /api/projects) 실제 처리 함수 — 가짜 로그인·가짜 DB, insert 직전 값 대조 ──
const USER = "aaaaaaaa-1111-4222-8333-444455556666";
process.env.NEXT_PUBLIC_SUPABASE_URL = "https://example.supabase.co";

const inserts = [];
let gateOk = true;
mock.module(here("../../src/lib/cardnews/apiGuard.ts").href, {
  namedExports: {
    authorize: async () => (gateOk
      ? { ok: true, auth: { user: { id: USER } } }
      : { ok: false, response: new Response(JSON.stringify({ error: "로그인이 필요합니다." }), { status: 401 }) }),
  },
});
mock.module(here("../../src/lib/cardnews/supabase/server.ts").href, {
  namedExports: {
    createClient: async () => ({
      from: () => ({
        select: () => ({ eq: async () => ({ count: 0 }) }),
        insert: (row) => {
          inserts.push(row);
          return { select: () => ({ single: async () => ({ data: { id: "proj-1", updated_at: "2026-11-28T00:00:00Z" }, error: null }) }) };
        },
      }),
    }),
  },
});
const { POST } = await import(here("../../src/app/api/projects/route.ts").href);
const post = (body) => POST(new Request("http://localhost/api/projects", { method: "POST", body }));

test("견본: 세션 회원으로 1건 insert, 제목·장·캡션이 원문 그대로", async () => {
  inserts.length = 0;
  const res = await post(SAMPLE_TEXT);
  assert.equal(res.status, 200);
  assert.equal(inserts.length, 1);
  const row = inserts[0];
  const src = JSON.parse(SAMPLE_TEXT).draft;
  assert.equal(row.user_id, USER);
  assert.equal(row.title, src.title);
  assert.equal(row.data.title, src.title);
  assert.deepEqual(row.data.caption, src.caption);
  row.data.pages.forEach((p, i) => {
    const s = src.pages[i];
    assert.equal(p.headline, s.headline);
    assert.equal(p.sub, s.sub);
    assert.equal(p.layout ?? "background", s.layout);
    assert.deepEqual(p.points ?? null, s.points ?? null);
    assert.deepEqual(p.number ?? null, s.number ?? null);
  });
  assert.equal(row.data.plan.topic, "주식 초안(합성) 2026-11-27");
});

test("서버 재검사: 브라우저를 거치지 않은 위반 파일은 400·insert 0(자르지 않음)", async () => {
  const bad = [
    (r) => { r.draft.pages[0].headline = "가".repeat(121); },
    (r) => { r.draft.pages[2].layout = "vs"; },
    (r) => { r.draft.caption.body += " 매수 추천"; },
    (r) => { r.baseDate = "2026-02-30"; },
    (r) => { r.draft.title = " 앞 공백"; },
    (r) => { r.draft.pages = r.draft.pages.slice(0, 3); },
  ];
  for (const mut of bad) {
    inserts.length = 0;
    const raw = JSON.parse(SAMPLE_TEXT); mut(raw);
    const res = await post(JSON.stringify(raw));
    assert.equal(res.status, 400);
    assert.ok((await res.json()).error);
    assert.equal(inserts.length, 0);
  }
});

test("과대 UTF-8: 글자 수는 작아도 바이트가 크면 insert 0", async () => {
  inserts.length = 0;
  const raw = JSON.parse(SAMPLE_TEXT); raw.draft.caption.body = "가".repeat(100_001);
  const res = await post(JSON.stringify(raw));
  assert.ok(res.status === 400 || res.status === 413);
  assert.equal(inserts.length, 0);
});

test("로그인·이용권 없으면 기존 경계 그대로 insert 0", async () => {
  inserts.length = 0; gateOk = false;
  const res = await post(SAMPLE_TEXT);
  gateOk = true;
  assert.equal(res.status, 401);
  assert.equal(inserts.length, 0);
});
