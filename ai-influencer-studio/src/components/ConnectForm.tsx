"use client";

// 플랫폼 카드 안 연결 칸(2026-11-23): 본인 앱 값 저장 → 바로 연결. 팝업 없이 새 탭, 돌아오면 상태를 다시 읽는다.
import { useState } from "react";
import { Copy, ExternalLink } from "lucide-react";
import { CONNECT_APPS, type ConnectKey } from "@/lib/connectApps";
import { SECRET_INPUT } from "./secretInput";

export type AppState = { id: string | null; hasSecret: boolean };
type Props = { platform: ConnectKey; app?: AppState; connected: boolean; programUrl: string | null; onSaved: () => void };

const FIELD = "w-full rounded-lg border border-if-border bg-if-raised px-2.5 py-1.5 text-[11px] text-if-text";

export function ConnectForm({ platform, app, connected, programUrl, onSaved }: Props) {
  const meta = CONNECT_APPS[platform];
  const ready = !!app?.id && app.hasSecret;
  const [editing, setEditing] = useState(false);
  const [id, setId] = useState("");
  const [secret, setSecret] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  async function save() {
    setBusy(true);
    setMessage("");
    try {
      const res = await fetch("/api/connect", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ platform, id: id.trim(), secret: secret.trim() }) });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "저장하지 못했습니다.");
      setId("");
      setSecret("");
      setMessage("저장했습니다. 이제 연결을 눌러 주세요.");
      onSaved();
    } catch (e) {
      setMessage(e instanceof Error ? e.message : "저장하지 못했습니다.");
    } finally {
      setBusy(false);
    }
  }

  async function copy() {
    try {
      await navigator.clipboard.writeText(meta.redirect);
      setMessage("콜백 주소를 복사했습니다.");
    } catch {
      setMessage("주소를 직접 선택해 복사해 주세요.");
    }
  }

  return (
    <div data-connect-form={platform} className="space-y-2 border-t border-if-border pt-2">
      <div className="flex flex-wrap items-center gap-2">
        {ready && (
          <a data-connect-start href={`/api/connect/start?platform=${platform}`} target="_blank" rel="noopener noreferrer"
            className="inline-flex items-center gap-1 rounded-lg if-gradient px-3 py-1.5 text-[11px] font-bold text-white">
            {connected ? "다시 연결" : "바로 연결"} <ExternalLink className="h-3 w-3" />
          </a>
        )}
        <button type="button" data-connect-edit aria-expanded={editing} onClick={() => setEditing(!editing)} className="rounded-lg border border-if-border px-3 py-1.5 text-[11px] font-bold text-if-text cursor-pointer">
          {ready ? "앱 설정" : "본인 앱 등록"}
        </button>
      </div>

      {editing && (
        <div className="space-y-1.5">
          <a href={meta.consoleUrl} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-400 hover:underline">
            1. 개발자 콘솔에서 본인 앱 열기 <ExternalLink className="h-3 w-3" />
          </a>
          <p className="text-[11px] text-if-muted">2. 앱의 리디렉션 URI에 아래 주소 등록</p>
          <div className="flex items-start gap-1">
            <code className="min-w-0 flex-1 break-all rounded bg-if-raised p-1.5 text-[10px] text-if-text">{meta.redirect}</code>
            <button type="button" aria-label="콜백 주소 복사" onClick={copy} className="p-1.5 text-if-muted cursor-pointer"><Copy className="h-3.5 w-3.5" /></button>
          </div>
          <p className="text-[11px] text-if-muted">3. 앱 값 저장(다른 프로그램과 함께 쓰며, 바꾸면 다시 연결이 필요합니다)</p>
          <input value={id} onChange={(e) => setId(e.target.value)} autoComplete="off" name={`aif-app-id-${platform}`} aria-label={meta.idLabel} placeholder={app?.id ? `${meta.idLabel}: ${app.id}` : meta.idLabel} className={FIELD} />
          <input {...SECRET_INPUT} value={secret} onChange={(e) => setSecret(e.target.value)} name={`aif-app-secret-${platform}`} aria-label={meta.secretLabel} placeholder={app?.hasSecret ? `${meta.secretLabel}: 등록됨` : meta.secretLabel} className={FIELD} />
          <button type="button" onClick={save} disabled={busy || (!id.trim() && !secret.trim())} className="rounded-lg bg-emerald-500 px-3 py-1.5 text-[11px] font-bold text-white disabled:opacity-40 cursor-pointer">{busy ? "저장 중..." : "저장"}</button>
          {programUrl && (
            <p className="text-[11px] text-if-muted break-keep">
              예전 콜백 주소로 등록한 앱{platform === "instagram" ? "이나 Facebook 페이지 방식" : ""}은{" "}
              <a href={`${programUrl.replace(/\/$/, "")}/settings`} target="_blank" rel="noopener noreferrer" className="text-emerald-400 underline">전용 프로그램 연결 화면</a>에서 연결하면 여기서도 쓸 수 있습니다.
            </p>
          )}
        </div>
      )}
      {message && <p role="status" className="text-[11px] text-if-text">{message}</p>}
    </div>
  );
}
