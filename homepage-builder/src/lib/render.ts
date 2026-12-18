import type { BlockCode } from "./blockSource";

export type Area = "header" | "content" | "footer";
export type RenderBlock = { code: BlockCode; area: Area; uid?: string; extraCss?: string };

const KIT_CSS = ["/kit/css/plugin.css", "/kit/css/setting.css", "/kit/css/aimaster.css", "/kit/icon/AIMaster-Icon.css"];
// 원본 공개 페이지와 같은 순서(plugin → setting → aimaster). jQuery는 plugin.js 안에 들어 있다.
const KIT_JS = ["/kit/js/plugin.js", "/kit/js/setting.js", "/kit/js/aimaster.js"];
const FONT_CSS = "https://cdn.jsdelivr.net/gh/orioncactus/pretendard@v1.3.9/dist/web/static/pretendard.min.css";

/** 블록 안의 상대 이미지 주소(../../resources/images/x.webp 등)를 자산 주소로 바꾼다. */
export function rewriteAssetPaths(src: string, templateId: number, base: string): string {
  return src.replace(/((?:\.\.\/)+)(?:resources\/)?(images|icons|videos)\//g, `${base}/assets/${templateId}/resources/$2/`);
}

/** 블록 최상위 div에 블록 id를 붙인다(블록 JS가 [id='…']로 자기 블록을 찾는다). */
export function withBlockId(html: string, id: string, uid?: string): string {
  const mark = uid ? ` data-am-uid="${uid}"` : "";
  // 최상위 요소(div·section·nav·header·footer)에 붙인다. 편집본은 이미 id가 있을 수 있어 먼저 뺀다.
  return html.replace(/^(\s*<(?:div|section|nav|header|footer|article)\b)([^>]*)>/i, (_m, tag: string, attrs: string) => `${tag}${attrs.replace(/\s(?:id|data-am-uid)="[^"]*"/g, "")} id="${id}"${mark}>`);
}

/**
 * 폼 제출 주소를 회원이 정한 받는 곳으로 바꾼다. 원본 서버 주소(imbackend)·빈 주소·# 와
 * 이전에 바꿔 둔 폼(data-am-form)이 대상이다. 받는 곳이 없으면 빈 주소로 두고 전송 스크립트가 안내한다.
 */
export function rewriteForms(html: string, formUrl?: string): string {
  const url = (formUrl ?? "").replace(/"/g, "");
  return html.replace(/<form\b([^>]*)>/gi, (whole, attrs: string) => {
    const action = /\saction="([^"]*)"/i.exec(attrs)?.[1] ?? "";
    if (!(attrs.includes("data-am-form") || !action || action === "#" || /imbackend\.com/i.test(action))) return whole;
    let a = attrs.replace(/\saction="[^"]*"/i, "").replace(/\starget="[^"]*"/i, "").replace(/\sdata-am-form(="[^"]*")?/i, "");
    a += ` action="${url}" data-am-form="1"`;
    return `<form${a}>`;
  });
}

/** 바꿔 둔 폼(data-am-form)을 회원 받는 곳으로 보낸다(페이지 이동 없이). 받는 곳이 없으면 안내만. */
const FORM_JS = `(function(){document.addEventListener("submit",function(e){var f=e.target;if(!f||!f.hasAttribute||!f.hasAttribute("data-am-form"))return;e.preventDefault();var u=f.getAttribute("action");if(!u){alert("문의 받는 곳이 아직 연결되지 않았습니다. 사이트 관리자에게 알려 주세요.");return;}var n=0;f.querySelectorAll("input,select,textarea").forEach(function(x){if(!x.name&&x.type!=="submit"&&x.type!=="button"){x.name=x.getAttribute("data-form-field")||x.getAttribute("aria-label")||x.placeholder||("항목"+(++n));}});var d=new FormData(f);d.append("_form",f.getAttribute("data-form-title")||document.title);d.append("_page",location.pathname);var b=f.querySelector("[type=submit]");if(b)b.disabled=true;fetch(u,{method:"POST",body:d,mode:"no-cors"}).then(function(){alert("접수되었습니다. 감사합니다.");f.reset();}).catch(function(){alert("전송하지 못했습니다. 잠시 뒤 다시 시도해 주세요.");}).finally(function(){if(b)b.disabled=false;});},false);})();`;

/**
 * 슬라이드 설정 연결: 블록 스크립트가 만드는 Swiper를 한 겹 감싸, 슬라이드 요소의
 * data-am-sw-*(loop·autoplay·delay·effect) 값을 원래 설정 위에 덮어쓴다. 블록 스크립트는 고치지 않는다.
 */
export const SWIPER_JS = `(function(){var O=window.Swiper;if(!O||O.__am)return;function at(el){if(!el||!el.getAttribute)return null;return el.closest&&el.closest("[data-am-sw]")||(el.querySelector?el.querySelector("[data-am-sw]"):null);}function conf(el,o){var t=at(el);if(!t)return o;var g=function(n){return t.getAttribute("data-am-sw-"+n);};var loop=g("loop"),ap=g("autoplay"),d=g("delay"),fx=g("effect");o=Object.assign({},o||{});if(loop)o.loop=loop==="1";if(ap==="0")o.autoplay=false;else if(ap==="1"||(d&&o.autoplay)){o.autoplay=Object.assign({},typeof o.autoplay==="object"?o.autoplay:{},{disableOnInteraction:false});if(d)o.autoplay.delay=+d;}if(fx){o.effect=fx;if(fx!=="slide"){o.slidesPerView=1;o.slidesPerGroup=1;o.spaceBetween=0;o.centeredSlides=false;delete o.breakpoints;if(fx==="fade")o.fadeEffect={crossFade:true};}}return o;}function W(sel,o){if(sel&&typeof sel==="object"&&!sel.nodeType&&o===undefined){var e=sel.el&&(typeof sel.el==="string"?document.querySelector(sel.el):sel.el);return new O(conf(e,sel));}if(typeof sel==="string"){var els=document.querySelectorAll(sel);if(els.length>1)return [].map.call(els,function(x){return new O(x,conf(x,o));});return new O(sel,conf(els[0],o));}return new O(sel,conf(sel&&sel.nodeType?sel:sel&&sel[0],o));}W.prototype=O.prototype;Object.setPrototypeOf(W,O);W.__am=true;window.Swiper=W;})();`;

/**
 * LNB 자동 연결: 헤더 메뉴(.header-gnblist)를 읽어 LNB(.lnb)의 1·2뎁스 이름·링크·현재 위치를 채운다.
 * 위치는 직접 고른 값(data-am-lnb="1뎁스" 또는 "1뎁스-2뎁스", 0부터)이 먼저, 없으면 현재 페이지 파일
 * (body data-am-page, 없으면 주소)과 헤더 링크를 비교해 처음 맞는 메뉴. 드롭다운 여닫기는 블록 스크립트 몫이다.
 */
export const LNB_JS = `(function(){function tx(a){if(!a)return"";var s=a.querySelector("span");return((s||a).textContent||"").trim();}function rd(a){return{name:tx(a),href:a&&a.getAttribute("href")||"javascript:void(0)",blank:!!(a&&a.getAttribute("target")==="_blank")};}function file(h){if(!h||/^(javascript:|#|mailto:|tel:)/i.test(h))return null;try{var p=new URL(h,location.href).pathname.split("/").pop().toLowerCase();return p||"index.html";}catch(e){return null;}}var STATE=["active","is-active","on","current","selected"];function set(a,m){if(!a)return;var s=a.querySelector("span");(s||a).textContent=m.name;a.setAttribute("href",m.href);if(m.blank){a.setAttribute("target","_blank");a.setAttribute("rel","noopener");}else{a.removeAttribute("target");a.removeAttribute("rel");}}function fill(ul,list,act){if(!ul)return;var tpl=ul.querySelector(":scope > li");if(!tpl)return;var out=list.map(function(m,i){var li=tpl.cloneNode(true);STATE.forEach(function(c){li.classList.remove(c);});var sub=li.querySelector(":scope > ul");if(sub)sub.remove();set(li.querySelector("a"),m);if(i===act)li.classList.add("active");return li;});ul.replaceChildren.apply(ul,out);}function run(){var nav=document.querySelector(".header-gnblist");if(!nav)return;var menu=[].map.call(nav.querySelectorAll(":scope > .header-gnbitem"),function(li){var m=rd(li.querySelector(":scope > a")||li.querySelector("a"));m.sub=[].map.call(li.querySelectorAll(":scope > ul > li"),function(s){return rd(s.querySelector("a"));});return m;});if(!menu.length)return;var cur=(document.body.getAttribute("data-am-page")||file(location.href)||"index.html").toLowerCase();document.querySelectorAll(".lnb").forEach(function(l){var mi=-1,si=-1,pin=l.getAttribute("data-am-lnb");if(pin){var p=pin.split("-");mi=+p[0];si=p.length>1?+p[1]:-1;}else{for(var i=0;i<menu.length&&mi<0;i++){if(file(menu[i].href)===cur){mi=i;break;}for(var j=0;j<menu[i].sub.length;j++)if(file(menu[i].sub[j].href)===cur){mi=i;si=j;break;}}if(mi<0){var t=tx(l.querySelector(".lnb-title a, a.lnb-titlelink, .lnb-depth1-toggle"));for(var k=0;k<menu.length;k++)if(menu[k].name===t){mi=k;break;}}}var m=menu[mi];if(!m)return;var t1=l.querySelector(".lnb-depth1-toggle span");if(t1)t1.textContent=m.name;var tl=l.querySelector("a.lnb-titlelink")||l.querySelector(".lnb-title a");if(tl&&!l.querySelector(".lnb-depth1-toggle"))set(tl,m);fill(l.querySelector("ul.lnb-depth1-list"),menu,mi);var d2=l.querySelector(".lnb-depth2");if(!m.sub.length){if(d2)d2.style.display="none";else{var ls=l.querySelector("ul.lnb-list");if(ls)ls.style.display="none";}return;}var t2=l.querySelector(".lnb-depth2-toggle span");if(t2)t2.textContent=si>=0?m.sub[si].name:m.name;fill(l.querySelector("ul.lnb-list"),m.sub,si);});}if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",run);else run();})();`;

function escapeScript(js: string): string {
  return js.replace(/<\/script/gi, "<\\/script");
}

function escapeStyle(css: string): string {
  return css.replace(/<\/style/gi, "<\\/style");
}

/** 블록들을 헤더·본문·푸터 순서로 이어 붙인 완성 HTML 문서를 만든다(미리보기·내보내기 공용). */
export type DocMeta = { desc?: string; keywords?: string; ogImage?: string; favicon?: string };

const attr = (v: string) => v.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

function metaTags(title: string, m?: DocMeta): string {
  if (!m) return "";
  const out: string[] = [];
  if (m.desc) out.push(`<meta name="description" content="${attr(m.desc)}" />`, `<meta property="og:description" content="${attr(m.desc)}" />`);
  if (m.keywords) out.push(`<meta name="keywords" content="${attr(m.keywords)}" />`);
  out.push(`<meta property="og:title" content="${attr(title)}" />`, `<meta property="og:type" content="website" />`);
  if (m.ogImage) out.push(`<meta property="og:image" content="${attr(m.ogImage)}" />`);
  if (m.favicon) out.push(`<link rel="icon" href="${attr(m.favicon)}" />`);
  return out.join("\n");
}

export function buildDocument(blocks: RenderBlock[], opts: { title: string; assetBase: string; edit?: boolean; styleCss?: string; meta?: DocMeta; formUrl?: string; pageFile?: string }): string {
  const parts: Record<Area, string[]> = { header: [], content: [], footer: [] };
  const css: string[] = [];
  const js: string[] = [];
  const blockCss: string[] = [];
  for (const { code, area, uid, extraCss } of blocks) {
    const html = rewriteForms(withBlockId(rewriteAssetPaths(code.html || "", code.templateId, opts.assetBase), code.id, opts.edit ? uid : undefined), opts.formUrl);
    parts[area].push(html);
    if (code.css) css.push(rewriteAssetPaths(code.css, code.templateId, opts.assetBase));
    if (opts.edit && uid) blockCss.push(`<style data-am-css="${uid}">${escapeStyle(extraCss ?? "")}</style>`);
    else if (extraCss) css.push(extraCss);
    if (code.js) js.push(code.js);
  }
  const title = opts.title.replace(/[<>&"]/g, "");
  return `<!DOCTYPE html>
<html lang="ko">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width, initial-scale=1.0" />
<meta name="format-detection" content="telephone=no" />
<title>${title}</title>
${metaTags(opts.title.replace(/[<>&"]/g, ""), opts.meta)}
<!-- 홈페이지 제작 자동화 구성 요소 © BUYLIFE. 무단 복제·추출·재배포·분석 금지. https://www.buylife.xyz/terms -->
<link rel="stylesheet" href="${FONT_CSS}" />
${KIT_CSS.map((h) => `<link rel="stylesheet" href="${h}" />`).join("\n")}
<style>${escapeStyle(css.join("\n"))}</style>
${blockCss.join("\n")}
${opts.styleCss ? `<style id="am-style-guide">${escapeStyle(opts.styleCss)}</style>` : opts.edit ? `<style id="am-style-guide"></style>` : ""}
</head>
<body${opts.pageFile && /^[a-z0-9-]{1,40}\.html$/.test(opts.pageFile) ? ` data-am-page="${opts.pageFile}"` : ""}>
<header class="am-layout-header">${parts.header.join("\n")}</header>
<main class="am-layout-main">${parts.content.join("\n")}</main>
<footer class="am-layout-footer">${parts.footer.join("\n")}</footer>
${opts.edit ? `<link rel="stylesheet" href="/editor/am-editor.css" />\n<script src="/editor/am-editor.js"></script>` : ""}
${KIT_JS.map((s) => `<script src="${s}"></script>`).join("\n")}
${Object.values(parts).some((l) => l.some((h) => h.includes("data-am-sw"))) ? `<script>${SWIPER_JS}</script>` : ""}
${parts.content.some((h) => /class="lnb[\s"]/.test(h)) ? `<script>${LNB_JS}</script>` : ""}
<script>${escapeScript(js.join("\n;\n"))}</script>
${!opts.edit && Object.values(parts).some((l) => l.some((h) => h.includes("data-am-form"))) ? `<script>${FORM_JS}</script>` : ""}
</body>
</html>`;
}
