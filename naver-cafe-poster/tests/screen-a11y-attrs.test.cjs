// SUBM-20261208-23: Perplexity 설정 화면의 포커스 링과 상태 안내 역할(동작·문구 변경 없음).
const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const path = require("node:path");
const { test } = require("node:test");

const source = readFileSync(path.join(__dirname, "..", "src/components/settings/PerplexityPreference.tsx"), "utf8").replace(/\r\n/g, "\n");

test("model selects show a keyboard focus ring", () => {
  assert.match(source, /const selectClass =\n\s*'[^']*focus-visible:ring-2 focus-visible:ring-blue-500\/40'/);
  assert.equal((source.match(/className=\{selectClass\}/g) ?? []).length >= 2, true);
});

test("check results, errors and save notices are announced", () => {
  assert.match(source, /listed\.size > 0 && <span role="status" [^>]*>✓ 이 키의 등급으로/);
  assert.match(source, /\(check\.kind === 'error' \|\| emptyList\) && \(\n\s*<div role="alert" /);
  assert.match(source, /\{savedError && <p role="alert" [^>]*>⚠️ \{savedError\}<\/p>\}\n\s*<p className=/);
});

test("only the changing save notice is a live region; the fixed guidance stays outside it (r2)", () => {
  const live = source.match(/<span role="status" aria-live="polite">\n([\s\S]*?)\n\s*<\/span>\n\s*글감 수집 화면의 Perplexity 검색이/);
  assert.ok(live, "status span must close right before the fixed guidance");
  for (const kind of ["saved", "failed", "invalid"]) assert.match(live[1], new RegExp(`notice === '${kind}'`));
  assert.doesNotMatch(live[1], /글감 수집 화면의 Perplexity 검색이/);
  assert.doesNotMatch(source, /<p role="status"/);
});

test("candidate stat cards stack to one column on small screens", () => {
  const page = readFileSync(path.join(__dirname, "..", "src", "app", "(dashboard)", "candidates", "page.tsx"), "utf8");
  assert.match(page, /<div className="mb-6 grid grid-cols-1 gap-3 sm:grid-cols-3">/);
  assert.doesNotMatch(page, /grid grid-cols-3 gap-3/);
});
