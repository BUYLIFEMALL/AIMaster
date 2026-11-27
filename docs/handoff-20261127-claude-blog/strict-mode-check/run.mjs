// 실제 React 18.3.1 개발 모드 StrictMode + 실제 Edge(보이는 창). 사용: node run.mjs <ResearchFailureNotice.tsx 절대경로> <라벨>
import { createServer } from 'node:http';
import path from 'node:path';
const NM = 'D:/AIMaster/competitor-analysis/node_modules';
const { build } = await import('file:///' + NM + '/esbuild/lib/main.js').then(m => m.default ?? m);
const { chromium } = await import('file:///' + NM + '/playwright/index.mjs');
const [notice, label] = process.argv.slice(2);
const out = await build({ entryPoints: [path.join(path.dirname(new URL(import.meta.url).pathname.slice(1)), 'entry.tsx')], bundle: true, write: false,
  platform: 'browser', format: 'iife', jsx: 'automatic', nodePaths: [NM], define: { 'process.env.NODE_ENV': '"development"' }, logLevel: 'silent',
  alias: { NOTICE: notice } });
const js = out.outputFiles[0].text;
const server = createServer((req, res) => { res.setHeader('Cache-Control', 'no-store');
  if (req.url.startsWith('/app.js')) { res.setHeader('Content-Type', 'application/javascript'); res.end(js); }
  else { res.setHeader('Content-Type', 'text/html;charset=utf-8'); res.end('<!doctype html><html lang="ko"><body><div id="root"></div><script src="/app.js"></script></body></html>'); } });
await new Promise(r => server.listen(0, '127.0.0.1', r));
const base = `http://127.0.0.1:${server.address().port}/`;
const browser = await chromium.launch({ channel: 'msedge', headless: false });
const page = await (await browser.newContext()).newPage();
const external = []; page.on('request', r => { if (!r.url().startsWith(base)) external.push(r.url()); });
const res = {};
const visible = async () => { await page.waitForTimeout(400); return await page.locator('[role=status]').count(); };
await page.goto(base + '?s=A'); res.A_shown_after_strict_effects = await visible();
res.A_key_consumed = await page.evaluate(() => sessionStorage.getItem(window.__key) === null);
await page.goto(base + '?s=B'); res.B_reload_same_tab_shown = await visible();
await page.goto(base + '?s=C'); res.C_remove_fails_shown = await visible();
await page.goto(base + '?s=D'); res.D_other_job_shown = await visible();
res.D_job1_kept = await page.evaluate(() => sessionStorage.getItem(window.__key) !== null);
await page.goto(base + '?s=E'); const e = [await visible()];
await page.evaluate(() => window.__swap('job-2')); e.push(await visible());
await page.evaluate(() => window.__swap('job-1')); e.push(await visible());
res.E_same_instance_A_B_A = e.join(',');
await page.goto(base + '?s=F'); res.F_get_fails_shown = await visible();
res.react_dev = js.includes('react-dom.development');
res.external_requests = external.length;
await browser.close(); server.close();
const pass = res.A_shown_after_strict_effects === 1 && res.A_key_consumed && res.B_reload_same_tab_shown === 0 && res.C_remove_fails_shown === 0 && res.D_other_job_shown === 0 && res.D_job1_kept && res.E_same_instance_A_B_A === '1,0,0' && res.F_get_fails_shown === 0 && res.react_dev && res.external_requests === 0;
console.log(JSON.stringify({ label, ...res, pass }));
