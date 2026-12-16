// 사용: node fav-r5-check.mjs <프로그램 폴더> — 실제 content/app.js를 jsdom에서 돌리고 조건부 저장 서버를 흉내 내어 R5 저장·계정 분리를 확인
import { pathToFileURL } from "node:url";
const ROOT = process.argv[2].replace(/[\\/]$/, "");
const { JSDOM } = await import(pathToFileURL("D:/AIMaster/automall/node_modules/jsdom/lib/api.js").href);
const { composePage } = await import(pathToFileURL(ROOT + "/lib/compose.ts").href);
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const A = "a@example.com", Bm = "b@example.com", T0 = "2026-12-16T00:00:00.000Z";
async function run({ email = A, host = "class-ui-dict.buylife.xyz", path = "/", server, local = {}, getPlan = [] }) {
  const html = await composePage({ kind: "list" }, email, ROOT);
  const srv = server; srv.puts = srv.puts || []; let gets = 0; const gates = [];
  const dom = new JSDOM(html, { url: `https://${host}${path}`, runScripts: "dangerously", pretendToBeVisual: true,
    beforeParse(w) {
      for (const [k, v] of Object.entries(local)) w.localStorage.setItem(k, JSON.stringify(v));
      w.matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {}, addListener() {} });
      w.IntersectionObserver = class { observe() {} unobserve() {} disconnect() {} }; w.scrollTo = () => {};
      const resp = (status, body) => ({ ok: status < 300, status, json: async () => body });
      w.fetch = async (url, o = {}) => {
        if (!String(url).includes("/api/favorites")) return resp(404, null);
        const row = srv.rows[email] || { slugs: null, at: null };
        if ((o.method || "GET") === "GET") {
          const plan = getPlan[gets++] || "ok"; srv.gets = (srv.gets || 0) + 1;
          if (plan === "fail") return resp(500, null);
          if (plan === "gate") await new Promise((r) => gates.push(r));
          const cur = srv.rows[email] || { slugs: null, at: null };
          return resp(200, { ok: true, slugs: cur.slugs, at: cur.at });
        }
        const b = JSON.parse(o.body); srv.puts.push({ email, slugs: b.slugs });
        if (b.at !== row.at) return resp(409, { ok: false, conflict: true, slugs: row.slugs, at: row.at });
        srv.rows[email] = { slugs: b.slugs, at: new Date(Date.parse(row.at || T0) + 1000).toISOString() };
        return resp(200, { ok: true, slugs: b.slugs, at: srv.rows[email].at });
      };
    } });
  const w = dom.window; await wait(60);
  const click = (sel) => { const b = w.document.querySelector(sel); if (!b) throw new Error("없음 " + sel); b.dispatchEvent(new w.MouseEvent("click", { bubbles: true, cancelable: true })); };
  return { w, srv, gates, click, star: (s) => click(`[data-fav="${s}"]`), stars: () => [...w.document.querySelectorAll("[data-fav]")].map((b) => b.getAttribute("data-fav")) };
}
const html0 = await composePage({ kind: "list" }, A, ROOT);
const D = JSON.parse(html0.match(/window\.SWN=(\{.*?\});window\.SWN_BOOT/s)[1]);
const st = D.starters, all = D.items.map((i) => i.slug), rest = all.filter((s) => !st.includes(s));
const S3 = rest.slice(0, 3), OTHER = rest[10], MINE = rest[11];
const out = []; const show = (n, ok, d) => out.push(`${ok ? "PASS" : "FAIL"} ${n} — ${d}`);
const J = JSON.stringify;
// 1 첫 조회 지연 중 클릭(화면에 보이는 비즐겨찾기)
{ const t = await run({ server: { rows: { [A]: { slugs: S3, at: T0 } } }, getPlan: ["gate"] });
  const x = t.stars().find((s) => !S3.includes(s) && !st.includes(s)); t.star(x); await wait(700); t.gates.forEach((g) => g()); await wait(1200);
  const want = [...S3, x]; const on = t.w.document.querySelector(`[data-fav="${x}"]`).classList.contains("on");
  show("1 첫 조회 지연 중 클릭", J(t.srv.rows[A].slugs) === J(want) && on && !t.w.localStorage.getItem("swn-fav-pending:" + A), `서버 ${J(t.srv.rows[A].slugs)} 별 켜짐 ${on} GET ${t.srv.gets}`); }
