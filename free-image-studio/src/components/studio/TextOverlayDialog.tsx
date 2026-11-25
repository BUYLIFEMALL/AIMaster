"use client";

import { useEffect, useRef, useState } from "react";
import type { Writer } from "@/lib/studio/saveStore";
import { DEFAULT_OVERLAY, OVERLAY_COLORS, OVERLAY_FONTS, OVERLAY_SUB_LIMIT, OVERLAY_TEXT_LIMIT, OverlayError, canSaveOverlay, checkOverlayInput, drawOverlay, overlayFileName, overlayKey, type DrawnState, type OverlayDesign, type OverlayPosition } from "@/lib/studio/overlay";

const button = "rounded-lg bg-[var(--accent)] px-3 py-2 text-xs font-bold text-black disabled:opacity-40";
const ghost = "rounded-lg border border-[var(--line)] px-3 py-2 text-xs disabled:opacity-40";
const field = "w-full rounded-lg border border-[var(--line)] bg-[var(--bg,transparent)] px-3 py-2 text-sm";
const POSITIONS: { value: OverlayPosition; label: string }[] = [
  { value: "top", label: "위" },
  { value: "center", label: "가운데" },
  { value: "bottom", label: "아래" },
];

type Props = {
  row: { requestId: string; title: string; width?: number; height?: number };
  /** 완성 그림 원본(엔진에서 받음) — 원본은 바꾸지 않는다 */
  load: () => Promise<Blob>;
  write: Writer;
  onClose: () => void;
  onSaved: (message: string) => void;
  /** 지금도 같은 편집(회원|연결|작업)이 살아 있는가 — 파일 쓰기를 시작하기 직전과 결과를 알리기 직전에 본다(Master msg_02619dab6aed) */
  alive?: () => boolean;
};

/** 이 창이 화면에 붙어 있는가 — 그리기와 무관해 상태로 두지 않고 함수로만 다룬다 */
function createMounted() {
  let on = false;
  return { set: (x: boolean) => void (on = x), get: () => on };
}

