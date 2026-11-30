"use client";
// S3 업종 트리맵 — 합성 미리보기 public/index.html·app.mjs를 그대로 옮긴 화면.
// 계산은 공용 src/lib/dashboard.mjs(buildTreemapView)·src/data/synthetic.mjs를 그대로 쓰고, 여기는 그리기만 한다.
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { buildTreemapView } from "@/lib/dashboard.mjs";
import { syntheticMarket } from "@/data/synthetic.mjs";
import "./treemap.css";

type Days = Parameters<typeof buildTreemapView>[0]["days"];
type Day = Days extends Map<string, infer D> ? D : never;

/** synthetic.mjs는 타입이 Map<string, object>로만 추론돼(TS2322) 모양을 실제로 확인해 좁힌다(DraftsView와 같은 방식). 합성 자료는 모두 통과한다. */
function isDay(value: object): value is Day {
  return "date" in value && typeof value.date === "string"
    && "source" in value && typeof value.source === "string"
    && "sectors" in value && Array.isArray(value.sectors)
    && value.sectors.every((s: unknown) => typeof s === "object" && s !== null
      && "code" in s && typeof s.code === "string" && "name" in s && typeof s.name === "string"
      && "weight" in s && typeof s.weight === "number" && "changePct" in s && typeof s.changePct === "number");
}

function typedDays(days: Map<string, object>): Days {
  const out: Days = new Map();
  for (const [date, day] of days) if (isDay(day)) out.set(date, day);
  return out;
}

// 합성 자료: 11월 전체 + 12월 초. 11-20은 「수집 실패」처럼 비워 빈 상태를 확인할 수 있게 한다(원본과 같은 인수).
const MARKET = syntheticMarket({ from: "2026-11-01", to: "2026-12-04", missing: ["2026-11-20"] });
const DATA = { KR: typedDays(MARKET.KR), US: typedDays(MARKET.US) };

type Market = "KR" | "US";
type View = ReturnType<typeof buildTreemapView>;
type Tip = { text: string; left: number; top: number } | null;

/** 말풍선 왼쪽 위치를 패널 안쪽으로 제한한다(맥미니 검수 P2: 좁은 화면 끝 칸에서 말풍선이 화면 밖으로 나감).
 *  기준점(칸 가운데)에 말풍선 가운데를 맞추되, 왼쪽 끝은 margin 이상, 오른쪽 끝은 패널 폭 − margin 이하가 되게 한다.
 *  tipWidth는 실제로 잰 말풍선 폭(CSS max-width로 패널 폭 − 8px를 넘지 않음). */
export function clampTipLeft(anchor: number, tipWidth: number, panelClientWidth: number, margin = 4) {
  return Math.max(margin, Math.min(anchor - tipWidth / 2, panelClientWidth - tipWidth - margin));
}

/** 패널 폭을 다시 쟀을 때 말풍선을 닫아야 하는지(v3, Master 승인 msg_ba15fb180e8f).
 *  실제로 폭이 바뀐 경우만 닫는다 — 처음 잴 때(이전 0)나 폭이 같은 resize 이벤트에서는 이미 열린(포커스) 말풍선을 그대로 둔다.
 *  원본 미리보기도 창 크기가 바뀌면 다시 그리며 말풍선을 숨겼다. */
export function widthChanged(prevWidth: number, nextWidth: number) {
  return prevWidth > 0 && nextWidth !== prevWidth;
}

/** 원본과 같은 크기 공식: 폭 = max(300, 패널 폭 − 16), 높이 = max(300, min(640, 폭 × 0.58)) */
export function treemapSize(panelClientWidth: number) {
  const width = Math.max(300, Math.round(panelClientWidth - 16));
  const height = Math.round(Math.max(300, Math.min(640, width * 0.58)));
  return { width, height };
}

export function buildView(market: Market, date: string, panelClientWidth: number) {
  const { width, height } = treemapSize(panelClientWidth);
  return { view: buildTreemapView({ market, requestedDate: date, days: DATA[market], width, height }), width, height };
}

