// 펼친 선택 목록 항목이 어두운 바탕·밝은 글자로 보이는지(2026-11-28 주인님 「모델명 안 보이는 부분 보이도록」).
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile, readdir } from "node:fs/promises";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const SRC = new URL("../src/", import.meta.url);
const read = (p) => readFile(new URL(p, SRC), "utf8");

async function walk(dir) {
  const out = [];
  for (const e of await readdir(dir, { withFileTypes: true })) {
    const p = join(dir, e.name);
    if (e.isDirectory()) out.push(...(await walk(p)));
    else if (/\.tsx$/.test(e.name)) out.push(p);
  }
  return out;
}

test("전체 스타일: 어두운 색 체계와 선택 목록 항목 색", async () => {
  const css = await read("app/globals.css");
  const root = css.match(/:root \{([\s\S]*?)\n\}/);
  assert.ok(root && /color-scheme:\s*dark;/.test(root[1]), ":root에 color-scheme: dark");
  const rule = css.match(/select option,\s*select optgroup \{([\s\S]*?)\}/);
  assert.ok(rule, "모든 선택 목록 항목에 적용되는 규칙");
  assert.ok(/background-color:\s*var\(--surface\);/.test(rule[1]), "항목 바탕 = 어두운 면 색");
  assert.ok(/color:\s*var\(--ink\);/.test(rule[1]), "항목 글자 = 밝은 글자색");
  assert.ok(!/\.app-main\s+select option/.test(css), "본문 밖(대화창 등) 목록도 빠지지 않게 범위를 좁히지 않는다");
});

test("화면 코드: 선택 목록 항목을 밝은 바탕·어두운 글자로 덮어쓰지 않는다", async () => {
  const files = await walk(fileURLToPath(SRC));
  let selects = 0;
  for (const f of files) {
    const src = await readFile(f, "utf8");
    selects += (src.match(/<select\b/g) ?? []).length;
    for (const m of src.matchAll(/<(?:select|option)\b[^>]*className=(?:"([^"]*)"|\{[^}]*\})/g)) {
      const cls = m[1] ?? m[0];
      assert.ok(!/\bbg-white\b|\bbg-(?:gray|slate|zinc|neutral)-(?:50|100|200)\b|color-scheme:light/.test(cls), `${f}: 밝은 목록 바탕 지정 ${cls}`);
    }
  }
  assert.ok(selects >= 4, `선택 목록을 찾았다(${selects}개)`);
});
