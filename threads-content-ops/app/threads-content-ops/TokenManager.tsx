"use client";

import { useState } from "react";
import { Check, Copy, KeyRound, Trash2 } from "lucide-react";
import GoldButton from "@/components/ui/GoldButton";
import { createThreadsContentOpsToken, revokeThreadsContentOpsToken } from "./actions";

type TokenRow = {
  id: string;
  label: string | null;
  created_at: string;
  last_used_at: string | null;
};

function formatDateTime(value: string | null) {
  return value ? new Date(value).toLocaleString("ko-KR", { timeZone: "Asia/Seoul" }) : "아직 사용하지 않음";
}

export default function TokenManager({ initialTokens }: { initialTokens: TokenRow[] }) {
  const [tokens, setTokens] = useState(initialTokens);
  const [label, setLabel] = useState("");
  const [issuedToken, setIssuedToken] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState("");
  const [isCreating, setIsCreating] = useState(false);
  const [revokingId, setRevokingId] = useState<string | null>(null);

  async function createToken() {
    if (isCreating) return;
    setIsCreating(true);
    setError("");
    const result = await createThreadsContentOpsToken(label.trim());
    setIsCreating(false);
    if ("error" in result) {
      setError(result.error);
      return;
    }

    setIssuedToken(result.token);
    setTokens((current) => [
      { id: result.id, label: label.trim() || null, created_at: result.createdAt, last_used_at: null },
      ...current,
    ]);
    setLabel("");
    setCopied(false);
  }

  async function copyToken() {
    if (!issuedToken) return;
    try {
      await navigator.clipboard.writeText(issuedToken);
      setCopied(true);
    } catch {
      setError("클립보드에 복사하지 못했습니다. 토큰을 직접 선택해 복사해 주세요.");
    }
  }

  async function revokeToken(id: string) {
    if (revokingId) return;
    setRevokingId(id);
    setError("");
    const result = await revokeThreadsContentOpsToken(id);
    setRevokingId(null);
    if ("error" in result) {
      setError(result.error);
      return;
    }
    setTokens((current) => current.filter((token) => token.id !== id));
  }

  return (
    <div className="space-y-4">
      {issuedToken && (
        <div className="rounded-xl border border-gold/30 bg-gold/5 p-4" role="status">
          <p className="mb-2 text-xs text-gold">이 토큰은 지금 한 번만 표시됩니다. 데스크톱 앱에 바로 붙여넣어 주세요.</p>
          <div className="flex flex-wrap items-center gap-2">
            <code className="min-w-0 flex-1 break-all rounded-lg bg-black/30 px-3 py-2 text-xs text-white">{issuedToken}</code>
            <button type="button" onClick={copyToken} className="inline-flex min-h-11 shrink-0 items-center gap-1 rounded-lg bg-gold/20 px-3 py-2 text-xs text-gold hover:bg-gold/30">
              {copied ? <Check size={14} /> : <Copy size={14} />}
              {copied ? "복사됨" : "복사"}
            </button>
          </div>
        </div>
      )}

      <div className="flex flex-wrap gap-2">
        <input
          value={label}
          onChange={(event) => setLabel(event.target.value)}
          maxLength={100}
          aria-label="사용 기기 이름 (선택)"
          placeholder="사용 기기 이름 (선택)"
          className="input-dark min-h-11 min-w-[200px] flex-1"
        />
        <GoldButton type="button" size="sm" onClick={createToken} disabled={isCreating} className="min-h-11">
          <KeyRound size={14} className="mr-1" />
          {isCreating ? "발급 중" : "연동 토큰 발급"}
        </GoldButton>
      </div>

      {error && <p className="text-xs text-red-400" role="alert">{error}</p>}

      {tokens.length === 0 ? (
        <p className="text-sm text-subtext">발급된 연동 토큰이 없습니다.</p>
      ) : (
        <ul className="space-y-2">
          {tokens.map((token) => (
            <li key={token.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-white/10 p-3">
              <div className="min-w-0 flex-1">
                <p className="text-sm text-white">{token.label || "이름 없는 기기"}</p>
                <p className="text-xs text-subtext">발급 {formatDateTime(token.created_at)} · 마지막 사용 {formatDateTime(token.last_used_at)}</p>
              </div>
              <button
                type="button"
                disabled={revokingId === token.id}
                onClick={() => revokeToken(token.id)}
                className="inline-flex min-h-11 shrink-0 items-center gap-1 rounded-lg px-3 text-xs text-red-400 hover:bg-red-500/10 hover:text-red-300 disabled:opacity-50"
              >
                <Trash2 size={13} /> {revokingId === token.id ? "폐기 중…" : "폐기"}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
