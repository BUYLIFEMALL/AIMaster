"use client";

// 텍스트·분석 플랫폼(2026-11-23 주인님): 세 회사 키 + 최신 모델순 선택. 누르면 바로 저장되고 글 기능 네 곳이 따른다.
import { useEffect, useState } from "react";
import { ExternalLink } from "lucide-react";
import { TEXT_CHOICES, TEXT_CHOICE_PROVIDERS, findTextChoice, type TextChoice } from "@/lib/textChoice";
import { KEY_INFO, KeyInput, type DeleteKey, type MaskedKeys, type SaveKey } from "./KeyInput";
import { TextKeyCard } from "./TextKeyCard";

const NAME = { openai: "OpenAI", gemini: "Gemini" } as const;

export function TextModelBox({ keys, onSaveKey, onDeleteKey }: { keys: MaskedKeys | null; onSaveKey: SaveKey; onDeleteKey?: DeleteKey }) {
  const [saved, setSaved] = useState<string | null | undefined>(undefined);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);

  useEffect(() => {
    fetch("/api/text-model", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : Promise.reject()))
      .then((d) => setSaved(d.model))
      .catch(() => setMessage({ ok: false, text: "저장한 모델을 불러오지 못했습니다." }));
  }, []);

  async function choose(model: TextChoice) {
    setBusy(true);
    setMessage(null);
    try {
      const res = await fetch("/api/text-model", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ model: model.id }) });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "저장하지 못했습니다.");
      setSaved(data.model);
      setMessage({ ok: true, text: `${model.name}(으)로 저장했습니다.` });
    } catch (e) {
      setMessage({ ok: false, text: e instanceof Error ? e.message : "저장하지 못했습니다." });
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <div className="rounded-xl border border-sky-500/40 bg-sky-500/10 p-3">
        <p className="text-[11px] text-if-muted">지금 쓰는 텍스트·분석 모델</p>
        <p className="text-sm font-bold text-sky-200" data-current-text-model>
          {saved === undefined ? "확인 중..." : findTextChoice(saved)?.name ?? "아직 고르지 않음 — 캡션·일과는 Gemini 3.8 Flash, 프롬프트는 Claude Sonnet 5.5"}
        </p>
        {message && <p role="status" className={`mt-1 text-[11px] ${message.ok ? "text-emerald-400" : "text-rose-300"}`}>{message.text}</p>}
      </div>
      <div className="grid items-start gap-3 lg:grid-cols-3">
        {TEXT_CHOICE_PROVIDERS.map((p) => (
          <section key={p} data-text-provider={p} className="space-y-2 rounded-2xl border border-sky-500/25 bg-if-surface p-4">
            {p === "anthropic" ? <TextKeyCard /> : (
              <>
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-sm font-bold text-if-text">{NAME[p]}</h3>
                  {keys && <span className={`text-[11px] font-bold ${keys[p] ? "text-emerald-400" : "text-rose-300"}`}>{keys[p] ? "등록됨" : "키 필요"}</span>}
                </div>
                <p className="text-[11px] text-if-muted">글·분석과 이미지가 같은 키를 씁니다</p>
                <KeyInput provider={p} masked={keys?.[p]} onSave={onSaveKey} onDelete={onDeleteKey} id={`aif-settings-key-${p}`} />
                <a href={KEY_INFO[p].console} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-[11px] font-semibold text-sky-300 hover:underline">
                  {NAME[p]} 키 발급 화면 <ExternalLink className="h-3 w-3" />
                </a>
              </>
            )}
            <div role="radiogroup" aria-label={`${p} 텍스트·분석 모델`} className="space-y-1.5 border-t border-if-border pt-2">
              {TEXT_CHOICES.filter((m) => m.provider === p).map((m) => {
                const selected = saved === m.id;
                return (
                  <button key={m.id} type="button" role="radio" aria-checked={selected} data-text-model={m.id} disabled={busy} onClick={() => void choose(m)}
                    className={`flex w-full items-start gap-2 rounded-lg border px-3 py-2 text-left cursor-pointer ${selected ? "border-sky-400 bg-sky-500/15 text-sky-200" : "border-if-border bg-if-raised text-if-text hover:border-if-muted"}`}>
                    <span className={`mt-0.5 h-3 w-3 shrink-0 rounded-full border-2 ${selected ? "border-sky-400 bg-sky-400" : "border-if-muted"}`} />
                    <span className="min-w-0">
                      <span className="block text-xs font-bold">{m.name}</span>
                      <span className="block text-[11px] text-if-muted">{m.note}</span>
                    </span>
                  </button>
                );
              })}
            </div>
          </section>
        ))}
      </div>
    </>
  );
}
