// 미리보기 화면 그리기 — 계산은 src/lib/dashboard.mjs, 여기는 DOM 그리기만.
import { buildTreemapView } from "../src/lib/dashboard.mjs";
import { syntheticMarket } from "../src/data/synthetic.mjs";

// 합성 자료: 11월 전체 + 12월 초. 11-20은 「수집 실패」처럼 비워 빈 상태를 확인할 수 있게 한다.
const DATA = syntheticMarket({ from: "2026-11-01", to: "2026-12-04", missing: ["2026-11-20"] });
const SVG_NS = "http://www.w3.org/2000/svg";

const state = { market: "KR", date: "2026-11-27", table: false };
const $ = (id) => document.getElementById(id);

function el(tag, attrs = {}, text) {
  const n = tag === "svg" || tag === "g" || tag === "rect" || tag === "text" || tag === "title" ? document.createElementNS(SVG_NS, tag) : document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, v);
  if (text != null) n.textContent = text;
  return n;
}

function render() {
  const panel = $("panel");
  const width = Math.max(300, Math.round(panel.clientWidth - 16));
  const height = Math.round(Math.max(300, Math.min(640, width * 0.58)));
  const view = buildTreemapView({ market: state.market, requestedDate: state.date, days: DATA[state.market], width, height });

  $("msg").textContent = view.base.message;
  $("msg").dataset.status = view.base.status;
  $("counts").innerHTML = view.isEmpty
    ? ""
    : `상승 <span class="u">${view.summary.up}</span> · 하락 <span class="d">${view.summary.down}</span> · 보합 ${view.summary.flat} / ${view.summary.total}개 ${view.title}`;
  panel.setAttribute("aria-labelledby", `tab-${state.market}`);
  panel.replaceChildren();

  if (view.isEmpty) {
    const box = el("div", { class: "empty" });
    box.append(el("p", {}, view.base.message), el("p", {}, "다른 날짜를 골라 보세요. 자료가 없는 날에 다른 날 자료를 대신 보여 주지 않습니다."));
    panel.append(box);
    return;
  }

  if (state.table) {
    const t = el("table");
    t.append(el("caption", { class: "sr" }, `${view.title} 등락 표 (${view.base.message})`));
    const head = el("tr");
    head.append(el("th", { scope: "col" }, "업종"), el("th", { scope: "col", class: "num" }, "등락률"), el("th", { scope: "col", class: "num" }, "비중"));
    const thead = el("thead");
    thead.append(head);
    t.append(thead);
    const body = el("tbody");
    for (const r of view.rows) {
      const tr = el("tr");
      tr.append(el("td", {}, r.name), el("td", { class: `num ${r.direction}` }, r.changeText), el("td", { class: "num" }, `${r.sharePct.toFixed(1)}%`));
      body.append(tr);
    }
    t.append(body);
    panel.append(t);
    return;
  }

  const svg = el("svg", { viewBox: `0 0 ${width} ${height}`, role: "list", "aria-label": `${view.title} 트리맵, ${view.base.message}` });
  const tip = el("div", { class: "tip", hidden: "" });
  for (const t of view.tiles) {
    const g = el("g", { class: "tile", role: "listitem", tabindex: "0", "aria-label": t.ariaLabel });
    g.append(el("rect", { x: t.x, y: t.y, width: Math.max(0, t.w), height: Math.max(0, t.h), fill: t.fill, rx: 4 }));
    if (t.showLabel) {
      const size = Math.max(12, Math.min(22, Math.min(t.w / 7, t.h / 3.2)));
      const cx = t.x + t.w / 2;
      const cy = t.y + t.h / 2;
      g.append(el("text", { x: cx, y: cy - size * 0.2, "text-anchor": "middle", fill: t.textColor, "font-size": size }, t.name));
      g.append(el("text", { x: cx, y: cy + size * 1.05, "text-anchor": "middle", fill: t.textColor, "font-size": size * 0.85 }, t.changeText));
    }
    const show = () => {
      tip.hidden = false;
      tip.textContent = `${t.name}  ${t.changeText}  · 비중 ${t.sharePct.toFixed(1)}%`;
      const k = panel.clientWidth / width;
      tip.style.left = `${8 + (t.x + t.w / 2) * k}px`;
      tip.style.top = `${8 + t.y * k}px`;
    };
    g.addEventListener("mouseenter", show);
    g.addEventListener("focus", show);
    g.addEventListener("mouseleave", () => (tip.hidden = true));
    g.addEventListener("blur", () => (tip.hidden = true));
    svg.append(g);
  }
  panel.append(svg, tip);
}

for (const b of document.querySelectorAll(".tabs button")) {
  b.addEventListener("click", () => {
    state.market = b.dataset.market;
    for (const x of document.querySelectorAll(".tabs button")) x.setAttribute("aria-selected", String(x === b));
    render();
  });
}
$("date").value = state.date;
$("date").addEventListener("change", (e) => {
  if (e.target.value) { state.date = e.target.value; render(); }
});
$("toggle").addEventListener("click", (e) => {
  state.table = !state.table;
  e.target.setAttribute("aria-pressed", String(state.table));
  e.target.textContent = state.table ? "트리맵으로 보기" : "표로 보기";
  render();
});
let resizeTimer;
addEventListener("resize", () => { clearTimeout(resizeTimer); resizeTimer = setTimeout(render, 120); });
render();
