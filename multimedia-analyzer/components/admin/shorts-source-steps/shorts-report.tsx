import type { RefObject } from "react";
import {
  SHORTS_ESTIMATE_PREFIX, SHORTS_UNCONFIRMED, type ShortsEstimateResult, type ShortsReport,
} from "@/lib/reference-analysis/shorts-analysis-contract";
import s from "./source-steps.module.css";

// P1-08-SHORTS-ORIGINAL-REPORT-S4-UI: 원본 v2.01 AnalyzeStep의 결과 섹션(받아쓰기·11대 바이럴 메커니즘·구간별 타임라인 전략·시각 연출 DNA·시청자 반응)을
// 서버 S1 계약(report)으로 그린다. 서버가 검사해 준 값만 쓰고, 없는 값은 지어내지 않는다.
// 칸마다 출처를 data-cell로 나눈다: observed(영상 직접 관찰), estimate("(추정)" 또는 메타데이터 추정 보고서의 글), unconfirmed("확인 불가"·빈 값).
// Content DNA는 원본 AnalyzeStep이 그리지 않지만, 추정 보고서에서 실제 내용이 있는 유일한 칸이라 함께 보인다(인계 문서에 적음).

const visualFields = [
  ["lensAndFraming", "📷", "렌즈 · 화각"],
  ["cameraMovement", "🎥", "카메라 무빙"],
  ["lightingArchitecture", "💡", "조명 · 무드"],
  ["colorGrading", "🎨", "컬러 · 톤"],
  ["subjectComposition", "📐", "피사체 · 구도"],
  ["textureAesthetic", "🖼️", "질감 · 렌더 룩"],
  ["motionVFXPacing", "⚡", "컷 전환 · VFX"],
  ["promptModifiers", "🏷️", "생성 AI 키워드"],
] as const;
const dnaFields = [["topicPattern", "주제 패턴"], ["hookPattern", "훅 패턴"], ["narrativePattern", "서사 패턴"]] as const;
const categoryText = { Positive: "긍정", Question: "질문", Request: "요청", Negative: "불만" } as const;

export type ReportCell = "observed" | "estimate" | "unconfirmed";
/** 칸 글의 출처. 추정 보고서(youtube_metadata)의 글은 "(추정)" 표시가 없어도(Content DNA 등) 영상 관찰로 보이지 않는다. */
export function reportCell(value: string, basis: ShortsReport["basis"]): ReportCell {
  const text = value.trim();
  if (!text || text === SHORTS_UNCONFIRMED) return "unconfirmed";
  if (text.startsWith(SHORTS_ESTIMATE_PREFIX) || basis === "youtube_metadata") return "estimate";
  return "observed";
}

function Cell({ value, basis, className, inline = false }: { value: string; basis: ShortsReport["basis"]; className: string; inline?: boolean }) {
  const cell = reportCell(value, basis);
  const Tag = inline ? "span" : "p";
  return <Tag className={className} data-cell={cell}>{cell === "unconfirmed" ? SHORTS_UNCONFIRMED : value}</Tag>;
}

const commentsEmpty = {
  youtube_video: "영상 직접 분석은 댓글을 읽지 않아요. 확인된 시청자 반응이 없어요.",
  youtube_metadata: "추정 보고서는 댓글 원문을 분류해 남기지 않아요. 댓글에서 읽은 주제는 Content DNA의 주제 패턴에 들어가요.",
} as const;

