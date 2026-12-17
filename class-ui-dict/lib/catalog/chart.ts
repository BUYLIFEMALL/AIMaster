// © BUYLIFE (buylife.xyz). 차트·데이터 시각화 25가지. 설명·예시·프롬프트·도면·견본은 BUYLIFE가 새로 작성했다. 숫자는 모두 가상이다.
import type { Item } from "./types.ts";

const N = (n: number) => `UI-${String(700 + n).padStart(3, "0")}`;
// 견본 공통: 그림 상자, 축 글자, 범례, 고른 값 표시
const G = `.X svg{width:100%;height:auto;max-height:210px;display:block;overflow:visible}.X .ax{font-size:9px;fill:#64748b}.X .gl{stroke:#e2e8f0;stroke-width:1}.X .lg{display:flex;gap:10px;flex-wrap:wrap;font-size:11px;color:#475569;margin-top:6px}.X .lg i{display:inline-block;width:10px;height:10px;border-radius:2px;margin-right:4px;vertical-align:-1px}.X .rd{font-weight:700;color:var(--acc);min-height:18px;margin:4px 0 0}.X .pk{cursor:pointer}.X .pk:hover,.X .pk.on{opacity:1;stroke:#0f172a;stroke-width:1.5}`;
const C1 = "var(--acc)";
const C2 = "#f59e0b";
const MON = ["7월", "8월", "9월", "10월", "11월", "12월"];
const SALES = [32, 41, 38, 52, 61, 58];
const LAST = [28, 30, 35, 40, 44, 50];
// 값 목록을 선 그래프 점 좌표로 바꾼다(가로 w, 세로 h, 최대값 mx, 왼쪽 여백 x0, 위 여백 y0)
const pts = (d: number[], w: number, h: number, mx: number, x0 = 24, y0 = 10) =>
  d.map((v, i) => [x0 + (i * w) / (d.length - 1), y0 + h - (v / mx) * h] as [number, number]);
const poly = (p: [number, number][]) => p.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(" ");
const grid = (h: number, mx: number, step: number, x1 = 24, x2 = 290, y0 = 10) =>
  Array.from({ length: mx / step + 1 }, (_, i) => { const y = y0 + h - (i * step / mx) * h; return `<line class="gl" x1="${x1}" x2="${x2}" y1="${y}" y2="${y}"/><text class="ax" x="${x1 - 4}" y="${y + 3}" text-anchor="end">${i * step}</text>`; }).join("");

