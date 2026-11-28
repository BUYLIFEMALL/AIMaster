import { test } from "node:test";
import assert from "node:assert/strict";
import { buildTreemapView } from "../src/lib/dashboard.mjs";
import { buildRadarView } from "../src/lib/radar.mjs";
import { syntheticMarket } from "../src/data/synthetic.mjs";
import { SYNTHETIC_WATCHLIST, syntheticWatchSeries } from "../src/data/syntheticWatchlist.mjs";
import { buildFactSheet, buildCardNewsDraft, buildBlogDraft, remakeSourceText, clip, CARD_LIMITS } from "../src/lib/drafts.mjs";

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

test("자르기는 단어 경계에서(숫자를 반으로 끊지 않음)", () => {
  assert.equal(clip("짧은 글", 10), "짧은 글");
  const cut = clip("반도체 업종 +12.34% 상승 마감 소식 정리", 14);
  assert.ok(cut.length <= 14);
  assert.equal(cut, "반도체 업종…"); // 「+12.34」처럼 %만 떨어진 새 숫자를 만들지 않음
  assert.equal(clip("+12.34% 상승", 9), "+12.34%…");
});
