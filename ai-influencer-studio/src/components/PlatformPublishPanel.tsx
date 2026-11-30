"use client";

// 플랫폼을 고르는 「올리기」 한 칸(2026-11-23). 실제로 올릴 수 있는 곳만 고를 수 있게 둔다.
import { useEffect, useState, type ComponentProps } from "react";
import { InstagramPublishPanel } from "./InstagramPublishPanel";
import { ThreadsPublishPanel } from "./ThreadsPublishPanel";
import { ShortsPublishPanel } from "./ShortsPublishPanel";
import { PlatformTexts } from "./PlatformTexts";
import type { PlatformTextSet, TextsInput } from "@/lib/platformTexts";

const TARGETS = [["threads", "쓰레드"], ["instagram", "인스타그램"], ["shorts", "쇼츠·릴스"]] as const;

type Props = ComponentProps<typeof InstagramPublishPanel> & {
  /** 지금 사진의 갤러리 번호(AI 영상 첫 장면) */ currentHistoryId?: string; /** 글 만들기에 쓰는 이 사진의 장면 정보 */ scene: Omit<TextsInput, "caption"> };

export function PlatformPublishPanel({ scene, currentHistoryId, waitCurrentSave, ...props }: Props) {
  // 다른 사진으로 바뀌면 만든 글을 비우고, 그 사진에 저장된 글이 있으면 불러온다(2026-11-24, 표 aif_platform_texts)
  const [made, setMade] = useState<{ image: string; texts: PlatformTextSet } | null>(null);
  const texts = made?.image === props.currentImage ? made.texts : null;
  const image = props.currentImage;
  useEffect(() => {
    setMade(null);
    if (!currentHistoryId || currentHistoryId.startsWith("hist_")) return;
    let alive = true;
    fetch(`/api/platform-texts?historyId=${encodeURIComponent(currentHistoryId)}`, { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((d: { texts?: PlatformTextSet | null } | null) => {
        // 그사이 새로 만든 글이 있으면 덮지 않는다
        if (alive && d?.texts) setMade((prev) => prev ?? { image, texts: d.texts as PlatformTextSet });
      })
      .catch(() => {});
    return () => { alive = false; };
  }, [image, currentHistoryId]);
  const [target, setTarget] = useState<(typeof TARGETS)[number][0]>("threads");
  // 한 번 연 칸은 감추기만 한다(쓰던 글·진행 상태 유지)
  const [threadsOpened, setThreadsOpened] = useState(true);
  const [shortsOpened, setShortsOpened] = useState(false);
  return (
    <section data-platform-publish className="space-y-2">
      <PlatformTexts key={image} source={{ ...scene, caption: props.caption }} texts={texts} onTexts={(t) => setMade({ image, texts: t })} photoId={currentHistoryId} personaId={props.currentPersonaId} />
      <div role="group" aria-label="올릴 플랫폼" className="flex flex-wrap items-center gap-1.5">
        <span className="mr-1 text-xs font-bold text-if-text">올리기</span>
        {TARGETS.map(([key, label]) => (
          <button key={key} type="button" data-publish-target={key} aria-pressed={target === key}
            onClick={() => { setTarget(key); if (key === "threads") setThreadsOpened(true); if (key === "shorts") setShortsOpened(true); }}
            className={`rounded-lg border px-3 py-1.5 text-[11px] font-bold cursor-pointer ${target === key ? "border-pink-500 bg-pink-500 text-white" : "border-if-border text-if-muted hover:bg-if-raised"}`}>
            {label}
          </button>
        ))}
      </div>
      {/* 진행 중 저장 기다리기는 인스타·쓰레드만(같은 Promise 하나를 함께 기다림). 쇼츠는 영상 게시라 넘기지 않는다 */}
      <div hidden={target !== "instagram"}><InstagramPublishPanel {...props} currentHistoryId={currentHistoryId} waitCurrentSave={waitCurrentSave} /></div>
      {threadsOpened && <div hidden={target !== "threads"}><ThreadsPublishPanel {...props} currentHistoryId={currentHistoryId} waitCurrentSave={waitCurrentSave} caption={texts?.threads ?? props.caption} /></div>}
      {shortsOpened && <div hidden={target !== "shorts"}><ShortsPublishPanel {...props} currentHistoryId={currentHistoryId} caption={texts?.youtubeDescription ?? props.caption} title={texts?.youtubeTitle} /></div>}
    </section>
  );
}
