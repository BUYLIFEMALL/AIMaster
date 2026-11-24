"use client";

// 입력 패널의 3단계 스타일링(표정·포즈 / 의상·장소 / 조명·카메라 / 피부 텍스처) — 2026-11-24 ControlPanel.tsx에서 글자 그대로 옮김(기능 변화 없음)
import { Check, Palette, Shirt, Smile, Sun } from "lucide-react";
import {
  CAMERA_MODES,
  EXPRESSIONS,
  FILM_STOCKS,
  LIGHTINGS,
  LOCATION_CATEGORIES,
  OUTFIT_CATEGORIES,
  POSES,
  SKIN_TEXTURES,
} from "@/data/influencer-options";
import type { InfluencerConfig } from "@/types/influencer";

interface StylingSectionProps {
  config: InfluencerConfig;
  setConfig: React.Dispatch<React.SetStateAction<InfluencerConfig>>;
  toggleSkinTexture: (textureId: string) => void;
}

export function StylingSection({ config, setConfig, toggleSkinTexture }: StylingSectionProps) {
  return (
    <>
    {/* [섹션 6] 표정 및 포즈 (셀카 특화) */}
    <div id="step-3-styling" className="space-y-2.5 scroll-mt-4">
      <div className="flex items-center gap-1.5 text-xs font-bold text-pink-400">
        <Smile className="w-3.5 h-3.5" />
        <span>표정 및 포즈 (셀카 특화)</span>
      </div>

      {/* 1행: 드롭다운 */}
      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="text-[10px] text-if-muted font-bold uppercase mb-1 block">
            표정
          </label>
          <select
            value={
              EXPRESSIONS.find((e) => e.detail === config.expression)?.id || ""
            }
            onChange={(e) => {
              const opt = EXPRESSIONS.find((item) => item.id === e.target.value);
              setConfig({ ...config, expression: opt ? opt.detail : "" });
            }}
            className="w-full bg-if-raised border border-if-border rounded-lg p-2 text-xs text-if-text font-medium"
          >
            <option value="">표정 선택...</option>
            {EXPRESSIONS.map((ex) => (
              <option key={ex.id} value={ex.id}>
                {ex.labelKo}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="text-[10px] text-if-muted font-bold uppercase mb-1 block">
            포즈
          </label>
          <select
            value={
              POSES.find((p) => p.detail === config.pose)?.id || ""
            }
            onChange={(e) => {
              const opt = POSES.find((item) => item.id === e.target.value);
              setConfig({ ...config, pose: opt ? opt.detail : "" });
            }}
            className="w-full bg-if-raised border border-if-border rounded-lg p-2 text-xs text-if-text font-medium"
          >
            <option value="">포즈 선택...</option>
            {POSES.map((p) => (
              <option key={p.id} value={p.id}>
                {p.labelKo}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* 2행: 직접 수정 인풋 (네온/퍼플 보더) */}
      <div className="grid grid-cols-2 gap-3">
        <input
          type="text"
          placeholder="표정 직접 입력 (영문) 또는 위에서 선택"
          value={config.expression || ""}
          onChange={(e) => setConfig({ ...config, expression: e.target.value })}
          className="w-full bg-if-raised border border-purple-500/40 rounded-lg p-2 text-[11px] text-purple-300 font-mono focus:bg-if-raised focus:ring-1 focus:ring-purple-500 placeholder:text-if-muted truncate"
        />
        <input
          type="text"
          placeholder="포즈 직접 입력 (영문) 또는 위에서 선택"
          value={config.pose || ""}
          onChange={(e) => setConfig({ ...config, pose: e.target.value })}
          className="w-full bg-if-raised border border-purple-500/40 rounded-lg p-2 text-[11px] text-purple-300 font-mono focus:bg-if-raised focus:ring-1 focus:ring-purple-500 placeholder:text-if-muted truncate"
        />
      </div>
    </div>

    {/* [섹션 7] 의상 및 장소 */}
    <div className="space-y-2.5">
      <div className="flex items-center gap-1.5 text-xs font-bold text-pink-400">
        <Shirt className="w-3.5 h-3.5" />
        <span>의상 및 장소</span>
      </div>

      {/* 1행: 드롭다운 */}
      <div className="grid grid-cols-2 gap-3">
        <div>
          <select
            value={
              OUTFIT_CATEGORIES.flatMap((c) => c.options).find((o) => o.detail === config.outfit)?.id || ""
            }
            onChange={(e) => {
              const allOpts = OUTFIT_CATEGORIES.flatMap((c) => c.options);
              const opt = allOpts.find((o) => o.id === e.target.value);
              setConfig({ ...config, outfit: opt ? opt.detail : "" });
            }}
            className="w-full bg-if-raised border border-if-border rounded-lg p-2 text-xs text-if-text font-medium"
          >
            <option value="">의상 선택...</option>
            {OUTFIT_CATEGORIES.map((cat) => (
              <optgroup key={cat.category} label={cat.category}>
                {cat.options.map((opt) => (
                  <option key={opt.id} value={opt.id}>
                    {opt.labelKo}
                  </option>
                ))}
              </optgroup>
            ))}
          </select>
        </div>

        <div>
          <select
            value={
              LOCATION_CATEGORIES.flatMap((c) => c.options).find((o) => o.detail === config.location)?.id || ""
            }
            onChange={(e) => {
              const allOpts = LOCATION_CATEGORIES.flatMap((c) => c.options);
              const opt = allOpts.find((o) => o.id === e.target.value);
              setConfig({ ...config, location: opt ? opt.detail : "" });
            }}
            className="w-full bg-if-raised border border-if-border rounded-lg p-2 text-xs text-if-text font-medium"
          >
            <option value="">장소 선택...</option>
            {LOCATION_CATEGORIES.map((cat) => (
              <optgroup key={cat.category} label={cat.category}>
                {cat.options.map((opt) => (
                  <option key={opt.id} value={opt.id}>
                    {opt.labelKo}
                  </option>
                ))}
              </optgroup>
            ))}
          </select>
        </div>
      </div>

      {/* 2행: 직접 수정 인풋 */}
      <div className="grid grid-cols-2 gap-3">
        <input
          type="text"
          placeholder="의상 직접 입력 (영문) 또는 위에서 선택"
          value={config.outfit || ""}
          onChange={(e) => setConfig({ ...config, outfit: e.target.value })}
          className="w-full bg-if-raised border border-purple-500/40 rounded-lg p-2 text-[11px] text-purple-300 font-mono focus:bg-if-raised focus:ring-1 focus:ring-purple-500 placeholder:text-if-muted truncate"
        />
        <input
          type="text"
          placeholder="장소 직접 입력 (영문) 또는 위에서 선택"
          value={config.location || ""}
          onChange={(e) => setConfig({ ...config, location: e.target.value })}
          className="w-full bg-if-raised border border-purple-500/40 rounded-lg p-2 text-[11px] text-purple-300 font-mono focus:bg-if-raised focus:ring-1 focus:ring-purple-500 placeholder:text-if-muted truncate"
        />
      </div>
    </div>

    {/* [섹션 8] 조명 및 카메라 촬영 */}
    <div className="space-y-3">
      <div className="flex items-center gap-1.5 text-xs font-bold text-pink-400">
        <Sun className="w-3.5 h-3.5" />
        <span>조명 및 카메라 촬영</span>
      </div>

      {/* 1행: 조명 & 촬영 기기 */}
      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="text-[10px] text-if-muted font-bold uppercase mb-1 block">
            조명
          </label>
          <select
            value={config.lighting || ""}
            onChange={(e) => setConfig({ ...config, lighting: e.target.value })}
            className="w-full bg-if-raised border border-if-border rounded-lg p-2 text-xs text-if-text font-medium"
          >
            <option value="">조명 선택...</option>
            {LIGHTINGS.map((l) => (
              <option key={l.id} value={l.id}>
                {l.labelKo}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="text-[10px] text-if-muted font-bold uppercase mb-1 block">
            촬영 기기 (SELFIE 특화)
          </label>
          <select
            value={config.camera || ""}
            onChange={(e) => setConfig({ ...config, camera: e.target.value })}
            className="w-full bg-if-raised border border-if-border rounded-lg p-2 text-xs text-if-text font-medium"
          >
            <option value="">촬영 기기 선택...</option>
            {CAMERA_MODES.map((group) => (
              <optgroup key={group.category} label={group.category}>
                {group.options.map((opt) => (
                  <option key={opt.id} value={opt.id}>
                    {opt.labelKo}
                  </option>
                ))}
              </optgroup>
            ))}
          </select>
        </div>
      </div>

      {/* 2행: 필름 스톡 (전체 너비) */}
      <div>
        <label className="text-[10px] text-if-muted font-bold uppercase mb-1 block">
          필름 스톡
        </label>
        <select
          value={config.filmStock || ""}
          onChange={(e) => setConfig({ ...config, filmStock: e.target.value })}
          className="w-full bg-if-raised border border-if-border rounded-lg p-2 text-xs text-if-text font-medium"
        >
          <option value="">필름 스톡 선택...</option>
          {FILM_STOCKS.map((f) => (
            <option key={f.id} value={f.id}>
              {f.labelKo}
            </option>
          ))}
        </select>
      </div>
    </div>

    {/* [섹션 9] 피부 텍스처 디테일 (2열 체크박스 그리드) */}
    <div className="space-y-2.5">
      <div className="flex items-center gap-1.5 text-xs font-bold text-pink-400">
        <Palette className="w-3.5 h-3.5" />
        <span>피부 텍스처 디테일</span>
      </div>

      <div className="grid grid-cols-2 gap-2">
        {SKIN_TEXTURES.map((st) => {
          const isChecked = config.skin?.includes(st.id);
          return (
            <button
              key={st.id}
              type="button"
              onClick={() => toggleSkinTexture(st.id)}
              className={`flex items-center gap-2 p-2 rounded-lg border text-[11px] font-medium transition-all text-left ${
                isChecked
                  ? "bg-pink-500/10 border-pink-400 text-pink-300 font-bold"
                  : "bg-if-raised border-if-border text-if-muted hover:bg-if-raised"
              }`}
            >
              <div
                className={`w-3.5 h-3.5 rounded-xs border flex items-center justify-center shrink-0 transition-colors ${
                  isChecked
                    ? "bg-pink-500 border-pink-500 text-white"
                    : "border-if-border bg-if-surface"
                }`}
              >
                {isChecked && <Check className="w-2.5 h-2.5 stroke-[3]" />}
              </div>
              <span className="truncate">{st.labelKo}</span>
            </button>
          );
        })}
      </div>
    </div>
    </>
  );
}