/** 완성 그림 위에 한글 문구 넣기 — 모두 브라우저 캔버스에서(서버·AI 호출 없음). 결과는 새 파일로만 저장한다 */
export function TextOverlayDialog({ row, load, write, onClose, onSaved, alive = () => true }: Props) {
  const [mounted] = useState(createMounted);
  useEffect(() => {
    mounted.set(true);
    return () => mounted.set(false);
  }, [mounted]);
  /** 쓰기 시작·결과 알림 직전 확인: 창이 붙어 있고 같은 편집이 아직 유효한가 */
  const current = () => mounted.get() && alive();
  const canvas = useRef<HTMLCanvasElement>(null);
  const first = useRef<HTMLTextAreaElement>(null);
  const [image, setImage] = useState<HTMLImageElement | null>(null);
  const [text, setText] = useState("");
  const [sub, setSub] = useState("");
  const [design, setDesign] = useState<OverlayDesign>(DEFAULT_OVERLAY);
  const [error, setError] = useState<string | null>(null);
  // 캔버스에 마지막으로 그린 입력(열쇠값)과 결과. 저장은 이 열쇠값이 지금 입력과 같을 때만 된다.
  const [drawn, setDrawn] = useState<DrawnState | null>(null);
  const [busy, setBusy] = useState(false);
  const key = overlayKey(text, sub, design);
  const inputError = text.trim() ? checkOverlayInput(text, sub, design) : null;
  const fresh = drawn && drawn.key === key ? drawn : null;
  const ready = canSaveOverlay(drawn, key, inputError, false);
  const shownError = error ?? inputError ?? fresh?.error ?? null;
  const set = <K extends keyof OverlayDesign>(k: K, v: OverlayDesign[K]) => setDesign((d) => ({ ...d, [k]: v }));

  useEffect(() => {
    first.current?.focus();
    let url = "";
    let live = true;
    load()
      .then(
        (blob) =>
          new Promise<HTMLImageElement>((resolve, reject) => {
            url = URL.createObjectURL(blob);
            const img = new Image();
            img.onload = () => resolve(img);
            img.onerror = () => reject(new Error("그림을 열지 못했습니다."));
            img.src = url;
          }),
      )
      .then((img) => live && setImage(img))
      .catch(() => live && setError("완성 그림을 엔진에서 받지 못했습니다. 내 PC 엔진이 켜져 있는지 확인해 주세요."));
    return () => {
      live = false;
      if (url) URL.revokeObjectURL(url);
    };
  }, [load]);

  // 문구·설정이 바뀔 때마다 원본 크기 캔버스에 다시 그린다(화면에는 줄여서 보임). 글꼴이 준비된 뒤에 그린다.
  useEffect(() => {
    const c = canvas.current;
    if (!image || !c) return;
    let live = true;
    const drawKey = overlayKey(text, sub, design);
    const draw = async (): Promise<Omit<DrawnState, "key"> | null> => {
      // 입력이 잘못되면 그리지 않는다(캔버스에 남은 직전 그림은 열쇠값이 달라 저장되지 않음)
      if (text.trim() && checkOverlayInput(text, sub, design)) return null;
      try {
        const loaded = await document.fonts.load(`40px "${design.font}"`, text || "가나다");
        if (!live) return null;
        if (!loaded.length) return { error: "글꼴을 불러오지 못했습니다. 새로고침 뒤 다시 시도해 주세요.", ok: false };
        const w = image.naturalWidth;
        const h = image.naturalHeight;
        c.width = w;
        c.height = h;
        const ctx = c.getContext("2d");
        if (!ctx) return { error: "이 브라우저에서는 그림을 만들 수 없습니다.", ok: false };
        if (!text.trim()) {
          ctx.drawImage(image, 0, 0, w, h);
          return { error: null, ok: false };
        }
        drawOverlay(ctx, image, w, h, text, sub, design);
        return { error: null, ok: true };
      } catch (e) {
        return { error: e instanceof OverlayError ? e.message : "문구를 그리지 못했습니다.", ok: false };
      }
    };
    void draw().then((r) => {
      if (!live || !r) return;
      setDrawn({ key: drawKey, ...r });
    });
    return () => {
      live = false;
    };
  }, [image, text, sub, design]);

  const save = (format: "png" | "jpeg") => {
    const c = canvas.current;
    // 누른 순간의 입력으로 그린 캔버스일 때만 저장(toBlob은 누른 순간의 캔버스를 그대로 담는다)
    if (!c || !canSaveOverlay(drawn, key, inputError, busy)) return;
    setError(null);
    setBusy(true);
    c.toBlob(
      (blob) => {
        // 파일 데이터가 만들어지는 사이 창을 닫았거나 회원·연결·작업이 바뀌었으면 쓰기를 시작하지 않는다(상태 표시도 하지 않음)
        if (!current()) return;
        if (!blob) {
          setBusy(false);
          setError("저장 파일을 만들지 못했습니다.");
          return;
        }
        const name = overlayFileName(row, format);
        // 이미 시작한 쓰기는 되돌리지 않고, 끝났을 때 창이 무효면 결과 표시만 버린다(다른 창·안내를 덮지 않음)
        write(name, blob)
          .then(() => {
            if (current()) onSaved(`「${row.title}」에 문구를 넣어 ${name}(으)로 저장했습니다. 원본 그림은 그대로입니다.`);
          })
          .catch(() => {
            if (current()) setError("저장하지 못했습니다. 저장 폴더 권한을 확인하거나 다시 눌러 주세요.");
          })
          .finally(() => {
            if (mounted.get()) setBusy(false);
          });
      },
      format === "jpeg" ? "image/jpeg" : "image/png",
      0.95,
    );
  };

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-black/60 p-4">
      <section role="dialog" aria-modal="true" aria-labelledby="overlay-title" className="my-4 w-full max-w-5xl rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-4">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 id="overlay-title" className="text-base font-bold">
              ✍️ 그림 위에 한글 문구 넣기
            </h2>
            <p className="mt-1 text-xs text-[var(--muted)]">「{row.title}」 · 내 브라우저에서만 그립니다(서버·AI 비용 없음). 원본 그림은 바꾸지 않고 새 파일로 저장합니다.</p>
          </div>
          <button type="button" onClick={onClose} className={ghost} aria-label="문구 넣기 닫기">
            ✕ 닫기
          </button>
        </div>
        <div className="mt-4 grid gap-4 md:grid-cols-[1fr_320px]">
          <div className="flex min-h-48 items-center justify-center overflow-hidden rounded-xl bg-[var(--line)]">
            {!image && !error && <span className="text-xs text-[var(--muted)]">그림을 여는 중…</span>}
            <canvas ref={canvas} className={`max-h-[70vh] max-w-full ${image ? "" : "hidden"}`} aria-label="문구를 넣은 미리보기" />
          </div>
          <div className="space-y-3 text-sm">
            <label className="block">
              <span className="text-xs font-bold">문구 (여러 줄 가능, {OVERLAY_TEXT_LIMIT}자)</span>
              <textarea ref={first} value={text} onChange={(e) => setText(e.target.value)} rows={3} maxLength={OVERLAY_TEXT_LIMIT * 2} className={`${field} mt-1`} placeholder="예: 오늘만 특가! 무료 배송" />
            </label>
            <label className="block">
              <span className="text-xs font-bold">작은 둘째 줄 (선택, {OVERLAY_SUB_LIMIT}자)</span>
              <input value={sub} onChange={(e) => setSub(e.target.value)} maxLength={OVERLAY_SUB_LIMIT * 2} className={`${field} mt-1`} placeholder="예: 이번 주말까지" />
            </label>
            <fieldset>
              <legend className="text-xs font-bold">글꼴</legend>
              <div className="mt-1 flex flex-wrap gap-2">
                {OVERLAY_FONTS.map((f) => (
                  <button key={f.id} type="button" aria-pressed={design.font === f.id} onClick={() => set("font", f.id)} className={design.font === f.id ? button : ghost} style={{ fontFamily: `"${f.id}"` }}>
                    {f.label}
                  </button>
                ))}
              </div>
            </fieldset>
            <label className="block">
              <span className="text-xs font-bold">글자 크기 ({design.sizePct}%)</span>
              <input type="range" min={3} max={12} value={design.sizePct} onChange={(e) => set("sizePct", Number(e.target.value))} className="mt-1 w-full" />
            </label>
            <fieldset>
              <legend className="text-xs font-bold">글자 색</legend>
              <div className="mt-1 flex flex-wrap items-center gap-2">
                {OVERLAY_COLORS.map((c) => (
                  <button key={c.value} type="button" aria-pressed={design.color === c.value} onClick={() => set("color", c.value)} className={design.color === c.value ? button : ghost}>
                    <span className="mr-1 inline-block h-3 w-3 rounded-full border border-[var(--line)] align-middle" style={{ background: c.value }} />
                    {c.label}
                  </button>
                ))}
                <label className="text-xs">
                  직접 <input type="color" value={design.color} onChange={(e) => set("color", e.target.value)} className="ml-1 h-7 w-9 align-middle" aria-label="글자 색 직접 고르기" />
                </label>
              </div>
            </fieldset>
            <fieldset>
              <legend className="text-xs font-bold">위치</legend>
              <div className="mt-1 flex gap-2">
                {POSITIONS.map((p) => (
                  <button key={p.value} type="button" aria-pressed={design.position === p.value} onClick={() => set("position", p.value)} className={design.position === p.value ? button : ghost}>
                    {p.label}
                  </button>
                ))}
              </div>
            </fieldset>
            <label className="block">
              <span className="text-xs font-bold">배경 어둡게 ({design.dim}%)</span>
              <input type="range" min={0} max={60} step={5} value={design.dim} onChange={(e) => set("dim", Number(e.target.value))} className="mt-1 w-full" />
            </label>
            <label className="flex items-center gap-2 text-xs">
              <input type="checkbox" checked={design.shadow} onChange={(e) => set("shadow", e.target.checked)} />
              글자 그림자(밝은 그림에서 잘 보이게)
            </label>
            {!ready && !shownError && text.trim() && image && <p className="text-xs text-[var(--muted)]">미리보기를 그리는 중… 다 그린 뒤 저장할 수 있습니다.</p>}
            {shownError && (
              <p role="alert" className="text-xs text-red-300">
                {shownError}
              </p>
            )}
            <div className="flex flex-wrap gap-2 pt-1">
              <button type="button" onClick={() => save("png")} disabled={!ready || busy} className={button}>
                {busy ? "저장하는 중…" : "⬇ PNG로 저장"}
              </button>
              <button type="button" onClick={() => save("jpeg")} disabled={!ready || busy} className={ghost}>
                ⬇ JPG로 저장
              </button>
            </div>
            <p className="text-xs text-[var(--muted)]">저장 폴더를 골라 두었으면 그 폴더에, 아니면 내려받기로 받습니다.</p>
          </div>
        </div>
      </section>
    </div>
  );
}
