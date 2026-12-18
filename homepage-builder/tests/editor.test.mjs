// 캔버스 편집기용 저장 형식·안전 검사·옵션 CSS 시험
import { test } from "node:test";
import assert from "node:assert/strict";
import { blockOptionsCss, cleanOpts, findRefs, resolveRefs, sanitizeBlockHtml, sanitizeBlockCss, sanitizeDoc, styleCss } from "../src/lib/project.ts";
import { withBlockId } from "../src/lib/render.ts";

test("편집본 HTML에서 실행 코드를 뺀다", () => {
  const out = sanitizeBlockHtml('<div class="a" onclick="x()"><script>alert(1)</script><a href="javascript:alert(1)">t</a><iframe src="https://evil.com"></iframe><div class="video_bg"><iframe src="https://www.youtube.com/embed/abc"></iframe></div></div>');
  assert.ok(!/onclick|<script|javascript:|evil\.com/i.test(out));
  assert.ok(out.includes("youtube.com/embed/abc"));
});

test("블록 CSS의 위험 구문을 뺀다", () => {
  assert.equal(sanitizeBlockCss("@import url(x);a{b:c}</style><script>"), "a{b:c}><script>".replace("><script>", "><script>"));
  assert.ok(!/expression\(/.test(sanitizeBlockCss("a{width:expression(1)}")));
});

test("블록 옵션은 알려진 값만 남긴다", () => {
  assert.deepEqual(cleanOpts({ padTop: "40", hideMo: true, bgColor: "red", position: "sticky", overlayOpacity: 150, logoH: 3 }), { padTop: 40, hideMo: true, logoH: 3 });
});

test("블록 옵션 CSS를 만든다", () => {
  const css = blockOptionsCss("#27184-u1", { padTop: 40, padBottomMo: 10, bgColor: "#112233", overlayOpacity: 50, hideMo: true, position: "fixed" });
  assert.match(css, /#27184-u1\{[^}]*padding-top:40px/);
  assert.match(css, /position:fixed !important/);
  assert.match(css, /block_overlay\{[^}]*opacity:0\.5/);
  assert.match(css, /@media \(max-width:992px\)\{#27184-u1\{padding-bottom:10px\}\}/);
  assert.match(css, /display:none !important/);
});

test("스타일 가이드 값을 :root 변수로", () => {
  assert.equal(styleCss({ primary: "#102030" }), ":root{--primary:#102030;--primary-rgb:16,32,48;}");
  assert.equal(styleCss(undefined), "");
});

test("문서 저장 때 편집본·옵션·스타일을 검사해 남긴다", () => {
  const d = sanitizeDoc({ title: "t", style: { primary: "#fff", bogus: "#000", font: "ff-ko2" }, blocks: [{ uid: "u1", blockId: 1, area: "content", html: "<div class=\"x\" onload=\"a()\">hi</div>", opts: { padTop: 10 } }] });
  assert.equal(d.blocks[0].html, '<div class="x">hi</div>');
  assert.deepEqual(d.blocks[0].opts, { padTop: 10 });
  assert.deepEqual(d.style, { primary: "#fff", font: "ff-ko2" });
});

test("회원 그림 참조를 찾고 바꾼다", () => {
  const ref = "obj:homepage-builder-user/123e4567-e89b-12d3-a456-426614174000/p/a.webp";
  const html = `<img src="${ref}"><div style="background:url(${ref})">`;
  assert.equal(findRefs(html).length, 2);
  assert.ok(!resolveRefs(html, () => "https://x/y.webp").includes("obj:"));
});

test("최상위 요소에 블록 id와 편집 표시를 붙인다(이미 있는 id는 바꿈)", () => {
  assert.equal(withBlockId('<section class="a" id="old">x</section>', "1-u", "u"), '<section class="a" id="1-u" data-am-uid="u">x</section>');
  assert.equal(withBlockId('<div class="a">x</div>', "1-u"), '<div class="a" id="1-u">x</div>');
});

import { pageBlocks, pageMeta, allBlocks } from "../src/lib/project.ts";
import { buildDocument } from "../src/lib/render.ts";

test("여러 페이지: 검사·헤더푸터 공유·uid 중복 제거", () => {
  const d = sanitizeDoc({
    title: "사이트", seo: { title: "메인 제목" }, site: { seo: { desc: "공통 설명" }, favicon: "javascript:x" },
    blocks: [{ uid: "h", blockId: 1, area: "header" }, { uid: "c", blockId: 2, area: "content" }, { uid: "f", blockId: 3, area: "footer" }],
    pages: [
      { id: "p1", name: "회사소개", file: "about", seo: { desc: "<b>소개</b>" }, blocks: [{ uid: "c", blockId: 9, area: "content" }, { uid: "c2", blockId: 4, area: "content" }, { uid: "h2", blockId: 5, area: "header" }] },
      { id: "p2", name: "중복", file: "about", blocks: [] },
      { id: "p3", name: "나쁜 파일", file: "index", blocks: [] },
    ],
  });
  assert.equal(d.pages.length, 1);
  assert.deepEqual(d.pages[0].blocks.map((b) => b.uid), ["c2"]);
  assert.equal(d.site.favicon, undefined);
  assert.deepEqual(pageBlocks(d, "p1").map((b) => b.uid), ["h", "c2", "f"]);
  assert.equal(pageBlocks(d, "없음"), null);
  assert.equal(allBlocks(d).length, 4);
  assert.equal(pageMeta(d).title, "메인 제목");
  assert.equal(pageMeta(d, "p1").title, "회사소개 | 사이트");
  assert.equal(pageMeta(d, "p1").desc, "b소개/b");
  assert.equal(pageMeta(d).desc, "공통 설명");
});

test("문서 head에 검색·공유 정보", () => {
  const html = buildDocument([], { title: "제목", assetBase: ".", meta: { desc: 'a"b', ogImage: "./media/x.webp", favicon: "./media/f.png" } });
  assert.match(html, /<meta name="description" content="a&quot;b" \/>/);
  assert.match(html, /<meta property="og:image" content="\.\/media\/x\.webp" \/>/);
  assert.match(html, /<link rel="icon" href="\.\/media\/f\.png" \/>/);
});

test("스타일 가이드 글자 크기(PC·모바일)", () => {
  const d = sanitizeDoc({ title: "t", blocks: [], style: { "fs-h1": "6rem", "fs-h1-mo": "40px", "fs-h9": "1rem", "fs-p1": "big" } });
  assert.deepEqual(d.style, { "fs-h1": "6rem", "fs-h1-mo": "40px" });
  assert.equal(styleCss(d.style), ":root{--fs-h1:6rem;}@media (max-width:992px){:root{--fs-h1:40px;}}");
});

test("PC 크기만 바꾸면 모바일은 원래 크기 유지", () => {
  assert.equal(styleCss({ "fs-h2": "5rem" }), ":root{--fs-h2:5rem;}@media (max-width:992px){:root{--fs-h2:3.6rem;}}");
});

import { rewriteForms } from "../src/lib/render.ts";

test("폼 제출 주소: 원본 서버 주소를 회원 받는 곳으로", () => {
  const src = '<form target="_blank" action="https://api.imbackend.com/fn/v1/form.form" method="POST" data-form-title="문의"><input></form><form action="https://ok.example/x" method="POST"></form>';
  const a = rewriteForms(src, "https://script.google.com/macros/s/abc/exec");
  assert.ok(!a.includes("imbackend"));
  assert.match(a, /action="https:\/\/script\.google\.com\/macros\/s\/abc\/exec" data-am-form="1"/);
  assert.match(a, /action="https:\/\/ok\.example\/x"/);
  assert.ok(!/target="_blank" action="https:\/\/script/.test(a));
  const b = rewriteForms(a, undefined);
  assert.match(b, /action="" data-am-form="1"/);
  const html = buildDocument([{ area: "content", code: { id: "1", templateId: 1, html: '<div class="x"><form action="" method="POST"></form></div>', css: "", js: "" } }], { title: "t", assetBase: "." });
  assert.match(html, /문의 받는 곳이 아직 연결되지/);
  assert.equal(sanitizeDoc({ title: "t", blocks: [], site: { formUrl: "https://api.imbackend.com/x" } }).site, undefined);
});

test("슬라이드 설정: data-am-sw가 있을 때만 Swiper 감싸기 스크립트를 넣는다", () => {
  const code = (html) => ({ id: "1", templateId: 1, html, css: "", js: "" });
  const without = buildDocument([{ area: "content", code: code('<section class="x"><div class="swiper"></div></section>') }], { title: "t", assetBase: "." });
  assert.ok(!without.includes("O.__am"));
  const withSw = buildDocument([{ area: "content", code: code('<section class="x"><div class="swiper" data-am-sw="1" data-am-sw-effect="fade"></div></section>') }], { title: "t", assetBase: "." });
  const kit = withSw.indexOf("aimaster.js"), wrap = withSw.indexOf("O.__am");
  assert.ok(kit > 0 && wrap > kit, "kit 스크립트 뒤, 블록 스크립트 앞");
  assert.ok(sanitizeBlockHtml('<div class="swiper" data-am-sw-loop="1">').includes('data-am-sw-loop="1"'));
});

test("버튼 스타일: 모양별 색·둥글기·높이를 CSS로 만든다", () => {
  const st = sanitizeDoc({ title: "t", blocks: [], style: { "btn-primary-bg": "#ff0000", "btn-primary-hcolor": "#00ff00", "btn-radius": "2rem", "ht-md": "5rem", "btn-nope-bg": "#000000", "btn-dark-bg": "red;}" } }).style;
  assert.deepEqual(Object.keys(st).sort(), ["btn-primary-bg", "btn-primary-hcolor", "btn-radius", "ht-md"]);
  const css = styleCss(st);
  assert.match(css, /\.btnset\.btnset-primary\{background-color:#ff0000;\}/);
  assert.match(css, /\.btnset\.btnset-primary:hover\{color:#00ff00;\}/);
  assert.match(css, /\.btnset:not\(\.btnset-round\)\{border-radius:2rem;\}/);
  assert.match(css, /:root\{--ht-md:5rem;\}/);
  assert.match(css, /@media \(max-width:992px\)\{:root\{--ht-md:4rem;\}\}/);
});

test("LNB: 본문에 LNB가 있을 때만 연결 스크립트, 페이지 파일 표시", () => {
  const code = (html) => ({ id: "1", templateId: 1, html, css: "", js: "" });
  const a = buildDocument([{ area: "content", code: code('<section class="x"><nav class="lnb lnb-type-dropdown"></nav></section>') }], { title: "t", assetBase: ".", pageFile: "about.html" });
  assert.match(a, /<body data-am-page="about.html">/);
  assert.ok(a.includes("data-am-lnb"));
  const b = buildDocument([{ area: "content", code: code('<section class="x"><div class="lnbx"></div></section>') }], { title: "t", assetBase: ".", pageFile: "bad name" });
  assert.ok(!b.includes("data-am-lnb") && b.includes("<body>"));
});
