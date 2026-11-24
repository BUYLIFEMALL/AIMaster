// 2026-11-25 (CC-BLOG-01, IMPROVEMENTS 10-24 후보 ②): 간편 결과 화면이 확장 상태 변경 뒤 최신 원고를 다시 불러온다.
// 지금은 확장이 상태를 바꾸면 저장 번호가 달라져 다시 전송할 때 「다른 탭 또는 작업에서 원고가 변경됐습니다」 충돌만 난다.
// 기존 목록 API(GET /api/posts) 응답에서 같은 원고를 골라 간편 원고 모양 + 상태 한 줄로 바꾸는 순수 함수를 시험한다.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const ts = require('typescript');
const test = require('node:test');

const src = fs.readFileSync(path.join(__dirname, '../src/lib/quickPostRefresh.ts'), 'utf8');
const js = ts.transpileModule(src, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText;
const mod = { exports: {} };
vm.runInNewContext(js, { module: mod, exports: mod.exports, Array, String });
// vm 안에서 만든 객체는 프로토타입이 달라 deepEqual이 실패하므로 JSON으로 바꿔 비교한다
const pick = (...a) => { const r = mod.exports.latestQuickPost(...a); return r && JSON.parse(JSON.stringify(r)); };

const row = {
  id: 'p1', blog_id: 'buylifemall', category_name: '여행', title: '부산 캠핑장 후기', content: '본문', tags: ['캠핑'],
  images: [{ url: 'https://x/1.png', type: 'thumbnail' }], save_revision: 'rev-2', status: 'failed',
  error_message: '[EDITOR_TAB_CLOSED] 편집기 탭이 닫혔습니다.', post_url: null, review: { ok: true },
};

test('picks the same post and keeps only quick-post fields with the new revision', () => {
  const r = pick([{ ...row, id: 'other', save_revision: 'x' }, row], 'p1');
  assert.deepEqual(r.post, { id: 'p1', blog_id: 'buylifemall', category_name: '여행', title: '부산 캠핑장 후기', content: '본문', tags: ['캠핑'], images: [{ url: 'https://x/1.png', type: 'thumbnail' }], save_revision: 'rev-2' });
  assert.equal(r.status, 'failed');
});

test('a failed post shows the extension reason and that it can be sent again', () => {
  const r = pick([row], 'p1');
  assert.equal(r.tone, 'warn');
  assert.match(r.text, /EDITOR_TAB_CLOSED/);
  assert.match(r.text, /다시 전송/);
});

test('each extension state has its own plain message', () => {
  const text = (status, extra = {}) => pick([{ ...row, status, error_message: null, ...extra }], 'p1').text;
  assert.match(text('queued'), /작업 대기/);
  assert.match(text('publishing'), /입력하는 중/);
  assert.match(text('prepared'), /발행 전 준비 완료/);
  assert.match(text('published', { post_url: 'https://blog.naver.com/buylifemall/1' }), /발행 완료.*blog\.naver\.com\/buylifemall\/1/);
  assert.match(text('draft'), /보내지 않았/);
  assert.equal(pick([{ ...row, status: 'published' }], 'p1').tone, 'ok');
});

test('missing post, bad payload or missing revision gives null so the screen keeps the old copy', () => {
  assert.equal(pick([row], 'nope'), null);
  assert.equal(pick(null, 'p1'), null);
  assert.equal(pick({ posts: [row] }, 'p1'), null);
  assert.equal(pick([{ ...row, save_revision: undefined }], 'p1'), null);
});

test('odd field types fall back to safe empty values', () => {
  const r = pick([{ ...row, tags: 'x', images: null, title: null, content: undefined }], 'p1');
  assert.deepEqual([r.post.tags, r.post.images, r.post.title, r.post.content], [[], [], '', '']);
});
