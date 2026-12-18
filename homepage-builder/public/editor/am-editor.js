/*
 * 홈페이지 제작 자동화 — 캔버스 편집기 © BUYLIFE. 무단 복제·추출·재배포·분석 금지. https://www.buylife.xyz/terms
 *
 * 미리보기(?edit=1) 안에서 동작한다. 공용 꾸밈 파일·블록 스크립트가 화면을 바꾸기 전에 블록마다 원본 사본을 떠 두고,
 * 요소마다 data-am-k 번호를 붙여 화면 요소 ↔ 사본 요소를 짝짓는다. 편집은 화면과 사본 둘 다에 적용하고,
 * 저장은 사본을 HTML로 만들어 부모 창(스튜디오)에 보낸다. 그래서 스와이퍼 복제 슬라이드 같은 실행 중 변화가 저장본에 섞이지 않는다.
 */
(function () {
  "use strict";
  var parentWin = window.parent;
  var pristine = {}; // uid → 원본 사본(최상위 요소)
  var editOn = true;
  var sel = null; // { uid, k }
  var editing = null; // 글 고치는 중인 화면 요소

  function post(type, data) { parentWin.postMessage(Object.assign({ type: "am:" + type }, data || {}), "*"); }

  // ── 원본 사본 뜨기(이 스크립트는 꾸밈 파일·블록 스크립트보다 먼저 실행된다) ──
  var roots = document.querySelectorAll("[data-am-uid]");
  var n = 0;
  roots.forEach(function (root) {
    root.setAttribute("data-am-k", String(n++));
    root.querySelectorAll("*").forEach(function (el) { el.setAttribute("data-am-k", String(n++)); });
    pristine[root.getAttribute("data-am-uid")] = root.cloneNode(true);
  });

  function rootOf(el) { return el && el.closest ? el.closest("[data-am-uid]") : null; }
  function uidOf(el) { var r = rootOf(el); return r ? r.getAttribute("data-am-uid") : null; }
  function liveAll(uid, k) { return document.querySelectorAll('[data-am-uid="' + uid + '"] [data-am-k="' + k + '"], [data-am-uid="' + uid + '"][data-am-k="' + k + '"]'); }
  function prist(uid, k) {
    var p = pristine[uid];
    if (!p) return null;
    return p.getAttribute("data-am-k") === String(k) ? p : p.querySelector('[data-am-k="' + k + '"]');
  }
  function liveRoot(uid) { return document.querySelector('[data-am-uid="' + uid + '"]'); }

  // ── 저장본 만들기 ──
  var ASSET_RE = /[^"'()\s]*\/assets\/\d+\/resources\/(images|icons|videos)\//g;
  function unref(s) {
    return s
      .replace(/https?:\/\/[^"'()\s]*?#am-ref=([^"'()\s&]+)/g, function (_m, enc) { try { return decodeURIComponent(enc); } catch (e) { return _m; } })
      .replace(ASSET_RE, "../$1/");
  }
  function serialize(uid) {
    var c = pristine[uid].cloneNode(true);
    [c].concat([].slice.call(c.querySelectorAll("*"))).forEach(function (el) {
      el.removeAttribute("data-am-k");
      el.removeAttribute("contenteditable");
      el.removeAttribute("spellcheck");
      if (el.classList) { el.classList.remove("am-sel", "am-hover", "am-editing"); if (el.getAttribute("class") === "") el.removeAttribute("class"); }
    });
    c.removeAttribute("data-am-uid");
    c.removeAttribute("id");
    return unref(c.outerHTML);
  }
  function changed(uid) { post("change", { uid: uid, html: serialize(uid) }); }

  // 새로 넣은 요소(오버레이·배경 비디오 등)에 번호를 붙여 화면·사본 짝을 맞춘다.
  function stamp(el) {
    el.setAttribute("data-am-k", String(n++));
    el.querySelectorAll("*").forEach(function (x) { x.setAttribute("data-am-k", String(n++)); });
    return el;
  }

  // ── 요소 종류 판별 ──
  var INLINE = /^(BR|SPAN|B|STRONG|EM|I|U|SMALL|SUP|SUB|MARK|A|FONT|S|DEL|INS|CODE)$/;
  function isTextLike(el) {
    if (!el || /^(IMG|VIDEO|IFRAME|SVG|INPUT|SELECT|TEXTAREA|PICTURE|SOURCE|UL|OL)$/.test(el.tagName)) return false;
    if (!(el.textContent || "").trim()) return false;
    for (var i = 0; i < el.childNodes.length; i++) {
      var c = el.childNodes[i];
      if (c.nodeType === 1 && !INLINE.test(c.tagName)) return false;
      if (c.nodeType === 1 && c.tagName !== "BR" && c.querySelector && c.querySelector("img,video,iframe,svg,ul,ol,div,p")) return false;
    }
    return true;
  }
  var TEXT_CLASSES = ["h1", "h2", "h3", "h4", "h5", "h6", "p1", "p2", "p3"];
  var BTN_STYLES = ["btnset-primary", "btnset-secondary", "btnset-dark", "btnset-light", "btnset-line-primary", "btnset-line-secondary", "btnset-line-dark", "btnset-line-light", "btnset-line-white", "btnset-link", "btnset-blur-black", "btnset-blur-white"];
  function kindOf(el) {
    if (el.tagName === "IMG") return "image";
    if (el.tagName === "VIDEO") return "video";
    if (el.classList.contains("btnset") || el.classList.contains("btn") || el.tagName === "BUTTON") return "button";
    if (el.tagName === "A") return "link";
    if (isTextLike(el)) return "text";
    return "element";
  }
  function pick(target) {
    // 글자만 있는 작은 요소를 누르면 그 요소, 아니면 가장 가까운 의미 있는 요소
    var el = target;
    if (el.closest) {
      var img = el.closest("img"); if (img) return img;
      var btn = el.closest(".btnset, .btn, button"); if (btn && rootOf(btn)) return btn;
    }
    while (el && el !== document.body && !el.hasAttribute("data-am-k")) el = el.parentElement;
    if (el && el.tagName === "SPAN" && el.parentElement && isTextLike(el.parentElement) && el.parentElement.hasAttribute("data-am-k") && !el.parentElement.hasAttribute("data-am-uid")) el = el.parentElement;
    return el;
  }
  function cssColor(c) {
    var m = /rgba?\((\d+),\s*(\d+),\s*(\d+)/.exec(c || "");
    if (!m) return "";
    return "#" + [m[1], m[2], m[3]].map(function (x) { return ("0" + Number(x).toString(16)).slice(-2); }).join("");
  }
  function info(el) {
    var cs = getComputedStyle(el);
    var link = el.tagName === "A" ? el : el.closest("a");
    var src = el.tagName === "IMG" ? el.getAttribute("src") || "" : "";
    return {
      kind: kindOf(el),
      tag: el.tagName.toLowerCase(),
      cls: (el.getAttribute("class") || "").replace(/\bam-(sel|hover|editing)\b/g, "").trim(),
      text: isTextLike(el) ? el.innerText : "",
      textClass: TEXT_CLASSES.filter(function (c) { return el.classList.contains(c); })[0] || "",
      color: el.style.color ? cssColor(el.style.color) || el.style.color : "",
      computedColor: cssColor(cs.color),
      align: el.style.textAlign || "",
      href: link && rootOf(link) ? link.getAttribute("href") || "" : null,
      target: link ? link.getAttribute("target") || "" : "",
      src: src ? unref(src) : "",
      preview: src,
      alt: el.tagName === "IMG" ? el.getAttribute("alt") || "" : "",
      btnSize: el.classList.contains("btnset-lg") ? "L" : el.classList.contains("btnset-sm") ? "S" : "M",
      btnStyle: BTN_STYLES.filter(function (c) { return el.classList.contains(c); })[0] || "",
      round: el.classList.contains("btnset-round"),
      aos: el.getAttribute("data-aos") || "",
      aosDelay: el.getAttribute("data-aos-delay") || "",
      hidden: el.style.display === "none",
      inForm: !!el.closest("form .form-box, .form-group .form-box"),
      required: (function () { var f = el.matches("input,select,textarea") ? el : el.closest(".form-box") && el.closest(".form-box").querySelector("input:not([type=hidden]),select,textarea"); return f ? f.required : null; })(),
    };
  }
  // ── 메뉴(헤더 1·2뎁스, 펼침 메뉴, 푸터 메뉴) ──
  var MENUS = {
    header: { list: ".header-gnblist", item: "header-gnbitem", link: ".header-gnblink", sub: "header-sublist", si: "header-subitem", sl: ".header-sublink" },
    full: { list: ".fullmenu-gnblist", item: "fullmenu-gnbitem", link: ".fullmenu-gnblink", sub: "fullmenu-sublist", si: "fullmenu-subitem", sl: ".fullmenu-sublink" },
    footer: { list: ".footer-gnb", item: "gnb-item", link: "a", sub: "footer-sublist", si: "sub-item", sl: "a" },
  };
  function linkOf(li, sel) { return li.querySelector(":scope > " + sel) || li.querySelector(sel); }
  function readLink(a) { return a ? { name: (a.textContent || "").trim(), href: (a.getAttribute("href") || "").replace(/^javascript:void\(0\);?$/, ""), blank: a.getAttribute("target") === "_blank" } : { name: "", href: "", blank: false }; }
  function readMenu(root) {
    var cfg = root.querySelector(MENUS.header.list) ? MENUS.header : root.querySelector(MENUS.footer.list) ? MENUS.footer : null;
    if (!cfg) return null;
    var list = root.querySelector(cfg.list);
    return [].slice.call(list.querySelectorAll(":scope > ." + cfg.item)).map(function (li) {
      var m = readLink(linkOf(li, cfg.link));
      var sub = li.querySelector(":scope > ." + cfg.sub);
      m.sub = sub ? [].slice.call(sub.querySelectorAll(":scope > ." + cfg.si)).map(function (x) { return readLink(linkOf(x, cfg.sl)); }) : [];
      return m;
    });
  }
  function setLink(a, m) {
    if (!a) return;
    var sp = a.querySelector("span");
    (sp || a).textContent = m.name || "메뉴";
    a.setAttribute("href", m.href || "javascript:void(0)");
    if (m.blank) { a.setAttribute("target", "_blank"); a.setAttribute("rel", "noopener"); } else { a.removeAttribute("target"); a.removeAttribute("rel"); }
  }
  function rebuild(list, cfg, items) {
    var tpl = list.querySelector(":scope > ." + cfg.item);
    if (!tpl) return;
    var tplSub = list.querySelector("." + cfg.sub);
    var tplSi = tplSub ? tplSub.querySelector(":scope > ." + cfg.si) : null;
    var out = items.map(function (m) {
      var li = tpl.cloneNode(true);
      li.classList.remove("active", "is-active", "item-active", "on");
      var old = li.querySelector(":scope > ." + cfg.sub); if (old) old.remove();
      setLink(linkOf(li, cfg.link), m);
      if (m.sub && m.sub.length) {
        var ul = tplSub ? tplSub.cloneNode(false) : document.createElement("ul");
        if (!tplSub) ul.className = cfg.sub;
        ul.removeAttribute("style");
        m.sub.forEach(function (s) {
          var si;
          if (tplSi) si = tplSi.cloneNode(true);
          else { si = document.createElement("li"); si.className = cfg.si; si.innerHTML = '<a' + (cfg.sl === "a" ? "" : ' class="' + cfg.sl.slice(1) + '"') + ' href="javascript:void(0)"><span></span></a>'; }
          si.classList.remove("active", "is-active", "on");
          setLink(linkOf(si, cfg.sl), s);
          ul.appendChild(si);
        });
        li.appendChild(ul);
      }
      stamp(li);
      return li;
    });
    list.replaceChildren.apply(list, out);
  }

  // ── 슬라이드(스와이퍼) ──
  var SW_KEYS = ["loop", "autoplay", "delay", "effect"];
  function swiperOf(root) { return root.querySelector(".swiper"); }
  function slidesOf(sw) {
    var w = sw && (sw.querySelector(":scope > .swiper-wrapper") || sw.querySelector(".swiper-wrapper"));
    return w ? [].slice.call(w.querySelectorAll(":scope > .swiper-slide")) : [];
  }
  function readSwiper(root) {
    var sw = swiperOf(root);
    if (!sw) return null;
    var o = { slides: slidesOf(sw).map(function (sl) {
      var img = sl.querySelector("img"), vid = sl.querySelector("video");
      var thumb = img ? img.getAttribute("src") || "" : vid ? vid.getAttribute("poster") || "" : "";
      return { thumb: thumb, video: !img && !!vid, label: (sl.textContent || "").replace(/\s+/g, " ").trim().slice(0, 24) };
    }) };
    SW_KEYS.forEach(function (k) { o[k] = sw.getAttribute("data-am-sw-" + k) || ""; });
    return o;
  }

  // ── 블록 안 이미지·콘텐츠 영상 ──
  function outOfBg(el) { return !el.closest(".video_bg"); }
  function readImages(root) {
    return [].slice.call(root.querySelectorAll("img")).filter(outOfBg).slice(0, 40).map(function (im) {
      return { k: im.getAttribute("data-am-k"), src: im.getAttribute("src") || "" };
    });
  }
  function readVideos(root) {
    return [].slice.call(root.querySelectorAll("iframe, video")).filter(outOfBg).slice(0, 10).map(function (el) {
      var tag = el.tagName === "VIDEO", src = unref(el.getAttribute("src") || "");
      var kind = el.closest(".modalset") ? "modal" : el.classList.contains("videoset-video") ? "inline" : el.closest(".swiper-slide") ? "slide" : "embed";
      return {
        k: el.getAttribute("data-am-k"), kind: kind, url: src,
        loop: tag ? el.hasAttribute("loop") : /[?&]loop=1/.test(src),
        autoplay: tag ? el.hasAttribute("autoplay") : /[?&](autoplay|background)=1/.test(src),
      };
    });
  }
  function buildVideo(old, url, loop, autoplay) {
    var y = /(?:youtube\.com\/(?:watch\?v=|embed\/|shorts\/)|youtu\.be\/)([\w-]{6,})/.exec(url);
    var vm = /vimeo\.com\/(?:video\/)?(\d+)/.exec(url);
    var node;
    if (y || vm) {
      if (old.classList.contains("videoset-video")) return null; // 재생 버튼형은 mp4만
      node = document.createElement("iframe");
      var q = [];
      if (y) { if (autoplay) q.push("autoplay=1", "mute=1"); if (loop) q.push("loop=1", "playlist=" + y[1]); q.push("playsinline=1"); node.setAttribute("src", "https://www.youtube.com/embed/" + y[1] + "?" + q.join("&")); }
      else { if (autoplay) q.push("autoplay=1", "muted=1"); if (loop) q.push("loop=1"); node.setAttribute("src", "https://player.vimeo.com/video/" + vm[1] + (q.length ? "?" + q.join("&") : "")); }
      node.setAttribute("frameborder", "0");
      node.setAttribute("allow", "autoplay; encrypted-media; fullscreen");
      node.setAttribute("allowfullscreen", "");
    } else if (/^(https:\/\/|\.\.\/|obj:)[^\s"'<>]+\.(mp4|webm)(\?[^\s"'<>]*)?$/i.test(url) || (old.tagName === "VIDEO" && url === unref(old.getAttribute("src") || ""))) {
      node = document.createElement("video");
      node.setAttribute("src", old.tagName === "VIDEO" && url === unref(old.getAttribute("src") || "") ? old.getAttribute("src") : url);
      ["poster"].forEach(function (a) { if (old.getAttribute(a)) node.setAttribute(a, old.getAttribute(a)); });
      node.setAttribute("playsinline", "");
      if (loop) node.setAttribute("loop", "");
      if (autoplay) { node.setAttribute("autoplay", ""); node.setAttribute("muted", ""); node.muted = true; }
      if (old.closest(".modalset")) node.setAttribute("controls", "");
    } else return null;
    if (old.getAttribute("class")) node.setAttribute("class", old.getAttribute("class"));
    stamp(node);
    return node;
  }

  // 개인정보 동의 칸: 이름·값·글에 「개인정보·동의·약관」이 든 체크박스와 그 묶음
  function consentOf(root) {
    if (!root.querySelector("form")) return null;
    var inp = [].slice.call(root.querySelectorAll('input[type="checkbox"]')).filter(function (x) {
      var lab = x.id ? root.querySelector('label[for="' + x.id + '"]') : null;
      return /개인정보|동의|약관|privacy/i.test((x.getAttribute("name") || "") + " " + (x.getAttribute("value") || "") + " " + (lab ? lab.textContent : "") + " " + (x.parentElement ? x.parentElement.textContent : ""));
    })[0];
    if (!inp) return null;
    var box = inp.closest(".contents-agree, .form-agree, .agree-box, .agreeset, .form-box") || (inp.closest(".checkset") || inp).parentElement;
    return { inp: inp, box: box };
  }
  function readConsent(root) {
    var c = consentOf(root);
    return c ? { show: c.box.style.display !== "none", required: c.inp.hasAttribute("required") } : null;
  }
  function readLnb(root) {
    var l = root.querySelector(".lnb");
    if (!l) return null;
    var nav = document.querySelector(".header-gnblist"), opts = [];
    if (nav) [].forEach.call(nav.querySelectorAll(":scope > .header-gnbitem"), function (li, i) {
      var a = li.querySelector(":scope > a") || li.querySelector("a");
      var name = a ? (a.textContent || "").trim() : "메뉴 " + (i + 1);
      opts.push({ v: String(i), label: name });
      [].forEach.call(li.querySelectorAll(":scope > ul > li"), function (s, j) { var b = s.querySelector("a"); opts.push({ v: i + "-" + j, label: name + " › " + (b ? (b.textContent || "").trim() : "") }); });
    });
    return { pin: l.getAttribute("data-am-lnb") || "", options: opts };
  }

  function blockInfo(uid) {
    var root = pristine[uid];
    var q = function (s) { return root.querySelector(s); };
    var cont = q(".contents-container, .header-container, .footer-container");
    var vid = q(":scope > .video_bg iframe, :scope > .video_bg video");
    var vis = function (s) { var e = q(s); return e ? e.style.display !== "none" : null; };
    return {
      uid: uid,
      cls: (root.getAttribute("class") || "").split(/\s+/)[0] || "",
      full: cont ? cont.classList.contains("container-full") : null,
      fullscreen: cont && cont.classList.contains("contents-container") ? cont.classList.contains("fullscreen") : null,
      overlay: !!q(":scope > .block_overlay"),
      video: vid ? unref(vid.getAttribute("src") || "") : "",
      header: !!q(".header-container"),
      footer: !!q(".footer-container"),
      vis: { logo: vis(".header-title, .footer-logo"), menu: vis(".header-gnb, .header-center"), btn: vis(".header-utils .btnset, .header-utils .btn"), allmenu: vis(".header-utils .allmenu, .header-utils li.allmenu") },
      swiper: readSwiper(root),
      menu: readMenu(root),
      images: readImages(root),
      lnb: readLnb(root),
      consent: readConsent(root),
      videos: readVideos(root),
    };
  }

  // ── 선택 표시 ──
  function clearSel() {
    document.querySelectorAll(".am-sel").forEach(function (e) { e.classList.remove("am-sel"); });
    sel = null;
    label.style.display = "none";
  }
  function select(el, notify) {
    clearSel();
    var uid = uidOf(el);
    if (!uid) { if (notify) post("deselect"); return; }
    var k = el.getAttribute("data-am-k");
    sel = { uid: uid, k: k };
    el.classList.add("am-sel");
    placeLabel(el);
    if (notify) post("select", { uid: uid, k: k, info: info(el), block: blockInfo(uid) });
  }
  var label = document.createElement("div");
  label.className = "am-label";
  label.style.display = "none";
  var tools = document.createElement("div");
  tools.className = "am-tools";
  tools.innerHTML = '<span class="am-tools-name"></span>' +
    '<button type="button" data-cmd="up" title="위로">↑</button><button type="button" data-cmd="down" title="아래로">↓</button>' +
    '<button type="button" data-cmd="dup" title="복제">⧉</button><button type="button" data-cmd="opts" title="블록 옵션">⚙</button><button type="button" data-cmd="del" title="삭제">✕</button>';
  document.addEventListener("DOMContentLoaded", function () { document.body.appendChild(label); document.body.appendChild(tools); });
  var toolsUid = null;
  tools.addEventListener("click", function (e) {
    var b = e.target.closest("button");
    if (!b || !toolsUid) return;
    e.preventDefault(); e.stopPropagation();
    if (b.dataset.cmd === "opts") { var r = liveRoot(toolsUid); select(r, true); post("opts", { uid: toolsUid }); return; }
    post("blockcmd", { uid: toolsUid, cmd: b.dataset.cmd });
  }, true);
  function placeLabel(el) {
    var r = el.getBoundingClientRect();
    label.textContent = el.tagName.toLowerCase() + (el.classList[0] && !/^am-/.test(el.classList[0]) ? "." + el.classList[0] : "");
    label.style.display = "block";
    label.style.top = Math.max(0, r.top + window.scrollY - 20) + "px";
    label.style.left = Math.max(0, r.left + window.scrollX) + "px";
  }
  function placeTools(root) {
    if (!root) { tools.style.display = "none"; toolsUid = null; return; }
    toolsUid = root.getAttribute("data-am-uid");
    var r = root.getBoundingClientRect();
    tools.querySelector(".am-tools-name").textContent = (root.getAttribute("class") || "").split(/\s+/)[0];
    tools.style.display = "flex";
    tools.style.top = Math.max(window.scrollY + 4, r.top + window.scrollY + 6) + "px";
    tools.style.left = Math.max(4, r.right + window.scrollX - tools.offsetWidth - 8) + "px";
  }

  // ── 마우스 ──
  var hoverEl = null;
  document.addEventListener("mouseover", function (e) {
    if (!editOn || editing) return;
    if (tools.contains(e.target)) return;
    var el = pick(e.target);
    if (hoverEl && hoverEl !== el) hoverEl.classList.remove("am-hover");
    hoverEl = el && rootOf(el) ? el : null;
    if (hoverEl) hoverEl.classList.add("am-hover");
    placeTools(rootOf(e.target));
  }, true);
  document.addEventListener("click", function (e) {
    if (!editOn) return;
    if (tools.contains(e.target)) return;
    if (editing && editing.contains(e.target)) return;
    var el = pick(e.target);
    if (!rootOf(el)) { if (editing) finishText(); clearSel(); post("deselect"); return; }
    e.preventDefault(); e.stopPropagation();
    if (editing) finishText();
    select(el, true);
  }, true);
  document.addEventListener("submit", function (e) { if (editOn) e.preventDefault(); }, true);
  document.addEventListener("dblclick", function (e) {
    if (!editOn) return;
    var el = pick(e.target);
    if (!el || !rootOf(el) || !isTextLike(el)) return;
    e.preventDefault(); e.stopPropagation();
    startText(el);
  }, true);

  // ── 글 바로 고치기(더블클릭) ──
  function startText(el) {
    if (editing) finishText();
    editing = el;
    el.setAttribute("contenteditable", "true");
    el.setAttribute("spellcheck", "false");
    el.classList.add("am-editing");
    el.focus();
    var range = document.createRange(); range.selectNodeContents(el);
    var s = window.getSelection(); s.removeAllRanges(); s.addRange(range);
  }
  function cleanInline(html) {
    var box = document.createElement("div");
    box.innerHTML = html;
    box.querySelectorAll("*").forEach(function (x) {
      if (!INLINE.test(x.tagName)) { x.replaceWith(document.createTextNode(x.textContent || "")); return; }
      [].slice.call(x.attributes).forEach(function (a) { if (/^on/i.test(a.name) || (a.name === "href" && /^\s*javascript:/i.test(a.value))) x.removeAttribute(a.name); });
    });
    return box.innerHTML.replace(/<div>/gi, "<br>").replace(/<\/div>/gi, "");
  }
  function finishText() {
    var el = editing;
    if (!el) return;
    editing = null;
    el.removeAttribute("contenteditable");
    el.removeAttribute("spellcheck");
    el.classList.remove("am-editing");
    var uid = uidOf(el), k = el.getAttribute("data-am-k");
    var p = prist(uid, k);
    if (!p) return;
    var html = cleanInline(el.innerHTML);
    if (p.innerHTML === html) return;
    p.innerHTML = html;
    liveAll(uid, k).forEach(function (x) { if (x !== el) x.innerHTML = html; });
    changed(uid);
    if (sel && sel.k === k) post("select", { uid: uid, k: k, info: info(el), block: blockInfo(uid) });
  }
  document.addEventListener("keydown", function (e) {
    if (!editing) return;
    if (e.key === "Escape") { e.preventDefault(); finishText(); }
    if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); document.execCommand("insertLineBreak"); }
  }, true);
  document.addEventListener("paste", function (e) {
    if (!editing) return;
    e.preventDefault();
    var t = (e.clipboardData || window.clipboardData).getData("text/plain");
    document.execCommand("insertText", false, t);
  }, true);

  // ── 부모 창 명령 ──
  function esc(s) { return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;"); }
  function each(uid, k, fn) { var p = prist(uid, k); if (!p) return false; fn(p); liveAll(uid, k).forEach(fn); return true; }
  function swapClass(list, value) { return function (el) { list.forEach(function (c) { el.classList.remove(c); }); if (value) el.classList.add(value); }; }
  function applyEl(m) {
    var v = m.value;
    var fn = null;
    switch (m.op) {
      case "text": fn = function (el) { el.innerHTML = esc(v).replace(/\n/g, "<br>"); }; break;
      case "textClass": fn = swapClass(TEXT_CLASSES, v); break;
      case "color": fn = function (el) { el.style.color = v || ""; if (!el.getAttribute("style")) el.removeAttribute("style"); }; break;
      case "align": fn = function (el) { el.style.textAlign = v || ""; if (!el.getAttribute("style")) el.removeAttribute("style"); }; break;
      case "href": fn = function (el) { var a = el.tagName === "A" ? el : el.closest("a"); if (a) a.setAttribute("href", v || "#"); }; break;
      case "target": fn = function (el) { var a = el.tagName === "A" ? el : el.closest("a"); if (!a) return; if (v) { a.setAttribute("target", "_blank"); a.setAttribute("rel", "noopener"); } else { a.removeAttribute("target"); a.removeAttribute("rel"); } }; break;
      case "src": fn = function (el) {
        el.setAttribute("src", v);
        el.removeAttribute("srcset");
        var pic = el.closest("picture"); if (pic) pic.querySelectorAll("source").forEach(function (s) { s.setAttribute("srcset", v); });
      }; break;
      case "alt": fn = function (el) { el.setAttribute("alt", v || ""); }; break;
      case "btnSize": fn = swapClass(["btnset-lg", "btnset-sm"], v === "L" ? "btnset-lg" : v === "S" ? "btnset-sm" : ""); break;
      case "btnStyle": fn = swapClass(BTN_STYLES, v); break;
      case "round": fn = function (el) { el.classList.toggle("btnset-round", !!v); }; break;
      case "aos": fn = function (el) { if (v) el.setAttribute("data-aos", v); else { el.removeAttribute("data-aos"); el.removeAttribute("data-aos-delay"); } }; break;
      case "aosDelay": fn = function (el) { if (v) el.setAttribute("data-aos-delay", v); else el.removeAttribute("data-aos-delay"); }; break;
      case "hide": fn = function (el) { el.style.display = v ? "none" : ""; if (!el.getAttribute("style")) el.removeAttribute("style"); }; break;
      case "remove": fn = function (el) { el.remove(); }; break;
      case "required": fn = function (el) {
        var f = el.matches("input,select,textarea") ? el : el.closest(".form-box") && el.closest(".form-box").querySelector("input:not([type=hidden]),select,textarea");
        if (f) { if (v) f.setAttribute("required", ""); else f.removeAttribute("required"); }
        var tit = el.closest(".form-box") && el.closest(".form-box").querySelector(".form-tit");
        if (tit) { var star = tit.querySelector("span"); if (v && !star) { star = document.createElement("span"); star.textContent = "*"; tit.appendChild(star); } if (!v && star && star.textContent.trim() === "*") star.remove(); }
      }; break;
      case "formDel": {
        var pb = prist(m.uid, m.k); var box = pb && pb.closest(".form-box");
        if (!box) return;
        var bk = box.getAttribute("data-am-k");
        box.remove(); liveAll(m.uid, bk).forEach(function (x) { x.remove(); });
        changed(m.uid); clearSel(); post("deselect");
        return;
      }
      case "formDup": {
        var pb2 = prist(m.uid, m.k); var box2 = pb2 && pb2.closest(".form-box");
        if (!box2) return;
        var copy = box2.cloneNode(true);
        copy.querySelectorAll("input,select,textarea").forEach(function (x) { if (x.id) x.id = x.id + "-" + Math.random().toString(36).slice(2, 6); });
        stamp(copy);
        box2.after(copy);
        post("change", { uid: m.uid, html: serialize(m.uid), reload: true });
        return;
      }
      default: return;
    }
    if (!each(m.uid, m.k, fn)) return;
    changed(m.uid);
    var live = liveAll(m.uid, m.k)[0];
    if (live && m.op !== "remove") { select(live, false); post("select", { uid: m.uid, k: m.k, info: info(live), block: blockInfo(m.uid) }); }
    else if (m.op === "remove") { clearSel(); post("deselect"); }
  }

  function toggleVis(uid, s, show) {
    var root = pristine[uid];
    root.querySelectorAll(s).forEach(function (p) {
      var k = p.getAttribute("data-am-k");
      each(uid, k, function (el) { el.style.display = show ? "" : "none"; if (!el.getAttribute("style")) el.removeAttribute("style"); });
    });
  }
  function videoEmbed(url) {
    var y = /(?:youtube\.com\/(?:watch\?v=|embed\/|shorts\/)|youtu\.be\/)([\w-]{6,})/.exec(url);
    if (y) return '<iframe src="https://www.youtube.com/embed/' + y[1] + "?autoplay=1&mute=1&loop=1&controls=0&playsinline=1&playlist=" + y[1] + '" allow="autoplay; encrypted-media" frameborder="0"></iframe>';
    var vm = /vimeo\.com\/(?:video\/)?(\d+)/.exec(url);
    if (vm) return '<iframe src="https://player.vimeo.com/video/' + vm[1] + '?background=1&autoplay=1&loop=1&muted=1" allow="autoplay" frameborder="0"></iframe>';
    if (/^https:\/\/[^\s"'<>]+\.(mp4|webm)(\?[^\s"'<>]*)?$/i.test(url)) return '<video src="' + esc(url) + '" muted autoplay loop playsinline class="videoset-video"></video>';
    return "";
  }
  function setChild(uid, cls, html, first) {
    // 사본·화면 모두 최상위 바로 아래 cls 요소를 넣거나(html) 뺀다(html 없음).
    var targets = [pristine[uid]].concat([].slice.call(document.querySelectorAll('[data-am-uid="' + uid + '"]')));
    var made = null;
    targets.forEach(function (root) {
      var cur = root.querySelector(":scope > ." + cls);
      if (cur) cur.remove();
      if (!html) return;
      var box = document.createElement("div");
      box.className = cls;
      box.innerHTML = html;
      if (!made) { stamp(box); made = box; } else { box = made.cloneNode(true); }
      var anchor = first ? root.firstChild : (root.querySelector(":scope > .video_bg") || null);
      if (first || !anchor) root.insertBefore(box, root.firstChild);
      else anchor.after(box);
    });
  }
  function applyBlock(m) {
    var uid = m.uid, v = m.value, root = pristine[uid];
    if (!root) return;
    var cont = root.querySelector(".contents-container, .header-container, .footer-container");
    switch (m.op) {
      case "full": if (cont) each(uid, cont.getAttribute("data-am-k"), function (el) {
        if (v) { var orig = ["container-lg", "container-md", "container-sm"].filter(function (c) { return el.classList.contains(c); })[0] || "container-lg"; el.setAttribute("data-am-orig", orig); el.classList.remove("container-lg", "container-md", "container-sm"); el.classList.add("container-full"); }
        else { el.classList.remove("container-full"); el.classList.add(el.getAttribute("data-am-orig") || "container-lg"); el.removeAttribute("data-am-orig"); }
      }); break;
      case "fullscreen": if (cont) each(uid, cont.getAttribute("data-am-k"), function (el) { el.classList.toggle("fullscreen", !!v); }); break;
      case "overlay": setChild(uid, "block_overlay", v ? " " : "", false); break;
      case "video": setChild(uid, "video_bg", v ? videoEmbed(v) : "", true); break;
      case "menu":
        var items = (v && v.items) || [];
        [MENUS.header, MENUS.full, MENUS.footer].forEach(function (cfg) { var l = root.querySelector(cfg.list); if (l) rebuild(l, cfg, items); });
        post("change", { uid: uid, html: serialize(uid), reload: true });
        post("blockinfo", { block: blockInfo(uid) });
        return;
      case "slide": {
        var sw = swiperOf(root), list = slidesOf(sw), i = v && v.i;
        if (!list.length || !(i >= 0 && i < list.length)) return;
        var cur = list[i];
        if (v.op === "add") { var copy = cur.cloneNode(true); stamp(copy); cur.after(copy); }
        else if (v.op === "del") { if (list.length <= 1) return; cur.remove(); }
        else if (v.op === "up" && i > 0) list[i - 1].before(cur);
        else if (v.op === "down" && i < list.length - 1) list[i + 1].after(cur);
        else return;
        post("change", { uid: uid, html: serialize(uid), reload: true });
        post("blockinfo", { block: blockInfo(uid) });
        return;
      }
      case "consent": {
        var c = consentOf(root);
        if (!c) return;
        var show = !(v && v.show === false);
        c.box.style.display = show ? "" : "none"; if (!c.box.getAttribute("style")) c.box.removeAttribute("style");
        if (show && v && v.required) c.inp.setAttribute("required", ""); else c.inp.removeAttribute("required");
        post("change", { uid: uid, html: serialize(uid), reload: true });
        post("blockinfo", { block: blockInfo(uid) });
        return;
      }
      case "lnb": {
        var ln = root.querySelector(".lnb");
        if (!ln) return;
        if (v && /^\d+(-\d+)?$/.test(String(v))) ln.setAttribute("data-am-lnb", String(v)); else ln.removeAttribute("data-am-lnb");
        post("change", { uid: uid, html: serialize(uid), reload: true });
        post("blockinfo", { block: blockInfo(uid) });
        return;
      }
      case "contentVideo": {
        var pv = prist(uid, v && v.k);
        if (!pv || !/^(IFRAME|VIDEO)$/.test(pv.tagName)) return;
        var nv = buildVideo(pv, String(v.url || "").trim(), !!v.loop, !!v.autoplay);
        if (!nv) { post("notice", { text: "영상 주소를 확인해 주세요. YouTube·Vimeo 주소나 https로 시작하는 mp4 주소를 넣을 수 있습니다(재생 버튼형 영상은 mp4만)." }); return; }
        pv.replaceWith(nv);
        post("change", { uid: uid, html: serialize(uid), reload: true });
        post("blockinfo", { block: blockInfo(uid) });
        return;
      }
      case "swiperOpts": {
        var sw2 = swiperOf(root);
        if (!sw2) return;
        var any = false;
        SW_KEYS.forEach(function (k) {
          var val = v && v[k] != null ? String(v[k]) : "";
          if (val) { sw2.setAttribute("data-am-sw-" + k, val); any = true; } else sw2.removeAttribute("data-am-sw-" + k);
        });
        if (any) sw2.setAttribute("data-am-sw", "1"); else sw2.removeAttribute("data-am-sw");
        post("change", { uid: uid, html: serialize(uid), reload: true });
        post("blockinfo", { block: blockInfo(uid) });
        return;
      }
      case "vis": var map = { logo: ".header-title, .footer-logo", menu: ".header-gnb, .header-center", btn: ".header-utils .btnset, .header-utils .btn", allmenu: ".header-utils .allmenu" };
        if (map[v.key]) toggleVis(uid, map[v.key], v.show); break;
      default: return;
    }
    changed(uid);
    post("blockinfo", { block: blockInfo(uid) });
  }

  window.addEventListener("message", function (e) {
    if (e.source !== parentWin) return;
    var m = e.data || {};
    switch (m.type) {
      case "am:mode": editOn = !!m.edit; document.documentElement.classList.toggle("am-off", !editOn); if (!editOn) { if (editing) finishText(); clearSel(); tools.style.display = "none"; } break;
      case "am:apply": applyEl(m); break;
      case "am:block": applyBlock(m); break;
      case "am:css": var st = document.querySelector('style[data-am-css="' + m.uid + '"]'); if (st) st.textContent = m.css || ""; break;
      case "am:style": var g = document.getElementById("am-style-guide"); if (g) g.textContent = m.css || ""; break;
      case "am:scrollTo": window.scrollTo(0, m.y || 0); break;
      case "am:focus": var r = liveRoot(m.uid); if (r) { r.scrollIntoView({ block: "start", behavior: "smooth" }); select(r, true); } break;
      case "am:deselect": if (editing) finishText(); clearSel(); break;
      case "am:selectK": var t = liveAll(m.uid, m.k)[0]; if (t) { t.scrollIntoView({ block: "center", behavior: "smooth" }); select(t, true); } break;
    }
  });
  var scrollT = null;
  window.addEventListener("scroll", function () { clearTimeout(scrollT); scrollT = setTimeout(function () { post("scroll", { y: window.scrollY }); }, 150); if (sel) { var el = liveAll(sel.uid, sel.k)[0]; if (el) placeLabel(el); } }, { passive: true });
  window.addEventListener("load", function () { post("ready", { blocks: Object.keys(pristine).map(blockInfo) }); });
})();
