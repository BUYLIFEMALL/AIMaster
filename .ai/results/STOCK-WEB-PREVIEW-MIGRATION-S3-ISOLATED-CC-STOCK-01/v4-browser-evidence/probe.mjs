// S3 트리맵 말풍선 연속 회귀 재현(시험 페이지, 제품 아님). 버전은 VERSION 자리에 넣어 실행한다.
const VERSION = globalThis.__S3_VERSION__;
const task = await taskSpace(`S3 말풍선 재현 ${VERSION} 높이 ${globalThis.__S3_HEIGHT__ ?? 700}`);
const page = (await task.pages())[0];
const url = `file://GT1_MEGA/d/PDS/_tmp/stock-s3-treemap-harness/out-${VERSION}/index.html`;
const H = globalThis.__S3_HEIGHT__ ?? 700;
const setVp = (width) => page.cdp("Emulation.setDeviceMetricsOverride", { width, height: H, deviceScaleFactor: 1, mobile: false });
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const snap = (label) => page.evaluate((label) => {
  const tip = document.querySelector(".tip");
  const panel = document.querySelector(".panel");
  const ae = document.activeElement;
  const pr = panel?.getBoundingClientRect(), tr = tip && !tip.hidden ? tip.getBoundingClientRect() : null;
  return {
    단계: label, 창폭: innerWidth, 패널폭: panel?.clientWidth, 세로스크롤바: document.documentElement.scrollHeight > innerHeight,
    포커스: ae?.getAttribute?.("aria-label") ?? ae?.tagName, 말풍선: tip ? (tip.hidden ? "닫힘" : "열림") : "없음",
    말풍선글: tip && !tip.hidden ? tip.textContent : "",
    패널안: tr ? (tr.left >= pr.left - 0.5 && tr.right <= pr.right + 0.5) : null,
    말풍선좌우: tr ? `${tr.left.toFixed(1)}~${tr.right.toFixed(1)} / 패널 ${pr.left.toFixed(1)}~${pr.right.toFixed(1)}` : "",
  };
}, label);
const focusEdge = (which) => page.evaluate((which) => {
  const tiles = [...document.querySelectorAll("g.tile")];
  const pick = tiles.reduce((a, b) => {
    const ra = a.getBoundingClientRect(), rb = b.getBoundingClientRect();
    return which === "right" ? (rb.right > ra.right ? b : a) : (rb.left < ra.left ? b : a);
  });
  if (document.activeElement === pick) pick.blur();
  pick.focus();
  return pick.getAttribute("aria-label");
}, which);

const out = [];
await page.cdp("Emulation.setFocusEmulationEnabled", { enabled: true });
await setVp(320);
await page.goto(url, { timeout: 30000 });
await wait(600);
out.push(await snap("1. 320 처음"));
await focusEdge("right"); await wait(100);
out.push(await snap("2. 320 오른쪽 끝 칸 포커스"));
await setVp(1200); await wait(600);
out.push(await snap("3. 1200으로 넓힘"));
await focusEdge("right"); await wait(100);
out.push(await snap("4. 1200 재진입(오른쪽 끝 칸)"));
await page.evaluate(() => dispatchEvent(new Event("resize"))); await wait(400);
out.push(await snap("5. 같은 폭 resize 이벤트"));
await page.evaluate(() => dispatchEvent(new Event("resize"))); await wait(400);
out.push(await snap("6. 같은 폭 resize 한 번 더"));
await focusEdge("left"); await wait(100);
out.push(await snap("7. 1200 왼쪽 끝 칸 포커스"));
await setVp(320); await wait(600);
out.push(await snap("8. 320으로 좁힘"));
await focusEdge("left"); await wait(100);
out.push(await snap("9. 320 재진입(왼쪽 끝 칸)"));
await page.evaluate(() => dispatchEvent(new Event("resize"))); await wait(400);
out.push(await snap("10. 320 같은 폭 resize"));
await page.evaluate(() => [...document.querySelectorAll("button")].find((b) => b.textContent === "표로 보기")?.click()); await wait(200);
out.push({ 단계: "11. 표 보기", 표줄: await page.evaluate(() => document.querySelectorAll("table tr").length), 상태줄: await page.evaluate(() => document.querySelector(".status")?.textContent) });
console.log(JSON.stringify(out, null, 1));
await task.finish({ keep: [] });
