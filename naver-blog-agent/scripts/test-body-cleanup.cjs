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

test('outer bold, outer quotes, spacing and sentence-end marks do not matter', () => {
  assert.equal(clean('**2026년 캠핑의자 고르는 법, 이것만 보세요!**\n첫 문단입니다.', title), '첫 문단입니다.');
  assert.equal(clean('「2026년 캠핑 의자 고르는 법, 이것만 보세요」\n첫 문단입니다.', title), '첫 문단입니다.');
  assert.equal(clean('"2026년 캠핑 의자 고르는 법, 이것만 보세요."\n첫 문단입니다.', title), '첫 문단입니다.');
});

// 2026-11-24 Master msg_ef3d3eb90576 · Mac msg_760ff5051673 반례: 의미가 다른 첫 줄은 지우지 않는다.
test('inner symbols, decimals and emoji are compared as they are', () => {
  assert.equal(clean('C# 입문 가이드\n본문', 'C++ 입문 가이드'), 'C# 입문 가이드\n본문');
  assert.equal(clean('버전 12 정리\n본문', '버전 1.2 정리'), '버전 12 정리\n본문');
  assert.equal(clean('부산🚉 여행\n본문', '부산🏖️ 여행'), '부산🚉 여행\n본문');
  assert.equal(clean('2026년 캠핑 의자 고르는 법 — 이것만 보세요\n본문', title), '2026년 캠핑 의자 고르는 법 — 이것만 보세요\n본문', 'different inner punctuation is kept');
  assert.equal(clean('C++ 입문 가이드\n본문', 'C++ 입문 가이드'), '본문', 'exact symbols still match');
});

test('very short titles are never used for removal', () => {
  assert.equal(clean('예.\n본문', '예'), '예.\n본문');
  assert.equal(clean('끝\n끝!\n첫 문단', '끝'), '끝\n끝!\n첫 문단');
});

test('two title-like lines in a row are both kept, even when cleaned twice', () => {
  const body = `${title}\n${title}!\n첫 문단`;
  assert.equal(clean(body, title), body);
  assert.equal(clean(clean(body, title), title), body);
});

test('a body that is only the title is not emptied', () => {
  assert.equal(clean(title, title), title);
  assert.equal(clean(`**${title}**\n\n`, title), `**${title}**`);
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

// 2026-11-24 Master msg_764c3503ed94 · Mac msg_547126f44749: pipeline.ts는 작성 직후(220줄)와 최종(336줄) 두 번 정리한다.
// 두 번 정리해도 한 번 정리한 것과 같아야 하고(원래 둘째 줄이 지워지지 않음), 진짜 제목 반복 줄은 한 번만 지워진다.
const twice = (body, t) => clean(clean(body, t), t);

test('pipeline double cleanup removes a real echo exactly once', () => {
  const raw = `${title}\n\n첫 문단입니다.\n둘째 문단입니다.`;
  assert.equal(clean(raw, title), '첫 문단입니다.\n둘째 문단입니다.');
  assert.equal(twice(raw, title), '첫 문단입니다.\n둘째 문단입니다.');
});

test('double cleanup equals single cleanup for every risky shape', () => {
  const shapes = [
    `${title}\n${title}!\n첫 문단`,
    `${title}\n\n**${title}**\n본문`,
    `**${title}**\n본문 첫 줄\n${title}`,
    `${title}`,
    `${title}\n`,
    `C# 입문 가이드\nC++ 입문 가이드\n본문`,
    `부산🚉 여행\n본문`,
    `예.\n예\n본문`,
  ];
  for (const s of shapes) {
    for (const t of [title, 'C++ 입문 가이드', '부산🏖️ 여행', '예']) {
      assert.equal(twice(s, t), clean(s, t), JSON.stringify({ s, t }));
    }
  }
});

// 2026-11-24 Master msg_a3a33894603e · Mac msg_e0dc4f386a2b: 제목을 넘긴 호출에서는 맨 앞 마크다운 줄(# …)도
// 제목과 실제로 같을 때만 지우고, 지우면 본문이 비는 경우는 남긴다. 제목 없는 기존 호출은 그대로.
test('with a title, only a markdown line that repeats the title is removed', () => {
  assert.equal(clean(`# ${title}\n본문`, title), '본문');
  assert.equal(clean(`## **${title}**\n본문`, title), '본문');
  assert.equal(clean('# 독립 소제목\n본문', title), '# 독립 소제목\n본문');
});

test('an independent subheading survives the pipeline double cleanup', () => {
  const raw = `${title}\n# 독립 소제목\n본문`;
  assert.equal(clean(raw, title), '# 독립 소제목\n본문');
  assert.equal(twice(raw, title), '# 독립 소제목\n본문');
});

test('a body that is only a markdown title line is not emptied', () => {
  assert.equal(clean(`# ${title}`, title), `# ${title}`);
  assert.equal(twice(`# ${title}\n\n`, title), `# ${title}`);
});

test('markdown title echo followed by another echo keeps both', () => {
  const body = `# ${title}\n${title}\n본문`;
  assert.equal(clean(body, title), body);
  assert.equal(twice(body, title), body);
});

test('without a title the old markdown rule is unchanged', () => {
  assert.equal(clean('# 아무 제목\n본문'), '본문');
  assert.equal(clean('# 아무 제목'), '', 'old behaviour kept for title-less callers');
});
