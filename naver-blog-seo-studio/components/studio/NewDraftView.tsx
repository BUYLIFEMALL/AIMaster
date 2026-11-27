"use client";

import { useState } from "react";

// StudioPage에서 옮긴 「new-draft」 화면 (2026-10-17 파일 나누기, 화면·동작 변경 없음)
import { DraftCategoryPanel } from "@/components/categories/DraftCategoryPanel";
import Image from "next/image";
import { SEO_PERSONAS } from "@/lib/ai/personas";
import { GEMINI_IMAGE_MODELS, type GeminiImageModel } from "@/lib/ai/geminiModels";
import { fitContentBlockTextarea, reportLabels, reportEntries, CONTENT_IMAGE_COUNTS, contentImageCountLabel, type ContentImageCount, type ContentImageSlot } from "./shared";
import { freeSlots } from "@/lib/imageNodes";
import { QualityPanel } from "./QualityPanel";
import { DraftReviewPanel } from "./DraftReviewPanel";
import { RevisionsPanel } from "./RevisionsPanel";
import { SocialCopyPanel } from "./SocialCopyPanel";
import { RefPicker } from "./ImageOptionsPanel";
import { MaterialHandoffCard } from "./MaterialHandoffCard";
import type { Studio } from "./useStudio";
import type { DraftRecord } from "./shared";

