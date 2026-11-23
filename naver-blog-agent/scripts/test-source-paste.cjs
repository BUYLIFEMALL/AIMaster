// 2026-11-23 (CC-BLOG-01): 원문 붙여넣기 칸 — 티스토리 BLK-F4 규칙(100~20,000자, 출처 주소 선택)을 에이전트 근거 자료에 넣는다.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const ts = require('typescript');
const { test } = require('node:test');
const load = (file, deps = {}) => {
  const m = { exports: {} };
  const js = ts.transpileModule(fs.readFileSync(path.join(__dirname, '../src/lib', file), 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 } }).outputText;
  new Function('require', 'module', 'exports', js)(n => deps[n] || require(n), m, m.exports);
  return m.exports;
};
const ground = load('ai/sourceGrounding.ts');
const lib = load('referenceUrls.ts', { './ai/sourceGrounding': ground });

test('paste: empty means not used, length is 100~20,000', () => {
  assert.equal(lib.normalizeSourcePaste(undefined, undefined), null);
  assert.equal(lib.normalizeSourcePaste('   ', 'https://a.com'), null);
  assert.throws(() => lib.normalizeSourcePaste('가'.repeat(99)), lib.ReferenceInputError);
  assert.throws(() => lib.normalizeSourcePaste('가'.repeat(20_001)), /100~20,000자/);
  assert.throws(() => lib.normalizeSourcePaste(42), lib.ReferenceInputError);
  assert.equal(lib.normalizeSourcePaste(` ${'가'.repeat(100)} `).text, '가'.repeat(100));
});
test('paste link: http(s) only, broken or other schemes dropped', () => {
  const body = '본문'.repeat(60);
  assert.equal(lib.normalizeSourcePaste(body, ' https://news.example.com/a ').link, 'https://news.example.com/a');
  assert.equal(lib.normalizeSourcePaste(body, 'javascript:alert(1)').link, '');
  assert.equal(lib.normalizeSourcePaste(body, 'http://').link, '');
  assert.equal(lib.normalizeSourcePaste(body, 42).link, '');
});
test('merged grounding puts pasted text first with its own label and stays within 4,000 chars', () => {
  const paste = lib.normalizeSourcePaste('붙'.repeat(5000), 'https://news.example.com/a');
  const pages = [{ url: 'https://b.com', text: '나'.repeat(5000) }];
  const merged = lib.mergeReferenceMaterial('글감 요약', pages, '', paste);
  assert.ok(merged.startsWith('글감 요약'));
  assert.ok(merged.indexOf('[회원이 붙여 넣은 원문] https://news.example.com/a') < merged.indexOf('[참고 URL 1] https://b.com'));
  assert.ok(merged.length <= ground.MAX_SOURCE_CHARS);
  assert.ok((merged.match(/붙/g) || []).length >= 1000, 'pasted text keeps a large share');
});
test('paste alone gets up to 3,000 chars; no link means no address in label', () => {
  const merged = lib.mergeReferenceMaterial(undefined, [], '', lib.normalizeSourcePaste('붙'.repeat(5000)));
  assert.ok(merged.startsWith('[회원이 붙여 넣은 원문]\n'));
  assert.equal(merged.split('\n')[1].length, 3000);
});
test('without paste the old output is unchanged', () => {
  const pages = [{ url: 'https://a.com', text: '가'.repeat(300) }];
  assert.equal(lib.mergeReferenceMaterial('글감', pages, '', null), lib.mergeReferenceMaterial('글감', pages));
});
