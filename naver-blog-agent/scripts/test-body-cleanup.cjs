// 2026-11-24 (CC-BLOG-01, IMPROVEMENTS 332·337·342 후보): AI가 본문 첫 줄에 제목을 한 번 더 쓰면 지운다.
// 첫 줄이 제목과 같을 때만(띄어쓰기·문장부호·굵게·따옴표 차이는 무시) 지우고, 다른 내용이 섞였거나 둘째 줄 이후면 그대로 둔다.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const ts = require('typescript');
const test = require('node:test');

const src = fs.readFileSync(path.join(__dirname, '../src/lib/ai/bodyCleanup.ts'), 'utf8');
const js = ts.transpileModule(src, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText;
const mod = { exports: {} };
vm.runInNewContext(js, { module: mod, exports: mod.exports, String, RegExp });
const clean = (...a) => mod.exports.cleanGeneratedBody(...a);
const title = '2026년 캠핑 의자 고르는 법, 이것만 보세요';

test('first line equal to the title is removed', () => {
  assert.equal(clean(`${title}\n\n첫 문단입니다.`, title), '첫 문단입니다.');
});

test('punctuation, spacing, bold and quotes do not matter', () => {
  assert.equal(clean('**2026년 캠핑의자 고르는 법 — 이것만 보세요!**\n첫 문단입니다.', title), '첫 문단입니다.');
  assert.equal(clean('「2026년 캠핑 의자 고르는 법, 이것만 보세요」\n첫 문단입니다.', title), '첫 문단입니다.');
});

test('a markdown heading and then the title are both handled once', () => {
  assert.equal(clean(`# ${title}\n첫 문단입니다.`, title), '첫 문단입니다.');
});

test('a longer first sentence that merely starts with the title is kept', () => {
  const body = `${title}에 대해 오늘 정리해 드립니다.\n둘째 줄`;
  assert.equal(clean(body, title), body);
});

test('the title later in the body is kept', () => {
  const body = `첫 문단입니다.\n${title}\n셋째 줄`;
  assert.equal(clean(body, title), body);
});

test('without a title the old behaviour is unchanged', () => {
  assert.equal(clean(`${title}\n첫 문단입니다.`), `${title}\n첫 문단입니다.`);
  assert.equal(clean('[SECTION - A]\n본문', title), '[SECTION - A]\n본문');
});

test('pipeline passes the final title at both call sites', () => {
  const pipe = fs.readFileSync(path.join(__dirname, '../src/lib/ai/pipeline.ts'), 'utf8');
  assert.match(pipe, /cleanGeneratedBody\(writerRaw, researchData\.finalTitle\)/);
  assert.match(pipe, /cleanGeneratedBody\(humanizedArticle, researchData\.finalTitle\)/);
});
