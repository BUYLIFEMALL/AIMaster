// 운영 /results 표 모양 시험(가짜 확장 응답). 실행: ego-browser nodejs < tests/manual/resultsFakeData.ego.mjs
// 이 탭의 메시지에만 가짜 값을 돌려준다. 실제 확장·수집·저장·발송·AI·DB 쓰기는 없고, 매물 링크와 AI 버튼은 누르지 않는다.
// 확장이 실제로 응답하는 브라우저에서는 값이 섞이므로 먼저 확인하고 멈춘다.
// 로그인은 사람이 한다. npm test에는 들어가지 않는다.
const os = await import("node:os");
const fs = await import("node:fs");

const URL_RESULTS = "https://commercial-land-trade-alert.buylife.xyz/results";
const COLUMNS = ["감시 화면", "유형", "거래 종류", "가격", "이전 가격", "변동", "면적 기준", "면적(㎡)", "보조 면적(㎡)", "층", "방향", "매물 특징", "확인일", "중개사 상호", "처음 본 날", "네이버 매물 주소", "시세 대비", "후보 점수", "근거", "추정 수익률"];
const A = "강남구 역삼동 상가";
const B = "강남구 삼성동 건물·토지";

const table = [];
const places = {};
const rowTargetIds = [];
function add(o) {
  const no = String(2600000001 + table.length);
  const inA = o.watch === A;
  table.push([o.watch, inA ? "상가" : "건물", o.trade, o.price, o.before ?? "", o.event ?? "", inA ? "전용" : "연면적", o.area, "", o.floor, "남", "시험용 가짜 매물", "2026-11-23", "시험", "2026-11-20",
    `https://new.land.naver.com/offices?articleNo=${no}`, o.gap ?? "", o.score ?? "", o.reason ?? "", o.yld ?? ""]);
  places[no] = inA ? [37.5006, 127.0364] : [37.514, 127.0565];
  rowTargetIds.push(inA ? "a" : "b");
}
for (let i = 0; i < 18; i++) {
  add({
    watch: A, trade: "매매", price: `${10 + i}억 5,000만`, area: 40 + i, floor: `${(i % 5) + 1}/10`,
    event: i < 5 ? "📉 가격 내림" : i < 8 ? "🆕 신규" : "", before: i < 5 ? `${11 + i}억` : "",
    gap: i % 3 === 0 ? `-${12 + i}%(동·1층 10건)` : `+${5 + i}%(시군구·1층 10건)`,
    score: i < 4 ? 55 - i : 10, reason: i < 4 ? "시세보다 낮음, 가격 내림 1회, ⚠ 확인 필요" : "", yld: "5.2%",
  });
}
for (let i = 0; i < 3; i++) add({ watch: A, trade: "매매", price: "9억", area: 33, floor: "1/5", score: 5 });
for (let i = 0; i < 12; i++) add({ watch: A, trade: "월세", price: `1억 / 월 ${300 + i * 10}만`, area: 50 + i, floor: "2/10" });
for (let i = 0; i < 6; i++) add({ watch: B, trade: "매매", price: `${80 + i}억`, area: 600 + i, floor: "", event: i === 5 ? "👋 사라짐" : "", score: 8 });

const ROWS = table.length; // 39
const GROUPS = ROWS - 2; // 같은 조건 3건은 한 줄
const DOWN = table.filter((r) => r[5] === "📉 가격 내림").length;

