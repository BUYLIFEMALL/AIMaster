"use client";

// 2026-11-28 글 수집에서 넘어온 글감 카드 — 키워드 도구 연결 카드(KeywordHandoffCard)와 같은 방식.
// 화면에는 서버가 다시 읽은 본인 글감만 보여 주고, 원고를 만들 때는 글감 번호만 보낸다(원문 근거는 서버가 다시 읽어 넣음).
import SourceEvidence from "@/components/collector/SourceEvidence";
import { SOURCE_APP_LABEL } from "@/components/collector/MaterialCard";
import type { Studio } from "./useStudio";

export function MaterialHandoffCard({ s }: { s: Studio }) {
  const { materialHandoff, setMaterialHandoff, createDraftFromMaterial, pending, topic, setTopic, keywords, setKeywords, openMenu } = s;
  if (!materialHandoff) return null;
  const close = () => { setMaterialHandoff(null); window.history.replaceState(null, "", "#new-draft"); };
  if (materialHandoff.status === "loading") return <section className="card keyword-handoff"><p className="section-description">글 수집에서 넘어온 글감을 불러오는 중입니다...</p></section>;
  if (materialHandoff.status === "error") {
    return (
      <section className="card keyword-handoff material-handoff error" role="alert">
        <div className="keyword-handoff-head"><strong>글 수집에서 넘어온 글감을 열지 못했습니다</strong><button type="button" className="text-button" onClick={close}>닫기</button></div>
        <p className="section-description">{materialHandoff.error}</p>
        <div className="keyword-handoff-actions"><button type="button" className="secondary" onClick={() => openMenu("collector")}>🧲 글 수집으로 가기</button></div>
      </section>
    );
  }
  const c = materialHandoff.candidate;
  const app = c.source_slug ? SOURCE_APP_LABEL[c.source_slug] ?? c.source_slug : "";
  return (
    <section className="card keyword-handoff material-handoff" aria-label="글 수집에서 넘어온 글감">
      <div className="keyword-handoff-head">
        <div>
          <strong>🧲 글 수집에서 넘어온 글감 — 「{c.title}」</strong>
          <small>{c.category}{app ? ` · ${app}에서 모음` : ""} · 수집 {new Date(c.created_at).toLocaleDateString("ko-KR")}{c.status === "used" ? " · 이미 원고를 만든 글감" : ""}</small>
        </div>
        <button type="button" className="text-button" onClick={close}>닫기</button>
      </div>
      {c.angle && <p className="section-description"><b>관점:</b> {c.angle}</p>}
      <p className="section-description">{c.content}</p>
      <div className="field"><label htmlFor="material-topic">글 주제</label><input id="material-topic" value={topic} maxLength={300} onChange={(event) => setTopic(event.target.value)} /></div>
      <div className="field"><label htmlFor="material-keywords">핵심 키워드(쉼표로 구분)</label><input id="material-keywords" value={keywords} onChange={(event) => setKeywords(event.target.value)} /></div>
      <SourceEvidence source={c.source} />
      <p className="freshness-note">원고를 만들면 서버가 이 글감의 수집 원문(최대 2,000자)을 다시 읽어 사실 근거로 넣고, 만든 뒤 글감을 「사용 완료」로 바꿉니다. 글쓰기 전략·페르소나·AI 모델은 지금 설정 그대로 씁니다.</p>
      <div className="keyword-handoff-actions">
        <button type="button" className="primary" disabled={pending || !topic.trim()} onClick={() => void createDraftFromMaterial()}>{pending ? "블로그(원문) 만드는 중..." : "✍️ 이 글감으로 새 글 만들기"}</button>
      </div>
    </section>
  );
}