/** 상태 줄(기준일 안내 + 상승·하락·보합 개수) */
export function StatusLine({ view }: { view: View }) {
  return (
    <div className="status" aria-live="polite">
      <span className="msg" data-status={view.base.status}>{view.base.message}</span>
      <span className="counts">
        {view.isEmpty ? null : (
          <>상승 <span className="u">{view.summary.up}</span> · 하락 <span className="d">{view.summary.down}</span> · 보합 {view.summary.flat} / {view.summary.total}개 {view.title}</>
        )}
      </span>
    </div>
  );
}

/** 패널 안쪽: 빈 상태 · 표 · 트리맵(SVG) 중 하나 */
export function PanelContent({ view, width, height, table, panelClientWidth, tip, setTip }: {
  view: View; width: number; height: number; table: boolean; panelClientWidth: number; tip: Tip; setTip: (t: Tip) => void;
}) {
  // 말풍선이 뜬 직후(그리기 전) 실제 폭을 재서 왼쪽 위치를 패널 안으로 고친다.
  const tipRef = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const el = tipRef.current;
    if (!el || !tip) return;
    // v4: 위치 계산 순간의 실제 패널 폭을 쓴다 — 말풍선이 뜨며 세로 스크롤바가 생겨 패널이 줄어드는 경계(화면 높이 800, 286 → 271)에서도 패널 안에 들게.
    const actualPanelWidth = el.parentElement?.clientWidth ?? panelClientWidth;
    el.style.left = `${clampTipLeft(tip.left, el.offsetWidth, actualPanelWidth)}px`;
  }, [tip, panelClientWidth]);
  if (view.isEmpty) {
    return (
      <div className="empty">
        <p>{view.base.message}</p>
        <p>다른 날짜를 골라 보세요. 자료가 없는 날에 다른 날 자료를 대신 보여 주지 않습니다.</p>
      </div>
    );
  }
  if (table) {
    return (
      <table>
        <caption className="sr">{`${view.title} 등락 표 (${view.base.message})`}</caption>
        <thead><tr><th scope="col">업종</th><th scope="col" className="num">등락률</th><th scope="col" className="num">비중</th></tr></thead>
        <tbody>
          {view.rows.map((r) => (
            <tr key={r.name}><td>{r.name}</td><td className={`num ${r.direction}`}>{r.changeText}</td><td className="num">{`${r.sharePct.toFixed(1)}%`}</td></tr>
          ))}
        </tbody>
      </table>
    );
  }
  const k = panelClientWidth / width;
  return (
    <>
      <svg viewBox={`0 0 ${width} ${height}`} role="list" aria-label={`${view.title} 트리맵, ${view.base.message}`}>
        {view.tiles.map((t) => {
          const size = Math.max(12, Math.min(22, Math.min(t.w / 7, t.h / 3.2)));
          const cx = t.x + t.w / 2;
          const cy = t.y + t.h / 2;
          const show = () => setTip({ text: `${t.name}  ${t.changeText}  · 비중 ${t.sharePct.toFixed(1)}%`, left: 8 + cx * k, top: 8 + t.y * k });
          const hide = () => setTip(null);
          return (
            <g key={t.name} className="tile" role="listitem" tabIndex={0} aria-label={t.ariaLabel} onMouseEnter={show} onFocus={show} onMouseLeave={hide} onBlur={hide}>
              <rect x={t.x} y={t.y} width={Math.max(0, t.w)} height={Math.max(0, t.h)} fill={t.fill} rx={4} />
              {t.showLabel ? (
                <>
                  <text x={cx} y={cy - size * 0.2} textAnchor="middle" fill={t.textColor} fontSize={size}>{t.name}</text>
                  <text x={cx} y={cy + size * 1.05} textAnchor="middle" fill={t.textColor} fontSize={size * 0.85}>{t.changeText}</text>
                </>
              ) : null}
            </g>
          );
        })}
      </svg>
      <div ref={tipRef} className="tip" hidden={!tip} style={tip ? { left: `${tip.left}px`, top: `${tip.top}px` } : undefined}>{tip?.text}</div>
    </>
  );
}

