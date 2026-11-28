import { test } from "node:test";
import assert from "node:assert/strict";
import { buildTreemapView } from "../src/lib/dashboard.mjs";
import { buildRadarView } from "../src/lib/radar.mjs";
import { syntheticMarket } from "../src/data/synthetic.mjs";
import { SYNTHETIC_WATCHLIST, syntheticWatchSeries } from "../src/data/syntheticWatchlist.mjs";
import { buildFactSheet, buildCardNewsDraft, buildBlogDraft, remakeSourceText, clip, CARD_LIMITS, validateCardDraft, buildCardNewsExport, CARDNEWS_FILE_KIND, CARDNEWS_FILE_SCHEMA_VERSION } from "../src/lib/drafts.mjs";
import { readFileSync } from "node:fs";

const MARKET = syntheticMarket({ from: "2026-11-01", to: "2026-12-04", missing: ["2026-11-20"] });
const WATCH = syntheticWatchSeries();
const SIZE = { width: 800, height: 480 };

function factsFor(date) {
  return buildFactSheet({
    kr: buildTreemapView({ market: "KR", requestedDate: date, days: MARKET.KR, ...SIZE }),
    us: buildTreemapView({ market: "US", requestedDate: date, days: MARKET.US, ...SIZE }),
    radar: buildRadarView({ watchlist: SYNTHETIC_WATCHLIST, seriesByCode: WATCH, requestedDate: date }),
  });
}

/** 글 속 숫자 덩어리(부호·소수점·%·쉼표 포함) */
const NUM_RE = /[+−-]?\d[\d,.]*%?/g;
function numbersIn(value, skipKeys = new Set()) {
  const out = new Set();
  const walk = (v, key) => {
    if (skipKeys.has(key)) return;
    if (typeof v === "string") for (const m of v.match(NUM_RE) ?? []) out.add(m.replace(/[.,]$/, ""));
    else if (Array.isArray(v)) v.forEach((x) => walk(x));
    else if (v && typeof v === "object") for (const [k, x] of Object.entries(v)) walk(x, k);
  };
  walk(value);
  return out;
}

test("사실 묶음: 기준일·출처·합성 표시가 있다", () => {
  const f = factsFor("2026-11-27");
  assert.equal(f.kind, "stock-daily-facts");
  assert.equal(f.baseDate, "2026-11-27");
  assert.equal(f.baseDateLabel, "2026년 11월 27일(금)");
  assert.equal(f.synthetic, true);
  assert.match(f.sourceLabel, /합성 데이터/);
  assert.equal(f.kr.available, true);
  assert.equal(f.radar.available, true);
});

