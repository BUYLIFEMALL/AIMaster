// 2026-11-24 (CC-BLOG-01): 주소 읽기 실패 안내 문구 공용화(READ-FAIL-COPY) — 기준 utils/news/readFailCopy.ts.
// 외부 호출 0: 공용 문장·목록 정리와, 티스토리 확인 창 문장이 예전과 한 글자도 같은지 대조한다.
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

const copy = loadTs('utils/news/readFailCopy.ts');
const { sourceWarningNotice } = loadTs('utils/news/sourceWarning.ts');

test('공용 문장은 붙여넣기 칸 이름과 다시 만들 때 요금을 그대로 알린다', () => {
  assert.equal(copy.READ_FAIL_HEAD, '일부 참고 자료를 읽지 못했습니다.');
  assert.match(copy.READ_FAIL_PASTE_HINT, /「원문 붙여넣기」 칸/);
  assert.match(copy.READ_FAIL_REGEN_COST, /새 글이 하나 더 생기며 AI 요금도 다시 듭니다/);
  assert.match(copy.READ_FAIL_SKIPPED, /읽은 자료만으로/);
  assert.match(copy.READ_FAIL_REASON, /로그인/);
});

test('readFailList: 문자열만 남기고 빈 값·같은 항목은 하나로', () => {
  assert.deepEqual(copy.readFailList(['a', ' ', 'a', 3, null, 'b ']), ['a', 'b']);
  assert.deepEqual(copy.readFailList('a'), []);
});

test('티스토리 확인 창 문장은 공용화 전과 똑같다', () => {
  const WARN = ['https://example.com/a: 본문을 읽지 못했습니다.'];
  const head = `글은 만들었지만 일부 참고 자료를 읽지 못했습니다.\n\n${WARN[0]}`;
  assert.deepEqual(sourceWarningNotice(WARN, true), { message: head, offerPaste: false });
  assert.deepEqual(sourceWarningNotice(WARN, false), {
    offerPaste: true,
    message:
      `${head}\n\n` +
      '읽지 못한 자료는 그 페이지의 본문을 복사해 「원문 붙여넣기」 칸에 넣으면 근거로 쓸 수 있습니다.\n' +
      '확인을 누르면 이 화면에 남아 붙여넣기 칸으로 이동합니다. 방금 만든 글은 보관함에 그대로 있고, 다시 만들면 새 글이 하나 더 생기며 AI 요금도 다시 듭니다.\n' +
      '취소를 누르면 방금 만든 글로 이동합니다.',
  });
});

test('공용 기준 등록부에 read-fail-copy(사본 3곳)가 있다', () => {
  const registry = fs.readFileSync(path.join(ROOT, '..', 'scripts', 'check-shared-modules.mjs'), 'utf8');
  const at = registry.indexOf('id: "read-fail-copy"');
  assert.ok(at > 0);
  const entry = registry.slice(at, registry.indexOf('}', at));
  assert.match(entry, /tistory-auto-blog\/utils\/news\/readFailCopy\.ts/);
  for (const copyPath of ['naver-blog-agent/src/lib/readFailCopy.ts', 'naver-blog-seo-studio/lib/readFailCopy.ts', 'wp-blogger-auto/src/lib/readFailCopy.ts']) {
    assert.ok(entry.includes(copyPath), copyPath);
  }
});
