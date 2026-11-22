// 2026-11-22 (CC-BLOG-01, BLK-F4 2안): PDF 자료 읽기(readPdf) — 기준 naver-blog-seo-studio/lib/sourceReaders.ts와 같은 동작.
// 외부 호출 0: 주소 받기(safeFetch)는 가짜로, PDF 해석은 실제 unpdf(1.8.1)로 시험 안에서 만든 작은 PDF를 읽는다.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const ts = require('typescript');

const ROOT = path.join(__dirname, '..');
const unpdf = require('unpdf');

function loadReaders(safeFetch) {
  const source = fs.readFileSync(path.join(ROOT, 'utils/news/sourceReaders.ts'), 'utf8');
  const output = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText;
  const module = { exports: {} };
  const map = { 'server-only': {}, '../safeFetch': { safeFetch }, unpdf };
  vm.runInThisContext(`(function (exports, require, module) { ${output}\n})`)(module.exports, (name) => map[name] || {}, module);
  return module.exports;
}

// 글자가 든 한 쪽짜리 PDF(Helvetica). xref 위치를 실제로 계산해 표준 형식으로 만든다.
function makePdf(lines) {
  const content = `BT /F1 12 Tf 72 720 Td 14 TL ${lines.map((l) => `(${l}) '`).join(' ')} ET`;
  const objects = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>',
    `<< /Length ${content.length} >>\nstream\n${content}\nendstream`,
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',
  ];
  let body = '%PDF-1.4\n';
  const offsets = [];
  objects.forEach((obj, i) => { offsets.push(body.length); body += `${i + 1} 0 obj\n${obj}\nendobj\n`; });
  const xref = body.length;
  body += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n${offsets.map((o) => `${String(o).padStart(10, '0')} 00000 n \n`).join('')}`;
  body += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
  return new TextEncoder().encode(body);
}

const TEXT_PDF = makePdf(['Quarterly report on local market trends.', 'Sales grew twelve percent in the second quarter.', 'Next steps include new store openings.']);
const EMPTY_PDF = makePdf([]);

const fakeFetch = (bytes, { status = 200, headers = {}, finalUrl = 'https://files.example.com/docs/%EB%B3%B4%EA%B3%A0%EC%84%9C.pdf' } = {}) => {
  const calls = [];
  const safeFetch = async (url, init) => {
    calls.push({ url, init });
    return { response: new Response(bytes, { status, headers }), finalUrl: new URL(finalUrl) };
  };
  return { safeFetch, calls };
};

test('글자가 든 PDF를 읽어 본문·제목(파일 이름)·최종 주소를 돌려준다', async () => {
  const { safeFetch, calls } = fakeFetch(TEXT_PDF);
  const out = await loadReaders(safeFetch).readPdf('https://files.example.com/docs/report.pdf');
  assert.match(out.text, /Sales grew twelve percent/);
  assert.match(out.text, /Next steps include new store openings/);
  assert.equal(out.title, '보고서', '주소 끝 파일 이름을 풀어 .pdf를 뺌');
  assert.equal(out.link, 'https://files.example.com/docs/%EB%B3%B4%EA%B3%A0%EC%84%9C.pdf');
  assert.equal(calls.length, 1);
  assert.ok(calls[0].init.signal, '시간 제한 신호를 붙임');
});

test('PDF가 아니거나 받지 못하면 읽지 않는다', async () => {
  await assert.rejects(loadReaders(fakeFetch(new TextEncoder().encode('<html>not a pdf, just a web page body here</html>')).safeFetch).readPdf('https://x.example/a.pdf'), /PDF 파일이 아닙니다/);
  await assert.rejects(loadReaders(fakeFetch(TEXT_PDF, { status: 404 }).safeFetch).readPdf('https://x.example/a.pdf'), /PDF를 받지 못했습니다\(404\)/);
});

test('3MB를 넘으면 미리 알린 크기로도, 실제로 받은 크기로도 멈춘다', async () => {
  const declared = fakeFetch(TEXT_PDF, { headers: { 'content-length': String(3 * 1024 * 1024 + 1) } });
  await assert.rejects(loadReaders(declared.safeFetch).readPdf('https://x.example/a.pdf'), /3MB를 넘어/);
  const big = new Uint8Array(3 * 1024 * 1024 + 10); big.set(new TextEncoder().encode('%PDF-'));
  await assert.rejects(loadReaders(fakeFetch(big).safeFetch).readPdf('https://x.example/a.pdf'), /3MB를 넘어/);
});

test('글자가 없는(그림) PDF는 붙여넣기를 안내한다', async () => {
  await assert.rejects(loadReaders(fakeFetch(EMPTY_PDF).safeFetch).readPdf('https://x.example/scan.pdf'), /원문 붙여넣기/);
});

test('패키지는 기준과 같은 unpdf 1.8.1로 잠겨 있다', () => {
  const pkg = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8'));
  assert.equal(pkg.dependencies.unpdf, '^1.8.1');
  const lock = JSON.parse(fs.readFileSync(path.join(ROOT, 'package-lock.json'), 'utf8'));
  assert.equal(lock.packages['node_modules/unpdf'].version, '1.8.1');
  const seoLock = JSON.parse(fs.readFileSync(path.join(ROOT, '..', 'naver-blog-seo-studio', 'package-lock.json'), 'utf8'));
  assert.equal(lock.packages['node_modules/unpdf'].integrity, seoLock.packages['node_modules/unpdf'].integrity, '기준과 같은 파일');
});