export function NewDraftView({ s }: { s: Studio }) {
  const [postMode, setPostMode] = useState<"draft" | "publish" | "reserve">("draft");

  const { strategy, selectedTitle, personaId, setPersonaId, customPersona, setCustomPersona, generateContentImagesWithDraft, setGenerateContentImagesWithDraft, imageModel, setImageModel, contentImageCount, setContentImageCount, history, setHistory, currentDraft, setCurrentDraft, draftSaving, draftSaveMessage, imagePending, generatedImage, contentImages, contentBlocks, contentImagePending, regeneratingContentImageSlot, handoffPending, handoffMessage, selectedPersonaName, openMenu, reuseDraft, sendDraftToExtension, generateImage, generateContentImages, regenerateContentImage, deleteContentImage, addContentImageAt, uploadContentImage, imageRequests, setImageRequests, confirmDeleteSlot, setConfirmDeleteSlot, updateTextBlock, moveContentBlock, removeContentBlock, addTextBlock, saveCurrentDraft, copyDraftText, imageRefs, nodeRefs, setNodeRefs, nodeRefKey, imageRefMode, nodeRefModes, setNodeRefModes } = s;
  // BLC-10: 본문 이미지 노드 — 작업 중이면 다른 이미지 버튼을 잠그고, 빈 칸 수(목표 장수까지 + 이미지 없는 노드)를 계산
  const imageBusy = contentImagePending || regeneratingContentImageSlot !== null;
  const openSlots = freeSlots(contentImages).length;
  const nodeOf = (slot: string) => contentImages.find((item) => item.slot === slot);
  const neededImages = Math.max(0, contentImageCount - contentImages.length) + contentImages.filter((item) => !item.path).length;
  return (
    <><MaterialHandoffCard s={s} />
        <section className="card new-draft-card" id="new-draft">
          <div className="card-head"><h2 className="card-title">새 글 만들기</h2><span className="card-caption">2 / 2 단계 · 생성 및 수정</span></div>
          <p className="section-description">1번 단계에서 선택한 제목·대표 이미지·글쓰기 전략을 기준으로 생성된 블로그(원문)을 검토하고 수정합니다.</p>
          <div className="selected-title-summary"><div><span>선택한 제목</span><strong>{selectedTitle || "제목을 먼저 선택해주세요."}</strong></div><button type="button" className="secondary compact" onClick={() => openMenu("title")}>제목 다시 선택</button></div>
          <div className="selected-title-summary"><div><span>선택한 글쓰기 전략</span><strong>{strategy}</strong></div></div>
          <div className="field"><label htmlFor="draft-persona">글쓰기 페르소나 선택</label><select id="draft-persona" value={personaId} onChange={(event) => setPersonaId(event.target.value)}>{SEO_PERSONAS.map((persona) => <option key={persona.id} value={persona.id}>{persona.name}</option>)}<option value="custom">✍️ 커스텀 페르소나 직접 입력</option></select><small>선택한 말투와 관점을 본문 블로그(원문)에 반영합니다. 사실이 아닌 체험담은 만들지 않습니다.</small></div>
          {personaId === "custom" && <div className="field"><label htmlFor="draft-custom-persona">커스텀 페르소나</label><input id="draft-custom-persona" value={customPersona} maxLength={500} onChange={(event) => setCustomPersona(event.target.value)} placeholder="예: 30대 초보 창업자에게 차분하게 설명하는 실무 멘토" /><small>말투, 독자 대상, 설명 방식을 500자 이내로 입력하세요.</small></div>}
          <div className="selected-title-summary"><div><span>선택한 글쓰기 페르소나</span><strong>{selectedPersonaName}</strong></div></div>
        </section>
        {currentDraft ? <section className="draft-result-card card" id="draft-result" aria-labelledby="draft-result-title"><div className="card-head"><div><h2 id="draft-result-title" className="card-title">생성된 블로그(원문)</h2><p className="draft-result-subtitle">제목·이미지·본문을 검토하고 수정한 뒤 Chrome 확장 프로그램으로 보낼 수 있습니다.</p></div><span className="draft-ready-badge">블로그(원문) 준비 완료</span></div><div className="draft-result-meta"><span>주제: {currentDraft.topic}</span><span>전략: {currentDraft.strategy || strategy}</span><span>키워드: {currentDraft.keywords.join(", ") || "없음"}</span></div><div className="draft-image-stage"><div><strong>대표 이미지</strong><p>선택한 제목을 바탕으로 나노바나나 AI 이미지를 생성합니다.</p></div><button type="button" className="secondary" onClick={() => void generateImage()} disabled={imagePending}>{imagePending ? "이미지 생성 중..." : generatedImage ? "대표 이미지 다시 생성" : "대표 이미지 생성 (나노바나나)"}</button>{generatedImage ? <div className="generated-image-preview"><Image src={generatedImage.dataUrl} alt="AI로 생성한 블로그 대표 이미지" width={1280} height={720} unoptimized /><div><span>생성 모델: {generatedImage.model}</span><a href={generatedImage.dataUrl} download="naver-blog-seo-studio-image.png">이미지 저장</a></div></div> : <p className="draft-image-empty">아직 대표 이미지가 없습니다. 필요할 경우 생성하면 Chrome 확장에서 본문과 함께 삽입할 수 있습니다.</p>}</div><div className="draft-result-grid"><article className="draft-content-preview"><div className="preview-label">제목</div><input className="draft-title-editor" value={currentDraft.title} onChange={(event) => setCurrentDraft({ ...currentDraft, title: event.target.value })} aria-label="블로그(원문) 제목 수정" /><div className="preview-label">본문</div><textarea className="draft-body-editor" value={currentDraft.body} onChange={(event) => setCurrentDraft({ ...currentDraft, body: event.target.value })} aria-label="블로그(원문) 본문 수정" /><div className="draft-content-actions"><button type="button" className="secondary" onClick={() => saveCurrentDraft()} disabled={draftSaving}>{draftSaving ? "저장 중..." : "수정한 블로그(원문) 저장"}</button><button type="button" className="text-button" onClick={copyDraftText}>제목·본문 복사</button><button type="button" className="text-button" onClick={() => void s.copyDraftFormatted()} title="제목·소제목·목록 서식을 살려 복사합니다(이미지 제외)">서식 포함 복사</button><select className="text-button" aria-label="파일로 내보내기" value="" onChange={(event) => { const ext = event.target.value as "txt" | "md" | "html" | "zip"; if (ext === "zip") void s.exportDraftZip(); else if (ext) s.exportDraftFile(ext); }}><option value="">파일로 내보내기 ▾</option><option value="txt">TXT</option><option value="md">MD(마크다운)</option><option value="html">HTML</option><option value="zip">ZIP(글+이미지)</option></select></div>{draftSaveMessage && <p className="draft-save-status" role="status">{draftSaveMessage}</p>}</article></div><div className="seo-report seo-report-bottom"><h3>SEO·사실 확인</h3>{reportEntries(currentDraft.seo_report).length ? <dl>{reportEntries(currentDraft.seo_report).map(([key, value]) => <div key={key}><dt>{reportLabels[key] ?? key}</dt><dd>{value}</dd></div>)}</dl> : <p>블로그(원문)의 검색 의도와 사실 확인 항목을 직접 검토해주세요.</p>}</div><aside className="draft-actions-panel"><DraftCategoryPanel draft={currentDraft} onChanged={(patch) => { setCurrentDraft((draft) => (draft ? { ...draft, ...patch } : draft)); setHistory((items) => items.map((item) => (item.id === currentDraft.id ? { ...item, ...patch } : item))); }} /><div className="result-action">
            <strong>Chrome 확장 스마트에디터 전송</strong>
            <p>확장 프로그램에서 제목·이미지·본문을 네이버 스마트에디터 ONE으로 자동 입력합니다. 원하시는 포스팅 방식을 직접 선택하세요.</p>
            <div className="posting-mode-grid" style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: "8px", margin: "12px 0" }}>
              <div 
                className={`posting-mode-card ${postMode === "draft" ? "selected" : ""}`}
                onClick={() => setPostMode("draft")}
                style={{ cursor: "pointer", padding: "10px 8px", border: postMode === "draft" ? "2px solid #059669" : "1px solid #e2e8f0", borderRadius: "10px", background: postMode === "draft" ? "#f0fdf4" : "#ffffff", textAlign: "center" }}
              >
                <div style={{ fontSize: "14px", fontWeight: "bold", color: postMode === "draft" ? "#059669" : "#334155" }}>📝 발행 전까지</div>
                <div style={{ fontSize: "10px", color: "#64748b", marginTop: "3px" }}>편집기 입력 후 검토</div>
              </div>
              <div 
                className={`posting-mode-card ${postMode === "publish" ? "selected" : ""}`}
                onClick={() => setPostMode("publish")}
                style={{ cursor: "pointer", padding: "10px 8px", border: postMode === "publish" ? "2px solid #059669" : "1px solid #e2e8f0", borderRadius: "10px", background: postMode === "publish" ? "#f0fdf4" : "#ffffff", textAlign: "center" }}
              >
                <div style={{ fontSize: "14px", fontWeight: "bold", color: postMode === "publish" ? "#059669" : "#334155" }}>⚡ 즉시 포스팅</div>
                <div style={{ fontSize: "10px", color: "#64748b", marginTop: "3px" }}>자동 발행 & URL 확인</div>
              </div>
              <div 
                className={`posting-mode-card ${postMode === "reserve" ? "selected" : ""}`}
                onClick={() => setPostMode("reserve")}
                style={{ cursor: "pointer", padding: "10px 8px", border: postMode === "reserve" ? "2px solid #059669" : "1px solid #e2e8f0", borderRadius: "10px", background: postMode === "reserve" ? "#f0fdf4" : "#ffffff", textAlign: "center" }}
              >
                <div style={{ fontSize: "14px", fontWeight: "bold", color: postMode === "reserve" ? "#059669" : "#334155" }}>⏰ 예약 포스팅</div>
                <div style={{ fontSize: "10px", color: "#64748b", marginTop: "3px" }}>지정 시간 자동 예약</div>
              </div>
            </div>
            <button type="button" className="btn-3d-green" style={{ width: "100%", padding: "12px", fontSize: "14px", fontWeight: "bold" }} onClick={sendDraftToExtension} disabled={handoffPending}>
              {handoffPending ? "전송 준비 중..." : "🚀 이 원고를 Chrome 확장으로 전송하기"}
            </button>
            {handoffMessage && <p className="handoff-status" role="status">{handoffMessage}</p>}
          </div></aside></section> : <section className="draft-empty card"><h2 className="card-title">블로그(원문)을 만들 준비가 되었습니다</h2><p>제목을 선택하고 글쓰기 전략을 고른 뒤 AI 블로그(원문)을 생성해주세요.</p></section>}
        {currentDraft && <QualityPanel draft={currentDraft} imageCount={(currentDraft.image_path || generatedImage ? 1 : 0) + contentImages.filter((item) => item.path).length} />}
        {currentDraft && <DraftReviewPanel draft={currentDraft} provider={s.contentProvider} model={s.contentModel} onApplyFix={s.saveReviewFix} onReviewed={(seoReport) => s.setCurrentDraft((draft) => draft && draft.id === currentDraft.id ? { ...draft, seo_report: seoReport as DraftRecord["seo_report"] } : draft)} />}
        {currentDraft && <RevisionsPanel draft={currentDraft} busy={s.draftSaving} onRestore={(revision) => void s.restoreRevision(revision)} />}
        {currentDraft && <SocialCopyPanel draft={currentDraft} provider={s.contentProvider} model={s.contentModel} onSaved={(seoReport) => s.setCurrentDraft((draft) => draft && draft.id === currentDraft.id ? { ...draft, seo_report: seoReport as DraftRecord["seo_report"] } : draft)} />}
        {currentDraft && <GroundingSources report={currentDraft.seo_report} />}
        {currentDraft && <section className="content-block-editor card" aria-labelledby="content-block-editor-title">
          <div className="content-block-editor-head"><div><h2 id="content-block-editor-title" className="card-title">블로그(원문) 편집기</h2><p>문단은 직접 수정하고 이미지는 위·아래 버튼으로 위치를 바꿀 수 있습니다. 저장 후 확장 프로그램은 이 순서 그대로 네이버 편집기에 입력합니다.</p></div><button type="button" className="secondary compact" onClick={addTextBlock}>문단 추가</button></div>
          <div className="content-block-list">
            {contentBlocks.map((block, index) => <article className={`content-block ${block.type}`} key={block.id}>
              <div className="content-block-toolbar"><span>{block.type === "text" ? `본문 문단 ${contentBlocks.filter((item, itemIndex) => itemIndex <= index && item.type === "text").length}` : block.slot === "cover" ? "대표 이미지" : "본문 이미지"}</span><div><button type="button" className="text-button" onClick={() => moveContentBlock(index, -1)} disabled={index === 0}>위로</button><button type="button" className="text-button" onClick={() => moveContentBlock(index, 1)} disabled={index === contentBlocks.length - 1}>아래로</button>{block.type === "image" && block.slot !== "cover"
                ? confirmDeleteSlot === block.slot
                  ? <><button type="button" className="text-button danger" onClick={() => void deleteContentImage(block.slot as ContentImageSlot)} disabled={imageBusy}>정말 삭제</button><button type="button" className="text-button" onClick={() => setConfirmDeleteSlot(null)}>취소</button></>
                  : <button type="button" className="text-button danger" onClick={() => setConfirmDeleteSlot(block.slot as ContentImageSlot)} disabled={imageBusy}>이미지 삭제</button>
                : <>{block.type === "text" && openSlots > 0 && <button type="button" className="text-button" onClick={() => void addContentImageAt(block.id)} disabled={imageBusy}>여기에 이미지</button>}{block.type === "text" && openSlots > 0 && <PhotoPicker label="내 사진 넣기" disabled={imageBusy} onPick={(file) => void uploadContentImage(file, { blockId: block.id })} />}<button type="button" className="text-button danger" onClick={() => removeContentBlock(block.id)}>전송 제외</button></>}</div></div>
              {block.type === "text" ? <textarea value={block.text} onChange={(event) => updateTextBlock(block.id, event.target.value)} onInput={(event) => fitContentBlockTextarea(event.currentTarget)} aria-label="본문 문단 수정" /> : <div className="content-block-image">{block.slot === "cover"
                ? <Image src={`/api/drafts/${encodeURIComponent(currentDraft.id)}/image`} alt={block.alt} width={1280} height={720} unoptimized />
                : nodeOf(block.slot)?.path
                  ? <Image src={`/api/drafts/${encodeURIComponent(currentDraft.id)}/image?slot=${block.slot}&v=${encodeURIComponent(nodeOf(block.slot)?.path ?? "")}`} alt={block.alt} width={1280} height={720} unoptimized />
                  : <div className="content-image-empty"><p>{regeneratingContentImageSlot === block.slot ? "이미지를 만드는 중입니다..." : "아직 이미지가 없습니다."}</p>{nodeOf(block.slot) && regeneratingContentImageSlot !== block.slot && <button type="button" className="secondary compact" onClick={() => void regenerateContentImage(nodeOf(block.slot)!)} disabled={imageBusy}>이 이미지 만들기</button>}</div>}<p>{block.slot === "cover" ? "제목 다음에 삽입되는 대표 이미지" : block.alt}</p></div>}
            </article>)}
          </div>
          <div className="content-block-editor-footer"><p className="content-block-editor-note"><strong>수정 내용 저장</strong>을 누른 뒤, <strong>Chrome 확장으로 전송</strong> 버튼을 눌러주세요. 최종 완성된 내용이 네이버 편집 입력기로 전송됩니다.</p><div className="content-block-editor-actions"><button type="button" className="secondary compact content-block-save" onClick={() => void saveCurrentDraft()} disabled={draftSaving}>{draftSaving ? "수정 내용 저장 중..." : "수정 내용 저장"}</button><button type="button" className="btn-3d-green content-block-handoff" style={{ padding: "8px 16px", fontSize: "13px" }} onClick={sendDraftToExtension} disabled={handoffPending || draftSaving}>{handoffPending ? "확장 전송 준비 중..." : "Chrome 확장으로 전송"}</button>{draftSaveMessage && <p className="content-block-save-status" role="status">{draftSaveMessage}</p>}{handoffMessage && <p className="content-block-handoff-status" role="status">{handoffMessage}</p>}</div></div>
        </section>}
        {currentDraft && <section className="draft-image-stage content-image-stage card" aria-labelledby="content-images-title">
          <div className="content-image-heading"><strong id="content-images-title">본문 이미지 {contentImages.filter((item) => item.path).length}/{Math.max(contentImageCount, contentImages.length)}장</strong></div>
          <p className="content-image-heading-description">이미지마다 따로 만들고·다시 만들고·지울 수 있습니다. 하나를 바꿔도 다른 이미지와 위치는 그대로입니다. 빈 칸 만들기는 아직 없는 칸만 만들고(본인 키, 칸마다 이미지 1장), 편집기 문단의 「여기에 이미지」로 원하는 문단 앞에 넣을 수도 있습니다(최대 6장). 「내 사진」으로 바꾸거나 넣으면 AI 비용이 들지 않습니다.</p>
          <label className="image-with-draft-option content-image-auto-option"><input type="checkbox" checked={generateContentImagesWithDraft} onChange={(event) => setGenerateContentImagesWithDraft(event.target.checked)} /> <span><strong>블로그(원문) 생성 시 본문 이미지도 함께 생성</strong><small>활성화하면 대표 이미지와 별도로 핵심 문장 이미지 {contentImageCount}장을 생성합니다.</small></span><span className="image-model-control"><b>이미지 생성 모델</b><select id="content-image-model" value={imageModel} onChange={(event) => setImageModel(event.target.value as GeminiImageModel)} disabled={imagePending || contentImagePending || regeneratingContentImageSlot !== null}>{GEMINI_IMAGE_MODELS.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}</select></span></label>
          <div className="content-image-control-row"><div className="field content-image-count-field"><label htmlFor="draft-content-image-count">총 이미지 구성</label><select id="draft-content-image-count" value={contentImageCount} onChange={(event) => setContentImageCount(Number(event.target.value) as ContentImageCount)}>{CONTENT_IMAGE_COUNTS.map((count) => <option key={count} value={count}>{contentImageCountLabel(count)}</option>)}</select><small>본문 이미지 1장마다 본인 Gemini 키로 과금됩니다.</small></div><button type="button" className="secondary content-image-generate-button" onClick={() => void generateContentImages()} disabled={imageBusy || neededImages === 0}>{contentImagePending ? "본문 이미지 만드는 중..." : neededImages ? `빈 칸 이미지 ${neededImages}장 만들기` : "모든 칸에 이미지가 있습니다"}</button></div>
          {contentImages.length > 0 && <div className="content-image-list">{contentImages.map((item) => {
            const no = item.slot.replace("content-", "");
            const request = imageRequests[item.slot] ?? item.request ?? "";
            const refKey = nodeRefKey(currentDraft.id, item.slot);
            const ownRefs = nodeRefs[refKey] ?? [];
            return <div className="generated-image-preview" key={item.slot}><strong>{no}번 이미지가 들어갈 문장</strong><p>{item.sentence}</p>
              {item.path ? <Image src={`/api/drafts/${encodeURIComponent(currentDraft.id)}/image?slot=${item.slot}&v=${encodeURIComponent(item.path)}`} alt={`${no}번 본문 문장 매칭 이미지`} width={1280} height={720} unoptimized /> : <div className="content-image-empty"><p>{regeneratingContentImageSlot === item.slot ? "이미지를 만드는 중입니다..." : "아직 이미지가 없습니다."}</p></div>}
              {item.prompt && <input type="text" value={request} maxLength={200} placeholder="요청 덧붙이기 (선택, 예: 사람 없이 소품만)" aria-label={`${no}번 이미지 요청`} onChange={(event) => setImageRequests((current) => ({ ...current, [item.slot]: event.target.value }))} disabled={imageBusy} />}
              {item.prompt && <div className="content-image-node-refs"><small>{ownRefs.length ? `이 이미지만 참고 사진 ${ownRefs.length}장을 씁니다(공통 참고 사진 대신).` : imageRefs.length ? `공통 참고 사진 ${imageRefs.length}장을 씁니다(${imageRefMode === "product" ? "제품 그대로 넣기" : "분위기만 참고"}). 이 이미지만 다른 사진을 쓰려면 붙여 주세요.` : "참고 사진 없음 (선택)"}</small>
                <RefPicker refs={ownRefs} setRefs={(next) => setNodeRefs((current) => ({ ...current, [refKey]: next }))} disabled={imageBusy} label="📷 이 이미지만 참고 사진" size={48} />
                {ownRefs.length > 0 && <label style={{ display: "flex", gap: 6, alignItems: "center", fontSize: 13, marginTop: 4 }}><input type="checkbox" checked={nodeRefModes[refKey] === "product"} disabled={imageBusy} onChange={(event) => setNodeRefModes((current) => ({ ...current, [refKey]: event.target.checked ? "product" : "mood" }))} /> 제품 그대로 넣기(사진 속 제품의 모양·색·라벨 유지)</label>}</div>}
              <div className="content-image-node-actions">{item.prompt && <button type="button" className="secondary compact" onClick={() => void regenerateContentImage(item, request)} disabled={imageBusy}>{regeneratingContentImageSlot === item.slot ? "만드는 중..." : item.path ? "이 이미지만 다시 만들기" : "이 이미지 만들기"}</button>}<PhotoPicker label={item.model === "내 사진" ? "다른 사진으로 바꾸기" : "내 사진으로 바꾸기"} disabled={imageBusy} onPick={(file) => void uploadContentImage(file, { slot: item.slot })} />
                {confirmDeleteSlot === item.slot
                  ? <><button type="button" className="text-button danger" onClick={() => void deleteContentImage(item.slot)} disabled={imageBusy}>정말 삭제</button><button type="button" className="text-button" onClick={() => setConfirmDeleteSlot(null)}>취소</button></>
                  : <button type="button" className="text-button danger" onClick={() => setConfirmDeleteSlot(item.slot)} disabled={imageBusy}>삭제</button>}</div>
              {!contentBlocks.some((block) => block.type === "image" && block.slot === item.slot) && <small className="model-notice">본문에서 기준 문장을 찾지 못해 편집기에 배치되지 않았습니다. 삭제한 뒤 편집기 문단의 「여기에 이미지」로 다시 넣어 주세요.</small>}
            </div>;
          })}</div>}
        </section>}
        <section className="recent-drafts-card card" aria-labelledby="recent-drafts-title"><div className="card-head"><div><h2 id="recent-drafts-title" className="card-title">최근 생성한 블로그(원문)</h2><p className="card-caption">새 글 만들기 화면에서 바로 다시 불러와 수정할 수 있습니다.</p></div><button type="button" className="history-refresh" onClick={() => openMenu("history")}>전체 생성 기록</button></div>{history.length === 0 ? <p className="history-empty">아직 생성한 블로그(원문)이 없습니다.</p> : <div className="history-list">{history.slice(0, 5).map((draft) => <button type="button" key={draft.id} className="history-item" onClick={() => reuseDraft(draft)}><span><strong>{draft.title}</strong><small>{draft.topic}</small></span><time>{draft.created_at ? new Date(draft.created_at).toLocaleDateString("ko-KR") : "방금"}</time></button>)}</div>}</section></>
  );
}

