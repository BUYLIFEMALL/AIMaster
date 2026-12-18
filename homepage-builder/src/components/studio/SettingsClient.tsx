"use client";
import { useEffect, useState } from "react";
import { HIDDEN_KEY_PROVIDERS, KEY_LABEL, KEY_PROVIDERS, type KeyProvider } from "@/lib/ai/models";
import { api, ApiError } from "@/lib/client/api";
import { ErrorNote } from "./ErrorNote";

export function SettingsClient() {
  const [keys, setKeys] = useState<Record<string, string | null> | null>(null);
  const [draft, setDraft] = useState<Record<string, string>>({});
  const [err, setErr] = useState<Error | null>(null);
  const [msg, setMsg] = useState("");
  const load = () => api<{ keys: Record<string, string | null> }>("/api/keys").then((r) => setKeys(r.keys)).catch(setErr);
  useEffect(() => { load(); }, []);
  async function save(p: KeyProvider) {
    setErr(null); setMsg("");
    try { await api("/api/keys", { json: { provider: p, key: draft[p] ?? "" } }); setDraft((d) => ({ ...d, [p]: "" })); setMsg(`${KEY_LABEL[p].name} 키를 저장했습니다.`); load(); } catch (e) { setErr(e as ApiError); }
  }
  async function remove(p: KeyProvider) {
    if (!window.confirm(`${KEY_LABEL[p].name} 키를 지울까요? 같은 키를 쓰는 다른 AIMaster 프로그램에서도 지워집니다.`)) return;
    try { await api(`/api/keys?provider=${p}`, { method: "DELETE" }); load(); } catch (e) { setErr(e as ApiError); }
  }
  return (
    <div className="stack">
      <header className="page-heading">
        <p className="eyebrow">내 계정</p>
        <h1>API키등록·플랫폼연동</h1>
        <p className="muted">모든 기능은 회원 본인 키로만 동작합니다. 여기 등록한 키는 내 AIMaster 계정에 저장되어 다른 AIMaster 프로그램에서도 다시 등록하지 않고 씁니다.</p>
      </header>
      <ErrorNote error={err} />
      {msg && <p className="notice">{msg}</p>}
      <div className="key-list">
        {KEY_PROVIDERS.filter((p) => !HIDDEN_KEY_PROVIDERS.includes(p)).map((p) => (
          <div key={p} className="key-row">
            <div><strong>{KEY_LABEL[p].name}</strong><small>{KEY_LABEL[p].use}</small></div>
            <span className={keys?.[p] ? "key-on" : "key-off"}>{keys === null ? "…" : keys[p] ? `등록됨 ${keys[p]}` : "미등록"}</span>
            <input type="password" autoComplete="off" placeholder="새 키 붙여넣기" value={draft[p] ?? ""} onChange={(e) => setDraft((d) => ({ ...d, [p]: e.target.value }))} />
            <button type="button" className="primary" disabled={(draft[p] ?? "").trim().length < 8} onClick={() => save(p)}>저장</button>
            {keys?.[p] && <button type="button" className="ghost" onClick={() => remove(p)}>지우기</button>}
            <a className="subtle-link" href={KEY_LABEL[p].url} target="_blank" rel="noreferrer">키 발급 ↗</a>
          </div>
        ))}
      </div>
      <section className="card">
        <h2 className="section-title">📖 연동 매뉴얼</h2>
        <p className="muted">키 발급 순서와 Vercel 공개 방법은 사용법 문서에 그림과 함께 정리되어 있습니다.</p>
        <div className="actions"><a className="ghost" href="/docs/publish" target="_blank" rel="noreferrer">Vercel로 공개하기 ↗</a><a className="ghost" href="/docs" target="_blank" rel="noreferrer">사용법 전체 ↗</a></div>
      </section>
    </div>
  );
}
