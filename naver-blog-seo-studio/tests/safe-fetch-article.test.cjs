// 2026-11-23 (CC-BLOG-01): 글 주소 읽기가 공용 safe-fetch 사본(lib/sharedSafeFetch.ts)을 거치는지.
// 실제 lib/safeFetch.ts·사본을 싣고 DNS·undici·fetch만 가짜로 바꾼다(외부 호출 0).
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const ts = require('typescript');

const root = path.resolve(__dirname, '..');
const HTML = (body) => new Response(`<html><head><title>제목</title></head><body><p>${body}</p></body></html>`, { headers: { 'content-type': 'text/html; charset=utf-8' } });
const LONG = '본문입니다 '.repeat(20);

function load({ respond = () => HTML(LONG), address = '93.184.216.34' } = {}) {
  const calls = [];
  const agents = [];
  const stubs = {
    'server-only': {},
    'node:dns/promises': { lookup: async () => [{ address, family: 4 }] },
    undici: { Agent: class { constructor(options) { agents.push(options); } close() { return Promise.resolve(); } } },
  };
  const fakeFetch = async (url, init) => { calls.push({ url: String(url), init }); return respond(String(url)); };
  const loadFile = (file) => {
    const code = ts.transpileModule(fs.readFileSync(file, 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, esModuleInterop: true } }).outputText;
    const mod = { exports: {} };
    new Function('require', 'module', 'exports', 'fetch', code)((id) => {
      if (id in stubs) return stubs[id];
      if (id.startsWith('.')) return loadFile(`${path.resolve(path.dirname(file), id)}.ts`);
      return require(id);
    }, mod, mod.exports, fakeFetch);
    return mod.exports;
  };
  return { lib: loadFile(path.join(root, 'lib/safeFetch.ts')), calls, agents };
}

test('내부·사설 주소는 요청 전에 막는다', async () => {
  for (const url of ['http://127.0.0.1/', 'http://localhost/', 'http://10.0.0.5/', 'http://100.64.0.1/', 'http://169.254.169.254/', 'http://[::1]/', 'http://[2002:7f00:1::]/', 'http://user:pw@example.com/']) {
    const { lib, calls } = load();
    await assert.rejects(lib.fetchPublicArticle(url), /내부|사설|인증 정보|주소/, url);
    assert.equal(calls.length, 0, url);
  }
});

test('이 프로그램 규칙: 80·443이 아닌 포트는 막는다', async () => {
  const { lib, calls } = load();
  await assert.rejects(lib.fetchPublicArticle('https://example.com:8443/a'), /일반 웹 주소/);
  assert.equal(calls.length, 0);
});

test('사설 IP로 풀리는 도메인은 막는다', async () => {
  const { lib, calls } = load({ address: '192.168.0.10' });
  await assert.rejects(lib.fetchPublicArticle('https://example.com/a'), /내부|사설/);
  assert.equal(calls.length, 0);
});

test('리디렉트도 매번 다시 검사한다(포트 규칙 포함)', async () => {
  for (const location of ['http://127.0.0.1/', 'https://example.org:8080/']) {
    const { lib, calls } = load({ respond: () => new Response(null, { status: 302, headers: { location } }) });
    await assert.rejects(lib.fetchPublicArticle('https://example.com/a'), /내부|사설|일반 웹 주소/, location);
    assert.equal(calls.length, 1, location);
  }
});

test('검사한 공개 IP로 연결을 고정하고 제목·본문을 읽는다', async () => {
  const { lib, calls, agents } = load();
  const article = await lib.fetchPublicArticle('example.com/post');
  assert.equal(article.title, '제목');
  assert.match(article.body, /본문입니다/);
  assert.equal(article.url, 'https://example.com/post');
  assert.equal(calls.length, 1);
  assert.equal(calls[0].init.redirect, 'manual');
  assert.ok(calls[0].init.dispatcher, '고정 연결 dispatcher');
  await new Promise((done) => agents[0].connect.lookup('example.com', {}, (err, ip) => { assert.equal(ip, '93.184.216.34'); done(); }));
});

test('본문이 짧으면 네이버 mainFrame을 같은 규칙으로 읽는다', async () => {
  const { lib, calls } = load({
    respond: (url) => url.includes('PostView') ? HTML(LONG) : new Response('<iframe id="mainFrame" src="/PostView.naver?blogId=a"></iframe>', { headers: { 'content-type': 'text/html' } }),
  });
  const article = await lib.fetchPublicArticle('https://blog.naver.com/a/1');
  assert.match(article.body, /본문입니다/);
  assert.equal(calls.length, 2);
  assert.ok(calls[1].init.dispatcher);
});

test('엄격 모드: mainFrame을 못 읽으면 오류로 알린다', async () => {
  const { lib } = load({
    respond: (url) => url.includes('PostView') ? new Response('x', { status: 403 }) : new Response('<iframe id="mainFrame" src="/PostView.naver"></iframe>', { headers: { 'content-type': 'text/html' } }),
  });
  await assert.rejects(lib.fetchPublicArticle('https://blog.naver.com/a/1', 12_000, { strictFrame: true }), /네이버 글 본문을 가져오지 못했습니다\. \(403\)/);
});

test('HTML이 아니면 읽지 않는다', async () => {
  const { lib } = load({ respond: () => new Response('{}', { headers: { 'content-type': 'application/json' } }) });
  await assert.rejects(lib.fetchPublicArticle('https://example.com/a'), /HTML/);
});

test('글 가져오기 경로는 직접 fetch하지 않고 공용 함수를 쓴다', () => {
  const route = fs.readFileSync(path.join(root, 'app/api/drafts/extract/route.ts'), 'utf8');
  assert.match(route, /fetchPublicArticle\(/);
  assert.doesNotMatch(route, /await fetch\(/);
  const lib = fs.readFileSync(path.join(root, 'lib/safeFetch.ts'), 'utf8');
  assert.match(lib, /from "\.\/sharedSafeFetch"/);
  assert.doesNotMatch(lib, /node:dns/);
});