// 2 첫 조회 실패 중 같은 별 두 번(서버엔 있고 기본 목록엔 없는 항목) → 복구 뒤 서버 그대로, PUT 0
{ const t = await run({ server: { rows: { [A]: { slugs: S3, at: T0 } } }, getPlan: ["fail", "fail", "ok", "ok", "ok"] });
  const z = t.stars().find((s) => S3.includes(s)) || S3[0];
  if (!t.stars().includes(z)) show("2 취소 후 보존", false, "화면에 서버 항목 별 없음");
  else { t.star(z); t.star(z); await wait(800); t.w.dispatchEvent(new t.w.Event("online")); await wait(1200);
    show("2 실패 중 클릭 취소 → 복구", J(t.srv.rows[A].slugs) === J(S3) && t.srv.puts.length === 0, `서버 ${J(t.srv.rows[A].slugs)} PUT ${t.srv.puts.length}`); } }
// 3 옛 /sync, 기준 없는 옛 대기 목록 + 다른 기기 추가 → 서버 그대로, 제안만 → 「더하기」로 내 항목만 추가
{ const srv = { rows: { [A]: { slugs: [...S3.slice(0, 2), OTHER], at: T0 } } };
  const t = await run({ host: "screen-word-note.buylife.xyz", path: "/sync", server: srv, local: { ["swn-fav:" + A]: [...S3.slice(0, 2), MINE], ["swn-fav-pending:" + A]: 1 } });
  await wait(900); const before = J(srv.rows[A].slugs), offer = t.w.document.getElementById("favlegacy");
  const ok1 = before === J([...S3.slice(0, 2), OTHER]) && srv.puts.length === 0 && !!offer && offer.textContent.includes(D.items.find((i) => i.slug === MINE).ko);
  if (offer) t.click('[data-legacy="add"]'); await wait(1200);
  show("3 옛 /sync 기준 없는 대기", ok1 && J(srv.rows[A].slugs) === J([...S3.slice(0, 2), OTHER, MINE]), `제안 전 서버 ${before} PUT ${srv.puts.length - 1}→ 더하기 뒤 ${J(srv.rows[A].slugs)}`); }
// 4 같은 브라우저 B: 계정 구분 없는 옛 주문서·A 계정 주문서 안 보임, 원본 보존
{ const legacyCart = [{ slug: st[0], note: "A-비밀-주문서" }];
  const t = await run({ email: Bm, host: "screen-word-note.buylife.xyz", path: "/sync", server: { rows: { [Bm]: { slugs: [rest[20]], at: T0 } } },
    local: { "swn-cart": legacyCart, ["swn-cart:" + A]: legacyCart, "swn-prefs": { acc: "#be185d", shape: "둥글게" }, "swn-motion": "off" } });
  await wait(900); const n = (t.w.document.getElementById("sbcartn") || {}).textContent, hidden = t.w.document.getElementById("sbcart").hidden;
  const leak = t.w.document.body.innerHTML.includes("A-비밀-주문서"), acc = t.w.document.documentElement.style.getPropertyValue("--accent");
  const kept = t.w.localStorage.getItem("swn-cart") && t.w.localStorage.getItem("swn-cart:" + A) && t.w.localStorage.getItem("swn-prefs");
  show("4 B 계정 주문서·설정 분리", !leak && (hidden || n === "0") && acc !== "#be185d" && !!kept, `주문서 수 ${n} 숨김 ${hidden} 누출 ${leak} 색 ${acc} 원본 보존 ${!!kept}`); }
// 5 기준 있는 대기 + 다른 기기 변경(409) → 둘 다 보존
{ const srv = { rows: { [A]: { slugs: [...S3, OTHER], at: "2026-12-16T00:00:05.000Z" } } };
  const t = await run({ server: srv, local: { ["swn-fav:" + A]: [...S3, MINE], ["swn-fav-base:" + A]: S3, ["swn-fav-pending:" + A]: 1 } });
  await wait(1500); show("5 기준 있는 대기 + 다른 기기 변경", J(srv.rows[A].slugs) === J([...S3, OTHER, MINE]), `서버 ${J(srv.rows[A].slugs)}`); }
// 6 무조작 방문 PUT 0 (새 주소·옛 /sync 각각)
{ const s1 = { rows: { [A]: { slugs: S3, at: T0 } } }; const t1 = await run({ server: s1 }); await wait(900);
  const s2 = { rows: { [A]: { slugs: S3, at: T0 } } }; const t2 = await run({ host: "screen-word-note.buylife.xyz", path: "/sync", server: s2, local: { ["swn-fav:" + A]: S3 } }); await wait(900);
  show("6 무조작 PUT 0", s1.puts.length === 0 && s2.puts.length === 0 && J(JSON.parse(t1.w.localStorage.getItem("swn-fav:" + A))) === J(S3), `PUT ${s1.puts.length}/${s2.puts.length}`); }
