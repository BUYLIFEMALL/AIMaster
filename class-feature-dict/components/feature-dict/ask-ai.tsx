"use client";

import { useState } from "react";
import Link from "next/link";
import { Sparkles } from "lucide-react";
import { APP_URL, MAIN_SITE_URL, loginUrl } from "@/lib/site";

/**
 * 「AI에게 물어보기」 — 이 기능에 대한 질문을 회원 본인 Claude 키로 묻는다.
 * 단추를 누를 때만 한 번 호출한다. 저작권 귀속: BUYLIFE.
 */
const MAX = 500;

export default function AskAi({ id, name }: { id: string; name: string }) {
  const [open, setOpen] = useState(false);
  const [question, setQuestion] = useState("");
  const [loading, setLoading] = useState(false);
  const [answer, setAnswer] = useState("");
  const [error, setError] = useState("");
  const [needKey, setNeedKey] = useState(false);
  const [needLogin, setNeedLogin] = useState(false);

  async function ask() {
    const q = question.trim();
    if (!q || loading) return;
    setLoading(true);
    setAnswer("");
    setError("");
    setNeedKey(false);
    setNeedLogin(false);
    try {
      const res = await fetch("/api/ask", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id, question: q }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error || "AI 답변을 받지 못했어요.");
        setNeedKey(!!data.needKey);
        setNeedLogin(res.status === 401);
        return;
      }
      setAnswer(String(data.answer ?? ""));
    } catch {
      setError("연결이 끊겨 답변을 받지 못했어요. 자동으로 다시 묻지 않으니, 필요하면 한 번 더 눌러 주세요.");
    } finally {
      setLoading(false);
    }
  }

  if (!open) {
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-white/20 px-3 text-xs text-gray-200 transition hover:border-gold/60 hover:text-gold-light"
      >
        <Sparkles size={13} aria-hidden="true" /> AI에게 물어보기
      </button>
    );
  }

  return (
    <div className="rounded-xl border border-white/15 bg-dark/40 p-3">
      <p className="mb-1 text-xs font-semibold text-gray-100">「{name}」에 대해 물어보기</p>
      <p className="mb-2 text-[11px] leading-5 text-gray-400">
        회원님이 등록한 Claude API 키로 한 번 호출되며, 요금은 회원님 Claude 계정에 청구됩니다. 누를 때만 묻습니다.
      </p>
      <textarea
        value={question}
        onChange={(e) => setQuestion(e.target.value.slice(0, MAX))}
        rows={2}
        placeholder="예) 우리 학원 신청서에는 어떤 칸부터 정하면 될까요?"
        className="w-full rounded-lg border border-white/15 bg-black/30 p-2 text-xs text-gray-100 outline-none focus:border-gold/50"
      />
      <div className="mt-2 flex items-center gap-2">
        <button
          type="button"
          onClick={ask}
          disabled={loading || !question.trim()}
          className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-gold/50 px-3 text-xs font-semibold text-gold-light transition hover:bg-gold/10 disabled:cursor-not-allowed disabled:opacity-40"
        >
          {loading ? "답변 기다리는 중…" : "물어보기"}
        </button>
        <span className="text-[11px] text-gray-500">{question.length}/{MAX}자</span>
      </div>
      {error ? (
        <p className="mt-2 text-[11px] leading-5 text-red-300" role="alert">
          {error}{" "}
          {needKey ? <Link href={`${MAIN_SITE_URL}/api-settings`} className="underline">API 설정으로 가기</Link> : null}
          {needLogin ? <Link href={loginUrl(APP_URL)} className="underline">로그인하기</Link> : null}
        </p>
      ) : null}
      {answer ? (
        <div className="mt-2 whitespace-pre-wrap rounded-lg border border-white/10 bg-white/[0.03] p-2 text-xs leading-6 text-gray-100" aria-live="polite">
          {answer}
        </div>
      ) : null}
    </div>
  );
}
