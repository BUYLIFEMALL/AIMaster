"use client";

// 플랫폼별 글 한 번에(2026-11-23). 만들면 쓰레드·쇼츠 올리기 칸에 채워지고, 블로그 글은 블로그 자동화의 받는 화면으로 보낸다(A안, 2026-11-24).
import { useEffect, useRef, useState } from "react";
import { Copy, ExternalLink, Sparkles } from "lucide-react";
import { BlogPublishPanel } from "./BlogPublishPanel";
import { BLOG_TARGETS, blogClipboardText, TEXT_FIELDS, type PlatformTextSet, type TextsInput } from "@/lib/platformTexts";
import { blogDraftPayload, importTarget, IMPORT_WAIT_MS, isReadySignal } from "@/lib/blogSend";

type Props = { source: Partial<TextsInput>; texts: PlatformTextSet | null; onTexts: (texts: PlatformTextSet) => void; /** 지금 사진의 갤러리 번호·페르소나(블로그 올리기) */ photoId?: string; personaId?: string };

export function PlatformTexts({ source, texts, onTexts, photoId, personaId }: Props) {
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  /** 블로그로 보내기가 실패했을 때만 「제목·본문 복사」 버튼을 보여 준다 */
  const [blogFallback, setBlogFallback] = useState(false);
  /** 기다리는 중인 받는 창 신호 정리(새로 보내거나 화면을 떠날 때) */
  const stopWaiting = useRef<(() => void) | null>(null);
  useEffect(() => () => stopWaiting.current?.(), []);

  async function make() {
    setBusy(true);
    setMessage("");
    try {
      const res = await fetch("/api/platform-texts", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ...source, historyId: photoId }) });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "만들지 못했습니다.");
      onTexts(data.texts);
      // 2026-11-24 갤러리 사진이면 글이 이 사진에 저장된다(표 aif_platform_texts) — 다시 고르면 그대로 나온다
      setMessage(data.saved
        ? "만든 글을 쓰레드·쇼츠 칸에 넣고, 이 사진의 글로 저장했습니다."
        : "만든 글을 쓰레드·쇼츠 칸에 넣었습니다. 이번 글은 저장하지 못했으니 필요하면 복사해 두세요.");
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

  /**
   * 블로그로 보내기 A안(블로그 담당 CC-BLOG-01 받는 쪽 약속): 회원이 누를 때만, 받는 화면(/write/import)을 새 창으로 연다.
   * noopener를 붙이면 받는 창이 이 창을 찾지 못한다. 그 창이 준비 신호를 보내면 정확한 출처로 글을 한 번만 보낸다(「*」 금지).
   * 받는 화면에서 회원이 「원고로 저장」을 눌러야 원고가 생긴다. 실패 대비로 클립보드 복사는 그대로 한다.
   */
  async function sendBlog(name: string, url: string) {
    if (!texts) return;
    stopWaiting.current?.();
    const payload = blogDraftPayload(texts.blogTitle, texts.blogBody);
    const target = importTarget(url);
    // 새 창은 클릭 직후 바로 연다(복사를 기다리면 팝업 차단에 걸릴 수 있음). 글이 규칙에 맞지 않으면 예전처럼 홈을 열고 복사만
    const win = window.open(payload.ok ? target.url : url, "_blank");
    // 2026-11-24 주인님 「클립보드 자동 복사 빼는 개선 진행해」: 보내기 때 자동으로 복사하지 않는다(브라우저가 권한 확인 창을 띄워
    // 회원도 매번 보고 맥미니 자동 검수도 멈췄다). 실패했을 때만 아래 「제목·본문 복사」 버튼을 보여 주고, 회원이 직접 누를 때 복사한다.
    setBlogFallback(false);
    const copyHint = "아래 「제목·본문 복사」를 눌러 복사한 뒤 붙여 넣어 주세요.";
    if (!payload.ok) {
      setBlogFallback(true);
      return setMessage(`${payload.error} 그래서 ${name}을(를) 열기만 했습니다. ${copyHint}`);
    }
    if (!win) {
      setBlogFallback(true);
      return setMessage(`새 창이 막혀 ${name}을(를) 열지 못했습니다. 브라우저의 팝업 허용 뒤 다시 누르거나, ${copyHint}`);
    }
    setMessage(`${name} 받는 화면을 열었습니다. 준비되면 글을 보냅니다...`);
    let sent = false;
    const onMessage = (event: MessageEvent) => {
      if (sent) return;
      if (!isReadySignal(event, win, target.origin)) return;
      sent = true;
      win.postMessage(payload.message, target.origin);
      stop();
      setMessage(`${name}에 글을 보냈습니다. 그 화면에서 내용을 확인하고 「원고로 저장」을 눌러 주세요.`);
    };
    const timer = window.setTimeout(() => {
      stop();
      if (!sent) {
        setBlogFallback(true);
        setMessage(`${name} 받는 화면이 30초 안에 응답하지 않아 글을 보내지 못했습니다. ${copyHint}`);
      }
    }, IMPORT_WAIT_MS);
    function stop() {
      window.removeEventListener("message", onMessage);
      window.clearTimeout(timer);
      if (stopWaiting.current === stop) stopWaiting.current = null;
    }
    stopWaiting.current = stop;
    window.addEventListener("message", onMessage);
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
          {blogFallback && (
            <button type="button" data-blog-copy onClick={() => void copy("블로그 제목·본문", blogClipboardText(texts))}
              className="inline-flex items-center gap-1 rounded-lg bg-sky-500 px-2.5 py-1 text-[11px] font-bold text-white cursor-pointer">
              <Copy className="h-3 w-3" /> 제목·본문 복사
            </button>
          )}
          <span className="w-full text-[11px] text-if-muted break-keep">그 프로그램의 「받은 글」 화면을 새 창으로 열어 제목·본문을 보냅니다. 거기서 「원고로 저장」을 누른 뒤 회원님이 고른 방식(발행 전까지·바로·예약)으로 올리세요. 보내지 못하면 「제목·본문 복사」 버튼이 나타납니다.</span>
        </div>
      )}
      {texts && <BlogPublishPanel title={texts.blogTitle} body={texts.blogBody} photoId={photoId} personaId={personaId} />}
    </div>
  );
}
