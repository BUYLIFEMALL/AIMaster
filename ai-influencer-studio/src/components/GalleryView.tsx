"use client";

// 갤러리 — 2026-11-23 주인님 「저장소 갤러리 좌측메뉴」·「이미지 밑에는 생성했었던 캡션」. 팝업 없이 본문 화면에서 목록 ↔ 크게 보기.
import { useEffect, useRef, useState } from "react";
import { ArrowLeft, ChevronLeft, ChevronRight, Copy, Download, Pencil, Trash2 } from "lucide-react";
import type { HistoryItem } from "@/types/influencer";
import { captionSets, gallerySummary } from "@/lib/gallery";
import { loadHistoryImage } from "@/lib/historyImage";
import { shotLabels } from "@/lib/shotInfo";
import { NO_PERSONA, inGroup, personaGroups, personaOfPost } from "@/lib/personaGroups";
import { PersonaPosts, type GalleryPost } from "./PersonaPosts";
import { PersonaActivity } from "./PersonaActivity";
import { ImageGenerationInfo } from "./GenerationInfo";
import { imageGenInfo } from "@/lib/generationInfo";

type GalleryViewProps = {
  items: HistoryItem[];
  /** 목록과 사진 주소(1시간)를 새로 받는다 */
  onRefresh: () => Promise<boolean>;
  onContinue: (item: HistoryItem) => void;
  onCreate: () => void;
  /** 서버에서 지워졌을 때만 true */
  onDelete: (id: string) => Promise<boolean>;
  onClearAll: () => Promise<boolean>;
  /** 페르소나를 불러와 새 콘텐츠 만들기. 불러오지 못하면 false */
  onUsePersona: (id: string) => Promise<boolean>;
  /** 처음 열 때 고를 페르소나(홈·좌측 메뉴의 페르소나에서 열 때, v1.36) */
  initialGroup?: string | null;
};

const DANGER = "inline-flex items-center justify-center gap-1.5 rounded-xl border border-red-500/40 bg-red-500/10 px-3 py-2 text-xs font-bold text-red-200 disabled:opacity-40 cursor-pointer";
const CAPTION_LABELS = ["감성/스토리", "위트/트렌디", "질문/소통"];
const BUTTON = "inline-flex items-center justify-center gap-1.5 rounded-xl border border-if-border bg-if-raised px-3 py-2 text-xs font-bold text-if-text hover:border-emerald-500/40 disabled:opacity-40 cursor-pointer disabled:cursor-default";

