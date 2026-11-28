// S1 미리보기 화면 그리기 — 계산은 src/lib/radar.mjs.
import { buildRadarView } from "../src/lib/radar.mjs";
import { SYNTHETIC_WATCHLIST, syntheticWatchSeries } from "../src/data/syntheticWatchlist.mjs";

const SERIES = syntheticWatchSeries();
const state = { date: "2026-11-27", onlyHits: false };
const $ = (id) => document.getElementById(id);

function h(tag, attrs = {}, ...children) {
  const n = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, v);
  for (const c of children) if (c != null) n.append(c);
  return n;
}

function shortDate(d) {
  return `${Number(d.slice(5, 7))}/${Number(d.slice(8, 10))}`;
}

function render() {
  const view = buildRadarView({ watchlist: SYNTHETIC_WATCHLIST, seriesByCode: SERIES, requestedDate: state.date });
  $("msg").textContent = view.base.message;
  $("msg").dataset.status = view.base.status;
  $("counts").textContent = view.isEmpty ? "" : `관심종목 ${view.summary.stocks}개 중 조건 충족 ${view.summary.withHits}개 · ${view.sourceNote}`;
  const list = $("list");
  list.replaceChildren();

  if (view.isEmpty) {
    list.append(h("div", { class: "empty" }, h("p", {}, view.emptyReason)));
    return;
  }
  const cards = state.onlyHits ? view.cards.filter((c) => c.metCount > 0) : view.cards;
  if (!cards.length) {
    list.append(h("div", { class: "empty" }, h("p", {}, "이 날짜에 조건을 충족한 관심종목이 없습니다.")));
    return;
  }

  const ul = h("ul", { class: "grid", "aria-label": "관심종목 카드" });
  for (const c of cards) {
    const li = h("li", { class: "card", "aria-label": `${c.name} ${c.code}, ${c.statusText}` });
    li.append(h("h2", {}, c.name, " ", h("span", { class: "code" }, `${c.code} · 합성`)));
    li.append(h("div", { class: "price" }, h("strong", {}, c.closeText), h("span", { class: c.direction }, c.changeText)));
    if (c.status !== "ok") {
      li.append(h("p", { class: "nodata" }, c.statusText));
      ul.append(li);
      continue;
    }
    li.append(h("div", { class: "score" }, c.statusText));
    const conds = h("ul", { class: "conds" });
    for (const k of c.conditions) {
      const item = h("li", { class: "cond", "data-status": k.status });
      item.append(h("div", { class: "top" }, h("span", {}, k.name), h("span", { class: "badge" }, k.statusText)));
      item.append(h("div", { class: "obs" }, k.observedText));
      const hits = c.hits[k.id];
      if (hits) item.append(h("div", { class: "hits" }, `최근 ${view.lookback}거래일 발생: ${hits.length ? hits.map(shortDate).join(", ") : "없음"}`));
      item.append(h("details", {}, h("summary", {}, "조건식 보기"), k.formula));
      conds.append(item);
    }
    li.append(conds);
    ul.append(li);
  }
  list.append(ul);
}

$("date").value = state.date;
$("date").addEventListener("change", (e) => { if (e.target.value) { state.date = e.target.value; render(); } });
$("onlyHits").addEventListener("change", (e) => { state.onlyHits = e.target.checked; render(); });
render();
