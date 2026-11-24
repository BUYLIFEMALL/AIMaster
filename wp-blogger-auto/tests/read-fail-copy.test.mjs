import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

// 2026-11-24 (CC-BLOG-01): 참고 주소를 못 읽었을 때 원고 화면 안내를 공용 문장(src/lib/readFailCopy.ts, 기준 tistory-auto-blog)으로 통일.
// 이 프로그램에는 「원문 붙여넣기」 칸이 없으므로 붙여넣기 안내 대신 이유만 알린다.
const page = readFileSync(new URL("../src/app/(dashboard)/posts/[id]/page.tsx", import.meta.url), "utf8");

test("skipped-reference banner uses the shared sentences without a paste hint", () => {
  assert.match(page, /from "@\/lib\/readFailCopy"/);
  const at = page.indexOf("{sp.skipped &&");
  assert.ok(at > 0);
  const line = page.slice(at, page.indexOf("\n", at));
  assert.match(line, /\{READ_FAIL_HEAD\} \{READ_FAIL_SKIPPED\} \{READ_FAIL_REASON\}/);
  assert.doesNotMatch(line, /READ_FAIL_PASTE_HINT/);
});