export function GalleryView({ items: allItems, onRefresh, onContinue, onCreate, onDelete, onClearAll, onUsePersona, initialGroup = null }: GalleryViewProps) {
  const [openId, setOpenId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState("");
  const [downloading, setDownloading] = useState(false);
  const [copied, setCopied] = useState("");
  const [asking, setAsking] = useState<"one" | "all" | null>(null);
  const [removing, setRemoving] = useState(false);
  const mainRef = useRef<HTMLElement>(null);
  const listScroll = useRef(0);
  const retried = useRef(new Set<string>());
  const [group, setGroup] = useState<string | null>(initialGroup);
  const [library, setLibrary] = useState<{ id: string; name: string; kind: string }[]>([]);
  const [posts, setPosts] = useState<GalleryPost[] | null>(null);
  const [starting, setStarting] = useState(false);
  const items = allItems.filter((i) => inGroup(i.config?.personaId, group));
  const groups = personaGroups(allItems, posts ?? [], library);
  const selected = groups.find((g) => g.id === group);

  useEffect(() => {
    let alive = true;
    const get = (url: string) => fetch(url, { cache: "no-store" }).then((r) => (r.ok ? r.json() : null), () => null);
    void get("/api/library").then((d) => {
      if (!alive) return;
      if (d?.items) setLibrary(d.items);
      else setMessage("페르소나 목록을 불러오지 못했습니다.");
    });
    void get("/api/instagram/posts").then((d) => { if (alive && d?.posts) setPosts(d.posts); });
    return () => { alive = false; };
  }, []);

  const startWith = async (id: string) => {
    setStarting(true);
    setMessage("");
    if (!(await onUsePersona(id))) {
      setStarting(false);
      setMessage("페르소나를 불러오지 못했습니다. 잠시 뒤 다시 눌러 주세요.");
    }
  };

  const refresh = async () => {
    if (!(await onRefresh())) setMessage("갤러리를 새로 불러오지 못했습니다. 잠시 뒤 다시 열어 주세요.");
  };

  useEffect(() => {
    void refresh().finally(() => setLoading(false));
    // 화면을 열 때 한 번만 새로 받는다
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    scrollToY(openId ? 0 : listScroll.current);
  }, [openId]);

  // 데스크톱은 본문 칸이, 휴대폰은 문서 전체가 스크롤된다
  const scrollToY = (top: number) => {
    mainRef.current?.scrollTo({ top });
    window.scrollTo({ top });
  };

  const index = items.findIndex((i) => i.id === openId);
  const open = index >= 0 ? items[index] : null;

  const show = (id: string | null) => {
    if (id && !openId) listScroll.current = mainRef.current?.scrollTop || window.scrollY;
    setMessage("");
    setCopied("");
    setAsking(null);
    setOpenId(id);
  };

  // 팝업 없이 화면 안에서 한 번 더 묻고 지운다
  const remove = async () => {
    setRemoving(true);
    const ok = asking === "all" ? await onClearAll() : !!open && (await onDelete(open.id));
    setRemoving(false);
    if (ok) show(null);
    else setMessage("지우지 못했습니다. 잠시 뒤 다시 눌러 주세요.");
  };

  // 주소가 만료돼 사진이 안 뜨면 한 번만 새 주소를 받는다
  const onPhotoError = (id: string) => {
    if (retried.current.has(id)) return setMessage("사진을 불러오지 못했습니다.");
    retried.current.add(id);
    void refresh();
  };

  const download = async (item: HistoryItem) => {
    setDownloading(true);
    setMessage("");
    try {
      const blob = await loadHistoryImage(item.imageUrl);
      if (!blob) return setMessage("원본을 내려받지 못했습니다. 잠시 뒤 다시 눌러 주세요.");
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `ai-influencer-${item.id.slice(0, 8)}.${blob.type === "image/png" ? "png" : blob.type === "image/webp" ? "webp" : "jpg"}`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 10_000);
    } finally {
      setDownloading(false);
    }
  };

  const copy = async (key: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(key);
    } catch {
      setMessage("복사하지 못했습니다. 글을 직접 선택해 복사해 주세요.");
    }
  };

  return (
    <main ref={mainRef} data-gallery className="flex-1 min-w-0 h-screen overflow-y-auto bg-if-bg">
      <div className="mx-auto max-w-6xl space-y-4 p-4 md:p-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h1 className="text-xl font-extrabold text-if-text">🖼️ 작업 갤러리</h1>
            <p className="mt-1 text-[11px] text-if-muted break-keep">만든 사진과 캡션은 자동으로 저장됩니다. 최근 30장까지 보이며, 일반 회원은 30일이 지나면 지워집니다.</p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
          {!open && allItems.length > 0 && (
            <button type="button" onClick={() => setAsking("all")} className={DANGER}><Trash2 className="h-4 w-4" /> 전체 삭제</button>
          )}
          <button type="button" onClick={onCreate} className="rounded-xl btn-3d btn-3d-rose px-4 py-2 text-xs font-bold text-white cursor-pointer">← 화보 만들기로</button>
          </div>
        </div>

        {asking && (
          <div role="status" data-gallery-confirm className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-red-500/40 bg-red-500/10 p-3">
            <p className="text-xs font-bold text-red-200 break-keep">
              {asking === "all" ? "저장된 사진과 캡션을 모두 지울까요? 목록에 안 보이는 예전 작업까지 지워지며 되돌릴 수 없습니다." : "이 사진과 캡션을 지울까요? 되돌릴 수 없습니다."}
            </p>
            <div className="flex gap-2">
              <button type="button" disabled={removing} onClick={() => setAsking(null)} className={BUTTON}>취소</button>
              <button type="button" disabled={removing} onClick={() => void remove()} className={DANGER}>{removing ? "지우는 중..." : "지우기"}</button>
            </div>
          </div>
        )}

        {message && <p role="alert" className="rounded-xl border border-red-500/40 bg-red-500/10 p-3 text-xs text-red-200 break-keep">{message}</p>}

        {!open && groups.some((g) => g.id !== NO_PERSONA) && (
          <div data-persona-filter className="space-y-2">
            <div role="group" aria-label="페르소나별로 보기" className="flex flex-wrap gap-1.5">
              {[{ id: null, name: "전체", photos: allItems.length, posts: posts?.length ?? 0 }, ...groups].map((g) => (
                <button key={g.id ?? "all"} type="button" data-persona-group={g.id ?? "all"} aria-pressed={group === g.id} onClick={() => setGroup(g.id)}
                  className={`max-w-full truncate rounded-full border px-3 py-1.5 text-[11px] font-bold cursor-pointer ${group === g.id ? "border-violet-400 bg-violet-500/20 text-violet-200" : "border-if-border bg-if-raised text-if-muted"}`}>
                  {g.name} · 사진 {g.photos} · 게시 {g.posts}
                </button>
              ))}
            </div>
            {selected?.registered && (
              <button type="button" data-persona-start disabled={starting} onClick={() => void startWith(selected.id)} className="w-full rounded-xl btn-3d btn-3d-rose px-4 py-2.5 text-xs font-bold text-white disabled:opacity-50 cursor-pointer sm:w-auto">
                {starting ? "불러오는 중..." : `${selected.name}(으)로 새 콘텐츠 만들기`}
              </button>
            )}
            {group && <PersonaPosts posts={posts?.filter((p) => inGroup(personaOfPost(p.image_paths), group)) ?? null} />}
            <PersonaActivity group={group} items={allItems} insta={posts} />
          </div>
        )}

        {!open && !groups.some((g) => g.id !== NO_PERSONA) && allItems.length > 0 && (
          <p data-persona-hint className="rounded-xl border border-violet-500/30 bg-violet-500/10 p-3 text-[11px] text-violet-200 break-keep">「페르소나·소재」에 캐릭터를 등록하고 화보를 만들면, 여기서 캐릭터별 사진과 게시 기록을 모아 볼 수 있습니다.</p>
        )}

        {open ? (
          <article data-gallery-detail className="mx-auto max-w-3xl space-y-3 pb-10">
            <div className="flex items-center justify-between gap-2">
              <button type="button" onClick={() => show(null)} className={BUTTON}><ArrowLeft className="h-4 w-4" /> 목록</button>
              <div className="flex items-center gap-2">
                <button type="button" aria-label="이전 사진" disabled={index <= 0} onClick={() => show(items[index - 1].id)} className={BUTTON}><ChevronLeft className="h-4 w-4" /></button>
                <span className="text-xs text-if-muted">{index + 1} / {items.length}</span>
                <button type="button" aria-label="다음 사진" disabled={index >= items.length - 1} onClick={() => show(items[index + 1].id)} className={BUTTON}><ChevronRight className="h-4 w-4" /></button>
              </div>
            </div>

            <div data-gallery-photo className="flex justify-center rounded-2xl border border-if-border bg-if-canvas p-2">
              <img key={open.imageUrl} src={open.imageUrl} alt={gallerySummary(open.summary)} onError={() => onPhotoError(open.id)} className="max-h-[72vh] max-w-full rounded-xl object-contain" />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="min-w-0">
                <p className="text-sm font-bold text-if-text">{gallerySummary(open.summary)}</p>
                <p data-gen-model-line className="text-[11px] text-if-muted">
                  {[open.timestamp, imageGenInfo(open.config as unknown as Record<string, unknown>).model, open.config?.aspectRatio, open.config?.quality, ...shotLabels(open.config ?? {})].filter(Boolean).join(" · ")}
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <button type="button" disabled={downloading} onClick={() => void download(open)} className={BUTTON}>
                  <Download className="h-4 w-4" /> {downloading ? "받는 중..." : "원본 내려받기"}
                </button>
                <button type="button" onClick={() => onContinue(open)} className={BUTTON}><Pencil className="h-4 w-4" /> 이 사진으로 이어서 작업</button>
                <button
                  type="button"
                  disabled={open.id.startsWith("hist_")}
                  onClick={() => { setAsking("one"); scrollToY(0); }}
                  className={DANGER}
                >
                  <Trash2 className="h-4 w-4" /> 삭제
                </button>
              </div>
            </div>

            <ImageGenerationInfo config={open.config as unknown as Record<string, unknown> | undefined} />

            <section data-gallery-captions className="space-y-4">
              {open.captions.length === 0 && <p className="rounded-xl border border-if-border bg-if-surface p-3 text-xs text-if-muted">이 사진에는 저장된 캡션이 없습니다.</p>}
              {captionSets(open.captions).map((set, s) => (
                <div key={s} className="space-y-2">
                  <h2 className="text-sm font-bold text-if-text">{set.title}</h2>
                  {set.items.map((text, i) => {
                    const key = `${s}-${i}`;
                    return (
                      <div key={key} className="rounded-xl border border-if-border bg-if-surface p-3">
                        <div className="mb-2 flex items-center justify-between gap-2">
                          <span className="text-[11px] font-bold text-emerald-300">{CAPTION_LABELS[i]}</span>
                          <button type="button" onClick={() => void copy(key, text)} className={BUTTON}><Copy className="h-3.5 w-3.5" /> {copied === key ? "복사 완료" : "복사"}</button>
                        </div>
                        <p className="whitespace-pre-wrap break-words text-sm leading-relaxed text-if-text">{text}</p>
                      </div>
                    );
                  })}
                </div>
              ))}
            </section>
          </article>
        ) : items.length === 0 ? (
          <p className="rounded-2xl border border-if-border bg-if-surface p-10 text-center text-xs text-if-muted">
            {loading ? "갤러리를 불러오고 있어요..." : group ? "이 묶음에는 저장된 사진이 없습니다." : "아직 저장된 사진이 없습니다. 화보를 만들면 여기에 자동으로 쌓입니다."}
          </p>
        ) : (
          <div data-gallery-grid className="grid grid-cols-2 gap-3 pb-10 sm:grid-cols-3 xl:grid-cols-4">
            {items.map((item) => (
              <button key={item.id} type="button" data-gallery-item onClick={() => show(item.id)} className="flex min-w-0 flex-col overflow-hidden rounded-2xl border border-if-border bg-if-surface text-left hover:border-emerald-500/50 cursor-pointer">
                <img src={item.thumbUrl ?? item.imageUrl} alt={gallerySummary(item.summary)} loading="lazy" className="aspect-[3/4] w-full bg-if-raised object-cover" />
                <span className="block w-full space-y-1 p-3">
                  <span className="block text-[11px] text-if-muted">{item.timestamp} · {item.config?.quality || "1K"}</span>
                  <span data-gen-model-line className="block truncate text-[10px] text-emerald-300">{imageGenInfo(item.config as unknown as Record<string, unknown>).model}</span>
                  <span className="line-clamp-3 text-xs leading-relaxed text-if-text">{item.captions[0] || "저장된 캡션 없음"}</span>
                </span>
              </button>
            ))}
          </div>
        )}
      </div>
    </main>
  );
}
