"use client";

// 워드프레스·구글 블로그 올리기(2026-11-23, SNS 담당 CC-SNS-01) — 「플랫폼별 글」의 블로그 제목·본문 + 지금 사진(워드프레스 대표 이미지, 구글 블로그 본문 맨 위 — 2026-11-24).
// 블로그 핵심 지침: 회원이 고른 방식(발행 전까지=초안 / 바로 발행 / 예약)으로만. 연결은 wp-blogger-auto에서 한 번(공용 연결 재사용).
import { useState } from "react";
import { ExternalLink, Send } from "lucide-react";
import { BLOG_NAME, BLOG_PLATFORMS, type BlogPlatform } from "@/lib/blog/blogRules";

type Mode = "draft" | "publish" | "schedule";
type Props = { title: string; body: string; photoId?: string; personaId?: string };

const MODE_NAME: Record<Mode, string> = { draft: "발행 전까지(초안)", publish: "바로 발행", schedule: "예약" };
const CONNECT_URL = "https://wp-blogger-auto.buylife.xyz/connect";

export function BlogPublishPanel({ title, body, photoId, personaId }: Props) {
  const [platform, setPlatform] = useState<BlogPlatform>("wordpress");
  const [mode, setMode] = useState<Mode>("draft");
  const [at, setAt] = useState("");
  const [ok, setOk] = useState(false);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<{ ok: boolean; text: string; url?: string | null } | null>(null);
  const needConfirm = mode !== "draft";

  async function send() {
    setBusy(true);
    setNote(null);
    try {
      const res = await fetch("/api/blog-publish", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ platform, mode, title, body, photoId, personaId, scheduledAt: mode === "schedule" && at ? new Date(at).toISOString() : undefined }),
      }).catch(() => { throw new Error(`응답이 끊겨 결과를 모릅니다. 다시 누르기 전에 ${BLOG_NAME[platform]} 관리 화면에서 확인해 주세요.`); });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || `${BLOG_NAME[platform]}에 올라갔는지 확인하지 못했습니다. 관리 화면에서 먼저 확인해 주세요.`);
      const done = data.status === "draft" ? "초안으로 저장했습니다(공개 안 됨)." : data.status === "scheduled" ? `${new Date(data.scheduledAt).toLocaleString("ko-KR")}에 공개되도록 예약했습니다.` : "발행했습니다.";
      setNote({ ok: true, text: `${BLOG_NAME[platform]}: ${done}`, url: data.url });
      setOk(false);
    } catch (e) {
      setNote({ ok: false, text: e instanceof Error ? e.message : "처리하지 못했습니다." });
    } finally {
      setBusy(false);
    }
  }

  return (
    <div data-blog-publish className="space-y-2 rounded-lg border border-if-border bg-if-surface p-2.5">
      <p className="text-[11px] font-bold text-if-text">워드프레스·구글 블로그에 바로 올리기</p>
      <div className="flex flex-wrap gap-1.5">
        {BLOG_PLATFORMS.map((p) => (
          <button key={p} type="button" data-blog-platform={p} aria-pressed={platform === p} disabled={busy} onClick={() => { setPlatform(p); setOk(false); }}
            className={`rounded-lg border px-2.5 py-1 text-[11px] font-semibold ${platform === p ? "border-sky-400 bg-sky-500/20 text-sky-100" : "border-if-border text-if-muted"}`}>
            {BLOG_NAME[p]}
          </button>
        ))}
      </div>
      <div role="radiogroup" aria-label="발행 방식" className="flex flex-wrap gap-1.5">
        {(Object.keys(MODE_NAME) as Mode[]).map((m) => (
          <label key={m} className="flex items-center gap-1 text-[11px] text-if-text">
            <input type="radio" name="blog-mode" data-blog-mode={m} checked={mode === m} disabled={busy} onChange={() => { setMode(m); setOk(false); }} /> {MODE_NAME[m]}
          </label>
        ))}
      </div>
      {mode === "schedule" && (
        <input type="datetime-local" value={at} disabled={busy} aria-label="블로그 예약 시각" onChange={(e) => setAt(e.target.value)}
          className="w-full rounded-lg border border-if-border bg-if-surface px-2 py-1.5 text-[11px] text-if-text" />
      )}
      {needConfirm && (
        <label className="flex items-start gap-1.5 text-[11px] text-if-text">
          <input type="checkbox" data-blog-confirm checked={ok} disabled={busy} onChange={(e) => setOk(e.target.checked)} className="mt-0.5" />
          <span>{mode === "publish" ? "지금 바로 공개되는 것을 확인했어요." : "예약 시각에 공개되는 것을 확인했어요."}</span>
        </label>
      )}
      <button type="button" data-blog-send-now onClick={() => void send()} disabled={busy || !title.trim() || !body.trim() || (needConfirm && !ok) || (mode === "schedule" && !at)}
        className="flex w-full items-center justify-center gap-1 rounded-lg if-gradient px-3 py-1.5 text-[11px] font-semibold text-white disabled:opacity-50">
        <Send className="h-3 w-3" /> {busy ? "보내는 중..." : `${BLOG_NAME[platform]}에 ${MODE_NAME[mode]}`}
      </button>
      <p className="text-[11px] text-if-muted break-keep">
        연결은 <a href={CONNECT_URL} target="_blank" rel="noopener noreferrer" className="text-sky-300 underline">AI 워드프레스·구글블로그 자동화</a>에서 한 번 하면 됩니다. 지금 사진을 워드프레스는 대표 이미지로, 구글 블로그는 본문 맨 위에 함께 올립니다(구글 블로그 초안에는 사진이 들어가지 않습니다 — 발행·예약 때 함께, 발행한 글의 사진은 1년 보관). 실패해도 자동으로 다시 보내지 않습니다.
      </p>
      {note && (
        <p role={note.ok ? "status" : "alert"} className={`text-[11px] break-keep ${note.ok ? "text-emerald-400" : "text-red-400"}`}>
          {note.text}{" "}
          {note.url?.startsWith("https://") && <a href={note.url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-0.5 underline">보기 <ExternalLink className="h-3 w-3" /></a>}
        </p>
      )}
    </div>
  );
}