const group = (watch, kind, total, n, avg, events, month) => ({
  name: `${watch} · ${kind}`, watch, kind, sgg: "11680", total, events,
  trades: {
    매매: { n, avg, med: avg, perPyeong: 7800, gapMed: -12, gapN: kind === "상가" ? 18 : 0, yieldMed: 5.2, yieldN: kind === "상가" ? 18 : 0 },
    ...(month ? { 월세: { n: 12, avg: 10000, rentAvg: 355 } } : {}),
  },
});
const none = { new: 0, priceDown: 0, priceUp: 0, gone: 0 };
const history = ["2026-11-21T01:00:00Z", "2026-11-22T01:00:00Z", "2026-11-23T01:00:00Z"].map((at, i) => ({
  at,
  groups: [
    group(A, "상가", 29 + i * 2, 17 + i * 2, 180000 + i * 1500, i === 2 ? { ...none, new: 3, priceDown: DOWN } : none, true),
    group(B, "건물", 5, 5, 820000, i === 2 ? { ...none, gone: 1 } : none, false),
  ],
}));
const EVENT_TYPE = { "📉 가격 내림": "priceDown", "🆕 신규": "new", "👋 사라짐": "gone" };
const events = table.filter((r) => EVENT_TYPE[r[5]]).map((r) => ({ at: history[2].at, type: EVENT_TYPE[r[5]], watch: r[0], kind: r[1], price: r[3], area: r[7], floor: r[9], url: r[15] }));
const fake = {
  lastResult: {
    ok: true,
    lastResult: {
      at: history[2].at, columns: COLUMNS, table, places, rowTargetIds, partial: true, sggById: { a: "11680", b: "11680" },
      perTarget: [
        { id: "a", name: A, total: 33, complete: false, pagesRead: 15, filterText: "매매·월세" },
        { id: "b", name: B, at: history[1].at, total: 6, complete: true, stale: true, reason: "limit" },
      ],
    },
  },
  stats: { ok: true, history, weeklyReport: null, events },
};

function install(data) {
  if (location.origin !== "https://commercial-land-trade-alert.buylife.xyz") return;
  window.__fakeSeen = [];
  window.__writes = [];
  const realFetch = window.fetch;
  window.fetch = function (input, init) {
    const method = String(init?.method || input?.method || "GET").toUpperCase();
    if (method !== "GET") window.__writes.push(`${method} ${new URL(String(input?.url || input), location.href).pathname}`);
    return realFetch.apply(this, arguments);
  };
  window.addEventListener("message", (e) => {
    if (e.source !== window || e.data?.source !== "clta-app") return;
    const m = e.data;
    window.__fakeSeen.push(m.type);
    if (!data[m.type]) return;
    window.postMessage({ source: "clta-extension", requestId: m.requestId, result: data[m.type] }, location.origin);
  });
}

