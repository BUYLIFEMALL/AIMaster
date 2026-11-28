// S4 미리보기 — S3·S1 화면 모델 → 사실 묶음 → 카드뉴스·블로그 초안. 복사만 하고 어디에도 보내지 않는다.
import { buildTreemapView } from "../src/lib/dashboard.mjs";
import { buildRadarView } from "../src/lib/radar.mjs";
import { syntheticMarket } from "../src/data/synthetic.mjs";
import { SYNTHETIC_WATCHLIST, syntheticWatchSeries } from "../src/data/syntheticWatchlist.mjs";
import { buildFactSheet, buildCardNewsDraft, buildBlogDraft, buildCardNewsExport } from "../src/lib/drafts.mjs";

const MARKET = syntheticMarket({ from: "2026-11-01", to: "2026-12-04", missing: ["2026-11-20"] });
const WATCH = syntheticWatchSeries();
const state = { date: "2026-11-27" };
let latest = { card: null, blog: null, exported: null };
const $ = (id) => document.getElementById(id);

function h(tag, attrs = {}, ...children) {
  const n = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, v);
  for (const c of children) if (c != null) n.append(c);
  return n;
}

function guardBox(result) {
  if (!result.draft) return h("div", { class: "guard bad", role: "status" }, result.reason);
  if (result.ok) return h("div", { class: "guard ok", role: "status" }, "표현 검사 통과 — 권유·판단 표현 없음");
  return h("div", { class: "guard bad", role: "alert" }, `${result.reason} ${result.guard.hits.map((x) => `「${x.phrase}」(${x.path})`).join(", ")}`);
}

function render() {
  const size = { width: 800, height: 480 };
  const kr = buildTreemapView({ market: "KR", requestedDate: state.date, days: MARKET.KR, ...size });
  const us = buildTreemapView({ market: "US", requestedDate: state.date, days: MARKET.US, ...size });
  const radar = buildRadarView({ watchlist: SYNTHETIC_WATCHLIST, seriesByCode: WATCH, requestedDate: state.date });
  const facts = buildFactSheet({ kr, us, radar });
  const card = buildCardNewsDraft(facts);
  const blog = buildBlogDraft(facts);
  const exported = buildCardNewsExport(card, facts);
  latest = { card, blog, exported };
  const saveBtn = $("saveFile");
  saveBtn.disabled = !exported.ok;
  saveBtn.setAttribute("aria-disabled", String(!exported.ok));
  $("saveNote").textContent = exported.ok
    ? `파일 이름: ${exported.filename} · 이 PC에만 저장됩니다(서버로 보내지 않음). 카드뉴스 앱의 「주식 초안 파일 가져오기」에서 이 파일을 고르면 됩니다.`
    : `파일을 만들 수 없습니다: ${exported.reason}`;

  $("base").textContent = kr.base.message;
  $("facts").textContent = JSON.stringify(facts, null, 2);
  $("cardGuard").replaceChildren(guardBox(card));
  $("blogGuard").replaceChildren(guardBox(blog));

  const cards = $("cards");
  cards.replaceChildren();
  if (card.draft) {
    card.draft.pages.forEach((p, i) => {
      const li = h("li", { class: "card", "aria-label": `${i + 1}장: ${p.headline}` }, h("span", { class: "no" }, `${i + 1} / ${card.draft.pages.length}`));
      if (p.layout === "number" && p.number) li.append(h("span", { class: "big" }, p.number.value), h("span", { class: "sub" }, p.number.label));
      li.append(h("span", { class: "hl" }, p.headline));
      if (p.sub) li.append(h("span", { class: "sub" }, p.sub));
      if (p.points?.length) {
        const ol = h("ol");
        for (const pt of p.points) ol.append(h("li", {}, h("b", {}, pt.title), pt.desc));
        li.append(ol);
      }
      cards.append(li);
    });
    $("caption").textContent = card.draft.caption.fullCaption;
  } else {
    cards.append(h("li", { class: "empty" }, card.reason));
    $("caption").textContent = "";
  }
  $("blog").textContent = blog.draft ? blog.draft.markdown : blog.reason;
}

async function copy(text, btn) {
  const before = btn.textContent;
  try {
    await navigator.clipboard.writeText(text);
    btn.textContent = "복사했습니다";
  } catch {
    btn.textContent = "복사하지 못했습니다(브라우저 권한)";
  }
  setTimeout(() => (btn.textContent = before), 1500);
}
const okText = (r, pick) => (r?.ok && r.draft ? pick(r) : "");
$("copyCaption").addEventListener("click", (e) => copy(okText(latest.card, (r) => r.draft.caption.fullCaption), e.currentTarget));
// 파일 저장 — 브라우저 안에서만 만들고 내려받는다(서버 요청 없음). ok=false면 버튼이 꺼져 있고, 눌려도 아무것도 만들지 않는다.
$("saveFile").addEventListener("click", () => {
  const ex = latest.exported;
  if (!ex?.ok) return;
  const url = URL.createObjectURL(new Blob([ex.text], { type: ex.mimeType }));
  const a = document.createElement("a");
  a.href = url;
  a.download = ex.filename;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  $("saveNote").textContent = `저장했습니다: ${ex.filename} · 다 쓰면 이 파일은 지워도 됩니다.`;
});
$("copyMd").addEventListener("click", (e) => copy(okText(latest.blog, (r) => r.draft.markdown), e.currentTarget));
$("copyPlain").addEventListener("click", (e) => copy(okText(latest.blog, (r) => r.draft.plainText), e.currentTarget));
$("date").value = state.date;
$("date").addEventListener("change", (e) => { if (e.target.value) { state.date = e.target.value; render(); } });
render();