export const chartItems: Item[] = [
  // ── 비교
  {
    id: N(1), slug: "bar-chart", cat: "chart", sub: "compare", ko: "막대 높이로 크기를 견주는 막대그래프", en: "Bar chart", type: "기본",
    tags: ["월별 매출", "지점 비교", "설문 결과"], keys: ["막대 그래프", "바 차트", "세로 막대", "컬럼 차트"],
    summary: "항목마다 막대 하나를 세워 높이로 크기를 견주게 합니다. 숫자 비교에 가장 먼저 떠올릴 그래프입니다.",
    problem: "월별 매출을 숫자 표로만 보니 어느 달이 가장 좋았는지 한참 읽어야 해요.",
    solve: "막대로 세우면 가장 높은 막대가 바로 눈에 띄어 숫자를 읽기 전에 답이 보입니다.",
    bad: "숫자 여섯 개를 읽고 비교",
    good: "막대 여섯 개 — 가장 높은 것이 바로 보임",
    tip: "세로축은 반드시 0에서 시작하세요(중간에서 자르면 차이가 부풀려 보입니다). 막대 위에 값을 적거나 누르면 보이게 합니다.",
    when: ["항목 몇 개(3~12개)의 크기 비교"],
    avoid: ["시간에 따른 흐름이 핵심일 때(선 그래프가 낫습니다)", "항목이 20개 넘을 때(가로 순위 막대로)"],
    how: ["막대를 눌러 값을 보세요"],
    req: ["7월~12월 매출을 세로 막대 6개로 그리고, 세로축은 0부터 시작해 옅은 눈금선을 넣어 주세요", "막대는 한 가지 강조색, 가장 높은 막대만 진하게 해 주세요", "막대를 누르거나 마우스를 올리면 ‘10월 · 52만 원’처럼 값을 보여 주세요"],
    compare: [{ slug: "horizontal-bar-ranking", diff: "가로 순위 막대는 이름이 길거나 항목이 많을 때 씁니다." }, { slug: "line-chart", diff: "선 그래프는 시간에 따른 흐름을 보여 줍니다." }],
    similar: ["grouped-bar-chart", "horizontal-bar-ranking", "line-chart"],
    wire: [[20, 60, 16, 30, "a"], [44, 48, 16, 42, "a"], [68, 52, 16, 38, "a"], [92, 34, 16, 56, "a"], [116, 22, 16, 68, "o"], [140, 26, 16, 64, "a"]],
    demo: {
      hint: "막대를 눌러 값을 보세요.",
      html: `<div class="X" data-group><svg viewBox="0 0 300 170">${grid(130, 80, 20)}${SALES.map((v, i) => { const h = (v / 80) * 130, x = 36 + i * 43; return `<rect class="pk${v === 61 ? " top" : ""}" x="${x}" y="${140 - h}" width="26" height="${h}" rx="3" fill="${C1}" data-act="pick" data-text="${MON[i]} · ${v}만 원"/><text class="ax" x="${x + 13}" y="153" text-anchor="middle">${MON[i]}</text>`; }).join("")}</svg><p class="rd" data-show>막대를 눌러 보세요</p></div>`,
      css: `${G}.X rect{opacity:.55}.X rect.top{opacity:1}`,
      result: "가장 높은 11월 막대가 진하게 보이고, 막대를 누르면 그 달의 매출이 아래에 나옵니다.",
    },
  },
  {
    id: N(2), slug: "grouped-bar-chart", cat: "chart", sub: "compare", ko: "두 무리를 나란히 세운 묶음 막대그래프", en: "Grouped bar chart", type: "변형",
    tags: ["올해·작년 비교", "지점별 두 상품", "남녀 비교"], keys: ["묶음 막대", "그룹 막대", "클러스터 바", "나란히 막대"],
    summary: "항목마다 막대 두세 개를 나란히 붙여 세워, 항목 안에서 무리끼리 견주게 합니다.",
    problem: "올해와 작년 매출을 그래프 두 개로 따로 그려서 같은 달끼리 비교하기가 어려워요.",
    solve: "같은 달 막대를 나란히 붙이면 바로 옆끼리 높이를 견줘 올랐는지 내렸는지 압니다.",
    bad: "올해·작년 그래프를 따로 — 오가며 비교",
    good: "같은 달끼리 나란히 — 바로 옆에서 비교",
    tip: "무리는 두세 개까지만. 색은 대비가 큰 두 색으로 하고 범례를 위에 두세요. 범례를 눌러 한 무리를 끄고 켤 수 있게 하면 좋습니다.",
    when: ["두세 무리를 항목마다 견줄 때"],
    avoid: ["무리가 네 개 넘을 때(막대가 너무 가늘어집니다)"],
    how: ["범례의 ‘작년’을 눌러 끄고 켜 보세요"],
    req: ["달마다 올해(강조색)·작년(주황) 막대를 붙여 세우고, 달 사이는 막대 하나만큼 띄워 주세요", "위에 범례를 두고, 범례를 누르면 그 무리 막대를 숨기거나 다시 보여 주세요", "막대에 마우스를 올리면 ‘10월 올해 52 · 작년 40’을 함께 보여 주세요"],
    compare: [{ slug: "bar-chart", diff: "막대그래프는 무리 하나, 묶음 막대는 둘 이상입니다." }, { slug: "stacked-bar-100", diff: "100% 쌓은 막대는 합을 나눈 비율을 봅니다." }],
    similar: ["bar-chart", "stacked-bar-100", "slope-chart"],
    wire: [[20, 50, 10, 40, "a"], [31, 56, 10, 34, "o"], [56, 40, 10, 50, "a"], [67, 50, 10, 40, "o"], [92, 30, 10, 60, "a"], [103, 42, 10, 48, "o"], [128, 26, 10, 64, "a"], [139, 36, 10, 54, "o"]],
    demo: {
      hint: "범례의 ‘작년’을 눌러 보세요.",
      html: `<div class="X"><div class="lg"><span><i style="background:${C1}"></i>올해</span><label><input type="checkbox" class="ly" checked hidden><i style="background:${C2}"></i>작년 (눌러서 끄기)</label></div><svg viewBox="0 0 300 160">${grid(120, 80, 20)}${SALES.map((v, i) => { const x = 34 + i * 43, h1 = (v / 80) * 120, h2 = (LAST[i] / 80) * 120; return `<rect x="${x}" y="${130 - h1}" width="15" height="${h1}" rx="2" fill="${C1}"><title>${MON[i]} 올해 ${v}</title></rect><rect class="ls" x="${x + 16}" y="${130 - h2}" width="15" height="${h2}" rx="2" fill="${C2}"><title>${MON[i]} 작년 ${LAST[i]}</title></rect><text class="ax" x="${x + 15}" y="143" text-anchor="middle">${MON[i]}</text>`; }).join("")}</svg></div>`,
      css: `${G}.X .lg label{cursor:pointer;user-select:none}.X:has(.ly:not(:checked)) .ls{display:none}.X:has(.ly:not(:checked)) .lg label{opacity:.4;text-decoration:line-through}`,
      result: "달마다 올해·작년 막대가 나란히 서 있어 바로 옆끼리 견주고, ‘작년’을 누르면 그 막대가 숨겨집니다.",
    },
  },
  {
    id: N(3), slug: "horizontal-bar-ranking", cat: "chart", sub: "compare", ko: "큰 순으로 줄 세운 가로 순위 막대", en: "Horizontal bar ranking", type: "변형",
    tags: ["인기 상품 순위", "지역 순위", "설문 응답"], keys: ["가로 막대", "순위 그래프", "랭킹 차트", "바 차트 가로"],
    summary: "막대를 눕혀 이름을 왼쪽에 길게 쓰고, 큰 순으로 줄 세워 순위를 한눈에 보여 줍니다.",
    problem: "상품 이름이 길어서 세로 막대 아래 글자가 비스듬히 겹쳐 읽을 수가 없어요.",
    solve: "막대를 눕히면 이름을 왼쪽에 한 줄로 편히 쓰고, 큰 순으로 세우면 순위가 바로 보입니다.",
    bad: "세로 막대 + 비스듬히 겹친 긴 이름",
    good: "가로 막대 + 이름은 왼쪽 + 큰 순",
    tip: "특별한 순서가 없으면 꼭 큰 순으로 정렬하세요. 막대 끝에 값을 적으면 눈금이 없어도 됩니다.",
    when: ["이름이 길거나 항목이 많은 순위"],
    avoid: ["순서 자체에 뜻이 있는 항목(월·나이대는 원래 순서대로)"],
    how: ["‘큰 순 · 이름 순’을 바꿔 보세요"],
    req: ["항목 이름을 왼쪽에, 가로 막대를 오른쪽에 두고 막대 끝에 값을 적어 주세요", "기본은 큰 순 정렬로 하고, 1위 막대만 진한 강조색, 나머지는 옅게 해 주세요", "위에 ‘큰 순 · 이름 순’ 단추를 두어 순서를 바꾸게 해 주세요"],
    compare: [{ slug: "bar-chart", diff: "세로 막대는 항목이 적고 이름이 짧을 때 씁니다." }, { slug: "bullet-chart", diff: "목표 대비 막대는 목표선과 견줍니다." }],
    similar: ["bar-chart", "bullet-chart", "funnel-chart"],
    wire: [[10, 14, 30, 6, "t"], [44, 12, 100, 10, "a"], [10, 30, 30, 6, "t"], [44, 28, 80, 10, "o"], [10, 46, 30, 6, "t"], [44, 44, 62, 10, "o"], [10, 62, 30, 6, "t"], [44, 60, 40, 10, "o"]],
    demo: {
      hint: "‘큰 순 · 이름 순’을 바꿔 보세요.",
      html: `<div class="X"><div class="sw" data-group><button class="on" data-act="pick" data-text="">큰 순</button><button data-act="pick" data-text="">이름 순</button></div><div class="rk">${[["접이식 캠핑 의자 (가상)", 128, 3], ["충전식 랜턴 (가상)", 96, 5], ["2인용 원터치 텐트 (가상)", 74, 1], ["스테인리스 코펠 세트 (가상)", 51, 4], ["경량 침낭 (가상)", 33, 2]].map(([n, v, a], i) => `<div class="r" style="--o:${i};--a:${a}"><span>${n}</span><b style="width:${((v as number) / 128) * 100}%" class="${i === 0 ? "t" : ""}"></b><em>${v}개</em></div>`).join("")}</div></div>`,
      css: `${G}.X .sw{display:flex;gap:4px;margin-bottom:8px}.X .sw button{border:1.5px solid #cbd5e1;background:#fff;border-radius:999px;padding:3px 10px;font-weight:600;font-size:11px}.X .sw .on{border-color:var(--acc);color:var(--acc)}.X .rk{display:flex;flex-direction:column;gap:6px}.X .r{display:grid;grid-template-columns:minmax(110px,40%) 1fr 40px;align-items:center;gap:8px;order:var(--o);font-size:12px}.X:has(.sw button:last-child.on) .r{order:var(--a)}.X .r b{height:14px;border-radius:3px;background:color-mix(in srgb,var(--acc) 40%,#fff)}.X .r b.t{background:var(--acc)}.X .r em{font-style:normal;font-weight:700;font-size:11px}`,
      result: "긴 이름이 왼쪽에 한 줄로 읽히고 큰 순으로 줄 서 있으며, ‘이름 순’을 누르면 가나다순으로 바뀝니다.",
    },
  },
  {
    id: N(4), slug: "bullet-chart", cat: "chart", sub: "compare", ko: "목표선과 실제 막대를 겹친 목표 대비 막대", en: "Bullet chart", type: "변형",
    tags: ["목표 달성률", "판매 목표", "예산 집행"], keys: ["불릿 차트", "목표 대비", "달성률 막대", "목표선"],
    summary: "옅은 배경 띠(나쁨·보통·좋음) 위에 실제 값 막대를 겹치고, 목표 자리에 세로 선을 그어 목표까지 얼마 남았는지 보여 줍니다.",
    problem: "계기판 모양 그래프가 자리만 크게 차지하고, 목표까지 얼마 남았는지는 잘 안 보여요.",
    solve: "가는 막대 하나에 목표선을 그으면 자리를 적게 쓰면서 목표 대비 위치가 바로 보입니다.",
    bad: "커다란 반원 계기판",
    good: "가는 막대 + 목표 세로선",
    tip: "배경 띠는 회색 진하기 세 단계로만. 목표를 넘으면 막대 색을 초록으로 바꾸면 한눈에 압니다.",
    when: ["여러 지표의 목표 달성 정도를 한 화면에"],
    avoid: ["목표가 없는 숫자"],
    how: ["‘이번 달 · 지난달’을 바꿔 보세요"],
    req: ["지표마다 가는 가로 막대를 두고, 뒤에 옅은 회색 띠 세 단계(나쁨·보통·좋음)를 깔아 주세요", "실제 값은 진한 막대, 목표는 검은 세로선으로 그리고, 오른쪽에 ‘82% (목표 100)’를 적어 주세요", "목표를 넘은 막대는 초록으로 바꿔 주세요"],
    compare: [{ slug: "horizontal-bar-ranking", diff: "순위 막대는 항목끼리, 목표 대비 막대는 목표와 견줍니다." }, { slug: "stat-card", diff: "숫자 카드에 목표 대비 막대를 작게 넣기도 합니다." }],
    similar: ["horizontal-bar-ranking", "stat-card", "bar-chart"],
    wire: [[30, 20, 110, 12, "f"], [30, 23, 80, 6, "a"], [118, 17, 2, 18, "o"], [30, 50, 110, 12, "f"], [30, 53, 100, 6, "a"], [110, 47, 2, 18, "o"]],
    demo: {
      hint: "‘이번 달 · 지난달’을 바꿔 보세요.",
      html: `<div class="X"><div class="sw" data-group><button class="on" data-act="pick" data-text="">이번 달</button><button data-act="pick" data-text="">지난달</button></div>${[["매출", 82, 64], ["새 회원", 108, 91], ["재구매율", 57, 70]].map(([n, a, b]) => `<div class="bl"><span>${n}</span><div class="tr"><b class="a${(a as number) >= 100 ? " ok" : ""}" style="width:${Math.min(a as number, 120) / 1.2}%"></b><b class="p${(b as number) >= 100 ? " ok" : ""}" style="width:${Math.min(b as number, 120) / 1.2}%"></b><i></i></div><em class="a">${a}%</em><em class="p">${b}%</em></div>`).join("")}<p class="lg"><span>│ 목표 100%</span><span>띠: 나쁨 · 보통 · 좋음</span></p></div>`,
      css: `${G}.X .sw{display:flex;gap:4px;margin-bottom:10px}.X .sw button{border:1.5px solid #cbd5e1;background:#fff;border-radius:999px;padding:3px 10px;font-weight:600;font-size:11px}.X .sw .on{border-color:var(--acc);color:var(--acc)}.X .bl{display:grid;grid-template-columns:64px 1fr 44px;align-items:center;gap:8px;margin-bottom:10px;font-size:12px;font-weight:700}.X .tr{position:relative;height:18px;border-radius:3px;background:linear-gradient(90deg,#cbd5e1 0 50%,#e2e8f0 50% 75%,#f1f5f9 75%)}.X .tr b{position:absolute;left:0;top:6px;height:6px;background:#334155;border-radius:2px}.X .tr b.ok{background:#16a34a}.X .tr i{position:absolute;left:83.3%;top:2px;bottom:2px;width:2px;background:#0f172a}.X em{font-style:normal}.X .p,.X:has(.sw button:last-child.on) .a{display:none}.X:has(.sw button:last-child.on) .p{display:block}`,
      result: "막대마다 목표선(│)과 견줘 얼마 남았는지 보이고, 목표를 넘은 ‘새 회원’은 초록이며, 지난달로 바꾸면 값이 바뀝니다.",
    },
  },
  {
    id: N(5), slug: "radar-chart", cat: "chart", sub: "compare", ko: "여러 능력치를 거미줄 모양으로 견주는 그래프", en: "Radar chart", type: "변형",
    tags: ["상품 특성 비교", "역량 평가", "게임 능력치"], keys: ["레이더 차트", "거미줄 그래프", "스파이더 차트", "방사형"],
    summary: "가운데에서 뻗은 축마다 점수를 찍어 이은 도형으로, 두세 대상의 여러 특성을 한 그림에서 견줍니다.",
    problem: "텐트 두 개의 무게·방수·크기·가격·설치 점수를 표로 보니 어느 쪽이 균형 잡혔는지 모르겠어요.",
    solve: "거미줄 도형으로 겹쳐 그리면 어느 쪽이 넓고 고른지, 어디가 튀어나왔는지 모양으로 보입니다.",
    bad: "점수 표 열 칸 — 균형을 모름",
    good: "두 도형을 겹쳐 모양으로 비교",
    tip: "축은 5~8개, 대상은 2~3개까지. 모든 축이 ‘클수록 좋음’이 되게 맞추세요(가격은 ‘저렴함’으로 뒤집기).",
    when: ["두세 대상의 여러 특성을 한눈에 견줄 때"],
    avoid: ["정확한 숫자 비교가 중요할 때(막대가 낫습니다)", "대상이 넷 이상일 때"],
    how: ["범례를 눌러 한 쪽만 보세요"],
    req: ["무게·방수·넓이·저렴함·설치 쉬움 5개 축을 가운데에서 뻗고, 동심 오각형 눈금을 옅게 그려 주세요", "두 상품을 반투명 강조색·주황 도형으로 겹쳐 그리고, 꼭짓점에 점을 찍어 주세요", "모든 축을 ‘클수록 좋음’으로 맞추고, 범례를 누르면 한 상품만 보이게 해 주세요"],
    compare: [{ slug: "grouped-bar-chart", diff: "묶음 막대는 정확한 값, 거미줄은 전체 모양을 봅니다." }, { slug: "bullet-chart", diff: "목표 대비 막대는 목표와, 거미줄은 대상끼리 견줍니다." }],
    similar: ["grouped-bar-chart", "bullet-chart", "scatter-plot"],
    wire: [[60, 10, 40, 80, "f"], [80, 10, 2, 40, "t"], [62, 30, 36, 40, "a"], [70, 24, 28, 44, "o"]],
    demo: {
      hint: "범례를 눌러 한 쪽만 보세요.",
      html: (() => {
        const ax = ["가벼움", "방수", "넓이", "저렴함", "설치 쉬움"];
        const A = [4, 5, 3, 2, 4], B = [3, 3, 5, 4, 2];
        const cx = 150, cy = 92, R = 70;
        const pt = (i: number, r: number) => { const a = -Math.PI / 2 + (i * 2 * Math.PI) / 5; return [cx + Math.cos(a) * r, cy + Math.sin(a) * r]; };
        const ring = (r: number) => ax.map((_, i) => pt(i, r).map((n) => n.toFixed(1)).join(",")).join(" ");
        const shape = (d: number[]) => d.map((v, i) => pt(i, (v / 5) * R).map((n) => n.toFixed(1)).join(",")).join(" ");
        return `<div class="X"><div class="lg"><label><input type="checkbox" class="sa" checked hidden><i style="background:${C1}"></i>텐트 A(가상)</label><label><input type="checkbox" class="sb" checked hidden><i style="background:${C2}"></i>텐트 B(가상)</label></div><svg viewBox="0 0 300 185">${[1, 2, 3, 4, 5].map((k) => `<polygon class="gl" fill="none" points="${ring((k / 5) * R)}"/>`).join("")}${ax.map((t, i) => { const [x, y] = pt(i, R); const [lx, ly] = pt(i, R + 14); return `<line class="gl" x1="${cx}" y1="${cy}" x2="${x.toFixed(1)}" y2="${y.toFixed(1)}"/><text class="ax" x="${lx.toFixed(1)}" y="${(ly + 3).toFixed(1)}" text-anchor="middle">${t}</text>`; }).join("")}<polygon class="pa" points="${shape(A)}" fill="${C1}" fill-opacity=".25" stroke="${C1}" stroke-width="2"/><polygon class="pb" points="${shape(B)}" fill="${C2}" fill-opacity=".25" stroke="${C2}" stroke-width="2"/></svg></div>`;
      })(),
      css: `${G}.X .lg label{cursor:pointer;user-select:none}.X:has(.sa:not(:checked)) .pa,.X:has(.sb:not(:checked)) .pb{display:none}.X:has(.sa:not(:checked)) .lg label:first-child,.X:has(.sb:not(:checked)) .lg label:last-child{opacity:.4;text-decoration:line-through}`,
      result: "두 텐트가 겹친 도형으로 보여 A는 방수, B는 넓이 쪽으로 튀어나온 것이 보이고, 범례를 누르면 한 쪽만 남습니다.",
      widths: false,
    },
  },
  // ── 추세
  {
    id: N(6), slug: "line-chart", cat: "chart", sub: "trend", ko: "점을 이어 시간에 따른 흐름을 보여 주는 선 그래프", en: "Line chart", type: "기본",
    tags: ["월별 매출 추이", "방문자 수", "체중 기록"], keys: ["선 그래프", "라인 차트", "꺾은선", "추이"],
    summary: "시간 순서대로 점을 찍고 선으로 이어, 오르내림과 흐름을 한눈에 보여 줍니다.",
    problem: "월별 방문자 막대가 많아서 전체적으로 오르는 중인지 내리는 중인지 감이 안 와요.",
    solve: "선으로 이으면 눈이 선을 따라가며 흐름의 방향과 꺾이는 곳을 바로 읽습니다.",
    bad: "막대 24개 — 흐름이 안 보임",
    good: "선 하나 — 오르는 흐름이 보임",
    tip: "선은 세 개까지. 비교 선(작년)은 옅은 회색 점선으로 두면 올해 선이 돋보입니다. 점을 누르면 값을 보여 주세요.",
    when: ["시간에 따라 바뀌는 값(일·주·월)"],
    avoid: ["순서가 없는 항목 비교(막대로)"],
    how: ["점을 눌러 값을 보고, ‘작년’을 켜 보세요"],
    req: ["가로축은 7월~12월, 세로축은 0부터 시작하는 선 그래프로 그리고 점마다 작은 동그라미를 찍어 주세요", "작년 선은 옅은 회색 점선으로 겹쳐 그리고, 스위치로 켜고 끄게 해 주세요", "점을 누르거나 올리면 ‘10월 · 52만 원 (작년 40)’을 보여 주세요"],
    compare: [{ slug: "area-chart", diff: "면적 그래프는 선 아래를 칠해 양의 크기를 강조합니다." }, { slug: "bar-chart", diff: "막대는 항목 비교, 선은 흐름입니다." }],
    similar: ["area-chart", "sparkline", "slope-chart"],
    wire: [[20, 70, 24, 2, "a"], [44, 58, 24, 2, "a"], [68, 62, 24, 2, "a"], [92, 40, 24, 2, "a"], [116, 26, 24, 2, "a"], [20, 80, 130, 1, "t"]],
    demo: {
      hint: "점을 누르고 ‘작년’을 켜 보세요.",
      html: (() => {
        const p = pts(SALES, 250, 120, 80, 30), q = pts(LAST, 250, 120, 80, 30);
        return `<div class="X" data-group><label class="tg"><input type="checkbox" class="ly"> 작년 함께 보기</label><svg viewBox="0 0 300 160">${grid(120, 80, 20, 30, 290)}<polyline class="ls" points="${poly(q)}" fill="none" stroke="#94a3b8" stroke-width="2" stroke-dasharray="4 3"/><polyline points="${poly(p)}" fill="none" stroke="${C1}" stroke-width="2.5"/>${p.map(([x, y], i) => `<circle class="pk" cx="${x}" cy="${y}" r="5" fill="#fff" stroke="${C1}" stroke-width="2" data-act="pick" data-text="${MON[i]} · ${SALES[i]}만 원 (작년 ${LAST[i]})"/><text class="ax" x="${x}" y="146" text-anchor="middle">${MON[i]}</text>`).join("")}</svg><p class="rd" data-show>점을 눌러 보세요</p></div>`;
      })(),
      css: `${G}.X .tg{display:inline-flex;gap:6px;align-items:center;font-weight:700;font-size:12px}.X .ls{display:none}.X:has(.ly:checked) .ls{display:inline}.X circle.on{fill:var(--acc)}`,
      result: "선이 오르는 흐름을 보여 주고, 점을 누르면 그 달 값과 작년 값이 나오며, ‘작년’을 켜면 회색 점선이 겹칩니다.",
    },
  },
  {
    id: N(7), slug: "area-chart", cat: "chart", sub: "trend", ko: "선 아래를 칠해 양을 보여 주는 면적 그래프", en: "Area chart", type: "변형",
    tags: ["누적 가입자", "트래픽", "저축액"], keys: ["면적 그래프", "에어리어 차트", "영역 차트", "채운 선 그래프"],
    summary: "선 그래프의 선 아래를 옅게 칠해, 흐름뿐 아니라 ‘얼마나 쌓였는지’ 양의 느낌을 함께 줍니다.",
    problem: "누적 가입자 수를 선으로만 그리니 얼마나 많이 늘었는지 무게감이 안 느껴져요.",
    solve: "선 아래를 칠하면 면적이 커지는 모습으로 쌓인 양이 느껴집니다.",
    bad: "가는 선만 — 양의 느낌이 약함",
    good: "선 아래 옅은 칠 — 쌓인 양이 보임",
    tip: "칠은 위에서 아래로 옅어지는 그라데이션이 깔끔합니다. 여러 겹을 겹칠 때는 뒤쪽이 가려지지 않게 쌓는 방식(누적)을 쓰세요.",
    when: ["누적값·총량의 흐름"],
    avoid: ["선 여러 개를 정확히 견줄 때(겹친 칠이 헷갈립니다)"],
    how: ["‘쌓기’를 켜 두 무리를 쌓아 보세요"],
    req: ["선 아래를 강조색 30%→0% 위아래 그라데이션으로 칠한 면적 그래프로 그려 주세요", "‘쌓기’를 켜면 앱 가입(강조색) 위에 웹 가입(주황)을 쌓아 전체 높이가 합계가 되게 해 주세요", "세로축은 0부터 시작하고 마지막 점에 합계 값을 적어 주세요"],
    compare: [{ slug: "line-chart", diff: "선 그래프는 흐름만, 면적 그래프는 양의 느낌까지 줍니다." }, { slug: "stacked-bar-100", diff: "100% 막대는 비율, 쌓은 면적은 양의 합을 봅니다." }],
    similar: ["line-chart", "sparkline", "stacked-bar-100"],
    wire: [[20, 40, 130, 50, "a"], [20, 60, 130, 30, "o"], [20, 90, 130, 1, "t"]],
    demo: {
      hint: "‘쌓기’를 켜 보세요.",
      html: (() => {
        const A = [20, 26, 31, 38, 46, 55], W = [8, 10, 12, 15, 17, 20];
        const pa = pts(A, 250, 120, 80, 30), pw = pts(A.map((v, i) => v + W[i]), 250, 120, 80, 30);
        const area = (p: [number, number][], base: [number, number][] | null) => `M${poly(p).replace(/ /g, " L")} ${base ? base.slice().reverse().map(([x, y]) => `L${x.toFixed(1)},${y.toFixed(1)}`).join(" ") : `L${p[p.length - 1][0]},130 L${p[0][0]},130`} Z`;
        return `<div class="X"><label class="tg"><input type="checkbox" class="st"> 쌓기 (앱 + 웹)</label><svg viewBox="0 0 300 160"><defs><linearGradient id="swnag" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${C1}" stop-opacity=".35"/><stop offset="1" stop-color="${C1}" stop-opacity="0"/></linearGradient></defs>${grid(120, 80, 20, 30, 290)}<path class="wb" d="${area(pw, pa)}" fill="${C2}" fill-opacity=".45"/><path d="${area(pa, null)}" fill="url(#swnag)"/><polyline points="${poly(pa)}" fill="none" stroke="${C1}" stroke-width="2.5"/><polyline class="wb" points="${poly(pw)}" fill="none" stroke="${C2}" stroke-width="2"/>${MON.map((m, i) => `<text class="ax" x="${pa[i][0]}" y="146" text-anchor="middle">${m}</text>`).join("")}<text class="ax a1" x="${pa[5][0] + 4}" y="${pa[5][1] - 6}" text-anchor="end">앱 55만</text><text class="ax wb" x="${pw[5][0] + 4}" y="${pw[5][1] - 6}" text-anchor="end">합계 75만</text></svg></div>`;
      })(),
      css: `${G}.X .tg{display:inline-flex;gap:6px;align-items:center;font-weight:700;font-size:12px}.X .wb{display:none}.X:has(.st:checked) .wb{display:inline}.X:has(.st:checked) .a1{display:none}`,
      result: "선 아래가 옅게 칠해져 쌓인 양이 느껴지고, ‘쌓기’를 켜면 웹 가입이 위에 쌓여 전체 높이가 합계가 됩니다.",
    },
  },
  {
    id: N(8), slug: "sparkline", cat: "chart", sub: "trend", ko: "글자 옆에 붙이는 아주 작은 흐름 선", en: "Sparkline", type: "변형",
    tags: ["숫자 카드", "주식 목록", "표 안 추이"], keys: ["스파크라인", "미니 차트", "작은 선 그래프", "인라인 차트"],
    summary: "축·눈금 없이 글자 높이만 한 작은 선을 숫자 옆에 붙여, 숫자와 함께 최근 흐름을 보여 줍니다.",
    problem: "숫자 카드의 ‘1,240명’만 봐서는 요즘 늘고 있는지 줄고 있는지 몰라요.",
    solve: "숫자 옆에 작은 흐름 선을 붙이면 자리를 거의 안 쓰면서 최근 방향을 같이 봅니다.",
    bad: "숫자만 — 요즘 흐름을 모름",
    good: "숫자 + 옆에 작은 선 ↗",
    tip: "축과 눈금은 빼고 마지막 점만 동그라미로 찍으세요. 오르면 초록, 내리면 빨강처럼 마지막 방향에 따라 색을 바꿉니다.",
    when: ["숫자 카드·표의 줄마다 최근 흐름"],
    avoid: ["정확한 값을 읽어야 할 때(큰 선 그래프로)"],
    how: ["줄마다 붙은 작은 선을 보세요"],
    req: ["표의 줄마다 숫자 오른쪽에 폭 80px·높이 20px 작은 선을 축 없이 그려 주세요", "마지막 점에 작은 동그라미를 찍고, 처음보다 올랐으면 초록, 내렸으면 빨강으로 칠해 주세요", "선 옆에 ‘▲12%’처럼 변화율을 작게 적어 주세요"],
    compare: [{ slug: "line-chart", diff: "선 그래프는 축과 값까지, 작은 선은 방향만 보여 줍니다." }, { slug: "stat-card", diff: "숫자 카드 안에 작은 선을 넣는 경우가 많습니다." }],
    similar: ["line-chart", "stat-card", "data-table"],
    wire: [[10, 20, 40, 6, "t"], [60, 18, 50, 10, "a"], [120, 20, 24, 6, "o"], [10, 44, 40, 6, "t"], [60, 42, 50, 10, "a"], [120, 44, 24, 6, "o"]],
    demo: {
      hint: "줄마다 붙은 작은 선을 보세요.",
      html: `<div class="X">${[["방문자", "1,240명", [8, 9, 7, 10, 12, 11, 14]], ["주문", "48건", [12, 10, 11, 9, 8, 9, 7]], ["후기", "17개", [3, 4, 4, 6, 5, 7, 9]]].map(([n, v, d]) => { const a = d as number[], mx = Math.max(...a), mn = Math.min(...a); const p = a.map((x, i) => [i * 13 + 2, 18 - ((x - mn) / (mx - mn)) * 16] as [number, number]); const up = a[a.length - 1] >= a[0]; const c = up ? "#16a34a" : "#dc2626"; const pc = Math.round(((a[a.length - 1] - a[0]) / a[0]) * 100); return `<div class="r"><span>${n}</span><b>${v}</b><svg viewBox="0 0 84 20" class="sp"><polyline points="${poly(p)}" fill="none" stroke="${c}" stroke-width="1.6"/><circle cx="${p[6][0]}" cy="${p[6][1]}" r="2.4" fill="${c}"/></svg><em style="color:${c}">${up ? "▲" : "▼"}${Math.abs(pc)}%</em></div>`; }).join("")}</div>`,
      css: `${G}.X{max-width:340px;margin:0 auto}.X .r{display:grid;grid-template-columns:56px 1fr 84px 48px;align-items:center;gap:8px;padding:8px 2px;border-bottom:1px solid #e2e8f0;font-size:12px}.X .sp{width:84px;height:20px;max-height:none}.X em{font-style:normal;font-weight:700;font-size:11px;text-align:right}`,
      result: "숫자 옆 작은 선이 최근 흐름을 보여 주고, 오른 줄은 초록 ▲, 내린 ‘주문’ 줄은 빨강 ▼ 입니다.",
      widths: false,
    },
  },
  {
    id: N(9), slug: "slope-chart", cat: "chart", sub: "trend", ko: "두 시점을 선으로 이어 오르내림을 보여 주는 기울기 그래프", en: "Slope chart", type: "변형",
    tags: ["전후 비교", "작년 대비", "순위 변화"], keys: ["슬로프 차트", "기울기 그래프", "전후 비교", "두 시점 비교"],
    summary: "왼쪽(이전)과 오른쪽(지금) 두 줄에 값을 찍고 선으로 이어, 선이 오르는지 내리는지로 변화를 보여 줍니다.",
    problem: "지점 다섯 곳의 작년·올해 매출을 묶음 막대로 그리니 어느 지점이 떨어졌는지 찾기 어려워요.",
    solve: "두 시점을 선으로 이으면 내려가는 선이 바로 눈에 띄어 떨어진 지점을 찾습니다.",
    bad: "묶음 막대 열 개 — 떨어진 곳을 찾기 어려움",
    good: "선 다섯 개 — 내려가는 선이 바로 보임",
    tip: "오른 선은 강조색, 내린 선은 빨강으로 나누세요. 양쪽 끝에 이름과 값을 직접 적으면 범례가 필요 없습니다.",
    when: ["두 시점 사이의 변화만 볼 때"],
    avoid: ["세 시점 이상(선 그래프로)"],
    how: ["‘내린 곳만’을 눌러 보세요"],
    req: ["왼쪽 세로줄에 작년, 오른쪽 세로줄에 올해 값을 찍고 지점마다 선으로 이어 주세요", "오른 선은 강조색, 내린 선은 빨강으로 칠하고, 양 끝에 ‘중앙점 52’처럼 이름과 값을 적어 주세요", "‘내린 곳만’ 단추로 내린 선만 진하게 남기고 나머지는 흐리게 해 주세요"],
    compare: [{ slug: "grouped-bar-chart", diff: "묶음 막대는 값 크기, 기울기 그래프는 변화 방향을 강조합니다." }, { slug: "line-chart", diff: "선 그래프는 여러 시점, 기울기 그래프는 두 시점만 봅니다." }],
    similar: ["line-chart", "grouped-bar-chart", "dot-strip-plot"],
    wire: [[40, 10, 2, 80, "t"], [118, 10, 2, 80, "t"], [120, 40, -80, -20, "a"], [40, 50, 80, -14, "o"], [40, 70, 80, -6, "a"]],
    demo: {
      hint: "‘내린 곳만’을 눌러 보세요.",
      html: (() => {
        const d: [string, number, number][] = [["중앙점", 40, 52], ["바닷가점", 55, 48], ["산골점", 22, 30], ["강변점", 35, 33], ["들판점", 18, 26]];
        const y = (v: number) => 150 - (v / 60) * 130;
        return `<div class="X"><label class="tg"><input type="checkbox" class="dn"> 내린 곳만</label><svg viewBox="0 0 300 165"><line class="gl" x1="90" x2="90" y1="12" y2="152"/><line class="gl" x1="210" x2="210" y1="12" y2="152"/><text class="ax" x="90" y="9" text-anchor="middle">작년</text><text class="ax" x="210" y="9" text-anchor="middle">올해</text>${d.map(([n, a, b]) => { const up = b >= a; const c = up ? C1 : "#dc2626"; return `<g class="${up ? "up" : "dw"}"><line x1="90" y1="${y(a)}" x2="210" y2="${y(b)}" stroke="${c}" stroke-width="2.2"/><circle cx="90" cy="${y(a)}" r="3.5" fill="${c}"/><circle cx="210" cy="${y(b)}" r="3.5" fill="${c}"/><text class="ax" x="84" y="${y(a) + 3}" text-anchor="end">${n} ${a}</text><text class="ax" x="216" y="${y(b) + 3}">${b} ${n}</text></g>`; }).join("")}</svg></div>`;
      })(),
      css: `${G}.X .tg{display:inline-flex;gap:6px;align-items:center;font-weight:700;font-size:12px}.X:has(.dn:checked) .up{opacity:.15}`,
      result: "오른 지점은 강조색, 내린 바닷가점·강변점은 빨간 선이며, ‘내린 곳만’을 켜면 나머지가 흐려집니다.",
    },
  },
  // ── 구성
  {
    id: N(10), slug: "donut-chart", cat: "chart", sub: "share", ko: "가운데가 빈 고리로 비율을 보여 주는 도넛 그래프", en: "Donut chart", type: "기본",
    tags: ["지출 구성", "유입 경로", "설문 비율"], keys: ["도넛 차트", "원그래프", "파이 차트", "비율 그래프"],
    summary: "전체를 고리 하나로 놓고 조각 크기로 비율을 보여 주며, 가운데 빈 곳에 합계나 고른 조각 값을 적습니다.",
    problem: "지출 항목 여덟 개를 원그래프로 그리니 작은 조각들이 구분되지 않아요.",
    solve: "조각을 다섯 개 안쪽으로 묶고(나머지는 ‘기타’) 가운데에 값을 적으면 비율과 크기가 함께 읽힙니다.",
    bad: "조각 여덟 개 — 작은 조각이 안 보임",
    good: "조각 넷 + 기타, 가운데에 합계",
    tip: "조각은 큰 순으로 12시 방향부터 시계 방향. 다섯 조각이 넘으면 막대가 낫습니다. 조각 옆이나 범례에 %를 꼭 적으세요.",
    when: ["전체 중 몇 개 항목의 비율(2~5개)"],
    avoid: ["조각이 많거나 비슷한 크기끼리 정확히 견줄 때(막대로)"],
    how: ["범례 항목을 눌러 값을 가운데에 보세요"],
    req: ["지출 구성을 도넛(고리 두께 30%)으로 그리고, 큰 조각부터 12시 방향 시계 방향으로 놓아 주세요", "가운데에 ‘합계 320만 원’을 적고, 범례나 조각을 누르면 가운데를 ‘임대료 40% · 128만 원’으로 바꿔 주세요", "조각은 다섯 개까지, 나머지는 ‘기타’로 묶어 주세요"],
    compare: [{ slug: "stacked-bar-100", diff: "100% 막대는 여러 무리의 구성을 나란히 견줍니다." }, { slug: "waffle-chart", diff: "와플 그래프는 100칸으로 비율을 셉니다." }],
    similar: ["stacked-bar-100", "waffle-chart", "treemap"],
    wire: [[50, 10, 60, 60, "a"], [66, 26, 28, 28, "f"], [120, 20, 30, 5, "t"], [120, 32, 30, 5, "t"], [120, 44, 30, 5, "t"]],
    demo: {
      hint: "범례 항목을 눌러 보세요.",
      html: `<div class="X"><div class="wr" data-group><div class="dn"><div class="ct" data-show>합계<br><b>320만 원</b></div></div><div class="lg2">${[["임대료", 40, 128, C1], ["재료비", 25, 80, C2], ["인건비", 20, 64, "#0f766e"], ["기타", 15, 48, "#94a3b8"]].map(([n, p, v, c]) => `<button data-act="pick" data-text="${n} ${p}% · ${v}만 원"><i style="background:${c}"></i>${n} <b>${p}%</b></button>`).join("")}</div></div></div>`,
      css: `${G}.X .wr{display:flex;align-items:center;gap:18px;justify-content:center;flex-wrap:wrap}.X .dn{width:150px;height:150px;border-radius:50%;background:conic-gradient(${C1} 0 40%,${C2} 40% 65%,#0f766e 65% 85%,#94a3b8 85%);display:flex;align-items:center;justify-content:center}.X .ct{width:58%;height:58%;border-radius:50%;background:#fff;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;font-size:11px;font-weight:700;padding:4px}.X .lg2{display:flex;flex-direction:column;gap:4px}.X .lg2 button{border:1.5px solid transparent;background:none;border-radius:var(--r);padding:4px 8px;text-align:left;font-size:12px}.X .lg2 button.on{border-color:#cbd5e1;background:#f8fafc}.X .lg2 i{display:inline-block;width:10px;height:10px;border-radius:2px;margin-right:6px}`,
      result: "고리 조각이 큰 순으로 놓이고 가운데에 합계가 있으며, 범례를 누르면 가운데가 그 항목의 비율·금액으로 바뀝니다.",
      widths: false,
    },
  },
  {
    id: N(11), slug: "stacked-bar-100", cat: "chart", sub: "share", ko: "막대 하나를 100%로 나눠 구성을 견주는 그래프", en: "100% stacked bar", type: "변형",
    tags: ["연령대 구성", "만족도 응답", "채널별 비중"], keys: ["100% 누적 막대", "구성비 막대", "비율 막대", "스택 바"],
    summary: "무리마다 막대 하나를 100%로 놓고 조각 길이로 구성을 보여 줘, 여러 무리의 비율을 나란히 견줍니다.",
    problem: "지점 세 곳의 고객 연령 구성을 원그래프 세 개로 그리니 비교가 안 돼요.",
    solve: "같은 길이 막대 세 개로 나란히 놓으면 조각 길이를 위아래로 바로 견줍니다.",
    bad: "원그래프 세 개 — 비율 비교 불가",
    good: "100% 막대 세 줄 — 조각을 위아래로 견줌",
    tip: "조각 순서와 색은 모든 막대에서 같게. 가장 중요한 조각을 맨 왼쪽에 두면 시작선이 같아 견주기 쉽습니다. 조각 안에 %를 적으세요.",
    when: ["여러 무리의 구성 비율 비교"],
    avoid: ["실제 양(명·원)이 중요할 때(묶음 막대로)"],
    how: ["조각에 마우스를 올려 보세요"],
    req: ["지점마다 같은 길이의 가로 막대를 100%로 놓고, 20대·30대·40대·50대 이상 조각으로 나눠 주세요", "조각 순서·색은 모든 막대에서 같게 하고, 조각 안에 %를 흰 글자로 적어 주세요(좁으면 생략)", "위에 범례를 한 줄로 두세요"],
    compare: [{ slug: "donut-chart", diff: "도넛은 무리 하나의 구성, 100% 막대는 여러 무리를 견줍니다." }, { slug: "grouped-bar-chart", diff: "묶음 막대는 실제 양을 견줍니다." }],
    similar: ["donut-chart", "grouped-bar-chart", "waffle-chart"],
    wire: [[30, 14, 40, 12, "a"], [70, 14, 50, 12, "o"], [120, 14, 30, 12, "f"], [30, 34, 60, 12, "a"], [90, 34, 40, 12, "o"], [130, 34, 20, 12, "f"]],
    demo: {
      hint: "조각에 마우스를 올려 보세요.",
      html: `<div class="X"><div class="lg">${[["20대", C1], ["30대", "#60a5fa"], ["40대", C2], ["50대 이상", "#94a3b8"]].map(([n, c]) => `<span><i style="background:${c}"></i>${n}</span>`).join("")}</div>${[["중앙점", [35, 30, 20, 15]], ["바닷가점", [15, 25, 35, 25]], ["산골점", [10, 15, 30, 45]]].map(([n, d]) => `<div class="r"><span>${n}</span><div class="br">${(d as number[]).map((p, i) => `<b style="width:${p}%;background:${[C1, "#60a5fa", C2, "#94a3b8"][i]}" title="${n} ${["20대", "30대", "40대", "50대 이상"][i]} ${p}%">${p >= 12 ? p + "%" : ""}</b>`).join("")}</div></div>`).join("")}</div>`,
      css: `${G}.X .lg{margin:0 0 10px}.X .r{display:grid;grid-template-columns:60px 1fr;align-items:center;gap:8px;margin-bottom:8px;font-size:12px;font-weight:700}.X .br{display:flex;height:24px;border-radius:4px;overflow:hidden}.X .br b{display:flex;align-items:center;justify-content:center;color:#fff;font-size:10px;transition:filter .15s}.X .br b:hover{filter:brightness(1.15)}`,
      result: "세 지점의 연령 구성이 같은 길이 막대로 나란히 있어, 산골점은 50대 이상이 가장 많다는 게 위아래로 바로 보입니다.",
    },
  },
  {
    id: N(12), slug: "treemap", cat: "chart", sub: "share", ko: "넓이로 크기를 보여 주는 칸 나누기 그래프", en: "Treemap", type: "변형",
    tags: ["상품군 매출", "저장 공간", "예산 구성"], keys: ["트리맵", "면적 그래프", "칸 나누기 차트", "사각 비율"],
    summary: "큰 네모를 항목별 크기만큼 작은 네모로 나눠, 넓이로 무엇이 큰지 보여 줍니다. 항목이 많아도 한 화면에 담깁니다.",
    problem: "상품 30종의 매출 비중을 원그래프로 그리니 조각이 너무 많아 알아볼 수 없어요.",
    solve: "네모 칸으로 나누면 많은 항목도 넓이로 한눈에 보이고, 큰 칸 안에 이름을 넉넉히 적습니다.",
    bad: "조각 30개 원그래프",
    good: "넓이가 다른 네모 칸 — 큰 것이 바로 보임",
    tip: "같은 무리는 같은 색 계열로 묶고, 칸 안에 이름과 %를 적되 작은 칸은 마우스를 올리면 보이게 하세요.",
    when: ["항목이 많은 구성 비율, 무리 안의 무리"],
    avoid: ["정확한 값 비교(넓이는 눈으로 견주기 어렵습니다)"],
    how: ["칸을 눌러 값을 보세요"],
    req: ["전체 네모를 상품군 매출 크기만큼 칸으로 나누고(큰 것부터 왼쪽 위), 상품군마다 같은 색 계열로 칠해 주세요", "칸 안 왼쪽 위에 이름과 %를 흰 글자로 적고, 너무 작은 칸은 글자를 생략해 주세요", "칸을 누르면 ‘의자 28% · 364만 원’을 아래에 보여 주세요"],
    compare: [{ slug: "donut-chart", diff: "도넛은 조각 5개 안쪽, 칸 나누기는 많은 항목도 담습니다." }, { slug: "bento-grid", diff: "벤토 격자는 화면 틀, 칸 나누기는 값의 크기로 넓이를 정합니다." }],
    similar: ["donut-chart", "waffle-chart", "stacked-bar-100"],
    wire: [[10, 10, 80, 80, "a"], [92, 10, 58, 46, "o"], [92, 58, 30, 32, "f"], [124, 58, 26, 32, "o"]],
    demo: {
      hint: "칸을 눌러 값을 보세요.",
      html: `<div class="X" data-group><div class="tm">${[["의자", 28, 364, "a", C1], ["텐트", 22, 286, "b", "#3b82f6"], ["조명", 16, 208, "c", C2], ["코펠", 12, 156, "d", "#f97316"], ["침낭", 10, 130, "e", "#0f766e"], ["매트·기타", 12, 156, "f", "#94a3b8"]].map(([n, p, v, k, c]) => `<button class="${k}" style="background:${c}" data-act="pick" data-text="${n} ${p}% · ${v}만 원 (가상)"><b>${n}</b>${p}%</button>`).join("")}</div><p class="rd" data-show>칸을 눌러 보세요</p></div>`,
      css: `${G}.X .tm{display:grid;grid-template-columns:28fr 22fr 16fr;grid-template-rows:1fr 1fr 1fr;gap:3px;height:190px;grid-template-areas:"a b c" "a b d" "a e f";}.X .tm button{border:0;color:#fff;text-align:left;padding:6px;font-size:10px;display:flex;flex-direction:column;align-items:flex-start;border-radius:3px;cursor:pointer}.X .tm b{font-size:12px}.X .tm .on{outline:2px solid #0f172a;outline-offset:-2px}.X .a{grid-area:a}.X .b{grid-area:b}.X .c{grid-area:c}.X .d{grid-area:d}.X .e{grid-area:e}.X .f{grid-area:f}`,
      result: "의자 칸이 가장 넓어 가장 많이 팔린 것이 바로 보이고, 칸을 누르면 비율과 금액이 아래에 나옵니다.",
      widths: false,
    },
  },
  {
    id: N(13), slug: "waffle-chart", cat: "chart", sub: "share", ko: "100칸 중 몇 칸인지 세어 보는 와플 그래프", en: "Waffle chart", type: "변형",
    tags: ["달성률", "참여율", "백분율 홍보"], keys: ["와플 차트", "백 칸 그래프", "점 그림 비율", "퍼센트 그림"],
    summary: "10×10 = 100칸을 깔고 비율만큼 칸을 칠해, ‘100명 중 37명’처럼 셀 수 있는 비율로 보여 줍니다.",
    problem: "‘재구매율 37%’라고만 쓰니 많은 건지 적은 건지 감이 안 온다고 해요.",
    solve: "100칸 중 37칸을 칠하면 ‘셋 중 하나 조금 넘게’가 눈으로 바로 느껴집니다.",
    bad: "‘37%’ 숫자만",
    good: "100칸 중 37칸 칠함",
    tip: "한두 가지 비율에만 쓰세요. 칸은 왼쪽 아래부터 채우면 쌓이는 느낌이 납니다. 칸을 사람 아이콘으로 바꾸면 ‘사람 수’ 느낌이 강해집니다.",
    when: ["비율 한두 개를 쉽게 느끼게 할 때(소개·홍보)"],
    avoid: ["비율 여러 개를 견줄 때(막대로)"],
    how: ["비율을 바꿔 보세요"],
    req: ["10×10 네모 칸을 깔고, 비율만큼 왼쪽 아래부터 강조색으로 칠해 주세요(나머지는 옅은 회색)", "옆에 큰 글씨로 ‘37%’와 ‘100명 중 37명이 다시 샀어요’를 적어 주세요", "칸 사이는 2px 띄우고 모서리를 살짝 둥글게 해 주세요"],
    compare: [{ slug: "donut-chart", diff: "도넛은 여러 조각, 와플은 한두 비율을 칸으로 셉니다." }, { slug: "stat-card", diff: "숫자 카드 옆에 와플을 붙이면 비율이 더 와닿습니다." }],
    similar: ["donut-chart", "stat-card", "treemap"],
    wire: [[40, 10, 80, 80, "f"], [40, 60, 80, 30, "a"], [40, 50, 56, 10, "a"]],
    demo: {
      hint: "비율을 바꿔 보세요.",
      html: `<div class="X"><div class="sw" data-group><button class="on" data-act="pick" data-text="37">재구매율</button><button data-act="pick" data-text="72">만족 응답</button><button data-act="pick" data-text="9">불만 응답</button></div><div class="wr"><div class="wf">${Array.from({ length: 100 }, (_, i) => { const r = 9 - Math.floor(i / 10), c = i % 10; const n = r * 10 + c + 1; return `<i style="--n:${n}"></i>`; }).join("")}</div><div class="tx"><b><span data-show>37</span>%</b><small>100명 중 칸 수만큼(가상)</small></div></div></div>`,
      css: `${G}.X .sw{display:flex;gap:4px;margin-bottom:10px;flex-wrap:wrap}.X .sw button{border:1.5px solid #cbd5e1;background:#fff;border-radius:999px;padding:3px 10px;font-weight:600;font-size:11px}.X .sw .on{border-color:var(--acc);color:var(--acc)}.X .wr{display:flex;align-items:center;gap:16px;justify-content:center;flex-wrap:wrap}.X .wf{display:grid;grid-template-columns:repeat(10,14px);gap:2px}.X .wf i{width:14px;height:14px;border-radius:3px;background:#e2e8f0}.X .wf i{--k:37}.X:has(.sw button:nth-child(2).on) .wf i{--k:72}.X:has(.sw button:nth-child(3).on) .wf i{--k:9}.X .wf i{background:color-mix(in srgb,var(--acc) calc(clamp(0,(var(--k) - var(--n) + 1) * 100,1) * 100%),#e2e8f0)}.X .tx{display:flex;flex-direction:column}.X .tx b{font-size:30px;color:var(--acc)}.X .tx small{color:#64748b}`,
      result: "100칸 중 비율만큼 왼쪽 아래부터 칸이 칠해지고, 버튼을 바꾸면 칠한 칸 수와 큰 숫자가 함께 바뀝니다.",
      widths: false,
    },
  },
  // ── 분포
  {
    id: N(14), slug: "histogram", cat: "chart", sub: "spread", ko: "구간마다 몇 개인지 세어 세운 히스토그램", en: "Histogram", type: "기본",
    tags: ["주문 금액 분포", "시험 점수", "나이 분포"], keys: ["히스토그램", "도수 분포", "구간 막대", "분포 그래프"],
    summary: "값을 일정한 구간(1만 원 단위 등)으로 나누고 구간마다 몇 개인지 막대로 세워, 어디에 몰려 있는지 보여 줍니다.",
    problem: "평균 주문 금액이 3만 원이라는데, 실제로 3만 원 근처 주문이 많은지 알 수가 없어요.",
    solve: "구간별 개수를 세우면 어느 금액대에 몰렸는지, 한쪽으로 치우쳤는지가 모양으로 보입니다.",
    bad: "평균 하나 — 몰린 곳을 모름",
    good: "구간 막대 — 1~2만 원대에 몰림이 보임",
    tip: "막대 사이를 붙여 연속된 구간임을 보여 주세요. 구간 폭을 바꾸면 모양이 달라지니 2~3가지 폭을 시험해 보세요. 평균선을 겹치면 치우침이 보입니다.",
    when: ["값이 어디에 몰려 있는지 볼 때(금액·점수·나이)"],
    avoid: ["항목별 크기 비교(막대그래프로)"],
    how: ["‘구간 폭’을 바꿔 보세요"],
    req: ["주문 금액을 1만 원 구간으로 나눠 구간마다 주문 수를 붙은 막대로 세워 주세요", "평균 금액 자리에 빨간 점선과 ‘평균 3.1만 원’을 표시해 주세요", "‘구간 폭 1만 · 2만’ 단추로 구간을 바꿔 다시 그리게 해 주세요"],
    compare: [{ slug: "bar-chart", diff: "막대그래프는 항목 비교, 히스토그램은 구간별 개수입니다." }, { slug: "box-plot", diff: "상자 그림은 분포를 다섯 숫자로 줄여 여러 무리를 견줍니다." }],
    similar: ["box-plot", "dot-strip-plot", "bar-chart"],
    wire: [[20, 60, 18, 30, "a"], [38, 30, 18, 60, "a"], [56, 20, 18, 70, "a"], [74, 44, 18, 46, "a"], [92, 64, 18, 26, "a"], [110, 78, 18, 12, "a"], [70, 10, 1, 80, "o"]],
    demo: {
      hint: "‘구간 폭’을 바꿔 보세요.",
      html: (() => {
        const b1 = [12, 34, 41, 22, 14, 8, 5, 3], b2 = [46, 63, 22, 8];
        const bars = (b: number[], cls: string, lab: (i: number) => string) => { const w = 250 / b.length; return b.map((v, i) => `<rect class="${cls}" x="${30 + i * w}" y="${130 - (v / 70) * 120}" width="${w - 1}" height="${(v / 70) * 120}" fill="${C1}" fill-opacity=".75"><title>${lab(i)} ${v}건</title></rect><text class="ax ${cls}" x="${30 + i * w}" y="143">${lab(i).split("~")[0]}</text>`).join(""); };
        return `<div class="X"><div class="sw" data-group><button class="on" data-act="pick" data-text="">구간 폭 1만</button><button data-act="pick" data-text="">구간 폭 2만</button></div><svg viewBox="0 0 300 160">${grid(120, 70, 10, 30, 285)}${bars(b1, "w1", (i) => `${i}~${i + 1}만`)}${bars(b2, "w2", (i) => `${i * 2}~${i * 2 + 2}만`)}<line x1="${30 + (3.1 / 8) * 250}" x2="${30 + (3.1 / 8) * 250}" y1="10" y2="130" stroke="#dc2626" stroke-dasharray="4 3" stroke-width="1.5"/><text class="ax" x="${34 + (3.1 / 8) * 250}" y="18" style="fill:#dc2626">평균 3.1만 원</text></svg><p class="lg">가로: 주문 금액(만 원) · 세로: 주문 수(가상)</p></div>`;
      })(),
      css: `${G}.X .sw{display:flex;gap:4px;margin-bottom:6px}.X .sw button{border:1.5px solid #cbd5e1;background:#fff;border-radius:999px;padding:3px 10px;font-weight:600;font-size:11px}.X .sw .on{border-color:var(--acc);color:var(--acc)}.X .w2,.X:has(.sw button:last-child.on) .w1{display:none}.X:has(.sw button:last-child.on) .w2{display:inline}`,
      result: "1~3만 원대에 주문이 몰린 모양이 보이고 평균선이 그 오른쪽에 있으며, 구간 폭을 2만으로 바꾸면 막대가 굵어집니다.",
    },
  },
  {
    id: N(15), slug: "box-plot", cat: "chart", sub: "spread", ko: "가운데값과 퍼진 정도를 상자로 줄인 상자 그림", en: "Box plot", type: "변형",
    tags: ["지점별 대기 시간", "반별 점수", "배송 소요일"], keys: ["박스 플롯", "상자 그림", "사분위", "수염 그림"],
    summary: "값의 가운데 50%를 상자로, 가운데값을 상자 속 선으로, 나머지 범위를 양쪽 수염으로 그려 여러 무리의 퍼진 정도를 견줍니다.",
    problem: "지점 세 곳의 평균 대기 시간은 비슷한데 손님 불만은 한 곳에만 몰려요.",
    solve: "상자 그림으로 보면 그 지점만 수염이 길게 뻗어, 가끔 아주 오래 기다리는 손님이 있다는 게 보입니다.",
    bad: "평균만 비교 — 들쭉날쭉함을 모름",
    good: "상자와 수염 — 퍼진 정도가 보임",
    tip: "처음 보는 사람을 위해 그림 아래에 ‘상자=가운데 절반, 선=가운데값’ 짧은 읽는 법을 적어 두세요. 튀는 값은 점으로 따로 찍습니다.",
    when: ["여러 무리의 분포·들쭉날쭉함을 견줄 때"],
    avoid: ["그래프에 익숙하지 않은 사람에게 설명 없이(읽는 법을 함께)"],
    how: ["상자에 마우스를 올려 숫자를 보세요"],
    req: ["지점마다 세로 상자 그림을 그려 상자는 25%~75%, 상자 속 굵은 선은 가운데값, 수염은 최소~최대로 해 주세요", "수염 밖 튀는 값은 작은 빈 동그라미로 따로 찍어 주세요", "그림 아래에 ‘상자=가운데 절반 · 굵은 선=가운데값 · 점=튀는 값’ 읽는 법을 적어 주세요"],
    compare: [{ slug: "histogram", diff: "히스토그램은 무리 하나의 모양을, 상자 그림은 여러 무리를 요약해 견줍니다." }, { slug: "dot-strip-plot", diff: "점 줄 그림은 값을 하나하나 찍어 보여 줍니다." }],
    similar: ["histogram", "dot-strip-plot", "bar-chart"],
    wire: [[30, 30, 20, 30, "a"], [40, 10, 1, 20, "t"], [40, 60, 1, 20, "t"], [80, 26, 20, 24, "a"], [130, 20, 20, 50, "a"], [140, 8, 2, 2, "o"]],
    demo: {
      hint: "상자에 마우스를 올려 보세요.",
      html: (() => {
        const y = (v: number) => 140 - (v / 40) * 125;
        const d: [string, number, number, number, number, number, number[]][] = [["중앙점", 3, 6, 8, 11, 15, []], ["바닷가점", 4, 7, 9, 12, 16, []], ["산골점", 2, 5, 8, 14, 24, [33, 37]]];
        return `<div class="X"><svg viewBox="0 0 300 165">${grid(125, 40, 10, 34, 290, 15)}${d.map(([n, mn, q1, md, q3, mx, out], i) => { const x = 80 + i * 80; return `<g class="bx"><title>${n}: 최소 ${mn} · 25% ${q1} · 가운데 ${md} · 75% ${q3} · 최대 ${mx}분</title><line x1="${x}" x2="${x}" y1="${y(mx)}" y2="${y(q3)}" stroke="#334155"/><line x1="${x}" x2="${x}" y1="${y(q1)}" y2="${y(mn)}" stroke="#334155"/><line x1="${x - 8}" x2="${x + 8}" y1="${y(mx)}" y2="${y(mx)}" stroke="#334155"/><line x1="${x - 8}" x2="${x + 8}" y1="${y(mn)}" y2="${y(mn)}" stroke="#334155"/><rect x="${x - 18}" y="${y(q3)}" width="36" height="${y(q1) - y(q3)}" fill="${C1}" fill-opacity=".25" stroke="${C1}" stroke-width="1.5" rx="2"/><line x1="${x - 18}" x2="${x + 18}" y1="${y(md)}" y2="${y(md)}" stroke="${C1}" stroke-width="3"/>${out.map((o) => `<circle cx="${x}" cy="${y(o)}" r="3" fill="#fff" stroke="#dc2626" stroke-width="1.5"/>`).join("")}<text class="ax" x="${x}" y="156" text-anchor="middle">${n}</text></g>`; }).join("")}<text class="ax" x="8" y="10">대기(분)</text></svg><p class="lg">상자=가운데 절반 · 굵은 선=가운데값 · 빨간 점=튀는 값 (가상)</p></div>`;
      })(),
      css: `${G}.X .bx:hover rect{fill-opacity:.45}`,
      result: "세 지점의 가운데값은 비슷하지만 산골점만 위 수염이 길고 튀는 값이 있어 가끔 아주 오래 기다린다는 게 보입니다.",
    },
  },
  {
    id: N(16), slug: "dot-strip-plot", cat: "chart", sub: "spread", ko: "값 하나하나를 점으로 찍어 늘어놓은 점 줄 그림", en: "Dot strip plot", type: "변형",
    tags: ["학생 점수", "상품 가격대", "응답 시간"], keys: ["점 그래프", "스트립 플롯", "도트 플롯", "점 분포"],
    summary: "무리마다 가로줄 하나를 두고, 값마다 점을 그 자리에 찍어 몰린 곳과 퍼진 모양을 그대로 보여 줍니다.",
    problem: "반별 평균 점수만 보니 한 반에 아주 낮은 학생 몇 명이 있다는 걸 놓쳤어요.",
    solve: "학생마다 점을 찍으면 평균에 가려진 낮은 점수 학생들이 따로 떨어진 점으로 바로 보입니다.",
    bad: "평균 막대 — 낮은 학생이 가려짐",
    good: "학생마다 점 — 떨어진 점이 보임",
    tip: "점은 반투명하게 해서 겹친 곳이 진해 보이게 하세요. 평균은 굵은 세로선으로 함께 그립니다.",
    when: ["값 개수가 적당할 때(무리당 10~100개) 분포를 그대로 보기"],
    avoid: ["값이 수천 개일 때(히스토그램·상자 그림으로)"],
    how: ["점에 마우스를 올려 값을 보세요"],
    req: ["반마다 가로줄을 두고 학생 점수 자리에 반투명 점(지름 8px)을 찍어 주세요", "반마다 평균 자리에 굵은 세로선과 ‘평균 72’를 적어 주세요", "점에 마우스를 올리면 ‘3반 · 41점’을 보여 주세요"],
    compare: [{ slug: "box-plot", diff: "상자 그림은 요약, 점 줄 그림은 값을 하나하나 보여 줍니다." }, { slug: "histogram", diff: "히스토그램은 구간으로 묶어 셉니다." }],
    similar: ["box-plot", "histogram", "scatter-plot"],
    wire: [[20, 20, 130, 1, "t"], [40, 17, 6, 6, "a"], [60, 17, 6, 6, "a"], [70, 17, 6, 6, "a"], [20, 50, 130, 1, "t"], [30, 47, 6, 6, "a"], [100, 47, 6, 6, "a"], [110, 47, 6, 6, "a"]],
    demo: {
      hint: "점에 마우스를 올려 보세요.",
      html: (() => {
        const x = (v: number) => 60 + ((v - 30) / 70) * 220;
        const d: [string, number[]][] = [["1반", [62, 68, 70, 71, 74, 75, 77, 79, 82, 85, 88]], ["2반", [58, 63, 66, 69, 72, 73, 76, 80, 83, 90]], ["3반", [36, 41, 44, 74, 78, 80, 83, 85, 88, 91, 95]]];
        return `<div class="X"><svg viewBox="0 0 300 140">${[30, 50, 70, 90].map((t) => `<line class="gl" x1="${x(t)}" x2="${x(t)}" y1="10" y2="118"/><text class="ax" x="${x(t)}" y="130" text-anchor="middle">${t}점</text>`).join("")}${d.map(([n, vs], i) => { const yy = 28 + i * 38; const avg = Math.round(vs.reduce((a, b) => a + b, 0) / vs.length); return `<text class="ax" x="10" y="${yy + 3}">${n}</text><line class="gl" x1="60" x2="280" y1="${yy}" y2="${yy}"/>${vs.map((v, k) => `<circle cx="${x(v).toFixed(1)}" cy="${yy + ((k % 3) - 1) * 3}" r="4" fill="${v < 50 ? "#dc2626" : C1}" fill-opacity=".55"><title>${n} · ${v}점</title></circle>`).join("")}<line x1="${x(avg)}" x2="${x(avg)}" y1="${yy - 10}" y2="${yy + 10}" stroke="#0f172a" stroke-width="2.5"/><text class="ax" x="${x(avg)}" y="${yy - 13}" text-anchor="middle">평균 ${avg}</text>`; }).join("")}</svg></div>`;
      })(),
      css: `${G}.X circle:hover{fill-opacity:1;r:6}`,
      result: "3반의 평균은 다른 반과 비슷하지만 왼쪽에 떨어진 빨간 점 셋(40점대)이 바로 보입니다.",
    },
  },
  // ── 관계
  {
    id: N(17), slug: "scatter-plot", cat: "chart", sub: "relation", ko: "두 값을 가로·세로에 놓고 점을 찍은 흩어진 점 그래프", en: "Scatter plot", type: "기본",
    tags: ["광고비와 매출", "키와 몸무게", "가격과 판매량"], keys: ["산점도", "스캐터 플롯", "상관 관계", "점 그래프"],
    summary: "가로에 한 값, 세로에 다른 값을 놓고 항목마다 점을 찍어, 두 값이 함께 오르내리는지 보여 줍니다.",
    problem: "광고비를 늘리면 매출이 정말 오르는지, 표의 숫자 30줄로는 판단이 안 서요.",
    solve: "점을 찍으면 오른쪽 위로 몰려 올라가는지 흩어져 있는지 모양으로 관계를 봅니다.",
    bad: "숫자 30줄 — 관계를 모름",
    good: "점이 오른쪽 위로 올라감 — 함께 오름",
    tip: "흐름을 보여 주는 옅은 추세선을 겹치면 읽기 쉽습니다. ‘함께 오른다’가 ‘원인이다’는 아니라는 점을 기억하세요.",
    when: ["두 숫자 사이의 관계를 볼 때"],
    avoid: ["시간 흐름(선 그래프로)", "점이 수천 개라 덩어리로 보일 때(히트맵으로)"],
    how: ["점을 눌러 어느 달인지 보세요"],
    req: ["가로는 광고비(만 원), 세로는 매출(만 원)로 놓고 달마다 점을 찍어 주세요", "옅은 회색 추세선을 겹치고, 오른쪽 위에 ‘광고비가 늘면 매출도 느는 편’이라고 한 줄 적어 주세요", "점을 누르면 ‘9월 · 광고비 40 · 매출 380’을 보여 주세요"],
    compare: [{ slug: "bubble-chart", diff: "거품 그래프는 점 크기로 세 번째 값을 더합니다." }, { slug: "line-chart", diff: "선 그래프는 시간, 흩어진 점은 두 값의 관계입니다." }],
    similar: ["bubble-chart", "heatmap-chart", "dot-strip-plot"],
    wire: [[30, 70, 4, 4, "a"], [50, 60, 4, 4, "a"], [62, 54, 4, 4, "a"], [80, 46, 4, 4, "a"], [96, 36, 4, 4, "a"], [120, 26, 4, 4, "a"], [30, 74, 100, -50, "o"]],
    demo: {
      hint: "점을 눌러 보세요.",
      html: (() => {
        const d: [string, number, number][] = [["1월", 10, 180], ["2월", 15, 210], ["3월", 18, 260], ["4월", 22, 240], ["5월", 25, 300], ["6월", 30, 290], ["7월", 33, 340], ["8월", 36, 320], ["9월", 40, 380], ["10월", 45, 410], ["11월", 48, 390], ["12월", 55, 450]];
        const x = (v: number) => 36 + (v / 60) * 250, y = (v: number) => 140 - (v / 500) * 128;
        return `<div class="X" data-group><svg viewBox="0 0 300 160">${[0, 100, 200, 300, 400, 500].map((t) => `<line class="gl" x1="36" x2="290" y1="${y(t)}" y2="${y(t)}"/><text class="ax" x="32" y="${y(t) + 3}" text-anchor="end">${t}</text>`).join("")}${[0, 20, 40, 60].map((t) => `<text class="ax" x="${x(t)}" y="152" text-anchor="middle">${t}</text>`).join("")}<line x1="${x(8)}" y1="${y(175)}" x2="${x(57)}" y2="${y(455)}" stroke="#94a3b8" stroke-width="1.5" stroke-dasharray="5 4"/>${d.map(([m, a, b]) => `<circle class="pk" cx="${x(a).toFixed(1)}" cy="${y(b).toFixed(1)}" r="5" fill="${C1}" fill-opacity=".7" data-act="pick" data-text="${m} · 광고비 ${a} · 매출 ${b} (만 원, 가상)"/>`).join("")}<text class="ax" x="290" y="14" text-anchor="end">광고비가 늘면 매출도 느는 편</text></svg><p class="rd" data-show>점을 눌러 보세요</p><p class="lg">가로: 광고비 · 세로: 매출 (만 원)</p></div>`;
      })(),
      css: `${G}.X circle.on{fill:#0f172a;fill-opacity:1}`,
      result: "점들이 오른쪽 위로 몰려 올라가 광고비와 매출이 함께 늘어나는 것이 보이고, 점을 누르면 그 달의 값이 나옵니다.",
    },
  },
  {
    id: N(18), slug: "bubble-chart", cat: "chart", sub: "relation", ko: "점 크기로 세 번째 값을 더한 거품 그래프", en: "Bubble chart", type: "변형",
    tags: ["시장 비교", "상품 포트폴리오", "국가 비교"], keys: ["버블 차트", "거품 그래프", "세 변수", "크기 비교"],
    summary: "흩어진 점 그래프에서 점 크기를 세 번째 값(매출 규모 등)으로 키워, 세 가지를 한 그림에 담습니다.",
    problem: "상품마다 가격·만족도·판매량을 함께 보고 싶은데 그래프가 세 개로 나뉘어 있어요.",
    solve: "가격·만족도를 가로·세로로, 판매량을 거품 크기로 그리면 한 그림에서 셋을 함께 봅니다.",
    bad: "그래프 세 개를 오가며 비교",
    good: "가로·세로·크기로 셋을 한 그림에",
    tip: "거품 크기는 지름이 아니라 넓이가 값에 비례하게 하세요(지름으로 하면 큰 값이 부풀어 보입니다). 겹치면 반투명하게 합니다.",
    when: ["세 가지 숫자를 한 번에 견줄 때(항목 5~20개)"],
    avoid: ["정확한 크기 비교가 중요할 때(넓이는 눈으로 견주기 어렵습니다)"],
    how: ["거품을 눌러 값을 보세요"],
    req: ["가로는 가격, 세로는 만족도로 놓고 상품마다 거품을 그리되, 거품 넓이를 판매량에 비례하게 해 주세요(반지름 = √값)", "거품은 반투명하게 하고 큰 거품 안에 상품 이름을 적어 주세요", "오른쪽 아래에 ‘거품 크기 = 판매량’ 범례(작은·큰 거품 예시)를 두세요"],
    compare: [{ slug: "scatter-plot", diff: "흩어진 점은 두 값, 거품은 크기로 세 번째 값을 더합니다." }, { slug: "bubble-map", diff: "거품 지도는 위치가 지도 위 장소입니다." }],
    similar: ["scatter-plot", "bubble-map", "treemap"],
    wire: [[30, 50, 20, 20, "a"], [70, 20, 34, 34, "o"], [110, 50, 14, 14, "a"], [120, 16, 24, 24, "o"]],
    demo: {
      hint: "거품을 눌러 보세요.",
      html: (() => {
        const d: [string, number, number, number][] = [["의자", 3, 4.6, 360], ["텐트", 9, 4.2, 220], ["랜턴", 2, 4.0, 410], ["침낭", 6, 3.4, 120], ["코펠", 4, 3.8, 160]];
        const x = (v: number) => 40 + (v / 10) * 240, y = (v: number) => 140 - ((v - 3) / 2) * 125;
        return `<div class="X" data-group><svg viewBox="0 0 300 160">${[3, 3.5, 4, 4.5, 5].map((t) => `<line class="gl" x1="40" x2="290" y1="${y(t)}" y2="${y(t)}"/><text class="ax" x="36" y="${y(t) + 3}" text-anchor="end">★${t}</text>`).join("")}${[0, 5, 10].map((t) => `<text class="ax" x="${x(t)}" y="153" text-anchor="middle">${t}만 원</text>`).join("")}${d.map(([n, p, s, q], i) => { const r = Math.sqrt(q) * 1.15; return `<g class="pk" data-act="pick" data-text="${n} · ${p}만 원 · ★${s} · ${q}개 팔림 (가상)"><circle cx="${x(p)}" cy="${y(s).toFixed(1)}" r="${r.toFixed(1)}" fill="${[C1, C2, "#0f766e", "#a855f7", "#f97316"][i]}" fill-opacity=".45"/><text x="${x(p)}" y="${(y(s) + 3).toFixed(1)}" text-anchor="middle" font-size="9" font-weight="700" fill="#0f172a">${n}</text></g>`; }).join("")}</svg><p class="rd" data-show>거품을 눌러 보세요</p><p class="lg">가로: 가격 · 세로: 만족도 · 거품 크기(넓이): 판매량</p></div>`;
      })(),
      css: `${G}.X g.pk:hover circle,.X g.pk.on circle{fill-opacity:.8}.X g.pk{stroke:none!important}`,
      result: "랜턴은 싸고 많이 팔려 큰 거품이 왼쪽에, 텐트는 비싸고 덜 팔려 오른쪽에 있어 세 값이 한 그림에 보입니다.",
    },
  },
  {
    id: N(19), slug: "heatmap-chart", cat: "chart", sub: "relation", ko: "격자 칸을 색 진하기로 칠한 히트맵", en: "Heatmap", type: "변형",
    tags: ["요일·시간별 주문", "출석 기록", "활동 기록"], keys: ["히트맵", "열 지도", "색 격자", "잔디 그래프"],
    summary: "요일×시간처럼 두 기준으로 만든 격자 칸을 값만큼 진하게 칠해, 언제 몰리는지 무늬로 보여 줍니다.",
    problem: "주문이 언제 많이 들어오는지 알고 싶은데, 요일·시간별 숫자 168개는 읽을 엄두가 안 나요.",
    solve: "칸을 진하기로 칠하면 숫자를 읽지 않아도 ‘주말 저녁’이 진하게 뭉친 무늬로 보입니다.",
    bad: "숫자 168개 표",
    good: "진한 칸 덩어리 — 주말 저녁에 몰림",
    tip: "색은 한 색의 진하기로만, 범례(옅음~진함)를 꼭 붙이세요. 칸에 마우스를 올리면 정확한 숫자를 보여 줍니다.",
    when: ["두 기준(요일×시간, 월×일)의 많고 적음"],
    avoid: ["정확한 숫자를 비교해야 할 때(숫자를 남긴 조건 색칠 표로)"],
    how: ["칸에 마우스를 올려 보세요"],
    req: ["세로는 요일(월~일), 가로는 시간(9시~23시, 2시간 단위)으로 격자를 만들고 주문 수만큼 강조색 진하기로 칠해 주세요", "아래에 ‘적음 ▭▭▭▭ 많음’ 범례를 두세요", "칸에 마우스를 올리면 ‘토요일 19시 · 42건’을 보여 주세요"],
    compare: [{ slug: "conditional-format-cells", diff: "조건 색칠 표는 숫자를 남기고 칠하고, 히트맵은 색 무늬를 봅니다." }, { slug: "choropleth-map", diff: "색칠 지도는 칸 대신 지역을 칠합니다." }],
    similar: ["conditional-format-cells", "choropleth-map", "scatter-plot"],
    wire: [[20, 10, 16, 10, "f"], [38, 10, 16, 10, "o"], [56, 10, 16, 10, "a"], [20, 22, 16, 10, "o"], [38, 22, 16, 10, "a"], [56, 22, 16, 10, "a"], [20, 34, 16, 10, "f"], [38, 34, 16, 10, "o"], [56, 34, 16, 10, "f"]],
    demo: {
      hint: "칸에 마우스를 올려 보세요.",
      html: (() => {
        const days = ["월", "화", "수", "목", "금", "토", "일"], hrs = [9, 11, 13, 15, 17, 19, 21, 23];
        const val = (d: number, h: number) => { const base = [6, 10, 18, 12, 14, 30, 34, 16][h]; const wk = d >= 5 ? 1.35 : d === 4 ? 1.15 : 1; return Math.round(base * wk); };
        return `<div class="X"><div class="hm"><span></span>${hrs.map((h) => `<span class="h">${h}시</span>`).join("")}${days.map((d, i) => `<span class="d">${d}</span>${hrs.map((h, j) => { const v = val(i, j); return `<i style="--p:${Math.round((v / 46) * 100)}%" title="${d}요일 ${h}시 · ${v}건(가상)"></i>`; }).join("")}`).join("")}</div><p class="lg">적음 <b class="sc"></b> 많음</p></div>`;
      })(),
      css: `${G}.X .hm{display:grid;grid-template-columns:22px repeat(8,1fr);gap:2px;max-width:420px;margin:0 auto}.X .hm span{font-size:9px;color:#64748b;text-align:center}.X .hm .d{text-align:left;align-self:center}.X .hm i{aspect-ratio:1.6;border-radius:2px;background:color-mix(in srgb,var(--acc) var(--p),#f1f5f9)}.X .hm i:hover{outline:2px solid #0f172a}.X .lg{justify-content:center;align-items:center}.X .sc{display:inline-block;width:80px;height:8px;border-radius:4px;background:linear-gradient(90deg,#f1f5f9,var(--acc))}`,
      result: "금·토·일 저녁 칸이 진하게 뭉쳐 주문이 언제 몰리는지 숫자 없이 보이고, 칸에 올리면 정확한 건수가 나옵니다.",
      widths: false,
    },
  },
  // ── 흐름
  {
    id: N(20), slug: "funnel-chart", cat: "chart", sub: "flow", ko: "단계마다 줄어드는 사람 수를 보여 주는 깔때기 그래프", en: "Funnel chart", type: "기본",
    tags: ["구매 전환", "가입 단계", "채용 단계"], keys: ["퍼널", "깔때기 그래프", "전환율", "이탈률"],
    summary: "방문→상품 보기→장바구니→결제처럼 단계마다 남은 사람 수를 줄어드는 막대로 세우고, 단계 사이 전환율을 적습니다.",
    problem: "방문자는 많은데 결제가 적어요. 어느 단계에서 가장 많이 빠져나가는지 모르겠어요.",
    solve: "단계별로 남은 수와 넘어간 비율을 보여 주면 가장 크게 줄어드는 단계를 바로 찾습니다.",
    bad: "방문자 수와 결제 수만 — 어디서 빠지는지 모름",
    good: "단계마다 막대 + ‘장바구니→결제 32%’",
    tip: "가장 많이 빠지는 단계를 빨간색으로 짚어 주세요. 막대는 가운데 정렬하면 깔때기 모양이 됩니다.",
    when: ["순서가 있는 단계의 이탈을 볼 때"],
    avoid: ["단계 순서가 없는 항목(막대로)"],
    how: ["단계를 눌러 넘어간 비율을 보세요"],
    req: ["방문·상품 보기·장바구니·결제 네 단계를 가운데 정렬 가로 막대로 위에서 아래로 줄어들게 세우고, 막대 안에 사람 수를 적어 주세요", "단계 사이에 ‘→ 45%’처럼 다음 단계로 넘어간 비율을 적어 주세요", "넘어간 비율이 가장 낮은 단계는 빨간색으로 짚고 ‘여기서 가장 많이 빠져요’를 붙여 주세요"],
    compare: [{ slug: "sankey-diagram", diff: "흐름 띠 그래프는 갈래가 여럿인 흐름, 깔때기는 한 줄 단계입니다." }, { slug: "horizontal-bar-ranking", diff: "순위 막대는 크기 순, 깔때기는 단계 순입니다." }],
    similar: ["sankey-diagram", "stepper", "horizontal-bar-ranking"],
    wire: [[20, 8, 120, 14, "a"], [35, 26, 90, 14, "a"], [50, 44, 60, 14, "o"], [62, 62, 36, 14, "a"]],
    demo: {
      hint: "막대를 눌러 보세요.",
      html: `<div class="X" data-group>${[["방문", 10000, ""], ["상품 보기", 4500, "45%"], ["장바구니", 1800, "40%"], ["결제", 576, "32%"]].map(([n, v, r], i) => `${r ? `<div class="cv${r === "32%" ? " lo" : ""}">↓ ${r}${r === "32%" ? " · 여기서 가장 많이 빠져요" : ""}</div>` : ""}<button class="fb" style="width:${Math.max(((v as number) / 10000) * 100, 24)}%" data-act="pick" data-text="${n} ${(v as number).toLocaleString("ko-KR")}명 (방문의 ${(((v as number) / 10000) * 100).toFixed(1)}%)"><b>${n}</b> ${(v as number).toLocaleString("ko-KR")}명</button>`).join("")}<p class="rd" data-show>막대를 눌러 보세요</p></div>`,
      css: `${G}.X{display:flex;flex-direction:column;align-items:center}.X .fb{border:0;background:var(--acc);color:#fff;border-radius:4px;padding:8px 6px;font-size:12px;white-space:nowrap}.X .fb:nth-of-type(2){background:color-mix(in srgb,var(--acc) 82%,#fff)}.X .fb:nth-of-type(3){background:color-mix(in srgb,var(--acc) 66%,#fff)}.X .fb:nth-of-type(4){background:#dc2626}.X .fb.on{outline:2px solid #0f172a;outline-offset:1px}.X .cv{font-size:11px;color:#64748b;margin:3px 0;font-weight:700}.X .cv.lo{color:#dc2626}`,
      result: "단계마다 줄어드는 막대 사이에 넘어간 비율이 적혀 있고, 장바구니→결제(32%)가 빨갛게 짚혀 가장 많이 빠지는 곳이 보입니다.",
      widths: false,
    },
  },
  {
    id: N(21), slug: "sankey-diagram", cat: "chart", sub: "flow", ko: "어디서 어디로 얼마나 갔는지 띠 굵기로 보여 주는 흐름도", en: "Sankey diagram", type: "변형",
    tags: ["유입 경로", "예산 흐름", "에너지 흐름"], keys: ["생키 다이어그램", "흐름 띠", "유입 흐름", "플로우 차트"],
    summary: "왼쪽 출발점과 오른쪽 도착점을 띠로 잇고, 띠 굵기를 흐른 양에 맞춰 어디서 어디로 많이 갔는지 보여 줍니다.",
    problem: "검색·광고·SNS로 들어온 손님이 각각 가입·구매·이탈로 얼마나 갔는지 표로는 감이 안 와요.",
    solve: "굵기가 다른 띠로 이으면 ‘광고 → 이탈’이 굵다는 게 바로 보여 손볼 곳을 찾습니다.",
    bad: "출발×도착 숫자 표",
    good: "굵은 띠 = 많이 흐른 길",
    tip: "띠 색은 출발점 색을 따라가게 하세요. 출발·도착은 다섯 개 안쪽으로 묶어야 띠가 엉키지 않습니다.",
    when: ["여러 출발점에서 여러 도착점으로 나뉘는 흐름"],
    avoid: ["갈래가 너무 많을 때(띠가 엉켜 읽을 수 없습니다)"],
    how: ["띠에 마우스를 올려 보세요"],
    req: ["왼쪽에 유입 경로(검색·광고·SNS), 오른쪽에 결과(가입·구매·이탈) 막대를 세로로 세우고, 사이를 흐른 사람 수만큼 굵기의 곡선 띠로 이어 주세요", "띠 색은 출발점 색을 반투명으로 따르고, 마우스를 올린 띠만 진하게 해 주세요", "띠에 올리면 ‘광고 → 이탈 · 1,200명’을 보여 주세요"],
    compare: [{ slug: "funnel-chart", diff: "깔때기는 한 줄로 줄어드는 단계, 흐름도는 갈래가 나뉩니다." }, { slug: "stacked-bar-100", diff: "100% 막대는 각 출발점의 결과 비율만 보여 줍니다." }],
    similar: ["funnel-chart", "waterfall-chart", "stacked-bar-100"],
    wire: [[16, 10, 10, 24, "a"], [16, 38, 10, 20, "o"], [16, 62, 10, 18, "a"], [134, 10, 10, 18, "a"], [134, 32, 10, 20, "o"], [134, 56, 10, 26, "f"], [26, 20, 108, 8, "f"]],
    demo: {
      hint: "띠에 마우스를 올려 보세요.",
      html: (() => {
        // 출발(검색 40, 광고 35, SNS 25)·도착(가입 30, 구매 25, 이탈 45) — 단위: 백 명(가상)
        const L: [string, number, string][] = [["검색", 40, C1], ["광고", 35, C2], ["SNS", 25, "#0f766e"]];
        const R: [string, number][] = [["가입", 30], ["구매", 25], ["이탈", 45]];
        const F: [number, number, number][] = [[0, 0, 16], [0, 1, 14], [0, 2, 10], [1, 0, 6], [1, 1, 5], [1, 2, 24], [2, 0, 8], [2, 1, 6], [2, 2, 11]];
        const k = 1.25, gap = 8, top = 10;
        const ly: number[] = []; let acc = top; L.forEach(([, v]) => { ly.push(acc); acc += v * k + gap; });
        const ry: number[] = []; acc = top; R.forEach(([, v]) => { ry.push(acc); acc += v * k + gap; });
        const lo = L.map(() => 0), ro = R.map(() => 0);
        const bands = F.map(([a, b, v]) => { const y1 = ly[a] + lo[a], y2 = ry[b] + ro[b]; lo[a] += v * k; ro[b] += v * k; const h = v * k; return `<path class="bd" d="M70,${y1} C150,${y1} 150,${y2} 230,${y2} L230,${y2 + h} C150,${y2 + h} 150,${y1 + h} 70,${y1 + h} Z" fill="${L[a][2]}" fill-opacity=".3"><title>${L[a][0]} → ${R[b][0]} · ${v * 100}명(가상)</title></path>`; }).join("");
        return `<div class="X"><svg viewBox="0 0 300 160">${bands}${L.map(([n, v, c], i) => `<rect x="60" y="${ly[i]}" width="10" height="${v * k}" fill="${c}"/><text class="ax" x="54" y="${ly[i] + (v * k) / 2 + 3}" text-anchor="end">${n}</text>`).join("")}${R.map(([n, v], i) => `<rect x="230" y="${ry[i]}" width="10" height="${v * k}" fill="#475569"/><text class="ax" x="246" y="${ry[i] + (v * k) / 2 + 3}">${n}</text>`).join("")}</svg></div>`;
      })(),
      css: `${G}.X .bd{transition:fill-opacity .15s}.X .bd:hover{fill-opacity:.7}`,
      result: "광고에서 이탈로 가는 띠가 가장 굵어 광고 손님이 많이 빠져나간다는 것이 보이고, 띠에 올리면 그 길의 사람 수가 나옵니다.",
    },
  },
  {
    id: N(22), slug: "waterfall-chart", cat: "chart", sub: "flow", ko: "더하고 빼며 시작에서 끝까지 가는 폭포 그래프", en: "Waterfall chart", type: "변형",
    tags: ["손익 구조", "매출 증감 원인", "예산 변화"], keys: ["워터폴", "폭포 그래프", "증감 분석", "브리지 차트"],
    summary: "시작 금액 막대에서 출발해 늘린 것은 위로, 줄인 것은 아래로 떠 있는 막대를 이어 붙여 최종 금액까지 어떻게 왔는지 보여 줍니다.",
    problem: "매출 1,000만 원에서 순이익이 왜 180만 원밖에 안 남았는지 설명하기 어려워요.",
    solve: "매출에서 재료비·임대료·인건비를 차례로 빼는 막대를 이어 그리면 어디서 많이 빠졌는지 한눈에 보입니다.",
    bad: "‘매출 1,000 · 이익 180’ 두 숫자만",
    good: "매출 → −재료비 → −임대료 → … → 이익",
    tip: "늘어남은 초록, 줄어듦은 빨강, 시작·끝은 진한 회색으로. 막대 사이를 가는 선으로 이어 계단처럼 보이게 하세요.",
    when: ["시작에서 끝까지 무엇이 더하고 뺐는지 설명할 때"],
    avoid: ["항목끼리 크기만 견줄 때(막대로)"],
    how: ["막대에 마우스를 올려 보세요"],
    req: ["매출(시작)·재료비·임대료·인건비·기타·순이익(끝) 순서로 막대를 세우고, 빼는 항목은 앞 막대 끝에서 아래로 떠 있게 그려 주세요", "시작·끝은 진한 회색, 늘어남은 초록, 줄어듦은 빨강으로 칠하고 막대 위에 ‘−350’처럼 값을 적어 주세요", "막대 끝끼리 가는 점선으로 이어 계단 모양으로 해 주세요"],
    compare: [{ slug: "bar-chart", diff: "막대그래프는 크기 비교, 폭포는 더하고 빼는 흐름입니다." }, { slug: "receipt-summary-card", diff: "주문 요약 카드는 같은 계산을 글로 보여 줍니다." }],
    similar: ["bar-chart", "receipt-summary-card", "sankey-diagram"],
    wire: [[16, 10, 18, 80, "f"], [40, 10, 18, 28, "a"], [64, 38, 18, 20, "a"], [88, 58, 18, 14, "a"], [112, 72, 18, 4, "a"], [136, 76, 18, 14, "f"]],
    demo: {
      hint: "막대에 마우스를 올려 보세요.",
      html: (() => {
        const st: [string, number, "s" | "m" | "e"][] = [["매출", 1000, "s"], ["재료비", -350, "m"], ["임대료", -250, "m"], ["인건비", -170, "m"], ["기타", -50, "m"], ["순이익", 180, "e"]];
        const y = (v: number) => 140 - (v / 1000) * 125; let run = 0;
        return `<div class="X"><svg viewBox="0 0 300 165">${grid(125, 1000, 250, 34, 290, 15)}${st.map(([n, v, t], i) => { const x = 42 + i * 41; let a: number, b: number; if (t === "s") { a = 0; b = v; run = v; } else if (t === "e") { a = 0; b = run; } else { a = run + v; b = run; run = run + v; } const c = t === "m" ? (v < 0 ? "#dc2626" : "#16a34a") : "#334155"; const line = i < st.length - 1 ? `<line x1="${x + 28}" x2="${x + 41}" y1="${y(t === "m" ? a : b)}" y2="${y(t === "m" ? a : b)}" stroke="#94a3b8" stroke-dasharray="2 2"/>` : ""; return `<rect x="${x}" y="${y(Math.max(a, b))}" width="28" height="${Math.abs(y(a) - y(b))}" fill="${c}" rx="2"><title>${n} ${v > 0 && t === "m" ? "+" : ""}${v}만 원(가상)</title></rect><text class="ax" x="${x + 14}" y="${y(Math.max(a, b)) - 3}" text-anchor="middle" style="font-weight:700">${t === "m" ? v : b}</text>${line}<text class="ax" x="${x + 14}" y="155" text-anchor="middle">${n}</text>`; }).join("")}</svg></div>`;
      })(),
      css: `${G}.X rect:hover{filter:brightness(1.2)}`,
      result: "매출 1,000에서 빨간 막대들이 계단처럼 내려가 순이익 180에 닿고, 재료비(−350)에서 가장 많이 빠진 것이 보입니다.",
    },
  },
  // ── 지도
  {
    id: N(23), slug: "choropleth-map", cat: "chart", sub: "map", ko: "지역을 값만큼 진하게 칠한 색칠 지도", en: "Choropleth map", type: "기본",
    tags: ["지역별 매출", "지역별 회원", "선거 결과"], keys: ["코로플레스", "단계 구분도", "색칠 지도", "지역 히트맵"],
    summary: "지도 위 지역마다 값의 크기만큼 색을 진하게 칠해, 어느 지역이 높고 낮은지 지도 모양 그대로 보여 줍니다.",
    problem: "지역별 회원 수를 표로 보니 어느 쪽 지역에 회원이 몰려 있는지 위치 감이 안 와요.",
    solve: "지도에 칠하면 ‘서쪽 해안에 몰림’처럼 위치와 많고 적음을 함께 봅니다.",
    bad: "지역 이름과 숫자 표",
    good: "지도 위 진한 지역 — 위치까지 보임",
    tip: "인구가 많은 곳이 늘 진해지지 않게 ‘인구 1만 명당’처럼 비율로 칠하세요. 색은 한 색의 진하기 4~5단계로, 범례를 꼭 붙입니다.",
    when: ["지역별 값과 위치 관계를 함께 볼 때"],
    avoid: ["작은 지역이 중요한데 지도에서 너무 작게 보일 때(타일 지도로)"],
    how: ["지역을 눌러 값을 보세요"],
    req: ["지역 경계 지도 위에 지역마다 값(1만 명당 회원 수)을 5단계 진하기로 칠해 주세요", "아래에 5단계 범례(‘0–20 · 20–40 · … ’)를 붙여 주세요", "지역을 누르거나 올리면 ‘서해구 · 1만 명당 82명’을 보여 주세요"],
    compare: [{ slug: "tile-grid-map", diff: "타일 지도는 지역을 같은 크기 네모로 바꿔 작은 지역도 잘 보입니다." }, { slug: "bubble-map", diff: "거품 지도는 칠하지 않고 거품 크기로 값을 보입니다." }],
    similar: ["tile-grid-map", "bubble-map", "heatmap-chart"],
    wire: [[20, 14, 50, 36, "a"], [70, 10, 50, 30, "o"], [30, 50, 40, 36, "f"], [70, 40, 60, 44, "a"]],
    demo: {
      hint: "지역을 눌러 보세요(가상 섬).",
      html: (() => {
        const reg: [string, string, number][] = [["서해구", "M30,40 L95,20 L110,70 L60,95 L25,80 Z", 82], ["북산구", "M95,20 L190,15 L180,60 L110,70 Z", 45], ["동강구", "M190,15 L265,35 L270,95 L200,100 L180,60 Z", 28], ["남들구", "M60,95 L110,70 L180,60 L200,100 L170,140 L80,135 Z", 61], ["바닷구", "M200,100 L270,95 L255,140 L170,140 Z", 12]];
        const shade = (v: number) => Math.min(100, Math.round((Math.floor(v / 20) + 1) * 20));
        return `<div class="X" data-group><svg viewBox="0 0 300 160">${reg.map(([n, d, v]) => `<path class="pk" d="${d}" fill="color-mix(in srgb, var(--acc) ${shade(v)}%, #f8fafc)" stroke="#fff" stroke-width="2" data-act="pick" data-text="${n} · 1만 명당 ${v}명 (가상)"><title>${n} ${v}</title></path>`).join("")}${reg.map(([n, d]) => { const nums = d.match(/[\d.]+/g)!.map(Number); const xs = nums.filter((_, i) => i % 2 === 0), ys = nums.filter((_, i) => i % 2 === 1); return `<text x="${(xs.reduce((a, b) => a + b) / xs.length).toFixed(0)}" y="${(ys.reduce((a, b) => a + b) / ys.length + 3).toFixed(0)}" text-anchor="middle" font-size="9" font-weight="700" fill="#0f172a" pointer-events="none">${n}</text>`; }).join("")}</svg><p class="rd" data-show>지역을 눌러 보세요</p><p class="lg">${[0, 20, 40, 60, 80].map((t) => `<span><i style="background:color-mix(in srgb,var(--acc) ${t + 20}%,#f8fafc)"></i>${t}–${t + 20}</span>`).join("")} (1만 명당 회원)</p></div>`;
      })(),
      css: `${G}.X path.pk.on{stroke:#0f172a;stroke-width:2.5}`,
      result: "서해구가 가장 진하고 바닷구가 가장 옅어 서쪽에 회원이 몰린 것이 지도 위에서 보이며, 지역을 누르면 값이 나옵니다.",
      widths: false,
    },
  },
  {
    id: N(24), slug: "bubble-map", cat: "chart", sub: "map", ko: "지도 위에 값만큼 큰 거품을 얹은 거품 지도", en: "Bubble map", type: "변형",
    tags: ["매장별 매출", "도시별 방문자", "사건 발생 수"], keys: ["버블 맵", "거품 지도", "점 지도", "비례 기호 지도"],
    summary: "지도 위 장소마다 값의 크기만큼 거품을 얹어, 어디에 얼마나 있는지 위치와 양을 함께 보여 줍니다.",
    problem: "매장 다섯 곳의 매출을 지역 전체 색으로 칠하니 매장이 정확히 어디인지 안 보여요.",
    solve: "매장 자리에 거품을 얹으면 정확한 위치와 매출 크기를 함께 봅니다.",
    bad: "지역 전체를 칠함 — 매장 위치를 모름",
    good: "매장 자리에 크기가 다른 거품",
    tip: "거품 넓이가 값에 비례하게(반지름=√값). 반투명하게 해서 겹친 곳도 보이게 하고, 큰 거품부터 그려 작은 거품이 가려지지 않게 하세요.",
    when: ["특정 지점(매장·도시)의 값과 위치"],
    avoid: ["지역 전체의 비율이 중요할 때(색칠 지도로)"],
    how: ["거품을 눌러 값을 보세요"],
    req: ["옅은 회색 지도 위 매장 자리에 매출만큼 거품(넓이 비례)을 반투명 강조색으로 얹어 주세요", "큰 거품부터 그려 작은 거품이 위에 오게 하고, 오른쪽 아래에 크기 범례(100·300·500만 원)를 두세요", "거품을 누르면 ‘해변점 · 520만 원’을 보여 주세요"],
    compare: [{ slug: "choropleth-map", diff: "색칠 지도는 지역 전체를, 거품 지도는 지점을 보여 줍니다." }, { slug: "bubble-chart", diff: "거품 그래프의 위치는 숫자, 거품 지도의 위치는 장소입니다." }],
    similar: ["choropleth-map", "bubble-chart", "map-location-card"],
    wire: [[10, 10, 140, 80, "f"], [40, 30, 24, 24, "a"], [96, 20, 14, 14, "o"], [110, 56, 30, 30, "a"]],
    demo: {
      hint: "거품을 눌러 보세요(가상 섬).",
      html: (() => {
        const st: [string, number, number, number][] = [["해변점", 230, 115, 520], ["중앙점", 140, 75, 380], ["항구점", 55, 60, 260], ["언덕점", 195, 40, 120], ["숲길점", 100, 120, 90]];
        const s = st.slice().sort((a, b) => b[3] - a[3]);
        return `<div class="X" data-group><svg viewBox="0 0 300 160"><path d="M30,40 L95,20 L190,15 L265,35 L270,95 L255,140 L170,140 L80,135 L25,80 Z" fill="#f1f5f9" stroke="#cbd5e1" stroke-width="1.5"/>${s.map(([n, x, y, v]) => `<circle class="pk" cx="${x}" cy="${y}" r="${(Math.sqrt(v) * 1.1).toFixed(1)}" fill="${C1}" fill-opacity=".45" stroke="${C1}" data-act="pick" data-text="${n} · ${v}만 원 (가상)"/><circle cx="${x}" cy="${y}" r="1.8" fill="#0f172a" pointer-events="none"/>`).join("")}${[100, 500].map((v, i) => `<circle cx="${280 - i * 0}" cy="${150 - Math.sqrt(v) * 1.1}" r="${(Math.sqrt(v) * 1.1).toFixed(1)}" fill="none" stroke="#94a3b8" stroke-dasharray="2 2"/><text class="ax" x="${254}" y="${152 - Math.sqrt(v) * 2.2}" text-anchor="end">${v}만</text>`).join("")}</svg><p class="rd" data-show>거품을 눌러 보세요</p></div>`;
      })(),
      css: `${G}.X circle.pk.on{fill-opacity:.8}`,
      result: "매장 자리마다 매출만큼 거품이 얹혀 해변점이 가장 크게 보이고, 거품을 누르면 매장 이름과 매출이 나옵니다.",
      widths: false,
    },
  },
  {
    id: N(25), slug: "tile-grid-map", cat: "chart", sub: "map", ko: "지역을 같은 크기 네모로 바꾼 타일 지도", en: "Tile grid map", type: "변형",
    tags: ["시도별 비교", "지역별 지표", "선거 지도"], keys: ["타일 지도", "격자 지도", "카토그램", "칸 지도"],
    summary: "지역을 실제 모양 대신 같은 크기 네모로 바꾸고 대략의 위치에 늘어놓아, 작은 지역도 큰 지역과 똑같이 잘 보이게 합니다.",
    problem: "실제 지도로 칠하니 땅이 넓은 지역만 눈에 띄고, 사람이 많은 작은 도시는 점처럼 보여요.",
    solve: "모든 지역을 같은 크기 네모로 바꾸면 땅 넓이에 휘둘리지 않고 값만 공평하게 봅니다.",
    bad: "실제 지도 — 넓은 땅만 눈에 띔",
    good: "같은 크기 네모 — 모든 지역이 공평",
    tip: "네모 배치는 실제 위치와 대략 맞춰 익숙하게. 네모 안에 지역 이름 줄임말과 값을 적으세요.",
    when: ["시도처럼 크기가 아주 다른 지역들을 공평하게 견줄 때"],
    avoid: ["정확한 경계나 거리가 중요할 때"],
    how: ["‘회원 수 · 증가율’을 바꿔 보세요"],
    req: ["시도 17곳을 같은 크기 네모로 바꿔 실제 위치와 비슷하게 격자에 놓아 주세요", "네모를 값의 5단계 진하기로 칠하고 안에 줄임 이름(서울·부산…)과 값을 적어 주세요", "위에 ‘회원 수 · 증가율’ 단추로 칠하는 값을 바꾸게 해 주세요"],
    compare: [{ slug: "choropleth-map", diff: "색칠 지도는 실제 모양, 타일 지도는 같은 크기 네모입니다." }, { slug: "heatmap-chart", diff: "히트맵은 두 기준 격자, 타일 지도는 위치를 흉내 낸 격자입니다." }],
    similar: ["choropleth-map", "heatmap-chart", "bubble-map"],
    wire: [[60, 10, 18, 18, "a"], [80, 10, 18, 18, "o"], [40, 30, 18, 18, "o"], [60, 30, 18, 18, "a"], [80, 30, 18, 18, "f"], [100, 30, 18, 18, "o"], [60, 50, 18, 18, "o"], [80, 50, 18, 18, "a"], [70, 74, 18, 18, "f"]],
    demo: {
      hint: "‘회원 수 · 증가율’을 바꿔 보세요.",
      html: (() => {
        const T: [string, number, number, number, number][] = [["인천", 0, 1, 52, 4], ["서울", 1, 1, 95, 2], ["경기", 2, 1, 88, 9], ["강원", 3, 1, 18, 3], ["충남", 0, 2, 30, 6], ["세종", 1, 2, 12, 12], ["대전", 2, 2, 35, 5], ["충북", 3, 2, 22, 4], ["전북", 0, 3, 20, 2], ["대구", 2, 3, 44, 3], ["경북", 3, 3, 26, 1], ["광주", 0, 4, 33, 6], ["전남", 1, 4, 16, 2], ["울산", 3, 4, 29, 4], ["부산", 2, 4, 61, 3], ["경남", 1, 5, 40, 5], ["제주", 0, 6, 14, 8]];
        return `<div class="X"><div class="sw" data-group><button class="on" data-act="pick" data-text="">회원 수</button><button data-act="pick" data-text="">증가율</button></div><div class="tg">${T.map(([n, c, r, a, b]) => `<div style="grid-column:${c + 1};grid-row:${r + 1};--a:${Math.round((a / 95) * 100)}%;--b:${Math.round((b / 12) * 100)}%"><b>${n}</b><span class="va">${a}만</span><span class="vb">${b}%</span></div>`).join("")}</div><p class="lg">옅음=낮음 · 진함=높음 (가상)</p></div>`;
      })(),
      css: `${G}.X .sw{display:flex;gap:4px;margin-bottom:8px}.X .sw button{border:1.5px solid #cbd5e1;background:#fff;border-radius:999px;padding:3px 10px;font-weight:600;font-size:11px}.X .sw .on{border-color:var(--acc);color:var(--acc)}.X .tg{display:grid;grid-template-columns:repeat(4,46px);grid-auto-rows:34px;gap:3px;justify-content:center}.X .tg div{border-radius:4px;background:color-mix(in srgb,var(--acc) var(--a),#f1f5f9);display:flex;flex-direction:column;align-items:center;justify-content:center;font-size:9px;line-height:1.15;color:#0f172a}.X .tg b{font-size:10px}.X .vb,.X:has(.sw button:last-child.on) .va{display:none}.X:has(.sw button:last-child.on) .vb{display:inline}.X:has(.sw button:last-child.on) .tg div{background:color-mix(in srgb,#f59e0b var(--b),#fff7ed)}`,
      result: "시도가 같은 크기 네모로 대략의 위치에 놓여 작은 세종·울산도 잘 보이고, ‘증가율’로 바꾸면 세종이 가장 진해집니다.",
      widths: false,
    },
  },
];