function measure() {
  const root = document.documentElement;
  const t = document.querySelector("main table.mx-table thead th:nth-child(9)")?.closest("table");
  const main = document.querySelector("main")?.innerText ?? "";
  if (!t) return { noTable: true, head: main.slice(0, 250) };
  const box = t.parentElement;
  box.scrollLeft = box.scrollWidth;
  const last = t.querySelector("thead th:last-child").getBoundingClientRect();
  const b = box.getBoundingClientRect();
  const lastReachable = last.right <= b.right + 2 && last.left >= b.left;
  box.scrollLeft = 0;
  const select = document.querySelector('select[aria-label="보기"]').getBoundingClientRect();
  const px = (el, k) => Number.parseFloat(getComputedStyle(el)[k]) || 0;
  // 수집 결과·감시 화면 비교·변동 기록 표 3개의 머리글과 칸을 모두 본다
  const tables = [...document.querySelectorAll("main table.mx-table")];
  const cellGap = Math.min(...tables.flatMap((x) => [...x.querySelectorAll("tr")].flatMap((tr) => [...tr.children].slice(1).map((td, i) => px(tr.children[i], "paddingRight") + px(td, "paddingLeft")))));
  // 글자색(oklch 포함)은 캔버스로 sRGB로 바꿔, 더 밝은 바탕(줄에 마우스를 올렸을 때·머리글, #1a2234)과 명암비를 잰다
  const ctx = document.createElement("canvas").getContext("2d");
  const lum = (color) => {
    ctx.fillStyle = color;
    ctx.fillRect(0, 0, 1, 1);
    const [r, g, bl] = [...ctx.getImageData(0, 0, 1, 1).data].slice(0, 3).map((v) => { const c = v / 255; return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; });
    return 0.2126 * r + 0.7152 * g + 0.0722 * bl;
  };
  const colored = [...document.querySelectorAll('main [class*="text-blue-"], main [class*="text-red-"], main [class*="text-amber-"], main table.mx-table th, main table.mx-table td')];
  const bg = lum("#1a2234");
  const contrast = Math.min(...colored.map((el) => (lum(getComputedStyle(el).color) + 0.05) / (bg + 0.05)));
  return {
    cellGap,
    tables: tables.length,
    rowHeight: Math.round(Math.max(...[...t.querySelectorAll("tbody tr")].map((r) => r.getBoundingClientRect().height))),
    contrast: Math.round(contrast * 100) / 100,
    width: innerWidth,
    clientWidth: root.clientWidth,
    pageOverflow: root.scrollWidth > root.clientWidth,
    boxScrolls: box.scrollWidth > box.clientWidth,
    boxInside: b.right <= root.clientWidth + 1,
    selectInside: select.right <= root.clientWidth + 1,
    lastReachable,
    rows: t.querySelectorAll("tbody tr").length,
    cellsOk: [...t.querySelectorAll("tbody tr")].every((r) => r.children.length === 9),
    count: document.querySelector("#result-rows span")?.innerText ?? "",
    grouped: t.innerText.includes("같은 조건 3건"),
    dong: t.querySelector("thead th").innerText.includes("행정동"),
    dongKnown: [...t.querySelectorAll("tbody td:first-child b")].every((x) => /동$/.test(x.innerText.trim())),
    stale: main.includes("이전 회차") && main.includes("오늘 수집 한도에 닿음"),
    truncated: main.includes("15페이지까지만 읽음"),
    chart: document.querySelectorAll("main svg").length,
  };
}

