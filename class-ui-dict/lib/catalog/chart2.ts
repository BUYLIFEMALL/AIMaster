// © BUYLIFE (buylife.xyz). 차트·데이터 시각화 추가분(UI-726부터). 설명·예시·프롬프트·도면·견본은 BUYLIFE가 새로 작성했다. 숫자는 모두 가상이다.
import type { Item } from "./types.ts";

const N = (n: number) => `UI-${String(725 + n).padStart(3, "0")}`;
// 견본 공통: chart.ts 와 같은 그림 상자 규칙
const G = `.X svg{width:100%;height:auto;max-height:210px;display:block;overflow:visible}.X .ax{font-size:9px;fill:#64748b}.X .gl{stroke:#e2e8f0;stroke-width:1}.X .lg{display:flex;gap:10px;flex-wrap:wrap;font-size:11px;color:#475569;margin-top:6px}.X .lg i{display:inline-block;width:10px;height:10px;border-radius:2px;margin-right:4px;vertical-align:-1px}.X .rd{font-weight:700;color:var(--acc);min-height:18px;margin:4px 0 0}.X .pk{cursor:pointer}.X .pk:hover,.X .pk.on{stroke:#0f172a;stroke-width:1.5}.X .sg{display:flex;gap:4px;margin-bottom:6px;flex-wrap:wrap}.X .sg button{border:1.5px solid #cbd5e1;background:#fff;border-radius:999px;padding:3px 11px;font-size:11px;font-weight:600}.X .sg .on{border-color:var(--acc);color:var(--acc)}`;
const C1 = "var(--acc)";
const C2 = "#f59e0b";
const C3 = "#10b981";
const C4 = "#a855f7";
// 누르면 아래 글에 값을 보여 주는 그림 조각
const pk = (t: string) => `class="pk" data-act="pick" data-text="${t}"`;
const ax = (x: number, y: number, t: string, a = "middle") => `<text class="ax" x="${x}" y="${y}" text-anchor="${a}">${t}</text>`;
// 극좌표 → 직교좌표, 부채꼴 경로
const P = (cx: number, cy: number, r: number, deg: number) => { const a = ((deg - 90) * Math.PI) / 180; return [cx + r * Math.cos(a), cy + r * Math.sin(a)]; };
const arc = (cx: number, cy: number, r0: number, r1: number, a0: number, a1: number) => {
  const [x0, y0] = P(cx, cy, r1, a0), [x1, y1] = P(cx, cy, r1, a1), big = a1 - a0 > 180 ? 1 : 0;
  if (r0 === 0) return `M${cx},${cy} L${x0.toFixed(1)},${y0.toFixed(1)} A${r1},${r1} 0 ${big} 1 ${x1.toFixed(1)},${y1.toFixed(1)} Z`;
  const [x2, y2] = P(cx, cy, r0, a1), [x3, y3] = P(cx, cy, r0, a0);
  return `M${x0.toFixed(1)},${y0.toFixed(1)} A${r1},${r1} 0 ${big} 1 ${x1.toFixed(1)},${y1.toFixed(1)} L${x2.toFixed(1)},${y2.toFixed(1)} A${r0},${r0} 0 ${big} 0 ${x3.toFixed(1)},${y3.toFixed(1)} Z`;
};
const RD = `<p class="rd" data-show>그림을 눌러 보세요</p>`;

