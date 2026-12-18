// © BUYLIFE (buylife.xyz). AI Class 1안(에디토리얼 화이트 + 틸) 좌측 고정 메뉴 — class-workflows/components/workflows/workflow-shell.tsx와
// app/globals.css(aim-*)의 구성·색·크기·동작을 정적 화면에 옮긴 것(2026-12-17 주인님 지시 «좌측 메뉴로, 다른 AI Class 프로그램 참고»).
// port-original.mjs 마지막 단계에서 content/app.html·follow.html에 적용하고 public/aim-shell.js를 쓴다.

const CLASS_URL = "https://www.buylife.xyz/class";
const OTHERS = [
  { label: "AI Class 전체 목록", href: CLASS_URL, back: true },
  { label: "영상 편집 사전", href: "https://class-video-order.buylife.xyz/" },
  { label: "모션 요청 사전", href: "https://class-video-order.buylife.xyz/effects" },
  { label: "업무 자동화 패턴 사전", href: "https://class-workflows.buylife.xyz" },
  { label: "프로그램 기능사전", href: "https://class-feature-dict.buylife.xyz" },
  { label: "바이브코딩 디자인/UI사전", href: "https://class-ui-dict.buylife.xyz" },
  { label: "디자인 스타일 사전", href: "https://class-design-style.buylife.xyz" },
];

export const SHELL_CSS = `<style id="aim-shell-css">
:root{--aim-bg:#f6f7fb;--aim-surface:#fff;--aim-ink:#0f172a;--aim-muted:#64748b;--aim-line:#e2e8f0;--aim-teal:#0e7c66;--aim-teal-dark:#0a6150;--aim-teal-bg:#ecfdf5;--aim-teal-bd:#a7f3d0;--aim-sb-w:268px}
html,body{background:var(--aim-bg)!important}
body{padding-left:var(--aim-sb-w)}
.filters{background:rgba(246,247,251,.96)!important}
.aim-sb,.aim-mobbar{font:500 14px/1.5 "Pretendard","Pretendard Variable",-apple-system,BlinkMacSystemFont,"Apple SD Gothic Neo","Malgun Gothic",sans-serif;color:var(--aim-ink);word-break:keep-all;box-sizing:border-box}
.aim-sb *,.aim-mobbar *{box-sizing:border-box}
.aim-sb{position:fixed;top:0;left:0;bottom:0;width:var(--aim-sb-w);display:flex;flex-direction:column;background:var(--aim-surface);border-right:1px solid var(--aim-line);overflow-y:auto;z-index:60}
.aim-sb-top{padding:18px 18px 14px;border-bottom:1px solid var(--aim-line)}
.aim-brand-row{display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:10px}
.aim-badge{display:inline-flex;align-items:center;padding:3px 9px;border-radius:999px;background:var(--aim-teal-bg);color:var(--aim-teal);border:1px solid var(--aim-teal-bd);font-size:11.5px;font-weight:800;letter-spacing:.01em}
.aim-brand-right{display:flex;align-items:center;gap:6px}
.aim-ver{font-size:11.5px;font-weight:700;color:var(--aim-muted)}
.aim-close{display:none;width:30px;height:30px;border-radius:8px;border:1px solid var(--aim-line);background:#fff;color:var(--aim-ink);font-size:14px;cursor:pointer}
.aim-title-link{display:block;font-size:18px;font-weight:900;color:var(--aim-ink);text-decoration:none;letter-spacing:-.01em}
.aim-title-link:hover{color:var(--aim-teal)}
.aim-sub{margin:4px 0 0;font-size:12.5px;color:var(--aim-muted);line-height:1.5}
.aim-sb-nav,.aim-sb-cats,.aim-sb-help{padding:12px 12px 4px}
.aim-sb-cats,.aim-sb-help{border-top:1px solid var(--aim-line)}
.aim-sb-sec{padding:4px 8px 6px;font-size:11.5px;font-weight:800;color:var(--aim-muted);letter-spacing:.02em}
.aim-sb-list{list-style:none;margin:0;padding:0;display:flex;flex-direction:column;gap:2px}
.aim-sb-link,.aim-sb-catbtn{display:flex;align-items:center;justify-content:space-between;gap:8px;width:100%;min-height:36px;padding:7px 10px;border-radius:9px;border:1px solid transparent;background:none;color:#334155;font:inherit;font-size:13.5px;font-weight:600;text-align:left;text-decoration:none;cursor:pointer}
.aim-sb-link:hover,.aim-sb-catbtn:hover{background:#f1f5f9;color:var(--aim-ink)}
.aim-sb-link.is-back{margin-bottom:4px;border:1px solid var(--aim-line);color:var(--aim-ink);font-weight:800}
.aim-sb-link.is-back:hover{border-color:var(--aim-teal);color:var(--aim-teal);background:#fff}
.aim-sb-link.is-active{background:var(--aim-teal-bg);color:var(--aim-teal);border-color:var(--aim-teal-bd);font-weight:800}
.aim-sb-catbtn.is-active{background:var(--aim-teal-bg);color:var(--aim-teal);border-color:var(--aim-teal-bd);font-weight:800}
.aim-cat-cnt{font-style:normal;font-size:11.5px;font-weight:800;color:var(--aim-muted);background:#f1f5f9;border-radius:999px;padding:1px 8px}
.aim-sb-catbtn.is-active .aim-cat-cnt{background:#fff;color:var(--aim-teal)}
.aim-sb-foot{margin-top:6px;padding:12px 18px 18px;border-top:1px solid var(--aim-line);display:flex;align-items:center;justify-content:space-between;gap:8px;flex-shrink:0}
.aim-acc{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:12.5px;color:var(--aim-muted)}
.aim-sb-foot form{margin:0;flex-shrink:0}
.aim-logout{font:inherit;font-size:12.5px;font-weight:800;color:#334155;background:#f1f5f9;border:1px solid var(--aim-line);border-radius:8px;padding:4px 10px;cursor:pointer}
.aim-logout:hover{border-color:var(--aim-teal);color:var(--aim-teal)}
.aim-sb a:focus-visible,.aim-sb button:focus-visible,.aim-mobbar a:focus-visible,.aim-mobbar button:focus-visible{outline:2px solid var(--aim-teal);outline-offset:2px}
.aim-mobbar{display:none}
.aim-backdrop{display:none}
@media (max-width:1024px){
  body{padding-left:0;padding-top:56px}
  html{scroll-padding-top:56px}
  .filters{top:56px!important}
  .aim-mobbar{display:flex;align-items:center;gap:10px;position:fixed;top:0;left:0;right:0;height:56px;padding:0 12px;background:var(--aim-surface);border-bottom:1px solid var(--aim-line);z-index:55}
  .aim-mobbtn{display:inline-flex;align-items:center;gap:6px;min-height:40px;padding:0 12px;border-radius:9px;border:1px solid var(--aim-line);background:#fff;color:var(--aim-ink);font:inherit;font-weight:800;cursor:pointer}
  .aim-mobtitle{flex:1;min-width:0;display:flex;align-items:baseline;gap:6px;overflow:hidden}
  .aim-mobtitle strong{font-size:15px;font-weight:900;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
  .aim-mobback{font-size:13px;font-weight:800;color:var(--aim-teal);text-decoration:none;white-space:nowrap}
  .aim-sb{width:min(88vw,var(--aim-sb-w));transform:translateX(-100%);transition:transform .2s ease;box-shadow:none}
  .aim-drawer-open .aim-sb{transform:none;box-shadow:0 10px 40px rgba(15,23,42,.25)}
  .aim-close{display:inline-flex;align-items:center;justify-content:center}
  .aim-drawer-open .aim-backdrop{display:block;position:fixed;inset:0;background:rgba(15,23,42,.45);z-index:58}
}
@media (prefers-reduced-motion:reduce){.aim-sb{transition:none}}
</style>`;