const task = await taskSpace("commercial results fake data test 20261123");
const page = task.page("p1");
const lines = [];
const check = (name, ok, extra = "") => lines.push(`${ok ? "PASS" : "FAIL"} ${name}${extra ? ` (${extra})` : ""}`);
try {
  await page.goto(URL_RESULTS, { timeout: 30000 });
  await page.waitForLoadState();
  const state = await page.evaluate(async () => {
    if (location.pathname !== "/results") return { path: location.pathname };
    const real = await new Promise((resolve) => {
      const id = `probe-${Date.now()}`;
      const on = (e) => { if (e.data?.source === "clta-extension" && e.data.requestId === id) resolve(true); };
      addEventListener("message", on);
      postMessage({ source: "clta-app", type: "ping", requestId: id }, location.origin);
      setTimeout(() => { removeEventListener("message", on); resolve(false); }, 2500);
    });
    return { path: location.pathname, real };
  });
  if (state.path !== "/results") {
    lines.push(`BLOCKED 로그인 또는 이용 권한 필요 (${state.path})`);
  } else if (state.real) {
    lines.push("BLOCKED 실제 확장이 응답하는 브라우저라 가짜 값을 넣지 않음");
  } else {
    await page.cdp("Page.enable");
    await page.cdp("Page.addScriptToEvaluateOnNewDocument", { source: `(${install.toString()})(${JSON.stringify(fake)})` });
    for (const want of [390, 1280]) {
      // 브라우저 확대율이 100%가 아니면 설정 폭과 innerWidth가 달라 한 번 보정한다
      const height = want === 390 ? 844 : 900;
      await page.cdp("Emulation.setDeviceMetricsOverride", { width: want, height, deviceScaleFactor: 1, mobile: false });
      const zoom = want / (await page.evaluate(() => innerWidth));
      const device = { width: Math.round(want * zoom), height: Math.round(height * zoom) };
      await page.cdp("Emulation.setDeviceMetricsOverride", { ...device, deviceScaleFactor: 1, mobile: false });
      await page.goto(URL_RESULTS, { timeout: 30000 });
      await page.waitForLoadState();
      await page.waitForTimeout(5000);
      const m = await page.evaluate(measure);
      if (m.noTable) { check(`${want} 표 표시`, false, m.head); continue; }
      check(`${want} 실제 폭`, Math.abs(m.width - want) <= 2, `innerWidth ${m.width}`);
      check(`${want} 화면 가로 넘침 없음`, !m.pageOverflow);
      check(`${want} 표 상자·거르기 칸이 화면 안`, m.boxInside && m.selectInside);
      if (want === 390) check("390 표 상자만 옆으로 밀림", m.boxScrolls);
      check(`${want} 마지막 「보기」 열까지 닿음`, m.lastReachable);
      check(`${want} 줄 수`, m.rows === GROUPS && m.cellsOk, `${m.rows}/${GROUPS}줄, 9칸 ${m.cellsOk}`);
      check(`${want} 건수 표시`, m.count.includes(`${ROWS}건`) && m.count.includes(`${GROUPS}줄`), m.count);
      check(`${want} 같은 조건 묶음`, m.grouped);
      check(`${want} 행정동(추정) 열`, m.dong && m.dongKnown);
      check(`${want} 이전 회차·앞부분만 읽음 표시`, m.stale && m.truncated);
      check(`${want} 칸 사이 여백 8px 이상`, m.cellGap >= 8, `${m.cellGap}px`);
      check(`${want} 표 3개 표시`, m.tables === 3, `${m.tables}개`);
      check(`${want} 표·강조 글자 명암비 4.5 이상`, m.contrast >= 4.5, `${m.contrast}`);
      check(`${want} 결과 표 한 줄 높이 100px 이하`, m.rowHeight <= 100, `${m.rowHeight}px`);
      check(`${want} 통계 그래프`,m.chart > 0, `svg ${m.chart}`);

      for (const [name, selector] of [["top", "main svg"], ["table", "main table.mx-table tbody tr td:nth-child(9)"], ["events", "#event-log td"]]) {
        try {
          const y = await page.evaluate((s) => {
            const all = document.querySelectorAll(s);
            const el = s === "main svg" ? all[0] : all[0]?.closest("table").parentElement;
            el?.scrollIntoView({ block: s === "main svg" ? "center" : "start" });
            return scrollY;
          }, selector);
          await page.waitForTimeout(700);
          const shot = await page.cdp("Page.captureScreenshot", { format: "png", captureBeyondViewport: false, clip: { x: 0, y, ...device, scale: 1 } });
          const file = `${os.tmpdir()}/clta-fake-results-${want}-${name}.png`;
          fs.writeFileSync(file, Buffer.from(shot.data, "base64"));
          lines.push(`캡처 ${file}`);
        } catch (e) {
          lines.push(`NOT_RUN 캡처 ${want} ${name} (${String(e).slice(0, 80)})`);
        }
      }

      const downRows = await page.evaluate(async () => {
        const el = document.querySelector('select[aria-label="보기"]');
        el.value = "priceDown";
        el.dispatchEvent(new Event("change", { bubbles: true }));
        await new Promise((r) => setTimeout(r, 700));
        return document.querySelector("main table.mx-table thead th:nth-child(9)").closest("table").querySelectorAll("tbody tr").length;
      });
      check(`${want} 가격 내림 거르기`, downRows === DOWN, `${downRows}/${DOWN}줄`);

      const seen = await page.evaluate(() => ({ types: [...new Set(window.__fakeSeen)], writes: window.__writes }));
      check(`${want} 읽기 요청만`, seen.types.every((t) => ["lastResult", "stats", "ping"].includes(t)) && !seen.writes.length, `${seen.types.join(",")} / 쓰기 ${seen.writes.length} ${seen.writes.join(",")}`);
    }
  }
} catch (e) {
  lines.push(`FAIL 실행 오류 ${String(e).slice(0, 300)}`);
} finally {
  console.log(lines.join("\n"));
  await task.finish({ keep: [] });
}
