// 실제 두 분석 버튼(KeywordActions·JobListSidebar) + 실제 React 개발 StrictMode + 실제 Edge(보이는 창). 사용: node run.mjs <격리 competitor-analysis 절대경로>
import { createServer } from 'node:http';
import path from 'node:path';
const NM = 'D:/AIMaster/competitor-analysis/node_modules';
const { build } = await import('file:///' + NM + '/esbuild/lib/main.js').then(m => m.default ?? m);
const { chromium } = await import('file:///' + NM + '/playwright/index.mjs');
const app = process.argv[2];
const here = path.dirname(new URL(import.meta.url).pathname.slice(1));
const mock = path.join(here, 'mocks.tsx');
const out = await build({ entryPoints: [path.join(here, 'entry.tsx')], bundle: true, write: false, platform: 'browser', format: 'iife', jsx: 'automatic',
  nodePaths: [NM], define: { 'process.env.NODE_ENV': '"development"' }, logLevel: 'silent',
  plugins: [{ name: 'map', setup(b) {
    b.onResolve({ filter: /^(next\/navigation|next\/link|@\/lib\/actions\/(analysis|keywords)|@\/components\/settings\/ApiKeyRequiredModal)$/ }, () => ({ path: mock }));
    b.onResolve({ filter: /^@\// }, async (a) => b.resolve('./' + a.path.slice(2), { resolveDir: app, kind: a.kind }));
  } }] });
const js = out.outputFiles[0].text;
const server = createServer((req, res) => { res.setHeader('Cache-Control', 'no-store');
  if (req.url.startsWith('/app.js')) { res.setHeader('Content-Type', 'application/javascript'); res.end(js); }
  else { res.setHeader('Content-Type', 'text/html;charset=utf-8'); res.end('<!doctype html><html lang="ko"><body><div id="root"></div><script>window.__push=[]</script><script src="/app.js"></script></body></html>'); } });
await new Promise(r => server.listen(0, '127.0.0.1', r));
const base = `http://127.0.0.1:${server.address().port}/`;
const browser = await chromium.launch({ channel: 'msedge', headless: false });
const external = [], errors = [];
const KEY = 'competitor-analysis:research-run:job-1';
const res = {};
for (const s of ['ok', 'setfail', 'getterfail']) for (const btn of ['#a', '#b']) {
  // 경우마다 새 브라우저 공간(탭 저장소가 이어지지 않게)
  const ctx = await browser.newContext(); const page = await ctx.newPage();
  page.on('request', r => { if (!r.url().startsWith(base)) external.push(r.url()); }); page.on('pageerror', e => errors.push(e.message));
  await page.goto(base + '?s=' + s);
  await page.locator(btn + ' button.mx-btn-primary').first().click();
  await page.waitForFunction(() => window.__push.length > 0, null, { timeout: 5000 }).catch(() => {});
  const push = await page.evaluate(() => window.__push.slice());
  const stored = s === 'getterfail' ? null : await page.evaluate((k) => Storage.prototype.getItem.call(sessionStorage, k), KEY);
  res[`${s}${btn}`] = { push, stored: stored !== null };
  await ctx.close();
}
res.external_requests = external.length; res.page_errors = errors.length; res.react_dev = js.includes('react-dom.development');
await browser.close(); server.close();
const nav = (r) => r.push.length === 1 && r.push[0] === '/keywords/kw-1/jobs/job-1';
const pass = ['#a', '#b'].every(b => nav(res['ok' + b]) && res['ok' + b].stored && nav(res['setfail' + b]) && !res['setfail' + b].stored && nav(res['getterfail' + b]))
  && res.external_requests === 0 && res.page_errors === 0 && res.react_dev;
console.log(JSON.stringify({ ...res, pass }));
