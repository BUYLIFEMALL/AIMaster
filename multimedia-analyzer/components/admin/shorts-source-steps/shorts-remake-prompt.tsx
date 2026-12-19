"use client";

import { useRef, useState } from "react";
import { Button } from "@/components/ui/primitives";
import type { ShortsRemakeAnalysis, ShortsRemakePromptResult } from "@/lib/reference-analysis/shorts-remake-prompt-contract";
import { replyMessage, requestRemakePrompt } from "../shorts-original/shorts-client";
import s from "./source-steps.module.css";

// REF-DREAM-REMAKE-20261215(주인님 직접 지시): 영상 분석 결과 아래에서 "똑같이 재현 1개 + 더 고퀄 변형 3개" 프롬프트를 만든다.
// 회원 본인 Gemini 키로 1회 호출(requestRemakePrompt). 원본 영상 파일 복제가 아니라 새로 생성할 9:16 이미지·영상 프롬프트다.
type Generation = ShortsRemakePromptResult["generation"];

function Copyable({ id, label, value }: { id: string; label: string; value: string }) {
  const [done, setDone] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(value);
      setDone(true);
      if (timer.current) clearTimeout(timer.current);
      timer.current = setTimeout(() => setDone(false), 1500);
    } catch { /* 클립보드가 막히면 조용히 넘어가고, 사용자가 직접 선택해 복사할 수 있다. */ }
  };
  return <div className={s.remakeField}>
    <div className={s.remakeFieldHead}>
      <span className={s.remakeFieldLabel} id={id}>{label}</span>
      <Button type="button" variant="secondary" onClick={() => void copy()}>{done ? "복사됨" : "복사"}</Button>
    </div>
    <p className={s.remakePrompt} aria-labelledby={id}>{value}</p>
  </div>;
}

export function ShortsRemakePrompt({ id, analysis }: { id: string; analysis: ShortsRemakeAnalysis }) {
  const [running, setRunning] = useState(false);
  const [notice, setNotice] = useState("");
  const [generation, setGeneration] = useState<Generation | null>(null);
  const active = useRef<AbortController | null>(null);

  const run = async () => {
    if (running) return;
    active.current?.abort();
    const controller = new AbortController();
    active.current = controller;
    setRunning(true);
    setNotice("");
    const reply = await requestRemakePrompt(analysis, controller.signal);
    if (controller.signal.aborted) return;
    setRunning(false);
    if (reply.kind === "ok") { setGeneration(reply.value.generation); return; }
    setNotice(replyMessage(reply));
  };

  return <section className={s.card} aria-labelledby={`${id}-remake`} data-report-section="remake">
    <h3 id={`${id}-remake`} className={s.sectionTitle}>🎬 같은 영상 재현 + 더 고퀄 변형 3개</h3>
    <p className={s.remakeIntro}>분석한 영상과 똑같아 보이게 만드는 재현 프롬프트 1개와, 거기서 퀄리티를 더 끌어올린 변형 3개를 만들어 드려요. 원본 영상을 그대로 복제하는 것이 아니라 새로 생성할 세로 9:16 이미지·영상 프롬프트예요.</p>
    <div className={s.actions}>
      <Button type="button" onClick={() => void run()} disabled={running}>
        {running ? "만드는 중…" : generation ? "다시 만들기" : "재현·변형 프롬프트 만들기"}</Button>
    </div>
    {notice && <p role="status" className={s.reportNote}>⚠️ {notice}</p>}

    {generation && <div className={s.remakeResult}>
      <article className={s.remakeCard} data-remake="reproduction">
        <h4 className={s.remakeCardTitle}>🎯 똑같이 재현</h4>
        <Copyable id={`${id}-rep-image`} label="이미지 프롬프트" value={generation.reproduction.imagePrompt} />
        <Copyable id={`${id}-rep-video`} label="영상 프롬프트" value={generation.reproduction.videoPrompt} />
      </article>
      {generation.variants.map((variant, index) => <article key={index} className={s.remakeCard} data-remake="variant">
        <h4 className={s.remakeCardTitle}>✨ 변형 {index + 1} · {variant.title}</h4>
        <p className={s.remakeChange}>{variant.change}</p>
        <Copyable id={`${id}-var-${index}-image`} label="이미지 프롬프트" value={variant.imagePrompt} />
        <Copyable id={`${id}-var-${index}-video`} label="영상 프롬프트" value={variant.videoPrompt} />
      </article>)}
    </div>}
  </section>;
}
