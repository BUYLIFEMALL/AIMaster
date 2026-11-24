"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { PROMPT_STYLES, findStyle } from "@/lib/prompts/styles";
import { ENGINE_PROMPT_LIMIT, appendToCompose, fitForEngine, type CustomPrompt, type PresetPrompt } from "@/lib/prompts/board";
import { deleteCustomPrompt, loadPromptBoard, saveCustomPrompt, type BoardData } from "@/lib/prompts/client";

// 화풍 프롬프트 게시판 — AI 이미지 스튜디오 「화풍 프롬프트 게시판」과 같은 공용 표를 쓴다.
// 기본 예시는 읽기만, 나만의 프롬프트는 기본 예시를 바탕으로 복사해 고친다(회원 본인만 보임, 처음 저장한 날부터 30일).
const card = "rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-5";
const button = "rounded-xl bg-[var(--accent)] px-4 py-2.5 text-sm font-bold text-black disabled:opacity-40";
const ghost = "rounded-lg border border-[var(--line)] px-3 py-2 text-xs disabled:opacity-40";
const input = "w-full rounded-xl border border-[var(--line)] bg-[var(--bg)] px-3 py-2.5 text-sm text-[var(--ink)]";

type Scope = "defaults" | "personal";
type Draft = { id?: string; sourceId: string; style_id: string; label: string; prompt: string };

