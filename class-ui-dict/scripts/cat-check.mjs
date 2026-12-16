// 사용: CAT=form ego-browser nodejs < 이 파일
const cat = process.env.CAT;
const SPACE = Number(process.env.SPACE || 21); // 자기 ego 작업 공간 번호
const task = await taskSpace(SPACE);
const page = task.page("p1");
await page.goto("http://localhost:4815/?cat=" + cat, { timeout: 30000 });
await page.waitForTimeout(500);
const slugs = await page.evaluate(() => window.SWN.items.filter((i) => i.cat === new URLSearchParams(location.search).get("cat")).map((i) => i.slug));
const count = await page.evaluate(() => document.querySelector("#app").innerText.match(/결과 \d+가지/)?.[0]);
const bad = [];
for (const s of slugs) {
  await page.goto("http://localhost:4815/u/" + s, { timeout: 30000 });
  await page.waitForSelector("#frame .dm-root", { timeout: 8000 });
  const r = await page.evaluate(async () => {
    const errs = []; const h = (e) => errs.push(String(e.message || e)); window.addEventListener("error", h);
    const root = document.querySelector("#frame .dm-root");
    const snap = () => root.className + "|" + root.innerHTML.length + "|" + [...root.querySelectorAll("input,textarea,select")].map((x) => x.value + x.checked).join(",") + root.innerText;
    const before = snap();
    for (const el of root.querySelectorAll("input:not([type=checkbox]):not([type=radio]):not([readonly]),textarea")) { el.focus(); el.value = el.type === "range" ? "70000" : "서울12"; el.dispatchEvent(new Event("input", { bubbles: true })); el.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true })); el.blur(); }
    for (const el of [...root.querySelectorAll("[data-act],[onclick],button,input[type=checkbox],input[type=radio],label")].slice(0, 12)) { if (el.isConnected) el.dispatchEvent(new MouseEvent("click",{bubbles:true})); }
    await new Promise((r) => setTimeout(r, 150));
    window.removeEventListener("error", h);
    const f = document.getElementById("frame");
    return { changed: before !== snap(), errs, ov: document.documentElement.scrollWidth > innerWidth, fx: f.scrollWidth > f.clientWidth + 2, sim: document.querySelectorAll(".dsec .grid .card").length, cmp: document.querySelectorAll(".cmp a").length };
  });
  const is = [];
  if (r.errs.length) is.push("스크립트 오류 " + r.errs.join(" / "));
  if (!r.changed) is.push("조작해도 변화 없음");
  if (r.ov) is.push("페이지 넘침"); if (r.fx) is.push("견본 가로 넘침");
  if (r.sim !== 3) is.push("비슷 " + r.sim); if (r.cmp < 1) is.push("비교 " + r.cmp);
  if (is.length) bad.push(s + ": " + is.join(", "));
}
await page.cdp("Emulation.setDeviceMetricsOverride", { width: 390, height: 844, deviceScaleFactor: 1, mobile: true });
const mob = [];
for (const s of slugs) { await page.goto("http://localhost:4815/u/" + s); await page.waitForTimeout(150); if (await page.evaluate(() => document.documentElement.scrollWidth > innerWidth)) mob.push(s); }
await page.cdp("Emulation.clearDeviceMetricsOverride", {});
console.log(JSON.stringify({ 분류: cat, 목록: count, 상세: slugs.length, 문제: bad, 휴대폰넘침: mob }, null, 1));
