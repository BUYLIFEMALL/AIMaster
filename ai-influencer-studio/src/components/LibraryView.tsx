"use client";

// 👤 페르소나·소재(2026-11-23 주인님 「가상의 캐릭터를 설정해놓으면 캐릭터 일관성을 가지고」). 팝업 없이 본문 화면.
import { useEffect, useRef, useState } from "react";
import { Pencil, Plus, Trash2, Upload } from "lucide-react";
import { AGES, ASPECT_RATIO_OPTIONS, ETHNICITIES, EXPRESSIONS, FACE_STYLES, GENDERS, HAIR_STYLES, POSES, QUALITY_OPTIONS, SKIN_TEXTURES } from "@/data/influencer-options";
import { loadHistoryImage } from "@/lib/historyImage";
import { DEFAULT_IMAGE_TIER, IMAGE_MODELS, imageSizesOf, PROVIDER_NAME, type ImageModelOption } from "@/lib/imageModels";
import { KIND_NAME, LIBRARY_KINDS, NAME_MAX, NOTE_MAX, SHOT_TEXT_MAX, type LibraryItem, type LibraryKind, type Look } from "@/lib/library/model";
import { OUTFITS } from "@/lib/library/studioLook";
import { fileToReferenceDataUrl, prepareLastResultForRefine } from "@/lib/referenceImage";
import { GENERATE_MESSAGES, readGenerateResponse } from "@/lib/assets/generateResponse";
import { buildDelete, buildSave, interpretResult, type Pending } from "@/lib/library/clientRequest";
import type { HistoryItem } from "@/types/influencer";
import { PromptHelper } from "./PromptHelper";

type Props = {
  history: HistoryItem[];
  activeId?: string;
  imageModel?: string;
  onApply: (item: LibraryItem, image: string | null) => boolean;
  onRelease: () => void;
  persona?: { name?: string; note?: string };
  onOpenSettings: () => void;
};
type Draft = { id?: string; kind: LibraryKind; name: string; note: string; look: Look; /** 새 사진 / null = 빼기 / 없음 = 그대로 */ image?: string | null; preview?: string; /** 새 방식 항목의 버전 */ rev?: number; versioned?: boolean };
type GenerationMode = "description" | "reference";
/** 목록 항목(새 방식이면 rev·versioned가 붙어 온다) */
type Listed = LibraryItem & { rev?: number; versioned?: boolean; /** read 모드에서 새 표 항목(수정·삭제 잠시 막힘) */ readOnly?: boolean };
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
  ["expression", "표정", EXPRESSIONS],
  ["pose", "포즈", POSES],
  ["outfit", "의상", OUTFITS],
] as const;
/** 표정·포즈·의상 직접 입력 칸 — 적으면 목록 선택 대신 이 글로 만든다. */
const SHOT_TEXTS = [
  ["expressionText", "표정 직접 입력", "예: 수줍게 입꼬리만 올린 미소"],
  ["poseText", "포즈 직접 입력", "예: 카페 창가에 앉아 턱을 괸 자세"],
  ["outfitText", "의상 직접 입력", "예: 베이지 트렌치코트와 흰 니트"],
] as const;
/** 이미지 생성 플랫폼 — 모델 목록 순서대로 한 번씩 */
const PLATFORMS = [...new Set(IMAGE_MODELS.map((m) => m.provider))];
/** 카드에 보일 「플랫폼 · 모델」 — 모델 이름 앞에 같은 플랫폼 이름이 있으면 한 번만 */
export const modelBadge = (m: ImageModelOption) => `${PROVIDER_NAME[m.provider]} · ${m.label.replace(`${PROVIDER_NAME[m.provider]} · `, "")}`;
const NOTE_HINT: Record<LibraryKind, string> = {
  persona: "성격·말투·직업·취향·특징을 적어 주세요. 예: 24세 카페 바리스타, 밝고 다정한 반말체, 베이지 옷을 즐겨 입음",
  place: "공간 설명을 적어 주세요. 예: 햇살이 드는 우드톤 거실, 큰 창과 초록 식물",
  prompt: "자주 쓰는 장면·상황을 적어 주세요. 예: 출근 전 주방에서 커피를 내리는 조용한 아침",
};
const blank = (kind: LibraryKind): Draft => ({ kind, name: "", note: "", look: kind === "persona" ? { ethnicity: "kr" } : {} });
/** 고른 사전 옵션만(빈 값 제외) — 미리보기 생성에 함께 보낸다(2026-11-28 주인님 「기존 사전 옵션을 살리고 직접 텍스트는 그 밑에」). */
const pick = <T,>(list: readonly T[]): T => list[Math.floor(Math.random() * list.length)];
/** 🎲 랜덤 외형 — 외형 옵션 전부를 목록 안에서 무작위로(2026-11-28 주인님 「캐릭터 랜덤 생성 기능」). 피부는 1~3개. */
export function randomLook(): Look {
  const look: Look = {};
  for (const [key, , options] of LOOKS) look[key] = pick(options).id;
  const skin = [...SKIN_TEXTURES].sort(() => Math.random() - 0.5).slice(0, 1 + Math.floor(Math.random() * 3));
  look.skin = skin.map((o) => o.id);
  return look;
}
/** 미리보기에 보낼 값 — 고른 것만, 생성 모델 기록(model)은 빼고 */
const pickedLook = (look: Look): Look =>
  Object.fromEntries(Object.entries(look).filter(([key, value]) => key !== "model" && (Array.isArray(value) ? value.length > 0 : !!value))) as Look;

