"use client";

// 입력 패널의 광고/공구 모드 + 일관성 유지(레퍼런스 사진) — 2026-11-24 ControlPanel.tsx에서 글자 그대로 옮김(기능 변화 없음)
import { AD_TYPES } from "@/data/influencer-options";
import type { InfluencerConfig } from "@/types/influencer";
import { Camera, Check, ExternalLink, ShoppingBag, Upload, User, X } from "lucide-react";

export type UploadField = "personImage" | "placeImage" | "productImages";

interface AdReferenceSectionProps {
  config: InfluencerConfig;
  setConfig: React.Dispatch<React.SetStateAction<InfluencerConfig>>;
  fileError: { field: "product" | "reference"; text: string } | null;
  handleFileUpload: (e: React.ChangeEvent<HTMLInputElement>, field: UploadField) => void;
}

export function AdReferenceSection({ config, setConfig, fileError, handleFileUpload }: AdReferenceSectionProps) {
  const selectedAdType = AD_TYPES.find((a) => a.id === config.adType) || AD_TYPES[0];
  return (
    <>
    {/* [섹션 4] 광고/공구 모드 (AD MODE) */}
    <div id="step-4-admode" className="space-y-3 pt-1 scroll-mt-4">
      <div className="flex items-center justify-between">
        <span
          className={`text-[11px] font-bold uppercase tracking-wider flex items-center gap-1.5 ${
            config.isAdMode ? "text-amber-400" : "text-if-muted"
          }`}
        >
          <ShoppingBag className="w-3.5 h-3.5" />
          <span>광고/공구 모드 (AD MODE)</span>
        </span>

        {/* 골드/주황 사각 토글 */}
        <button
          type="button"
          onClick={() => setConfig({ ...config, isAdMode: !config.isAdMode })}
          className={`w-5 h-5 rounded-md border flex items-center justify-center transition-all ${
            config.isAdMode
              ? "bg-amber-500 border-amber-500 text-white shadow-2xs"
              : "border-if-border bg-if-surface"
          }`}
        >
          {config.isAdMode && <Check className="w-3.5 h-3.5 stroke-[3]" />}
        </button>
      </div>

      {config.isAdMode && (
        <div className="p-3.5 rounded-xl bg-amber-500/10 border border-amber-500/40 space-y-3 animate-in fade-in duration-200">
          {/* 광고 유형 5개 세로 목록 버튼 */}
          <div className="space-y-1.5">
            <label className="text-[10px] text-if-muted font-bold uppercase block">
              광고 유형 (AD TYPE)
            </label>
            <div className="space-y-1">
              {AD_TYPES.map((ad) => {
                const isSelected = config.adType === ad.id;
                return (
                  <button
                    key={ad.id}
                    type="button"
                    onClick={() => setConfig({ ...config, adType: ad.id })}
                    className={`w-full text-left px-3 py-2 rounded-lg border text-xs font-semibold transition-all flex items-center justify-between ${
                      isSelected
                        ? "bg-if-surface border-amber-400 text-amber-300 shadow-2xs ring-1 ring-amber-400"
                        : "bg-if-raised/80 border-if-border text-if-text hover:bg-if-raised"
                    }`}
                  >
                    <span>{ad.labelKo}</span>
                    {isSelected && (
                      <ExternalLink className="w-3 h-3 text-amber-500 shrink-0" />
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          {/* 선택된 광고 유형 설명 카드 */}
          {selectedAdType && (
            <div className="p-2.5 rounded-lg bg-amber-500/10 border border-amber-500/40 text-[11px] text-amber-300 leading-relaxed flex items-start gap-1.5">
              <span className="text-amber-400 font-bold shrink-0 mt-0.5">💡</span>
              <span>{selectedAdType.description}</span>
            </div>
          )}

          {/* 상품명 */}
          <div className="space-y-1">
            <label className="text-[10px] text-if-muted font-bold uppercase block">
              상품명 (PRODUCT NAME)
            </label>
            <input
              type="text"
              placeholder="예: 루미너스 앰플, 다이어트 쉐이크..."
              value={config.productName || ""}
              onChange={(e) => setConfig({ ...config, productName: e.target.value })}
              className="w-full bg-if-surface border border-if-border rounded-lg p-2 text-xs text-if-text focus:ring-1 focus:ring-amber-500 focus:border-amber-500"
            />
          </div>

          {/* 상품 사진 (최대 3장) */}
          <div className="space-y-1.5">
            {fileError?.field === "product" && <p role="alert" className="text-[11px] text-rose-300">{fileError.text}</p>}
            <div className="flex items-center justify-between text-[10px]">
              <span className="text-if-muted font-bold uppercase">상품 사진 (최대 3장)</span>
              <span className="text-amber-300 font-semibold">
                {config.productImages?.length || 0} / 3장
              </span>
            </div>

            <div className="flex flex-wrap gap-2">
              {config.productImages?.map((img, idx) => (
                <div
                  key={idx}
                  className="w-16 h-16 rounded-lg border border-if-border bg-if-surface overflow-hidden relative group"
                >
                  <img src={img} alt="제품" className="w-full h-full object-cover" />
                  <button
                    onClick={() =>
                      setConfig((prev) => ({
                        ...prev,
                        productImages: prev.productImages?.filter((_, i) => i !== idx),
                      }))
                    }
                    className="absolute top-0.5 right-0.5 bg-black/70 text-white rounded-full p-0.5 hover:bg-rose-600 transition-colors"
                  >
                    <X className="w-3 h-3" />
                  </button>
                </div>
              ))}

              {(config.productImages?.length || 0) < 3 && (
                <label className="w-16 h-16 rounded-lg border-2 border-dashed border-amber-500/40 bg-if-surface hover:bg-amber-500/20 flex flex-col items-center justify-center cursor-pointer transition-colors text-amber-400">
                  <Upload className="w-4 h-4 mb-0.5" />
                  <span className="text-[10px] font-bold">+ 추가</span>
                  <input
                    type="file"
                    accept="image/*"
                    multiple
                    onChange={(e) => handleFileUpload(e, "productImages")}
                    className="hidden"
                  />
                </label>
              )}
            </div>
          </div>
        </div>
      )}
    </div>

    {/* [섹션 5] 일관성 유지 (레퍼런스 이미지) */}
    <div className="space-y-3">
      <div className="flex items-center gap-1.5 text-xs font-bold text-pink-400">
        <Camera className="w-3.5 h-3.5" />
        <span>일관성 유지 (레퍼런스 이미지)</span>
      </div>

      <div className="grid grid-cols-2 gap-3">
        {/* 인물 고정 */}
        <div>
          <span className="text-[10px] text-if-muted font-bold uppercase mb-1 block">
            인물 고정
          </span>
          {config.personImage ? (
            <div className="w-full aspect-square rounded-xl border border-if-border overflow-hidden relative group">
              <img
                src={config.personImage}
                alt="인물 고정"
                className="w-full h-full object-cover"
              />
              <button
                onClick={() => setConfig({ ...config, personImage: undefined })}
                className="absolute top-1 right-1 bg-black/70 text-white rounded-full p-1 hover:bg-rose-600 transition-colors"
              >
                <X className="w-3 h-3" />
              </button>
            </div>
          ) : (
            <label className="w-full aspect-square rounded-xl border-2 border-dashed border-if-border hover:border-pink-500/40 bg-if-raised hover:bg-pink-500/20 flex flex-col items-center justify-center cursor-pointer transition-colors text-if-muted">
              <User className="w-6 h-6 mb-1 text-if-muted" />
              <span className="text-[11px] font-semibold text-if-muted">사진 업로드</span>
              <input
                type="file"
                accept="image/*"
                onChange={(e) => handleFileUpload(e, "personImage")}
                className="hidden"
              />
            </label>
          )}
        </div>

        {/* 장소 고정 */}
        <div>
          <span className="text-[10px] text-if-muted font-bold uppercase mb-1 block">
            장소 고정
          </span>
          {config.placeImage ? (
            <div className="w-full aspect-square rounded-xl border border-if-border overflow-hidden relative group">
              <img
                src={config.placeImage}
                alt="장소 고정"
                className="w-full h-full object-cover"
              />
              <button
                onClick={() => setConfig({ ...config, placeImage: undefined })}
                className="absolute top-1 right-1 bg-black/70 text-white rounded-full p-1 hover:bg-rose-600 transition-colors"
              >
                <X className="w-3 h-3" />
              </button>
            </div>
          ) : (
            <label className="w-full aspect-square rounded-xl border-2 border-dashed border-if-border hover:border-pink-500/40 bg-if-raised hover:bg-pink-500/20 flex flex-col items-center justify-center cursor-pointer transition-colors text-if-muted">
              <Camera className="w-6 h-6 mb-1 text-if-muted" />
              <span className="text-[11px] font-semibold text-if-muted">장소 업로드</span>
              <input
                type="file"
                accept="image/*"
                onChange={(e) => handleFileUpload(e, "placeImage")}
                className="hidden"
              />
            </label>
          )}
        </div>
      </div>
      {fileError?.field === "reference" && <p role="alert" className="text-[11px] text-rose-300">{fileError.text}</p>}
    </div>
    </>
  );
}
