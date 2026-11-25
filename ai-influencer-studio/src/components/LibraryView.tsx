"use client";

// 👤 페르소나·소재(2026-11-23 주인님 「가상의 캐릭터를 설정해놓으면 캐릭터 일관성을 가지고」). 팝업 없이 본문 화면.
import { useEffect, useRef, useState } from "react";
import { Pencil, Plus, Trash2, Upload } from "lucide-react";
import { AGES, ETHNICITIES, FACE_STYLES, GENDERS, HAIR_STYLES } from "@/data/influencer-options";
import { loadHistoryImage } from "@/lib/historyImage";
import { KIND_NAME, LIBRARY_KINDS, NAME_MAX, NOTE_MAX, type LibraryItem, type LibraryKind, type Look } from "@/lib/library/model";
import { fileToReferenceDataUrl } from "@/lib/referenceImage";
import { buildDelete, buildSave, interpretResult, type Pending } from "@/lib/library/clientRequest";
import type { HistoryItem } from "@/types/influencer";
import { PromptHelper } from "./PromptHelper";

type Props = {
  history: HistoryItem[];
  activeId?: string;
  onApply: (item: LibraryItem, image: string | null) => void;
  onRelease: () => void;
  persona?: { name?: string; note?: string };
  onOpenSettings: () => void;
};
type Draft = { id?: string; kind: LibraryKind; name: string; note: string; look: Look; /** 새 사진 / null = 빼기 / 없음 = 그대로 */ image?: string | null; preview?: string; /** 새 방식 항목의 버전 */ rev?: number; versioned?: boolean };
/** 목록 항목(새 방식이면 rev·versioned가 붙어 온다) */
type Listed = LibraryItem & { rev?: number; versioned?: boolean };
const newRequestId = () => crypto.randomUUID();

const BUTTON = "inline-flex items-center justify-center gap-1.5 rounded-xl border border-if-border bg-if-raised px-3 py-2 text-xs font-bold text-if-text hover:border-pink-500/40 disabled:opacity-40 cursor-pointer";
const PRIMARY = "inline-flex items-center justify-center gap-1.5 rounded-xl if-gradient px-3 py-2 text-xs font-bold text-white disabled:opacity-40 cursor-pointer";
const FIELD = "w-full rounded-lg border border-if-border bg-if-raised px-3 py-2 text-xs text-if-text";
const LOOKS = [
  ["gender", "성별", GENDERS],
  ["ethnicity", "국적", ETHNICITIES],
  ["age", "나이", AGES],
  ["hairStyle", "헤어스타일", HAIR_STYLES],
  ["faceStyle", "얼굴 분위기", FACE_STYLES],
] as const;
const NOTE_HINT: Record<LibraryKind, string> = {
  persona: "성격·말투·직업·취향·특징을 적어 주세요. 예: 24세 카페 바리스타, 밝고 다정한 반말체, 베이지 옷을 즐겨 입음",
  place: "공간 설명을 적어 주세요. 예: 햇살이 드는 우드톤 거실, 큰 창과 초록 식물",
  prompt: "자주 쓰는 장면·상황을 적어 주세요. 예: 출근 전 주방에서 커피를 내리는 조용한 아침",
};
const blank = (kind: LibraryKind): Draft => ({ kind, name: "", note: "", look: kind === "persona" ? { ethnicity: "kr" } : {} });

