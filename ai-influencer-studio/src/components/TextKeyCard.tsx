"use client";

// Claude 키 칸(2026-11-23) — 「프롬프트 AI로 만들기」용. 팝업 없이 전용 페이지 안.
import { useEffect, useState } from "react";
import { ExternalLink } from "lucide-react";
import { SECRET_INPUT } from "./secretInput";

export function TextKeyCard() {
  const [saved, setSaved] = useState<string | null | undefined>(undefined);
  const [value, setValue] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  useEffect(() => {
    fetch("/api/prompt-ideas", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : Promise.reject()))
      .then((d) => setSaved(d.key))
      .catch(() => setMessage("Claude 키 상태를 불러오지 못했습니다."));
  }, []);

  async function save() {
    setBusy(true);
    setMessage("");
    try {
      const res = await fetch("/api/prompt-ideas", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ apiKey: value.trim() }) });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "저장하지 못했습니다.");
      setSaved(data.key);
      setValue("");
      setMessage("Claude API 키를 저장했습니다.");
    } catch (e) {
      setMessage(e instanceof Error ? e.message : "저장하지 못했습니다.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section data-text-key className="space-y-2 rounded-2xl border border-if-border bg-if-surface p-4">
      <div className="flex items-center justify-between gap-2">
        <h3 className="text-sm font-bold text-if-text">Claude (Anthropic)</h3>
        {saved !== undefined && <span className={`text-[11px] font-bold ${saved ? "text-emerald-400" : "text-rose-300"}`}>{saved ? "등록됨" : "키 필요"}</span>}
      </div>
      <p className="text-[11px] text-if-muted">주제·키워드로 프롬프트 만들기</p>
      <div className="flex gap-1.5">
        <input {...SECRET_INPUT} name="aif-anthropic-key" value={value} onChange={(e) => setValue(e.target.value)} aria-label="Claude API 키"
          placeholder={saved ? `등록됨 ${saved} · 바꾸려면 새 키 입력` : "Claude API 키 입력 (sk-ant-...)"}
          className="min-w-0 flex-1 rounded-lg border border-if-border bg-if-raised px-2.5 py-1.5 font-mono text-[11px] text-if-text" />
        <button type="button" onClick={() => void save()} disabled={busy || !value.trim()} className="shrink-0 rounded-lg bg-pink-500 px-3 py-1.5 text-[11px] font-bold text-white disabled:opacity-40 cursor-pointer">{busy ? "저장 중" : "저장"}</button>
      </div>
      {message && <p role="status" className="text-[11px] text-if-text">{message}</p>}
      <a href="https://platform.claude.com/settings/keys" target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-[11px] font-semibold text-pink-400 hover:underline">
        Claude 키 발급 화면 <ExternalLink className="h-3 w-3" />
      </a>
    </section>
  );
}
