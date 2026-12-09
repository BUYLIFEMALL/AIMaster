"use client";

// 5단계 「저장·인스타 게시」(v1.87 후보 화면 순서 정리, 2026-12-07 주인님 지시 — 계획서 PLAN_20261207_CARDNEWS_FLOW.md 2절)
// 위→아래: 카드 미리보기 띠 → 캡션 하나(AI 생성·직접 수정·복사) → 게시 방식 셋(💾 임시저장 / ⚡ 지금 게시 / 📅 예약 게시)
// → 확인 + 실행 버튼 하나 → 이 카드뉴스의 게시 기록 → 접힌 「직접 올리기(파일 받기)」.
import { useState } from "react";
import { Download, ExternalLink, FolderDown, Loader2 } from "lucide-react";
import { renderCardToBlob } from "@/lib/cardnews/renderClient";
import { buildZip } from "@/lib/cardnews/zip";
import { CardCanvas } from "@/components/cardnews/studio/CardCanvas";
import { useStudio } from "@/components/cardnews/studio/ProjectProvider";
import { BTN_GHOST, BTN_PRIMARY, Card, ErrorNote, NeedPlan, StepHeader } from "@/components/cardnews/studio/ui";
import { CaptionEditor } from "@/components/cardnews/studio/CaptionEditor";
import { InstagramPublishPanel } from "@/components/cardnews/studio/InstagramPublishPanel";

function saveBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

