// 2026-11-23 (CC-BLOG-01): 참고 자료를 읽지 못했을 때 「원문 붙여넣기」 칸으로 바로 안내한다.
// 외부 호출 0: 문구를 만드는 함수와 작성 화면의 연결만 대조한다.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const ts = require('typescript');

const ROOT = path.join(__dirname, '..');
function loadTs(file) {
  const source = fs.readFileSync(path.join(ROOT, file), 'utf8');
  const output = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText;
  const module = { exports: {} };
  const req = (name) => (name === './readFailCopy' ? loadTs('utils/news/readFailCopy.ts') : {});
  vm.runInThisContext(`(function (exports, require, module) { ${output}\n})`)(module.exports, req, module);
  return module.exports;
}

const { sourceWarningNotice } = loadTs('utils/news/sourceWarning.ts');
const WARN = ['https://example.com/a: 본문을 읽지 못했습니다.'];

test('붙여넣기를 아직 쓰지 않았으면 붙여넣기 칸으로 갈지 묻는다', () => {
  const notice = sourceWarningNotice(WARN, false);
  assert.equal(notice.offerPaste, true);
  assert.match(notice.message, /example\.com\/a/);
  assert.match(notice.message, /원문 붙여넣기/);
  // 다시 만들면 새 글이 하나 더 생기고 AI 요금이 다시 든다는 점을 숨기지 않는다.
  assert.match(notice.message, /새 글/);
  assert.match(notice.message, /요금/);
});

test('이미 붙여넣기를 썼으면 묻지 않고 알리기만 한다', () => {
  const notice = sourceWarningNotice(WARN, true);
  assert.equal(notice.offerPaste, false);
  assert.match(notice.message, /example\.com\/a/);
  assert.doesNotMatch(notice.message, /확인을 누르면/);
});

test('경고가 없으면 아무것도 보여 주지 않는다', () => {
  assert.equal(sourceWarningNotice([], false), null);
  assert.equal(sourceWarningNotice(undefined, false), null);
});

test('작성 화면은 확인 때 이동하지 않고 붙여넣기 칸으로 간다', () => {
  const page = fs.readFileSync(path.join(ROOT, 'app/write/ai-form/page.tsx'), 'utf8');
  assert.match(page, /sourceWarningNotice\(data\.sourceWarnings, Boolean\(sourcePaste\.trim\(\)\)\)/);
  assert.match(page, /window\.confirm\(notice\.message\)/);
  assert.match(page, /getElementById\('source-paste'\)/);
});
