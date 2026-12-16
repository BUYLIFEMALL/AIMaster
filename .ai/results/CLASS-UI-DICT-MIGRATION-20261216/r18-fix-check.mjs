const task = await createTaskSpace("UI사전 R18 수정 확인");
const page = task.page("p1");
const out = {};
const open = async (s) => { await page.goto("http://localhost:4815/u/" + s); await page.waitForSelector("#frame .dm-root", { timeout: 8000 }); };
// 1) 입력창
await open("message-composer");
out.composer = await page.evaluate(async () => {
  const r = document.querySelector("#frame .dm-root"), t = r.querySelector("textarea"), b = r.querySelector(".row button");
  const n0 = r.querySelectorAll(".cv .me").length;
  t.value = "QA 새 메시지 <b>굵게</b>"; b.click(); await new Promise((x) => setTimeout(x, 50));
  const me = [...r.querySelectorAll(".cv .me")];
  const a = { 처음: n0, 보낸뒤: me.length, 마지막글: me.at(-1)?.textContent, 태그해석없음: !me.at(-1)?.querySelector("b"), 입력칸비움: t.value === "" };
  t.value = "   "; b.click(); await new Promise((x) => setTimeout(x, 50));
  a.빈칸뒤개수 = r.querySelectorAll(".cv .me").length; a.빈칸안내 = r.querySelector(".hn").textContent;
  t.value = "두 번째"; b.click(); a.안내지움 = r.querySelector(".hn").textContent === ""; a.최종개수 = r.querySelectorAll(".cv .me").length;
  return a;
});
// 2) 상담 버튼
await page.evaluate(() => sessionStorage.removeItem("swn-demo-keep:chat-launcher"));
await open("chat-launcher");
const badge = () => page.evaluate(() => getComputedStyle(document.querySelector("#frame .bd")).display !== "none");
const fab = () => page.evaluate(() => document.querySelector("#frame .fab").click());
out.launcher = { 처음배지: await badge() };
await fab(); out.launcher.연뒤 = await badge();
await fab(); out.launcher.닫은뒤 = await badge();
await page.evaluate(() => document.querySelector("#frame .x").click()); out.launcher.엑스로열고닫음 = await badge();
await open("chat-bubbles"); await open("chat-launcher"); out.launcher.이탈재진입 = await badge();
await page.reload(); await page.waitForSelector("#frame .dm-root"); out.launcher.새로고침 = await badge();
await page.evaluate(() => document.getElementById("reset").click()); out.launcher.처음으로 = await badge();
// 3) 설정 화면 폭
await open("settings-layout");
out.settings = await page.evaluate(async () => {
  const f = document.getElementById("frame"), res = {};
  for (const w of [340, 360, 375, 390, 400, 414, 430]) {
    f.style.setProperty("--w", w + "px");
    for (const b of document.querySelectorAll("#frame .nv")) { b.click(); await new Promise((x) => setTimeout(x, 30));
      const r = document.querySelector("#frame .dm-root"), rr = r.getBoundingClientRect();
      let worst = 0; for (const e of r.querySelectorAll("*")) worst = Math.max(worst, e.getBoundingClientRect().right - rr.right);
      const k = w + "px"; res[k] = Math.max(res[k] || 0, Math.round(worst * 10) / 10, r.scrollWidth - r.clientWidth, f.scrollWidth - f.clientWidth);
    }
  }
  return res;
});
console.log(JSON.stringify(out, null, 1));
await page.evaluate(() => sessionStorage.removeItem("swn-demo-keep:chat-launcher"));
await task.finish({ keep: [] });
