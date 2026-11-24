// 2026-11-24 (CC-BLOG-01): 글쓰기 화면 모델 선택 칸 아래 「모델 성격·상대 비용·GPT-5 계열 지연」 안내(2026-10-20 주인님 결정).
// 안내 문구는 공용 사본 utils/ai/openaiRequestParams.ts(직접 고치지 않음)에서 오고, 화면은 OpenAI일 때만 보여 준다.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const ts = require('typescript');

const root = path.resolve(__dirname, '..');
const params = (() => {
  const src = ts.transpileModule(fs.readFileSync(path.join(root, 'utils/ai/openaiRequestParams.ts'), 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 },
  }).outputText;
  const mod = { exports: {} };
  vm.runInNewContext(src, { module: mod, exports: mod.exports, require: () => { throw Error('no import'); } });
  return mod.exports;
})();
const page = fs.readFileSync(path.join(root, 'app/write/ai-form/page.tsx'), 'utf8');

test('hint helpers describe OpenAI models and stay empty for others', () => {
  assert.ok(params.openAIModelBadge('gpt-4o-mini'), 'badge for an OpenAI model');
  assert.match(params.openAIModelTierHint('gpt-4o-mini'), /상대 표시/);
  assert.equal(params.openAIModelNotice('gpt-4.1'), '', 'no delay notice for non-reasoning models');
  assert.match(params.openAIModelNotice('gpt-5'), /느릴 수 있습니다/);
  assert.equal(params.openAIModelBadge('gemini-3.5-flash'), '');
});

test('write form imports the three helpers from the shared copy', () => {
  assert.match(page, /import \{[^}]*openAIModelBadge[^}]*\} from '@\/blog\/utils\/ai\/openaiRequestParams'/);
  for (const fn of ['openAIModelBadge', 'openAIModelTierHint', 'openAIModelNotice']) {
    assert.ok(page.includes(`${fn}(contentModel)`), `${fn} is rendered for the chosen model`);
  }
});

test('the hint renders only for OpenAI and right under the model select', () => {
  const at = page.indexOf("contentProvider === 'openai' && openAIModelBadge(contentModel)");
  assert.ok(at > 0, 'guarded by provider and a non-empty badge');
  const select = page.indexOf('getContentModels(contentProvider).map');
  const keyNote = page.indexOf('선택한 AI 플랫폼에 등록된 본인 API 키를 사용합니다.');
  assert.ok(select < at && at < keyNote, 'between the model select and the key note');
});
