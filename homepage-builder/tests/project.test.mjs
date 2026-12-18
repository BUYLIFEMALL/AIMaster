import { createRequire } from "node:module"; const require = createRequire(import.meta.url);
import { test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { extractTexts, extractImages, applyOverrides, sanitizeDoc, orderBlocks, isImageRef } from "../src/lib/project.ts";
import { makeZip, crc32 } from "../src/lib/zip.ts";

const html = `<div class="b"><h2>안녕 <b>세상</b></h2><p>설명 &amp; 소개</p><script>var a="x"</script><img src="../../resources/images/a.webp"><div style="background:url('../../resources/images/b.webp')"></div><span> </span></div>`;

test("글 조각과 그림 자리를 순서대로 뽑는다", () => {
  assert.deepEqual(extractTexts(html), ["안녕", "세상", "설명 & 소개"]);
  assert.deepEqual(extractImages(html), ["../../resources/images/a.webp", "../../resources/images/b.webp"]);
});

test("덮어쓰기는 지정한 번호만 바꾸고 구조를 지킨다", () => {
  const out = applyOverrides(html, { "1": "<우리>", "2": "줄1\n줄2" }, { "1": "obj:homepage-builder-user/11111111-1111-1111-1111-111111111111/p/x.webp" }, (v) => v.startsWith("obj:") ? "https://s/x.webp" : v);
  assert.match(out, /<h2>안녕 <b>&lt;우리&gt;<\/b><\/h2>/);
  assert.match(out, /<p>줄1 줄2<\/p>/);
  assert.match(out, /src="\.\.\/\.\.\/resources\/images\/a\.webp"/);
  assert.match(out, /url\('https:\/\/s\/x\.webp'\)/);
  assert.match(out, /<script>var a="x"<\/script>/);
  assert.equal(extractTexts(out).length, 3);
});

test("문서 검사는 잘못된 값을 버린다", () => {
  const d = sanitizeDoc({ title: " 내 사이트 ", blocks: [
    { uid: "a1", blockId: 5, area: "content", texts: { "0": "x", bad: "y" }, images: { "0": "javascript:alert(1)", "1": "https://ok.example/a.webp" } },
    { uid: "a1", blockId: 6, area: "content" }, { uid: "b2", blockId: -1, area: "content" }, { uid: "c3", blockId: 7, area: "side" },
  ] });
  assert.equal(d.title, "내 사이트");
  assert.equal(d.blocks.length, 1);
  assert.deepEqual(d.blocks[0].texts, { "0": "x" });
  assert.deepEqual(d.blocks[0].images, { "1": "https://ok.example/a.webp" });
  assert.equal(isImageRef("obj:other/../x"), false);
});

test("헤더·본문·푸터 순서", () => {
  const o = orderBlocks([{ area: "footer", n: 1 }, { area: "content", n: 2 }, { area: "header", n: 3 }, { area: "content", n: 4 }]);
  assert.deepEqual(o.map((b) => b.n), [3, 2, 4, 1]);
});

test("ZIP은 표준 도구로 풀린다", () => {
  assert.equal(crc32(new TextEncoder().encode("123456789")), 0xcbf43926);
  const zip = makeZip([{ path: "index.html", data: new TextEncoder().encode("<h1>한글</h1>") }, { path: "assets/1/a.txt", data: new Uint8Array([1, 2, 3]) }]);
  const fs = require("node:fs"); const os = require("node:os"); const path = require("node:path");
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "hbzip-"));
  fs.writeFileSync(path.join(dir, "t.zip"), zip);
  const list = execFileSync("python", ["-c", "import zipfile,sys;z=zipfile.ZipFile(sys.argv[1]);print(z.testzip());print(z.read('index.html').decode())", path.join(dir, "t.zip")]).toString();
  assert.match(list, /^None/);
  assert.match(list, /<h1>한글<\/h1>/);
});
