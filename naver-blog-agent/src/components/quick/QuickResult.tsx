"use client";

import React, { useState } from "react";
import { Send, Loader2, CheckCircle2, RefreshCw } from "lucide-react";
import NaverPublishSettings from "@/components/NaverPublishSettings";
import PostReviewGate from "@/components/PostReviewGate";
import { postReviewSnapshot } from "@/lib/postReviewSnapshot";
import { bodyImageAt, generatedDraftImages } from "@/lib/draftImages";
import type { PostSaveClient } from "@/lib/postSaveClient";
import { latestQuickPost, type QuickPost, type QuickPostState } from "@/lib/quickPostRefresh";

export type { QuickPost } from "@/lib/quickPostRefresh";

// E-4 간편 결과 화면: 미리보기 → 발행 설정 → 최종 확인 → 확장 작업 대기 전송. 세부 편집은 전체 기능(콘텐츠 생성 화면).
// 2026-11-25: 「최신 상태 불러오기」 — 확장이 상태를 바꾼 뒤(실패·완료) 최신 원고와 저장 번호를 다시 받아 재전송 충돌을 풀고 확장 결과를 한 줄로 보여 줌.
export default function QuickResult({ post, saver, onChange, onReload }: { post: QuickPost; saver: PostSaveClient; onChange: (post: QuickPost) => void; onReload: (post: QuickPost, from: PostSaveClient, fromRevision: string | undefined) => boolean }) {
  const [publishingBlocked, setPublishingBlocked] = useState(true);
  const [reviewBlocked, setReviewBlocked] = useState(true);
  const [publishSummary, setPublishSummary] = useState("");
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<{ ok: boolean; text: string } | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [state, setState] = useState<Pick<QuickPostState, "text" | "tone"> | null>(null);
  const refresh = async (afterConflict = false) => {
    if (refreshing) return;
    setRefreshing(true);
    const from = saver;
    const fromRevision = saver.revision;
    try {
      const response = await fetch("/api/posts", { cache: "no-store" });
      const latest = latestQuickPost(response.ok ? (await response.json())?.posts : null, post.id);
      if (!latest) { setNotice({ ok: false, text: "최신 원고를 불러오지 못했습니다. 잠시 뒤 「최신 상태 불러오기」를 다시 눌러 주세요." }); return; }
      if (!onReload(latest.post, from, fromRevision)) return; // 그사이 새 원고가 만들어졌으면 늦은 응답은 버림
      setState({ text: latest.text, tone: latest.tone });
      setNotice(afterConflict ? { ok: false, text: "확장 작업으로 원고 상태가 바뀌어 최신 원고를 다시 불러왔습니다. 확인한 뒤 다시 전송해 주세요." } : null);
    } catch {
      setNotice({ ok: false, text: "최신 원고를 불러오지 못했습니다. 잠시 뒤 다시 눌러 주세요." });
    } finally {
      setRefreshing(false);
    }
  };
  const shown = generatedDraftImages(post.images);
  const thumb = shown.find((image) => image.type === "thumbnail");
  // 작성 화면 미리보기와 같은 표시 기호 두 가지: [SECTION - 소제목], [IMAGE INSERT - 설명](본문 이미지 자리)
  let slot = 0;
  const blocks: React.ReactNode[] = [];
  post.content.split(/\n{2,}/).forEach((chunk, i) => {
    const lines = chunk.split("\n");
    let text: string[] = [];
    const flush = (k: string) => { if (text.join("").trim()) blocks.push(<p key={k} className="whitespace-pre-wrap">{text.join("\n").trim()}</p>); text = []; };
    lines.forEach((line, j) => {
      const t = line.trim();
      if (/^\[SECTION/.test(t) && t.endsWith("]")) { flush(`${i}-${j}t`); blocks.push(<h3 key={`${i}-${j}`} className="pt-2 text-base font-bold text-neutral-900">{t.replace(/^\[SECTION\s*-\s*/, "").replace(/\]$/, "")}</h3>); return; }
      if (/^\[IMAGE INSERT/.test(t) && t.endsWith("]")) {
        flush(`${i}-${j}t`);
        const image = bodyImageAt(shown, slot++);
        if (image) blocks.push(<img key={`${i}-${j}`} src={image.url} alt={image.caption} className="w-full rounded-xl border border-neutral-200 object-contain" />);
        return;
      }
      text.push(line);
    });
    flush(`${i}-end`);
  });

  const queue = async () => {
    if (busy || refreshing || reviewBlocked || publishingBlocked) return;
    setBusy(true); setNotice(null);
    try {
      const saved = await saver.save({ blog_id: post.blog_id, category_name: post.category_name, title: post.title, content: post.content, tags: post.tags, images: post.images, status: "queued" });
      onChange({ ...post, save_revision: saved.save_revision });
      setState({ text: "확장 작업 대기 중입니다. 크롬이 열려 있으면 곧 입력을 시작합니다.", tone: "info" });
      setNotice({ ok: true, text: "크롬 확장의 작업 대기에 등록했습니다. 크롬이 열려 있으면 확장이 스마트에디터에 입력을 시작합니다(발행 설정의 진행 방식대로)." });
    } catch (error) {
      const message = error instanceof Error ? error.message : "작업 대기 등록에 실패했습니다.";
      setNotice({ ok: false, text: message });
      if (message.includes("원고가 변경됐습니다")) await refresh(true);
    } finally {
      setBusy(false);
    }
  };

  return (
    <section id="quick-result" className="space-y-4">
      <div className="rounded-2xl border border-neutral-200 bg-white p-5 shadow-2xs">
        <p className="text-[11px] font-bold text-emerald-700">⑤ 완성 원고 미리보기 · 보관함에 저장됨</p>
        <h2 className="mt-1 text-xl font-bold text-neutral-900">{post.title}</h2>
        {thumb && <img src={thumb.url} alt={thumb.caption} className="mt-3 w-full rounded-xl border border-neutral-200 object-contain" />}
        <div className="mt-4 space-y-3 text-sm leading-7 text-neutral-800">{blocks}</div>
        {post.tags.length > 0 && <p className="mt-3 text-xs text-emerald-700">{post.tags.map((tag) => `#${tag}`).join(" ")}</p>}
        <p className="mt-3 text-[11px] text-neutral-500">문장·이미지를 하나씩 고치려면 에이전트 전체 기능(콘텐츠 생성 화면)을 이용하세요.</p>
      </div>

      <NaverPublishSettings postId={post.id} saveRevision={post.save_revision} onBlockingChange={setPublishingBlocked} onSummary={setPublishSummary} onSaved={(tags, saved, expected) => {
        saver.adopt(saved, expected);
        onChange({ ...post, tags, save_revision: saved.save_revision });
      }} />
      <PostReviewGate key={post.id} postId={post.id} snapshot={postReviewSnapshot(post)} onBlockingChange={setReviewBlocked} />

      <div className="flex flex-col gap-2 rounded-2xl border border-emerald-200 bg-emerald-50/40 p-4 sm:flex-row sm:items-center">
        <div className="text-xs text-neutral-600">
          <p>위에서 포스팅 방식을 고르고 저장한 뒤 최종 원고를 직접 확인하면 네이버 입력을 시작할 수 있습니다.</p>
          {publishSummary && <p className="mt-1 font-semibold text-emerald-700">전송하면: {publishSummary}</p>}
        </div>
        <button type="button" onClick={queue} disabled={busy || refreshing || reviewBlocked || publishingBlocked}
          className="sm:ml-auto inline-flex shrink-0 items-center justify-center gap-1.5 rounded-xl bg-emerald-600 px-5 py-2.5 text-sm font-bold text-white disabled:opacity-40">
          {busy ? <Loader2 size={15} className="animate-spin" /> : <Send size={15} />} ⑥ 네이버 확장 작업 대기에 전송
        </button>
      </div>
      <div className="flex flex-wrap items-center gap-2 text-xs">
        <button type="button" onClick={() => refresh()} disabled={refreshing || busy}
          className="inline-flex items-center gap-1 rounded-lg border border-neutral-300 bg-white px-3 py-1.5 font-semibold text-neutral-700 disabled:opacity-40">
          <RefreshCw size={13} className={refreshing ? "animate-spin" : ""} /> 최신 상태 불러오기
        </button>
        {state && <span className={state.tone === "warn" ? "text-rose-600" : state.tone === "ok" ? "text-emerald-700" : "text-neutral-600"}>{state.text}</span>}
      </div>
      {notice && <p className={`flex items-start gap-1.5 text-xs ${notice.ok ? "text-emerald-700" : "text-rose-600"}`}>{notice.ok && <CheckCircle2 size={14} className="mt-0.5 shrink-0" />}{notice.text}</p>}
    </section>
  );
}
