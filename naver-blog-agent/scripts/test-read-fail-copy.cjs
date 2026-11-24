// 2026-11-24 (CC-BLOG-01): 참고 URL 읽기 실패 알림 문구를 공용 사본 src/lib/readFailCopy.ts(기준 tistory-auto-blog)로 통일.
const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const page = fs.readFileSync(path.join(__dirname, "../src/app/(dashboard)/page.tsx"), "utf8");

test("dashboard imports the shared read-fail copy", () => {
  assert.match(page, /from "@\/lib\/readFailCopy"/);
});

test("reference failure notice uses the shared sentences, paste hint only when nothing was pasted", () => {
  const at = page.indexOf("data.referenceFailed.length?");
  assert.ok(at > 0);
  const line = page.slice(at, page.indexOf("\n", at));
  assert.match(line, /READ_FAIL_HEAD/);
  assert.match(line, /READ_FAIL_SKIPPED/);
  assert.match(line, /sourcePaste\.trim\(\) \? "" : ` \$\{READ_FAIL_PASTE_HINT\} \$\{READ_FAIL_REGEN_COST\}`/);
});
