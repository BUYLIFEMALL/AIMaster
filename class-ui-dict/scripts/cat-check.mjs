// 사용: { echo 'globalThis.CHECK={cat:"form"};'; cat scripts/cat-check.mjs; } | ego-browser nodejs
//   CHECK에 space(작업 공간 번호)·base(기본 http://localhost:4815)도 줄 수 있다. ego 실행 환경에는 셸 환경변수가 넘어가지 않는다.
// space가 없으면 작업 공간을 새로 열고 끝나면 닫는다.
// 누르는 조작으로 바뀌지 않는 견본은 폭 단추(휴대폰 폭)·견본 안 스크롤로 배치가 바뀌는지도 보고, 조작할 것이 없는 견본은 「보기전용」으로 따로 적는다(2026-12-17).
const OPT = globalThis.CHECK || {};
const cat = OPT.cat || process.env.CAT;
const BASE = OPT.base || process.env.BASE || "http://localhost:4815";
const SPACE = Number(OPT.space || process.env.SPACE || 0);
if (!cat) throw new Error("분류(cat)를 주세요");
const task = SPACE ? await taskSpace(SPACE) : await createTaskSpace("UI사전 분류 검사 " + cat);
const page = task.page("p1");
await page.goto(BASE + "/?cat=" + cat, { timeout: 30000 });
await page.waitForTimeout(500);
const slugs = await page.evaluate(() => window.SWN.items.filter((i) => i.cat === new URLSearchParams(location.search).get("cat")).map((i) => i.slug));
const count = await page.evaluate(() => document.querySelector("#app").innerText.match(/결과 \d+가지/)?.[0]);
const bad = [], byW = [], byS = [], view = [];
for (const s of slugs) {
  await page.goto(BASE + "/u/" + s, { timeout: 30000 });
  await page.waitForSelector("#frame .dm-root", { timeout: 8000 });
  const r = await page.evaluate(async () => {
    const errs = []; const h = (e) => errs.push(String(e.message || e)); window.addEventListener("error", h);
    const root = document.querySelector("#frame .dm-root");
    const snap = () => root.className + "|" + root.innerHTML.length + "|" + [...root.querySelectorAll("input,textarea,select")].map((x) => x.value + x.checked).join(",") + root.innerText;
    const before = snap(), f0 = document.getElementById("frame");
    for (const el of root.querySelectorAll("input:not([type=checkbox]):not([type=radio]):not([readonly]),textarea")) { el.focus(); el.value = el.type === "range" ? "70000" : "서울12"; el.dispatchEvent(new Event("input", { bubbles: true })); el.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true })); el.blur(); }
    for (const el of [...root.querySelectorAll("[data-act],[onclick],button,input[type=checkbox],input[type=radio],label")].slice(0, 12)) { if (el.isConnected) el.dispatchEvent(new MouseEvent("click",{bubbles:true})); }
    await new Promise((r) => setTimeout(r, 150));
    let changed = before !== snap(), byWidth = false;
    const phone = [...document.querySelectorAll("#seg .btn")].find((b) => b.getAttribute("data-w") === "380");
    if (!changed && phone) {
      const shape = () => { const rr = root.getBoundingClientRect(); return [...root.querySelectorAll("*")].slice(0, 60).map((e) => { const b = e.getBoundingClientRect(); return Math.round(b.left - rr.left) + "," + Math.round(b.top - rr.top) + "," + Math.round(b.width); }).join(";"); };
      const wide = shape(); phone.click(); await new Promise((r) => setTimeout(r, 150));
      changed = byWidth = wide !== shape();
      const w0 = document.querySelector('#seg .btn[data-w="0"]'); if (w0) w0.click();
      await new Promise((r) => setTimeout(r, 100));
    }
    let byScroll = false, viewOnly = false;
    if (!changed) {
      const sh = () => { const rr = root.getBoundingClientRect(); return [...root.querySelectorAll("*")].slice(0, 60).map((e) => { const b = e.getBoundingClientRect(); return Math.round(b.left - rr.left) + "," + Math.round(b.top - rr.top); }).join(";"); };
      const sc = [f0, root, ...root.querySelectorAll("*")].filter((e) => e.scrollHeight > e.clientHeight + 2 && /auto|scroll/.test(getComputedStyle(e).overflowY));
      for (const e of sc) { const a0 = sh(); e.scrollTop = e.scrollHeight; await new Promise((r) => setTimeout(r, 120)); if (a0 !== sh()) { changed = byScroll = true; } e.scrollTop = 0; if (changed) break; }
      if (!changed && !root.querySelector("[data-act],[onclick],button,input,select,textarea,label,a[href]")) changed = viewOnly = true;
    }
    window.removeEventListener("error", h);
    const f = document.getElementById("frame");
    return { changed, byWidth, byScroll, viewOnly, errs, ov: document.documentElement.scrollWidth > innerWidth, fx: f.scrollWidth > f.clientWidth + 2, sim: document.querySelectorAll(".dsec .grid .card").length, cmp: document.querySelectorAll(".cmp a").length };
  });
  const is = [];
  if (r.errs.length) is.push("스크립트 오류 " + r.errs.join(" / "));
  if (!r.changed) is.push("조작·폭·스크롤 모두 변화 없음");
  if (r.byWidth) byW.push(s);
  if (r.byScroll) byS.push(s);
  if (r.viewOnly) view.push(s);
  if (r.ov) is.push("페이지 넘침"); if (r.fx) is.push("견본 가로 넘침");
  if (r.sim !== 3) is.push("비슷 " + r.sim); if (r.cmp < 1) is.push("비교 " + r.cmp);
  if (is.length) bad.push(s + ": " + is.join(", "));
}
await page.cdp("Emulation.setDeviceMetricsOverride", { width: 390, height: 844, deviceScaleFactor: 1, mobile: true });
const mob = [];
for (const s of slugs) { await page.goto(BASE + "/u/" + s); await page.waitForTimeout(150); if (await page.evaluate(() => document.documentElement.scrollWidth > innerWidth)) mob.push(s); }
await page.cdp("Emulation.clearDeviceMetricsOverride", {});
console.log(JSON.stringify({ 분류: cat, 목록: count, 상세: slugs.length, 문제: bad, 폭으로확인: byW.length, 스크롤로확인: byS.length, 보기전용: view, 휴대폰넘침: mob }, null, 1));
if (!SPACE) await task.finish({ keep: [] });
