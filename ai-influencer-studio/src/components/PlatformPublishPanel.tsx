"use client";

// 플랫폼을 고르는 「올리기」 한 칸(2026-11-23). 실제로 올릴 수 있는 곳만 고를 수 있게 둔다.
import { useState, type ComponentProps } from "react";
import { InstagramPublishPanel } from "./InstagramPublishPanel";
import { ThreadsPublishPanel } from "./ThreadsPublishPanel";
import { ShortsPublishPanel } from "./ShortsPublishPanel";

const TARGETS = [["instagram", "인스타그램"], ["threads", "쓰레드"], ["shorts", "쇼츠·릴스"]] as const;

export function PlatformPublishPanel(props: ComponentProps<typeof InstagramPublishPanel>) {
  const [target, setTarget] = useState<(typeof TARGETS)[number][0]>("instagram");
  // 한 번 연 칸은 감추기만 한다(쓰던 글·진행 상태 유지)
  const [threadsOpened, setThreadsOpened] = useState(false);
  const [shortsOpened, setShortsOpened] = useState(false);
  return (
    <section data-platform-publish className="space-y-2">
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
      <div hidden={target !== "instagram"}><InstagramPublishPanel {...props} /></div>
      {threadsOpened && <div hidden={target !== "threads"}><ThreadsPublishPanel {...props} /></div>}
      {shortsOpened && <div hidden={target !== "shorts"}><ShortsPublishPanel {...props} /></div>}
    </section>
  );
}