/** 원본 결과 섹션들. id는 같은 화면 안에서 섹션 제목을 구분하는 접두어다. */
export function ShortsReportSections({ id, report }: { id: string; report: ShortsReport }) {
  const basis = report.basis;
  return <>
    {report.transcript && <section className={s.card} aria-labelledby={`${id}-transcript`}>
      <details className={s.transcript} open>
        <summary><span id={`${id}-transcript`} className={s.transcriptTitle}>🎙 영상 대사 (받아쓰기)</span><span className={s.count}>펼치기/접기</span></summary>
        <p className={s.prompt}>{report.transcript}</p>
      </details>
    </section>}

    <section className={s.card} aria-labelledby={`${id}-mech11`} data-report-section="mechanisms">
      <h3 id={`${id}-mech11`} className={s.sectionTitle}>🎯 11대 바이럴 메커니즘 <span className={s.count}>(성공 공식 해체 결과)</span></h3>
      <div className={s.mechanisms}>
        {report.mechanisms.map(item => <article key={item.title} className={s.mechanism}>
          <h4 className={s.mechanismTitle}><span aria-hidden="true">{item.icon}</span>{item.title}</h4>
          <Cell value={item.tactic} basis={basis} className={s.mechanismTactic} />
          <Cell value={item.analysis} basis={basis} className={s.mechanismBody} />
        </article>)}
      </div>
    </section>

    <section className={s.card} aria-labelledby={`${id}-strategy`} data-report-section="timeline">
      <h3 id={`${id}-strategy`} className={s.sectionTitle}>⏱️ 구간별 타임라인 전략</h3>
      <ol className={s.timeline}>
        {report.timeline.map(item => <li key={item.range} className={s.timelineItem}>
          <p className={s.timelineRange}>{item.range}</p>
          <Cell value={item.tactic} basis={basis} className={s.timelineText} />
          <p className={s.trigger}>💡 심리 트리거: <Cell value={item.psychologicalTrigger} basis={basis} className={s.inlineCell} inline /></p>
        </li>)}
      </ol>
    </section>

    <section className={s.card} aria-labelledby={`${id}-visual`} data-report-section="visual">
      <h3 id={`${id}-visual`} className={s.sectionTitle}>🎨 시각 연출 DNA</h3>
      <dl className={s.reportGrid}>
        {visualFields.map(([key, icon, label]) => <div key={key} className={s.reportField}>
          <dt className={s.reportLabel}><span aria-hidden="true">{icon}</span> {label}</dt>
          <dd><Cell value={report.visualStyle[key]} basis={basis} className={s.reportText} /></dd>
        </div>)}
      </dl>
    </section>

    <section className={s.card} aria-labelledby={`${id}-dna`} data-report-section="dna">
      <h3 id={`${id}-dna`} className={s.sectionTitle}>🧬 Content DNA</h3>
      <dl className={s.reportGrid}>
        {dnaFields.map(([key, label]) => <div key={key} className={s.reportField}>
          <dt className={s.reportLabel}>{label}</dt>
          <dd><Cell value={report.contentDNA[key]} basis={basis} className={s.reportText} /></dd>
        </div>)}
      </dl>
    </section>

    <section className={s.card} aria-labelledby={`${id}-comments`} data-report-section="comments">
      <h3 id={`${id}-comments`} className={s.sectionTitle}>💬 시청자 반응 · 결핍 니즈</h3>
      {report.commentInsights.length === 0 ? <p className={s.reportEmpty}>{commentsEmpty[basis]}</p> : <ul className={s.comments}>
        {report.commentInsights.map((item, index) => <li key={index} className={s.comment}>
          <span className={s.commentTag} data-category={item.category}>{categoryText[item.category]}</span>
          <Cell value={item.insight} basis={basis} className={s.reportText} />
        </li>)}
      </ul>}
    </section>
  </>;
}

/** 메타데이터 추정 결과(단건). 영상 직접 관찰과 섞이지 않게 노란 경고와 출처 배지를 따로 두고, ③으로 넘기는 단추를 두지 않는다. */
export function ShortsEstimateView({ id, title, result, heading }: {
  id: string; title: string; result: ShortsEstimateResult; heading: RefObject<HTMLHeadingElement | null>;
}) {
  const report = result.report;
  return <div className={s.reportStack} data-report="estimate">
    <section className={s.card} data-tone="estimate" aria-labelledby={`${id}-estimate-result`}>
      <div className={s.badgeRow}>
        <span className={s.estimateBadge}>🧭 메타데이터 추정 · 영상 1개</span>
        <span className={s.engine}>분석 엔진: {report.modelLabel}</span>
      </div>
      <h3 id={`${id}-estimate-result`} ref={heading} tabIndex={-1} className={s.sectionTitle} style={{ marginTop: 12 }}>추정 요약</h3>
      <p className={s.summary}>&lsquo;{title}&rsquo;의 제목·설명·공개 지표·댓글 표본만으로 낸 추정이에요. 영상을 직접 보지 않았어요.</p>
      {report.note && <p className={s.reportNote} role="note">⚠️ {report.note}</p>}
      <p className={s.reportNote}>&lsquo;(추정)&rsquo;이 붙은 칸과 Content DNA는 영상에서 확인한 사실이 아니에요. &lsquo;확인 불가&rsquo;는 영상을 봐야 알 수 있는 칸이에요.
        이 결과는 ③ 소재 발굴·작업 저장으로 넘기지 않아요.</p>
    </section>
    <ShortsReportSections id={`${id}-estimate`} report={report} />
  </div>;
}
