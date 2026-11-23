"use client";

// 플랫폼별 글 한 번에(2026-11-23). 만들면 쓰레드·쇼츠 올리기 칸에 채워지고, 블로그 글은 복사해서 쓴다.
import { useState } from "react";
import { Copy, ExternalLink, Sparkles } from "lucide-react";
import { BlogPublishPanel } from "./BlogPublishPanel";
import { BLOG_TARGETS, blogClipboardText, TEXT_FIELDS, type PlatformTextSet, type TextsInput } from "@/lib/platformTexts";

type Props = { source: Partial<TextsInput>; texts: PlatformTextSet | null; onTexts: (texts: PlatformTextSet) => void; /** 지금 사진의 갤러리 번호·페르소나(블로그 올리기) */ photoId?: string; personaId?: string };

export function PlatformTexts({ source, texts, onTexts, photoId, personaId }: Props) {
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  async function make() {
    setBusy(true);
    setMessage("");
    try {
      const res = await fetch("/api/platform-texts", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(source) });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "만들지 못했습니다.");
      onTexts(data.texts);
      setMessage("만든 글을 쓰레드·쇼츠 칸에 넣었습니다. 이 글은 갤러리에 저장되지 않으니 필요하면 복사해 두세요.");
    } catch (e) {
      setMessage(e instanceof Error ? e.message : "만들지 못했습니다.");
    } finally {
      setBusy(false);
    }
  }

  async function copy(label: string, value: string) {
    try {
      await navigator.clipboard.writeText(value);
      setMessage(`${label}을(를) 복사했습니다.`);
    } catch {
      setMessage("글을 직접 선택해 복사해 주세요.");
    }
  }

  async function sendBlog(name: string, url: string) {
    if (!texts) return;
    // 새 탭은 클릭 직후 바로 연다(복사를 기다리면 팝업 차단에 걸릴 수 있음)
    window.open(url, "_blank", "noopener,noreferrer");
    try {
      await navigator.clipboard.writeText(blogClipboardText(texts));
      setMessage(`블로그 글을 복사하고 ${name}을(를) 새 탭으로 열었습니다. 글쓰기 칸에 붙여 넣으세요.`);
    } catch {
      setMessage(`${name}을(를) 열었습니다. 블로그 제목·본문은 위에서 직접 복사해 주세요.`);
    }
  }

  return (
    <div data-platform-texts className="space-y-2 rounded-xl border border-sky-500/40 bg-sky-500/10 p-3.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs font-bold text-sky-200">플랫폼별 글 한 번에</p>
        <button type="button" data-make-texts onClick={() => void make()} disabled={busy || !(source.caption || source.story)}
          className="inline-flex items-center gap-1 rounded-lg if-gradient px-3 py-1.5 text-[11px] font-bold text-white disabled:opacity-40 cursor-pointer">
          <Sparkles className="h-3.5 w-3.5" /> {busy ? "만드는 중..." : "쓰레드·블로그·유튜브 글 만들기"}
        </button>
      </div>
      <p className="text-[11px] text-if-muted">저장한 텍스트·분석 모델의 본인 키로 한 번 호출합니다.</p>
      {message && <p role="status" className="text-[11px] text-if-text break-keep">{message}</p>}
      {texts && TEXT_FIELDS.map(({ key, label }) => (
        <details key={key} className="rounded-lg border border-if-border bg-if-surface p-2.5">
          <summary className="cursor-pointer text-[11px] font-bold text-if-text">{label}</summary>
          <p className="mt-2 whitespace-pre-wrap break-words text-xs text-if-text">{texts[key]}</p>
          <button type="button" onClick={() => void copy(label, texts[key])} className="mt-2 inline-flex items-center gap-1 text-[11px] font-semibold text-sky-300 cursor-pointer">
            <Copy className="h-3 w-3" /> 복사
          </button>
        </details>
      ))}
      {texts && (
        <div data-blog-send className="flex flex-wrap items-center gap-1.5 rounded-lg border border-if-border bg-if-surface p-2.5">
          <span className="text-[11px] font-bold text-if-text">블로그로 보내기</span>
          {BLOG_TARGETS.map((t) => (
            <button key={t.key} type="button" data-blog-target={t.key} onClick={() => void sendBlog(t.name, t.url)}
              className="inline-flex items-center gap-1 rounded-lg border border-sky-500/50 px-2.5 py-1 text-[11px] font-semibold text-sky-200 cursor-pointer">
              <ExternalLink className="h-3 w-3" /> {t.name}
            </button>
          ))}
          <span className="w-full text-[11px] text-if-muted break-keep">제목·본문을 복사하고 그 프로그램을 새 탭으로 엽니다. 거기서 붙여 넣고 회원님이 고른 방식(발행 전까지·바로·예약)으로 올리세요.</span>
        </div>
      )}
      {texts && <BlogPublishPanel title={texts.blogTitle} body={texts.blogBody} photoId={photoId} personaId={personaId} />}
    </div>
  );
}