export function TreemapView() {
  const [market, setMarket] = useState<Market>("KR");
  const [date, setDate] = useState("2026-11-27");
  const [table, setTable] = useState(false);
  const [panelWidth, setPanelWidth] = useState(0); // 0 = 아직 재지 않음(서버 렌더와 첫 화면을 맞추려고 그 전에는 패널을 비워 둔다)
  const [tip, setTip] = useState<Tip>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  // v4: 「마지막 폭」은 화면을 다 그린 뒤(레이아웃 안정 후) 잰 값만 쓴다(useLayoutEffect).
  // v3은 resize 직후(옛 배치를 늘려 그려 세로 스크롤바가 잠깐 생긴 상태)에 잰 값을 저장해, 다시 그려 스크롤바가 사라진 뒤
  // 폭이 같은 이벤트에서 「바뀜」으로 잘못 판단하고 말풍선을 닫았다(맥미니 재현, 시험 페이지에서 화면 높이 800~1100 재현: 867 → 882).
  const lastWidthRef = useRef(0); // 레이아웃 안정 후 패널 폭(말풍선 닫기 판단 기준)
  const settleRef = useRef(false); // 폭을 바꾼 뒤 한 번만 실제 폭에 맞춰 정리할지

  useLayoutEffect(() => {
    if (panelWidth === 0) return; // 아직 첫 측정 전(패널이 비어 있음) — 기준으로 삼지 않는다
    const actual = panelRef.current?.clientWidth ?? 0;
    lastWidthRef.current = actual;
    if (settleRef.current) {
      settleRef.current = false; // 한 번만 — 스크롤바가 생겼다 없어지며 오가는 반복을 막는다
      if (actual > 0 && actual !== panelWidth) setPanelWidth(actual);
    }
  });

  useEffect(() => {
    const measure = () => {
      const next = panelRef.current?.clientWidth ?? 0;
      const prev = lastWidthRef.current;
      if (prev > 0 && next === prev) return; // 같은 폭: 아무것도 바꾸지 않는다(열린 포커스 말풍선 유지)
      // 폭이 실제로 바뀌면 예전 배치 기준의 말풍선을 닫는다(다시 마우스·포커스가 들어오면 새 배치로 뜬다).
      if (widthChanged(prev, next)) setTip(null);
      settleRef.current = true;
      setPanelWidth(next);
    };
    measure();
    let timer: ReturnType<typeof setTimeout> | undefined;
    const onResize = () => { clearTimeout(timer); timer = setTimeout(measure, 120); };
    addEventListener("resize", onResize);
    return () => { clearTimeout(timer); removeEventListener("resize", onResize); };
  }, []);

  const measured = panelWidth > 0;
  const built = measured ? buildView(market, date, panelWidth) : null;

  return (
    <div className="treemap-screen">
      <header>
        <h1>주식 시황 트리맵 <small className="sub">S3 미리보기</small></h1>
        <div className="controls">
          <div className="tabs" role="tablist" aria-label="시장 고르기">
            {(["KR", "US"] as const).map((m) => (
              <button key={m} type="button" role="tab" id={`tab-${m}`} aria-selected={market === m} onClick={() => { setMarket(m); setTip(null); }}>
                {m === "KR" ? "국내 업종" : "미국 섹터"}
              </button>
            ))}
          </div>
          <label>기준일 <input type="date" min="2026-10-01" max="2026-12-31" value={date} onChange={(e) => { if (e.target.value) { setDate(e.target.value); setTip(null); } }} /></label>
          <button type="button" className="ghost" aria-pressed={table} onClick={() => { setTable((v) => !v); setTip(null); }}>{table ? "트리맵으로 보기" : "표로 보기"}</button>
        </div>
      </header>

      <p className="banner" role="note">⚠ 합성 데이터입니다. 실제 시세가 아니며 투자 판단 정보가 아닙니다.</p>

      {built ? <StatusLine view={built.view} /> : <div className="status" aria-live="polite" />}

      <div className="panel" ref={panelRef} role="tabpanel" aria-labelledby={`tab-${market}`}>
        {built ? <PanelContent view={built.view} width={built.width} height={built.height} table={table} panelClientWidth={panelWidth} tip={tip} setTip={setTip} /> : null}
      </div>

      <footer>
        색은 등락률(빨강 상승 · 파랑 하락 · 회색 보합, ±3% 이상이 가장 진함), 칸 크기는 시가총액 비중입니다. 기호 ▲▼—와 부호로도 구분합니다.
        칸은 Tab 키로 차례로 이동하며 이름·등락·비중을 읽습니다. 장 마감 뒤 하루 한 번 갱신하는 구조(예정)이며 실시간이 아닙니다.
      </footer>
    </div>
  );
}
