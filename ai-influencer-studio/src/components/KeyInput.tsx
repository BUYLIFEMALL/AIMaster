"use client";

import { useState } from "react";
import { PROVIDER_NAME, type ImageProvider } from "@/lib/imageModels";
import { SECRET_INPUT } from "./secretInput";

export type MaskedKeys = Record<ImageProvider, string | null>;
export type SaveKey = (provider: ImageProvider, key: string) => Promise<boolean>;
export type DeleteKey = (provider: ImageProvider) => Promise<boolean>;

export const KEY_INFO: Record<ImageProvider, { use: string; placeholder: string; guide: string; console: string }> = {
  gemini: { use: "Gemini 화보 · 캡션 · 일과 기획", placeholder: "AIzaSy...", guide: "f442cd37-f1e0-42a7-a3de-f9a9acf47cc4", console: "https://aistudio.google.com/app/apikey" },
  openai: { use: "GPT Image 직접 생성", placeholder: "sk-...", guide: "1c5c24e2-15d4-49b8-b907-0ac6843dee3a", console: "https://platform.openai.com/api-keys" },
  replicate: { use: "Seedream 5.0 Pro · Grok 2.0(사진 1장)", placeholder: "r8_...", guide: "78a00b16-eef5-42be-810b-80c513d57ab4", console: "https://replicate.com/account/api-tokens" },
  fal: { use: "MAI 2.7 · Grok 2.0(사진 5장) · Seedream 5.0 Pro/5.5 · Z-Image Turbo(테스트용)", placeholder: "fal 키", guide: "f5f46fea-6eb4-4886-a006-e89c486cc2f8", console: "https://fal.ai/dashboard/keys" },
};

/** 화면 안 키 입력 한 줄(모델 목록·설정 화면 공용). 팝업을 띄우지 않는다 */
export function KeyInput({ provider, masked, onSave, onDelete, id }: { provider: ImageProvider; masked: string | null | undefined; onSave: SaveKey; onDelete?: DeleteKey; id: string }) {
  const [value, setValue] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  /** 지우기는 두 번 눌러야 한다(공용 키라 다른 프로그램에서도 사라짐). 브라우저 확인 창은 쓰지 않는다 */
  const [confirming, setConfirming] = useState(false);
  const name = PROVIDER_NAME[provider];

  async function save() {
    const key = value.trim();
    if (!key || busy) return;
    setBusy(true);
    setMessage(null);
    const ok = await onSave(provider, key);
    setBusy(false);
    if (ok) setValue("");
    setMessage({ ok, text: ok ? `${name} API 키를 저장했습니다.` : "저장하지 못했습니다. 키를 확인해 주세요." });
  }

  async function remove() {
    if (!onDelete || busy) return;
    setBusy(true);
    setMessage(null);
    const ok = await onDelete(provider);
    setBusy(false);
    setConfirming(false);
    setMessage({ ok, text: ok ? `${name} API 키를 지웠습니다.` : "지우지 못했습니다. 잠시 뒤 다시 시도해 주세요." });
  }

  return (
    <div className="space-y-1">
      <div className="flex gap-1.5">
        <input
          {...SECRET_INPUT}
          id={id}
          name={id}
          value={value}
          onChange={(e) => setValue(e.target.value)}
          onKeyDown={(e) => { if (e.key === "Enter") void save(); }}
          placeholder={masked ? `등록됨 ${masked} · 바꾸려면 새 키 입력` : `${name} API 키 입력 (${KEY_INFO[provider].placeholder})`}
          aria-label={`${name} API 키`}
          className="min-w-0 flex-1 rounded-lg border border-if-border bg-if-raised px-2.5 py-1.5 font-mono text-[11px] text-if-text placeholder:text-if-muted focus:border-pink-500 focus:outline-hidden"
        />
        <button
          type="button"
          onClick={() => void save()}
          disabled={busy || !value.trim()}
          className="shrink-0 rounded-lg bg-pink-500 px-3 py-1.5 text-[11px] font-bold text-white disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
        >
          {busy ? "저장 중" : "저장"}
        </button>
      </div>
      {masked && onDelete && (
        confirming ? (
          <div className="flex flex-wrap items-center gap-1.5 rounded-lg border border-rose-500/40 bg-rose-500/10 p-2">
            <span className="w-full text-[11px] text-rose-200 break-keep">이 키는 다른 AIMaster 프로그램에서도 함께 쓰는 키라, 지우면 그 프로그램들에서도 사라집니다.</span>
            <button type="button" data-key-delete-confirm onClick={() => void remove()} disabled={busy}
              className="rounded-lg bg-rose-500 px-2.5 py-1 text-[11px] font-bold text-white disabled:opacity-40 cursor-pointer">
              {busy ? "지우는 중" : "정말 지우기"}
            </button>
            <button type="button" onClick={() => setConfirming(false)} disabled={busy}
              className="rounded-lg border border-if-border px-2.5 py-1 text-[11px] font-semibold text-if-text cursor-pointer">
              취소
            </button>
          </div>
        ) : (
          <button type="button" data-key-delete onClick={() => { setMessage(null); setConfirming(true); }}
            className="text-[11px] font-semibold text-rose-300 hover:underline cursor-pointer">
            등록한 키 지우기
          </button>
        )
      )}
      {message && <p role="status" className={`text-[11px] ${message.ok ? "text-emerald-400" : "text-rose-300"}`}>{message.text}</p>}
    </div>
  );
}
