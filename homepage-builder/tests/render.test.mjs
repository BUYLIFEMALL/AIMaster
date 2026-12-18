import { test } from "node:test";
import assert from "node:assert/strict";
import { rewriteAssetPaths, withBlockId, buildDocument } from "../src/lib/render.ts";

test("상대 이미지 주소를 템플릿 자산 주소로 바꾼다", () => {
  const s = '<img src="../../resources/images/a.webp"> url(../images/b.webp) "../icons/c.svg"';
  const out = rewriteAssetPaths(s, 117, "/x");
  assert.equal(out, '<img src="/x/assets/117/resources/images/a.webp"> url(/x/assets/117/resources/images/b.webp) "/x/assets/117/resources/icons/c.svg"');
});

test("블록 최상위 div에 블록 id를 붙인다", () => {
  assert.equal(withBlockId('<div class="a-N1">\n<div class="b">', "25334"), '<div class="a-N1" id="25334">\n<div class="b">');
});

test("완성 문서는 헤더·본문·푸터 순서이고 스크립트 닫는 태그를 막는다", () => {
  const code = (id, html, js = "") => ({ id, templateId: 1, name: "N", title: "t", html, css: "", js });
  const doc = buildDocument(
    [{ code: code("3", '<div class="f">F</div>'), area: "footer" }, { code: code("1", '<div class="h">H</div>', 'x="</script>"'), area: "header" }, { code: code("2", '<div class="m">M</div>'), area: "content" }],
    { title: "<t>", assetBase: "/x" },
  );
  assert.ok(doc.indexOf('class="h"') < doc.indexOf('class="m"') && doc.indexOf('class="m"') < doc.indexOf('class="f"'));
  assert.ok(!doc.includes('x="</script>"'));
  assert.ok(doc.includes("<title>t</title>"));
  assert.ok(doc.includes("© BUYLIFE"));
});
