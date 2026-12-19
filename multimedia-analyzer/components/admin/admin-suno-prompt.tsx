"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/primitives";
import styles from "./admin-music-semantic.module.css";

// admin-music-semantic.tsx에서 옮김(P1-07 상세 보고서도 같은 부품을 쓴다). 동작은 그대로.
// 화면 안에서 고쳐 복사할 수 있다.
export function SunoPrompt({ original }: { original: string }) {
  const [draft, setDraft] = useState(original);
  const [copy, setCopy] = useState("");
  const prompt = useRef<HTMLTextAreaElement>(null);
  const edited = draft !== original;
  // 주인님 지시(2026-11-24): 분석 프롬프트가 칸 안에 잘리지 않고 다 보이게, 칸 높이를 글 길이에 맞춘다(고치거나 화면 폭이 바뀔 때도).
  useLayoutEffect(() => fitPrompt(prompt.current), [draft]);
  useEffect(() => {
    const box = prompt.current;
    if (!box || typeof ResizeObserver === "undefined") return;
    let width = box.clientWidth;
    const observer = new ResizeObserver(() => { if (box.clientWidth !== width) { width = box.clientWidth; fitPrompt(box); } });
    observer.observe(box);
    return () => observer.disconnect();
  }, []);
  async function copyPrompt() {
    try { await navigator.clipboard.writeText(draft); setCopy("Suno 프롬프트를 복사했어요."); }
    catch { prompt.current?.focus(); prompt.current?.select(); setCopy("선택된 프롬프트를 직접 복사해 주세요."); }
  }
  return <>
    <textarea ref={prompt} className={styles.prompt} aria-label="Suno용 프롬프트 제안" value={draft}
      onChange={event => { setDraft(event.target.value); setCopy(""); }} />
    <div className={styles.actions}>
      <Button type="button" variant="secondary" onClick={copyPrompt}>Suno 프롬프트 복사</Button>
      {edited && <Button type="button" variant="ghost" onClick={() => { setDraft(original); setCopy("제안된 프롬프트로 되돌렸어요."); }}>원래대로</Button>}
    </div>
    <p className={styles.hint}>{edited ? "고친 내용은 이 화면에서만 쓰고 저장하지 않아요." : "고쳐서 복사할 수 있어요."}</p>
    <p role="status">{copy}</p>
  </>;
}

// 칸 높이를 내용 높이로 맞춘다(테두리 두께까지 더해 마지막 줄이 가려지지 않게).
export function fitPrompt(box: HTMLTextAreaElement | null) {
  if (!box) return;
  box.style.height = "auto";
  box.style.height = `${box.scrollHeight + box.offsetHeight - box.clientHeight}px`;
}
