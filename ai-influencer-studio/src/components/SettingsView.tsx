"use client";

import { ExternalLink, Shield } from "lucide-react";
import { DEFAULT_IMAGE_TIER, IMAGE_MODELS, IMAGE_PROVIDERS, PROVIDER_NAME, currentImageTier, type ImageTier } from "@/lib/imageModels";
import { KEY_INFO, KeyInput, type MaskedKeys, type SaveKey } from "./KeyInput";
import { ConnectionsPanel } from "./ConnectionsPanel";
import { TextModelBox } from "./TextModelBox";
import { ScheduleSettings } from "./ScheduleSettings";

// 🔑 API키등록·플랫폼연동 — 본문 화면(2026-11-23 주인님 「팝업 띄우지 말고」). 예전 ApiKeyModal을 대신한다.
type SettingsViewProps = {
  keys: MaskedKeys | null;
  onSaveKey: SaveKey;
  onBack: () => void;
  selectedModel: string | undefined;
  onSelectModel: (tier: ImageTier) => void;
  /** 키가 없어서 넘어왔을 때의 안내 */
  notice: string | null;
};

export function SettingsView({ keys, onSaveKey, onBack, selectedModel, onSelectModel, notice }: SettingsViewProps) {
  const current = IMAGE_MODELS.find((m) => m.tier === currentImageTier(selectedModel))!;
  return (
    <main className="flex-1 min-w-0 h-screen overflow-y-auto bg-if-bg">
      <div className="mx-auto max-w-6xl space-y-4 p-4 md:p-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h1 className="text-xl font-extrabold text-if-text">🔑 API키등록·플랫폼연동</h1>
          <button type="button" onClick={onBack} className="rounded-xl btn-3d btn-3d-rose px-4 py-2 text-xs font-bold text-white cursor-pointer">← 화보 만들기로</button>
        </div>

        {notice && <p role="alert" className="rounded-xl border border-rose-500/40 bg-rose-500/10 p-3 text-xs text-rose-200 break-keep">{notice}</p>}

        <p className="flex gap-2 rounded-xl border border-amber-500/40 bg-amber-500/10 p-3 text-[11px] leading-relaxed text-amber-300">
          <Shield className="h-4 w-4 shrink-0 text-amber-400" />
          <span>모든 AI 기능은 <strong>회원 본인의 API 키</strong>로만 동작합니다. 운영자나 다른 회원의 키로 대신하지 않습니다. 다른 프로그램에서 넣은 키를 그대로 쓰고, 여기서 바꾸면 다른 프로그램에도 바뀐 키가 쓰입니다.</span>
        </p>

        <section data-platform-box="text" className="space-y-3 rounded-3xl border-2 border-sky-500/50 bg-sky-500/10 p-4 md:p-5">
          <h2 className="text-base font-extrabold text-sky-200">📝 텍스트·분석 플랫폼</h2>
          <TextModelBox keys={keys} onSaveKey={onSaveKey} />
        </section>

        <section data-platform-box="image" className="space-y-3 rounded-3xl border-2 border-pink-500/50 bg-pink-500/10 p-4 md:p-5">
          <h2 className="text-base font-extrabold text-pink-200">🖼️ 이미지 플랫폼</h2>
          <div className="rounded-xl border border-pink-500/40 bg-pink-500/10 p-3">
            <p className="text-[11px] text-if-muted">지금 쓰는 이미지 모델</p>
            <p className="text-sm font-bold text-pink-300" data-current-model>{current.label}</p>
            {keys && !keys[current.provider] && <p className="mt-1 text-[11px] text-rose-300">{PROVIDER_NAME[current.provider]} 키를 넣어야 만들 수 있습니다.</p>}
          </div>
        <div className="grid items-start gap-3 lg:grid-cols-2">
          {IMAGE_PROVIDERS.map((p) => (
            <section key={p} className="space-y-2 rounded-2xl border border-if-border bg-if-surface p-4">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-sm font-bold text-if-text">{PROVIDER_NAME[p]}</h3>
                {keys && <span className={`text-[11px] font-bold ${keys[p] ? "text-emerald-400" : "text-rose-300"}`}>{keys[p] ? "등록됨" : "키 필요"}</span>}
              </div>
              <p className="text-[11px] text-if-muted">{KEY_INFO[p].use}</p>
              {p === "gemini" || p === "openai" ? (
                <p className="text-[11px] text-sky-300">키는 위 「텍스트·분석 플랫폼」의 {PROVIDER_NAME[p]} 키를 함께 씁니다.</p>
              ) : (
                <>
                  <KeyInput provider={p} masked={keys?.[p]} onSave={onSaveKey} id={`aif-settings-key-${p}`} />
                  <a href={KEY_INFO[p].console} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-[11px] font-semibold text-pink-400 hover:underline">
                    {PROVIDER_NAME[p]} 키 발급 화면 <ExternalLink className="h-3 w-3" />
                  </a>
                </>
              )}
              <div className="space-y-1.5 border-t border-if-border pt-2" role="radiogroup" aria-label={`${PROVIDER_NAME[p]} 이미지 모델`}>
                {IMAGE_MODELS.filter((m) => m.provider === p).map((m) => {
                  const selected = m.tier === current.tier;
                  return (
                    <button
                      key={m.tier}
                      type="button"
                      role="radio"
                      aria-checked={selected}
                      data-image-tier={m.tier}
                      onClick={() => onSelectModel(m.tier)}
                      className={`flex w-full items-start gap-2 rounded-lg border px-3 py-2 text-left cursor-pointer ${
                        selected ? "border-pink-500 bg-pink-500/10 text-pink-300" : "border-if-border bg-if-raised text-if-text hover:border-if-muted"
                      }`}
                    >
                      <span className={`mt-0.5 h-3 w-3 shrink-0 rounded-full border-2 ${selected ? "border-pink-500 bg-pink-500" : "border-if-muted"}`} />
                      <span className="min-w-0">
                        <span className="block text-xs font-bold">{m.label}{m.tier === DEFAULT_IMAGE_TIER ? " (기본)" : ""}</span>
                        <span className="block text-[11px] text-if-muted">{m.note}</span>
                      </span>
                    </button>
                  );
                })}
              </div>
            </section>
          ))}
        </div>
        <p className="text-[11px] text-sky-300">💡 MAI 2.7과 Grok 2.0(참고 사진 여러 장)은 fal 키를 넣으면 사용할 수 있습니다.</p>
        </section>

        <section data-platform-box="video" className="space-y-3 rounded-3xl border-2 border-amber-500/50 bg-amber-500/10 p-4 md:p-5">
          <h2 className="text-base font-extrabold text-amber-200">🎬 영상 생성 플랫폼</h2>
          <div className="grid items-start gap-3 sm:grid-cols-2">
            <div className="space-y-1 rounded-2xl border border-amber-500/25 bg-if-surface p-4">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-sm font-bold text-if-text">사진으로 쇼츠·릴스 영상</h3>
                <span className="text-[11px] font-bold text-emerald-400">사용 가능</span>
              </div>
              <p className="text-[11px] text-if-muted break-keep">브라우저에서 세로 1080×1920 MP4로 만듭니다. API 키와 추가 비용이 없습니다.</p>
            </div>
            <div className="space-y-1 rounded-2xl border border-amber-500/25 bg-if-surface p-4">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-sm font-bold text-if-text">AI 영상 생성 모델</h3>
                <span className="text-[11px] font-bold text-if-muted">준비 중</span>
              </div>
              <p className="text-[11px] text-if-muted break-keep">사진을 움직이는 AI 영상 모델은 아직 이 프로그램에 연결되어 있지 않습니다.</p>
            </div>
          </div>
        </section>

        <section data-platform-box="publish" className="space-y-3 rounded-3xl border-2 border-emerald-500/50 bg-emerald-500/10 p-4 md:p-5">
          <h2 className="text-base font-extrabold text-emerald-200">📤 포스팅 발행 플랫폼</h2>
          <ConnectionsPanel />

          <div className="rounded-2xl border border-if-border bg-if-surface">
            <ScheduleSettings />
          </div>
        </section>

        <section className="space-y-2 rounded-2xl border border-if-border bg-if-surface p-4">
          <h2 className="text-sm font-bold text-if-text">📖 연동 매뉴얼</h2>
          <div className="flex flex-wrap gap-2">
            {IMAGE_PROVIDERS.map((p) => (
              <a key={p} href={`https://www.buylife.xyz/guides/${KEY_INFO[p].guide}`} target="_blank" rel="noopener noreferrer" className="rounded-lg border border-if-border bg-if-raised px-3 py-2 text-[11px] font-semibold text-pink-400 hover:underline">
                {PROVIDER_NAME[p]} 키 발급 방법
              </a>
            ))}
          </div>
        </section>
      </div>
    </main>
  );
}
