"use client";

import { useState, useEffect, useRef } from "react";
import { Sidebar } from "@/components/Sidebar";
import { ControlPanel } from "@/components/ControlPanel";
import { ImageDisplay } from "@/components/ImageDisplay";
import { type MaskedKeys } from "@/components/KeyInput";
import { SettingsView } from "@/components/SettingsView";
import { GuideView } from "@/components/GuideView";
import { GalleryView } from "@/components/GalleryView";
import { LibraryView } from "@/components/LibraryView";
import { applyItem, type LibraryItem } from "@/lib/library/model";
import { studioLook } from "@/lib/library/studioLook";
import { CAPTION_SAVE_FAILED, CAPTION_SET_SIZE, keepCaptions, mergeHistoryList } from "@/lib/gallery";
import type { InfluencerConfig, GenerationResult, HistoryItem } from "@/types/influencer";
import { assetSaveNotice } from "@/lib/assets/saveNotice";
import { historyRequestBody, textOnlyConfig } from "@/lib/requestBody";
import { CAPTION_REQUEST_FAILED, readCaptionResponse } from "@/lib/captionNotice";
import { PROVIDER_NAME, imageProviderOf, imageSizesOf, loadImageTier, saveImageTier, type ImageProvider } from "@/lib/imageModels";
import { loadHistoryImage, originalForHistory } from "@/lib/historyImage";
import { shotLabels } from "@/lib/shotInfo";
import { readGenerateResponse } from "@/lib/assets/generateResponse";
import { collectReferences, fitReferencesForSend, prepareLastResultForRefine, referenceErrorMessage } from "@/lib/referenceImage";
import { AccountScope, AssetFlowSession, CLIENT_MESSAGES, SESSION_MESSAGES, bootstrapHistory, keepPhotosIfLocked, runViewGeneration, stripPhotoFields } from "@/lib/assets/clientFlow";
import { makePendingSave, waitPendingSave, type PendingSave } from "@/lib/pendingSave";

interface InfluencerStudioProps {
  userEmail?: string | null;
  /** v1.21 「🗓 하루 일과 자동 예약」 표시 여부(서버가 src/lib/routineSchedule.ts 스위치로 판정) */
  routineScheduleEnabled?: boolean;
  /** 자산 번호 흐름(W01-UII): 서버가 모드 상수(AIF_ASSETS_MODE)로 판정해 넘긴다. 지금은 항상 false — 그때 이 화면은 기존 흐름만 쓴다 */
  assetFlow?: boolean;
}

const LOCAL_STORAGE_KEY = "ai_influencer_history_v1"; // v1.20부터는 예전 브라우저 히스토리를 계정으로 옮길 때만 읽는다

// v1.20 작업 히스토리는 회원 계정(/api/history)에 저장 — 다른 PC·브라우저에서도 보인다(최근 30개, 30일 보관).
const formatHistoryTime = (iso: string) =>
  new Date(iso).toLocaleString("ko-KR", { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" });

/** 원본을 그대로 보낼 수 없을 때(3MB 초과·data URL 아님)만 만드는 사본의 긴 변 */
const HISTORY_FALLBACK_EDGE = 1920;
/** 원본을 보낼 수 없을 때의 JPEG 사본 */
function toHistoryJpeg(src: string): Promise<string> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => {
      const scale = Math.min(1, HISTORY_FALLBACK_EDGE / Math.max(img.naturalWidth, img.naturalHeight));
      const canvas = document.createElement("canvas");
      canvas.width = Math.round(img.naturalWidth * scale);
      canvas.height = Math.round(img.naturalHeight * scale);
      const ctx = canvas.getContext("2d");
      if (!ctx) { reject(new Error("이미지를 줄이지 못했습니다.")); return; }
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      resolve(canvas.toDataURL("image/jpeg", 0.85));
    };
    img.onerror = () => reject(new Error("이미지를 읽지 못했습니다."));
    img.src = src;
  });
}

type ServerHistory = { id: string; createdAt: string; imageUrl: string; thumbUrl?: string; captions: string[]; config: InfluencerConfig; summary: string };
const fromServer = (h: ServerHistory): HistoryItem => ({ id: h.id, timestamp: formatHistoryTime(h.createdAt), imageUrl: h.imageUrl, thumbUrl: h.thumbUrl, captions: h.captions ?? [], config: h.config, summary: h.summary });

/** alive(선택): 축소본을 만드는 동안 화면 인스턴스가 끝났으면(계정 전환·이탈) 보내지 않는다 — 새 계정 이름으로 저장되지 않게 */
async function postHistory(imageSrc: string, captions: string[], config: InfluencerConfig, summary: string, alive?: () => boolean, onTooLarge?: () => void): Promise<HistoryItem | null> {
  const image = originalForHistory(imageSrc) ?? (await toHistoryJpeg(imageSrc));
  if (alive && !alive()) return null;
  return postHistoryJpeg(image, captions, config, summary, onTooLarge);
}

/** 기록 본문이 상한을 넘어 보내지 않았을 때 한 번 보이는 안내(W01y) */
const HISTORY_TOO_LARGE_NOTICE = "사진이 너무 커서 작업 갤러리에 저장하지 못했습니다. 이 사진을 내려받아 두세요.";

/** 원본 또는 대체 사본(data URL)을 히스토리로 보낸다 — postHistory의 뒷부분 그대로 */
/** onTooLarge(선택): 본문이 상한을 넘어 보내지 않았을 때(W01y) — 화면 결과·내 PC 임시 기록은 그대로 둔다 */
async function postHistoryJpeg(image: string, captions: string[], config: InfluencerConfig, summary: string, onTooLarge?: () => void): Promise<HistoryItem | null> {
  // 사진 데이터(얼굴·장소·상품 사진, 직전 결과)는 보내지 않는다 — 글자 설정만 저장(서버도 한 번 더 뺀다)
  const body = historyRequestBody({ image, captions, config, summary });
  if (body === null) { onTooLarge?.(); return null; }
  const res = await fetch("/api/history", { method: "POST", headers: { "Content-Type": "application/json" }, body });
  if (!res.ok) return null;
  const d = await res.json();
  return d.item ? fromServer(d.item) : null;
}