export function LibraryView({ history, activeId, onApply, onRelease, persona, onOpenSettings }: Props) {
  const [items, setItems] = useState<LibraryItem[] | null>(null);
  const [kind, setKind] = useState<LibraryKind>("persona");
  const [draft, setDraft] = useState<Draft | null>(null);
  const [removeId, setRemoveId] = useState("");
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const topRef = useRef<HTMLDivElement>(null);
  // 결과가 불확실하면 같은 내용·같은 번호로만 다시 확인(자동 재시도 0)
  const pendingSave = useRef<Pending | null>(null);
  const pendingDelete = useRef<Pending | null>(null);

  const load = async () => {
    try {
      const res = await fetch("/api/library", { cache: "no-store" });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      setItems(data.items);
    } catch {
      setError("페르소나·소재를 불러오지 못했습니다.");
    }
  };
  useEffect(() => { void load(); }, []);

  const edit = (next: Draft | null) => {
    setDraft(next);
    setRemoveId("");
    setError("");
    topRef.current?.scrollIntoView({ block: "start" });
  };
  const run = async (label: string, job: () => Promise<void>) => {
    setBusy(label);
    setError("");
    try {
      await job();
    } catch (e) {
      setError(e instanceof Error ? e.message : "처리하지 못했습니다.");
    } finally {
      setBusy("");
    }
  };
  const request = async (url: string, init?: RequestInit) => {
    const res = await fetch(url, { cache: "no-store", ...init });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error || "처리하지 못했습니다.");
    return data;
  };

  const setPhoto = async (file: File) => {
    const r = await fileToReferenceDataUrl(file);
    if (!r.ok) throw new Error(r.message);
    if (!/^data:image\/(png|jpeg|webp);/.test(r.dataUrl)) throw new Error("PNG·JPEG·WebP 사진으로 넣어 주세요.");
    setDraft((cur) => (cur ? { ...cur, image: r.dataUrl, preview: r.dataUrl } : cur));
  };
  const fromGallery = (h: HistoryItem) => run("사진 준비 중...", async () => {
    const blob = await loadHistoryImage(h.imageUrl);
    if (!blob) throw new Error("갤러리 사진을 불러오지 못했습니다.");
    await setPhoto(new File([blob], "gallery", { type: blob.type }));
  });
  const save = () => run("저장 중...", async () => {
    if (!draft) return;
    const built = buildSave(draft, pendingSave.current, newRequestId);
    pendingSave.current = built.pending;
    const res = await fetch("/api/library", { method: "POST", cache: "no-store", headers: { "Content-Type": "application/json" }, body: JSON.stringify(built.body) });
    const r = interpretResult(res.status, await res.json().catch(() => ({})));
    if (!r.done) {
      if (!r.keep) pendingSave.current = null;
      throw new Error(r.message);
    }
    pendingSave.current = null;
    setDraft(null);
    await load();
  });
  const use = (item: LibraryItem) => run("불러오는 중...", async () => {
    const data = await request(`/api/library?id=${encodeURIComponent(item.id)}`);
    onApply(data.item, data.image);
  });
  const remove = (item: Listed) => run("지우는 중...", async () => {
    const built = buildDelete(item, pendingDelete.current, newRequestId);
    pendingDelete.current = built.pending;
    const res = await fetch(built.url, { method: "DELETE", cache: "no-store" });
    const r = interpretResult(res.status, await res.json().catch(() => ({})));
    if (!r.done) {
      if (!r.keep) pendingDelete.current = null;
      throw new Error(r.message);
    }
    pendingDelete.current = null;
    setRemoveId("");
    if (item.id === activeId) onRelease();
    await load();
  });

  const shown = items?.filter((i) => i.kind === kind) ?? [];

  return (
    <main data-library className="h-screen min-w-0 flex-1 overflow-y-auto bg-if-bg">
      <div ref={topRef} className="mx-auto max-w-6xl space-y-4 p-4 pb-10 md:p-6">
        <div>
          <h1 className="text-xl font-extrabold text-if-text">👤 페르소나·소재</h1>
          <p className="mt-1 text-[11px] text-if-muted break-keep">가상 캐릭터와 공간, 자주 쓰는 프롬프트를 등록해 두고 한 번에 불러옵니다. 내 계정에만 저장되고 저장공간에 포함됩니다.</p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {LIBRARY_KINDS.map((k) => (
            <button key={k} type="button" data-library-kind={k} aria-pressed={kind === k} onClick={() => { setKind(k); edit(null); }}
              className={`rounded-xl border px-4 py-2 text-xs font-bold cursor-pointer ${kind === k ? "border-pink-500 bg-pink-500 text-white" : "border-if-border text-if-muted"}`}>
              {KIND_NAME[k]}
            </button>
          ))}
          {!draft && <button type="button" data-library-new onClick={() => edit(blank(kind))} className={`${PRIMARY} ml-auto`}><Plus className="h-4 w-4" /> {KIND_NAME[kind]} 등록</button>}
        </div>

        {error && <p role="alert" className="rounded-xl border border-rose-500/40 bg-rose-500/10 p-3 text-xs text-rose-200">{error}</p>}
        {busy && <p role="status" className="text-xs text-pink-300">{busy}</p>}

        {draft && (
          <section data-library-form className="grid gap-4 rounded-2xl border border-if-border bg-if-surface p-4 md:grid-cols-[220px_1fr]">
            {draft.kind !== "prompt" && (
              <div className="space-y-2">
                <div className="flex aspect-[3/4] items-center justify-center overflow-hidden rounded-xl border border-dashed border-if-border bg-if-raised">
                  {draft.preview
                    ? <img src={draft.preview} alt="기준 사진" className="h-full w-full object-cover" />
                    : <p className="px-3 text-center text-[11px] text-if-muted">{draft.kind === "persona" ? "얼굴이 잘 보이는 기준 사진" : "배경(공간) 사진"}</p>}
                </div>
                <label className={`${BUTTON} w-full`}>
                  <Upload className="h-4 w-4" /> 사진 올리기
                  <input type="file" accept="image/*" className="hidden" disabled={!!busy}
                    onChange={(e) => { const file = e.target.files?.[0]; e.target.value = ""; if (file) void run("사진 준비 중...", () => setPhoto(file)); }} />
                </label>
                {draft.preview && <button type="button" onClick={() => setDraft({ ...draft, image: null, preview: undefined })} className={`${BUTTON} w-full`}>사진 빼기</button>}
              </div>
            )}
            <div className={`min-w-0 space-y-3 ${draft.kind === "prompt" ? "md:col-span-2" : ""}`}>
              <input value={draft.name} maxLength={NAME_MAX} aria-label="이름" placeholder={`${KIND_NAME[draft.kind]} 이름`} onChange={(e) => setDraft({ ...draft, name: e.target.value })} className={FIELD} />
              {draft.kind === "persona" && (
                <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                  {LOOKS.map(([key, label, options]) => (
                    <label key={key} className="space-y-1 text-[11px] text-if-muted">
                      {label}
                      <select value={draft.look[key] ?? ""} onChange={(e) => setDraft({ ...draft, look: { ...draft.look, [key]: e.target.value } })} className={FIELD}>
                        <option value="">선택 안 함</option>
                        {options.map((o) => <option key={o.id} value={o.id}>{o.labelKo}</option>)}
                      </select>
                    </label>
                  ))}
                </div>
              )}
              <textarea value={draft.note} maxLength={NOTE_MAX} rows={5} aria-label="설명" placeholder={NOTE_HINT[draft.kind]} onChange={(e) => setDraft({ ...draft, note: e.target.value })} className={FIELD} />
              {draft.kind !== "prompt" && history.length > 0 && (
                <div className="space-y-1.5">
                  <p className="text-[11px] text-if-muted">작업 갤러리에서 기준 사진 고르기</p>
                  <div className="flex gap-1.5 overflow-x-auto pb-1">
                    {history.map((h) => (
                      <button key={h.id} type="button" data-library-from-gallery title={h.timestamp} disabled={!!busy} onClick={() => void fromGallery(h)} className="h-20 w-16 shrink-0 overflow-hidden rounded-lg border border-if-border cursor-pointer">
                        <img src={h.thumbUrl ?? h.imageUrl} alt={h.timestamp} loading="lazy" className="h-full w-full object-cover" />
                      </button>
                    ))}
                  </div>
                </div>
              )}
              <div className="flex flex-wrap gap-2">
                <button type="button" data-library-save disabled={!!busy || !draft.name.trim() || (draft.kind === "prompt" && !draft.note.trim())} onClick={save} className={PRIMARY}>저장</button>
                <button type="button" data-library-cancel disabled={!!busy} onClick={() => edit(null)} className={BUTTON}>취소</button>
              </div>
            </div>
          </section>
        )}

        {kind === "prompt" && (
          <PromptHelper
            persona={persona}
            onOpenSettings={onOpenSettings}
            onUse={(idea) => onApply({ id: "", kind: "prompt", look: {}, updatedAt: 0, ...idea }, null)}
            onEdit={(idea) => edit({ ...blank("prompt"), ...idea })}
          />
        )}
        {kind === "prompt" && shown.length > 0 && <h2 className="pt-2 text-sm font-bold text-if-text">내가 저장한 프롬프트</h2>}

        {!items && !error && <p className="text-xs text-if-muted">불러오고 있어요...</p>}
        {items && !shown.length && !draft && <p className="rounded-2xl border border-if-border bg-if-surface p-10 text-center text-xs text-if-muted">아직 등록한 {KIND_NAME[kind]}이(가) 없습니다.</p>}

        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {shown.map((item) => (
            <article key={item.id} data-library-item className={`flex min-w-0 flex-col overflow-hidden rounded-2xl border bg-if-surface ${item.id === activeId ? "border-pink-500" : "border-if-border"}`}>
              {item.imageUrl && <img src={item.imageUrl} alt={item.name} loading="lazy" className="aspect-[4/3] w-full bg-if-canvas object-contain" />}
              <div className="flex flex-1 flex-col gap-2 p-3">
                <h2 className="break-words text-sm font-bold text-if-text">{item.name}{item.id === activeId && <span className="ml-1.5 text-[11px] text-pink-300">사용 중</span>}</h2>
                <p className="line-clamp-4 flex-1 whitespace-pre-wrap break-words text-xs text-if-muted">{item.note}</p>
                {removeId === item.id ? (
                  <div className="space-y-2">
                    <p className="text-[11px] font-bold text-rose-200">지울까요? 되돌릴 수 없습니다.</p>
                    <div className="flex gap-2">
                      <button type="button" disabled={!!busy} onClick={() => void remove(item)} className={BUTTON}>지우기</button>
                      <button type="button" onClick={() => setRemoveId("")} className={BUTTON}>취소</button>
                    </div>
                  </div>
                ) : (
                  <div className="flex flex-wrap gap-2">
                    {item.id === activeId
                      ? <button type="button" onClick={onRelease} className={BUTTON}>사용 해제</button>
                      : <button type="button" data-library-use disabled={!!busy} onClick={() => void use(item)} className={PRIMARY}>불러와서 사용</button>}
                    <button type="button" aria-label="수정" onClick={() => edit({ id: item.id, kind: item.kind, name: item.name, note: item.note, look: item.look ?? {}, preview: item.imageUrl, rev: (item as Listed).rev, versioned: (item as Listed).versioned })} className={BUTTON}><Pencil className="h-4 w-4" /></button>
                    <button type="button" aria-label="삭제" onClick={() => setRemoveId(item.id)} className={BUTTON}><Trash2 className="h-4 w-4" /></button>
                  </div>
                )}
              </div>
            </article>
          ))}
        </div>
      </div>
    </main>
  );
}