export function PromptBoard({ memberId }: { memberId: string }) {
  const router = useRouter();
  const [defaults, setDefaults] = useState<PresetPrompt[]>([]);
  const [personal, setPersonal] = useState<CustomPrompt[]>([]);
  const [scope, setScope] = useState<Scope>("defaults");
  const [style, setStyle] = useState("all");
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [draft, setDraft] = useState<Draft | null>(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<string | null>(null);
  const seq = useRef(0);

  const apply = useCallback((r: BoardData) => {
    if (r.defaults) setDefaults(r.defaults);
    if (r.personal) setPersonal(r.personal);
    setLoadError(r.error);
    setLoading(false);
  }, []);
  // 처음 한 번 읽기 — 화면을 떠난 뒤 늦게 온 응답은 버린다
  useEffect(() => {
    let live = true;
    void loadPromptBoard(fetch).then((r) => {
      if (live) apply(r);
    });
    return () => {
      live = false;
    };
  }, [apply]);
  const refresh = async () => {
    const id = ++seq.current;
    setLoading(true);
    const r = await loadPromptBoard(fetch);
    if (id === seq.current) apply(r);
  };

  const list = useMemo(() => {
    const q = search.trim().toLowerCase();
    const rows: PresetPrompt[] = scope === "defaults" ? defaults : personal;
    return rows.filter((p) => (style === "all" || p.style_id === style) && (!q || p.label.toLowerCase().includes(q) || p.prompt.toLowerCase().includes(q)));
  }, [scope, defaults, personal, style, search]);
  const count = (s: string) => (scope === "defaults" ? defaults : personal).filter((p) => s === "all" || p.style_id === s).length;

  const putInCreate = (p: PresetPrompt) => {
    const r = appendToCompose(window.localStorage, memberId, p.prompt);
    if (!r.ok) {
      setMsg({ ok: false, text: r.error });
      return;
    }
    router.push("/create");
  };
  const copy = async (p: PresetPrompt) => {
    try {
      await navigator.clipboard.writeText(p.prompt);
      setMsg({ ok: true, text: `「${p.label}」을(를) 복사했습니다.` });
    } catch {
      setMsg({ ok: false, text: "복사하지 못했습니다. 본문을 직접 선택해 복사해 주세요." });
    }
  };

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!draft || busy) return;
    setBusy(true);
    setMsg(null);
    try {
      await saveCustomPrompt(fetch, draft);
      setDraft(null);
      setScope("personal");
      setStyle(draft.style_id);
      setMsg({ ok: true, text: "나만의 프롬프트에 저장했습니다(처음 저장한 날부터 30일 보관)." });
      await refresh();
    } catch (err) {
      setMsg({ ok: false, text: err instanceof Error ? err.message : "저장하지 못했습니다." });
    } finally {
      setBusy(false);
    }
  };
  const remove = async (id: string) => {
    if (busy) return;
    setBusy(true);
    setMsg(null);
    try {
      await deleteCustomPrompt(fetch, id);
      setConfirmDelete(null);
      setMsg({ ok: true, text: "지웠습니다." });
      await refresh();
    } catch (err) {
      setMsg({ ok: false, text: err instanceof Error ? err.message : "지우지 못했습니다." });
    } finally {
      setBusy(false);
    }
  };

  const fit = draft ? fitForEngine(draft.prompt) : null;

  return (
    <div className="mx-auto max-w-5xl space-y-4">
      <header>
        <h1 className="text-xl font-bold">📝 화풍 프롬프트 게시판</h1>
        <p className="mt-1 text-sm text-[var(--muted)]">화풍별 기본 예시를 보고, 마음에 드는 것을 「이미지 생성」 칸에 바로 넣거나 나만의 프롬프트로 고쳐 저장합니다. AI 이미지 스튜디오의 게시판과 같은 보관함이라 두 프로그램에서 함께 보입니다.</p>
      </header>

      <div className="flex flex-wrap gap-2" role="tablist" aria-label="보기">
        {(["defaults", "personal"] as const).map((s) => (
          <button
            key={s}
            type="button"
            role="tab"
            aria-selected={scope === s}
            onClick={() => setScope(s)}
            className={`rounded-xl border px-4 py-2 text-sm font-bold ${scope === s ? "border-[var(--accent)] bg-[var(--accent)]/12 text-[var(--accent)]" : "border-[var(--line)] text-[var(--muted)]"}`}
          >
            {s === "defaults" ? `📚 기본 예시 (${defaults.length})` : `⭐ 나만의 프롬프트 (${personal.length})`}
          </button>
        ))}
        <button type="button" onClick={() => void refresh()} disabled={loading} className={ghost}>
          ↻ 새로고침
        </button>
      </div>

      <div className="flex flex-wrap gap-1.5" aria-label="화풍 고르기">
        {[{ id: "all", icon: "🗂", name: "전체" }, ...PROMPT_STYLES].map((s) => (
          <button
            key={s.id}
            type="button"
            aria-pressed={style === s.id}
            onClick={() => setStyle(s.id)}
            className={`rounded-full border px-3 py-1.5 text-xs ${style === s.id ? "border-[var(--accent)] bg-[var(--accent)]/12 font-bold text-[var(--accent)]" : "border-[var(--line)] text-[var(--muted)] hover:text-[var(--ink)]"}`}
          >
            {s.icon} {s.name} <span className="opacity-70">{count(s.id)}</span>
          </button>
        ))}
      </div>

      <label className="block">
        <span className="sr-only">프롬프트 찾기</span>
        <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="🔍 이름이나 본문으로 찾기" className={input} />
      </label>

      {msg && (
        <p role="status" className={`rounded-xl border px-3 py-2 text-sm ${msg.ok ? "border-[var(--ok)]/50 text-[var(--ok)]" : "border-[var(--warn)]/50 text-[var(--warn)]"}`}>
          {msg.text}
        </p>
      )}
      {loadError && <p role="alert" className="text-sm text-[var(--warn)]">{loadError}</p>}

      {draft && (
        <form onSubmit={save} className={`${card} space-y-3 border-[var(--accent)]/50`}>
          <h2 className="font-bold">{draft.id ? "✏️ 나만의 프롬프트 고치기" : "⭐ 나만의 프롬프트로 저장"}</h2>
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="block text-sm">
              화풍
              <select value={draft.style_id} onChange={(e) => setDraft({ ...draft, style_id: e.target.value })} className={`${input} mt-1`}>
                {PROMPT_STYLES.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.icon} {s.name}
                  </option>
                ))}
              </select>
            </label>
            <label className="block text-sm">
              이름(120자까지)
              <input value={draft.label} maxLength={120} onChange={(e) => setDraft({ ...draft, label: e.target.value })} className={`${input} mt-1`} />
            </label>
          </div>
          <label className="block text-sm">
            프롬프트 본문(영문)
            <textarea value={draft.prompt} rows={6} onChange={(e) => setDraft({ ...draft, prompt: e.target.value })} className={`${input} mt-1 font-mono text-xs`} />
          </label>
          {fit && (fit.removedNonAscii || fit.truncated) && (
            <p className="text-xs text-[var(--warn)]">
              ⚠️ 이미지 생성 칸 한 줄에는 영문 {ENGINE_PROMPT_LIMIT}자까지 들어갑니다(용도 틀·화풍 문구를 붙여 엔진의 900자 안에 맞춤).{fit.removedNonAscii ? " 영문이 아닌 글자는 넣을 때 빠집니다." : ""}
              {fit.truncated ? ` ${ENGINE_PROMPT_LIMIT}자를 넘는 뒷부분은 잘립니다.` : ""}
            </p>
          )}
          <div className="flex flex-wrap gap-2">
            <button type="submit" disabled={busy} className={button}>
              {busy ? "저장 중…" : "저장"}
            </button>
            <button type="button" disabled={busy} onClick={() => setDraft(null)} className={ghost}>
              취소
            </button>
          </div>
        </form>
      )}

      {loading ? (
        <p className="text-sm text-[var(--muted)]">불러오는 중…</p>
      ) : list.length === 0 ? (
        <div className={`${card} text-sm text-[var(--muted)]`}>
          {scope === "personal" ? "저장한 나만의 프롬프트가 없습니다. 「📚 기본 예시」에서 마음에 드는 것을 「⭐ 나만의 프롬프트로」 눌러 고쳐 저장하세요." : "이 화풍의 기본 예시가 없습니다."}
        </div>
      ) : (
        <ul className="grid gap-3 md:grid-cols-2">
          {list.map((p) => {
            const st = findStyle(p.style_id);
            const f = fitForEngine(p.prompt);
            const mine = scope === "personal" ? (p as CustomPrompt) : null;
            return (
              <li key={p.id} className={`${card} flex flex-col gap-2`}>
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-xs text-[var(--muted)]">
                      {st?.icon} {st?.name}
                    </p>
                    <h3 className="font-bold text-[var(--accent)]">{p.label}</h3>
                  </div>
                  {mine && <span className="shrink-0 text-[11px] text-[var(--muted)]">~{mine.expires_at.slice(0, 10)}까지</span>}
                </div>
                <p className="line-clamp-5 font-mono text-xs leading-5 text-[var(--muted)]">{p.prompt}</p>
                {(f.removedNonAscii || f.truncated) && <p className="text-[11px] text-[var(--warn)]">⚠️ 넣을 때 {[f.truncated && `${ENGINE_PROMPT_LIMIT}자 뒤가 잘립니다`, f.removedNonAscii && "영문이 아닌 글자가 빠집니다"].filter(Boolean).join(" · ")}.</p>}
                <div className="mt-auto flex flex-wrap gap-1.5 pt-1">
                  <button type="button" onClick={() => putInCreate(p)} className="rounded-lg bg-[var(--accent)] px-3 py-2 text-xs font-bold text-black">
                    🎨 이미지 생성에 넣기
                  </button>
                  <button type="button" onClick={() => void copy(p)} className={ghost}>
                    📋 복사
                  </button>
                  {scope === "defaults" ? (
                    <button type="button" onClick={() => setDraft({ sourceId: p.id, style_id: p.style_id, label: `나만의 ${p.label.replace(/^#/, "")}`, prompt: p.prompt })} className={ghost}>
                      ⭐ 나만의 프롬프트로
                    </button>
                  ) : (
                    <>
                      <button type="button" onClick={() => setDraft({ id: p.id, sourceId: mine?.source_prompt_id ?? "", style_id: p.style_id, label: p.label, prompt: p.prompt })} className={ghost}>
                        ✏️ 고치기
                      </button>
                      {confirmDelete === p.id ? (
                        <>
                          <button type="button" disabled={busy} onClick={() => void remove(p.id)} className="rounded-lg border border-[var(--warn)] px-3 py-2 text-xs font-bold text-[var(--warn)]">
                            정말 지우기
                          </button>
                          <button type="button" onClick={() => setConfirmDelete(null)} className={ghost}>
                            그대로 두기
                          </button>
                        </>
                      ) : (
                        <button type="button" onClick={() => setConfirmDelete(p.id)} className={ghost}>
                          🗑 지우기
                        </button>
                      )}
                    </>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
