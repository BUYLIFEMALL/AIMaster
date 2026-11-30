"use client";
// S4 시황 초안 — 합성 미리보기 public/drafts.html·drafts.mjs를 그대로 옮긴 화면. 복사와 이 PC 파일 저장만 하고 어디에도 보내지 않는다.
// 계산·표현 검사는 공용 src/lib/drafts.mjs(안에서 draftGuard.mjs)·dashboard.mjs·radar.mjs를 그대로 쓰고, 여기는 그리기만 한다.
import { useEffect, useRef, useState } from "react";
import { buildTreemapView } from "@/lib/dashboard.mjs";
import { buildRadarView } from "@/lib/radar.mjs";
import { syntheticMarket } from "@/data/synthetic.mjs";
import { SYNTHETIC_WATCHLIST, syntheticWatchSeries } from "@/data/syntheticWatchlist.mjs";
import { buildFactSheet, buildCardNewsDraft, buildBlogDraft, buildCardNewsExport } from "@/lib/drafts.mjs";
import "./drafts.css";

type Days = Parameters<typeof buildTreemapView>[0]["days"];
type Day = Days extends Map<string, infer D> ? D : never;

/** synthetic.mjs는 타입이 Map<string, object>로만 추론돼(TS2322) 모양을 실제로 확인해 좁힌다. 합성 자료는 모두 통과한다. */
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

const MARKET = syntheticMarket({ from: "2026-11-01", to: "2026-12-04", missing: ["2026-11-20"] });
const DAYS = { KR: typedDays(MARKET.KR), US: typedDays(MARKET.US) };
const WATCH = syntheticWatchSeries();
const SIZE = { width: 800, height: 480 };
const START_DATE = "2026-11-27";

type Facts = ReturnType<typeof buildFactSheet>;
type CardResult = ReturnType<typeof buildCardNewsDraft>;
type BlogResult = ReturnType<typeof buildBlogDraft>;
type Exported = ReturnType<typeof buildCardNewsExport>;
/** drafts.mjs buildCardNewsDraft가 만드는 장 모양(JS라 타입이 추론되지 않아 화면에서 쓰는 칸만 적음) */
type CardPage = {
  id: string;
  layout: string;
  headline: string;
  sub?: string;
  number?: { value: string; label: string };
  points?: { title: string; desc: string }[];
};
type CopyKey = "caption" | "md" | "plain";
type Copied = { key: CopyKey; ok: boolean } | null;
export type DraftState = {
  date: string;
  kr: { base: { message: string } };
  facts: Facts;
  card: CardResult;
  blog: BlogResult;
  exported: Exported;
};

/** 사실 묶음 하나로 카드뉴스·블로그 초안과 내려받을 파일을 만든다 */
export function composeDrafts(facts: Facts) {
  const card = buildCardNewsDraft(facts);
  return { card, blog: buildBlogDraft(facts), exported: buildCardNewsExport(card, facts) };
}

export function buildDraftState(date: string): DraftState {
  const kr = buildTreemapView({ market: "KR", requestedDate: date, days: DAYS.KR, ...SIZE });
  const us = buildTreemapView({ market: "US", requestedDate: date, days: DAYS.US, ...SIZE });
  // 읽기 전용(Object.freeze) 목록은 일반 배열 인수와 타입이 맞지 않아 사본을 넘긴다(S1과 같음). 내용은 같다.
  const radar = buildRadarView({ watchlist: [...SYNTHETIC_WATCHLIST], seriesByCode: WATCH, requestedDate: date });
  const facts = buildFactSheet({ kr, us, radar });
  return { date, kr, facts, ...composeDrafts(facts) };
}

/** 검사를 통과한 초안의 글만 돌려준다. 아니면 빈 글(원본 okText와 같음) */
export function copyText<R extends { ok: boolean; draft: unknown }>(result: R, pick: (r: R & { draft: NonNullable<R["draft"]> }) => string) {
  const passed = (r: R): r is R & { draft: NonNullable<R["draft"]> } => r.ok && Boolean(r.draft);
  return passed(result) ? pick(result) : "";
}

/** 브라우저 안에서만 파일을 만들어 내려받는다(서버 요청 없음). 내보내기가 거부되면 아무것도 만들지 않고 null. */
export function downloadExport(exported: Exported): string | null {
  if (!exported.ok) return null;
  const url = URL.createObjectURL(new Blob([exported.text], { type: exported.mimeType }));
  const a = document.createElement("a");
  a.href = url;
  a.download = exported.filename;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  return exported.filename;
}

function GuardBox({ result }: { result: CardResult | BlogResult }) {
  if (!result.draft) return <div className="guard bad" role="status">{result.reason}</div>;
  if (result.ok) return <div className="guard ok" role="status">표현 검사 통과 — 권유·판단 표현 없음</div>;
  const hits: { phrase: string; path: string }[] = result.guard.hits;
  return <div className="guard bad" role="alert">{`${result.reason} ${hits.map((x) => `「${x.phrase}」(${x.path})`).join(", ")}`}</div>;
}

