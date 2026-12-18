"use client";
import { useState } from "react";
import { PencilRuler } from "lucide-react";
import { api, ApiError } from "@/lib/client/api";

export function StartFromTemplate({ templateId, name }: { templateId: number; name: string }) {
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  async function go() {
    setBusy(true); setErr("");
    try { const r = await api<{ id: string }>("/api/projects", { json: { templateId, name } }); location.assign(`/studio/${r.id}`); } catch (e) { setErr((e as ApiError).message); setBusy(false); }
  }
  return <><button type="button" className="primary" onClick={go} disabled={busy}><PencilRuler size={16} /> {busy ? "만드는 중…" : "이 템플릿으로 시작"}</button>{err && <small className="error">{err}</small>}</>;
}