export const chartMoreItems: Item[] = [
  // ── 비교
  {
    id: N(1), slug: "lollipop-chart", cat: "chart", sub: "compare", ko: "막대 대신 가는 선과 점으로 그린 막대사탕 그래프", en: "Lollipop chart", type: "변형",
    tags: ["항목 순위", "만족도 비교", "지점 점수"], keys: ["롤리팝 차트", "점 막대", "막대사탕 그래프", "도트 바"],
    summary: "굵은 막대 대신 가는 선 끝에 점을 찍어 값을 보여 줘, 항목이 많아도 화면이 무겁지 않게 비교합니다.",
    problem: "지점 15곳 점수를 막대로 그리니 색 덩어리가 꽉 차서 답답하고 끝 위치가 잘 안 보여요.",
    solve: "가는 선과 점으로 바꾸면 여백이 생겨 점의 위치(값)가 또렷이 보입니다.",
    bad: "굵은 막대 15개 — 화면이 꽉 참",
    good: "가는 선 + 점 — 끝 위치가 또렷",
    tip: "값 순서로 줄 세우고 점 옆에 숫자를 적으세요. 기준선(평균)을 하나 그으면 위아래가 바로 보입니다.",
    when: ["항목이 많은(8개 넘는) 크기 비교"],
    avoid: ["항목이 서너 개(막대그래프로 충분)"],
    how: ["점을 눌러 값을 보세요"],
    req: ["항목마다 왼쪽 이름, 오른쪽으로 가는 회색 선과 끝에 지름 10px 강조색 점을 그려 값을 보여 주세요", "값 큰 순서로 줄 세우고 점 옆에 숫자를 적어 주세요", "평균 자리에 세로 점선과 ‘평균 72’를 그려 주세요"],
    compare: [{ slug: "bar-chart", diff: "막대그래프는 굵은 막대, 막대사탕은 가는 선과 점입니다." }, { slug: "dumbbell-chart", diff: "아령 그래프는 점 두 개로 전후를 견줍니다." }],
    similar: ["horizontal-bar-ranking", "bar-chart", "dumbbell-chart"],
    wire: [[10, 14, 30, 4, "t"], [44, 15, 90, 1, "o"], [132, 12, 8, 8, "a"], [10, 30, 30, 4, "t"], [44, 31, 70, 1, "o"], [112, 28, 8, 8, "a"]],
    demo: {
      hint: "점을 눌러 값을 보세요.",
      html: (() => {
        const d: [string, number][] = [["강남점", 91], ["판교점", 86], ["분당점", 78], ["수원점", 72], ["일산점", 65], ["인천점", 58]];
        return `<div class="X" data-group><svg viewBox="0 0 300 170">${d.map(([n, v], i) => { const y = 18 + i * 25, x = 70 + v * 2.2; return `${ax(64, y + 3, n, "end")}<line x1="70" x2="${x}" y1="${y}" y2="${y}" stroke="#cbd5e1" stroke-width="2"/><circle ${pk(`${n} 만족도 ${v}점`)} cx="${x}" cy="${y}" r="6" fill="${C1}"/>${ax(x + 10, y + 3, String(v), "start")}`; }).join("")}<line x1="${70 + 75 * 2.2}" x2="${70 + 75 * 2.2}" y1="6" y2="160" stroke="#0f172a" stroke-dasharray="3 3"/>${ax(70 + 75 * 2.2, 168, "평균 75")}</svg>${RD}</div>`;
      })(),
      css: G,
      result: "지점마다 가는 선 끝의 점으로 만족도가 보이고, 점선 평균보다 왼쪽인 지점이 한눈에 드러나며, 점을 누르면 값이 나옵니다.",
    },
  },
  {
    id: N(2), slug: "dumbbell-chart", cat: "chart", sub: "compare", ko: "전후 두 값을 선으로 잇는 아령 그래프", en: "Dumbbell chart", type: "변형",
    tags: ["작년·올해 비교", "개선 전후", "목표·실적"], keys: ["덤벨 차트", "아령 차트", "전후 비교", "갭 차트"],
    summary: "항목마다 두 점(작년·올해)을 찍고 선으로 이어, 얼마나 늘거나 줄었는지를 선의 길이와 방향으로 보여 줍니다.",
    problem: "작년과 올해 매출을 묶음 막대로 그리니 막대가 12개나 되어 어느 지점이 많이 늘었는지 안 보여요.",
    solve: "두 점을 선으로 이으면 선이 긴 지점이 많이 바뀐 곳이라 바로 보입니다.",
    bad: "묶음 막대 12개 — 차이가 안 보임",
    good: "점 두 개를 이은 선 — 긴 선이 큰 변화",
    tip: "늘어난 선은 강조색, 줄어든 선은 빨강으로 나누고, 차이가 큰 순서로 줄 세우세요.",
    when: ["항목마다 두 시점·두 값의 차이 비교"],
    avoid: ["시점이 셋 이상(선 그래프로)"],
    how: ["선을 눌러 차이를 보세요"],
    req: ["항목마다 회색 점(작년)과 강조색 점(올해)을 찍고 굵은 선으로 이어 주세요", "줄어든 항목은 선과 올해 점을 빨강으로, 차이 큰 순서로 줄 세워 주세요", "선을 누르면 ‘작년 32 → 올해 58 (+26)’을 보여 주세요"],
    compare: [{ slug: "grouped-bar-chart", diff: "묶음 막대는 값 자체, 아령은 두 값의 차이를 강조합니다." }, { slug: "slope-chart", diff: "기울기 그래프는 순위 변화를 선 기울기로 보여 줍니다." }],
    similar: ["slope-chart", "grouped-bar-chart", "lollipop-chart"],
    wire: [[10, 14, 30, 4, "t"], [60, 12, 8, 8, "o"], [64, 15, 60, 2, "a"], [120, 12, 8, 8, "a"], [10, 34, 30, 4, "t"], [80, 32, 8, 8, "o"], [100, 32, 8, 8, "a"]],
    demo: {
      hint: "선을 눌러 차이를 보세요.",
      html: (() => {
        const d: [string, number, number][] = [["온라인", 32, 58], ["강남점", 40, 52], ["판교점", 30, 36], ["역삼점", 44, 33]];
        return `<div class="X" data-group><svg viewBox="0 0 300 140">${d.map(([n, a, b], i) => { const y = 22 + i * 30, xa = 70 + a * 3.6, xb = 70 + b * 3.6, c = b >= a ? C1 : "#dc2626"; return `${ax(64, y + 3, n, "end")}<line ${pk(`${n}: 작년 ${a} → 올해 ${b} (${b >= a ? "+" : ""}${b - a})`)} x1="${xa}" x2="${xb}" y1="${y}" y2="${y}" stroke="${c}" stroke-width="5" stroke-linecap="round" opacity=".45"/><circle cx="${xa}" cy="${y}" r="6" fill="#94a3b8"/><circle cx="${xb}" cy="${y}" r="6" fill="${c}"/>`; }).join("")}</svg><div class="lg"><span><i style="background:#94a3b8"></i>작년</span><span><i style="background:${C1}"></i>올해(늘어남)</span><span><i style="background:#dc2626"></i>올해(줄어듦)</span></div>${RD}</div>`;
      })(),
      css: G,
      result: "온라인은 긴 강조색 선으로 크게 늘었고 역삼점은 빨간 선으로 줄었음이 보이며, 선을 누르면 ‘작년 → 올해 (차이)’가 나옵니다.",
    },
  },
  {
    id: N(3), slug: "pictogram-chart", cat: "chart", sub: "compare", ko: "그림 아이콘 개수로 양을 보여 주는 그림 그래프", en: "Pictogram chart", type: "변형",
    tags: ["홍보 자료", "어린이 교육", "연간 보고서"], keys: ["픽토그램 차트", "아이콘 차트", "그림 그래프", "isotype"],
    summary: "사람·상자 같은 아이콘 하나를 일정한 양으로 정하고 개수만큼 늘어놓아, 숫자를 몸으로 느끼게 보여 줍니다.",
    problem: "연간 보고서에 ‘배송 1,200상자’를 숫자로만 적으니 아무도 기억하지 못해요.",
    solve: "상자 그림 12개(1개=100상자)로 늘어놓으면 양이 눈에 그려져 오래 기억됩니다.",
    bad: "‘1,200상자’ 숫자 한 줄",
    good: "📦 12개(1개 = 100상자)",
    tip: "아이콘 하나가 얼마인지 범례에 꼭 적으세요. 정확한 비교보다 인상 전달용이라, 끝의 반쪽 아이콘으로 나머지를 보여 줍니다.",
    when: ["홍보·보고서처럼 인상을 남겨야 할 때"],
    avoid: ["정밀한 값 비교(막대그래프로)"],
    how: ["연도를 바꿔 보세요"],
    req: ["아이콘 하나를 100상자로 정하고 값만큼 아이콘을 한 줄 10개씩 늘어놓아 주세요(나머지는 반쯤 흐린 아이콘)", "위에 ‘📦 1개 = 100상자’ 범례를 두세요", "연도 단추를 바꾸면 아이콘이 차례로 늘거나 줄게 해 주세요"],
    compare: [{ slug: "waffle-chart", diff: "와플 그래프는 100칸 중 비율, 그림 그래프는 개수로 양을 보여 줍니다." }, { slug: "bar-chart", diff: "막대그래프가 더 정확한 비교에 맞습니다." }],
    similar: ["waffle-chart", "bar-chart", "stat-card"],
    wire: [[10, 10, 10, 10, "a"], [24, 10, 10, 10, "a"], [38, 10, 10, 10, "a"], [52, 10, 10, 10, "a"], [66, 10, 10, 10, "o"], [10, 30, 80, 5, "t"]],
    demo: {
      hint: "연도를 바꿔 보세요.",
      html: `<div class="X"><div class="sg" data-group>${[["2024", 7], ["2025", 9], ["2026", 12]].map(([y, n], i) => `<button class="${i === 2 ? "on" : ""}" data-act="pick" data-text="" onclick="var R=this.closest('.dm-root');R.style.setProperty('--n',${n});R.querySelector('.tt').textContent='${y}년 · ${Number(n) * 100}상자'">${y}</button>`).join("")}</div><p class="mu">📦 1개 = 100상자 (가상)</p><div class="pc">${Array.from({ length: 15 }, (_, i) => `<span style="--i:${i}">📦</span>`).join("")}</div><p class="tt rd">2026년 · 1,200상자</p></div>`,
      css: `${G}.X{--n:12}.X .mu{font-size:11px;color:#64748b;margin:0 0 6px}.X .pc{display:grid;grid-template-columns:repeat(10,minmax(0,28px));gap:4px}.X .pc span{font-size:clamp(15px,6cqw,22px);text-align:center;transition:opacity .25s,transform .25s}.X .pc span{opacity:calc(var(--n) - var(--i));transform:scale(clamp(.6,calc(var(--n) - var(--i)),1))}`,
      result: "상자 아이콘이 값만큼 늘어서 있고, 연도를 바꾸면 아이콘 개수가 7·9·12개로 바뀌며 아래에 연도와 상자 수가 적힙니다.",
    },
  },
  // ── 추세
  {
    id: N(4), slug: "step-line-chart", cat: "chart", sub: "trend", ko: "값이 계단처럼 한 번에 바뀌는 계단 선 그래프", en: "Step line chart", type: "변형",
    tags: ["요금 변화", "금리", "재고 수량"], keys: ["계단 그래프", "스텝 차트", "단계 변화", "계단식 선"],
    summary: "값이 서서히 변하지 않고 어느 날 한 번에 바뀌는 자료(가격·금리)를 계단 모양 선으로 그려, 바뀐 날과 유지 기간을 정확히 보여 줍니다.",
    problem: "택배비 변화를 보통 선으로 그렸더니 값이 날마다 조금씩 오른 것처럼 보여 오해가 생겼어요.",
    solve: "계단 선으로 그리면 ‘3월에 한 번 올라 7월까지 그대로’가 정확히 보입니다.",
    bad: "비스듬한 선 — 서서히 오른 것처럼 보임",
    good: "계단 선 — 바뀐 날과 유지 기간이 정확",
    tip: "바뀐 지점에 작은 점과 새 값을 적어 두세요. 실제로 서서히 바뀌는 값(기온)에는 쓰지 않습니다.",
    when: ["가격·요금·금리처럼 한 번에 바뀌는 값"],
    avoid: ["연속해서 변하는 값(선 그래프로)"],
    how: ["계단의 점을 눌러 보세요"],
    req: ["값이 바뀌는 날에만 세로로 올라가고 그 사이는 가로로 유지되는 계단 선을 그려 주세요", "바뀐 지점마다 점과 새 값을 적어 주세요", "점을 누르면 ‘3월 1일부터 3,500원’을 보여 주세요"],
    compare: [{ slug: "line-chart", diff: "선 그래프는 연속 변화, 계단 선은 한 번에 바뀌는 값입니다." }, { slug: "area-chart", diff: "면 그래프는 선 아래를 칠해 양을 강조합니다." }],
    similar: ["line-chart", "area-chart", "sparkline"],
    wire: [[20, 70, 30, 2, "a"], [50, 50, 2, 20, "a"], [50, 50, 40, 2, "a"], [90, 30, 2, 20, "a"], [90, 30, 50, 2, "a"]],
    demo: {
      hint: "계단의 점을 눌러 보세요.",
      html: (() => {
        const st: [number, number, string][] = [[0, 3000, "1월"], [2, 3500, "3월"], [6, 3800, "7월"], [9, 4000, "10월"]];
        const x = (m: number) => 30 + m * 22, y = (v: number) => 140 - (v - 2500) / 15;
        let d = `M${x(0)},${y(3000)}`;
        st.slice(1).forEach(([m, v]) => { d += ` H${x(m)} V${y(v)}`; });
        d += ` H${x(12)}`;
        return `<div class="X" data-group><svg viewBox="0 0 300 160">${[3000, 3500, 4000].map((v) => `<line class="gl" x1="30" x2="294" y1="${y(v)}" y2="${y(v)}"/>${ax(26, y(v) + 3, v.toLocaleString(), "end")}`).join("")}<path d="${d}" fill="none" stroke="${C1}" stroke-width="2.5"/>${st.map(([m, v, l]) => `<circle ${pk(`${l} 1일부터 ${v.toLocaleString()}원`)} cx="${x(m)}" cy="${y(v)}" r="5" fill="${C1}"/>${ax(x(m) + 4, y(v) - 7, v.toLocaleString(), "start")}`).join("")}${["1월", "4월", "7월", "10월"].map((l, i) => ax(x(i * 3), 156, l)).join("")}</svg>${RD}</div>`;
      })(),
      css: G,
      result: "택배비가 3월·7월·10월에 한 번씩 올라 그 사이에는 평평하게 유지되는 계단으로 보이고, 점을 누르면 바뀐 날과 금액이 나옵니다.",
    },
  },
  {
    id: N(5), slug: "candlestick-chart", cat: "chart", sub: "trend", ko: "하루의 시작·끝·최고·최저를 한 촛대로 그린 봉 그래프", en: "Candlestick chart", type: "패턴",
    tags: ["주식 시세", "환율", "원자재 가격"], keys: ["캔들 차트", "봉 차트", "주가 그래프", "OHLC"],
    summary: "하루마다 시작·끝 가격은 굵은 몸통으로, 최고·최저는 가는 심지로 그려, 오른 날(빨강)과 내린 날(파랑)을 한눈에 보여 줍니다.",
    problem: "주가를 하루 끝 가격 선으로만 보니 그날 얼마나 크게 흔들렸는지 알 수 없어요.",
    solve: "봉으로 그리면 몸통 길이와 심지로 하루의 흔들림까지 함께 보입니다.",
    bad: "끝 가격 선 하나 — 흔들림을 모름",
    good: "봉 — 시작·끝·최고·최저가 한 번에",
    tip: "한국은 오른 날 빨강·내린 날 파랑이 익숙합니다(나라마다 다르니 범례 필수). 봉을 누르면 네 값을 모두 보여 주세요.",
    when: ["주식·환율처럼 하루 안의 흔들림이 중요한 가격"],
    avoid: ["일반 손님용 간단 추세(선 그래프가 쉽습니다)"],
    how: ["봉을 눌러 네 값을 보세요"],
    req: ["날마다 시작·끝 가격을 몸통(폭 12px), 최고·최저를 가는 심지로 그려 주세요", "끝이 시작보다 높으면 빨강, 낮으면 파랑으로 칠하고 범례를 두세요", "봉을 누르면 ‘12/12 시작 102 · 최고 108 · 최저 99 · 끝 106’을 보여 주세요"],
    compare: [{ slug: "line-chart", diff: "선 그래프는 끝 가격만, 봉 그래프는 하루 네 값을 보여 줍니다." }, { slug: "box-plot", diff: "상자 그림도 범위를 보여 주지만 분포를 요약합니다." }],
    similar: ["line-chart", "box-plot", "area-chart"],
    wire: [[20, 30, 8, 30, "a"], [23, 20, 2, 50, "t"], [40, 40, 8, 20, "o"], [43, 30, 2, 40, "t"], [60, 20, 8, 30, "a"]],
    demo: {
      hint: "봉을 눌러 네 값을 보세요.",
      html: (() => {
        const d: [string, number, number, number, number][] = [["12/08", 100, 104, 97, 103], ["12/09", 103, 106, 101, 102], ["12/10", 102, 103, 96, 98], ["12/11", 98, 105, 97, 104], ["12/12", 104, 110, 103, 108], ["12/13", 108, 109, 101, 102], ["12/14", 102, 107, 100, 106]];
        const y = (v: number) => 150 - (v - 94) * 8;
        return `<div class="X" data-group><svg viewBox="0 0 300 170">${[96, 100, 104, 108].map((v) => `<line class="gl" x1="30" x2="294" y1="${y(v)}" y2="${y(v)}"/>${ax(26, y(v) + 3, String(v), "end")}`).join("")}${d.map(([l, o, h, lo, c], i) => { const x = 50 + i * 36, col = c >= o ? "#dc2626" : "#2563eb"; return `<g ${pk(`${l} 시작 ${o} · 최고 ${h} · 최저 ${lo} · 끝 ${c}`)}><line x1="${x}" x2="${x}" y1="${y(h)}" y2="${y(lo)}" stroke="${col}" stroke-width="1.5"/><rect x="${x - 7}" y="${y(Math.max(o, c))}" width="14" height="${Math.max(2, Math.abs(o - c) * 8)}" fill="${col}"/></g>${ax(x, 166, l.slice(3))}`; }).join("")}</svg><div class="lg"><span><i style="background:#dc2626"></i>오른 날</span><span><i style="background:#2563eb"></i>내린 날</span><span>가상 가격</span></div>${RD}</div>`;
      })(),
      css: `${G}.X g.pk:hover rect,.X g.pk.on rect{stroke:#0f172a;stroke-width:1.5}`,
      result: "날마다 몸통과 심지로 된 봉이 오른 날은 빨강, 내린 날은 파랑으로 서 있고, 봉을 누르면 시작·최고·최저·끝 가격이 나옵니다.",
    },
  },
  {
    id: N(6), slug: "streamgraph", cat: "chart", sub: "trend", ko: "여러 흐름을 물결처럼 쌓은 흐름 그래프", en: "Streamgraph", type: "변형",
    tags: ["장르별 인기", "검색어 흐름", "제품군 매출"], keys: ["스트림그래프", "물결 그래프", "흐름 면 그래프", "테마 리버"],
    summary: "여러 항목의 시간별 양을 가운데 축을 기준으로 위아래로 부드럽게 쌓아, 어느 때 무엇이 두꺼워졌는지 흐름을 보여 줍니다.",
    problem: "제품군 다섯 개의 1년 매출을 선 다섯 개로 그리니 서로 엉켜서 계절 흐름이 안 보여요.",
    solve: "물결처럼 쌓으면 여름엔 캠핑 띠가, 겨울엔 난방 띠가 두꺼워지는 흐름이 한눈에 보입니다.",
    bad: "엉킨 선 다섯 개",
    good: "띠 다섯 개가 계절 따라 두꺼워졌다 얇아짐",
    tip: "정확한 값보다 흐름을 보여 주는 그래프입니다. 띠 위에 마우스를 올리면 그 항목만 진하게, 나머지는 흐리게 하세요.",
    when: ["항목 여럿의 시간 흐름과 비중 변화"],
    avoid: ["정확한 값 비교(쌓은 막대나 선으로)"],
    how: ["띠를 눌러 보세요"],
    req: ["항목마다 시간별 양을 가운데 축 기준 위아래로 쌓아 부드러운 곡선 띠로 그려 주세요", "띠를 누르거나 올리면 그 띠만 진하게, 나머지는 30%로 흐리게 해 주세요", "띠 안쪽 넓은 곳에 항목 이름을 적어 주세요"],
    compare: [{ slug: "area-chart", diff: "면 그래프는 바닥에서 쌓고, 흐름 그래프는 가운데에서 위아래로 쌓습니다." }, { slug: "stacked-bar-100", diff: "100% 막대는 시점마다 비율만 봅니다." }],
    similar: ["area-chart", "stacked-bar-100", "line-chart"],
    wire: [[10, 40, 140, 12, "a"], [10, 30, 140, 10, "o"], [10, 52, 140, 10, "f"], [10, 22, 140, 8, "a"]],
    demo: {
      hint: "띠를 눌러 보세요.",
      html: (() => {
        const ser: [string, string, number[]][] = [["캠핑", C1, [2, 4, 9, 12, 8, 3]], ["난방", "#dc2626", [9, 5, 1, 1, 4, 10]], ["주방", C3, [4, 4, 5, 5, 5, 6]], ["조명", C2, [3, 3, 4, 4, 5, 6]]];
        const xs = [20, 74, 128, 182, 236, 290], mid = 85, k = 3.2;
        const tot = xs.map((_, i) => ser.reduce((s, [, , v]) => s + v[i], 0));
        let base = tot.map((t) => mid - (t * k) / 2);
        const curve = (p: number[][]) => p.map(([x, y], i) => (i === 0 ? `M${x},${y.toFixed(1)}` : `C${(p[i - 1][0] + x) / 2},${p[i - 1][1].toFixed(1)} ${(p[i - 1][0] + x) / 2},${y.toFixed(1)} ${x},${y.toFixed(1)}`)).join(" ");
        const paths = ser.map(([n, c, v]) => {
          const top = xs.map((x, i) => [x, base[i]]), bot = xs.map((x, i) => [x, base[i] + v[i] * k]);
          const rev = [...bot].reverse();
          const d = `${curve(top)} L${rev[0][0]},${rev[0][1].toFixed(1)} ${curve(rev).slice(curve(rev).indexOf("C"))} Z`;
          const mi = v.indexOf(Math.max(...v)), ly = base[mi] + (v[mi] * k) / 2 + 3;
          base = base.map((b, i) => b + v[i] * k);
          return `<path ${pk(`${n}: 가장 많은 때 ${["7월", "8월", "9월", "10월", "11월", "12월"][mi]}`)} d="${d}" fill="${c}" opacity=".75"/><text x="${xs[mi]}" y="${ly}" text-anchor="middle" font-size="9" font-weight="700" fill="#fff" pointer-events="none">${n}</text>`;
        }).join("");
        return `<div class="X" data-group><svg viewBox="0 0 310 175">${paths}${["7월", "8월", "9월", "10월", "11월", "12월"].map((m, i) => ax(xs[i], 172, m)).join("")}</svg>${RD}</div>`;
      })(),
      css: `${G}.X svg:has(.pk.on) .pk:not(.on){opacity:.25}.X .pk{transition:opacity .2s}`,
      result: "제품군 네 개가 물결처럼 쌓여 가을엔 캠핑 띠가, 겨울엔 난방 띠가 두꺼워지는 흐름이 보이고, 띠를 누르면 그 띠만 진하게 남습니다.",
    },
  },
  {
    id: N(7), slug: "dual-axis-chart", cat: "chart", sub: "trend", ko: "단위가 다른 두 값을 양쪽 축에 그린 두 축 그래프", en: "Dual-axis chart", type: "패턴",
    tags: ["매출과 방문자", "기온과 판매량", "광고비와 주문"], keys: ["이중 축", "콤보 차트", "막대+선 그래프", "보조 축"],
    summary: "막대(왼쪽 축, 매출 만원)와 선(오른쪽 축, 방문자 명)처럼 단위가 다른 두 값을 한 그림에 겹쳐 함께 움직이는지 보여 줍니다.",
    problem: "광고비를 늘린 달에 주문도 늘었는지 보려고 그래프 두 장을 번갈아 봐요.",
    solve: "한 그림에 막대와 선으로 겹치면 함께 오르내리는지 바로 보입니다.",
    bad: "그래프 두 장을 번갈아 보기",
    good: "막대(광고비) + 선(주문)이 한 그림에",
    tip: "두 축의 색을 각 그래프 색과 같게 해 어느 축인지 헷갈리지 않게 하세요. 축 범위를 조작하면 없는 관계도 있어 보이니 둘 다 0에서 시작합니다.",
    when: ["단위가 다른 두 값의 관계를 볼 때"],
    avoid: ["세 값 이상(어지러움)", "같은 단위 두 값(한 축으로)"],
    how: ["달을 눌러 두 값을 보세요"],
    req: ["왼쪽 축(강조색)에 광고비 막대, 오른쪽 축(주황)에 주문 수 선을 겹쳐 그려 주세요", "축 글자 색을 각 그래프 색과 같게 하고, 두 축 모두 0에서 시작해 주세요", "달을 누르면 ‘10월 · 광고비 120만원 · 주문 340건’을 보여 주세요"],
    compare: [{ slug: "line-chart", diff: "선 그래프는 같은 단위의 흐름을 봅니다." }, { slug: "scatter-plot", diff: "흩어진 점 그래프는 두 값의 관계를 시간 없이 봅니다." }],
    similar: ["line-chart", "bar-chart", "scatter-plot"],
    wire: [[20, 50, 14, 40, "a"], [44, 40, 14, 50, "a"], [68, 30, 14, 60, "a"], [20, 40, 70, 2, "o"], [4, 10, 8, 80, "t"], [148, 10, 8, 80, "t"]],
    demo: {
      hint: "달을 눌러 두 값을 보세요.",
      html: (() => {
        const m = ["7월", "8월", "9월", "10월", "11월", "12월"], ad = [60, 80, 70, 120, 150, 110], od = [180, 220, 200, 340, 420, 300];
        const x = (i: number) => 52 + i * 42, ya = (v: number) => 150 - v * 0.8, yo = (v: number) => 150 - v * 0.28;
        return `<div class="X" data-group><svg viewBox="0 0 310 170">${[0, 50, 100, 150].map((v) => `<line class="gl" x1="30" x2="280" y1="${ya(v)}" y2="${ya(v)}"/><text x="26" y="${ya(v) + 3}" text-anchor="end" font-size="9" fill="${C1}">${v}</text>`).join("")}${[0, 150, 300, 450].map((v) => `<text x="284" y="${yo(v) + 3}" font-size="9" fill="${C2}">${v}</text>`).join("")}${m.map((l, i) => `<rect ${pk(`${l} · 광고비 ${ad[i]}만원 · 주문 ${od[i]}건`)} x="${x(i) - 12}" y="${ya(ad[i])}" width="24" height="${ad[i] * 0.8}" fill="${C1}" opacity=".8"/>${ax(x(i), 164, l)}`).join("")}<polyline points="${od.map((v, i) => `${x(i)},${yo(v)}`).join(" ")}" fill="none" stroke="${C2}" stroke-width="2.5"/>${od.map((v, i) => `<circle cx="${x(i)}" cy="${yo(v)}" r="3.5" fill="${C2}"/>`).join("")}</svg><div class="lg"><span><i style="background:${C1}"></i>광고비(만원, 왼쪽 축)</span><span><i style="background:${C2}"></i>주문(건, 오른쪽 축)</span></div>${RD}</div>`;
      })(),
      css: G,
      result: "광고비 막대와 주문 선이 함께 10~11월에 올라가는 모습이 보이고, 축 글자 색이 그래프 색과 같아 헷갈리지 않으며, 달을 누르면 두 값이 나옵니다.",
    },
  },
  // ── 비율
  {
    id: N(8), slug: "sunburst-chart", cat: "chart", sub: "share", ko: "안쪽 큰 분류와 바깥 작은 분류를 겹친 햇살 그래프", en: "Sunburst chart", type: "패턴",
    tags: ["분류별 매출", "예산 구성", "폴더 용량"], keys: ["선버스트", "다층 원그래프", "계층 비율", "햇살 차트"],
    summary: "안쪽 고리는 큰 분류(캠핑·주방), 바깥 고리는 그 안의 작은 분류로 나눠, 두 단계의 비율을 한 원에서 보여 줍니다.",
    problem: "큰 분류 비율과 그 안 상품 비율을 보려면 원그래프를 여러 장 그려야 해요.",
    solve: "고리 두 겹으로 그리면 ‘캠핑이 60%, 그중 텐트가 가장 큼’을 한 그림에서 봅니다.",
    bad: "원그래프 여러 장",
    good: "안쪽 큰 분류 + 바깥 작은 분류 한 원",
    tip: "바깥 조각은 안쪽 조각과 같은 색의 옅은 단계로 칠해 어디에 속하는지 보이게 하세요. 세 겹 넘으면 읽기 어렵습니다.",
    when: ["두 단계로 나뉜 구성 비율"],
    avoid: ["단계가 하나(원그래프로)", "정확한 비교(막대로)"],
    how: ["조각을 눌러 보세요"],
    req: ["안쪽 고리에 큰 분류, 바깥 고리에 그 안의 작은 분류를 같은 각도 범위로 나눠 그려 주세요", "바깥 조각은 안쪽 조각과 같은 색의 옅은 단계로 칠해 주세요", "조각을 누르면 ‘캠핑 › 텐트 · 전체의 28%’를 보여 주세요"],
    compare: [{ slug: "treemap", diff: "트리맵은 네모 칸으로 계층 비율을 보여 줍니다." }, { slug: "donut-chart", diff: "도넛은 한 단계뿐입니다." }],
    similar: ["treemap", "donut-chart", "stacked-bar-100"],
    wire: [[55, 25, 50, 50, "a"], [45, 15, 70, 70, "o"]],
    demo: {
      hint: "조각을 눌러 보세요.",
      html: (() => {
        const tree: [string, string, [string, number][]][] = [["캠핑", C1, [["텐트", 28], ["의자", 18], ["침낭", 14]]], ["주방", C2, [["코펠", 15], ["버너", 9]]], ["조명", C3, [["랜턴", 16]]]];
        let a = 0, s = "";
        tree.forEach(([n, c, kids]) => { const tot = kids.reduce((t, [, v]) => t + v, 0); const a0 = a; s += `<path ${pk(`${n} · 전체의 ${tot}%`)} d="${arc(150, 90, 22, 52, a0, a0 + tot * 3.6)}" fill="${c}" stroke="#fff" stroke-width="2"/>`; let b = a0; kids.forEach(([k, v], j) => { s += `<path ${pk(`${n} › ${k} · 전체의 ${v}%`)} d="${arc(150, 90, 54, 84, b, b + v * 3.6)}" fill="color-mix(in srgb,${c} ${70 - j * 20}%,#fff)" stroke="#fff" stroke-width="2"/>`; const [lx, ly] = P(150, 90, 69, b + v * 1.8); s += `<text x="${lx.toFixed(1)}" y="${(ly + 3).toFixed(1)}" text-anchor="middle" font-size="8" font-weight="700" fill="#0f172a" pointer-events="none">${k}</text>`; b += v * 3.6; }); const [lx, ly] = P(150, 90, 37, a0 + tot * 1.8); s += `<text x="${lx.toFixed(1)}" y="${(ly + 3).toFixed(1)}" text-anchor="middle" font-size="9" font-weight="800" fill="#fff" pointer-events="none">${n}</text>`; a += tot * 3.6; });
        return `<div class="X" data-group><svg viewBox="0 0 300 180">${s}<text x="150" y="94" text-anchor="middle" font-size="9" fill="#64748b">매출</text></svg>${RD}</div>`;
      })(),
      css: G,
      result: "안쪽 고리에 캠핑·주방·조명, 바깥 고리에 그 안의 상품이 같은 색의 옅은 단계로 나뉘어 보이고, 조각을 누르면 ‘캠핑 › 텐트 · 전체의 28%’처럼 나옵니다.",
    },
  },
  {
    id: N(9), slug: "marimekko-chart", cat: "chart", sub: "share", ko: "막대 폭과 높이로 두 비율을 함께 보여 주는 넓이 막대", en: "Marimekko chart", type: "패턴",
    tags: ["시장 점유율", "지역별 구성", "고객층 분석"], keys: ["마리메꼬 차트", "모자이크 차트", "가변 폭 막대", "메코 차트"],
    summary: "막대의 폭은 무리의 크기(지역 매출), 막대 안 칸의 높이는 그 무리 안의 비율(상품 구성)로 그려, 두 비율을 넓이로 함께 보여 줍니다.",
    problem: "지역마다 상품 구성 비율을 100% 막대로 그렸더니, 매출이 작은 지역도 똑같이 커 보여 중요도를 잘못 읽었어요.",
    solve: "막대 폭을 지역 매출만큼 넓히면 큰 시장의 구성이 더 넓게 보여 중요도까지 함께 읽힙니다.",
    bad: "같은 폭 100% 막대 — 작은 지역도 커 보임",
    good: "폭 = 지역 크기, 높이 = 구성 비율",
    tip: "읽는 법이 낯설 수 있으니 ‘폭은 지역 매출, 높이는 상품 비율’ 설명을 꼭 붙이세요. 무리는 5개 안쪽이 좋습니다.",
    when: ["무리 크기와 그 안 구성을 함께 볼 때"],
    avoid: ["처음 보는 손님용 자료(설명이 필요합니다)"],
    how: ["칸을 눌러 보세요"],
    req: ["무리(지역)마다 막대 폭을 매출 비율만큼, 막대 안을 상품 비율만큼 위아래로 나눠 칠해 주세요", "아래에 지역 이름과 매출 %, 위에 ‘폭 = 지역 매출 · 높이 = 상품 비율’ 설명을 두세요", "칸을 누르면 ‘서울 · 텐트 40% · 전체의 18%’를 보여 주세요"],
    compare: [{ slug: "stacked-bar-100", diff: "100% 막대는 폭이 모두 같습니다." }, { slug: "treemap", diff: "트리맵도 넓이로 비율을 보이지만 축이 없습니다." }],
    similar: ["stacked-bar-100", "treemap", "grouped-bar-chart"],
    wire: [[10, 10, 60, 30, "a"], [10, 40, 60, 40, "o"], [72, 10, 40, 50, "a"], [72, 60, 40, 20, "o"], [114, 10, 30, 20, "a"], [114, 30, 30, 50, "o"]],
    demo: {
      hint: "칸을 눌러 보세요.",
      html: (() => {
        const reg: [string, number, number[]][] = [["서울", 45, [40, 35, 25]], ["경기", 30, [30, 45, 25]], ["부산", 15, [50, 20, 30]], ["기타", 10, [20, 40, 40]]];
        const cols = [C1, C2, C3], names = ["텐트", "의자", "조명"];
        let x = 20, s = "";
        reg.forEach(([n, w, sh]) => { const W = w * 2.6; let y = 14; sh.forEach((p, j) => { const H = p * 1.3; s += `<rect ${pk(`${n} · ${names[j]} ${p}% · 전체의 ${Math.round((w * p) / 100)}%`)} x="${x}" y="${y}" width="${W - 2}" height="${H - 2}" fill="${cols[j]}" opacity=".8"/>`; if (W > 40 && H > 18) s += `<text x="${x + W / 2}" y="${y + H / 2 + 3}" text-anchor="middle" font-size="9" fill="#fff" font-weight="700" pointer-events="none">${p}%</text>`; y += H; }); s += ax(x + W / 2, 160, `${n} ${w}%`); x += W; });
        return `<div class="X" data-group><svg viewBox="0 0 300 170">${s}</svg><div class="lg">${names.map((n, i) => `<span><i style="background:${cols[i]}"></i>${n}</span>`).join("")}<span>폭 = 지역 매출 · 높이 = 상품 비율</span></div>${RD}</div>`;
      })(),
      css: G,
      result: "서울 막대가 가장 넓고 그 안이 상품 비율로 나뉘어, 큰 시장의 구성이 더 넓게 보이며, 칸을 누르면 지역·상품 비율과 전체 중 몫이 나옵니다.",
    },
  },
  {
    id: N(10), slug: "gauge-chart", cat: "chart", sub: "share", ko: "목표 대비 얼마나 찼는지 반원 바늘로 보여 주는 계기판", en: "Gauge chart", type: "변형",
    tags: ["목표 달성률", "서버 사용량", "예산 소진"], keys: ["게이지 차트", "계기판", "스피도미터", "달성률 표시"],
    summary: "반원 눈금 위에 지금 값만큼 색을 채우고 바늘을 세워, 목표나 한도 대비 얼마나 찼는지 자동차 계기판처럼 보여 줍니다.",
    problem: "이번 달 목표 달성률이 표 구석 숫자 하나라서 아무도 신경 쓰지 않아요.",
    solve: "대시보드 위에 계기판으로 크게 두면 ‘78%, 거의 다 왔다’가 바로 느껴집니다.",
    bad: "표 구석의 ‘78%’",
    good: "반원 계기판 78% + 남은 22%",
    tip: "구간을 초록(양호)·노랑(주의)·빨강(위험)으로 나누면 숫자를 몰라도 상태를 압니다. 한 화면에 계기판은 한두 개만 두세요.",
    when: ["한 값의 목표·한도 대비 상태"],
    avoid: ["여러 값 비교(막대로)", "시간 흐름(선으로)"],
    how: ["값 단추를 바꿔 보세요"],
    req: ["반원 눈금에 0~100%를 두고 지금 값만큼 색 띠를 채운 뒤 바늘을 세워 주세요(0.6초 동안 움직이게)", "0~60% 빨강, 60~85% 노랑, 85~100% 초록 구간을 옅게 깔아 주세요", "가운데 아래에 ‘78% · 목표 1,000만원 중 780만원’을 크게 적어 주세요"],
    compare: [{ slug: "bullet-chart", diff: "목표 대비 막대는 가로 막대로 더 좁은 자리에 맞습니다." }, { slug: "project-progress-bar", diff: "진행 막대는 끝낸 일의 비율입니다." }],
    similar: ["bullet-chart", "donut-chart", "stat-card"],
    wire: [[30, 20, 100, 50, "o"], [30, 20, 70, 50, "a"], [78, 30, 3, 40, "t"], [56, 76, 48, 8, "t"]],
    demo: {
      hint: "값 단추를 바꿔 보세요.",
      html: `<div class="X" style="--v:78"><div class="sg" data-group>${[45, 78, 96].map((v, i) => `<button class="${i === 1 ? "on" : ""}" data-act="pick" data-text="" onclick="var R=this.closest('.dm-root');R.style.setProperty('--v',${v});R.querySelector('.vv').textContent='${v}%';R.querySelector('.vm').textContent='목표 1,000만원 중 ${v * 10}만원'">${v}%</button>`).join("")}</div><svg viewBox="0 0 300 160"><path d="${arc(150, 130, 70, 100, -90, 18)}" fill="#fee2e2"/><path d="${arc(150, 130, 70, 100, 18, 63)}" fill="#fef3c7"/><path d="${arc(150, 130, 70, 100, 63, 90)}" fill="#dcfce7"/><path class="fill" d="M60,130 A90,90 0 0 1 240,130" fill="none" stroke="${C1}" stroke-width="14" pathLength="100"/><g class="nd"><line x1="150" y1="130" x2="150" y2="52" stroke="#0f172a" stroke-width="3" stroke-linecap="round"/><circle cx="150" cy="130" r="7" fill="#0f172a"/></g>${ax(52, 146, "0%")}${ax(248, 146, "100%")}</svg><p class="vv">78%</p><p class="vm">목표 1,000만원 중 780만원</p></div>`,
      css: `${G}.X{text-align:center}.X .sg{justify-content:center}.X .fill{stroke-dasharray:var(--v) 100;transition:stroke-dasharray .6s}.X .nd{transform-origin:150px 130px;transform:rotate(calc(var(--v) * 1.8deg - 90deg));transition:transform .6s}.X .vv{margin:-8px 0 0;font-size:26px;font-weight:800;color:var(--acc)}.X .vm{margin:0;font-size:12px;color:#64748b}`,
      result: "반원 계기판에 78%만큼 색이 차고 바늘이 노랑 구간을 가리키며, 값을 바꾸면 띠와 바늘이 함께 움직여 빨강·초록 구간으로 옮겨 갑니다.",
    },
  },
  // ── 분포
  {
    id: N(11), slug: "violin-plot", cat: "chart", sub: "spread", ko: "값이 몰린 곳을 두께로 보여 주는 바이올린 그림", en: "Violin plot", type: "패턴",
    tags: ["배송 시간 분포", "점수 분포", "연령 분포"], keys: ["바이올린 플롯", "분포 모양", "밀도 그래프", "분포 비교"],
    summary: "값이 많이 몰린 높이는 두껍게, 드문 높이는 얇게 그린 좌우 대칭 모양으로, 무리마다 분포의 생김새를 견줍니다.",
    problem: "택배사 세 곳의 배송 시간을 평균만 보니 비슷한데, 실제로는 한 곳이 가끔 아주 늦어요.",
    solve: "분포 모양으로 그리면 한 곳만 아래로 긴 꼬리가 있어 가끔 늦는 게 보입니다.",
    bad: "평균 세 개 — 모두 비슷해 보임",
    good: "바이올린 모양 — 긴 꼬리가 드러남",
    tip: "가운데에 중앙값 점과 상자(25~75%)를 함께 그리면 읽기 쉽습니다. 자료가 아주 적으면(30개 미만) 점을 그대로 찍는 편이 정직합니다.",
    when: ["무리 여럿의 분포 모양 비교"],
    avoid: ["자료가 몇 개뿐일 때(점 그래프로)"],
    how: ["모양을 눌러 보세요"],
    req: ["무리마다 값의 밀도를 좌우 대칭 두께로 그린 모양을 나란히 세워 주세요", "모양 가운데에 흰 중앙값 점과 가는 상자(25~75%)를 겹쳐 주세요", "모양을 누르면 ‘B택배 · 중앙값 1.8일 · 늦은 쪽 꼬리 5일’을 보여 주세요"],
    compare: [{ slug: "box-plot", diff: "상자 그림은 요약만, 바이올린은 모양까지 보여 줍니다." }, { slug: "histogram", diff: "히스토그램은 한 무리의 분포를 막대로 봅니다." }],
    similar: ["box-plot", "histogram", "dot-strip-plot"],
    wire: [[30, 10, 20, 70, "a"], [70, 20, 20, 50, "a"], [110, 10, 20, 80, "a"], [38, 40, 4, 4, "o"]],
    demo: {
      hint: "모양을 눌러 보세요.",
      html: (() => {
        const g: [string, string, number[], string][] = [["A택배", C1, [0, 2, 8, 14, 9, 3, 1, 0, 0, 0], "중앙값 1.6일 · 고르게 빠름"], ["B택배", C2, [0, 3, 12, 10, 4, 2, 2, 2, 1, 0], "중앙값 1.8일 · 늦은 쪽 꼬리 5일"], ["C택배", C3, [0, 0, 2, 6, 12, 8, 2, 0, 0, 0], "중앙값 2.3일 · 늦지만 고름"]];
        const y = (i: number) => 18 + i * 14;
        return `<div class="X" data-group><svg viewBox="0 0 300 170">${[0, 1, 2, 3, 4, 5].map((d) => `<line class="gl" x1="40" x2="290" y1="${y(d * 1.8)}" y2="${y(d * 1.8)}"/>${ax(36, y(d * 1.8) + 3, d + "일", "end")}`).join("")}${g.map(([n, c, den, t], k) => { const cx = 90 + k * 80; const r = den.map((v, i) => [cx + v * 2.4, y(i)]), l = den.map((v, i) => [cx - v * 2.4, y(i)]).reverse(); const pts = [...r, ...l].map(([a, b]) => `${a.toFixed(1)},${b}`).join(" "); const med = den.reduce((s, v, i) => s + v * i, 0) / den.reduce((s, v) => s + v, 0); return `<polygon ${pk(`${n} · ${t}`)} points="${pts}" fill="${c}" opacity=".7" stroke-linejoin="round"/><rect x="${cx - 3}" y="${y(med - 0.8)}" width="6" height="${14 * 1.6}" fill="#0f172a" pointer-events="none"/><circle cx="${cx}" cy="${y(med)}" r="3" fill="#fff" pointer-events="none"/>${ax(cx, 166, n)}`; }).join("")}</svg>${RD}</div>`;
      })(),
      css: `${G}.X polygon.pk.on{opacity:.95}`,
      result: "택배사마다 바이올린 모양이 세워져 B택배만 아래쪽(늦은 쪽)으로 긴 꼬리가 있는 것이 보이고, 모양을 누르면 중앙값과 특징이 나옵니다.",
    },
  },
  {
    id: N(12), slug: "population-pyramid", cat: "chart", sub: "spread", ko: "두 무리의 나이대를 좌우로 맞댄 인구 피라미드", en: "Population pyramid", type: "변형",
    tags: ["회원 나이대", "고객층 분석", "인구 구조"], keys: ["인구 피라미드", "연령 분포", "좌우 막대", "버터플라이 차트"],
    summary: "가운데 세로축에 나이대를 두고, 왼쪽은 남성·오른쪽은 여성 막대를 맞대어 두 무리의 나이 분포를 한 번에 견줍니다.",
    problem: "회원 나이대를 남녀 따로 막대그래프 두 장으로 보니 어느 나이대에서 차이가 큰지 비교가 안 돼요.",
    solve: "좌우로 맞대면 30대에서 여성이 훨씬 많다는 차이가 막대 길이로 바로 보입니다.",
    bad: "그래프 두 장을 번갈아 보기",
    good: "좌우로 맞댄 막대 — 나이대별 차이가 보임",
    tip: "두 쪽 가로축 눈금을 같게 맞추세요(한쪽만 늘이면 왜곡). 막대 끝에 %를 적고, 가장 많은 나이대를 강조합니다.",
    when: ["두 무리의 나이·구간 분포 비교"],
    avoid: ["무리가 셋 이상(묶음 막대로)"],
    how: ["막대를 눌러 보세요"],
    req: ["가운데에 나이대(10대~60대 이상)를 세로로 두고, 왼쪽은 남성(파랑), 오른쪽은 여성(주황) 막대를 맞대어 그려 주세요", "두 쪽 가로축 눈금을 같게 맞추고 막대 끝에 %를 적어 주세요", "막대를 누르면 ‘30대 여성 · 회원의 24%’를 보여 주세요"],
    compare: [{ slug: "grouped-bar-chart", diff: "묶음 막대는 나란히, 피라미드는 좌우로 맞대 분포 모양을 보여 줍니다." }, { slug: "histogram", diff: "히스토그램은 한 무리의 분포입니다." }],
    similar: ["histogram", "grouped-bar-chart", "dumbbell-chart"],
    wire: [[70, 10, 20, 80, "t"], [40, 14, 30, 8, "a"], [90, 14, 40, 8, "o"], [30, 26, 40, 8, "a"], [90, 26, 50, 8, "o"]],
    demo: {
      hint: "막대를 눌러 보세요.",
      html: (() => {
        const d: [string, number, number][] = [["60대+", 4, 5], ["50대", 7, 9], ["40대", 10, 14], ["30대", 12, 24], ["20대", 9, 18], ["10대", 3, 4]];
        return `<div class="X" data-group><svg viewBox="0 0 300 175">${d.map(([a, m, f], i) => { const y = 12 + i * 24; return `<rect ${pk(`${a} 남성 · 회원의 ${m}%`)} x="${126 - m * 4.4}" y="${y}" width="${m * 4.4}" height="18" fill="#2563eb" opacity=".8"/>${ax(122 - m * 4.4, y + 12, m + "%", "end")}<text x="150" y="${y + 13}" text-anchor="middle" font-size="9" font-weight="700" fill="#334155">${a}</text><rect ${pk(`${a} 여성 · 회원의 ${f}%`)} x="174" y="${y}" width="${f * 4.4}" height="18" fill="${C2}" opacity=".85"/>${ax(178 + f * 4.4, y + 12, f + "%", "start")}`; }).join("")}${ax(80, 170, "◀ 남성")}${ax(220, 170, "여성 ▶")}</svg>${RD}</div>`;
      })(),
      css: G,
      result: "나이대를 가운데 두고 남녀 막대가 맞대어 있어 30대·20대에서 여성 쪽이 훨씬 긴 것이 보이며, 막대를 누르면 비율이 나옵니다.",
    },
  },
  // ── 관계
  {
    id: N(13), slug: "connected-scatter-plot", cat: "chart", sub: "relation", ko: "점을 시간 순으로 이어 두 값이 함께 움직인 길을 보여 주는 이은 점 그래프", en: "Connected scatter plot", type: "패턴",
    tags: ["가격과 판매량", "광고비와 매출", "물가와 임금"], keys: ["연결 산점도", "궤적 그래프", "시간 산점도", "경로 차트"],
    summary: "가로는 한 값(가격), 세로는 다른 값(판매량)으로 점을 찍고 달 순서대로 이어, 두 값이 함께 어디로 움직여 왔는지 길로 보여 줍니다.",
    problem: "가격을 올린 뒤 판매량이 어떻게 바뀌었는지, 선 그래프 두 장으로는 관계가 잘 안 보여요.",
    solve: "점을 달 순서로 이으면 ‘가격이 오르자 판매가 줄다가 다시 회복’한 길이 보입니다.",
    bad: "선 그래프 두 장 — 관계가 안 보임",
    good: "시간 순으로 이은 점 — 함께 움직인 길",
    tip: "시작 점과 끝 점에 달 이름을 적고 선 끝에 화살표를 그려 방향을 알려 주세요. 낯선 그래프라 읽는 법 한 줄을 붙입니다.",
    when: ["두 값이 시간에 따라 함께 움직인 길"],
    avoid: ["손님용 단순 자료(설명이 필요합니다)"],
    how: ["점을 눌러 보세요"],
    req: ["가로축 가격, 세로축 판매량으로 달마다 점을 찍고 시간 순으로 선으로 이어 주세요(끝에 화살표)", "첫 점과 마지막 점에 달 이름을, 위에 ‘점을 따라가면 시간 순서’ 설명을 적어 주세요", "점을 누르면 ‘10월 · 가격 3.5만원 · 판매 120개’를 보여 주세요"],
    compare: [{ slug: "scatter-plot", diff: "흩어진 점 그래프는 순서 없이 관계만 봅니다." }, { slug: "dual-axis-chart", diff: "두 축 그래프는 시간을 가로에 두고 두 값을 겹칩니다." }],
    similar: ["scatter-plot", "dual-axis-chart", "slope-chart"],
    wire: [[20, 60, 6, 6, "a"], [50, 40, 6, 6, "a"], [80, 50, 6, 6, "a"], [110, 20, 6, 6, "a"], [23, 50, 90, 2, "o"]],
    demo: {
      hint: "점을 눌러 보세요.",
      html: (() => {
        const d: [string, number, number][] = [["7월", 2.8, 150], ["8월", 3.0, 160], ["9월", 3.5, 110], ["10월", 3.5, 120], ["11월", 3.3, 145], ["12월", 3.2, 170]];
        const x = (v: number) => 40 + (v - 2.6) * 220, y = (v: number) => 150 - (v - 90) * 1.5;
        return `<div class="X" data-group><svg viewBox="0 0 300 175"><defs><marker id="swnar" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto"><path d="M0,0 L10,5 L0,10 Z" fill="${C1}"/></marker></defs>${[100, 140, 180].map((v) => `<line class="gl" x1="40" x2="290" y1="${y(v)}" y2="${y(v)}"/>${ax(36, y(v) + 3, String(v), "end")}`).join("")}${[2.8, 3.2, 3.6].map((v) => ax(x(v), 164, v + "만원")).join("")}<polyline points="${d.map(([, a, b]) => `${x(a).toFixed(1)},${y(b).toFixed(1)}`).join(" ")}" fill="none" stroke="${C1}" stroke-width="2" marker-end="url(#swnar)" opacity=".6"/>${d.map(([m, a, b], i) => `<circle ${pk(`${m} · 가격 ${a}만원 · 판매 ${b}개`)} cx="${x(a).toFixed(1)}" cy="${y(b).toFixed(1)}" r="5" fill="${C1}"/>${i === 0 || i === d.length - 1 || i === 2 ? ax(x(a) + 8, y(b) - 6, m, "start") : ""}`).join("")}${ax(165, 175, "가로 가격 · 세로 판매량 · 점을 따라가면 시간 순서")}</svg>${RD}</div>`;
      })(),
      css: G,
      result: "7월에서 시작한 점이 9월에 가격이 오르며 아래로 꺾였다가 12월로 다시 올라가는 길이 화살표로 보이고, 점을 누르면 그달 가격과 판매량이 나옵니다.",
    },
  },
  {
    id: N(14), slug: "network-graph", cat: "chart", sub: "relation", ko: "점과 선으로 서로의 연결을 보여 주는 관계망 그래프", en: "Network graph", type: "패턴",
    tags: ["함께 산 상품", "팀 협업", "추천 관계"], keys: ["네트워크 그래프", "노드 링크", "관계도", "연결망"],
    summary: "항목은 동그라미(점), 관계는 선으로 이어, 함께 자주 엮이는 무리와 가운데 역할을 하는 항목을 보여 줍니다.",
    problem: "어떤 상품끼리 함께 많이 팔리는지 표로 보니 20×20 칸이라 한눈에 안 들어와요.",
    solve: "관계망으로 그리면 ‘텐트–침낭–랜턴’이 한 무리로 뭉쳐 있는 게 보여 묶음 상품을 바로 기획합니다.",
    bad: "20×20 숫자 표",
    good: "점과 선 — 뭉친 무리와 가운데 상품이 보임",
    tip: "선 굵기로 관계의 세기를, 점 크기로 연결 수를 보여 주세요. 점을 누르면 이어진 것만 남기고 나머지를 흐리게 해야 복잡해도 읽힙니다.",
    when: ["항목 사이 연결·묶음을 찾을 때"],
    avoid: ["항목이 수백 개(덩어리로만 보입니다)", "정확한 값 비교"],
    how: ["점을 눌러 이어진 것만 보세요"],
    req: ["항목을 동그라미로, 함께 팔린 관계를 선으로 이어 주세요(선 굵기 = 함께 팔린 횟수, 점 크기 = 연결 수)", "점을 누르면 그 점과 이어진 점·선만 진하게, 나머지는 20%로 흐리게 해 주세요", "누른 점의 이름과 ‘함께 많이 산 상품: 침낭 42번 · 랜턴 31번’을 보여 주세요"],
    compare: [{ slug: "heatmap-chart", diff: "히트맵은 같은 관계를 칸으로, 관계망은 점과 선으로 보여 줍니다." }, { slug: "sankey-diagram", diff: "흐름 띠 그래프는 한 방향 흐름의 양을 보여 줍니다." }],
    similar: ["chord-diagram", "heatmap-chart", "sankey-diagram"],
    wire: [[70, 40, 14, 14, "a"], [30, 20, 10, 10, "o"], [110, 20, 10, 10, "o"], [40, 70, 10, 10, "o"], [110, 70, 10, 10, "o"], [40, 28, 34, 1, "t"]],
    demo: {
      hint: "점을 눌러 이어진 것만 보세요.",
      html: (() => {
        const nd: [string, number, number][] = [["텐트", 150, 80], ["침낭", 80, 45], ["랜턴", 220, 45], ["의자", 90, 130], ["코펠", 230, 130], ["버너", 270, 90]];
        const ed: [number, number, number][] = [[0, 1, 42], [0, 2, 31], [0, 3, 22], [1, 2, 12], [0, 4, 15], [4, 5, 38], [3, 1, 8]];
        const deg = nd.map((_, i) => ed.filter(([a, b]) => a === i || b === i).length);
        const info = nd.map((_, i) => ed.filter(([a, b]) => a === i || b === i).sort((p, q) => q[2] - p[2]).map(([a, b, w]) => `${nd[a === i ? b : a][0]} ${w}번`).join(" · "));
        return `<div class="X"><svg viewBox="0 0 300 170">${ed.map(([a, b, w]) => `<line class="e n${a} n${b}" x1="${nd[a][1]}" y1="${nd[a][2]}" x2="${nd[b][1]}" y2="${nd[b][2]}" stroke="#94a3b8" stroke-width="${(w / 8).toFixed(1)}"/>`).join("")}${nd.map(([n, x, y], i) => `<g class="nd" data-i="${i}" onclick="var R=this.closest('.dm-root'),on=this.classList.contains('on');R.querySelectorAll('.nd,.e').forEach(function(e){e.classList.remove('on','dim')});if(on){R.querySelector('.rd').textContent='점을 눌러 보세요';return}this.classList.add('on');R.querySelectorAll('.e').forEach(function(e){e.classList.toggle('dim',!e.classList.contains('n${i}'))});R.querySelectorAll('.nd').forEach(function(g){var hit=g===this||R.querySelector('.e.n${i}.n'+g.dataset.i);g.classList.toggle('dim',!hit)},this);R.querySelector('.rd').textContent='${n} · 함께 많이 산 상품: ${info[i]}'"><circle cx="${x}" cy="${y}" r="${8 + deg[i] * 3}" fill="${i === 0 ? C1 : "color-mix(in srgb," + C1 + " 45%,#fff)"}" stroke="#fff" stroke-width="2"/><text x="${x}" y="${y + 3}" text-anchor="middle" font-size="9" font-weight="700" fill="#0f172a" pointer-events="none">${n}</text></g>`).join("")}</svg><p class="rd">점을 눌러 보세요</p></div>`;
      })(),
      css: `${G}.X .nd{cursor:pointer;transition:opacity .2s}.X .e{transition:opacity .2s}.X .dim{opacity:.15}.X .nd.on circle{stroke:#0f172a}`,
      result: "텐트가 가운데 큰 점으로 침낭·랜턴·의자와 굵은 선으로 이어져 있고, 점을 누르면 이어진 점과 선만 남고 나머지가 흐려지며 함께 산 횟수가 나옵니다.",
    },
  },
  {
    id: N(15), slug: "parallel-coordinates", cat: "chart", sub: "relation", ko: "여러 기준을 세로줄로 세우고 항목을 선으로 꿴 평행 좌표 그래프", en: "Parallel coordinates", type: "패턴",
    tags: ["상품 비교", "후보 고르기", "성능 비교"], keys: ["평행 좌표", "다변량 비교", "패러렐 코디네이트", "여러 기준 비교"],
    summary: "가격·무게·별점·내구성 같은 기준을 세로줄로 나란히 세우고, 항목마다 각 줄의 값을 선으로 꿰어 여러 기준을 한 번에 견줍니다.",
    problem: "텐트 다섯 개를 가격·무게·크기·별점으로 비교하려니 표를 오가며 머릿속으로 계산해야 해요.",
    solve: "선으로 꿰면 ‘가볍고 별점 높은데 비싼 텐트’ 같은 특징이 선 모양으로 보입니다.",
    bad: "표를 오가며 머릿속 계산",
    good: "기준 네 줄을 지나는 선 — 특징이 모양으로",
    tip: "항목은 10개 안쪽, 한 항목을 누르면 그 선만 진하게 하세요. 기준마다 ‘좋은 쪽’을 위로 맞추면(가벼움·싼 가격을 위로) 위에 있을수록 좋은 것이 됩니다.",
    when: ["여러 기준으로 후보 몇 개 비교"],
    avoid: ["기준이 두 개(흩어진 점 그래프로)"],
    how: ["선을 눌러 보세요"],
    req: ["가격·무게·크기·별점 네 기준을 세로줄로 나란히 세우고, 기준마다 좋은 쪽이 위로 오게 눈금을 맞춰 주세요(싼 가격·가벼움이 위)", "텐트마다 네 줄의 값을 꺾은선으로 꿰고 색을 달리해 주세요", "선을 누르면 그 선만 진하게, 나머지는 흐리게 하고 네 값을 보여 주세요"],
    compare: [{ slug: "radar-chart", diff: "거미줄 그래프는 둥글게, 평행 좌표는 세로줄로 늘어놓습니다." }, { slug: "comparison-table", diff: "비교표는 정확한 값, 평행 좌표는 특징의 모양을 보여 줍니다." }],
    similar: ["radar-chart", "comparison-table", "scatter-plot"],
    wire: [[20, 10, 1, 80, "t"], [60, 10, 1, 80, "t"], [100, 10, 1, 80, "t"], [140, 10, 1, 80, "t"], [20, 30, 120, 2, "a"], [20, 60, 120, 2, "o"]],
    demo: {
      hint: "선을 눌러 보세요.",
      html: (() => {
        const ax4: [string, number, number, boolean][] = [["가격(만원)", 3, 12, true], ["무게(kg)", 1, 6, true], ["크기(인)", 1, 4, false], ["별점", 3.5, 5, false]];
        const it: [string, string, number[]][] = [["원터치", C1, [5.9, 3.2, 3, 4.8]], ["돔 2인", C2, [8.9, 2.1, 2, 4.1]], ["거실형", C3, [11.5, 5.8, 4, 4.6]], ["초경량", C4, [10.2, 1.1, 1, 4.7]]];
        const X = (k: number) => 40 + k * 76, Y = (k: number, v: number) => { const [, lo, hi, inv] = ax4[k]; const t = (v - lo) / (hi - lo); return 20 + (inv ? t : 1 - t) * 120; };
        return `<div class="X" data-group><svg viewBox="0 0 300 172">${ax4.map(([n, lo, hi, inv], k) => `<line x1="${X(k)}" x2="${X(k)}" y1="20" y2="140" stroke="#334155"/>${ax(X(k), 154, n)}${ax(X(k) + 4, 23, String(inv ? lo : hi), "start")}${ax(X(k) + 4, 140, String(inv ? hi : lo), "start")}`).join("")}${it.map(([n, c, v]) => `<polyline ${pk(`${n} · ${v[0]}만원 · ${v[1]}kg · ${v[2]}인용 · ★${v[3]}`)} points="${v.map((x, k) => `${X(k)},${Y(k, x).toFixed(1)}`).join(" ")}" fill="none" stroke="${c}" stroke-width="3" stroke-linejoin="round"/>`).join("")}${ax(150, 170, "위로 갈수록 좋음 (싸고 · 가볍고 · 크고 · 별점 높음)")}</svg><div class="lg">${it.map(([n, c]) => `<span><i style="background:${c}"></i>${n}</span>`).join("")}</div>${RD}</div>`;
      })(),
      css: `${G}.X polyline.pk{transition:opacity .2s}.X svg:has(.pk.on) .pk:not(.on){opacity:.15}.X polyline.pk.on{stroke-width:4}`,
      result: "텐트 네 개가 네 기준을 지나는 꺾은선으로 그려져 ‘초경량’은 무게에서 맨 위지만 크기에서 맨 아래로 꺾이는 특징이 보이고, 선을 누르면 그 선만 남습니다.",
    },
  },
  // ── 흐름
  {
    id: N(16), slug: "chord-diagram", cat: "chart", sub: "flow", ko: "원 둘레의 항목끼리 오간 양을 띠로 잇는 화음 그래프", en: "Chord diagram", type: "패턴",
    tags: ["지역 간 이동", "갈아탄 브랜드", "부서 간 협업"], keys: ["코드 다이어그램", "원형 관계도", "상호 이동", "현 그래프"],
    summary: "항목을 원 둘레에 나눠 두고, 서로 오간 양만큼의 두께로 안쪽에 띠를 이어, 누가 누구와 많이 주고받는지 보여 줍니다.",
    problem: "손님이 어느 매장에서 어느 매장으로 옮겨 갔는지 표로만 있어서 흐름의 크기가 안 보여요.",
    solve: "원 둘레의 매장끼리 띠로 이으면 ‘강남 → 온라인’ 띠가 가장 두꺼운 게 바로 보입니다.",
    bad: "매장 × 매장 숫자 표",
    good: "원 둘레를 잇는 띠 — 두꺼운 띠가 큰 이동",
    tip: "항목은 6개 안쪽. 띠를 누르면 그 띠만 진하게 하고 양을 보여 주세요. 정확한 비교에는 숫자 표를 함께 두는 편이 좋습니다.",
    when: ["항목끼리 서로 오간 양의 큰 그림"],
    avoid: ["한 방향 단계 흐름(흐름 띠 그래프로)", "항목이 많을 때"],
    how: ["띠를 눌러 보세요"],
    req: ["원 둘레에 매장 4곳을 색 호로 나눠 두고, 매장끼리 옮겨 간 손님 수만큼 두께의 곡선 띠로 이어 주세요", "띠 색은 출발 매장 색으로, 띠를 누르면 그 띠만 진하게 해 주세요", "누른 띠의 ‘강남점 → 온라인 · 120명’을 보여 주세요"],
    compare: [{ slug: "sankey-diagram", diff: "흐름 띠 그래프는 왼쪽→오른쪽 한 방향, 화음 그래프는 원 안에서 서로 오갑니다." }, { slug: "network-graph", diff: "관계망은 연결 여부, 화음 그래프는 오간 양을 보여 줍니다." }],
    similar: ["sankey-diagram", "network-graph", "flow-map"],
    wire: [[40, 10, 80, 80, "o"], [40, 10, 40, 40, "a"], [60, 30, 40, 2, "a"], [60, 60, 40, 2, "t"]],
    demo: {
      hint: "띠를 눌러 보세요.",
      html: (() => {
        const nm: [string, string][] = [["강남점", C1], ["온라인", C2], ["판교점", C3], ["역삼점", C4]];
        const fl: [number, number, number][] = [[0, 1, 120], [2, 1, 70], [3, 0, 50], [1, 2, 30], [0, 2, 40], [3, 1, 45]];
        const span = 80, gap = 10, cx = 150, cy = 88, r = 70;
        const arcs = nm.map((_, i) => [i * (span + gap), i * (span + gap) + span]);
        const used = nm.map(() => 0), tot = nm.map((_, i) => fl.reduce((s, [a, b, w]) => s + (a === i || b === i ? w : 0), 0));
        const seg = (i: number, w: number) => { const [a0, a1] = arcs[i]; const s = a0 + (used[i] / tot[i]) * (a1 - a0); used[i] += w; return [s, a0 + (used[i] / tot[i]) * (a1 - a0)]; };
        const ribbons = fl.map(([a, b, w]) => { const [s0, s1] = seg(a, w), [t0, t1] = seg(b, w); const p = (d: number) => P(cx, cy, r - 4, d).map((v) => v.toFixed(1)).join(","); return `<path ${pk(`${nm[a][0]} → ${nm[b][0]} · ${w}명`)} d="M${p(s0)} A${r - 4},${r - 4} 0 0 1 ${p(s1)} Q${cx},${cy} ${p(t0)} A${r - 4},${r - 4} 0 0 1 ${p(t1)} Q${cx},${cy} ${p(s0)} Z" fill="${nm[a][1]}" opacity=".45"/>`; }).join("");
        return `<div class="X" data-group><svg viewBox="0 0 300 176">${ribbons}${nm.map(([n, c], i) => { const [a0, a1] = arcs[i], [lx, ly] = P(cx, cy, r + 14, (a0 + a1) / 2); return `<path d="${arc(cx, cy, r - 3, r + 4, a0, a1)}" fill="${c}"/><text x="${lx.toFixed(1)}" y="${(ly + 3).toFixed(1)}" text-anchor="middle" font-size="9" font-weight="700" fill="#334155">${n}</text>`; }).join("")}</svg>${RD}</div>`;
      })(),
      css: `${G}.X path.pk{transition:opacity .2s}.X path.pk.on{opacity:.9}.X svg:has(.pk.on) path.pk:not(.on){opacity:.12}`,
      result: "원 둘레의 매장 네 곳이 띠로 이어져 강남점에서 온라인으로 가는 띠가 가장 두껍게 보이고, 띠를 누르면 그 띠만 진하게 남으며 이동한 손님 수가 나옵니다.",
    },
  },
  // ── 지도
  {
    id: N(17), slug: "flow-map", cat: "chart", sub: "map", ko: "지도 위에 출발지와 도착지를 굽은 선으로 잇는 이동 지도", en: "Flow map", type: "변형",
    tags: ["배송 경로", "물류 이동", "관광객 이동"], keys: ["플로우 맵", "이동 지도", "경로 지도", "OD 지도"],
    summary: "지도 위 출발지(창고)에서 도착지(지역)까지 굽은 선을 긋고 양만큼 굵게 해, 어디로 얼마나 많이 보내는지 공간과 함께 보여 줍니다.",
    problem: "창고에서 지역별로 얼마나 보내는지 표로만 보니, 먼 지역에 많이 보내는 비효율이 안 보여요.",
    solve: "지도 위 굵은 선으로 그리면 먼 남쪽 지역으로 가는 선이 굵어 새 창고 자리를 바로 의논합니다.",
    bad: "지역별 배송 수 표",
    good: "지도 위 굵은 선 — 먼 곳으로 가는 양이 보임",
    tip: "선은 직선보다 살짝 굽혀야 겹치지 않습니다. 끝에 화살표나 점을 두어 방향을 알리고, 선을 누르면 양을 보여 주세요.",
    when: ["장소 사이의 이동 양과 방향"],
    avoid: ["위치와 상관없는 흐름(흐름 띠 그래프로)"],
    how: ["선을 눌러 보세요"],
    req: ["간단한 지도 위 창고(별)에서 지역(점)까지 살짝 굽은 선을 긋고 배송 양만큼 굵게 해 주세요", "선 끝 도착지에 점과 지역 이름을 두세요", "선을 누르면 그 선만 진하게 하고 ‘경기 창고 → 부산 · 하루 320상자’를 보여 주세요"],
    compare: [{ slug: "sankey-diagram", diff: "흐름 띠 그래프는 장소 없이 단계 흐름을 봅니다." }, { slug: "bubble-map", diff: "거품 지도는 한 곳의 양, 이동 지도는 장소 사이의 이동입니다." }],
    similar: ["bubble-map", "sankey-diagram", "chord-diagram"],
    wire: [[60, 20, 8, 8, "a"], [64, 24, 50, 40, "o"], [110, 60, 8, 8, "a"], [64, 24, 10, 60, "o"], [70, 80, 8, 8, "a"]],
    demo: {
      hint: "선을 눌러 보세요.",
      html: (() => {
        const hub = [118, 48];
        const to: [string, number, number, number][] = [["서울", 84, 30, 260], ["강원", 168, 34, 60], ["대전", 120, 88, 140], ["광주", 92, 136, 110], ["대구", 168, 104, 150], ["부산", 186, 136, 320]];
        return `<div class="X" data-group><svg viewBox="0 0 300 176"><path d="M100,14 C130,8 170,10 190,30 C205,50 200,80 205,110 C210,140 195,160 170,162 C140,165 100,160 85,145 C70,125 80,100 78,80 C76,55 80,25 100,14 Z" fill="#ecfccb" stroke="#bef264"/>${to.map(([n, x, y, w]) => { const mx = (hub[0] + x) / 2 + (y - hub[1]) * 0.25, my = (hub[1] + y) / 2 - (x - hub[0]) * 0.25; return `<path ${pk(`경기 창고 → ${n} · 하루 ${w}상자`)} d="M${hub[0]},${hub[1]} Q${mx.toFixed(1)},${my.toFixed(1)} ${x},${y}" fill="none" stroke="${C1}" stroke-width="${(w / 40).toFixed(1)}" stroke-linecap="round" opacity=".6"/><circle cx="${x}" cy="${y}" r="3.5" fill="#0f172a"/><text x="${x + 6}" y="${y + 3}" font-size="9" font-weight="700" fill="#334155">${n}</text>`; }).join("")}<text x="${hub[0]}" y="${hub[1] + 5}" text-anchor="middle" font-size="16" fill="#dc2626">★</text><text x="${hub[0] + 10}" y="${hub[1] + 4}" text-anchor="start" font-size="9" font-weight="800" fill="#dc2626">경기 창고</text>${ax(240, 170, "선 굵기 = 하루 배송 양(가상)")}</svg>${RD}</div>`;
      })(),
      css: `${G}.X path.pk{transition:opacity .2s}.X path.pk.on{opacity:1;stroke:${C1}}.X svg:has(.pk.on) path.pk:not(.on){opacity:.15}`,
      result: "경기 창고(별)에서 지역마다 굽은 선이 뻗고 먼 부산으로 가는 선이 가장 굵게 보이며, 선을 누르면 그 선만 진하게 남고 하루 배송 양이 나옵니다.",
    },
  },
  {
    id: N(18), slug: "dot-density-map", cat: "chart", sub: "map", ko: "점 하나를 일정한 양으로 정해 흩뿌린 점 밀도 지도", en: "Dot density map", type: "변형",
    tags: ["회원 분포", "매장 후보지", "배달 주문 위치"], keys: ["점 밀도 지도", "도트 맵", "분포 지도", "점 지도"],
    summary: "점 하나를 회원 10명처럼 일정한 양으로 정하고 실제 위치 근처에 흩뿌려, 어디에 사람이 몰려 있는지 빽빽함으로 보여 줍니다.",
    problem: "구 단위로 칠한 지도는 구 안 어디에 회원이 몰렸는지 모르고, 넓은 구가 괜히 진해 보여요.",
    solve: "점으로 흩뿌리면 구 경계와 상관없이 실제로 몰린 동네가 빽빽하게 보입니다.",
    bad: "구 전체를 한 색으로 칠함",
    good: "점 1개 = 10명 — 몰린 동네가 빽빽",
    tip: "범례에 ‘점 1개 = 10명’을 꼭 적으세요. 무리를 색으로 나누면(새 회원·오래된 회원) 섞인 모습도 보입니다. 개인 위치가 드러나지 않게 점을 살짝 흩뜨리세요.",
    when: ["사람·주문이 실제로 몰린 곳을 볼 때"],
    avoid: ["비율 비교(색칠 지도로)", "개인 위치가 드러날 위험이 있을 때"],
    how: ["무리 단추를 바꿔 보세요"],
    req: ["지도 위에 점 하나 = 회원 10명으로 실제 위치 근처에 점을 흩뿌려 주세요(개인 위치가 드러나지 않게 무작위로 살짝 옮기기)", "새 회원(강조색)·오래된 회원(주황)을 색으로 나누고 ‘모두 · 새 회원 · 오래된 회원’ 단추로 걸러 주세요", "범례에 ‘점 1개 = 10명’을 적어 주세요"],
    compare: [{ slug: "choropleth-map", diff: "색칠 지도는 구역 단위 비율, 점 밀도 지도는 실제로 몰린 곳을 보여 줍니다." }, { slug: "bubble-map", diff: "거품 지도는 한 곳의 양을 원 크기로 보여 줍니다." }],
    similar: ["choropleth-map", "bubble-map", "heatmap-chart"],
    wire: [[20, 20, 4, 4, "a"], [26, 24, 4, 4, "a"], [30, 18, 4, 4, "o"], [100, 60, 4, 4, "a"], [106, 64, 4, 4, "o"], [10, 10, 140, 80, "f"]],
    demo: {
      hint: "무리 단추를 바꿔 보세요.",
      html: (() => {
        const cl: [number, number, number, number][] = [[90, 60, 30, 0.6], [190, 90, 22, 0.3], [140, 130, 14, 0.5], [230, 40, 8, 0.2]];
        let seed = 7; const rnd = () => { seed = (seed * 9301 + 49297) % 233280; return seed / 233280; };
        const dots = cl.flatMap(([x, y, n, newp]) => Array.from({ length: n }, () => { const a = rnd() * 6.28, r = Math.sqrt(rnd()) * 26; return `<circle class="${rnd() < newp ? "nw" : "od"}" cx="${(x + Math.cos(a) * r).toFixed(1)}" cy="${(y + Math.sin(a) * r * 0.7).toFixed(1)}" r="2.6"/>`; })).join("");
        return `<div class="X"><div class="sg" data-group>${[["", "모두"], ["nw", "새 회원"], ["od", "오래된 회원"]].map(([k, t], i) => `<button class="${i === 0 ? "on" : ""}" data-act="pick" data-text="" onclick="this.closest('.dm-root').dataset.f='${k}'">${t}</button>`).join("")}</div><svg viewBox="0 0 300 170"><rect x="10" y="8" width="280" height="155" rx="10" fill="#f1f5f9"/><path d="M10,100 C80,90 120,110 160,105 C210,98 250,120 290,110" stroke="#bfdbfe" stroke-width="8" fill="none"/>${ax(40, 22, "북구")}${ax(250, 155, "남구")}${ax(150, 165, "강")}${dots}</svg><div class="lg"><span><i style="background:${C1};border-radius:50%"></i>새 회원</span><span><i style="background:${C2};border-radius:50%"></i>오래된 회원</span><span>점 1개 = 10명 (가상)</span></div></div>`;
      })(),
      css: `${G}.X .nw{fill:${C1};transition:opacity .2s}.X .od{fill:${C2};transition:opacity .2s}.X[data-f="nw"] .od,.X[data-f="od"] .nw{opacity:.06}`,
      result: "점이 동네마다 빽빽하거나 드물게 흩뿌려져 북서쪽에 회원이 몰린 것이 보이고, ‘새 회원’을 누르면 새 회원 점만 남아 어디서 새로 늘었는지 보입니다.",
    },
  },
  // ── 흐름(추가)
  {
    id: N(19), slug: "bump-chart", cat: "chart", sub: "trend", ko: "달마다 몇 위였는지 선으로 이어 순위가 바뀐 길을 보여 주는 순위 변화 그래프", en: "Bump chart", type: "변형",
    tags: ["상품 판매 순위", "검색어 순위", "매장 순위"], keys: ["범프 차트", "순위 그래프", "순위 변화", "랭킹 추이"],
    summary: "가로는 시간, 세로는 순위로 두고 항목마다 순위를 선으로 이어, 누가 올라오고 누가 밀려났는지 순서의 바뀜만 또렷하게 보여 줍니다.",
    problem: "달마다 판매 순위 표를 따로 보니, 어떤 상품이 꾸준히 올라와 1위가 됐는지 흐름이 안 보여요.",
    solve: "순위를 선으로 이으면 캠핑 의자가 4위에서 1위로 올라온 길과 텀블러가 밀려난 때가 한눈에 보입니다.",
    bad: "달마다 따로 놓인 순위 표",
    good: "순위를 이은 선 — 올라온 길과 엇갈린 때가 보임",
    tip: "1위를 맨 위에 두고 칸 간격을 같게 하세요. 양(판매 수)보다 순서가 중요할 때만 쓰고, 항목은 다섯 개 안팎으로 줄이세요. 선 끝에 이름을 바로 붙이면 범례를 오가지 않아도 됩니다.",
    when: ["여러 항목의 순위가 시간에 따라 바뀐 모습"],
    avoid: ["실제 양의 차이가 중요할 때(선 그래프로)", "두 시점만 견줄 때(기울기 그래프로)"],
    how: ["선을 눌러 보세요"],
    req: ["가로에 1월~6월, 세로에 1위~4위를 두고(1위가 맨 위) 상품 네 개의 순위를 점과 선으로 이어 주세요", "선 오른쪽 끝에 상품 이름을 같은 색으로 붙여 주세요", "선을 누르면 그 선만 진하게 남기고 ‘캠핑 의자 · 1월 4위 → 6월 1위’를 아래에 보여 주세요"],
    compare: [{ slug: "slope-chart", diff: "기울기 그래프는 두 시점만, 순위 변화 그래프는 여러 시점의 순서를 잇습니다." }, { slug: "line-chart", diff: "선 그래프는 실제 양, 순위 변화 그래프는 몇 위인지만 봅니다." }],
    similar: ["slope-chart", "line-chart", "horizontal-bar-ranking"],
    wire: [[20, 80, 40, -40, "a"], [60, 40, 40, -20, "a"], [100, 20, 40, 0, "a"], [20, 20, 40, 20, "t"], [60, 40, 40, 40, "t"], [100, 80, 40, 0, "t"]],
    demo: {
      hint: "선을 눌러 보세요.",
      html: (() => {
        const mo = ["1월", "2월", "3월", "4월", "5월", "6월"];
        const rows: [string, string, number[]][] = [["캠핑 의자", C1, [4, 3, 3, 2, 1, 1]], ["텀블러", C2, [1, 1, 2, 1, 2, 3]], ["담요", C3, [2, 2, 1, 3, 3, 2]], ["랜턴", C4, [3, 4, 4, 4, 4, 4]]];
        const X = (i: number) => 40 + i * 44, Y = (r: number) => 22 + (r - 1) * 36;
        return `<div class="X" data-group><svg viewBox="0 0 300 166">${[1, 2, 3, 4].map((r) => `<line class="gl" x1="34" x2="262" y1="${Y(r)}" y2="${Y(r)}"/>${ax(26, Y(r) + 3, `${r}위`, "end")}`).join("")}${mo.map((m, i) => ax(X(i), 160, m)).join("")}${rows.map(([n, c, rk]) => `<g ${pk(`${n} · 1월 ${rk[0]}위 → 6월 ${rk[5]}위`)}><polyline points="${rk.map((r, i) => `${X(i)},${Y(r)}`).join(" ")}" fill="none" stroke="${c}" stroke-width="3" stroke-linejoin="round"/>${rk.map((r, i) => `<circle cx="${X(i)}" cy="${Y(r)}" r="4.5" fill="${c}"/>`).join("")}<text x="${X(5) + 9}" y="${Y(rk[5]) + 3}" font-size="9" font-weight="700" fill="${c}">${n}</text></g>`).join("")}</svg>${RD}</div>`;
      })(),
      css: `${G}.X g.pk{transition:opacity .2s;stroke:none}.X g.pk:hover,.X g.pk.on{stroke:none}.X g.pk.on polyline{stroke-width:4.5}.X svg:has(.pk.on) g.pk:not(.on){opacity:.15}`,
      result: "상품 네 개의 순위가 달마다 점으로 찍히고 선으로 이어져 캠핑 의자가 4위에서 1위로 올라온 길이 보이며, 선을 누르면 그 선만 진하게 남고 1월과 6월 순위가 나옵니다.",
    },
  },
  // ── 견주기(추가)
  {
    id: N(20), slug: "pareto-chart", cat: "chart", sub: "compare", ko: "큰 순으로 세운 막대에 누적 비율 선을 겹쳐 중요한 몇 가지를 찾는 파레토 그래프", en: "Pareto chart", type: "변형",
    tags: ["불만 원인 정리", "반품 사유", "오류 종류"], keys: ["파레토 차트", "80 20 그래프", "누적 비율 그래프", "ABC 분석"],
    summary: "원인별 건수를 큰 순으로 막대로 세우고 위에 누적 비율 선을 겹쳐, 몇 가지 원인이 전체의 대부분(보통 80%)을 차지하는지 보여 줍니다.",
    problem: "고객 불만 원인이 여섯 가지나 되니 어디부터 고쳐야 할지 정하지 못해요.",
    solve: "파레토 그래프로 보면 배송 늦음과 포장 파손 두 가지가 불만의 70%가 넘어, 이 둘부터 고치면 된다는 것이 보입니다.",
    bad: "원인 이름 순으로 놓은 막대",
    good: "큰 순 막대 + 누적 선 — 80% 선을 넘는 지점이 보임",
    tip: "막대는 반드시 큰 순으로 세우고, 오른쪽 축은 0~100%로 고정하세요. 80% 자리에 점선을 그으면 ‘여기까지 고치면 된다’가 바로 읽힙니다. 기타는 맨 끝에 두세요.",
    when: ["여러 원인 중 먼저 손볼 몇 가지를 고를 때"],
    avoid: ["항목끼리 순서가 정해진 때(나이대·달 같은 순서)", "원인이 서너 개뿐일 때(막대그래프로)"],
    how: ["막대를 눌러 보세요"],
    req: ["불만 원인 여섯 가지의 건수를 큰 순으로 막대로 세우고, 기타는 맨 끝에 두세요", "막대 위에 누적 비율 선과 점을 겹치고 오른쪽 축은 0~100%로, 80% 자리에 점선을 그어 주세요", "막대를 누르면 ‘배송 늦음 · 42건 · 누적 42%’를 아래에 보여 주세요"],
    compare: [{ slug: "horizontal-bar-ranking", diff: "가로 순위 막대는 순서만, 파레토 그래프는 누적 비율로 어디까지가 대부분인지도 봅니다." }, { slug: "dual-axis-chart", diff: "두 축 그래프는 서로 다른 두 값, 파레토는 같은 값의 건수와 누적 비율입니다." }],
    similar: ["horizontal-bar-ranking", "bar-chart", "dual-axis-chart"],
    wire: [[16, 20, 18, 70, "a"], [38, 40, 18, 50, "a"], [60, 60, 18, 30, "f"], [82, 72, 18, 18, "f"], [104, 80, 18, 10, "f"], [24, 60, 100, -50, "o"], [14, 26, 132, 0, "d"]],
    demo: {
      hint: "막대를 눌러 보세요.",
      html: (() => {
        const d: [string, number, string][] = [["배송 늦음", 42, "배송"], ["포장 파손", 30, "파손"], ["색이 다름", 12, "색상"], ["크기 안 맞음", 8, "크기"], ["설명과 다름", 5, "설명"], ["기타", 3, "기타"]];
        const tot = d.reduce((s, [, v]) => s + v, 0), bw = 30, X = (i: number) => 40 + i * 38, base = 140, H = 110;
        let acc = 0;
        const pts = d.map(([, v], i) => { acc += v; return [X(i) + bw / 2, base - (acc / tot) * H, Math.round((acc / tot) * 100)] as [number, number, number]; });
        return `<div class="X" data-group><svg viewBox="0 0 300 172">${[0, 50, 100].map((p) => `<line class="gl" x1="36" x2="272" y1="${base - (p / 100) * H}" y2="${base - (p / 100) * H}"/>${ax(276, base - (p / 100) * H + 3, `${p}%`, "start")}`).join("")}<line x1="36" x2="272" y1="${base - 0.8 * H}" y2="${base - 0.8 * H}" stroke="#dc2626" stroke-dasharray="4 3"/>${ax(38, base - 0.8 * H - 4, "80%", "start")}${d.map(([n, v, sh], i) => `<rect ${pk(`${n} · ${v}건 · 누적 ${pts[i][2]}%`)} x="${X(i)}" y="${base - (v / 42) * H * 0.75}" width="${bw}" height="${(v / 42) * H * 0.75}" rx="3" fill="${i < 2 ? C1 : "#cbd5e1"}"/>${ax(X(i) + bw / 2, base + 12, sh)}`).join("")}<polyline points="${pts.map(([x, y]) => `${x},${y.toFixed(1)}`).join(" ")}" fill="none" stroke="${C2}" stroke-width="2.5"/>${pts.map(([x, y]) => `<circle cx="${x}" cy="${y.toFixed(1)}" r="3.5" fill="${C2}"/>`).join("")}</svg><div class="lg"><span><i style="background:${C1}"></i>건수(가상)</span><span><i style="background:${C2}"></i>누적 비율</span></div>${RD}</div>`;
      })(),
      css: `${G}.X rect.pk{transition:opacity .2s}.X svg:has(.pk.on) rect.pk:not(.on){opacity:.35}`,
      result: "불만 원인 막대가 큰 순으로 서고 누적 비율 선이 두 번째 막대에서 72%, 세 번째에서 84%로 80% 점선을 넘는 것이 보이며, 막대를 누르면 건수와 누적 비율이 나옵니다.",
    },
  },
  // ── 퍼짐(추가)
  {
    id: N(21), slug: "ridgeline-plot", cat: "chart", sub: "spread", ko: "무리마다 퍼짐 곡선을 산등성이처럼 겹쳐 쌓아 견주는 능선 그래프", en: "Ridgeline plot", type: "변형",
    tags: ["요일별 주문 시간", "지역별 배송 시간", "달마다 기온"], keys: ["릿지라인", "조이 플롯", "능선 그림", "분포 겹쳐 보기"],
    summary: "무리(요일)마다 값이 몰린 모양을 매끈한 곡선으로 그려 위아래로 살짝 겹쳐 쌓아, 여러 무리의 퍼짐이 어떻게 옮겨 가는지 한 화면에 보여 줍니다.",
    problem: "요일마다 주문 시간 히스토그램을 일곱 개 따로 그리니 화면이 길어지고, 주말에 주문이 언제로 옮겨 가는지 견주기 어려워요.",
    solve: "능선 그래프로 겹쳐 쌓으면 평일은 저녁 9시, 주말은 오후 2시에 산이 솟은 것이 한 화면에서 바로 견줘집니다.",
    bad: "요일마다 따로 그린 히스토그램 일곱 개",
    good: "겹쳐 쌓은 능선 — 산꼭대기가 옮겨 가는 것이 보임",
    tip: "가로축은 모든 무리가 같게 두고, 곡선 아래를 옅게 칠해 앞뒤 구분을 주세요. 겹침은 위 곡선의 절반쯤까지만 하세요. 정확한 값보다 모양과 꼭대기 위치를 볼 때 씁니다.",
    when: ["무리가 많을 때 퍼짐 모양이 어떻게 옮겨 가는지"],
    avoid: ["무리가 두세 개뿐일 때(바이올린 그림으로)", "정확한 건수를 읽어야 할 때(히스토그램으로)"],
    how: ["능선을 눌러 보세요"],
    req: ["월요일~일요일 일곱 줄로 하루 주문 시간 분포를 매끈한 곡선으로 그려 위아래로 살짝 겹쳐 쌓아 주세요", "가로축은 아침 6시~새벽 2시로 모든 줄을 같게 두고, 곡선 아래를 옅게 칠하고 주말 두 줄은 다른 색으로 해 주세요", "능선을 누르면 그 줄만 진하게 하고 ‘토요일 · 주문이 가장 몰린 때 오후 2시’를 보여 주세요"],
    compare: [{ slug: "violin-plot", diff: "바이올린 그림은 무리 몇 개를 좌우 대칭으로, 능선 그래프는 많은 무리를 겹쳐 쌓습니다." }, { slug: "histogram", diff: "히스토그램은 한 무리의 정확한 건수, 능선 그래프는 여러 무리의 모양입니다." }],
    similar: ["violin-plot", "histogram", "streamgraph"],
    wire: [[10, 30, 140, 14, "f"], [10, 44, 140, 14, "f"], [10, 58, 140, 14, "a"], [10, 72, 140, 14, "f"], [10, 90, 140, 0, "t"]],
    demo: {
      hint: "능선을 눌러 보세요.",
      html: (() => {
        const days: [string, number, number, boolean][] = [["월", 21, 2.2, false], ["화", 21, 2.4, false], ["수", 20.5, 2.2, false], ["목", 21, 2.6, false], ["금", 22, 2.4, false], ["토", 14, 3.2, true], ["일", 15, 3.6, true]];
        const X = (h: number) => 40 + ((h - 6) / 20) * 236, step = 17, amp = 30;
        const hr = (h: number) => (h < 12 ? `오전 ${h}시` : h === 12 ? "낮 12시" : `오후 ${h - 12}시`);
        return `<div class="X" data-group><svg viewBox="0 0 300 176">${days.map(([n, mu, sd, we], k) => { const b = 40 + k * step; const pts = Array.from({ length: 41 }, (_, i) => { const h = 6 + i / 2, edge = Math.min(1, (h - 6) / 1.5, (26 - h) / 1.5); return `${X(h).toFixed(1)},${(b - amp * edge * Math.exp(-((h - mu) ** 2) / (2 * sd * sd))).toFixed(1)}`; }); const c = we ? C2 : C1; const pkh = Math.round(mu); return `<g ${pk(`${n}요일 · 주문이 가장 몰린 때 ${hr(pkh)}`)}><path d="M${X(6)},${b} L${pts.join(" L")} L${X(26)},${b} Z" fill="${c}" fill-opacity=".22" stroke="${c}" stroke-width="1.6"/></g>${ax(32, b, n, "end")}`; }).join("")}${[6, 10, 14, 18, 22, 26].map((h) => ax(X(h), 168, `${h % 24}시`)).join("")}</svg><div class="lg"><span><i style="background:${C1}"></i>평일</span><span><i style="background:${C2}"></i>주말</span><span>주문 시간 분포(가상)</span></div>${RD}</div>`;
      })(),
      css: `${G}.X g.pk{transition:opacity .2s}.X g.pk:hover,.X g.pk.on{stroke:none}.X g.pk.on path{fill-opacity:.55;stroke-width:2.4}.X svg:has(.pk.on) g.pk:not(.on){opacity:.25}`,
      result: "월요일부터 일요일까지 일곱 개의 능선이 겹쳐 쌓여 평일은 저녁 9시쯤, 주말은 오후 2시쯤에 산이 솟은 것이 보이고, 능선을 누르면 그 요일만 진하게 남고 가장 몰린 시간이 나옵니다.",
    },
  },
];