test("카드뉴스: 첫 장에 기준일·합성 표시, 마지막 장에 안내, 장 수·글자 수·목록 개수 제한", () => {
  const f = factsFor("2026-11-27");
  const r = buildCardNewsDraft(f);
  assert.equal(r.ok, true, JSON.stringify(r.guard.hits));
  const pages = r.draft.pages;
  assert.ok(pages.length <= CARD_LIMITS.pages);
  assert.match(pages[0].headline, /2026년 11월 27일\(금\)/);
  assert.match(pages[0].sub, /합성 데이터/);
  assert.match(pages.at(-1).sub, /투자 권유가 아닙니다/);
  for (const p of pages) {
    assert.ok(p.headline.length <= CARD_LIMITS.headline);
    assert.ok(p.sub.length <= CARD_LIMITS.sub);
    if (p.layout === "list") {
      assert.ok(p.points.length >= 2 && p.points.length <= 4, `${p.headline} 항목 ${p.points.length}개`);
      for (const pt of p.points) assert.ok(pt.title.length <= CARD_LIMITS.pointTitle && pt.desc.length <= CARD_LIMITS.pointDesc);
    }
    if (p.layout === "number") assert.ok(p.number.value.length <= CARD_LIMITS.numberValue);
  }
  assert.ok(r.draft.caption.hashtags.length <= CARD_LIMITS.hashtags);
  for (const t of r.draft.caption.hashtags) assert.match(t, /^#\S+$/);
});

test("초안에 사실 묶음에 없는 숫자가 새로 들어가지 않는다(카드뉴스·블로그, 여러 날짜)", () => {
  for (const date of ["2026-11-27", "2026-11-28", "2026-11-20", "2026-11-13", "2026-11-03"]) {
    const f = factsFor(date);
    const allowed = numbersIn(f);
    const card = buildCardNewsDraft(f);
    const blog = buildBlogDraft(f);
    for (const [name, d] of [["card", card.draft], ["blog", blog.draft]]) {
      if (!d) continue;
      for (const n of numbersIn(d, new Set(["id"]))) assert.ok(allowed.has(n), `${date} ${name}: 「${n}」은 사실 묶음에 없음`);
    }
  }
});

test("국내 업종 자료가 빠진 날: 빈 자료 카드를 넣고 다른 날 값을 쓰지 않는다", () => {
  const f = factsFor("2026-11-20"); // 합성 자료에서 일부러 뺀 날(레이더 자료는 있음)
  assert.equal(f.kr.available, false);
  const card = buildCardNewsDraft(f);
  assert.ok(card.draft.pages.some((p) => p.headline === "국내 업종 자료 없음"));
  const blog = buildBlogDraft(f);
  assert.match(blog.draft.markdown, /자료가 아직 없습니다/);
});

test("모든 자료가 없으면 초안을 만들지 않는다", () => {
  const empty = buildFactSheet({ kr: undefined, us: undefined, radar: undefined });
  assert.equal(empty.baseDate, null);
  for (const r of [buildCardNewsDraft(empty), buildBlogDraft(empty)]) {
    assert.equal(r.ok, false);
    assert.equal(r.draft, null);
    assert.match(r.reason, /기준일 자료가 없어/);
  }
});

test("권유 표현이 섞인 자료는 내보내지 않는다(ok=false, 위치 표시)", () => {
  const f = factsFor("2026-11-27");
  f.kr.topUp = [{ name: "급등 예정 업종", changeText: "▲ +1.00%" }, ...f.kr.topUp.slice(1)];
  const r = buildCardNewsDraft(f);
  assert.equal(r.ok, false);
  assert.ok(r.guard.hits.some((h) => h.phrase === "급등 예정"));
  const b = buildBlogDraft(f);
  assert.equal(b.ok, false);
});

test("블로그: 기준과 출처 → 국내 → 미국 → 관심종목 → 참고 순서, 안내 문구 포함", () => {
  const b = buildBlogDraft(factsFor("2026-11-27"));
  assert.equal(b.ok, true);
  assert.deepEqual(b.draft.sections.map((s) => s.heading), ["기준과 출처", "국내 업종 흐름", "미국 섹터 흐름", "관심종목 조건", "참고"]);
  assert.match(b.draft.markdown, /^# 2026년 11월 27일\(금\)/);
  assert.match(b.draft.plainText, /투자 권유가 아닙니다/);
});

test("카드뉴스 원문 붙여넣기용 글은 12,000자 이하", () => {
  const t = remakeSourceText(buildBlogDraft(factsFor("2026-11-27")));
  assert.ok(t.length > 0 && t.length <= CARD_LIMITS.remakeText);
  assert.equal(remakeSourceText({ ok: false, draft: null }), "");
});

test("캡션 한도 상수가 카드뉴스 앱 값과 같다", () => {
  assert.equal(CARD_LIMITS.captionHook, 200);
  assert.equal(CARD_LIMITS.captionBody, 1500);
  assert.equal(CARD_LIMITS.captionCta, 300);
  assert.equal(CARD_LIMITS.captionFull, 2500);
  assert.equal(CARD_LIMITS.minPages, 4);
  assert.equal(CARD_LIMITS.minPoints, 2);
});

test("실제 초안은 여러 날짜에서 카드뉴스 규칙 검사를 통과한다", () => {
  for (const date of ["2026-11-27", "2026-11-28", "2026-11-20", "2026-11-13", "2026-11-03"]) {
    const r = buildCardNewsDraft(factsFor(date));
    assert.equal(r.limits.ok, true, `${date}: ${r.limits.errors.join(", ")}`);
    assert.equal(r.ok, true);
  }
});

/** 규칙 경계 시험용 최소 초안(합성) */
function baseDraft() {
  const page = (i) => ({ id: `p${i}`, layout: "background", headline: "제목", sub: "" });
  return {
    title: "합성 초안",
    pages: [page(1), page(2), page(3), page(4)],
    caption: { headlineHook: "도입", body: "본문", cta: "안내", hashtags: ["#주식시황"], fullCaption: "전체" },
  };
}

test("캡션: 한도와 같으면 통과, 1자 넘으면 막음(자르지 않음)", () => {
  for (const [field, max] of [["headlineHook", 200], ["body", 1500], ["cta", 300], ["fullCaption", 2500]]) {
    const ok = baseDraft();
    ok.caption[field] = "가".repeat(max);
    assert.equal(validateCardDraft(ok).ok, true, `${field} = ${max}`);
    const bad = baseDraft();
    bad.caption[field] = "가".repeat(max + 1);
    const r = validateCardDraft(bad);
    assert.equal(r.ok, false, `${field} = ${max + 1}`);
    assert.equal(bad.caption[field].length, max + 1, "검사가 값을 잘라 바꾸지 않음");
  }
});

test("해시태그: 35개 통과·36개 막음, # 없거나 공백 있으면 막음", () => {
  const ok = baseDraft();
  ok.caption.hashtags = Array.from({ length: 35 }, (_, i) => `#태그${i}`);
  assert.equal(validateCardDraft(ok).ok, true);
  const many = baseDraft();
  many.caption.hashtags = Array.from({ length: 36 }, (_, i) => `#태그${i}`);
  assert.equal(validateCardDraft(many).ok, false);
  for (const t of ["태그", "#두 단어", "#", 3]) {
    const bad = baseDraft();
    bad.caption.hashtags = [t];
    assert.equal(validateCardDraft(bad).ok, false, `태그 ${String(t)}`);
  }
});

test("장 수: 4~10장만 통과, 3장·11장은 막음(보충·자르기 없음)", () => {
  const three = baseDraft();
  three.pages = three.pages.slice(0, 3);
  assert.equal(validateCardDraft(three).ok, false);
  const ten = baseDraft();
  ten.pages = Array.from({ length: 10 }, (_, i) => ({ id: `p${i}`, layout: "background", headline: "제목", sub: "" }));
  assert.equal(validateCardDraft(ten).ok, true);
  const eleven = baseDraft();
  eleven.pages = Array.from({ length: 11 }, (_, i) => ({ id: `p${i}`, layout: "background", headline: "제목", sub: "" }));
  const r = validateCardDraft(eleven);
  assert.equal(r.ok, false);
  assert.equal(eleven.pages.length, 11);
});

test("목록 2~4개만, 1개·5개는 막음, 비교형은 막음, 큰 숫자 16자 경계", () => {
  const list = (n) => ({ id: "x", layout: "list", headline: "목록", sub: "", points: Array.from({ length: n }, (_, i) => ({ title: `항목${i}`, desc: "설명" })) });
  for (const [n, ok] of [[1, false], [2, true], [4, true], [5, false]]) {
    const d = baseDraft();
    d.pages[1] = list(n);
    assert.equal(validateCardDraft(d).ok, ok, `목록 ${n}개`);
  }
  const vs = baseDraft();
  vs.pages[1] = { id: "v", layout: "vs", headline: "비교", sub: "", points: [{ title: "a", desc: "b" }, { title: "c", desc: "d" }] };
  assert.equal(validateCardDraft(vs).ok, false);
  const num = baseDraft();
  num.pages[1] = { id: "n", layout: "number", headline: "숫자", sub: "", number: { value: "1".repeat(16), label: "설명" } };
  assert.equal(validateCardDraft(num).ok, true);
  num.pages[1].number.value = "1".repeat(17);
  assert.equal(validateCardDraft(num).ok, false);
});

test("규칙을 넘는 초안은 ok=false와 이유를 돌려준다", () => {
  const f = factsFor("2026-11-27");
  f.disclaimer = "가".repeat(1600); // 캡션 본문이 1,500자를 넘게 만듦(권유 표현 없음)
  const r = buildCardNewsDraft(f);
  assert.equal(r.guard.ok, true);
  assert.equal(r.limits.ok, false);
  assert.equal(r.ok, false);
  assert.match(r.reason, /카드뉴스 규칙을 넘어/);
});

test("파일 내보내기: 종류·버전·기준일·출처·합성 표시, 회원 식별자 없는 파일 이름", () => {
  const f = factsFor("2026-11-27");
  const ex = buildCardNewsExport(buildCardNewsDraft(f), f);
  assert.equal(ex.ok, true);
  assert.equal(ex.filename, "stock-cardnews-2026-11-27-synthetic.json");
  assert.match(ex.filename, /^stock-cardnews-\d{4}-\d{2}-\d{2}(-synthetic)?\.json$/);
  assert.equal(ex.mimeType, "application/json;charset=utf-8");
  const file = JSON.parse(ex.text);
  assert.equal(file.kind, CARDNEWS_FILE_KIND);
  assert.equal(file.schemaVersion, CARDNEWS_FILE_SCHEMA_VERSION);
  assert.equal(file.baseDate, "2026-11-27");
  assert.equal(file.synthetic, true);
  assert.match(file.sourceLabel, /합성 데이터/);
  assert.equal(file.disclaimer, f.disclaimer);
  assert.ok(ex.text.endsWith("}\n"));
  assert.notEqual(ex.text.charCodeAt(0), 0xfeff, "BOM 없음");
});

test("파일 내보내기: 문구·숫자·장 수가 초안과 그대로(장 id만 빠짐)", () => {
  for (const date of ["2026-11-27", "2026-11-20", "2026-11-03"]) {
    const f = factsFor(date);
    const card = buildCardNewsDraft(f);
    const file = JSON.parse(buildCardNewsExport(card, f).text);
    assert.equal(file.draft.pages.length, card.draft.pages.length, date);
    assert.equal(file.draft.title, card.draft.title);
    card.draft.pages.forEach((p, i) => {
      const { id, ...rest } = p;
      const expected = { layout: rest.layout, headline: rest.headline, sub: rest.sub ?? "" };
      if (rest.layout === "list") expected.points = rest.points;
      if (rest.layout === "number") expected.number = rest.number;
      assert.deepEqual(file.draft.pages[i], expected, `${date} ${i + 1}장`);
    });
    assert.deepEqual(file.draft.caption, card.draft.caption);
    // 사실 묶음에 없는 숫자가 파일에 새로 생기지 않음
    const allowed = numbersIn(f);
    for (const n of numbersIn(file.draft)) assert.ok(allowed.has(n), `${date}: 「${n}」`);
  }
});

test("파일 내보내기: ok=false 초안·기준일 없음이면 파일을 만들지 않음", () => {
  const f = factsFor("2026-11-27");
  const card = buildCardNewsDraft(f);
  const refused = buildCardNewsExport({ ...card, ok: false, reason: "권유 표현이 있어 내보내지 않습니다." }, f);
  assert.equal(refused.ok, false);
  assert.equal(refused.text, undefined);
  assert.equal(buildCardNewsExport(null, f).ok, false);
  assert.equal(buildCardNewsExport(card, { ...f, baseDate: null }).ok, false);
  // ok=true로 꾸며도 내보내기 직전 재검사에서 막힘
  const tampered = { ...card, draft: { ...card.draft, title: "오늘의 추천 종목" } };
  assert.equal(buildCardNewsExport(tampered, f).ok, false);
  const tooFew = { ...card, draft: { ...card.draft, pages: card.draft.pages.slice(0, 3) } };
  assert.equal(buildCardNewsExport(tooFew, f).ok, false);
});

test("저장소의 합성 견본 파일이 지금 코드로 만든 결과와 같다(구조 문서 v1 기준)", () => {
  const f = factsFor("2026-11-27");
  const ex = buildCardNewsExport(buildCardNewsDraft(f), f);
  const sample = readFileSync(new URL("../docs/samples/stock-cardnews-2026-11-27-synthetic.json", import.meta.url), "utf8");
  assert.equal(sample, ex.text);
});

test("자르기는 단어 경계에서(숫자를 반으로 끊지 않음)", () => {
  assert.equal(clip("짧은 글", 10), "짧은 글");
  const cut = clip("반도체 업종 +12.34% 상승 마감 소식 정리", 14);
  assert.ok(cut.length <= 14);
  assert.equal(cut, "반도체 업종…"); // 「+12.34」처럼 %만 떨어진 새 숫자를 만들지 않음
  assert.equal(clip("+12.34% 상승", 9), "+12.34%…");
});
