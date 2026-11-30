"use client";
// S1 관심종목 조건 검색 — 합성 미리보기 public/radar.html·radar.mjs를 그대로 옮긴 화면(D10: 이름 「레이더」→「검색」, 주소 /screener).
// 계산 모듈 이름(radar.mjs·buildRadarView)은 회원에게 보이지 않아 그대로 둔다.
// 계산은 공용 src/lib/radar.mjs(buildRadarView)·src/data/syntheticWatchlist.mjs를 그대로 쓰고, 여기는 그리기만 한다.
import { useState } from "react";
import { buildRadarView } from "@/lib/radar.mjs";
import { SYNTHETIC_WATCHLIST, syntheticWatchSeries } from "@/data/syntheticWatchlist.mjs";
import "./screener.css";

const SERIES = syntheticWatchSeries();

type View = ReturnType<typeof buildRadarView>;

export function buildView(date: string) {
  // 읽기 전용(Object.freeze) 목록을 그대로 넘기면 buildRadarView의 일반 배열 인수와 타입이 맞지 않아(TS4104) 사본을 넘긴다. 내용은 같다.
  return buildRadarView({ watchlist: [...SYNTHETIC_WATCHLIST], seriesByCode: SERIES, requestedDate: date });
}

/** 「11/27」처럼 짧은 날짜(원본 shortDate와 같음) */
export function shortDate(d: string) {
  return `${Number(d.slice(5, 7))}/${Number(d.slice(8, 10))}`;
}

/** 상태 줄(기준일 안내 + 관심종목·충족 개수·합성 표시) */
export function ScreenerStatus({ view }: { view: View }) {
  return (
    <div className="status" aria-live="polite">
      <span className="msg" data-status={view.base.status}>{view.base.message}</span>
      <span className="counts">{view.isEmpty ? "" : `관심종목 ${view.summary.stocks}개 중 조건 충족 ${view.summary.withHits}개 · ${view.sourceNote}`}</span>
    </div>
  );
}

/** 카드 목록(빈 상태 두 가지 포함) */
export function ScreenerList({ view, onlyHits }: { view: View; onlyHits: boolean }) {
  if (view.isEmpty) {
    return <div className="empty"><p>{view.emptyReason}</p></div>;
  }
  const cards = onlyHits ? view.cards.filter((c) => c.metCount > 0) : view.cards;
  if (!cards.length) {
    return <div className="empty"><p>이 날짜에 조건을 충족한 관심종목이 없습니다.</p></div>;
  }
  return (
    <ul className="grid" aria-label="관심종목 카드">
      {cards.map((c) => (
        <li key={c.code} className="card" aria-label={`${c.name} ${c.code}, ${c.statusText}`}>
          <h2>{c.name} <span className="code">{`${c.code} · 합성`}</span></h2>
          <div className="price"><strong>{c.closeText}</strong><span className={c.direction}>{c.changeText}</span></div>
          {c.status !== "ok" ? (
            <p className="nodata">{c.statusText}</p>
          ) : (
            <>
              <div className="score">{c.statusText}</div>
              <ul className="conds">
                {c.conditions.map((k) => {
                  const hits = (c.hits as Record<string, string[] | undefined>)[k.id];
                  return (
                    <li key={k.id} className="cond" data-status={k.status}>
                      <div className="top"><span>{k.name}</span><span className="badge">{k.statusText}</span></div>
                      <div className="obs">{k.observedText}</div>
                      {hits ? <div className="hits">{`최근 ${view.lookback}거래일 발생: ${hits.length ? hits.map(shortDate).join(", ") : "없음"}`}</div> : null}
                      <details><summary>조건식 보기</summary>{k.formula}</details>
                    </li>
                  );
                })}
              </ul>
            </>
          )}
        </li>
      ))}
    </ul>
  );
}

export function ScreenerView() {
  const [date, setDate] = useState("2026-11-27");
  const [onlyHits, setOnlyHits] = useState(false);
  const view = buildView(date);

  return (
    <div className="screener-screen">
      <header>
        <h1>관심종목 조건 검색 <small className="sub">S1 미리보기</small></h1>
        <div className="controls">
          <label>기준일 <input type="date" min="2026-08-01" max="2026-12-31" value={date} onChange={(e) => { if (e.target.value) setDate(e.target.value); }} /></label>
          <label><input type="checkbox" checked={onlyHits} onChange={(e) => setOnlyHits(e.target.checked)} /> 충족 있는 종목만</label>
        </div>
      </header>

      <p className="banner" role="note">⚠ 합성 데이터입니다. 실제 종목·시세가 아니며 매수·매도 판단 정보가 아닙니다. 조건 충족은 계산 결과(사실)만 뜻합니다.</p>

      <ScreenerStatus view={view} />

      <ScreenerList view={view} onlyHits={onlyHits} />

      <footer>
        상태: <b>충족</b> · <b>미충족</b> · <b>자료 부족</b>(필요한 거래일이 모자라거나 빈값이 있어 계산하지 않음) · <b>미연결</b>(최근 공시는 회원 본인 OpenDART 키 연결 뒤 계산 예정). 점수는 지금 계산하는 조건 4개 중 충족한 수이며, 미연결 조건은 점수에 넣지 않습니다. 외국인·기관 순매수 조건은 쓸 수 있는 공식 출처가 없어 넣지 않았습니다.
        「최근 발생일」은 기준일까지 최근 7거래일 중 조건을 충족한 날입니다. 조건식은 각 항목의 「조건식 보기」에 있습니다. 실시간이 아니라 장 마감 기준입니다.
      </footer>
    </div>
  );
}
