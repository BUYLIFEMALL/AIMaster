import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

// 2026-11-24 (CC-BLOG-01): 「URL에서 가져와 재작성」 글 가져오기가 실패하면 「직접 붙여넣기」 칸으로 바로 옮겨 가는 버튼.
const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), "utf8");
const hook = read("components/studio/useStudio.ts");
const view = read("components/studio/OptimizeView.tsx");
const extract = hook.slice(hook.indexOf("async function extractFromUrl()"), hook.indexOf("async function analyzeExisting()"));

test("a failed fetch marks the failure; starting again or succeeding clears it", () => {
  assert.match(hook, /const \[extractFailed, setExtractFailed\] = useState\(false\);/);
  const start = extract.indexOf("setExtractFailed(false)");
  const fail = extract.indexOf("setExtractFailed(true)");
  assert.ok(start > 0 && start < extract.indexOf("fetch(\"/api/drafts/extract\""), "cleared before calling the server");
  assert.ok(fail > extract.indexOf("catch (error)"), "set only in the failure branch");
});

test("the move button switches to the paste tab and focuses the paste box", () => {
  const go = hook.slice(hook.indexOf("function goToPasteFromUrl()"));
  assert.match(go.slice(0, 600), /setOptimizeMode\("analyze"\)/);
  assert.match(go.slice(0, 600), /getElementById\("analyze-paste"\)/);
  assert.match(hook, /extractFailed,\s*\n\s*goToPasteFromUrl,/);
});

test("the url panel shows the button only after a failure, and the paste box has the id", () => {
  assert.match(view, /\{extractFailed && [^\n]*onClick=\{goToPasteFromUrl\}[^\n]*직접 붙여넣기로 이동/);
  assert.match(view, /<textarea id="analyze-paste" className="optimize-input"/);
});
