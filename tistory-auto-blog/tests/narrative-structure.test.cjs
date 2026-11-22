// 2026-11-22 (CC-BLOG-01, BLK-F2): 글 전개 구조 선택.
// 외부 호출 0: AI·이미지 함수는 가짜로 바꾸고, AI에 넘어간 지시문(user)만 대조한다.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const ts = require('typescript');

const ROOT = path.join(__dirname, '..');

function loadTs(file, requireMap = {}) {
  const source = fs.readFileSync(path.join(ROOT, file), 'utf8');
  const output = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText;
  const module = { exports: {} };
  vm.runInThisContext(`(function (exports, require, module) { ${output}\n})`)(module.exports, (name) => requireMap[name] || {}, module);
  return module.exports;
}

const ns = loadTs('utils/news/narrativeStructure.ts');
const sourceUrl = loadTs('utils/news/sourceUrl.ts');
const headingDedupe = loadTs('utils/news/headingDedupe.ts');
const lengthPlan = loadTs('utils/news/lengthPlan.ts');

const VALID = {
  제목: '정상 제목', 요약글: '정상 요약입니다.',
  '소제목 1': '하나', '소제목 2': '둘', '소제목 3': '셋', '소제목 4': '넷',
  '문단 1': '본문1', '문단 2': '본문2', '문단 3': '본문3', '문단 4': '본문4',
};

function loadGenerator(structureModule = ns) {
  const prompts = [];
  const same = (value) => value;
  const gen = loadTs('utils/news/generator.ts', {
    './collector': {},
    '@/blog/utils/markdown': { mdLiteToHtml: same, estimateReadingMinutes: () => 1, extractExcerpt: same, formatReadableParagraphs: same },
    './imageGenerator': { generateSegmentImages: async () => [] },
    '@/blog/utils/ai/contentJson': { generateContentJson: async (req) => { prompts.push(req.user); return VALID; } },
    '@/blog/utils/ai/contentModels': { DEFAULT_CONTENT_PROVIDER: 'openai', DEFAULT_IMAGE_COUNT: 0, resolveContentModel: () => 'test-model', resolveImageCount: (n) => n },
    '@/blog/utils/duplicateTitle': { removeDuplicateTitleLines: same },
    '@/blog/utils/yearPolicy': { sanitizeBodyYear: same, sanitizeYear: same },
    '@/blog/utils/postSource': { sourceMaterialRule: () => '' },
    './headingDedupe': headingDedupe,
    './lengthPlan': lengthPlan,
    './narrativeStructure': structureModule,
    './sourceUrl': sourceUrl,
  });
  return { gen, prompts };
}

const NEWS = { topKeywords: ['키워드'], articles: [], summaryPromptContext: '뉴스 요약' };
const OPTIONS = (over = {}) => ({ topic: '시험 주제', contentApiKey: 'test-key', imageCount: 0, tone: '친근한', targetAudience: '직장인', ...over });

test('목록은 기준(SEO 스튜디오)과 같은 9개이고 기본이 맨 앞', () => {
  const seo = fs.readFileSync(path.join(ROOT, '..', 'naver-blog-seo-studio', 'lib', 'narrativeStructure.ts'), 'utf8');
  assert.equal(ns.NARRATIVE_STRUCTURES.length, 9);
  assert.equal(ns.NARRATIVE_STRUCTURES[0].key, 'default');
  for (const item of ns.NARRATIVE_STRUCTURES) {
    assert.ok(seo.includes(`key: "${item.key}"`), `기준에 있는 값: ${item.key}`);
    if (item.order) assert.ok(seo.includes(item.order), `순서 문구가 기준과 같음: ${item.key}`);
  }
});

test('모르는 값·빈 값·숫자는 기본으로 읽는다', () => {
  for (const value of [undefined, null, '', 'unknown', 3, '<script>', 'DEFAULT']) {
    assert.equal(ns.readNarrativeStructure(value), 'default', String(value));
    assert.equal(ns.narrativeStructureRule(value), '');
  }
  assert.equal(ns.readNarrativeStructure('answer-first'), 'answer-first');
});

test('기본이면 지시문이 전개 구조 기능이 없던 때와 한 글자도 다르지 않다', async () => {
  const before = loadGenerator({ narrativeStructureRule: () => '' });
  await before.gen.generateAutoPost(NEWS, OPTIONS());
  for (const value of [undefined, 'default', 'unknown']) {
    const after = loadGenerator();
    await after.gen.generateAutoPost(NEWS, OPTIONS({ narrativeStructure: value }));
    assert.equal(after.prompts[0], before.prompts[0], String(value));
    assert.ok(!after.prompts[0].includes('글 전개 구조'));
  }
});

test('고르면 옵션 지침에 한 줄만 붙고 고정 형식 유지를 함께 지시한다', async () => {
  const base = loadGenerator();
  await base.gen.generateAutoPost(NEWS, OPTIONS());
  const { gen, prompts } = loadGenerator();
  await gen.generateAutoPost(NEWS, OPTIONS({ narrativeStructure: 'step-by-step' }));
  const prompt = prompts[0];
  const item = ns.NARRATIVE_STRUCTURES.find((x) => x.key === 'step-by-step');
  const line = ns.narrativeStructureRule('step-by-step');
  assert.ok(line.startsWith('- 글 전개 구조 (단계별 따라하기):'));
  assert.ok(line.includes('소제목 4개·문단 4개 형식'));
  assert.ok(line.includes(item.order));
  // 대상 독자 줄 바로 다음에 들어가고, 나머지는 기본 지시문과 같다.
  assert.ok(prompt.includes(`대상 독자 (Target Audience): '직장인'`));
  const audienceLine = base.prompts[0].split('\n').find((l) => l.includes('대상 독자'));
  assert.equal(prompt, base.prompts[0].replace(audienceLine, `${audienceLine}\n${line}`));
  assert.equal(prompt.split('글 전개 구조').length, 2, '한 번만');
});

test('요청 경로가 두 이름(narrativeStructure·narrative_structure)을 검사해 넘긴다', () => {
  const route = fs.readFileSync(path.join(ROOT, 'app/api/auto-post/route.ts'), 'utf8');
  assert.match(route, /narrativeStructure: readNarrativeStructure\(body\.narrativeStructure \?\? body\.narrative_structure\)/);
  const page = fs.readFileSync(path.join(ROOT, 'app/write/ai-form/page.tsx'), 'utf8');
  assert.match(page, /narrative_structure: narrativeStructure,/);
  assert.match(page, /NARRATIVE_STRUCTURES\.map/);
  assert.match(page, /useState<NarrativeStructure>\('default'\)/);
});