const esc = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

/** 좌측 메뉴 HTML. page: "app" | "follow", cats: [{id,label,count}], total */
export function shellHtml({ page, cats, total }) {
  const onApp = page === "app";
  const others = OTHERS.map((o) => `<li><a class="aim-sb-link${o.back ? " is-back" : ""}" href="${o.href}">${o.back ? "← " : ""}${esc(o.label)}</a></li>`).join("");
  const catItems = [{ id: "all", label: "전체", count: total }, ...cats]
    .map((c) => `<li><a class="aim-sb-catbtn${onApp && c.id === "all" ? " is-active" : ""}" href="/${c.id === "all" ? "#list" : `#cat-${c.id}`}" data-aim-cat="${c.id}"${onApp ? ` aria-pressed="${c.id === "all"}"` : ""}><span class="aim-cat-label">${esc(c.label)}</span><em class="aim-cat-cnt">${c.count}</em></a></li>`)
    .join("");
  return `<header class="aim-mobbar" id="aim-mobbar"><button type="button" class="aim-mobbtn" id="aim-menu-toggle" aria-expanded="false" aria-controls="aim-sidebar"><span aria-hidden="true">☰</span> 메뉴</button><div class="aim-mobtitle"><strong>영상효과 사전</strong><span class="aim-ver">{{version}}</span></div><a class="aim-mobback" href="${CLASS_URL}">AI Class</a></header>
<div class="aim-backdrop" id="aim-backdrop" aria-hidden="true"></div>
<aside class="aim-sb" id="aim-sidebar" aria-label="AI Class 메뉴 및 편집 갈래">
<div class="aim-sb-top"><div class="aim-brand-row"><span class="aim-badge">AIMaster · AI Class</span><div class="aim-brand-right"><span class="aim-ver">{{version}}</span><button type="button" class="aim-close" id="aim-menu-close" aria-label="메뉴 닫기">✕</button></div></div><a href="/" class="aim-title-link">영상효과 사전</a><p class="aim-sub">편집 용어 ${total}개 · 전·후 견본 · AI 요청 문장</p></div>
<nav class="aim-sb-nav" aria-label="다른 AI Class 프로그램"><div class="aim-sb-sec">다른 프로그램</div><ul class="aim-sb-list">${others}</ul></nav>
<nav class="aim-sb-cats" aria-label="편집 갈래별 분류"><div class="aim-sb-sec">편집 갈래 (${cats.length})</div><ul class="aim-sb-list">${catItems}</ul></nav>
<nav class="aim-sb-help" aria-label="가이드"><div class="aim-sb-sec">가이드</div><ul class="aim-sb-list"><li><a class="aim-sb-link" href="/#guide">📖 사용 매뉴얼</a></li></ul></nav><nav class="aim-sb-help" aria-label="자료"><div class="aim-sb-sec">자료</div><ul class="aim-sb-list"><li><a class="aim-sb-link${onApp ? "" : " is-active"}" href="/follow"${onApp ? "" : ' aria-current="page"'}>🎬 저거, 뭐라고 시키지? — 보고 따라 만들기</a></li></ul></nav>
<div class="aim-sb-foot"><span class="aim-acc" title="{{email}}">{{email}}</span><form method="post" action="/logout"><button type="submit" class="aim-logout">로그아웃</button></form></div>
</aside>`;
}

/** 좌측 메뉴 동작(서랍·초점 가두기·Esc·갈래 연동). 정적 파일 public/aim-shell.js로 쓴다. */
export const SHELL_JS = `// © BUYLIFE (buylife.xyz). AI Class 1안 좌측 메뉴 동작 — class-workflows workflow-shell.tsx 동작을 옮김.
(function () {
  var doc = document, html = doc.documentElement, body = doc.body;
  var sb = doc.getElementById('aim-sidebar'), tog = doc.getElementById('aim-menu-toggle'), cls = doc.getElementById('aim-menu-close'), bd = doc.getElementById('aim-backdrop');
  if (!sb || !tog) return;
  var mq = window.matchMedia('(max-width: 1024px)');
  var FOC = 'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';
  var others = function () { return Array.prototype.filter.call(body.children, function (el) { return el !== sb && el.id !== 'aim-mobbar' && el !== bd && el.tagName !== 'SCRIPT'; }); };
  var isOpen = function () { return body.classList.contains('aim-drawer-open'); };
  function syncInert() {
    var hide = mq.matches && !isOpen();
    sb.inert = hide; if (hide) sb.setAttribute('aria-hidden', 'true'); else sb.removeAttribute('aria-hidden');
    var lockMain = mq.matches && isOpen();
    others().forEach(function (el) { el.inert = lockMain; });
    var mb = doc.getElementById('aim-mobbar'); if (mb) mb.inert = lockMain;
    if (lockMain) html.setAttribute('data-aimaster-storage-hide', ''); else html.removeAttribute('data-aimaster-storage-hide');
  }
  function open() { body.classList.add('aim-drawer-open'); tog.setAttribute('aria-expanded', 'true'); syncInert(); var f = sb.querySelector(FOC); if (f) f.focus(); }
  function close(back) { body.classList.remove('aim-drawer-open'); tog.setAttribute('aria-expanded', 'false'); syncInert(); if (back && mq.matches) tog.focus(); }
  tog.addEventListener('click', function () { isOpen() ? close(true) : open(); });
  if (cls) cls.addEventListener('click', function () { close(true); });
  if (bd) bd.addEventListener('click', function () { close(true); });
  window.addEventListener('keydown', function (e) {
    if (!isOpen() || !mq.matches) return;
    if (e.key === 'Escape') { e.preventDefault(); close(true); return; }
    if (e.key !== 'Tab') return;
    var f = Array.prototype.filter.call(sb.querySelectorAll(FOC), function (el) { return el.offsetParent !== null; });
    if (!f.length) return;
    var first = f[0], last = f[f.length - 1];
    if (e.shiftKey && doc.activeElement === first) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && doc.activeElement === last) { e.preventDefault(); first.focus(); }
  }, true);
  var onMq = function () { if (!mq.matches && isOpen()) close(false); else syncInert(); };
  if (mq.addEventListener) mq.addEventListener('change', onMq); else mq.addListener(onMq);
  syncInert();

  // 갈래: 사전 화면이면 기존 갈래 버튼(#catRow)을 그대로 눌러 목록을 거르고, 고른 갈래를 틸색으로 표시한다.
  var row = doc.getElementById('catRow');
  var links = sb.querySelectorAll('[data-aim-cat]');
  if (!row) return;
  function mark() {
    var on = row.querySelector('button[data-cat][aria-pressed="true"]'), cur = on ? on.getAttribute('data-cat') : 'all';
    Array.prototype.forEach.call(links, function (a) { var hit = a.getAttribute('data-aim-cat') === cur; a.classList.toggle('is-active', hit); a.setAttribute('aria-pressed', hit ? 'true' : 'false'); });
  }
  Array.prototype.forEach.call(links, function (a) {
    a.addEventListener('click', function (e) {
      var b = row.querySelector('button[data-cat="' + a.getAttribute('data-aim-cat') + '"]');
      if (!b) return;
      e.preventDefault();
      if (b.getAttribute('aria-pressed') !== 'true') b.click();
      mark();
      var wasOpen = isOpen();
      if (wasOpen) close(false);
      var list = doc.getElementById('list'); if (list) list.scrollIntoView({ block: 'start' });
      // 서랍에서 고른 경우 초점을 걸러진 목록의 제목(h2#h-X, 전체면 보이는 첫 갈래 제목)으로 보낸다. 스크롤은 그대로(Classmaster 지시 2026-12-17).
      if (wasOpen) {
        var id = a.getAttribute('data-aim-cat'), h = id === 'all' ? Array.prototype.find.call(doc.querySelectorAll('section[id^="cat-"] > h2'), function (x) { return x.offsetParent !== null; }) : doc.getElementById('h-' + id);
        if (h) { if (!h.hasAttribute('tabindex')) h.setAttribute('tabindex', '-1'); h.focus({ preventScroll: true }); }
      }
    });
  });
  new MutationObserver(mark).observe(row, { attributes: true, subtree: true, attributeFilter: ['aria-pressed'] });
  mark();
})();
`;

/** 화면 한 장에 좌측 메뉴를 넣는다. 위쪽 줄(bl-top)과 사이트 안내 줄(enav)을 없앤다. swap은 1곳 일치를 확인하는 바꾸기. */
export function applyShell(doc, swap, { page, cats, total }) {
  doc = shiftMedia(doc);
  doc = swap(doc, "좌측 메뉴 스타일", /<\/head>/g, `${SHELL_CSS}\n</head>`);
  doc = swap(doc, "위쪽 줄 → 좌측 메뉴", /<nav class="bl-top"[\s\S]*?<\/nav>/g, shellHtml({ page, cats, total }));
  if (page === "app") doc = swap(doc, "사이트 안내 줄 없애기", /\n?\s*<nav class="enav"[\s\S]*?<\/nav>/g, "");
  doc = swap(doc, "좌측 메뉴 동작", /<\/body>/g, `<script src="/aim-shell.js" defer></script>\n</body>`);
  return doc;
}

/**
 * 원본 화면의 폭 기준(@media min/max-width)은 화면 전체 폭을 본다. 좌측 메뉴가 보이는 1025px 이상에서는 본문이 268px 좁으므로,
 * 원본이 «본문 폭»으로 같은 모양을 내도록 기준을 옮긴다. 1024px 이하는 메뉴가 서랍이라 본문 폭 = 화면 폭이라 그대로 둔다.
 */
const SB = 268, DRAWER = 1024;
export function shiftMedia(doc) {
  return doc.replace(/@media \((min|max)-width:(\d+)px\)\{/g, (_, kind, n0) => {
    const n = +n0, m = n + SB;
    if (kind === "max") return n > DRAWER ? `@media (max-width:${m}px){` : m > DRAWER ? `@media (max-width:${n}px), (min-width:${DRAWER + 1}px) and (max-width:${m}px){` : _;
    return n > DRAWER ? `@media (min-width:${m}px){` : `@media (min-width:${n}px) and (max-width:${DRAWER}px), (min-width:${m}px){`;
  });
}

/** 사전 화면의 갈래 버튼(#catRow)에서 갈래 이름·개수를 읽는다 */
export function readCats(appHtml) {
  const row = appHtml.match(/<div class="frow" id="catRow">([\s\S]*?)<\/div>/);
  if (!row) throw new Error("갈래 줄(#catRow)을 찾지 못했습니다");
  const all = [...row[1].matchAll(/data-cat="([^"]+)"[^>]*>([\s\S]*?)<span class="c">(\d+)<\/span>/g)].map((m) => ({ id: m[1], label: m[2].replace(/<[^>]*>/g, "").trim(), count: +m[3] }));
  const total = all.find((c) => c.id === "all")?.count;
  const cats = all.filter((c) => c.id !== "all");
  if (!total || cats.length !== 7 || cats.reduce((s, c) => s + c.count, 0) !== total) throw new Error("갈래 개수가 맞지 않습니다");
  return { cats, total };
}