function Cards({ result }: { result: CardResult }) {
  if (!result.draft) return <ul className="cards"><li className="empty">{result.reason}</li></ul>;
  const pages: CardPage[] = result.draft.pages;
  return (
    <ul className="cards">
      {pages.map((p, i) => (
        <li key={p.id} className="card" aria-label={`${i + 1}장: ${p.headline}`}>
          <span className="no">{`${i + 1} / ${pages.length}`}</span>
          {p.layout === "number" && p.number ? (
            <>
              <span className="big">{p.number.value}</span>
              <span className="sub">{p.number.label}</span>
            </>
          ) : null}
          <span className="hl">{p.headline}</span>
          {p.sub ? <span className="sub">{p.sub}</span> : null}
          {p.points?.length ? (
            <ol>
              {p.points.map((pt, j) => <li key={j}><b>{pt.title}</b>{pt.desc}</li>)}
            </ol>
          ) : null}
        </li>
      ))}
    </ul>
  );
}

type BodyProps = {
  date: string;
  state: DraftState;
  /** 방금 저장한 파일 이름(없으면 빈 글) */
  saved: string;
  copied: Copied;
  onDate: (date: string) => void;
  onSave: () => void;
  onCopy: (key: CopyKey, text: string) => void;
};

export function DraftsBody({ date, state, saved, copied, onDate, onSave, onCopy }: BodyProps) {
  const { kr, facts, card, blog, exported } = state;
  const saveNote = !exported.ok
    ? `파일을 만들 수 없습니다: ${exported.reason}`
    : saved
      ? `저장했습니다: ${saved} · 다 쓰면 이 파일은 지워도 됩니다.`
      : `파일 이름: ${exported.filename} · 이 PC에만 저장됩니다(서버로 보내지 않음). 카드뉴스 앱의 「주식 초안 파일 가져오기」에서 이 파일을 고르면 됩니다.`;
  const copyLabel = (key: CopyKey, label: string) => (copied?.key !== key ? label : copied.ok ? "복사했습니다" : "복사하지 못했습니다(브라우저 권한)");

  return (
    <div className="drafts-screen">
      <header>
        <h1>시황 초안 만들기 <small className="mark">S4 미리보기</small></h1>
        <label>기준일 <input type="date" min="2026-08-01" max="2026-12-31" value={date} onChange={(e) => { if (e.target.value) onDate(e.target.value); }} /></label>
      </header>

      <p className="banner" role="note">⚠ 합성 데이터로 만든 초안입니다. 실제 시세가 아니며 투자 권유가 아닙니다. 이 화면은 어디에도 보내거나 올리지 않습니다(복사만).</p>
      <p className="base" aria-live="polite">{kr.base.message}</p>

      <section aria-labelledby="h-card">
        <h2 id="h-card">카드뉴스 초안</h2>
        <GuardBox result={card} />
        <Cards result={card} />
        <div className="row">
          <button type="button" disabled={!exported.ok} aria-disabled={!exported.ok} onClick={onSave}>카드뉴스 초안 파일 저장(.json)</button>
          <button type="button" onClick={() => onCopy("caption", copyText(card, (r) => r.draft.caption.fullCaption))}>{copyLabel("caption", "캡션 복사")}</button>
        </div>
        <p className="note" aria-live="polite">{saveNote}</p>
        <div className="panel"><pre>{card.draft ? card.draft.caption.fullCaption : ""}</pre></div>
      </section>

      <section aria-labelledby="h-blog">
        <h2 id="h-blog">블로그 초안</h2>
        <GuardBox result={blog} />
        <div className="row">
          <button type="button" onClick={() => onCopy("md", copyText(blog, (r) => r.draft.markdown))}>{copyLabel("md", "Markdown 복사")}</button>
          <button type="button" onClick={() => onCopy("plain", copyText(blog, (r) => r.draft.plainText))}>{copyLabel("plain", "일반 글 복사")}</button>
        </div>
        <div className="panel"><pre>{blog.draft ? blog.draft.markdown : blog.reason}</pre></div>
      </section>

      <details className="facts">
        <summary>사실 묶음(공용 데이터 구조) 보기</summary>
        <div className="panel"><pre>{JSON.stringify(facts, null, 2)}</pre></div>
      </details>

      <footer>초안의 모든 숫자는 S3 트리맵·S1 조건 검색 결과 글자를 그대로 옮긴 것입니다. 빈 자료는 빈 자료라고 씁니다. 권유 표현이 발견되면 초안을 내보내지 않습니다.</footer>
    </div>
  );
}

export function DraftsView() {
  const [date, setDate] = useState(START_DATE);
  const [saved, setSaved] = useState("");
  const [copied, setCopied] = useState<Copied>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const state = buildDraftState(date);

  useEffect(() => () => clearTimeout(timer.current), []);

  async function copy(key: CopyKey, text: string) {
    let ok = true;
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      ok = false;
    }
    clearTimeout(timer.current);
    setCopied({ key, ok });
    timer.current = setTimeout(() => setCopied(null), 1500);
  }

  return (
    <DraftsBody
      date={date}
      state={state}
      saved={saved}
      copied={copied}
      onDate={(next) => { setDate(next); setSaved(""); }}
      onSave={() => setSaved(downloadExport(state.exported) ?? "")}
      onCopy={copy}
    />
  );
}
