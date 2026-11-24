"use client";

// Claude 키 칸(2026-11-23) — 텍스트·분석 박스 안. 팝업 없이 전용 페이지 안.
import { useEffect, useRef, useState } from "react";
import { ExternalLink } from "lucide-react";
import { SECRET_INPUT } from "./secretInput";

export function TextKeyCard() {
  const [saved, setSaved] = useState<string | null | undefined>(undefined);
  const [value, setValue] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  /** 지우기는 두 번 눌러야 한다(공용 키라 다른 프로그램에서도 사라짐). 브라우저 확인 창은 쓰지 않는다 */
  const [confirming, setConfirming] = useState(false);
  /** 다시 그리기 전에 빠르게 두 번 눌러도 요청은 한 번만 */
  const deleting = useRef(false);
  /** 저장·삭제를 한 번이라도 시작했으면, 그 뒤 늦게 도착한 첫 조회 결과(값·실패 안내)는 버린다 */
  const touched = useRef(false);

  useEffect(() => {
    fetch("/api/prompt-ideas", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : Promise.reject()))
      .then((d) => { if (!touched.current) setSaved(d.key); })
      .catch(() => { if (!touched.current) setMessage("Claude 키 상태를 불러오지 못했습니다."); });
  }, []);

  async function save() {
    touched.current = true;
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

  async function remove() {
    if (deleting.current) return;
    deleting.current = true;
    touched.current = true;
    setBusy(true);
    setMessage("");
    try {
      const res = await fetch("/api/prompt-ideas", { method: "DELETE" });
      const data = await res.json().catch(() => null);
      if (!res.ok) throw new Error(typeof data?.error === "string" && data.error ? data.error : "지우지 못했습니다. 잠시 뒤 다시 시도해 주세요.");
      // 정상 JSON의 key: null을 확인한 경우만 지운 것으로 본다. 아니면 등록 표시를 그대로 둔다
      if (!data || typeof data !== "object" || !("key" in data) || data.key !== null) throw new Error("지워졌는지 확인하지 못했습니다. 새로고침해 확인해 주세요.");
      setSaved(null);
      setValue("");
      setMessage("Claude API 키를 지웠습니다.");
    } catch (e) {
      // 등록 표시는 그대로 둔다. 네트워크 오류 원문은 보이지 않는다
      setMessage(e instanceof TypeError || !(e instanceof Error) ? "지우지 못했습니다. 잠시 뒤 다시 시도해 주세요." : e.message);
    } finally {
      deleting.current = false;
      setConfirming(false);
      setBusy(false);
    }
  }

  return (
    <div data-text-key className="space-y-2">
      <div className="flex items-center justify-between gap-2">
        <h3 className="text-sm font-bold text-if-text">Claude (Anthropic)</h3>
        {saved !== undefined && <span className={`text-[11px] font-bold ${saved ? "text-emerald-400" : "text-rose-300"}`}>{saved ? "등록됨" : "키 필요"}</span>}
      </div>
      <p className="text-[11px] text-if-muted">캡션 · 일과 기획 · 프롬프트 만들기</p>
      <div className="flex gap-1.5">
        <input {...SECRET_INPUT} name="aif-anthropic-key" value={value} onChange={(e) => setValue(e.target.value)} aria-label="Claude API 키"
          placeholder={saved ? `등록됨 ${saved} · 바꾸려면 새 키 입력` : "Claude API 키 입력 (sk-ant-...)"}
          className="min-w-0 flex-1 rounded-lg border border-if-border bg-if-raised px-2.5 py-1.5 font-mono text-[11px] text-if-text" />
        <button type="button" onClick={() => void save()} disabled={busy || !value.trim()} className="shrink-0 rounded-lg bg-pink-500 px-3 py-1.5 text-[11px] font-bold text-white disabled:opacity-40 cursor-pointer">{busy ? "저장 중" : "저장"}</button>
      </div>
      {saved && (
        confirming ? (
          <div className="flex flex-wrap items-center gap-1.5 rounded-lg border border-rose-500/40 bg-rose-500/10 p-2">
            <span className="w-full text-[11px] text-rose-200 break-keep">이 키는 다른 AIMaster 프로그램에서도 함께 쓰는 키라, 지우면 그 프로그램들에서도 사라집니다.</span>
            <button type="button" data-claude-key-delete-confirm onClick={() => remove()} disabled={busy}
              className="rounded-lg bg-rose-500 px-2.5 py-1 text-[11px] font-bold text-white disabled:opacity-40 cursor-pointer">
              {busy ? "지우는 중" : "정말 지우기"}
            </button>
            <button type="button" data-claude-key-delete-cancel onClick={() => setConfirming(false)} disabled={busy}
              className="rounded-lg border border-if-border px-2.5 py-1 text-[11px] font-semibold text-if-text cursor-pointer">
              취소
            </button>
          </div>
        ) : (
          <button type="button" data-claude-key-delete onClick={() => { setMessage(""); setConfirming(true); }} disabled={busy}
            className="text-[11px] font-semibold text-rose-300 hover:underline cursor-pointer">
            등록한 키 지우기
          </button>
        )
      )}
      {message && <p role="status" className="text-[11px] text-if-text">{message}</p>}
      <a href="https://platform.claude.com/settings/keys" target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-[11px] font-semibold text-pink-400 hover:underline">
        Claude 키 발급 화면 <ExternalLink className="h-3 w-3" />
      </a>
    </div>
  );
}