function safeName(title: string): string {
  return title.replace(/[\\/:*?"<>|]+/g, "_").trim().slice(0, 40) || "cardnews";
}

export default function ExportPage() {
  const { project } = useStudio();
  const { plan, style, pages, title } = project;
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  if (!plan.topic.trim() || pages.length === 0) return <NeedPlan>먼저 1단계 기획과 2단계 문구를 마쳐주세요.</NeedPlan>;

  const noBg = pages.filter((p) => !p.imageUrl).length;
  const fileName = (i: number) => `${safeName(title)}-${String(i + 1).padStart(2, "0")}.png`;

  const downloadOne = async (i: number) => {
    setBusy(pages[i].id);
    setError(null);
    try {
      saveBlob(await renderCardToBlob(pages[i], style, plan.ratio, pages[i].imageUrl), fileName(i));
    } catch (e) {
      setError(e instanceof Error ? e.message : "저장하지 못했습니다.");
    } finally {
      setBusy(null);
    }
  };

  const downloadAll = async () => {
    setBusy("all");
    setError(null);
    try {
      for (let i = 0; i < pages.length; i++) {
        saveBlob(await renderCardToBlob(pages[i], style, plan.ratio, pages[i].imageUrl), fileName(i));
        await new Promise((r) => setTimeout(r, 400));
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "저장하지 못했습니다.");
    } finally {
      setBusy(null);
    }
  };

  const downloadZip = async () => {
    setBusy("zip");
    setError(null);
    try {
      const entries = [];
      for (let i = 0; i < pages.length; i++) {
        entries.push({ name: fileName(i), blob: await renderCardToBlob(pages[i], style, plan.ratio, pages[i].imageUrl) });
      }
      saveBlob(await buildZip(entries), `${safeName(title)}.zip`);
    } catch (e) {
      setError(e instanceof Error ? e.message : "저장하지 못했습니다.");
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className="space-y-6">
      <StepHeader
        step={5}
        title="저장·인스타 게시"
        desc="무엇을 올리는지 확인하고, 캡션을 다듬은 뒤 임시저장·지금 게시·예약 게시 중 하나를 고르세요. 파일로 직접 올리려면 맨 아래 「직접 올리기」를 펼치세요."
      />

      {/* 1. 카드 미리보기 띠 — 무엇을 올리는지 먼저 */}
      <Card className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-sm font-bold text-slate-100">올릴 카드 {pages.length}장 미리보기</h2>
          <span className="text-[11px] text-slate-400">규격: {plan.ratio === "4:5" ? "세로 피드 (1080×1350)" : "정방형 (1080×1080)"}</span>
        </div>
        <div className="-mx-1 flex snap-x gap-3 overflow-x-auto px-1 pb-2" aria-label="카드 미리보기(옆으로 넘겨 보기)">
          {pages.map((p, i) => (
            <figure key={p.id} className="w-36 shrink-0 snap-start sm:w-44">
              <CardCanvas page={p} style={style} ratio={plan.ratio} />
              <figcaption className="mt-1 text-center text-[11px] text-slate-400">
                {i + 1} / {pages.length} {i === 0 ? "(표지)" : i === pages.length - 1 ? "(마무리)" : ""}
              </figcaption>
            </figure>
          ))}
        </div>
        {noBg > 0 && <p className="rounded-xl border border-amber-400/30 bg-amber-500/10 p-3 text-xs text-amber-200">배경이 없는 {noBg}장은 색 배경으로 올라갑니다. 4단계에서 배경을 만들면 더 좋은 결과가 나옵니다.</p>}
      </Card>

      {/* 2. 캡션 하나(AI 생성·다시 생성·직접 수정·복사) */}
      <CaptionEditor />

      {/* 3~5. 게시 방식 셋 + 확인·실행 + 이 카드뉴스의 게시 기록 */}
      <InstagramPublishPanel />

      {/* 6. 직접 올리기(파일 받기) — 접힘 */}
      <details className="group rounded-2xl border border-[#262c3d] bg-[#161922] text-slate-200 shadow-lg shadow-black/20">
        <summary className="flex min-h-11 cursor-pointer list-none items-center gap-2 px-5 py-3 text-sm font-bold text-slate-100">
          <FolderDown className="h-4 w-4 text-purple-300" /> 직접 올리기(파일 받기)
          <span className="ml-auto text-[11px] font-medium text-slate-400 group-open:hidden">펼치기 ▾</span>
          <span className="ml-auto hidden text-[11px] font-medium text-slate-400 group-open:inline">접기 ▴</span>
        </summary>
        <div className="space-y-4 border-t border-[#262c3d] p-5">
          <p className="text-xs text-slate-300">PNG 파일을 받아 인스타그램 앱에서 직접 올릴 때 씁니다. 캡션은 위 「캡션」 칸의 복사 버튼을 쓰세요.</p>
          <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center">
            <button type="button" disabled={busy !== null} onClick={() => void downloadAll()} className={`${BTN_PRIMARY} min-h-11`}>
              {busy === "all" ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />} 전체 {pages.length}장 PNG 받기
            </button>
            <button type="button" disabled={busy !== null} onClick={() => void downloadZip()} className={`${BTN_GHOST} min-h-11`}>
              {busy === "zip" ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />} 전체 ZIP 한 번에 받기
            </button>
            <a href="https://www.instagram.com" target="_blank" rel="noreferrer" className={`${BTN_GHOST} min-h-11`}>
              인스타그램 열기 <ExternalLink className="h-3.5 w-3.5 text-slate-400" />
            </a>
          </div>
          <p className="text-xs text-slate-400">ZIP은 압축 파일 1개로 저장됩니다. 개별 PNG는 브라우저 다운로드 권한을 허용해주세요.</p>
          {error && <ErrorNote message={error} />}
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {pages.map((p, i) => (
              <div key={p.id} className="space-y-2 rounded-xl border border-[#262c3d] bg-[#0d0f17] p-3">
                <div className="flex items-center justify-between">
                  <span className="rounded-full bg-violet-500/15 px-2.5 py-0.5 text-xs font-bold text-violet-200">
                    {i + 1} / {pages.length} {i === 0 ? "(표지)" : i === pages.length - 1 ? "(마무리)" : ""}
                  </span>
                  <button type="button" disabled={busy !== null} onClick={() => void downloadOne(i)} className={`${BTN_GHOST} min-h-11 px-3 py-1.5 text-xs`}>
                    {busy === p.id ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Download className="h-3.5 w-3.5" />} PNG
                  </button>
                </div>
                <CardCanvas page={p} style={style} ratio={plan.ratio} />
              </div>
            ))}
          </div>
        </div>
      </details>
    </div>
  );
}