export function LibraryView({ history, activeId, imageModel = DEFAULT_IMAGE_TIER, onApply, onRelease, persona, onOpenSettings }: Props) {
  const [items, setItems] = useState<LibraryItem[] | null>(null);
  const [kind, setKind] = useState<LibraryKind>("persona");
  const [draft, setDraft] = useState<Draft | null>(null);
  const [mode, setMode] = useState<GenerationMode | null>(null);
  const [referenceImage, setReferenceImage] = useState("");
  // 출력 설정(2026-11-28 주인님 「출력 설정 필요」) — 기본은 기존과 같은 3:4·1K.
  const [aspectRatio, setAspectRatio] = useState("3:4");
  const [quality, setQuality] = useState("1K");
  const [needsKey, setNeedsKey] = useState(false);
  const [textKeyMissing, setTextKeyMissing] = useState(false);
  const [saveUnconfirmed, setSaveUnconfirmed] = useState(false);
  // 캐릭터 이미지에 쓸 플랫폼·서브 모델(2026-11-28 주인님 「다양한 모델로 캐릭터를 생성해 보고 사용」) — 기본은 작업 화면의 모델.
  const [modelTier, setModelTier] = useState(imageModel);
  const previewModel = IMAGE_MODELS.find((model) => model.tier === modelTier);
  const [removeId, setRemoveId] = useState("");
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  // 오류를 낸 버튼(2026-11-28) — 미리보기·자동 선택 오류는 그 버튼 바로 옆에 보여 화면 아래쪽·휴대폰에서도 바로 보인다.
  const [errorAt, setErrorAt] = useState<"preview" | "autopick" | null>(null);
  const topRef = useRef<HTMLDivElement>(null);
  const viewRef = useRef<AbortController | null>(null);
  const working = useRef(false);
  const loadVersion = useRef(0);
  // 결과가 불확실하면 같은 내용·같은 번호로만 다시 확인(자동 재시도 0)
  const pendingSave = useRef<Pending | null>(null);
  const pendingDelete = useRef<Pending | null>(null);

  const load = async () => {
    const version = ++loadVersion.current;
    const signal = viewRef.current?.signal;
    try {
      const res = await fetch("/api/library", { cache: "no-store", signal });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      if (version === loadVersion.current && !signal?.aborted) setItems(data.items);
    } catch {
      if (version === loadVersion.current && !signal?.aborted) setError("캐릭터·소재를 불러오지 못했습니다.");
    }
  };
  useEffect(() => {
    const view = new AbortController();
    viewRef.current = view;
    void load();
    return () => view.abort();
  }, []);

  const edit = (next: Draft | null) => {
    setDraft(next);
    setMode(null);
    setReferenceImage("");
    setNeedsKey(false);
    setTextKeyMissing(false);
    setSaveUnconfirmed(false);
    setRemoveId("");
    setError("");
    topRef.current?.scrollIntoView({ block: "start" });
  };
  const run = async (label: string, job: () => Promise<void>, place: "preview" | "autopick" | null = null) => {
    if (working.current) return;
    working.current = true;
    setBusy(label);
    setError("");
    setErrorAt(place);
    try {
      await job();
    } catch (e) {
      setError(e instanceof Error ? e.message : "처리하지 못했습니다.");
    } finally {
      working.current = false;
      setBusy("");
    }
  };
  const request = async (url: string, init?: RequestInit) => {
    const res = await fetch(url, { cache: "no-store", signal: viewRef.current?.signal, ...init });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error || "처리하지 못했습니다.");
    return data;
  };

  const startGeneration = () => {
    edit({ ...blank("persona"), look: {} });
    setMode("description");
  };
  const clearPreview = () => setDraft((cur) => cur && { ...cur, image: undefined, preview: undefined });
  const selectMode = (next: GenerationMode) => {
    if (mode === next) return;
    setMode(next);
    setReferenceImage("");
    setError("");
    setNeedsKey(false);
    clearPreview();
  };

  const setPhoto = async (file: File) => {
    const r = await fileToReferenceDataUrl(file);
    if (!r.ok) throw new Error(r.message);
    if (!/^data:image\/(png|jpeg|webp);/.test(r.dataUrl)) throw new Error("PNG·JPEG·WebP 사진으로 넣어 주세요.");
    if (mode === "reference") {
      setReferenceImage(r.dataUrl);
      clearPreview();
    } else {
      setDraft((cur) => (cur ? { ...cur, image: r.dataUrl, preview: r.dataUrl } : cur));
    }
  };
  const fromGallery = (h: HistoryItem) => run("사진 준비 중...", async () => {
    const blob = await loadHistoryImage(h.imageUrl);
    if (!blob) throw new Error("갤러리 사진을 불러오지 못했습니다.");
    await setPhoto(new File([blob], "gallery", { type: blob.type }));
  });
  const makePreview = () => run("캐릭터 미리보기 생성 중...", async () => {
    const look = pickedLook(draft?.look ?? {});
    if (!draft || !mode || !previewModel || (mode === "description" ? !draft.note.trim() && !Object.keys(look).length : !referenceImage)) return;
    setNeedsKey(false);
    const signal = viewRef.current?.signal;
    const res = await fetch("/api/character-preview", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      signal,
      body: JSON.stringify({ mode, imageModel: previewModel.tier, aspectRatio, quality, description: draft.note, ...(Object.keys(look).length ? { look } : {}), ...(mode === "reference" ? { referenceImage } : {}) }),
    }).catch(() => { throw new Error(GENERATE_MESSAGES.unreadable); });
    const outcome = await readGenerateResponse(res);
    if (outcome.kind !== "image") {
      setNeedsKey(outcome.kind === "error" && outcome.needApiKey);
      throw new Error(outcome.message);
    }
    const photo = await prepareLastResultForRefine(outcome.imageUrl);
    if (!photo.ok || !/^data:image\/(png|jpeg|webp);/.test(photo.dataUrl)) {
      throw new Error("생성한 미리보기를 저장할 수 있는 사진 형식으로 준비하지 못했습니다.");
    }
    const usedModel = previewModel.tier;
    if (!signal?.aborted) setDraft((cur) => cur && { ...cur, image: photo.dataUrl, preview: photo.dataUrl, look: { ...cur.look, model: usedModel } });
  }, "preview");
  const selectModel = (tier: string) => {
    setModelTier(tier);
    if (!imageSizesOf(tier).includes(quality as never)) setQuality(imageSizesOf(tier)[0]);
    setNeedsKey(false);
    clearPreview();
  };

  // ✨ 적은 글로 외형 옵션 자동 선택(2026-11-28 주인님) — 회원 본인 글 모델 키로 한 번, 받은 목록 값만 칸에 채운다.
  const autoPick = () => run("적은 글로 옵션을 고르는 중...", async () => {
    if (!draft || draft.kind !== "persona" || !draft.note.trim()) return;
    setNeedsKey(false);
    setTextKeyMissing(false);
    const res = await fetch("/api/character-options", {
      method: "POST", cache: "no-store", headers: { "Content-Type": "application/json" },
      signal: viewRef.current?.signal, body: JSON.stringify({ description: draft.note }),
    }).catch(() => null);
    const data = await res?.json().catch(() => null);
    if (!res?.ok || !data?.look || typeof data.look !== "object") {
      if (data?.needApiKey) setTextKeyMissing(true);
      throw new Error(data?.error || "옵션을 고르지 못했습니다. 잠시 뒤 다시 시도해 주세요.");
    }
    setTextKeyMissing(false);
    setDraft((cur) => cur && { ...cur, look: { ...cur.look, ...(data.look as Look) }, ...(mode ? { image: undefined, preview: undefined } : {}) });
  }, "autopick");

  const applySaved = async (id: string, requireImage = false) => {
    const signal = viewRef.current?.signal;
    const data = await request(`/api/library?id=${encodeURIComponent(id)}`);
    if (!data.item || (requireImage && !data.image)) throw new Error("저장한 사진을 불러오지 못했습니다.");
    if (!signal?.aborted && onApply(data.item, data.image) === false) {
      throw new Error("진행 중인 화보 생성이 끝나면 다시 적용해 주세요.");
    }
  };

  const save = (apply = false) => run("저장 중...", async () => {
    if (!draft || (mode && (!draft.image || saveUnconfirmed))) return;
    const signal = viewRef.current?.signal;
    const built = buildSave(draft, pendingSave.current, newRequestId);
    pendingSave.current = built.pending;
    const res = await fetch("/api/library", { method: "POST", cache: "no-store", headers: { "Content-Type": "application/json" }, body: JSON.stringify(built.body) }).catch(() => null);
    const data = await res?.json().catch(() => null);
    const accepted = typeof data?.item?.id === "string" || data?.status === "committed";
    if (mode && (!res || (res.ok && res.status !== 202 && !accepted) || (res.status >= 500 && data?.status !== "unknown"))) {
      setSaveUnconfirmed(true);
      if (!signal?.aborted) await load();
      throw new Error("저장 결과를 확인하지 못했습니다. 중복 저장을 피하려면 입력을 닫고 목록에서 확인해 주세요.");
    }
    if (!res) throw new Error("저장 결과를 확인하지 못했습니다.");
    const r = interpretResult(res.status, data ?? {});
    if (!r.done) {
      if (!r.keep) pendingSave.current = null;
      throw new Error(r.message);
    }
    pendingSave.current = null;
    setDraft(null);
    setMode(null);
    setReferenceImage("");
    if (signal?.aborted) return;
    if (apply) {
      const id = data?.item?.id ?? (data?.status === "committed" ? built.pending?.itemId : undefined);
      if (id) {
        try {
          await applySaved(id, true);
          return;
        } catch {
          if (signal?.aborted) return;
        }
      }
      await load();
      throw new Error("캐릭터는 저장됐습니다. 목록에서 다시 적용해 주세요.");
    }
    await load();
  });
  const use = (item: LibraryItem) => run("불러오는 중...", () => applySaved(item.id));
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
  const canSave = draft && draft.name.trim() && (draft.kind !== "prompt" || draft.note.trim()) && (!mode || draft.image);
  // 그 버튼이 화면에 있을 때만 옆에 보이고, 아니면 지금처럼 맨 위에 한 번만 보인다.
  const inlineAt = error && draft && ((errorAt === "preview" && mode) || (errorAt === "autopick" && draft.kind === "persona")) ? errorAt : null;
  const errorBox = <p role="alert" className="rounded-xl border border-rose-500/40 bg-rose-500/10 p-3 text-xs text-rose-200">{error}</p>;

  return (
    <main data-library className="h-screen min-w-0 flex-1 overflow-y-auto bg-if-bg">
      <div ref={topRef} className="mx-auto max-w-6xl space-y-4 p-4 pb-10 md:p-6">
        <div>
          <h1 className="text-xl font-extrabold text-if-text">👤 캐릭터 생성/관리</h1>
          <p className="mt-1 text-[11px] text-if-muted break-keep">가상 캐릭터와 공간, 자주 쓰는 프롬프트를 등록해 두고 한 번에 불러옵니다. 내 계정에만 저장되고 저장공간에 포함됩니다.</p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {LIBRARY_KINDS.map((k) => (
            <button key={k} type="button" data-library-kind={k} aria-pressed={kind === k} disabled={!!busy} onClick={() => { setKind(k); edit(null); }}
              className={`rounded-xl border px-4 py-2 text-xs font-bold cursor-pointer ${kind === k ? "border-pink-500 bg-pink-500 text-white" : "border-if-border text-if-muted"}`}>
              {KIND_NAME[k]}
            </button>
          ))}
          {!draft && <div className="ml-auto flex flex-wrap gap-2">
            {kind === "persona" && <button type="button" data-character-start disabled={!!busy} onClick={startGeneration} className={PRIMARY}><Plus className="h-4 w-4" /> 캐릭터 생성</button>}
            <button type="button" data-library-new disabled={!!busy} onClick={() => edit(blank(kind))} className={kind === "persona" ? BUTTON : PRIMARY}>
              {kind === "persona" ? "직접 등록" : `${KIND_NAME[kind]} 등록`}
            </button>
          </div>}
        </div>

        {error && !inlineAt && errorBox}
        {busy && <p role="status" className="text-xs text-pink-300">{busy}</p>}

        {draft && (
          <section data-library-form className="grid gap-4 rounded-2xl border border-if-border bg-if-surface p-4 md:grid-cols-[220px_1fr]">
            {mode && <fieldset className="space-y-2 md:col-span-2" disabled={!!busy}>
              <legend className="mb-2 text-xs font-bold text-if-text">캐릭터 생성 방식</legend>
              <div className="flex flex-wrap gap-2">
                <label className={mode === "description" ? PRIMARY : BUTTON}>
                  <input type="radio" name="character-mode" value="description" checked={mode === "description"} onChange={() => selectMode("description")} /> 레퍼런스 이미지 없이 생성
                </label>
                <label className={mode === "reference" ? PRIMARY : BUTTON}>
                  <input type="radio" name="character-mode" value="reference" checked={mode === "reference"} onChange={() => selectMode("reference")} /> 레퍼런스 인물 이미지로 생성
                </label>
              </div>
            </fieldset>}
            {draft.kind !== "prompt" && (
              <div className="space-y-2">
                {mode && <h2 className="text-xs font-bold text-if-text">생성 미리보기</h2>}
                <div className="flex aspect-[3/4] items-center justify-center overflow-hidden rounded-xl border border-dashed border-if-border bg-if-raised">
                  {draft.preview
                    ? <img src={draft.preview} alt={mode ? "생성한 캐릭터 미리보기" : "기준 사진"} className={`h-full w-full ${mode ? "object-contain" : "object-cover"}`} />
                    : <p className="px-3 text-center text-[11px] text-if-muted">{mode ? "생성한 캐릭터가 여기에 표시됩니다." : draft.kind === "persona" ? "얼굴이 잘 보이는 기준 사진" : "배경(공간) 사진"}</p>}
                </div>
                {!mode && <label className={`${BUTTON} w-full`}>
                  <Upload className="h-4 w-4" /> 사진 올리기
                  <input type="file" accept="image/*" className="hidden" disabled={!!busy}
                    onChange={(e) => { const file = e.target.files?.[0]; e.target.value = ""; if (file) void run("사진 준비 중...", () => setPhoto(file)); }} />
                </label>}
                {!mode && draft.preview && <button type="button" disabled={!!busy} onClick={() => setDraft({ ...draft, image: null, preview: undefined })} className={`${BUTTON} w-full`}>사진 빼기</button>}
              </div>
            )}
            <div className={`min-w-0 space-y-3 ${draft.kind === "prompt" ? "md:col-span-2" : ""}`}>
              <input value={draft.name} maxLength={NAME_MAX} aria-label="이름" disabled={!!busy} placeholder={`${KIND_NAME[draft.kind]} 이름`} onChange={(e) => setDraft({ ...draft, name: e.target.value })} className={FIELD} />
              {draft.kind === "persona" && (
                <div className="flex items-center justify-between gap-2">
                  <p className="text-[11px] font-bold text-if-text">외형 옵션</p>
                  <button type="button" data-character-random disabled={!!busy}
                    onClick={() => setDraft({ ...draft, look: randomLook(), ...(mode ? { image: undefined, preview: undefined } : {}) })} className={BUTTON}>
                    🎲 랜덤 외형
                  </button>
                </div>
              )}
              {draft.kind === "persona" && (
                <div data-character-options className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                  {LOOKS.map(([key, label, options]) => (
                    <label key={key} className="space-y-1 text-[11px] text-if-muted">
                      {label}
                      <select value={draft.look[key] ?? ""} aria-label={label} disabled={!!busy}
                        onChange={(e) => setDraft({ ...draft, look: { ...draft.look, [key]: e.target.value }, ...(mode ? { image: undefined, preview: undefined } : {}) })} className={FIELD}>
                        <option value="">선택 안 함</option>
                        {options.map((o) => <option key={o.id} value={o.id}>{o.labelKo}</option>)}
                      </select>
                    </label>
                  ))}
                </div>
              )}
              {draft.kind === "persona" && (
                <div data-character-shot-texts className="grid gap-2 lg:grid-cols-3">
                  {SHOT_TEXTS.map(([key, label, hint]) => (
                    <label key={key} className="space-y-1 text-[11px] text-if-muted">
                      {label} <span className="text-if-muted/70">(선택 — 적으면 목록 대신 사용)</span>
                      <input value={draft.look[key] ?? ""} maxLength={SHOT_TEXT_MAX} aria-label={label} disabled={!!busy} placeholder={hint}
                        onChange={(e) => setDraft({ ...draft, look: { ...draft.look, [key]: e.target.value }, ...(mode ? { image: undefined, preview: undefined } : {}) })} className={FIELD} />
                    </label>
                  ))}
                </div>
              )}
              {draft.kind === "persona" && (
                <fieldset data-character-skin className="space-y-1.5" disabled={!!busy}>
                  <legend className="text-[11px] text-if-muted">피부 텍스처 &amp; 디테일 <span className="text-if-muted/70">(여러 개 선택)</span></legend>
                  <div className="grid max-h-40 grid-cols-2 gap-1.5 overflow-y-auto pr-1 lg:grid-cols-3">
                    {SKIN_TEXTURES.map((o) => {
                      const checked = draft.look.skin?.includes(o.id) ?? false;
                      return (
                        <label key={o.id} className={`flex cursor-pointer items-center gap-1.5 rounded-lg border px-2 py-1.5 text-[11px] ${checked ? "border-pink-500 bg-pink-500/10 text-if-text" : "border-if-border text-if-muted"}`}>
                          <input type="checkbox" value={o.id} checked={checked}
                            onChange={() => {
                              const skin = checked ? (draft.look.skin ?? []).filter((id) => id !== o.id) : [...(draft.look.skin ?? []), o.id];
                              setDraft({ ...draft, look: { ...draft.look, skin }, ...(mode ? { image: undefined, preview: undefined } : {}) });
                            }} />
                          {o.labelKo}
                        </label>
                      );
                    })}
                  </div>
                </fieldset>
              )}
              {mode === "reference" && <div className="flex flex-wrap items-center gap-3">
                {referenceImage && <img src={referenceImage} alt="입력한 참고 이미지" className="h-20 w-16 rounded-lg border border-if-border object-cover" />}
                <label className={BUTTON}>
                  <Upload className="h-4 w-4" /> {referenceImage ? "레퍼런스 인물 이미지 바꾸기" : "레퍼런스 인물 이미지 올리기"}
                  <input type="file" accept="image/*" className="sr-only" disabled={!!busy}
                    onChange={(e) => { const file = e.target.files?.[0]; e.target.value = ""; if (file) void run("사진 준비 중...", () => setPhoto(file)); }} />
                </label>
              </div>}
              {mode && <p className="text-[11px] font-bold text-if-text">직접 텍스트로 추가 설명 <span className="font-normal text-if-muted">(선택 — 위 옵션으로 다 표현하지 못한 부분)</span></p>}
              <textarea value={draft.note} maxLength={NOTE_MAX} rows={5} aria-label={mode ? "직접 텍스트로 추가 설명 (선택)" : "설명"} disabled={!!busy}
                placeholder={mode === "description" ? "예: 웨이브 단발, 눈웃음, 맑은 피부, 차분한 분위기"
                  : mode === "reference" ? "바꾸고 싶은 외형이 있으면 적어 주세요. (선택)" : NOTE_HINT[draft.kind]}
                onChange={(e) => {
                  setDraft({ ...draft, note: e.target.value, ...(mode ? { image: undefined, preview: undefined } : {}) });
                }} className={FIELD} />
              {draft.kind === "persona" && (
                <div className="space-y-1">
                  <button type="button" data-character-autopick disabled={!!busy || !draft.note.trim()} onClick={() => void autoPick()} className={BUTTON}>
                    ✨ 적은 글로 외형 옵션 자동 선택
                  </button>
                  <p className="text-[11px] text-if-muted">대충 원하는 스타일을 적으면 위 외형 옵션을 골라 드립니다. 내 글 모델 API 키로 한 번 호출됩니다.</p>
                  {inlineAt === "autopick" && errorBox}
                  {textKeyMissing && <button type="button" onClick={onOpenSettings} className={BUTTON}>글 모델 API 키 설정 열기</button>}
                </div>
              )}
              {draft.kind !== "prompt" && mode !== "description" && history.length > 0 && (
                <div className="space-y-1.5">
                  <p className="text-[11px] text-if-muted">작업 갤러리에서 {mode === "reference" ? "참고 이미지" : "기준 사진"} 고르기</p>
                  <div className="flex gap-1.5 overflow-x-auto pb-1">
                    {history.map((h) => (
                      <button key={h.id} type="button" data-library-from-gallery title={h.timestamp} disabled={!!busy} onClick={() => void fromGallery(h)} className="h-20 w-16 shrink-0 overflow-hidden rounded-lg border border-if-border cursor-pointer">
                        <img src={h.thumbUrl ?? h.imageUrl} alt={h.timestamp} loading="lazy" className="h-full w-full object-cover" />
                      </button>
                    ))}
                  </div>
                </div>
              )}
              {mode && <fieldset data-character-output className="grid gap-2 sm:grid-cols-2" disabled={!!busy}>
                <legend className="mb-1 text-[11px] font-bold text-if-text">출력 설정</legend>
                {/* 이미지 생성 플랫폼·상세 모델(2026-11-29 주인님 「출력 설정 자리에서 골라 생성」) — 기본은 작업 화면의 모델 */}
                <label className="space-y-1 text-[11px] text-if-muted">
                  이미지 생성 플랫폼
                  <select value={previewModel?.provider ?? ""} aria-label="이미지 생성 플랫폼"
                    onChange={(e) => { const first = IMAGE_MODELS.find((m) => m.provider === e.target.value); if (first) selectModel(first.tier); }} className={FIELD}>
                    {!previewModel && <option value="">선택해 주세요</option>}
                    {PLATFORMS.map((p) => <option key={p} value={p}>{PROVIDER_NAME[p]}</option>)}
                  </select>
                </label>
                <label className="space-y-1 text-[11px] text-if-muted">
                  상세 모델
                  <select value={previewModel?.tier ?? ""} aria-label="이미지 상세 모델" onChange={(e) => selectModel(e.target.value)} className={FIELD}>
                    {!previewModel && <option value="">선택해 주세요</option>}
                    {IMAGE_MODELS.filter((m) => m.provider === previewModel?.provider).map((m) => (
                      <option key={m.tier} value={m.tier}>{m.label.replace(`${PROVIDER_NAME[m.provider]} · `, "")}</option>
                    ))}
                  </select>
                </label>
                {previewModel && <p className="text-[11px] text-if-muted sm:col-span-2">{previewModel.note}</p>}
                <label className="space-y-1 text-[11px] text-if-muted">
                  비율
                  <select value={aspectRatio} aria-label="출력 비율" onChange={(e) => { setAspectRatio(e.target.value); clearPreview(); }} className={FIELD}>
                    {ASPECT_RATIO_OPTIONS.map((o) => <option key={o.id} value={o.id}>{o.labelKo}</option>)}
                  </select>
                </label>
                <label className="space-y-1 text-[11px] text-if-muted">
                  화질
                  <select value={quality} aria-label="출력 화질" onChange={(e) => { setQuality(e.target.value); clearPreview(); }} className={FIELD}>
                    {QUALITY_OPTIONS.filter((o) => (imageSizesOf(modelTier) as readonly string[]).includes(o.id)).map((o) => <option key={o.id} value={o.id}>{o.labelKo}</option>)}
                  </select>
                </label>
              </fieldset>}
              {mode && <div className="space-y-1.5">
                <button type="button" data-character-preview disabled={!!busy || !previewModel || (mode === "description" ? !draft.note.trim() && !Object.keys(pickedLook(draft.look)).length : !referenceImage)} onClick={makePreview} className={PRIMARY}>
                  {draft.preview ? "미리보기 다시 생성" : "미리보기 생성"}
                </button>
                <p className="text-[11px] text-if-muted">{previewModel
                  ? `${previewModel.label} · 생성할 때마다 내 ${PROVIDER_NAME[previewModel.provider]} API 사용량이 차감될 수 있습니다.`
                  : "선택한 이미지 모델을 사용할 수 없습니다. 위 출력 설정에서 플랫폼과 상세 모델을 다시 골라 주세요."}</p>
                {inlineAt === "preview" && errorBox}
                {needsKey && previewModel && <button type="button" onClick={onOpenSettings} className={BUTTON}>{PROVIDER_NAME[previewModel.provider]} API 키 설정 열기</button>}
              </div>}
              <div className="flex flex-wrap gap-2">
                <button type="button" data-library-save disabled={!!busy || !canSave || saveUnconfirmed} onClick={() => void save()} className={mode ? BUTTON : PRIMARY}>저장</button>
                {mode && <button type="button" data-character-save-apply disabled={!!busy || !canSave || saveUnconfirmed} onClick={() => void save(true)} className={PRIMARY}>저장하고 적용</button>}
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
                <div className="flex flex-wrap items-baseline justify-between gap-x-2 gap-y-1">
                  <h2 className="break-words text-sm font-bold text-if-text">{item.name}{item.id === activeId && <span className="ml-1.5 text-[11px] text-pink-300">사용 중</span>}</h2>
                  {(() => { const used = IMAGE_MODELS.find((m) => m.tier === item.look?.model); return used && <span data-character-model className="shrink-0 rounded-full border border-if-border px-2 py-0.5 text-[10px] text-if-muted">{modelBadge(used)}</span>; })()}
                </div>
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
                    {(item as Listed).readOnly ? null : <button type="button" aria-label="수정" disabled={!!busy} onClick={() => edit({ id: item.id, kind: item.kind, name: item.name, note: item.note, look: item.look ?? {}, preview: item.imageUrl, rev: (item as Listed).rev, versioned: (item as Listed).versioned })} className={BUTTON}><Pencil className="h-4 w-4" /></button>}
                    {(item as Listed).readOnly ? null : <button type="button" aria-label="삭제" disabled={!!busy} onClick={() => setRemoveId(item.id)} className={BUTTON}><Trash2 className="h-4 w-4" /></button>}
                    {(item as Listed).readOnly ? <p className="w-full text-[11px] text-if-muted">점검 중이라 수정·삭제를 잠시 막아 두었습니다. 불러와서 사용은 됩니다.</p> : null}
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
