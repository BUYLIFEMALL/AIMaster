"use client";
// 글감 카드 1건 — 기준 wp-blogger-auto/src/components/collector/MaterialCard.tsx 그대로(2026-11-28 SEO 스튜디오 → 키워드 분석기로 옮김).
// 키워드 분석기: 원고 생성기를 따로 두지 않고(확정 계획 §3) 「SEO로 원고」·「워드프레스로 원고」 두 버튼으로 글감 번호만 넘긴다.
// 바뀐 점: 원고 연결 버튼은 「✍️ 이 글감으로 새 글」 → #new-draft&material=<번호>(주소에는 번호만, 내용은 서버가 다시 읽음),
//          다른 블로그 프로그램에서 모은 글감은 출처 앱을 표시, SEO 스튜디오 클래스.
import { useState } from "react";
import { Archive, CheckCircle2, ExternalLink, PenLine, RotateCcw, Trash2, TrendingUp } from "lucide-react";
import type { BlogViralCandidate, CollectorCategory } from "@/lib/collector/types";
import { METHOD_LABEL } from "@/lib/collector/types";
import { daysLeft } from "@/lib/collector/sourceBundle";
import SourceEvidence from "./SourceEvidence";
import { seoMaterialUrl, wpMaterialUrl } from "@/lib/kw/links";

/** 공용 글감 보관함(blog_collected_materials.source_slug) — 어느 블로그 프로그램에서 모았는지 */
export const SOURCE_APP_LABEL: Record<string, string> = {
  "naver-blog-seo-studio": "SEO 스튜디오",
  "wp-blogger-auto": "워드프레스·구글 블로그",
  "naver-blog-agent": "블로그 에이전트",
  "blog-keyword": "블로그 키워드",
};

type Props = {
  item: BlogViralCandidate;
  categories: CollectorCategory[];
  checked: boolean;
  busy: boolean;
  onToggleCheck: () => void;
  onMove: (category: string) => void;
  onToggleStatus: () => void;
  onToggleArchive: () => void;
  onDelete: () => void;
  onSaveEdit: (title: string, content: string) => Promise<boolean>;
};

export function MaterialCard({ item, categories, checked, busy, onToggleCheck, onMove, onToggleStatus, onToggleArchive, onDelete, onSaveEdit }: Props) {
  const [editing, setEditing] = useState(false);
  const [title, setTitle] = useState(item.title);
  const [content, setContent] = useState(item.content);
  const left = daysLeft(item.source?.expiresAt);
  const app = item.source_slug ? SOURCE_APP_LABEL[item.source_slug] ?? item.source_slug : "";

  return (
    <div className={`col-material ${item.status === "used" ? "used" : ""}`}>
      <div className="col-material-head">
        <div className="col-row">
          <input type="checkbox" aria-label="글감 선택" checked={checked} disabled={busy} onChange={onToggleCheck} />
          <span className="col-badge">{METHOD_LABEL[item.method] ?? "🌐 웹 페이지"}</span>
          {app && <span className={`col-badge ${item.source_slug === "blog-keyword" ? "" : "app"}`} title="이 글감을 모은 프로그램">📍 {app}</span>}
          <span className="col-badge blue">
            📁 {item.category}
            <select value="" disabled={busy} onChange={(e) => onMove(e.target.value)} title="다른 분류로 변경" aria-label="분류 변경">
              <option value="" disabled>변경 ▼</option>
              {categories.map((cat) => <option key={cat.id} value={cat.name}>{cat.name}</option>)}
            </select>
          </span>
          <span className={`col-badge ${item.status === "used" ? "sky" : "green"}`}>{item.status === "used" ? "사용 완료" : "사용 가능"}</span>
          {item.is_archived && <span className="col-badge green" title="일괄 삭제에서 제외됩니다. 30일 자동 정리는 그대로입니다."><Archive size={10} /> 보관(일괄 삭제 보호)</span>}
          {left !== null && <span className={`col-badge ${left <= 7 ? "red" : "amber"}`}>{left === 0 ? "오늘 자동 정리 예정" : `${left}일 후 자동 정리`}</span>}
          <span className="col-muted">{new Date(item.created_at).toLocaleDateString("ko-KR")}</span>
        </div>
        <div className="col-row">
          <button type="button" className="text-button" disabled={busy} onClick={() => { setEditing(!editing); setTitle(item.title); setContent(item.content); }} title={editing ? "편집 취소" : "제목·요약 수정"} aria-label="제목·요약 수정"><PenLine size={15} /></button>
          <button type="button" className="text-button danger" disabled={busy} onClick={onDelete} title="글감 삭제" aria-label="글감 삭제"><Trash2 size={15} /></button>
        </div>
      </div>

      {editing ? (
        <div className="col-edit">
          <div className="field"><label>글감 제목</label><input value={title} onChange={(e) => setTitle(e.target.value)} maxLength={300} /></div>
          <div className="field"><label>요약·다룰 사실</label><textarea rows={3} value={content} onChange={(e) => setContent(e.target.value)} maxLength={6000} /></div>
          <div className="col-row end">
            <button type="button" className="secondary compact" onClick={() => setEditing(false)}>취소</button>
            <button type="button" className="col-run" disabled={busy || !title.trim()} onClick={async () => { if (await onSaveEdit(title.trim(), content.trim())) setEditing(false); }}>저장하기</button>
          </div>
        </div>
      ) : (
        <>
          <h3 className="col-material-title">{item.title}</h3>
          {item.angle && <p className="col-angle"><TrendingUp size={13} /><span><b>관점:</b> {item.angle}</span></p>}
          <p className="col-material-body">{item.content}</p>
        </>
      )}

      {item.keywords?.length > 0 && <div className="col-row">{item.keywords.map((kw, idx) => <span key={idx} className="col-tag">#{kw}</span>)}</div>}

      <div className="col-source">
        <span>출처:</span>
        {item.source_input.startsWith("http")
          ? <a href={item.source_input} target="_blank" rel="noreferrer"><span>{item.source_input}</span><ExternalLink size={11} /></a>
          : <span>{item.source_input}</span>}
      </div>

      <SourceEvidence source={item.source} />

      <div className="col-material-foot">
        <div className="col-row">
          {item.status === "used"
            ? <button type="button" className="secondary compact" disabled={busy} onClick={onToggleStatus}><RotateCcw size={13} /> 사용 가능으로 복원</button>
            : <button type="button" className="secondary compact" disabled={busy} onClick={onToggleStatus}><CheckCircle2 size={13} /> 사용 완료 표시</button>}
          {item.is_archived
            ? <button type="button" className="secondary compact" disabled={busy} onClick={onToggleArchive}><RotateCcw size={13} /> 보관 해제</button>
            : <button type="button" className="secondary compact" disabled={busy} onClick={onToggleArchive} title="일괄 삭제에서 제외합니다"><Archive size={13} /> 보관</button>}
        </div>
        <div className="kw-handoff">
          {seoMaterialUrl(item.id) && <a href={seoMaterialUrl(item.id) ?? undefined} target="_blank" rel="noreferrer noopener" className="col-run" title="SEO 스튜디오에서 이 글감으로 새 글(글감 번호만 넘기고 SEO가 다시 확인합니다)">✍️ SEO로 원고 만들기</a>}
          {wpMaterialUrl(item.id) && <a href={wpMaterialUrl(item.id) ?? undefined} target="_blank" rel="noreferrer noopener" className="col-run alt" title="워드프레스·구글 블로그 자동화에서 이 글감으로 원고 만들기">🌐 워드프레스로 원고 만들기</a>}
        </div>
      </div>
    </div>
  );
}
