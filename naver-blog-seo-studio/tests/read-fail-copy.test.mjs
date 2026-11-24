import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

// 2026-11-24 (CC-BLOG-01): 자료 모으기에서 일부 주소를 못 읽으면 공용 문장(lib/readFailCopy.ts, 기준 tistory-auto-blog)으로 붙여넣기 칸을 안내한다.
const view = readFileSync(new URL("../components/studio/ResearchView.tsx", import.meta.url), "utf8");

test("research notice adds the shared paste hint only when some sources failed", () => {
  assert.match(view, /from "@\/lib\/readFailCopy"/);
  assert.match(view, /result\.warnings\?\.length \? ` \$\{READ_FAIL_HEAD\} \(\$\{result\.warnings\.join\(" \/ "\)\}\) \$\{READ_FAIL_PASTE_HINT\}` : ""/);
});