// BLC-08a (2026-10-22): 「자료부터 집필」로 만든 원고만 — 승인한 근거와 출처를 보여 준다(다른 원고에는 표시 없음).
function GroundingSources({ report }: { report: unknown }) {
  const grounding = report && typeof report === "object" ? (report as { grounding?: { keyword?: string; points?: { text: string; quote: string; title: string; link: string }[] } }).grounding : undefined;
  if (!grounding?.points?.length) return null;
  return <section className="card" aria-labelledby="grounding-sources-title">
    <div className="card-head"><h2 id="grounding-sources-title" className="card-title">사용한 근거 {grounding.points.length}개</h2><span className="card-caption">자료부터 집필 · {grounding.keyword}</span></div>
    <p className="freshness-note">승인한 근거만 사실로 쓰도록 지시했습니다. 인용 확인은 전체 사실 확인·표절 판정이 아니니 발행 전에 직접 확인해주세요.</p>
    <ol>{grounding.points.map((p, i) => <li key={i}>{p.text} <small>— 「{p.quote}」 {p.link ? <a href={p.link} target="_blank" rel="noreferrer">{p.title || "출처"}</a> : p.title}</small></li>)}</ol>
  </section>;
}

// v2.01: 「내 사진」 고르기 — 버튼 모양 label 안에 숨긴 파일 입력(JPG·PNG·WebP). 고른 뒤 값을 비워 같은 파일도 다시 고를 수 있게.
function PhotoPicker({ label, disabled, onPick }: { label: string; disabled: boolean; onPick: (file: File) => void }) {
  return <label className={`text-button photo-picker${disabled ? " is-disabled" : ""}`} aria-disabled={disabled}>{label}<input type="file" accept="image/jpeg,image/png,image/webp" hidden disabled={disabled} onChange={(event) => { const file = event.target.files?.[0]; event.target.value = ""; if (file) onPick(file); }} /></label>;
}
