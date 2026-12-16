// 사용: node fav-firstvisit-check.mjs <프로그램 폴더>  — 실제 content/app.js를 jsdom에서 돌리고 /api/favorites를 흉내 내어 즐겨찾기 보존을 확인
import { pathToFileURL } from "node:url";
const ROOT = process.argv[2].replace(/[\\/]$/, "");
const { JSDOM } = await import(pathToFileURL("D:/AIMaster/automall/node_modules/jsdom/lib/api.js").href);
const { composePage } = await import(pathToFileURL(ROOT + "/lib/compose.ts").href);
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const EMAIL = "t@example.com";
async function run(name, { host = "class-ui-dict.buylife.xyz", path = "/", server, local = {}, getPlan = [] }) {
  const html = await composePage({ kind: "list" }, EMAIL, ROOT);
  const srv = { ...server, puts: [] }; let gets = 0; const gates = [];
  const dom = new JSDOM(html, { url: `https://${host}${path}`, runScripts: "dangerously", pretendToBeVisual: true,
    beforeParse(w) {
      for (const [k, v] of Object.entries(local)) w.localStorage.setItem(k, JSON.stringify(v));
      w.matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {}, addListener() {} });
      w.IntersectionObserver = class { observe() {} unobserve() {} disconnect() {} };
      w.scrollTo = () => {};
      const resp = (status, body) => ({ ok: status < 300, status, json: async () => body });
      w.fetch = async (url, o = {}) => {
        if (!String(url).includes("/api/favorites")) return resp(404, null);
        if ((o.method || "GET") === "GET") {
          const plan = getPlan[gets++] || "ok";
          if (plan === "fail") return resp(500, null);
          if (plan === "gate") await new Promise((r) => gates.push(r));
          return resp(200, { ok: true, slugs: srv.slugs, at: srv.at });
        }
        const b = JSON.parse(o.body); srv.puts.push(b.slugs);
        if (b.at !== srv.at) return resp(409, { ok: false, conflict: true, slugs: srv.slugs, at: srv.at });
        srv.slugs = b.slugs; srv.at = new Date(Date.now() + srv.puts.length).toISOString();
        return resp(200, { ok: true, slugs: srv.slugs, at: srv.at });
      };
    } });
  const w = dom.window; await wait(50);
  return { w, srv, gates, click(slug) { const b = w.document.querySelector(`[data-fav="${slug}"]`); if (!b) throw new Error("별 없음 " + slug); b.dispatchEvent(new w.MouseEvent("click", { bubbles: true, cancelable: true })); }, name };
}
const html0 = await composePage({ kind: "list" }, EMAIL, ROOT);
const items = JSON.parse(html0.match(/window\.SWN=(\{.*?\});window\.SWN_BOOT/s)[1].replace(/\\u003c/g, "<"));
const st = items.starters, all = items.items.map((i) => i.slug);
const srvList = all.filter((s) => !st.includes(s)).slice(0, 3); // 기본 다섯과 겹치지 않는 서버 목록
const W = "swn-fav:" + EMAIL;
const out = [];
const show = (n, ok, d) => out.push(`${ok ? "PASS" : "FAIL"} ${n} — ${d}`);
// 1) 첫 방문, 서버 받기 지연 중 별 누름
{ const t = await run("지연", { server: { slugs: srvList, at: "2026-12-16T00:00:00.000Z" }, getPlan: ["gate", "ok", "ok"] });
  const vis = [...t.w.document.querySelectorAll("[data-fav]")].map((b) => b.getAttribute("data-fav")).find((s) => !srvList.includes(s) && !st.includes(s));
  t.click(vis); await wait(600); t.gates.forEach((g) => g()); await wait(900);
  const want = [...srvList, vis]; show("첫 방문 받기 지연 중 클릭", JSON.stringify(t.srv.slugs) === JSON.stringify(want), `서버 ${JSON.stringify(t.srv.slugs)} / 기대 ${JSON.stringify(want)} / PUT ${t.srv.puts.length}번`); }
// 2) 첫 방문, 받기 실패 → 온라인 복구
{ const t = await run("실패", { server: { slugs: srvList, at: "2026-12-16T00:00:00.000Z" }, getPlan: ["fail", "fail", "ok", "ok"] });
  const vis = [...t.w.document.querySelectorAll("[data-fav]")].map((b) => b.getAttribute("data-fav")).find((s) => !srvList.includes(s) && !st.includes(s));
  t.click(vis); await wait(900); const before = JSON.stringify(t.srv.slugs);
  t.w.dispatchEvent(new t.w.Event("online")); await wait(900);
  const want = [...srvList, vis]; show("받기 실패 뒤 복구", before === JSON.stringify(srvList) && JSON.stringify(t.srv.slugs) === JSON.stringify(want), `실패 중 서버 ${before} / 복구 뒤 ${JSON.stringify(t.srv.slugs)} / 기대 ${JSON.stringify(want)}`); }
// 3) 첫 방문, 서버에 줄 없음 → 기본 다섯 + 클릭
{ const t = await run("줄없음", { server: { slugs: null, at: null }, getPlan: ["gate", "ok", "ok"] });
  const vis = [...t.w.document.querySelectorAll("[data-fav]")].map((b) => b.getAttribute("data-fav")).find((s) => !st.includes(s));
  t.click(vis); await wait(600); t.gates.forEach((g) => g()); await wait(900);
  const want = [...st, vis]; show("서버 줄 없음 첫 클릭", JSON.stringify(t.srv.slugs) === JSON.stringify(want), `서버 ${JSON.stringify(t.srv.slugs)}`); }
// 4) 옛 주소 /sync, 못 보낸 변경 남아 있음
{ const mine = [...srvList.slice(0, 2), all[all.length - 1]];
  const t = await run("sync", { host: "screen-word-note.buylife.xyz", path: "/sync", server: { slugs: srvList, at: "2026-12-16T00:00:00.000Z" }, local: { [W]: mine, ["swn-fav-pending:" + EMAIL]: 1 } });
  await wait(900); const note = !!t.w.document.querySelector(".movenote");
  show("옛 주소 /sync 미전송분 저장", JSON.stringify(t.srv.slugs) === JSON.stringify(mine), `서버 ${JSON.stringify(t.srv.slugs)} / 기대 ${JSON.stringify(mine)} / 안내 띠 ${note}`); }
// 5) 새 주소 첫 방문 클릭 없음 → 서버 목록을 받아 표시만, PUT 없음
{ const t = await run("받기만", { server: { slugs: srvList, at: "2026-12-16T00:00:00.000Z" } }); await wait(900);
  show("첫 방문 받기만", t.srv.puts.length === 0 && JSON.stringify(JSON.parse(t.w.localStorage.getItem(W))) === JSON.stringify(srvList), `PUT ${t.srv.puts.length}번`); }
console.log(out.join("\n"));
