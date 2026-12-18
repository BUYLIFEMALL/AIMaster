"use client";
import { useEffect, useState } from "react";
import { FilePlus2, LayoutTemplate, Sparkles, Trash2, ExternalLink } from "lucide-react";
import { api, ApiError } from "@/lib/client/api";
import { ModelPicker, useTextModel } from "./ModelPicker";
import { ErrorNote } from "./ErrorNote";

type Item = { id: string; name: string; published_url: string | null; updated_at: string; blocks: number };

export function ProjectsClient() {
  const [items, setItems] = useState<Item[] | null>(null);
  const [err, setErr] = useState<Error | null>(null);
  const [model, setModel] = useTextModel();
  const [topic, setTopic] = useState("");
  const [audience, setAudience] = useState("");
  const [goal, setGoal] = useState("");
  const [busy, setBusy] = useState("");

  useEffect(() => { api<{ items: Item[] }>("/api/projects").then((r) => setItems(r.items)).catch(setErr); }, []);

  async function fromTopic() {
    setErr(null); setBusy("구성을 짜는 중입니다(약 20~60초)…");
    try {
      const r = await api<{ id: string; brief: string }>("/api/ai/plan", { json: { topic, audience, goal, model } });
      setBusy("고른 블록의 문구를 업종에 맞게 쓰는 중입니다(약 30~90초)…");
      await api("/api/ai/rewrite", { json: { projectId: r.id, brief: r.brief, tone: "friendly", model } }).catch(() => null);
      location.assign(`/studio/${r.id}`);
    } catch (e) { setErr(e as ApiError); setBusy(""); }
  }
  async function blank() {
    setErr(null);
    try { const r = await api<{ id: string }>("/api/projects", { json: { name: "새 홈페이지" } }); location.assign(`/studio/${r.id}`); } catch (e) { setErr(e as ApiError); }
  }
  async function remove(it: Item) {
    if (!window.confirm(`「${it.name}」을(를) 지울까요? 이 프로젝트에 올린 사진도 함께 지워집니다.`)) return;
    try { await api(`/api/projects/${it.id}`, { method: "DELETE" }); setItems((xs) => xs?.filter((x) => x.id !== it.id) ?? null); } catch (e) { setErr(e as ApiError); }
  }

  return (
    <div className="stack">
      <header className="page-heading">
        <p className="eyebrow">3단계 · 편집 · 공개</p>
        <h1>내 프로젝트</h1>
        <p className="muted">템플릿에서 시작하거나, 주제만 적으면 AI가 섹션을 고르고 문구까지 채웁니다. 만든 자료는 내 계정 공간에만 저장됩니다.</p>
      </header>
      <div className="start-grid">
        <a className="start-card" href="/library"><LayoutTemplate size={22} /><strong>템플릿에서 시작</strong><small>서재에서 템플릿을 열고 「이 템플릿으로 시작」</small></a>
        <div className="start-card is-ai">
          <Sparkles size={22} /><strong>주제로 시작 (AI)</strong>
          <input placeholder="주제 · 회사 이름 (예: 강남 수학학원 「바른수학」)" value={topic} onChange={(e) => setTopic(e.target.value)} />
          <input placeholder="대상 (예: 초·중학생 학부모)" value={audience} onChange={(e) => setAudience(e.target.value)} />
          <input placeholder="목표 (예: 상담 예약 늘리기)" value={goal} onChange={(e) => setGoal(e.target.value)} />
          <ModelPicker value={model} onChange={setModel} />
          <button className="primary" type="button" disabled={!!busy || topic.trim().length < 2} onClick={fromTopic}>{busy ? "만드는 중…" : "AI로 만들기"}</button>
          {busy && <small className="muted">{busy}</small>}
        </div>
        <button className="start-card" type="button" onClick={blank}><FilePlus2 size={22} /><strong>빈 페이지</strong><small>블록을 하나씩 직접 쌓기</small></button>
      </div>
      <ErrorNote error={err} />
      <section>
        <h2 className="section-title">만든 프로젝트 {items?.length ?? ""}</h2>
        {items === null ? <p className="muted">불러오는 중…</p> : items.length === 0 ? <p className="empty">아직 프로젝트가 없습니다.</p> : (
          <div className="proj-list">
            {items.map((it) => (
              <div key={it.id} className="proj-row">
                <a href={`/studio/${it.id}`}><strong>{it.name}</strong><small>블록 {it.blocks}개 · {new Date(it.updated_at).toLocaleString("ko-KR")}</small></a>
                {it.published_url && <a className="subtle-link" href={it.published_url} target="_blank" rel="noreferrer"><ExternalLink size={13} /> 공개 주소</a>}
                <button type="button" className="icon-btn" aria-label="지우기" onClick={() => remove(it)}><Trash2 size={16} /></button>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