/** 히스토리 한 줄의 캡션을 바꾼다. 실패는 false(던지지 않는다) */
async function saveCaptions(id: string, captions: string[]): Promise<boolean> {
  try {
    const res = await fetch("/api/history", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id, captions }) });
    return res.ok;
  } catch {
    return false;
  }
}

export function InfluencerStudio({ userEmail, routineScheduleEnabled = false, assetFlow = false }: InfluencerStudioProps) {
  // 인플루언서 설정 기본값 (기본 선택은 아무것도 안 되어 있는 값)
  const [config, setConfig] = useState<InfluencerConfig>({
    gender: "",
    ethnicity: "",
    age: "",
    hairStyle: "",
    faceStyle: "",
    expression: "",
    pose: "",
    outfit: "",
    location: "",
    lighting: "",
    camera: "",
    filmStock: "",
    skin: [], // 기본 선택 없음
    aspectRatio: "9:16",
    quality: "1K",
    isAdMode: false,
    adType: "group_buy",
    productImages: [],
  });

  // 생성 결과 상태
  const [result, setResult] = useState<GenerationResult>({
    imageUrl: null,
    captions: [],
    loading: false,
    error: null,
  });

  // 본문 화면 전환
  const [showSettings, setShowSettings] = useState(false);
  // 📖 매뉴얼은 팝업 대신 화면 안에서 보여 준다(2026-10-17 디자인 리뉴얼). 입력 패널은 숨기기만 해서 입력값이 유지된다.
  const [showGuide, setShowGuide] = useState(false);
  const [showGallery, setShowGallery] = useState(false);
  const [showLibrary, setShowLibrary] = useState(false);
  // 플랫폼별 가린 키(2026-11-23). null = 아직 모름 — 그때는 화면에서 막지 않고 서버가 판정한다
  const [keys, setKeys] = useState<MaskedKeys | null>(null);
  // 2026-11-23 주인님 「팝업 띄우지 말고」: 설정은 본문 화면, 키가 없으면 그 페이지의 입력 칸으로
  const openGallery = () => {
    setShowLibrary(false);
    setShowGuide(false);
    setShowSettings(false);
    setShowGallery(true);
  };
  const openSettings = () => {
    setShowLibrary(false);
    setShowGallery(false);
    setShowGuide(false);
    setShowSettings(true);
  };
  const askForKey = (provider: ImageProvider) => {
    setShowLibrary(false);
    setShowGallery(false);
    setShowGuide(false);
    setShowSettings(true);
    setResult((prev) => ({ ...prev, loading: false, error: `${PROVIDER_NAME[provider]} API 키가 필요합니다. 「API키등록·플랫폼연동」의 ${PROVIDER_NAME[provider]} 입력 칸에 본인 키를 넣어 주세요.` }));
    setTimeout(() => {
      const input = document.getElementById(`aif-settings-key-${provider}`);
      input?.scrollIntoView({ behavior: "smooth", block: "center" });
      input?.focus({ preventScroll: true });
    }, 0);
  };

  // 활성 스텝 (사이드바 1~5 연동)
  const [activeStep, setActiveStep] = useState(1);

  // 작업 히스토리 목록
  const [historyItems, setHistoryItems] = useState<HistoryItem[]>([]);
  const [isGeneratingCaption, setIsGeneratingCaption] = useState(false);

  // ── 자산 번호 흐름(W01-UII, assetFlow일 때만) ──
  // 세션은 화면·계정 단위다: 계정이 바뀌거나 화면을 떠나면 끝낸다(진행 중 요청 취소 + 메모리 사본 주소 해제 + 번호 기억 삭제).
  // 세대 확인·취소·중복 방지는 세션(src/lib/assets/clientFlow.ts)이 한다. assetFlow가 false면 세션을 만들지 않고 아래 코드는 기존 흐름과 같다.
  // ── 계정 경계(W01-UII 보완) ── 이 화면 인스턴스는 한 계정의 것이다(진입점이 회원 id를 key로 준다 — 계정이 바뀌면 인스턴스가 새로 만들어진다).
  // 인스턴스가 끝난 뒤에는 늦게 온 응답을 적용하지 않고, 뒤따르는 쓰기(캡션·히스토리 저장·이관)를 보내지 않는다. 이미 보낸 요청의 결과는 알 수 없다.
  const scopeRef = useRef<AccountScope | null>(null);
  const alive = () => scopeRef.current?.active === true;
  const sessionRef = useRef<AssetFlowSession | null>(null);
  /** 지금 진행 중인 갤러리 저장 하나(게시 직전에 그 Promise만 최대 20초 함께 기다림). 저장 함수 두 곳만 바꾼다 */
  const pendingSaveRef = useRef<PendingSave | null>(null);
  const waitCurrentSave = (image: string) => waitPendingSave(pendingSaveRef.current, image, sessionRef.current);
  const hadSessionRef = useRef(false);
  const [isReloadingAsset, setIsReloadingAsset] = useState(false);
  // 이미지 모델 선택 보관(2026-11-20, R3 1단계): 회원이 고른 값만 이 브라우저에 둔다. 읽기·쓰기에 실패해도 화면은 기본(최고 품질)으로 정상 동작한다
  const imageTierLoadedRef = useRef(false);
  useEffect(() => {
    const saved = loadImageTier();   // 등급 값만 읽는다(src/lib/imageModels.ts) — 실패하면 null
    if (saved) setConfig((prev) => ({ ...prev, imageModel: saved, quality: (imageSizesOf(saved) as readonly string[]).includes(prev.quality) ? prev.quality : "1K" }));
    imageTierLoadedRef.current = true;
  }, []);
  useEffect(() => {
    if (imageTierLoadedRef.current && config.imageModel) saveImageTier(config.imageModel);   // 등급 값만 쓴다 — 실패해도 이번 화면은 고른 값 그대로
  }, [config.imageModel]);
  useEffect(() => {
    if (!assetFlow) return;
    const session = new AssetFlowSession({
      fetch: (input, init) => fetch(input, init),
      storageOrigin: process.env.NEXT_PUBLIC_SUPABASE_URL ?? "",
      createObjectURL: (blob) => URL.createObjectURL(blob),
      revokeObjectURL: (url) => URL.revokeObjectURL(url),
    });
    sessionRef.current = session;
    // 같은 인스턴스 안에서 모드가 바뀌어 세션을 새로 만든 경우: 앞 세션의 결과·번호·로딩·다시 불러오기 상태와 참고 사진을 남기지 않는다(첫 마운트에서는 하지 않는다).
    // 계정이 바뀌는 경우는 진입점의 key가 인스턴스 전체를 새로 만든다 — 이메일 글자로 계정을 판정하지 않는다
    if (hadSessionRef.current) {
      setResult({ imageUrl: null, captions: [], loading: false, error: null });
      setIsReloadingAsset(false);
      setConfig((prev) => ({ ...prev, personImage: undefined, placeImage: undefined, productImages: [], lastResultImage: undefined, feedback: undefined }));
    }
    hadSessionRef.current = true;
    return () => {
      session.dispose();
      if (sessionRef.current === session) sessionRef.current = null;
    };
  }, [assetFlow]);
  // 참고 사진이 바뀌면 세션에 알린다 — 올리는 중이던 작업은 취소된다(생성 요청이 나간 뒤에는 아래 setConfigGuarded가 변경 자체를 막는다)
  useEffect(() => {
    sessionRef.current?.photosChanged();
  }, [config.personImage, config.placeImage, config.productImages, config.isAdMode]);
  // 생성 요청이 나간 동안에는 참고 사진 칸의 변경을 받지 않는다(그 밖의 칸은 그대로). assetFlow가 아니면 쓰이지 않는다
  const setConfigGuarded: typeof setConfig = (value) =>
    setConfig((prev) => keepPhotosIfLocked(prev, typeof value === "function" ? value(prev) : value, !!sessionRef.current?.locked));

  // 마운트 시 사용자 API 키 상태 및 로컬 히스토리 로드
  useEffect(() => {
    const scope = new AccountScope();
    scopeRef.current = scope;
    checkApiKeyStatus();

    // 계정의 히스토리 불러오기 + 예전 브라우저 히스토리 이관(오래된 것부터 계정으로 옮기고 브라우저에서 지운다) — 순서는 예전과 같다.
    // 기다릴 때마다 범위를 확인한다(bootstrapHistory): 인스턴스가 끝났으면 목록을 적용하지 않고 남은 이관 쓰기를 보내지 않는다
    void bootstrapHistory<HistoryItem, HistoryItem>(scope, {
      list: async () => {
        const res = await fetch("/api/history", { cache: "no-store" });
        if (!res.ok) return null;
        const d = await res.json();
        return ((d.items ?? []) as ServerHistory[]).map(fromServer);
      },
      readLocal: () => {
        const saved = localStorage.getItem(LOCAL_STORAGE_KEY);
        return saved ? (JSON.parse(saved) as HistoryItem[]) : [];
      },
      move: async (item) => !!(item?.imageUrl && (await postHistory(item.imageUrl, item.captions ?? [], item.config, item.summary ?? "", () => scope.active).catch(() => null))),
      clearLocal: () => localStorage.removeItem(LOCAL_STORAGE_KEY),
      apply: (items) => setHistoryItems(items),
    }).catch((e) => console.warn("히스토리 로드 실패:", e));

    return () => { scope.end(); };
  }, []);

  // 컨트롤 패널 내 스텝 스크롤 위치 감지 (사이드바 활성화 동기화)
  useEffect(() => {
    const stepIds = [
      "step-1-appearance",
      "step-2-routine",
      "step-3-styling",
      "step-4-admode",
      "step-5-generate",
    ];

    const observer = new IntersectionObserver(
      (entries) => {
        // 한 번에 여러 단계가 걸리면(갤러리·설정에서 작업 화면으로 돌아올 때 등) 가장 위의 단계를 켠다(2026-11-24 — 전에는 마지막 것이 켜져 01을 눌러도 04가 켜졌다)
        const top = entries
          .filter((e) => e.isIntersecting && stepIds.includes(e.target.id))
          .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top)[0];
        if (top) setActiveStep(stepIds.indexOf(top.target.id) + 1);
      },
      { threshold: 0.3, rootMargin: "-10% 0px -50% 0px" }
    );

    stepIds.forEach((id) => {
      const el = document.getElementById(id);
      if (el) observer.observe(el);
    });

    return () => observer.disconnect();
  }, []);

  const checkApiKeyStatus = async () => {
    try {
      const res = await fetch("/api/user-key");
      const data = await res.json();
      setKeys(data.keys ?? null);
    } catch (err) {
      console.error("API 키 상태 확인 실패:", err);
    }
  };

  // API 키 저장 핸들러
  const handleSaveApiKey = async (provider: ImageProvider, newKey: string): Promise<boolean> => {
    try {
      const res = await fetch("/api/user-key", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ provider, apiKey: newKey }),
      });
      const data = await res.json();
      if (data.success) {
        setResult((prev) => (prev.error ? { ...prev, error: null } : prev));
        setKeys((prev) => ({ gemini: null, openai: null, replicate: null, fal: null, ...prev, [provider]: data.maskedKey }));
        return true;
      }
      return false;
    } catch {
      return false;
    }
  };

  // API 키 지우기(2026-11-24) — 공용 표에서 본인 키 한 줄만. 화면에서 두 번 확인한 뒤 부른다
  const handleDeleteApiKey = async (provider: ImageProvider): Promise<boolean> => {
    try {
      const res = await fetch(`/api/user-key?provider=${encodeURIComponent(provider)}`, { method: "DELETE" });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.success) return false;
      setKeys((prev) => (prev ? { ...prev, [provider]: null } : prev));
      return true;
    } catch {
      return false;
    }
  };

  // 히스토리 로컬스토리지 저장
  const saveToHistory = (imageUrl: string, captions: string[], usedConfig: InfluencerConfig) => {
    const newItem: HistoryItem = {
      id: "hist_" + Date.now(),
      timestamp: new Date().toLocaleString("ko-KR", {
        month: "short",
        day: "numeric",
        hour: "2-digit",
        minute: "2-digit",
      }),
      imageUrl,
      captions,
      config: usedConfig,
      summary: `${usedConfig.age}세 ${usedConfig.ethnicity === "kr" ? "한국인" : "모델"} · ${usedConfig.location.slice(0, 15)}`,
    };

    // 화면에는 바로 보이고, 계정 저장이 끝나면 서버 값(id·보기 주소)으로 바꾼다
    setHistoryItems((cur) => [newItem, ...cur.slice(0, 29)]);
    const saving = postHistory(imageUrl, captions, usedConfig, newItem.summary, alive, () => { if (alive()) setResult((prev) => (prev.imageUrl === imageUrl ? { ...prev, historyNotice: HISTORY_TOO_LARGE_NOTICE } : prev)); })
      .then((saved) => {
        if (saved && alive()) setHistoryItems((cur) => cur.filter((h) => h.id !== saved.id).map((h) => (h.id === newItem.id ? saved : h)));
        if (saved && alive()) setResult((prev) => (prev.imageUrl === imageUrl ? { ...prev, historyId: saved.id } : prev));
        return saved?.id ?? null;
      });
    // 게시 칸이 이 저장을 기다릴 수 있게 기록한다(새 저장·재시도 없음, 2026-11-29 SNS-AIF-PREPOST-RESAVE-MINIMUM)
    pendingSaveRef.current = makePendingSave([imageUrl], null, saving);
    saving.catch((e) => console.warn("히스토리 저장 실패:", e));
  };

  // 서버가 생성 직후 저장한 줄(2026-11-23): 사진을 다시 올리지 않고 목록에 넣은 뒤 캡션만 잇는다
  const showSavedHistory = (saved: { id: string; createdAt: string; imageUrl: string; thumbUrl?: string; summary: string }, shown: string, captions: string[], usedConfig: InfluencerConfig) => {
    const item: HistoryItem = { id: saved.id, timestamp: formatHistoryTime(saved.createdAt), imageUrl: saved.imageUrl || shown, thumbUrl: saved.thumbUrl, captions, config: usedConfig, summary: saved.summary };
    setHistoryItems((cur) => [item, ...cur.slice(0, 29)]);
    if (!captions.length) return;
    void saveCaptions(saved.id, captions).then((ok) => {
      if (!ok && alive()) setResult((prev) => (prev.historyId === saved.id ? { ...prev, captionNotice: CAPTION_SAVE_FAILED } : prev));
    });
  };

  // 히스토리 항목 선택
  const handleSelectHistoryItem = (item: HistoryItem) => {
    sessionRef.current?.clearResult();   // 화면이 히스토리 항목으로 바뀐다 — 메모리 사본을 놓는다(assetFlow가 아니면 세션이 없다)
    setResult({
      imageUrl: item.imageUrl,
      shot: shotLabels(item.config),
      historyId: item.id.startsWith("hist_") ? undefined : item.id,
      captions: item.captions.slice(0, CAPTION_SET_SIZE),
      loading: false,
      error: null,
    });
    setConfig({ ...item.config, feedback: undefined, lastResultImage: undefined });
    void restorePersonaPhoto(item.config.personaId);
    setShowGallery(false);
    setShowSettings(false);
    setShowGuide(false);
  };

  // 페르소나·소재
  const openLibrary = () => {
    setShowGallery(false);
    setShowGuide(false);
    setShowSettings(false);
    setShowLibrary(true);
  };
  const handleApplyLibrary = (item: LibraryItem, image: string | null): boolean => {
    if (item.kind !== "prompt" && sessionRef.current?.locked) return false;
    setConfig((prev) => applyItem(prev, { ...item, look: studioLook(item.look ?? {}) }, image));
    setShowLibrary(false);
    return true;
  };
  const handleUsePersona = async (id: string): Promise<boolean> => {
    const data = await fetch(`/api/library?id=${encodeURIComponent(id)}`, { cache: "no-store" }).then((r) => (r.ok ? r.json() : null), () => null);
    if (!alive() || !data?.item) return false;
    if (!handleApplyLibrary(data.item, data.image ?? null)) return false;
    setShowGallery(false);
    return true;
  };
  const handleReleasePersona = () =>
    setConfigGuarded((prev) => ({ ...prev, personaId: undefined, personaName: undefined, personaNote: undefined, personImage: undefined }));
  // 갤러리에서 이어서 작업: 사진은 히스토리에 없으므로 페르소나에서 다시 붙인다
  const restorePersonaPhoto = async (id?: string) => {
    if (!id) return;
    const data = await fetch(`/api/library?id=${encodeURIComponent(id)}`, { cache: "no-store" }).then((r) => (r.ok ? r.json() : null), () => null);
    if (!alive()) return;
    if (!data) {
      setResult((prev) => ({ ...prev, error: "이 사진의 캐릭터를 불러오지 못했습니다. 「캐릭터 생성/관리」에서 다시 골라 주세요." }));
      return;
    }
    if (data.image) setConfigGuarded((prev) => (prev.personaId === id ? { ...prev, personImage: data.image } : prev));
  };

  // 갤러리를 열 때: 목록과 사진 주소를 새로 받는다
  const refreshHistory = async (): Promise<boolean> => {
    try {
      const res = await fetch("/api/history", { cache: "no-store" });
      if (!res.ok) return false;
      const d = await res.json();
      if (!alive()) return true;
      const fresh = ((d.items ?? []) as ServerHistory[]).map(fromServer);
      setHistoryItems((cur) => mergeHistoryList(fresh, cur));
      return true;
    } catch {
      return false;
    }
  };

  // 갤러리 삭제: 서버에서 지워진 뒤에 목록에서 뺀다
  const handleDeleteHistoryItem = async (id: string): Promise<boolean> => {
    const ok = await fetch(`/api/history?id=${encodeURIComponent(id)}`, { method: "DELETE" }).then((r) => r.ok, () => false);
    if (ok && alive()) setHistoryItems((cur) => cur.filter((item) => item.id !== id));
    return ok;
  };

  const handleClearAllHistory = async (): Promise<boolean> => {
    let after = "";
    try {
      for (let page = 0; page < 16 && alive(); page++) {
        const params = new URLSearchParams({ all: "1" });
        if (after) params.set("after", after);
        const response = await fetch(`/api/history?${params}`, { method: "DELETE" });
        const body = await response.json();
        if (!alive()) return false;
        if (response.status === 200 && body?.ok === true) {
          setHistoryItems([]);
          localStorage.removeItem(LOCAL_STORAGE_KEY);
          return true;
        }
        const next = body?.nextAfter;
        if (response.status !== 503 || typeof next !== "string" || next.length !== 36
          || !/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(next) || next <= after) return false;
        after = next;
      }
    } catch {
      return false;
    }
    return false;
  };

  // 이미지 & 캡션 생성 실행 함수
  const handleGenerate = async (refinementFeedback?: string) => {
    const imageProvider = imageProviderOf(config.imageModel);
    if (keys && !keys[imageProvider]) {
      askForKey(imageProvider);
      return;
    }

    const isRefining = !!refinementFeedback;
    // 자산 번호 흐름일 때만: 기다린 뒤 「아직 같은 세션·같은 작업인가」를 확인한다 — 화면을 떠났거나 계정·작업이 바뀌었으면 화면에 적용하지 않고 다음 요청도 보내지 않는다.
    // 이미 보낸 요청의 결과(생성·차감)는 알 수 없다. assetFlow가 아니면 항상 참이라 기존 흐름과 같다.
    const startSession = sessionRef.current;
    const startStamp = startSession?.stamp ?? 0;
    const stillMine = () => alive() && (!assetFlow || (!!startSession && sessionRef.current === startSession && startSession.isCurrent(startStamp)));

    // W01c(2026-11-18): 보정은 방금 만든 결과(data URL)만 보낸다 — 히스토리에서 불러온 결과(서명 주소)는 보내지 않고 안내.
    // 큰 결과는 보내기 전에 JPEG(긴 변 2048, 1MB 이하)로 맞춘다. 정상 새 생성 경로는 그대로.
    let lastResultImage: string | undefined;
    if (isRefining) {
      // 자산 번호 흐름의 결과는 메모리 사본(blob:)이다 — 보정에는 지금처럼 data URL이 필요하므로 사본을 data URL로 바꿔 넘긴다. 보정 자체는 기존 경로 그대로다
      let refineSource = result.imageUrl;
      if (assetFlow && sessionRef.current?.hasResultCopy) refineSource = await sessionRef.current.resultDataUrl();
      else if (assetFlow && result.needsReload) {
        setResult((prev) => ({ ...prev, loading: false, error: SESSION_MESSAGES.NO_COPY }));
        return;
      }
      // 보정 사진을 준비하는 동안 잠근다 — 큰 사진을 받는 사이 다시 누르면 유료 생성이 두 번 나간다
      setResult((prev) => ({ ...prev, loading: true, error: null }));
      const prepared = await prepareLastResultForRefine(refineSource, loadHistoryImage);
      if (!stillMine()) return;
      if (!prepared.ok) {
        setResult((prev) => ({ ...prev, loading: false, error: prepared.message }));
        return;
      }
      lastResultImage = prepared.dataUrl;
    }

    let configToSubmit: InfluencerConfig = {
      ...config,
      feedback: refinementFeedback,
      lastResultImage,
    };

    // W01-FIT(2026-11-19): 기존 경로(사진을 요청 본문에 실어 보내는 생성·보정)는 보내기 직전에 참고 사진 합계 2MB·본문 3MiB에 맞춘다.
    // 이미 맞으면 그대로, 사진을 빼지 않고 큰 것부터 더 작게. 줄여도 안 되면 보내지 않고 안내(유료 호출 없음). 화면의 설정(config)은 바꾸지 않는다.
    // 자산 번호 흐름의 새 생성은 사진을 번호로 보내므로 대상이 아니다.
    if (!assetFlow || isRefining) {
      const fitted = await fitReferencesForSend(configToSubmit as unknown as Record<string, unknown>);
      if (!stillMine()) return;
      if (!fitted.ok) {
        setResult((prev) => ({ ...prev, loading: false, error: fitted.message }));
        return;
      }
      configToSubmit = fitted.config as unknown as InfluencerConfig;
    }

    // 서버와 같은 형식·크기 검사를 보내기 전에 한 번 — 걸리면 요청하지 않는다(유료 호출 없음, 서버도 다시 검사)
    const refCheck = collectReferences(configToSubmit as unknown as Record<string, unknown>);
    if (!refCheck.ok) {
      setResult((prev) => ({ ...prev, loading: false, error: referenceErrorMessage(refCheck.code, refCheck.field) }));
      return;
    }

    // 자산 번호 흐름: 새 생성만 새 경로로 간다. 보정은 아래의 기존 경로 그대로(사진 data URL + lastResultImage)
    if (assetFlow && !isRefining) {
      await handleGenerateWithAssets(configToSubmit);
      return;
    }

    setResult((prev) => ({
      ...prev,
      loading: true,
      error: null,
      imageUrl: isRefining ? prev.imageUrl : null,
      historyId: isRefining ? prev.historyId : undefined,
      captions: isRefining ? prev.captions : [],
      historyNotice: null,
      assetNotice: null,   // 앞 결과의 저장 안내는 새 생성을 시작할 때 지운다
    }));

    try {
      // 1) 이미지 생성 호출
      const imgRes = await fetch("/api/generate-image", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(configToSubmit),
      });

      // 응답 해석은 한 곳에서(W01x): JSON이 아니거나 이미지가 실리지 않은 응답은 고정 문구로 끝낸다 —
      // 아래의 캡션 호출·결과 표시·히스토리 기록으로 넘어가지 않고, 다시 생성하지도 않는다.
      const outcome = await readGenerateResponse(imgRes);
      if (!stillMine()) return;   // 떠났거나 바뀐 작업 — 결과를 화면에 적용하지 않고 캡션·히스토리 요청도 보내지 않는다
      if (outcome.kind !== "image") {
        if (outcome.kind === "error" && outcome.needApiKey) {
          askForKey(imageProvider);
        }
        throw new Error(outcome.message);
      }
      const imgData = outcome.body;

      const generatedImageUrl = outcome.imageUrl;
      // 원본 저장 결과 안내(W01v). 응답에 assetSaved가 없으면 null이라 화면이 예전과 같다. 안내만 한다 — 다시 생성·조회를 시작하지 않는다.
      const assetNotice = assetSaveNotice(imgData);
      const historyNotice = imgData.historySaved === "unknown" ? "작업 갤러리에 저장됐는지 확인하지 못했습니다. 이 사진을 내려받아 두세요." : null;
      const savedHistory = imgData.history as { id: string; createdAt: string; imageUrl: string; thumbUrl?: string; summary: string } | undefined;

      // 2) 캡션 생성 병렬 호출
      let generatedCaptions: string[] = [];
      let captionNotice: string | null = null;   // 기본 문구로 대신했거나 만들지 못한 사유(R2 3단계) — 캡션 칸 위에 한 줄로 보인다
      try {
        const capRes = await fetch("/api/generate-caption", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ config: textOnlyConfig(configToSubmit), refinementRequest: refinementFeedback }),
        });
        ({ captions: generatedCaptions, notice: captionNotice } = readCaptionResponse(await capRes.json()));
      } catch (capErr) {
        console.warn("캡션 생성 실패:", capErr);
        captionNotice = CAPTION_REQUEST_FAILED;
      }
      if (!stillMine()) return;

      sessionRef.current?.clearResult();   // 기존 경로의 결과(data URL)로 바뀐다 — 앞 결과의 메모리 사본을 놓는다(assetFlow가 아니면 세션이 없다)
      setResult({
        imageUrl: generatedImageUrl,
        shot: shotLabels(configToSubmit),
        captions: generatedCaptions,
        captionNotice,
        loading: false,
        error: null,
        ...(assetNotice ? { assetNotice } : {}),
        ...(historyNotice ? { historyNotice } : {}),
        ...(savedHistory ? { historyId: savedHistory.id } : {}),
      });

      // 직전 결과물 보관 & 히스토리 기록
      setConfig((prev) => ({
        ...prev,
        lastResultImage: generatedImageUrl,
        feedback: undefined,
      }));

      if (savedHistory) showSavedHistory(savedHistory, generatedImageUrl, generatedCaptions, configToSubmit);
      else if (imgData.historySaved !== "unknown") saveToHistory(generatedImageUrl, generatedCaptions, configToSubmit);
    } catch (err: any) {
      if (!stillMine()) return;
      setResult((prev) => ({
        ...prev,
        loading: false,
        error: err.message || "오류가 발생했습니다.",
      }));
    }
  };

  // ── 자산 번호 흐름의 새 생성(W01-UII) — 참고 사진 올리기 → 번호로 생성 → 결과 사본 표시. 어디서 끝나든 다시 보내지 않는다 ──
  // 순서와 「아직 같은 작업인가」 확인은 runViewGeneration(src/lib/assets/clientFlow.ts)이 한다. 여기서는 그 결과를 화면에 적용할 뿐이다.
  const handleGenerateWithAssets = async (configToSubmit: InfluencerConfig) => {
    const session = sessionRef.current;
    if (!session) {
      setResult((prev) => ({ ...prev, loading: false, error: CLIENT_MESSAGES.MODE_MISMATCH }));
      return;
    }
    if (session.busy) return;   // 이미 진행 중 — 두 번 보내지 않는다

    // historyId도 비운다(2026-11-29): 실패 뒤 [다시 불러오기]로 받은 새 사진에 앞 사진의 갤러리 번호가 남지 않게
    setResult((prev) => ({ ...prev, loading: true, error: null, imageUrl: null, historyId: undefined, captions: [], captionNotice: null, assetNotice: null, assetId: null, needsReload: false, reloadMessage: null, fileExt: undefined }));
    let flowCaptionNotice: string | null = null;   // 캡션 사유(R2 3단계) — 공용 흐름 모듈은 캡션 배열만 받으므로 여기서 따로 들고 있는다
    const done = await runViewGeneration(session, configToSubmit as unknown as Record<string, unknown>, {
      // 캡션: 기존과 같은 호출. 캡션은 사진을 쓰지 않으므로 글자 설정만 보낸다
      captions: async (textConfig) => {
        try {
          const capRes = await fetch("/api/generate-caption", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ config: textOnlyConfig(textConfig) }) });
          const { captions, notice } = readCaptionResponse(await capRes.json());
          flowCaptionNotice = notice;
          return captions;
        } catch {
          flowCaptionNotice = CAPTION_REQUEST_FAILED;
          return [];
        }
      },
      // 히스토리용 축소본(긴 변 1920 JPEG data URL) — 화면의 임시 주소(blob:)와 무관한 독립 사본
      reduce: (src) => toHistoryJpeg(src).catch(() => null),
    });
    if (sessionRef.current !== session || !alive()) return;   // 화면 인스턴스가 끝났거나 세션이 교체됐다 — 화면을 건드리지 않고 히스토리도 보내지 않는다

    if (done.kind === "ignore") return;
    if (done.kind === "cancelled") {
      setResult((prev) => ({ ...prev, loading: false, error: done.message }));
      return;
    }
    if (done.kind === "failed") {
      if (done.needApiKey) askForKey("gemini");
      // 생성은 됐지만 이미지를 받지 못한 경우(번호가 있으면) [다시 불러오기]만 보여 준다 — 스스로 조회하지 않는다
      setResult((prev) => ({ ...prev, loading: false, error: done.message, assetId: done.assetId, needsReload: done.needsReload, reloadMessage: null }));
      return;
    }

    const assetNotice = done.assetSaved === null ? null : assetSaveNotice({ assetSaved: done.assetSaved });
    setResult({
      shot: shotLabels(configToSubmit),
      imageUrl: done.imageUrl,
      captions: done.captions,
      captionNotice: flowCaptionNotice,
      loading: false,
      error: null,
      assetId: done.assetId,
      needsReload: done.needsReload,
      reloadMessage: done.reloadMessage,
      ...(done.fileExt ? { fileExt: done.fileExt } : {}),
      ...(assetNotice ? { assetNotice } : {}),
    });
    // 직전 결과 칸: 응답에 실린 이미지(data URL)는 기존처럼 둔다. 메모리 사본(blob:)은 설정에 넣지 않는다 — 보정 때 세션에서 꺼낸다
    setConfig((prev) => ({ ...prev, lastResultImage: done.lastResultImage, feedback: undefined }));
    // 히스토리: 독립 축소본으로만 기록한다(목록의 항목이 임시 주소를 참조하지 않는다). 축소본을 만들지 못했으면 기록하지 않는다
    if (done.historyImage) saveHistoryJpeg(done.historyImage, done.captions, configToSubmit, session, done.imageUrl);
  };

  // 히스토리 기록(자산 번호 흐름): 이미 줄인 JPEG를 목록에 넣고 같은 호출(/api/history)로 저장한다. 세션이 바뀌었으면 서버 응답을 목록에 적용하지 않는다
  // shown = 화면에 보인 그 사진 주소. 저장이 늦게 끝나도 지금 화면이 같은 사진(또는 그 목록 항목)일 때만 갤러리 번호를 채운다(2026-11-29)
  const saveHistoryJpeg = (jpeg: string, captions: string[], usedConfig: InfluencerConfig, session: AssetFlowSession, shown: string | null) => {
    const newItem: HistoryItem = {
      id: "hist_" + Date.now(),
      timestamp: new Date().toLocaleString("ko-KR", { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" }),
      imageUrl: jpeg,
      captions,
      config: usedConfig,
      summary: `${usedConfig.age}세 ${usedConfig.ethnicity === "kr" ? "한국인" : "모델"} · ${usedConfig.location.slice(0, 15)}`,
    };
    if (!alive()) return;
    setHistoryItems((cur) => [newItem, ...cur.slice(0, 29)]);
    const saving = postHistoryJpeg(jpeg, captions, usedConfig, newItem.summary, () => { if (alive() && sessionRef.current === session) setResult((prev) => ({ ...prev, historyNotice: HISTORY_TOO_LARGE_NOTICE })); })
      .then((saved) => {
        if (saved && alive() && sessionRef.current === session) setHistoryItems((cur) => cur.map((h) => (h.id === newItem.id ? saved : h)));
        // 서버 번호가 확인됐을 때만(임시 hist_ 번호는 저장 확인이 아니다), 지금 화면이 같은 사진(또는 그 목록 항목)이면 갤러리 번호를 채운다
        if (saved && alive() && sessionRef.current === session && saved.id && !saved.id.startsWith("hist_")) setResult((prev) => (prev.imageUrl && (prev.imageUrl === shown || prev.imageUrl === jpeg) ? { ...prev, historyId: saved.id } : prev));
        return saved?.id ?? null;
      });
    // 게시 칸이 이 저장을 기다릴 수 있게 기록한다. 세션이 바뀌면 기다리지 않는다(waitPendingSave가 세션을 대조)
    pendingSaveRef.current = makePendingSave([shown, jpeg], session, saving);
    saving.catch((e) => console.warn("히스토리 저장 실패:", e));
  };

  // [다시 불러오기] — 누를 때마다 조회 한 번. 스스로 되풀이하지 않는다.
  // 제한: 이렇게 받아 온 결과는 히스토리에 기록하지 않는다(버튼 1회 = 조회 1회, 기록 중복 0). 그 결과는 화면과 내려받기·발행·보정에만 쓰인다
  const handleReloadAsset = async () => {
    const session = sessionRef.current;
    if (!session || isReloadingAsset) return;
    setIsReloadingAsset(true);
    const view = await session.reload();
    if (sessionRef.current !== session) return;   // 세션이 교체됐다 — 새 세션의 상태를 건드리지 않는다(교체 때 이미 초기화했다)
    if (view.kind === "stale") {
      if (!view.disposed) setIsReloadingAsset(false);
      return;
    }
    setIsReloadingAsset(false);
    if (view.kind === "shown") {
      setResult((prev) => ({ ...prev, imageUrl: view.src, fileExt: view.fileExt, needsReload: false, reloadMessage: null, error: null, assetNotice: assetSaveNotice({ assetSaved: true }) }));
    } else if (view.kind === "pending" || view.kind === "checking" || view.kind === "mode_mismatch") {
      setResult((prev) => ({ ...prev, reloadMessage: view.message }));
    } else if (view.kind === "gone") {
      setResult((prev) => ({ ...prev, needsReload: false, reloadMessage: null, error: view.message }));
    }
  };

  // 캡션 단독 재생성 / 피드백
  const handleRegenerateCaption = async (captionFeedback: string) => {
    setIsGeneratingCaption(true);
    // 기다리는 사이 다른 사진으로 바꿔도 누른 사진에 저장·표시한다
    const target = { id: result.historyId, imageUrl: result.imageUrl, previous: historyItems.find((h) => h.id === result.historyId)?.captions ?? result.captions };
    try {
      const res = await fetch("/api/generate-caption", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ config: textOnlyConfig(config), refinementRequest: captionFeedback }),
      });
      const { captions, notice } = readCaptionResponse(await res.json());
      if (!alive()) return;
      // 실패하면 지금 캡션은 그대로 두고 사유만 보인다. 받은 캡션이 있으면 바꾸고 그 사유(없으면 지움)를 함께 둔다
      setResult((prev) => (prev.imageUrl === target.imageUrl ? { ...prev, ...(captions.length ? { captions } : {}), captionNotice: notice } : prev));
      // 사유가 있으면(실패·기본 문구로 대신함) 저장된 캡션을 건드리지 않는다
      if (!captions.length || notice || !target.imageUrl) return;
      const kept = keepCaptions(captions, target.previous);
      const saved = target.id ? await saveCaptions(target.id, kept) : false;
      if (!alive()) return;
      if (saved) setHistoryItems((cur) => cur.map((h) => (h.id === target.id ? { ...h, captions: kept } : h)));
      else setResult((prev) => (prev.imageUrl === target.imageUrl ? { ...prev, captionNotice: CAPTION_SAVE_FAILED } : prev));
    } catch (err) {
      console.error("캡션 재생성 실패:", err);
      if (alive()) setResult((prev) => ({ ...prev, captionNotice: CAPTION_REQUEST_FAILED }));
    } finally {
      setIsGeneratingCaption(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col md:flex-row bg-if-bg overflow-hidden font-sans">
      {/* 1. AIMaster 표준 좌측 사이드바 (지침 준수) */}
      <Sidebar
        userEmail={userEmail}
        activeStep={activeStep}
        onSelectStep={(step) => {
          setShowGuide(false);
          setShowSettings(false);
          setShowGallery(false);
          setShowLibrary(false);
          setActiveStep(step);
        }}
        onOpenApiKeyModal={openSettings}
        settingsActive={showSettings}
        onOpenHelpModal={() => { setShowLibrary(false); setShowGallery(false); setShowSettings(false); setShowGuide(true); }}
        onOpenGallery={openGallery}
        galleryActive={showGallery}
        onOpenLibrary={openLibrary}
        libraryActive={showLibrary}
        guideActive={showGuide}
      />

      {showGuide && <GuideView onStart={() => setShowGuide(false)} onGo={(to) => (to === "library" ? openLibrary() : to === "gallery" ? openGallery() : to === "settings" ? openSettings() : setShowGuide(false))} />}
      {showLibrary && <LibraryView history={historyItems} activeId={config.personaId} imageModel={config.imageModel} onApply={handleApplyLibrary} onRelease={handleReleasePersona} persona={{ name: config.personaName, note: config.personaNote }} onOpenSettings={openSettings} />}
      {showGallery && <GalleryView items={historyItems} onRefresh={refreshHistory} onContinue={handleSelectHistoryItem} onCreate={() => setShowGallery(false)} onDelete={handleDeleteHistoryItem} onClearAll={handleClearAllHistory} onUsePersona={handleUsePersona} />}
      {showSettings && <SettingsView
        keys={keys}
        onSaveKey={handleSaveApiKey}
        onDeleteKey={handleDeleteApiKey}
        onBack={() => setShowSettings(false)}
        notice={result.error}
        selectedModel={config.imageModel}
        // 그 모델이 받지 않는 화질이면 1K로 맞춘다
        onSelectModel={(tier) => setConfig((prev) => ({ ...prev, imageModel: tier, quality: (imageSizesOf(tier) as readonly string[]).includes(prev.quality) ? prev.quality : "1K" }))}
      />}

      {/* 2. 중앙 옵션 컨트롤 패널 (매뉴얼을 볼 때는 숨기기만 한다) */}
      <div className={showGuide || showSettings || showGallery || showLibrary ? "hidden" : "contents"}>
        <ControlPanel
          config={config}
          setConfig={assetFlow ? setConfigGuarded : setConfig}
          onGenerate={() => handleGenerate()}
          isLoading={result.loading}
          onOpenApiKeyModal={openSettings}
          error={result.error}
          onError={(text) => setResult((prev) => ({ ...prev, error: text }))}
          keys={keys}
          onOpenHelpModal={() => setShowGuide(true)}
          onOpenHistory={openGallery}
          historyCount={historyItems.length}
          hasApiKey={!keys || Object.values(keys).some(Boolean)}
        />

        {/* 3. 우측 뷰어 & 캡션 스튜디오 */}
        <ImageDisplay
          result={result}
          config={config}
          onRefineImage={(feedback) => handleGenerate(feedback)}
          onRegenerateCaption={handleRegenerateCaption}
          isGeneratingCaption={isGeneratingCaption}
          history={historyItems}
          onOpenSettings={openSettings}
          routineScheduleEnabled={routineScheduleEnabled}
          onReloadAsset={assetFlow ? handleReloadAsset : undefined}
          waitCurrentSave={waitCurrentSave}
          isReloadingAsset={isReloadingAsset}
        />
      </div>

    </div>
  );
}