// 7 첫 방문 받기 실패 중 클릭 → 복구 뒤 기존 + 클릭 (R4 통과 항목 회귀)
{ const t = await run({ server: { rows: { [A]: { slugs: S3, at: T0 } } }, getPlan: ["fail", "fail", "ok", "ok"] });
  const x = t.stars().find((s) => !S3.includes(s) && !st.includes(s)); t.star(x); await wait(800); const mid = J(t.srv.rows[A].slugs);
  t.w.dispatchEvent(new t.w.Event("online")); await wait(1200);
  show("7 실패 중 클릭 → 복구", mid === J(S3) && J(t.srv.rows[A].slugs) === J([...S3, x]), `실패 중 ${mid} 복구 뒤 ${J(t.srv.rows[A].slugs)}`); }
// 8 서버 줄 없음 첫 클릭 → 누른 것 하나만(R16: 기본 목록 없음), 다른 계정 B 줄은 불변
{ const srv = { rows: { [Bm]: { slugs: [rest[30]], at: T0 } } }; const t = await run({ server: srv, getPlan: ["gate"] });
  const x = t.stars().find((s) => !st.includes(s)); t.star(x); await wait(700); t.gates.forEach((g) => g()); await wait(1200);
  show("8 줄 없음 첫 클릭·B 불변", J(srv.rows[A] && srv.rows[A].slugs) === J([x]) && J(srv.rows[Bm].slugs) === J([rest[30]]), `A ${J(srv.rows[A] && srv.rows[A].slugs)} B ${J(srv.rows[Bm].slugs)}`); }
// 9 옛 /sync 안내 닫기 → 같은 계정 다시 방문 시 안내 다시 → 더하기. B 계정에는 A 제안 안 보임. 자동 PUT 0
{ const srv = { rows: { [A]: { slugs: [...S3.slice(0, 2), OTHER], at: T0 } } };
  const t = await run({ host: "screen-word-note.buylife.xyz", path: "/sync", server: srv, local: { ["swn-fav:" + A]: [...S3.slice(0, 2), MINE], ["swn-fav-pending:" + A]: 1 } });
  await wait(900); const first = !!t.w.document.getElementById("favlegacy"); if (first) t.click('[data-legacy="close"]'); await wait(300);
  const closed = !t.w.document.getElementById("favlegacy"); const snap = {}; for (let i = 0; i < t.w.localStorage.length; i++) { const k = t.w.localStorage.key(i); snap[k] = JSON.parse(t.w.localStorage.getItem(k)); }
  const tb = await run({ email: Bm, host: "screen-word-note.buylife.xyz", path: "/sync", server: { rows: { [Bm]: { slugs: [rest[40]], at: T0 } }, puts: [] }, local: snap }); await wait(900);
  const bSees = !!tb.w.document.getElementById("favlegacy");
  const t2 = await run({ host: "screen-word-note.buylife.xyz", path: "/sync", server: srv, local: snap }); await wait(900);
  const again = !!t2.w.document.getElementById("favlegacy"), putsBefore = srv.puts.length;
  if (again) t2.click('[data-legacy="add"]'); await wait(1200);
  show("9 닫기 뒤 재방문 더하기·B 미표시", first && closed && !bSees && again && putsBefore === 0 && J(srv.rows[A].slugs) === J([...S3.slice(0, 2), OTHER, MINE]) && !!snap["swn-fav-legacy-src:" + A],
    `첫 표시 ${first} 닫힘 ${closed} B 표시 ${bSees} 재방문 표시 ${again} 더하기 전 PUT ${putsBefore} 서버 ${J(srv.rows[A].slugs)}`); }
// 10 (R16) 새 회원 무조작: 서버 줄 없음 → 즐겨찾기 0개, 별 켜짐 0, GET만 하고 PUT 0, 첫 화면 추천 다섯은 그대로
{ const srv = { rows: {} }; const t = await run({ server: srv }); await wait(1200);
  const on = t.w.document.querySelectorAll("[data-fav].on").length, n = (t.w.document.querySelector("[data-favn]") || {}).textContent, starters = t.w.document.querySelectorAll(".starter li").length;
  show("10 새 회원 무조작 0개·PUT 0", on === 0 && n === "0" && srv.puts.length === 0 && !srv.rows[A] && starters === 5, `별 켜짐 ${on} 개수 ${n} PUT ${srv.puts.length} 추천 ${starters}`); }
// 11 (R16) 기존 회원이 저장한 목록이 추천 다섯과 같아도 그대로: 별 켜짐 5, PUT 0, 서버 불변
{ const srv = { rows: { [A]: { slugs: [...st], at: T0 } } }; const t = await run({ server: srv }); await wait(1200);
  const on = t.w.document.querySelectorAll("[data-fav].on").length, n = (t.w.document.querySelector("[data-favn]") || {}).textContent;
  show("11 기존 저장=추천 다섯 보존", n === "5" && srv.puts.length === 0 && J(srv.rows[A].slugs) === J(st), `개수 ${n} 별 켜짐 ${on} PUT ${srv.puts.length} 서버 ${J(srv.rows[A].slugs)}`); }
console.log(out.join("\n"));
