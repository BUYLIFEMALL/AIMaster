"use client";

import { notify, askConfirm } from "@/lib/uiDialog";
import { useState, useEffect, useRef } from "react";
import Link from "next/link";
import {
  Sparkles,
  Send,
  Save,
  CheckCircle2,
  AlertCircle,
  RefreshCw,
  Copy,
  ExternalLink,
  ChevronRight,
  Layers,
  Zap,
  User,
  Tag,
  ArrowDown,
  Check,
  Wand2,
  Flame,
  Loader2,
  Download,
  Trash2,
  Maximize2,
  X,
  ImageIcon,
  SquarePen,
  BookOpen,
  Settings2,
} from "lucide-react";
import BlogSmartEditorModal from "@/components/BlogSmartEditorModal";
import { cacheablePosts } from "@/lib/postCache";
import SavedPhotoReview from "@/components/SavedPhotoReview";
import { photoReviewPost, readPhotoReview } from "@/lib/photoReviewPost";
import type { PhotoReviewResult } from "@/lib/photoReview";
import PrivatePhotoInput from "@/components/PrivatePhotoInput";
import NaverPublishSettings from "@/components/NaverPublishSettings";
import PostReviewGate from "@/components/PostReviewGate";
import { draftImageList, mergeDraftImage, bodyImageAt, removeImageFromArticle, generatedDraftImages, pendingDraftImages, countImageMarkers, moveImageMarker, reorderBodyImages, type DraftImage } from "@/lib/draftImages";
import { applyThumbnailUrl, canTitleThumbnail, overlayThumbnailTitle, restoreThumbnailUrl } from "@/lib/thumbnailTitle";
import { postReviewSnapshot } from "@/lib/postReviewSnapshot";
import ContentRetentionNotice from "@/components/ContentRetentionNotice";
import { retentionDaysLeft } from "@/lib/retention";
import type { PipelineResult } from "@/lib/ai/pipeline";
import { sanitizeYear } from "@/lib/yearPolicy";
import { BLOG_PERSONAS, type BlogPersona } from "@/types/persona";
import type { BlogViralCandidate, CollectorCategory } from "@/types/collector";
import { createClient } from "@/lib/supabase/client";
import { fetchWritingMaterials } from "@/lib/writingMaterialsRequest";
import { mergeCandidates } from "@/lib/sharedCollectedMaterials";
import { useContentCategories } from "@/hooks/useContentCategories";
import { buildEditedPostPatch } from "@/lib/editedPostSave";
import { PostSaveClient, mergeSavedPosts } from "@/lib/postSaveClient";
import { CategoryManagementModal } from "@/components/collector/CategoryManagementModal";
import { WRITING_TONES, WRITING_STYLES, getWritingStyleExample, type WritingTone, type WritingStyle } from "@/lib/ai/writingStyles";
import { ARTICLE_FORMATS, type ArticleFormat } from "@/lib/ai/articleFormats";
import { MAX_SHOPPING_LINKS, SHOPPING_DISCLOSURE } from "@/lib/shoppingLinks";
import { MAX_REFERENCE_URLS, MAX_EXTRA_INSTRUCTIONS, PASTE_MIN, PASTE_MAX } from "@/lib/referenceUrls";
import { READ_FAIL_HEAD, READ_FAIL_SKIPPED, READ_FAIL_PASTE_HINT, READ_FAIL_REGEN_COST } from "@/lib/readFailCopy";
import { CUSTOM_PERSONA_ID, MAX_CUSTOM_PERSONA_NAME, MAX_CUSTOM_PERSONA_DESC, MAX_EXPERIENCE } from "@/lib/memberVoice";
import SourceEvidence from "@/components/SourceEvidence";
import { openAIModelBadge, openAIModelTierHint, openAIModelNotice } from "@/lib/ai/openaiRequestParams";
import {
  ENGINES,
  DEFAULT_ENGINE,
  defaultModelOf,
  restoreEngine,
  IMAGE_PLATFORMS,
  IMAGE_MODELS,
  DEFAULT_IMAGE_MODELS,
  DEFAULT_IMAGE_PLATFORM,
  IMAGE_RATIOS,
  IMAGE_KEY_LABEL,
  findImageModel,
  type EngineProvider,
  type ImagePlatform,
  type ImageRatio,
} from "@/lib/ai/contentModels";

export default function MainPage() {
  const [activePersonaId, setActivePersonaId] = useState<string | null>("housewife");
  const [topic, setTopic] = useState("살림 9단이 직접 써보고 엄선한 삶의 질 수직상승 살림·가전 필수템 솔직 후기");
  const [category, setCategory] = useState("생활/살림꿀팁");
  const { categories: registeredCategories, loaded: categoriesLoaded, saveCategories } = useContentCategories();
  const [isCategoryModalOpen, setIsCategoryModalOpen] = useState(false);
  const [searchKeywords, setSearchKeywords] = useState("가전제품 비교, 살림 꿀팁, 세탁 노하우, 가성비 주방용품, 삶의 질 상승템");
  const [publishPurpose, setPublishPurpose] = useState("실제 주부 입장에서 가성비와 찐활용도를 꼼꼼하게 비교 분석하여 이웃들에게 추천");
  const [preferredTone, setPreferredTone] = useState<WritingTone>("해요체");
  const [writingStyle, setWritingStyle] = useState<WritingStyle>("default");
  const [articleFormat, setArticleFormat] = useState<ArticleFormat>("standard");
  const [shoppingLinksInput, setShoppingLinksInput] = useState("");
  // 병합 A-1(v2.16 후보): 참고 URL(본문을 읽어 근거로)·추가 지시
  const [referenceUrlsInput, setReferenceUrlsInput] = useState("");
  const [extraInstructions, setExtraInstructions] = useState("");
  // 2026-11-23: 원문 붙여넣기(주소로 읽지 못하는 글의 본문을 직접 넣어 근거로) — 티스토리 BLK-F4와 같은 규칙
  const [sourcePaste, setSourcePaste] = useState("");
  const [sourcePasteLink, setSourcePasteLink] = useState("");
  // 병합 A-2(v2.16 후보): 주제로 최근 뉴스 근거(기본 꺼짐, 저장하지 않음)
  const [topicNews, setTopicNews] = useState(false);
  // 병합 A-4(v2.17 후보): 화자 직접 입력·본인 경험 메모·경험 질문
  const [customPersonaName, setCustomPersonaName] = useState("");
  const [customPersonaDesc, setCustomPersonaDesc] = useState("");
  const [experience, setExperience] = useState("");
  const [experienceQuestions, setExperienceQuestions] = useState<string[]>([]);
  const [questionsState, setQuestionsState] = useState<{ loading: boolean; error: string }>({ loading: false, error: "" });
  const requestExperienceQuestions = async () => {
    setQuestionsState({ loading: true, error: "" });
    try {
      const res = await fetch("/api/experience-questions", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ topic, keywords: searchKeywords, engine }) });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "경험 질문을 만들지 못했습니다.");
      setExperienceQuestions(Array.isArray(data.questions) ? data.questions : []);
      setQuestionsState({ loading: false, error: "" });
    } catch (err) { setQuestionsState({ loading: false, error: err instanceof Error ? err.message : "경험 질문을 만들지 못했습니다." }); }
  };
  const [targetCharCount, setTargetCharCount] = useState<number>(2000);

  // AI 엔진 & 이미지 모델 선택 상태 (threads-content-ops와 동일 구조)
  const [engine, setEngine] = useState<{ provider: EngineProvider; model: string }>(DEFAULT_ENGINE);
  const [imageSettings, setImageSettings] = useState<{
    platform: ImagePlatform;
    model: string;
    ratio: ImageRatio;
    count: number;
  }>({
    platform: DEFAULT_IMAGE_PLATFORM,
    model: DEFAULT_IMAGE_MODELS[DEFAULT_IMAGE_PLATFORM],
    ratio: "1:1",
    count: 2,
  });
  const [preferencesLoaded, setPreferencesLoaded] = useState(false);
  const [autoGenerateImages, setAutoGenerateImages] = useState(true);
  const [preferencesSaving, setPreferencesSaving] = useState(false);
  const [preferencesNotice, setPreferencesNotice] = useState<string | null>(null);
  const [savedPreferences, setSavedPreferences] = useState<string | null>(null);
  const [preferencesError, setPreferencesError] = useState(false);
  const currentPreferences = JSON.stringify({
    textProvider: engine.provider,
    textModel: engine.model,
    imageModel: imageSettings.model,
    imageRatio: imageSettings.ratio,
    imageCount: imageSettings.count,
  });
  const preferencesUnchanged = savedPreferences === currentPreferences;
  const [configuredProviders, setConfiguredProviders] = useState<string[]>([]);
  const [generatedImages, setGeneratedImages] = useState<
    (DraftImage & { url: string })[]
  >([]);
  const coverImage=generatedImages.find(image=>image.type==="thumbnail");
  const [imagesEdited, setImagesEdited] = useState(false);
  const [imageSaveNotice, setImageSaveNotice] = useState<string | null>(null);
  const imagesRef = useRef<DraftImage[]>([]);
  const sourceEpoch = useRef(0);
  const imageBusy = useRef<number | null>(null);
  const postIdRef = useRef<string | null>(null);
  const postSaveRef = useRef<PostSaveClient | null>(null);
  const [saveRevision,setSaveRevision] = useState<string | undefined>();
  const editorSaveRef = useRef<PostSaveClient | null>(null);
  useEffect(() => () => { sourceEpoch.current++; }, []);
  const [imageGenerating, setImageGenerating] = useState<{ done: number; total: number } | null>(null);
  const [singleGeneratingIndex, setSingleGeneratingIndex] = useState<number | null>(null);
  const [thumbnailTitleBusy, setThumbnailTitleBusy] = useState(false);
  const [viewingImageUrl, setViewingImageUrl] = useState<string | null>(null);

  const [loading, setLoading] = useState(false);
  const [generatingPersonaName, setGeneratingPersonaName] = useState<string | null>(null);
  const [result, setResult] = useState<PipelineResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [needKey, setNeedKey] = useState(false);
  const [copied, setCopied] = useState(false);
  const [previewMode, setPreviewMode] = useState<"smart" | "raw">("smart");
  const [isEditorOpen, setIsEditorOpen] = useState(false);
  const [currentPostId, setCurrentPostId] = useState<string | null>(null);
  const [publishingBlocked, setPublishingBlocked] = useState(false);
  const [publishSummary, setPublishSummary] = useState("");
  const [reviewBlocked,setReviewBlocked]=useState(true);
  const [historyPosts, setHistoryPosts] = useState<any[]>([]);
  const [savedPostCount, setSavedPostCount] = useState<number>(0);
  const [isHistoryModalOpen, setIsHistoryModalOpen] = useState(false);

  // 계정 목록 불러오기
  const [accounts, setAccounts] = useState<any[]>([]);
  const [selectedBlogId, setSelectedBlogId] = useState("");

  // 당해 연도(현재 2026년) 자동 정제 헬퍼
  const cleanCurrentYear = (text: string | null | undefined): string => sanitizeYear(text);

  // 수집된 떡상 글감 목록 & 현재 선택된 글감
  const [viralCandidates, setViralCandidates] = useState<BlogViralCandidate[]>([]);
  const [selectedViral, setSelectedViral] = useState<BlogViralCandidate | null>(null);

  const applyViralCandidate = (cand: BlogViralCandidate) => {
    setSelectedViral(cand);
    setTopic(cleanCurrentYear(cand.title));
    if (cand.category) setCategory(cand.category);
    if (cand.keywords && cand.keywords.length > 0) {
      setSearchKeywords(cand.keywords.map((k) => cleanCurrentYear(k)).join(", "));
    }
    const rawPurpose = cand.angle
      ? `${cand.angle} — ${cand.content.slice(0, 100)}`
      : cand.content.slice(0, 100);
    setPublishPurpose(cleanCurrentYear(rawPurpose));
  };

  const handleClearViral = () => {
    setSelectedViral(null);
  };

  useEffect(() => {
    const saved = localStorage.getItem("nba_accounts_local");
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        setAccounts(parsed);
        if (parsed.length > 0) {
          setSelectedBlogId(parsed[0].blog_id);
        }
      } catch {}
    }
    // 서버의 본인 블로그 목록이 기준이다. 브라우저 캐시는 서버를 못 읽을 때만 쓴다(다른 계정 목록이 남지 않게).
    fetch("/api/accounts", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!data || !Array.isArray(data.accounts)) return;
        setAccounts(data.accounts);
        setSelectedBlogId((prev) => (data.accounts.some((acc: any) => acc.blog_id === prev) ? prev : data.accounts[0]?.blog_id || ""));
        try { localStorage.setItem("nba_accounts_local", JSON.stringify(data.accounts)); } catch {}
      })
      .catch(() => {});

    // 회원 서버 목록만 사용한다. 출처와 주제는 URL에 복제하지 않는다.
    // 2026-11-28: 블로그 공용 글감 보관함(다른 블로그 프로그램에서 모은 본인 글감)도 읽기 전용으로 함께 받는다 — 로그인 세션 회원을 기대 회원으로 보낼 때만.
    fetchWritingMaterials(async () => (await createClient().auth.getUser()).data.user?.id ?? null)
      .then(async response => {const data = await response.json(); if (!response.ok) throw new Error(data.error); return data;})
      .then(data => {
        const list: BlogViralCandidate[] = data.candidates || [];
        setViralCandidates(list);
        if (data.sharedUnavailable) setError("다른 블로그 프로그램에서 모은 글감을 불러오지 못했습니다. 이 프로그램 글감은 그대로 쓸 수 있습니다.");
        const params = new URLSearchParams(window.location.search);
        if (params.get("format") === "homefeed") setArticleFormat("homefeed");
        const id = params.get("viralId");
        if (id) {
          const candidate = list.find(item => item.id === id);
          if (candidate) applyViralCandidate(candidate);
          else setError("선택한 글감을 찾지 못했습니다. 본인 서버 목록에서 유효한 자료를 다시 선택해 주세요.");
        }
      }).catch(error => setError(error.message || "글감 목록을 불러오지 못했습니다."));

    // 등록된 AI 및 이미지 키 목록 불러오기
    fetch("/api/keys")
      .then((res) => res.json())
      .then((data) => {
        if (data && Array.isArray(data.registered)) {
          setConfiguredProviders(data.registered);
        }
      })
      .catch(() => {});

    // 회원별 기본 AI 모델 설정을 불러옵니다. 등록값이 없으면 현재 기본값을 그대로 사용합니다.
    fetch("/api/generation-preferences", { cache: "no-store" })
      .then(async (res) => {
        const data = await res.json();
        if (!res.ok) throw new Error("저장된 모델 설정을 불러오지 못했습니다. 현재 선택값을 확인 후 저장해 주세요.");
        return data;
      })
      .then((data) => {
        const preferences = data?.preferences;
        if (!preferences) return;

        // 저장된 플랫폼 보존 — 목록에서 뺀 모델이면 같은 플랫폼 기본 추천으로(restoreEngine, 빠른 작성과 같은 규칙)
        const savedEngine = restoreEngine(preferences.textProvider, preferences.textModel);
        if (savedEngine) {
          setEngine(savedEngine);
        }

        const savedImage = findImageModel(preferences.imageModel);
        if (savedImage && IMAGE_RATIOS.some((ratio) => ratio.value === preferences.imageRatio)) {
          setImageSettings({
            platform: savedImage.platform,
            model: savedImage.value,
            ratio: preferences.imageRatio as ImageRatio,
            count: Math.min(5, Math.max(1, Number(preferences.imageCount) || 2)),
          });
        }
        if (savedEngine && savedImage) {
          // 비교 기준은 DB에 실제로 저장된 값 — 옛 모델이 복원으로 바뀌었으면 「저장 필요」가 사실대로 보인다
          setSavedPreferences(JSON.stringify({
            textProvider: savedEngine.provider,
            textModel: preferences.textModel,
            imageModel: savedImage.value,
            imageRatio: preferences.imageRatio,
            imageCount: preferences.imageCount,
          }));
        }
      })
      .catch((loadError: Error) => {
        setPreferencesError(true);
        setPreferencesNotice(loadError.message);
      })
      .finally(() => setPreferencesLoaded(true));

    // 서버 및 로컬 보관된 원고 목록 동기화 및 개수 확인
    fetch("/api/posts")
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data?.posts && Array.isArray(data.posts)) {
          setSavedPostCount(data.posts.length);
          localStorage.setItem("nba_saved_posts", JSON.stringify(cacheablePosts(data.posts)));
        } else {
          const savedPosts = localStorage.getItem("nba_saved_posts");
          if (savedPosts) {
            const parsed = JSON.parse(savedPosts);
            if (Array.isArray(parsed)) setSavedPostCount(parsed.length);
          }
        }
      })
      .catch(() => {
        try {
          const savedPosts = localStorage.getItem("nba_saved_posts");
          if (savedPosts) {
            const parsed = JSON.parse(savedPosts);
            if (Array.isArray(parsed)) setSavedPostCount(parsed.length);
          }
        } catch {}
      });
  }, []);

  const saveGenerationPreferences = async () => {
    setPreferencesSaving(true);
    setPreferencesError(false);
    setPreferencesNotice(null);
    try {
      const res = await fetch("/api/generation-preferences", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: currentPreferences,
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "기본 모델 설정을 저장하지 못했습니다.");
      setSavedPreferences(currentPreferences);
      setPreferencesNotice("기본 모델 설정을 저장했습니다. 다음 글 생성에도 자동 적용됩니다.");
    } catch (saveError: any) {
      setPreferencesError(true);
      setPreferencesNotice(saveError.message || "기본 모델 설정을 저장하지 못했습니다.");
    } finally {
      setPreferencesSaving(false);
    }
  };

  useEffect(() => {
    if (!isHistoryModalOpen) return;
    const controller = new AbortController();
    fetch("/api/posts", {cache:"no-store",signal:controller.signal}).then(async response => {
      const data = await response.json();
      if (!response.ok || !Array.isArray(data.posts)) throw new Error("보관함 조회 실패");
      if (!controller.signal.aborted) { setHistoryPosts(data.posts); setSavedPostCount(data.posts.length); }
    }).catch(() => { if (!controller.signal.aborted) { setHistoryPosts([]); setError("서버 보관함을 확인하지 못했습니다. 연결을 확인한 뒤 다시 열어 주세요."); } });
    return () => controller.abort();
  }, [isHistoryModalOpen]);

  // 로컬 및 Supabase 서버 DB에 원고 영구 저장 및 갱신 헬퍼
  const savePostToStorage = async (
    postId: string,
    targetResult: PipelineResult,
    imagesToSave: any[] | undefined,
    status: "draft" | "queued" = "draft"
  ) => {
    if (!targetResult || typeof window === "undefined") return;
    const epoch = sourceEpoch.current;
    const finalImages = imagesToSave ?? targetResult.images ?? [];
    const postItem = {
      id: postId,
      blog_id: selectedBlogId || "myblog_sample",
      category_name: targetResult.category,
      title: targetResult.title,
      content: targetResult.content,
      excerpt: targetResult.excerpt || "",
      tags: targetResult.tags,
      images: finalImages,
      ...(targetResult.photoReview ? {photo_review: targetResult.photoReview} : {}),
      ...(targetResult.sourceBundle ? {source_id: targetResult.sourceBundle.id} : {}),
      status,
      created_at: new Date().toISOString(),
    };

    // Queue state is visible only after the server accepted the reviewed content.
    let serverPost:any=null;
    const isNewSave = !postSaveRef.current?.revision;
    try {
      if(!postSaveRef.current || postSaveRef.current.id!==postId){
        const id=/^[0-9a-f-]{36}$/i.test(postId)?postId:crypto.randomUUID();
        postSaveRef.current=new PostSaveClient({id},true);
        postId=id;postIdRef.current=id;setCurrentPostId(id);
      }
      const {id:_id,created_at:_created,...fields}=postItem;
      if(status==="draft" && postSaveRef.current.revision)delete (fields as {status?:string}).status;
      serverPost=await postSaveRef.current.save(fields);
      if(epoch!==sourceEpoch.current)return false;
      setSaveRevision(serverPost.save_revision);
      if (serverPost.images?.some((image: DraftImage) => image.storagePath)) { imagesRef.current=serverPost.images; setResult(previous=>previous ? {...previous,images:serverPost.images} : previous); }
      if(epoch===sourceEpoch.current){postIdRef.current=serverPost.id;if(serverPost.id!==postId)setCurrentPostId(serverPost.id);}
    }catch(err){if(epoch!==sourceEpoch.current)return false;setError(err instanceof Error?err.message:"서버 저장 실패");}
    if(status==="queued" && !serverPost)return false;
    if(!serverPost){
      if (!targetResult.photoReview && !targetResult.sourceBundle && !finalImages.some((image: DraftImage) => image.storagePath)) { try{localStorage.setItem(`nba_unsaved_post_${postId}`,JSON.stringify({...postItem,id:postId}));}catch{} }
      return false;
    }

    // Cache only server acknowledgments; unconfirmed drafts have a separate key.
    try {
      const existing: any[] = JSON.parse(localStorage.getItem("nba_saved_posts") || "[]");
      const updatedList=mergeSavedPosts(Array.isArray(existing)?existing:[],[serverPost]);
      localStorage.setItem("nba_saved_posts", JSON.stringify(cacheablePosts(updatedList)));
      if (isNewSave) setSavedPostCount(count => count + 1);
    } catch (err) {
      console.warn("로컬 원고 캐시 실패:", err);
    }

    return Boolean(serverPost);
  };

  // 과거 저장된 원고 불러오기
  const handleLoadSavedPost = (post: any) => {
    sourceEpoch.current++;
    setLoading(false);setImageGenerating(null);setSingleGeneratingIndex(null);
    postIdRef.current=post.id;
    postSaveRef.current=new PostSaveClient(post);setSaveRevision(post.save_revision);
    setImagesEdited(!post.images?.length || post.images.some((image:any)=>image.url || image.storagePath));
    imagesRef.current=post.images || [];
    setImageSaveNotice(null);
    setCurrentPostId(post.id);
    if (post.blog_id) setSelectedBlogId(post.blog_id);
    setResult({
      title: post.title,
      content: post.content,
      excerpt: post.excerpt || "",
      tags: post.tags || [],
      category: post.category_name,
      images: post.images || [],
      photoReview: readPhotoReview(post.photo_review),
      sourceBundle: post.source_bundle,
      stepsLog: [
        { step: "보관함 로드", status: "done", message: "저장된 원고 데이터를 성공적으로 복원했습니다." },
      ],
    });
    if (Array.isArray(post.images)) {
      setGeneratedImages(generatedDraftImages(imagesRef.current));
    }
    setIsHistoryModalOpen(false);
    setTimeout(() => {
      const el = document.getElementById("result-section");
      if (el) el.scrollIntoView({ behavior: "smooth" });
    }, 100);
  };

  const handleContinuePhotoReview = async (review: PhotoReviewResult) => {
    if (loading || imageBusy.current !== null || postSaveRef.current?.busy || isEditorOpen) return {opened:false,saved:false};
    if (!selectedBlogId || !accounts.some(account => account.blog_id === selectedBlogId)) { notify("아래 발행할 블로그를 먼저 선택해 주세요."); return {opened:false,saved:false}; }
    if (postSaveRef.current?.needsSaveRecovery) { notify("현재 원고의 보관함 저장으로 저장 결과를 먼저 확인해 주세요."); return {opened:false,saved:false}; }
    if (result && !await askConfirm("현재 원고 대신 새 사진 원고를 엽니다. 저장하지 않은 현재 편집 내용은 사라집니다. 계속할까요?")) return {opened:false,saved:false};
    if (loading || imageBusy.current !== null || postSaveRef.current?.busy || isEditorOpen) return {opened:false,saved:false};
    sourceEpoch.current++;
    const next = photoReviewPost(review, category || "일반");
    const id = crypto.randomUUID();
    postIdRef.current=id; postSaveRef.current=new PostSaveClient({id},true); editorSaveRef.current=null;
    setCurrentPostId(id); setSaveRevision(undefined); setReviewBlocked(true); setPublishingBlocked(true);
    imagesRef.current=next.images; setImagesEdited(true); setGeneratedImages([]); setImageSaveNotice(null); setError(null); setResult(next);
    const saved = await savePostToStorage(id, next, next.images);
    document.getElementById("result-section")?.scrollIntoView({behavior:"smooth"});
    return {opened:true,saved:Boolean(saved)};
  };

  const handleSelectBlogAccount = (blogId: string) => {
    setSelectedBlogId(blogId);
  };

  const handleSelectRegisteredCategory = (categoryId: string) => {
    const selected = registeredCategories.find((c) => c.id === categoryId);
    if (!selected) return;
    setCategory(selected.name);
  };

  const handleUpdateRegisteredCategories = (updated: CollectorCategory[]) => {
    const selected = registeredCategories.find((c) => c.name === category);
    if (!saveCategories(updated)) return false;
    if (selected) {
      // Follow a renamed item by ID; do not keep a deleted classification selected.
      setCategory(updated.find((c) => c.id === selected.id)?.name || "");
    }
    return true;
  };

  // 페르소나 클릭 시 조건 자동 세팅
  const handleSelectPersona = (p: BlogPersona) => {
    setActivePersonaId(p.id);
    setTopic(p.defaultTopic);
    setSearchKeywords(p.defaultKeywords);
    setPublishPurpose(p.defaultPurpose);
  };

  // 페르소나 카드의 [⚡ 즉시 생성] 클릭 시
  const handleGenerateWithPersona = async (p: BlogPersona) => {
    handleSelectPersona(p);
    setGeneratingPersonaName(p.name);
    await executeGeneration({
      // setTopic은 다음 렌더에서야 반영되므로 이전 페르소나/입력 주제(topic)를 섞지 않고 선택한 페르소나의 주제를 쓴다.
      overrideTopic: p.defaultTopic,
      overrideCategory: category || p.defaultCategory,
      overrideKeywords: p.defaultKeywords,
      overridePurpose: p.defaultPurpose,
      overrideTone: preferredTone,
      overridePersona: p,
    });
    setGeneratingPersonaName(null);
  };

  // 폼 제출 시 생성
  const handleGenerateForm = async (e: React.FormEvent) => {
    e.preventDefault();
    const activePersona = activePersonaId === CUSTOM_PERSONA_ID
      ? { id: CUSTOM_PERSONA_ID, name: customPersonaName.trim(), badge: "직접 입력", tonePrompt: customPersonaDesc.trim() }
      : BLOG_PERSONAS.find((p) => p.id === activePersonaId);
    await executeGeneration({
      overrideTopic: topic.trim() || undefined,
      overrideCategory: category,
      overrideKeywords: searchKeywords,
      overridePurpose: publishPurpose,
      overrideTone: preferredTone,
      overridePersona: activePersona,
    });
  };

  // 공통 생성 실행 함수
  const executeGeneration = async (params: {
    overrideTopic?: string;
    overrideCategory: string;
    overrideKeywords?: string;
    overridePurpose?: string;
    overrideTone: string;
    overridePersona?: Pick<BlogPersona, "id" | "name" | "badge" | "tonePrompt">;
  }) => {
    if(imageBusy.current!==null){setError("이미지 생성·저장이 끝난 뒤 새 원고를 생성해 주세요.");return;}
    if (!preferencesLoaded) {
      setError("저장된 기본 모델을 불러오는 중입니다. 잠시 뒤 생성해 주세요.");
      return;
    }
    const epoch=++sourceEpoch.current;
    postIdRef.current=null;
    imagesRef.current=[];setImagesEdited(false);setImageSaveNotice(null);
    setLoading(true);
    setError(null);
    setNeedKey(false);
    setResult(null);
    setGeneratedImages([]); // 새 글 생성 시 기존 생성 이미지 초기화

    try {
      const res = await fetch("/api/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          blogId:selectedBlogId,
          imageCount:imageSettings.count,
          topic: cleanCurrentYear(params.overrideTopic) || undefined,
          category: params.overrideCategory,
          searchKeywords: cleanCurrentYear(params.overrideKeywords),
          publishPurpose: cleanCurrentYear(params.overridePurpose),
          preferredTone: params.overrideTone,
          writingStyle,
          articleFormat,
          // 선택한 글감의 전체 내용을 사실 근거로 함께 보낸다(앞 100자만 가던 문제 수정).
          source_id: selectedViral?.id,
          shoppingLinks: shoppingLinksInput.split(/\s+/).map((link) => link.trim()).filter(Boolean),
          referenceUrls: referenceUrlsInput.split(/\s+/).map((link) => link.trim()).filter(Boolean),
          extraInstructions: extraInstructions.trim() || undefined,
          sourcePaste: sourcePaste.trim() || undefined,
          sourcePasteLink: sourcePaste.trim() ? sourcePasteLink.trim() || undefined : undefined,
          topicNews,
          experience: experience.trim() || undefined,
          targetLength: targetCharCount,
          engine, // 선택한 AI 글 생성 엔진 & 세부 모델 전달!
          persona: params.overridePersona
            ? {
                id: params.overridePersona.id,
                name: params.overridePersona.name,
                badge: params.overridePersona.badge,
                tonePrompt: params.overridePersona.tonePrompt,
              }
            : undefined,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        if (data.needKey) setNeedKey(true);
        throw new Error(data.error || "글 생성 실패");
      }

      if(epoch!==sourceEpoch.current)return;
      const newPostId = data.postId || crypto.randomUUID();
      postIdRef.current=newPostId;
      postSaveRef.current=new PostSaveClient(data.post || {id:newPostId},!data.saved);setSaveRevision(data.post?.save_revision);
      setCurrentPostId(newPostId);
      setResult(data.result);
      // 생성 완료 즉시 로컬 원고 보관함에 자동 저장
      if(!data.saved){if(!await savePostToStorage(newPostId,data.result,undefined,"draft"))return;}
      else {
        try {
          const old=JSON.parse(localStorage.getItem("nba_saved_posts") || "[]");
          const cache=mergeSavedPosts(Array.isArray(old)?old:[],[data.post]);
          localStorage.setItem("nba_saved_posts",JSON.stringify(cacheablePosts(cache)));setSavedPostCount(count => count + 1);
        }catch{/* The server draft remains saved when the optional browser cache fails. */}
      }
      if(data.saveError)setError(data.saveError);
      else {
        const notices=[
          ...(Array.isArray(data.referenceFailed) && data.referenceFailed.length?[`${READ_FAIL_HEAD} (참고 URL ${data.referenceFailed.length}개: ${data.referenceFailed.join(", ")}) ${READ_FAIL_SKIPPED}${sourcePaste.trim() ? "" : ` ${READ_FAIL_PASTE_HINT} ${READ_FAIL_REGEN_COST}`}`]:[]),
          ...(data.topicNewsFailed?["주제로 찾은 최근 72시간 뉴스가 없거나 읽지 못해 뉴스 근거 없이 썼습니다."]:[]),
        ];
        if(notices.length)setError(notices.join(" "));
      }

      // 생성 원고 저장 ACK 뒤에만 사용 표시. 원본/수명은 수정하지 않는다.
      // 공용 보관함 글감(store shared)은 이 프로그램 표 수정(PATCH)으로 보내지 않는다(읽기 전용).
      if (selectedViral && data.saved && selectedViral.store !== "shared") {
        try {
          const response = await fetch("/api/collector/materials", {method: "PATCH", headers: {"Content-Type": "application/json"}, body: JSON.stringify({changes: [{id: selectedViral.id, revision: selectedViral.revision, fields: {title: selectedViral.title, content: selectedViral.content, category: selectedViral.category, status: "used", is_archived: Boolean(selectedViral.is_archived)}}]})});
          const updated = await response.json();
          // 응답은 이 프로그램 글감만 — 화면에 있던 공용 글감(읽기 전용)은 그대로 둔다.
          if (response.ok) {setViralCandidates(prev => mergeCandidates(updated.candidates, prev.filter(candidate => candidate.store === "shared"))); setSelectedViral(updated.candidates.find((candidate: BlogViralCandidate) => candidate.id === selectedViral.id) || null);}
          else setError("원고는 저장됐지만 글감 사용 표시를 확인하지 못했습니다. 목록을 다시 확인해 주세요.");
        } catch {setError("원고는 저장됐지만 글감 사용 표시를 확인하지 못했습니다.");}
      }

      // 결과 화면으로 부드럽게 스크롤 이동
      setTimeout(() => {
        const el = document.getElementById("result-section");
        if (el) el.scrollIntoView({ behavior: "smooth" });
      }, 150);

      // ★ [본문 + 이미지 원클릭 동시 생성]: 본문 작성이 완료되면 곧바로 추천 이미지 컷 자동 생성 연동!
      if (autoGenerateImages && data.result && Array.isArray(data.result.images) && data.result.images.length > 0) {
        imagesRef.current=data.result.images;
        await generateImagesFor(data.result,postIdRef.current || newPostId,epoch);
      }
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  // Image changes update only the originating draft; content edits are never overwritten.
  const persistImages = async (postId: string, images: DraftImage[], epoch: number, content?: string) => {
    if(epoch!==sourceEpoch.current)return false;
    setImageSaveNotice("이미지 변경을 서버에 저장 중입니다.");
    try {
      if(!/^[0-9a-f-]{36}$/i.test(postId))throw new Error("원고를 서버에 먼저 저장한 뒤 이미지를 저장해 주세요.");
      if(postSaveRef.current?.id!==postId)throw new Error("원고를 다시 열어 저장해 주세요.");
      const post=await postSaveRef.current.save({images,...(content!==undefined?{content}:{})});
      if(epoch!==sourceEpoch.current)return false;
      setSaveRevision(post.save_revision);
      try {
        const cached=JSON.parse(localStorage.getItem("nba_saved_posts") || "[]");
        localStorage.setItem("nba_saved_posts",JSON.stringify(cacheablePosts(mergeSavedPosts(cached,[post]))));
      }catch{/* Server storage remains authoritative when the optional cache fails. */}
      if(epoch===sourceEpoch.current)setImageSaveNotice("이미지 변경을 서버에 저장했습니다. 최종 원고를 다시 검수해 주세요.");
      return true;
    }catch(err){
      if(epoch===sourceEpoch.current)setImageSaveNotice(`이미지 저장 실패: ${err instanceof Error?err.message:"통신 오류"} 보관함 저장으로 다시 저장해 주세요.`);
      return false;
    }
  };

  const generateImagesFor = async (targetResult: PipelineResult, targetId: string, epoch=sourceEpoch.current) => {
    if(!targetResult || imageBusy.current!==null)return;
    if(postSaveRef.current?.id!==targetId || postSaveRef.current.needsSaveRecovery){setError("원고·이미지 저장을 먼저 확인해 주세요. 보관함 저장으로 재시도하거나 최신 원고를 다시 연 뒤 생성해 주세요.");return;}
    const plans=imagesRef.current.length?imagesRef.current:targetResult.images || [];
    const promptsToUse=pendingDraftImages(plans);
    if(!promptsToUse.length)return;
    imagesRef.current=plans;
    imageBusy.current=epoch;
    setImageGenerating({done:0,total:promptsToUse.length});setError(null);
    let failed=0;
    const failures:string[]=[];
    try {
      for(let i=0;i<promptsToUse.length;i++){
        if(epoch!==sourceEpoch.current)break;
        const item=promptsToUse[i];
        try {
          const res=await fetch("/api/generate-image",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({prompt:item.prompt,imageModel:imageSettings.model,ratio:imageSettings.ratio,caption:item.caption,type:item.type})});
          const data=await res.json();
          if(epoch!==sourceEpoch.current)break;
          if(!res.ok || !data.url){if(data.needKey)setNeedKey(true);throw new Error(data.error || "이미지 주소가 없습니다.");}
          const image={url:data.url,type:item.type,caption:item.caption,prompt:item.prompt};
          const next=mergeDraftImage(imagesRef.current,image,plans);
          imagesRef.current=next;setGeneratedImages(generatedDraftImages(next));setImagesEdited(true);
          setResult(previous=>previous?{...previous,images:next}:previous);
          // Each completed image survives a later provider/network failure.
          if(!await persistImages(targetId,next,epoch))break;
        }catch(err){failed++;const message=`${item.caption}: ${err instanceof Error?err.message:"통신 오류"}`;failures.push(message);if(epoch===sourceEpoch.current)setError(message);}
        if(epoch===sourceEpoch.current)setImageGenerating({done:i+1,total:promptsToUse.length});
      }
      if(failed && epoch===sourceEpoch.current)setError(`이미지 ${failed}장 생성에 실패했습니다. 성공한 이미지는 보존합니다. 실패한 컷만 다시 생성해 주세요. ${failures.join(" / ")}`);
    }finally{
      if(imageBusy.current===epoch)imageBusy.current=null;
      if(epoch===sourceEpoch.current)setImageGenerating(null);
    }
  };

  const handleGenerateImages = async () => {
    if(!result || !currentPostId || imageBusy.current!==null)return;
    await generateImagesFor(result,currentPostId);
  };

  const handleGenerateSingleImage = async (index:number,item:{prompt:string;caption:string;type:"thumbnail"|"body"}) => {
    if(!result || !currentPostId || imageBusy.current!==null)return;
    if(postSaveRef.current?.id!==currentPostId || postSaveRef.current.needsSaveRecovery){setError("원고·이미지 저장을 먼저 확인해 주세요. 보관함 저장으로 재시도하거나 최신 원고를 다시 연 뒤 생성해 주세요.");return;}
    const epoch=sourceEpoch.current,targetId=currentPostId;
    imageBusy.current=epoch;setSingleGeneratingIndex(index);setError(null);
    try {
      const res=await fetch("/api/generate-image",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({prompt:item.prompt,imageModel:imageSettings.model,ratio:imageSettings.ratio,caption:item.caption,type:item.type})});
      const data=await res.json();
      if(epoch!==sourceEpoch.current)return;
      if(!res.ok || !data.url){if(data.needKey)setNeedKey(true);throw new Error(data.error || "이미지 생성 실패");}
      const image={url:data.url,type:item.type,caption:item.caption,prompt:item.prompt};
      const next=mergeDraftImage(imagesRef.current,image,result.images);
      imagesRef.current=next;setGeneratedImages(generatedDraftImages(next));setImagesEdited(true);
      setResult(previous=>previous?{...previous,images:next}:previous);
      await persistImages(targetId,next,epoch);
    }catch(err){if(epoch===sourceEpoch.current)setError(err instanceof Error?err.message:"이미지 생성 실패");}
    finally{if(imageBusy.current===epoch)imageBusy.current=null;if(epoch===sourceEpoch.current)setSingleGeneratingIndex(null);}
  };

  const handleRemoveGeneratedImage = async (targetIndex:number) => {
    if(!currentPostId || imageBusy.current!==null)return;
    const epoch=sourceEpoch.current;imageBusy.current=epoch;
    const removed=generatedDraftImages(imagesRef.current)[targetIndex];
    if(!removed){imageBusy.current=null;return;}
    const content=result && removed?.url?removeImageFromArticle(result.content,removed.url):undefined;
    const changed=content!==undefined && content!==result?.content;
    const next=imagesRef.current.filter(image=>image.caption!==removed.caption);
    imagesRef.current=next;setGeneratedImages(generatedDraftImages(next));setImagesEdited(true);
    setResult(previous=>previous?{...previous,images:next,...(changed?{content:content!,reviewStatus:undefined,reviewNote:undefined}:{})}:previous);
    try{await persistImages(currentPostId,next,epoch,changed?content:undefined);}finally{if(imageBusy.current===epoch)imageBusy.current=null;}
  };

  // 병합 A-5: 본문 이미지를 위/아래 소제목으로 옮긴다(확장이 소제목 단위로 배치하므로). 표시 수와 이미지 수가 다르면 옮기지 않는다.
  const imageMoveSlot = (idx:number) => {
    if(!result || generatedImages[idx]?.type!=="body")return null;
    if(countImageMarkers(result.content)!==generatedImages.filter(image=>image.type==="body").length)return null;
    return generatedImages.slice(0,idx).filter(image=>image.type==="body").length;
  };

  const handleMoveGeneratedImage = async (slot:number,direction:"up"|"down") => {
    if(!result || !currentPostId || imageBusy.current!==null)return;
    const moved=moveImageMarker(result.content,slot,direction);
    if(!moved)return;
    const epoch=sourceEpoch.current;imageBusy.current=epoch;
    const next=reorderBodyImages(imagesRef.current,moved.from,moved.to);
    imagesRef.current=next;setGeneratedImages(generatedDraftImages(next));setImagesEdited(true);
    setResult(previous=>previous?{...previous,images:next,content:moved.content,reviewStatus:undefined,reviewNote:undefined}:previous);
    try{await persistImages(currentPostId,next,epoch,moved.content);}finally{if(imageBusy.current===epoch)imageBusy.current=null;}
  };

  // 병합 A-6: 이미 만든 대표 이미지에 원고 제목 글자를 합성한다(다시 만들지 않아 AI 비용 없음). 항상 글자 없는 원본 위에 그린다.
  const handleThumbnailTitle = async (mode:"apply"|"restore") => {
    if(!result || !currentPostId || imageBusy.current!==null)return;
    const thumb=imagesRef.current.find(canTitleThumbnail);
    if(!thumb?.url)return;
    const epoch=sourceEpoch.current,targetId=currentPostId;imageBusy.current=epoch;
    setThumbnailTitleBusy(true);setError(null);
    try{
      let next:DraftImage[];
      if(mode==="restore")next=restoreThumbnailUrl(imagesRef.current);
      else{
        const blob=await overlayThumbnailTitle(thumb.originalUrl || thumb.url,result.title);
        const form=new FormData();form.append("file",new File([blob],"thumbnail-title.jpg",{type:"image/jpeg"}));
        const res=await fetch("/api/upload-image",{method:"POST",body:form});
        const data=await res.json().catch(()=>({}));
        if(!res.ok || !data.url)throw new Error(data.error || "제목 글자 넣은 이미지를 저장하지 못했습니다.");
        if(epoch!==sourceEpoch.current)return;
        next=applyThumbnailUrl(imagesRef.current,data.url);
      }
      imagesRef.current=next;setGeneratedImages(generatedDraftImages(next));setImagesEdited(true);
      setResult(previous=>previous?{...previous,images:next}:previous);
      await persistImages(targetId,next,epoch);
    }catch(err){if(epoch===sourceEpoch.current)setError(err instanceof Error?err.message:"제목 글자를 넣지 못했습니다.");}
    finally{if(imageBusy.current===epoch)imageBusy.current=null;setThumbnailTitleBusy(false);}
  };

  const handlePublishToQueue = async () => {
    if (!result) return;
    if(reviewBlocked || publishingBlocked || imageBusy.current!==null || loading)return;
    const finalImagesToSave = draftImageList(imagesRef.current, result.images, imagesEdited);
    const targetId = currentPostId || "post-" + Date.now();
    if(!await savePostToStorage(targetId, result, finalImagesToSave, "queued")){notify("작업 대기 등록에 실패했습니다. 오류 안내를 확인하고 원고를 다시 검수해 주세요.");return;}
    notify("크롬 확장의 작업 대기에 등록되었습니다. 저장한 진행 방식에 따라 준비 또는 최종 발행을 진행합니다. 크롬 브라우저가 열려 있으면 스마트에디터 ONE에 직접 타이핑 및 이미지 첨부를 시작합니다.");
  };

  const handleSaveDraft = async () => {
    if (!result || imageBusy.current!==null || loading) return;
    const finalImagesToSave = draftImageList(imagesRef.current, result.images, imagesEdited);
    const targetId = currentPostId || "post-" + Date.now();
    const saved=await savePostToStorage(targetId, result, finalImagesToSave, "draft");
    if(saved){setImageSaveNotice("원고와 이미지 변경을 서버에 저장했습니다. 최종 원고를 다시 검수해 주세요.");setError(null);}
    notify(saved?"서버 보관함에 원고를 저장했습니다.":"서버 저장에 실패했습니다. 화면과 로컬 원고를 유지하며 오류 안내를 확인해 주세요.");
  };

  const copyContent = () => {
    if (!result) return;
    let formatted = result.content;
    let bodySlotIndex = 1;
    // [IMAGE INSERT - ...] 위치를 생성된 실제 이미지 URL 마크다운으로 치환
    formatted = formatted.replace(/\[IMAGE INSERT\s*-\s*([^\]]+)\]/g, (match, desc) => {
      const img = bodyImageAt(generatedImages, bodySlotIndex - 1);
      bodySlotIndex++;
      if (img?.url) {
        return `\n\n![${img.caption || desc}](${img.url})\n\n`;
      }
      return match;
    });

    const thumbImg = coverImage?.url ? `![${result.title} 대표 썸네일](${coverImage!.url})\n\n` : "";
    const full = `# ${result.title}\n\n${thumbImg}${formatted}\n\n태그: ${result.tags.map((t) => "#" + t).join(" ")}`;
    navigator.clipboard.writeText(full);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  // 스마트 에디터에서 편집 완료 시 호출되는 핸들러
  const handleSaveEditedContent = async (updated: {
    title: string;
    content: string;
    excerpt: string;
    tags: string[];
    category?: string;
    isHtml: boolean;
  }) => {
    if(!result)return false;
    const epoch=sourceEpoch.current;
    const nextResult={...result,title:updated.title,content:updated.content,excerpt:updated.excerpt,tags:updated.tags,category:updated.category || result.category,reviewStatus:undefined,reviewNote:undefined};
    const patch=buildEditedPostPatch(currentPostId,{title:nextResult.title,content:nextResult.content,category:nextResult.category,tags:nextResult.tags});
    try {
      if(patch){
        const saver=editorSaveRef.current;
        if(saver?.id!==patch.id)throw new Error("원고를 다시 열어 저장해 주세요.");
        const {id:_id,...fields}=patch;
        const expected=saver.revision;
        const post=await saver.save(fields);
        if(epoch!==sourceEpoch.current)return false;
        postSaveRef.current?.adopt(post,expected);setSaveRevision(post.save_revision);
        try {
          const cached=JSON.parse(localStorage.getItem("nba_saved_posts") || "[]");
          localStorage.setItem("nba_saved_posts",JSON.stringify(cacheablePosts(mergeSavedPosts(cached,[post]))));
        }catch{/* Server save is complete even when browser caching fails. */}
      }else if(!await savePostToStorage(currentPostId || "post-"+Date.now(),nextResult,draftImageList(imagesRef.current,nextResult.images || [],imagesEdited),"draft")){
        throw new Error("서버 저장에 실패했습니다. 편집 내용을 보존한 채 다시 저장해 주세요.");
      }
      if(epoch!==sourceEpoch.current)return false;
      setResult(nextResult);if(updated.category)setCategory(updated.category);
      notify("편집한 원고를 서버에 저장했습니다. 최종 원고를 다시 검수해 주세요.");
      return true;
    }catch(err){notify(err instanceof Error?err.message:"원고 저장 실패");return false;}
  };

  // 스마트에디터 본문 인라인 렌더링 헬퍼 (소제목 서식화 및 [IMAGE INSERT] 실제 이미지 치환)
  const renderSmartArticle = (content: string) => {
    if (!content) return null;

    // 만약 위지윅 에디터에서 편집된 HTML 콘텐츠인 경우 prose 스타일로 렌더링
    const isHtmlContent = /<(p|h1|h2|h3|img|div|ul|ol|table|blockquote)[^>]*>/i.test(content);
    if (isHtmlContent) {
      return (
        <div
          className="prose max-w-none text-sm sm:text-base text-neutral-800 leading-relaxed font-sans space-y-3"
          dangerouslySetInnerHTML={{ __html: content }}
        />
      );
    }

    const lines = content.split("\n");
    const elements: React.ReactNode[] = [];
    let currentParagraphLines: string[] = [];
    let bodySlotIndex = 0; // 본문 내 [IMAGE INSERT] 출현 순서

    const flushParagraph = (key: string) => {
      if (currentParagraphLines.length > 0) {
        const text = currentParagraphLines.join("\n").trim();
        if (text) {
          elements.push(
            <p key={key} className="text-sm sm:text-base text-neutral-800 leading-relaxed whitespace-pre-line font-normal my-3">
              {text}
            </p>
          );
        }
        currentParagraphLines = [];
      }
    };

    lines.forEach((line, idx) => {
      const trimmed = line.trim();

      // 1. [SECTION - ...] 스마트에디터 소제목
      if (trimmed.startsWith("[SECTION") && trimmed.endsWith("]")) {
        flushParagraph(`p-before-sec-${idx}`);
        const secTitle = trimmed.replace(/^\[SECTION\s*-\s*/, "").replace(/\]$/, "");
        elements.push(
          <div key={`sec-${idx}`} className="pt-4 pb-1 border-b border-neutral-200 my-4">
            <h3 className="text-base sm:text-lg font-extrabold text-neutral-900 flex items-center gap-2">
              <span className="text-emerald-600 font-black">📌</span>
              <span>{secTitle}</span>
            </h3>
          </div>
        );
        return;
      }

      // 2. [IMAGE INSERT - ...] 인라인 이미지 삽입 위치
      if (trimmed.startsWith("[IMAGE INSERT") && trimmed.endsWith("]")) {
        flushParagraph(`p-before-img-${idx}`);
        const imgDesc = trimmed.replace(/^\[IMAGE INSERT\s*-\s*/, "").replace(/\]$/, "");
        bodySlotIndex++;
        const targetSlot = bodySlotIndex; // 1, 2, ...
        // 매칭 이미지: index 0은 썸네일, 본문 컷은 targetSlot (1번째 본문 컷 = index 1)
        const matchedImage = bodyImageAt(generatedImages, bodySlotIndex - 1);
        const promptItem = result?.images?.[targetSlot] || result?.images?.find((p) => p.type === "body") || result?.images?.[0];

        if (matchedImage && matchedImage.url) {
          elements.push(
            <figure key={`img-slot-${idx}`} className="my-5 rounded-2xl overflow-hidden border border-neutral-200 bg-white shadow-xs group cursor-zoom-in">
              <div onClick={() => setViewingImageUrl(matchedImage.url)} className="relative overflow-hidden">
                <img
                  src={matchedImage.url}
                  alt={matchedImage.caption || imgDesc}
                  className="w-full max-h-[460px] object-cover group-hover:scale-[1.01] transition-transform duration-200"
                />
                <div className="absolute top-3 right-3 px-2 py-1 bg-black/60 backdrop-blur-xs text-white text-[11px] font-bold rounded-md opacity-0 group-hover:opacity-100 transition-opacity">
                  클릭하여 원본 확대
                </div>
              </div>
              <figcaption className="text-center text-xs text-neutral-500 py-2.5 font-medium bg-neutral-50/80 border-t border-neutral-100 flex items-center justify-center gap-1.5">
                <span>📷 {matchedImage.caption || imgDesc}</span>
              </figcaption>
            </figure>
          );
        } else {
          elements.push(
            <div key={`img-slot-${idx}`} className="my-4 p-4 rounded-2xl border-2 border-dashed border-blue-200 bg-blue-50/60 flex flex-col sm:flex-row items-center justify-between gap-3 shadow-2xs">
              <div className="space-y-0.5 text-center sm:text-left">
                <div className="flex items-center justify-center sm:justify-start gap-1.5 text-xs font-bold text-blue-900">
                  <ImageIcon className="w-4 h-4 text-blue-600" />
                  <span>본문 이미지 삽입 위치 (본문 컷 #{bodySlotIndex})</span>
                </div>
                <p className="text-xs text-neutral-600 font-medium">{imgDesc}</p>
              </div>
              {promptItem && (
                <button
                  type="button"
                  onClick={() => handleGenerateSingleImage(targetSlot, promptItem)}
                  disabled={imageGenerating !== null || singleGeneratingIndex !== null}
                  className="px-3.5 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold shadow-xs transition-colors shrink-0 disabled:opacity-50 flex items-center gap-1.5"
                >
                  {singleGeneratingIndex === targetSlot ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      <span>생성 중...</span>
                    </>
                  ) : (
                    <>
                      <Sparkles className="w-3.5 h-3.5" />
                      <span>이 위치 이미지 생성</span>
                    </>
                  )}
                </button>
              )}
            </div>
          );
        }
        return;
      }

      currentParagraphLines.push(line);
    });

    flushParagraph("p-last");
    return elements;
  };

  const selectedRegisteredCategory = registeredCategories.find((c) => c.name === category);

  return (
    <div className="space-y-6">
      {/* 1. 상단 타이틀 */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <span className="px-2 py-0.5 rounded text-[11px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
              5단계 AI 파이프라인
            </span>
            <span className="text-xs text-neutral-400">·</span>
            <span className="text-xs text-neutral-500">네이버 C-Rank & DIA+ 알고리즘 최적화</span>
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-neutral-900 mt-1">
            네이버 블로그 원고 자동 생성
          </h1>
          <p className="text-xs text-neutral-500 mt-0.5">
            6대 상황별 페르소나를 선택하거나 맞춤 기획 조건을 입력하면, 리서치부터 휴머나이저 윤문, 스마트에디터 서식 생성까지 100% 자동 완성됩니다.
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <Link
            href="/queue"
            className="px-3.5 py-2 rounded-xl border border-neutral-300 bg-white hover:bg-neutral-50 text-xs font-bold text-neutral-700 shadow-2xs flex items-center gap-1.5 transition-all"
            title="생성된 모든 원고와 이미지가 보관된 목록으로 이동"
          >
            <BookOpen size={14} className="text-emerald-600" />
            <span>📑 생성 원고 보관함</span>
            <span className="px-1.5 py-0.2 rounded-full bg-emerald-100 text-emerald-800 text-[10px] font-black">
              {savedPostCount}건
            </span>
          </Link>
          <button
            type="button"
            onClick={() => setIsHistoryModalOpen(true)}
            className="px-3.5 py-2 rounded-xl bg-neutral-900 hover:bg-neutral-800 text-white text-xs font-bold shadow-2xs flex items-center gap-1.5 transition-all cursor-pointer"
            title="최근 저장된 원고 목록에서 선택해 다시 열기"
          >
            <span>최근 원고 열기</span>
          </button>
        </div>
      </div>

      {needKey && (
        <div className="p-4 rounded-xl border border-amber-200 bg-amber-50 flex items-center justify-between text-xs text-amber-800">
          <div className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 text-amber-600 shrink-0" />
            <span>AI API 키(OpenAI, Gemini, Claude)가 등록되지 않았습니다. 먼저 등록해주세요.</span>
          </div>
          <Link
            href="/settings"
            className="px-3 py-1.5 rounded-lg bg-amber-600 text-white font-semibold hover:bg-amber-700 transition-colors"
          >
            API 키 등록하기
          </Link>
        </div>
      )}

      {/* 2. 상단 섹션: 페르소나 선택 & 기획 조건 설정 (전체 폭) */}
      <div className="rounded-2xl border border-neutral-200 bg-white p-6 shadow-sm space-y-6">
        
        {/* 2-0. [🔥 수집한 떡상 글감에서 선택하기] 섹션 */}
        <div className="rounded-2xl border-2 border-rose-200 bg-rose-50/40 p-4 sm:p-5 space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
            <div className="flex items-center gap-2">
              <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-rose-600 text-white font-bold text-xs shadow-xs">
                🔥
              </span>
              <div>
                <span className="text-sm md:text-base font-extrabold text-neutral-900">
                  수집한 떡상 글감에서 선택하기
                </span>
                <span className="ml-2 rounded-full bg-rose-100 text-rose-800 px-2 py-0.5 text-[11px] font-bold">
                  {viralCandidates.length}건 보관
                </span>
              </div>
            </div>

            <Link
              href="/collector"
              className="inline-flex items-center gap-1 text-xs font-bold text-rose-700 hover:text-rose-900 transition-colors"
            >
              <span>+ 새 글감 수집하러 가기</span>
              <ChevronRight size={13} />
            </Link>
          </div>

          {selectedViral ? (
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl bg-white p-3.5 border border-rose-300 shadow-xs">
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-1.5 text-xs">
                  <span className="rounded bg-rose-600 text-white font-bold px-2 py-0.5 text-[10px]">
                    적용 중인 떡상 글감
                  </span>
                  <span className="rounded bg-emerald-50 text-emerald-800 border border-emerald-200 px-2 py-0.5 text-[10px] font-bold">
                    {selectedViral.category}
                  </span>
                  {selectedViral.status === "used" && (
                    <span className="rounded bg-sky-50 text-sky-700 px-1.5 py-0.5 text-[10px] font-medium">
                      사용 완료
                    </span>
                  )}
                </div>
                <h3 className="mt-1.5 text-sm md:text-base font-bold text-neutral-900 truncate">
                  {selectedViral.title}
                </h3>
                {selectedViral.angle && (
                  <p className="mt-1 text-xs text-amber-800 truncate">
                    공략 앵글: {selectedViral.angle}
                  </p>
                )}
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={handleClearViral}
                  className="rounded-lg border border-neutral-300 bg-white px-3 py-1.5 text-xs font-medium text-neutral-600 hover:bg-neutral-50 transition-colors"
                >
                  선택 해제
                </button>
              </div>
            </div>
          ) : (
            <div className="space-y-2.5">
              <div className="flex flex-col sm:flex-row gap-2">
                <select
                  aria-label="수집된 떡상 글감 선택"
                  className="w-full rounded-xl border border-neutral-300 bg-white px-3.5 py-2.5 text-xs md:text-sm font-medium text-neutral-900 focus:border-neutral-900 focus:outline-none"
                  value=""
                  onChange={(e) => {
                    const found = viralCandidates.find((c) => c.id === e.target.value);
                    if (found) applyViralCandidate(found);
                  }}
                >
                  <option value="">
                    {viralCandidates.length > 0
                      ? "-- 보관된 떡상 글감 목록에서 선택 (클릭 시 주제·카테고리·키워드 즉시 세팅) --"
                      : "-- 아직 수집된 글감이 없습니다. 우측 상단에서 새 글감을 수집해 보세요 --"}
                  </option>
                  {viralCandidates.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.store === "shared" ? "[다른 블로그 프로그램] " : ""}[{c.category}] {c.title} ({c.status === "used" ? "사용완료" : "사용가능"})
                    </option>
                  ))}
                </select>
              </div>

              {/* 빠른 선택 칩 */}
              {viralCandidates.length > 0 && (
                <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                  <span className="text-[11px] font-bold text-neutral-500 mr-0.5">빠른 선택:</span>
                  {viralCandidates.slice(0, 4).map((c) => (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => applyViralCandidate(c)}
                      className="inline-flex items-center gap-1 rounded-lg border border-neutral-200 bg-white px-2.5 py-1 text-[11px] font-medium text-neutral-700 hover:border-rose-400 hover:bg-rose-50/70 hover:text-rose-900 transition-all truncate max-w-[260px]"
                    >
                      <span className="truncate">{c.title}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}
          <SourceEvidence source={selectedViral?.source} />
        </div>

        {/* 2-1. [글의 화자(페르소나) 원클릭 선택] 섹션 */}
        <div className="space-y-3 pb-6 border-b border-neutral-100">
          <div className="flex flex-wrap items-center justify-between gap-1.5">
            <div className="flex items-center gap-2">
              <span className="text-lg">🎭</span>
              <span className="text-sm md:text-base font-extrabold text-neutral-900">
                글의 화자 (페르소나) 선택
              </span>
              <span className="text-xs font-semibold text-neutral-500 hidden sm:inline">
                (글을 작성하는 주인공·화자의 시각·말투·경험 캐릭터를 설정합니다)
              </span>
            </div>
            <span className="text-[11px] font-bold text-emerald-800 bg-emerald-50 border border-emerald-200/80 px-2.5 py-1 rounded-full flex items-center gap-1">
              <Zap className="w-3 h-3 text-emerald-600 fill-emerald-600" />
              <span>화자 맞춤형 자동 작성</span>
            </span>
          </div>

          {/* 6대 페르소나 카드 그리드 */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {BLOG_PERSONAS.map((p) => {
              const isSelected = activePersonaId === p.id;
              const isThisGenerating = loading && generatingPersonaName === p.name;

              return (
                <div
                  key={p.id}
                  onClick={() => handleSelectPersona(p)}
                  className={`text-left rounded-2xl border p-4 transition-all group flex flex-col justify-between cursor-pointer active:scale-[0.99] shadow-xs relative ${
                    isSelected
                      ? "border-emerald-600 bg-emerald-50/50 ring-2 ring-emerald-600/20 shadow-md"
                      : "border-neutral-200 bg-neutral-50/60 hover:bg-white hover:border-neutral-400 text-neutral-800"
                  }`}
                >
                  <div>
                    <div className="flex items-center justify-between gap-1 mb-1.5">
                      <span className="flex items-center gap-1.5 font-bold text-sm text-neutral-900">
                        <span className="text-base">{p.emoji}</span>
                        <span>{p.name}</span>
                      </span>
                      <span
                        className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                          isSelected
                            ? "bg-emerald-600 text-white"
                            : "bg-amber-100 text-amber-900"
                        }`}
                      >
                        {p.badge}
                      </span>
                    </div>

                    <p className="text-xs text-neutral-600 leading-snug line-clamp-2 mt-1">
                      {p.tagline}
                    </p>

                    <div className="mt-2 text-[11px] text-neutral-400 flex items-center gap-1">
                      <span className="text-neutral-500 font-medium shrink-0">추천 주제:</span>
                      <span className="truncate text-neutral-700">{p.defaultTopic}</span>
                    </div>
                  </div>

                  <div className="mt-3 pt-2.5 border-t border-neutral-200/70 flex items-center justify-between text-xs">
                    <button
                      type="button"
                      aria-pressed={isSelected}
                      disabled={loading}
                      onClick={(e) => {
                        e.stopPropagation();
                        handleSelectPersona(p);
                      }}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition-colors flex items-center gap-1 shadow-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 disabled:opacity-50 disabled:cursor-not-allowed ${
                        isSelected
                          ? "bg-emerald-600 text-white hover:bg-emerald-700 focus-visible:ring-emerald-600"
                          : "bg-blue-600 text-white hover:bg-blue-700 focus-visible:ring-blue-600"
                      }`}
                    >
                      {isSelected ? "✓ 선택됨" : "페르소나 불러오기"}
                    </button>

                    <button
                      type="button"
                      disabled={loading}
                      onClick={(e) => {
                        e.stopPropagation();
                        handleGenerateWithPersona(p);
                      }}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition-all flex items-center gap-1 shadow-xs ${
                        isSelected
                          ? "bg-emerald-600 text-white hover:bg-emerald-700"
                          : "bg-neutral-900 text-white hover:bg-neutral-800"
                      }`}
                      title="이 페르소나로 즉시 5단계 글 생성 시작"
                    >
                      {isThisGenerating ? (
                        <>
                          <RefreshCw className="w-3 h-3 animate-spin" />
                          <span>작성 중...</span>
                        </>
                      ) : (
                        <>
                          <Zap className="w-3 h-3" />
                          <span>즉시 생성 →</span>
                        </>
                      )}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
          {/* 병합 A-4: 화자 직접 입력(올인원 → 에이전트) */}
          <div className={`mt-3 rounded-2xl border p-4 ${activePersonaId === CUSTOM_PERSONA_ID ? "border-emerald-600 bg-emerald-50/50 ring-2 ring-emerald-600/20" : "border-dashed border-neutral-300 bg-white"}`}>
            <p className="text-sm font-bold text-neutral-900">✏️ 화자 직접 입력 <span className="text-xs font-normal text-neutral-500">(위 6가지에 맞는 화자가 없을 때)</span></p>
            <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-[180px_1fr]">
              <input value={customPersonaName} onChange={(e) => setCustomPersonaName(e.target.value)} maxLength={MAX_CUSTOM_PERSONA_NAME} placeholder="이름 예: 캠핑 7년 차 아빠" aria-label="직접 입력 화자 이름" className="rounded-lg border border-neutral-300 px-3 py-2 text-sm" />
              <input value={customPersonaDesc} onChange={(e) => setCustomPersonaDesc(e.target.value)} maxLength={MAX_CUSTOM_PERSONA_DESC} placeholder="설명 예: 주말마다 아이 둘과 오토캠핑을 다니는 40대 직장인, 담백한 해요체" aria-label="직접 입력 화자 설명" className="rounded-lg border border-neutral-300 px-3 py-2 text-sm" />
            </div>
            <div className="mt-2 flex flex-wrap items-center gap-2">
              <button type="button" disabled={!customPersonaName.trim() || !customPersonaDesc.trim()} onClick={() => setActivePersonaId(CUSTOM_PERSONA_ID)} className="rounded-lg bg-neutral-900 px-3 py-1.5 text-xs font-bold text-white disabled:opacity-40">{activePersonaId === CUSTOM_PERSONA_ID ? "이 화자로 선택됨" : "이 화자로 선택"}</button>
              <span className="text-[11px] text-neutral-500">설명에 적은 시각·말투로 씁니다. 설명에 없는 경력·경험은 지어내지 않습니다. ({customPersonaDesc.length}/{MAX_CUSTOM_PERSONA_DESC}자)</span>
            </div>
          </div>
        </div>

        {/* 2-2. [🎯 원하는 글자수 생성 설정 (1 ~ 4,000자)] 섹션 */}
        <div className="rounded-2xl border-2 border-emerald-200 bg-emerald-50/40 p-4 sm:p-5 space-y-3.5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
            <div className="flex items-center gap-2">
              <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-emerald-600 text-white font-bold text-xs shadow-xs">
                📏
              </span>
              <div>
                <span className="text-sm md:text-base font-extrabold text-neutral-900">
                  원하는 글자수 생성 설정
                </span>
                <span className="ml-2 rounded-full bg-emerald-100 text-emerald-800 px-2 py-0.5 text-[11px] font-bold">
                  1 ~ 4,000자 범위 설정
                </span>
              </div>
            </div>

            {/* 현재 설정된 글자수 뱃지 및 직접 숫자 입력 */}
            <div className="flex items-center gap-2 self-start sm:self-auto">
              <span className="text-xs text-neutral-600 font-semibold">목표 글자수:</span>
              <span className="inline-flex items-center gap-1 rounded-xl bg-neutral-900 px-3 py-1 text-sm font-black text-white shadow-xs">
                {targetCharCount.toLocaleString()}자
              </span>
              <div className="flex items-center rounded-xl border border-neutral-300 bg-white px-2.5 py-1 text-xs text-neutral-800 shadow-2xs">
                <input
                  type="number"
                  min="1"
                  max="4000"
                  value={targetCharCount}
                  onChange={(e) => {
                    const val = Number(e.target.value);
                    if (val >= 1 && val <= 4000) setTargetCharCount(val);
                  }}
                  className="w-14 text-right font-bold focus:outline-none"
                />
                <span className="ml-1 text-neutral-400 font-medium">자</span>
              </div>
            </div>
          </div>

          {/* 슬라이더 바 트랙 */}
          <div className="space-y-1.5 pt-1">
            <div className="relative flex items-center">
              <input
                type="range"
                min="1"
                max="4000"
                step="50"
                value={targetCharCount}
                onChange={(e) => setTargetCharCount(Number(e.target.value))}
                className="w-full h-3 bg-neutral-200 rounded-lg appearance-none cursor-pointer accent-emerald-600 focus:outline-none transition-all"
              />
            </div>

            {/* 주요 눈금 가이드 */}
            <div className="flex justify-between text-[11px] font-semibold text-neutral-400 px-1">
              <span>1자</span>
              <span>1,000자</span>
              <span className="font-bold text-emerald-700">2,000자 (추천 표준)</span>
              <span>3,000자</span>
              <span>4,000자 (최대)</span>
            </div>
          </div>

          {/* 구간별 성격 안내 및 빠른 선택 버튼 */}
          <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-emerald-200/60">
            <div className="text-xs font-semibold text-emerald-900 flex items-center gap-1.5">
              <span>
                {targetCharCount <= 800
                  ? "💡 [초단문 요약] 인스타·카드뉴스 연동형 퀵 요약 (단락 1~2개)"
                  : targetCharCount <= 1500
                  ? "💡 [단문 리뷰] 가벼운 일상·제품 퀵 리뷰·빠른 정보 전달 (소제목 2~3개)"
                  : targetCharCount <= 2500
                  ? "💡 [네이버 블로그 표준] C-Rank / DIA+ 검색 상위 노출 황금 분량 (소제목 3~4개)"
                  : targetCharCount <= 3500
                  ? "💡 [전문 심층 분석] 독자 체류시간 극대화, 상세 팩트체크 및 비교 가이드 (소제목 4~5개)"
                  : "💡 [초대형 완벽 가이드] 분야별 총정리 완벽 백과사전 가이드 (소제목 5개 이상)"}
              </span>
            </div>

            {/* 빠른 프리셋 버튼들 */}
            <div className="flex flex-wrap items-center gap-1 text-[11px]">
              <span className="text-neutral-500 font-bold mr-0.5">빠른 선택:</span>
              {[
                { label: "1,000자", val: 1000 },
                { label: "1,800자 (기본)", val: 1800 },
                { label: "2,000자 (추천)", val: 2000 },
                { label: "2,500자 (상위)", val: 2500 },
                { label: "3,500자 (심층)", val: 3500 },
                { label: "4,000자 (최대)", val: 4000 },
              ].map((preset) => (
                <button
                  key={preset.val}
                  type="button"
                  onClick={() => setTargetCharCount(preset.val)}
                  className={`rounded-lg px-2.5 py-1 font-bold transition-all ${
                    targetCharCount === preset.val
                      ? "bg-neutral-900 text-white shadow-xs"
                      : "bg-white border border-neutral-200 text-neutral-700 hover:bg-neutral-100"
                  }`}
                >
                  {preset.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* 2-3. 기획 조건 직접 설정 및 미세 조정 폼 */}
        <PrivatePhotoInput engine={engine} onEngineChange={setEngine} preferredTone={preferredTone} targetLength={targetCharCount} configuredProviders={configuredProviders} onContinue={handleContinuePhotoReview} blocked={loading || imageGenerating!==null || singleGeneratingIndex!==null || isEditorOpen} />
        <form onSubmit={handleGenerateForm} className="space-y-4">
          <div className="flex items-center justify-between border-b border-neutral-100 pb-2">
            <h2 className="text-sm font-bold text-neutral-900 flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-emerald-600" />
              <span>기획 세부 조건 미세 조정</span>
            </h2>
            <span className="text-xs text-neutral-400">
              페르소나 선택 시 자동 입력되며, 자유롭게 수정할 수 있습니다.
            </span>
          </div>

          {/* 블로그 계정 및 등록 카테고리 빠른 선택 */}
          <div id="generation-account-category-row" className="grid grid-cols-1 md:grid-cols-2 gap-4 items-start">
            {/* 계정 선택 */}
            {accounts.length > 0 && (
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label htmlFor="generation-blog-id" className="text-[11px] font-semibold text-neutral-700">
                    발행할 네이버 블로그 ID
                  </label>
                  <Link
                    href="/settings"
                    className="text-[10px] text-emerald-600 hover:text-emerald-700 font-medium"
                  >
                    블로그 계정 설정 ↗
                  </Link>
                </div>
                <select
                  id="generation-blog-id"
                  value={selectedBlogId}
                  onChange={(e) => handleSelectBlogAccount(e.target.value)}
                  disabled={loading}
                  className="w-full h-10 px-3 py-2 text-xs rounded-lg border border-neutral-200 bg-white focus:outline-none focus:border-neutral-900"
                >
                  {accounts.map((acc) => (
                    <option key={acc.id} value={acc.blog_id}>
                      {acc.label} ({acc.blog_id})
                    </option>
                  ))}
                </select>
              </div>
            )}
            {/* 카테고리 선택과 관리 버튼은 블로그 ID 우측에 배치 */}
            <div className="min-w-0">
              <label htmlFor="generation-category" className="block text-[11px] font-semibold text-neutral-700 mb-1">
                카테고리 선택
              </label>
              <div className="flex flex-col xl:flex-row gap-2">
                <select
                  id="generation-category"
                  value={selectedRegisteredCategory?.id || ""}
                  onChange={(e) => handleSelectRegisteredCategory(e.target.value)}
                  disabled={loading || !categoriesLoaded || registeredCategories.length === 0}
                  className="min-w-0 w-full xl:flex-1 h-10 px-3 py-2 text-xs rounded-lg border border-neutral-200 bg-white focus:outline-none focus:border-neutral-900 disabled:bg-neutral-50 disabled:text-neutral-500"
                >
                  <option value="" disabled>
                    {!categoriesLoaded
                      ? "카테고리 목록을 불러오는 중입니다"
                      : registeredCategories.length === 0
                        ? "등록된 카테고리가 없습니다"
                        : "등록된 카테고리를 선택하세요"}
                  </option>
                  {registeredCategories.map((c) => (
                    <option key={c.id} value={c.id}>{c.name}</option>
                  ))}
                </select>
                <button
                  id="generation-category-manager"
                  type="button"
                  onClick={() => setIsCategoryModalOpen(true)}
                  disabled={loading || !categoriesLoaded}
                  aria-haspopup="dialog"
                  className="inline-flex shrink-0 items-center justify-center gap-1.5 h-10 px-3 py-2 text-[11px] font-semibold whitespace-nowrap rounded-lg bg-indigo-50 text-indigo-600 border border-indigo-200 hover:bg-indigo-100 disabled:opacity-40 transition-colors"
                >
                  <Settings2 size={13} />
                  카테고리 추가·수정·삭제 (순서 정렬)
                </button>
              </div>
            </div>
          </div>

          {/* 특정 주제와 발행 목적은 다음 행의 같은 높이 2열 입력 */}
          <div id="generation-topic-purpose-row" className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label htmlFor="generation-topic" className="block text-[11px] font-semibold text-neutral-700 mb-1">
                특정 주제 (비워두면 페르소나 및 트렌드로 자동 발굴)
              </label>
              <input
                id="generation-topic"
                type="text"
                value={topic}
                onChange={(e) => setTopic(e.target.value)}
                placeholder="예: 2026 청년 취업지원금 신청 절차"
                className="w-full h-10 px-3 py-2 text-xs rounded-lg border border-neutral-200 focus:outline-none focus:border-neutral-900"
              />
            </div>

            <div>
              <label htmlFor="generation-purpose" className="block text-[11px] font-semibold text-neutral-700 mb-1">
                발행 목적 및 독자 타깃
              </label>
              <input
                id="generation-purpose"
                type="text"
                value={publishPurpose}
                onChange={(e) => setPublishPurpose(e.target.value)}
                placeholder="예: 사회초년생을 위한 실전 복지 혜택 가이드"
                className="w-full h-10 px-3 py-2 text-xs rounded-lg border border-neutral-200 focus:outline-none focus:border-neutral-900"
              />
            </div>
          </div>

          {/* 검색 키워드는 기획 두 행 아래의 전체 너비 입력 */}
          <div>
            <label htmlFor="generation-keywords" className="block text-[11px] font-semibold text-neutral-700 mb-1">
              검색 키워드 (쉼표 구분)
            </label>
            <input
              id="generation-keywords"
              type="text"
              value={searchKeywords}
              onChange={(e) => setSearchKeywords(e.target.value)}
              placeholder="예: 정부지원금, 일상 꿀팁, 절약 노하우"
              className="w-full h-10 px-3 py-2 text-xs rounded-lg border border-neutral-200 focus:outline-none focus:border-neutral-900"
            />
          </div>

          <fieldset disabled={loading} className="min-w-0 rounded-xl border border-neutral-200 bg-white p-4 space-y-4 disabled:opacity-70">
            <legend className="px-2 text-sm font-bold text-neutral-900">원고 말끝·문체 설정</legend>
            <p className="text-xs text-neutral-500">페르소나는 글의 화자입니다. 말끝과 문체는 별도로 선택하며, 페르소나·카테고리를 바꿔도 선택값을 유지합니다.</p>
            <div>
              <p className="text-xs font-semibold text-neutral-700 mb-2">말끝 선택</p>
              <div className="flex flex-wrap gap-2" role="group" aria-label="말끝 선택">
                {WRITING_TONES.map((tone) => (
                  <button
                    key={tone.value}
                    type="button"
                    onClick={() => setPreferredTone(tone.value)}
                    aria-pressed={preferredTone === tone.value}
                    title={tone.description}
                    className={`py-1.5 px-3 text-xs font-medium rounded-lg border transition-all ${
                      preferredTone === tone.value
                        ? "bg-neutral-900 text-white border-neutral-900 font-bold"
                        : "bg-white text-neutral-700 border-neutral-200 hover:bg-neutral-50"
                    }`}
                  >
                    {tone.value}
                  </button>
                ))}
              </div>
            </div>
            <div>
              <p className="text-xs font-semibold text-neutral-700 mb-2">문체 선택</p>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2" role="group" aria-label="문체 선택">
                {WRITING_STYLES.map((style) => (
                  <button key={style.value} type="button" aria-pressed={writingStyle === style.value}
                    onClick={() => setWritingStyle(style.value)}
                    className={`min-w-0 rounded-lg border p-3 text-left transition-colors ${writingStyle === style.value ? "border-emerald-500 bg-emerald-50 text-emerald-900" : "border-neutral-200 bg-white text-neutral-700 hover:bg-neutral-50"}`}>
                    <span className="block text-xs font-bold">{style.label}</span>
                    <span className="mt-1 block text-[11px]">{style.description}</span>
                  </button>
                ))}
              </div>
            </div>
            <div className="rounded-lg bg-neutral-50 p-3 text-xs text-neutral-700" aria-live="polite">
              <p className="font-semibold">표현 예시 · {preferredTone} + {WRITING_STYLES.find((s) => s.value === writingStyle)?.label}</p>
              <p className="mt-1 leading-relaxed">{getWritingStyleExample(preferredTone, writingStyle)}</p>
              <p className="mt-2 text-[11px] text-neutral-500">문체 차이를 보여주는 예시입니다. 실제 원고는 입력한 주제로 작성하며 경험·후기·수치를 지어내지 않습니다.</p>
            </div>
            <div>
              <p className="text-xs font-semibold text-neutral-700 mb-2">글 구성</p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2" role="group" aria-label="글 구성 선택">
                {ARTICLE_FORMATS.map((format) => (
                  <button key={format.value} type="button" aria-pressed={articleFormat === format.value}
                    onClick={() => setArticleFormat(format.value)}
                    className={`min-w-0 rounded-lg border p-3 text-left transition-colors ${articleFormat === format.value ? "border-emerald-500 bg-emerald-50 text-emerald-900" : "border-neutral-200 bg-white text-neutral-700 hover:bg-neutral-50"}`}>
                    <span className="block text-xs font-bold">{format.label}</span>
                    <span className="mt-1 block text-[11px]">{format.description}</span>
                  </button>
                ))}
              </div>
              {articleFormat === "homefeed" && (
                <p className="mt-2 text-[11px] text-neutral-500">연예·스포츠·경제 랭킹 글감과 잘 맞습니다. 글감에 있는 사실만 쓰고 소문·추측은 넣지 않습니다.</p>
              )}
            </div>
            <div>
              <label htmlFor="shopping-links" className="text-xs font-semibold text-neutral-700">
                네이버 쇼핑 커넥트 링크 <span className="font-normal text-neutral-500">(선택 · 최대 {MAX_SHOPPING_LINKS}개, 한 줄에 하나)</span>
              </label>
              <textarea id="shopping-links" rows={2} value={shoppingLinksInput}
                onChange={(e) => setShoppingLinksInput(e.target.value)}
                placeholder="https://naver.me/xxxxxxx"
                className="mt-2 w-full rounded-lg border border-neutral-300 bg-white px-3 py-2 text-sm text-neutral-900 placeholder:text-neutral-400 focus:border-neutral-900 focus:outline-none" />
              <p className="mt-1 text-[11px] text-neutral-500">
                브랜드커넥트에서 직접 발급한 링크를 넣으면 소제목마다 하나씩 들어가고, 글 맨 앞에 대가성 문구가 자동으로 붙습니다: “{SHOPPING_DISCLOSURE}”
              </p>
            </div>
            <div>
              <label htmlFor="reference-urls" className="text-xs font-semibold text-neutral-700">
                참고 URL <span className="font-normal text-neutral-500">(선택 · 최대 {MAX_REFERENCE_URLS}개, 한 줄에 하나)</span>
              </label>
              <textarea id="reference-urls" rows={2} value={referenceUrlsInput}
                onChange={(e) => setReferenceUrlsInput(e.target.value)}
                placeholder="https://news.example.com/article/123"
                className="mt-2 w-full rounded-lg border border-neutral-300 bg-white px-3 py-2 text-sm text-neutral-900 placeholder:text-neutral-400 focus:border-neutral-900 focus:outline-none" />
              <p className="mt-1 text-[11px] text-neutral-500">공개 웹페이지의 본문을 읽어 사실 근거로 씁니다. 읽지 못한 주소는 알려 드리고 빼고 씁니다.</p>
            </div>
            <div>
              <label htmlFor="source-paste" className="text-xs font-semibold text-neutral-700">
                원문 붙여넣기 <span className="font-normal text-neutral-500">(선택 · {sourcePaste.trim().length.toLocaleString("ko-KR")}/{PASTE_MAX.toLocaleString("ko-KR")}자, {PASTE_MIN}자 이상)</span>
              </label>
              <textarea id="source-paste" rows={4} value={sourcePaste} maxLength={PASTE_MAX}
                onChange={(e) => setSourcePaste(e.target.value)}
                placeholder="로그인이 필요하거나 주소로 읽지 못하는 글은 본문을 복사해 여기에 붙여 넣어 주세요."
                className="mt-2 w-full rounded-lg border border-neutral-300 bg-white px-3 py-2 text-sm text-neutral-900 placeholder:text-neutral-400 focus:border-neutral-900 focus:outline-none" />
              {sourcePaste.trim() ? (
                <input type="url" value={sourcePasteLink} onChange={(e) => setSourcePasteLink(e.target.value)} aria-label="붙여 넣은 원문의 출처 주소(선택)"
                  placeholder="출처 주소(선택) https://…"
                  className="mt-2 w-full rounded-lg border border-neutral-300 bg-white px-3 py-2 text-sm text-neutral-900 placeholder:text-neutral-400 focus:border-neutral-900 focus:outline-none" />
              ) : null}
              <p className="mt-1 text-[11px] text-neutral-500">붙여 넣은 글은 사실 근거로만 쓰고 문장을 그대로 옮기지 않습니다. 본인이 쓸 권리가 있는 글만 넣어 주세요.</p>
            </div>
            <label className="flex items-start gap-2 text-xs text-neutral-700">
              <input type="checkbox" checked={topicNews} onChange={(e) => setTopicNews(e.target.checked)} className="mt-0.5" />
              <span><span className="font-semibold">주제로 최근 뉴스 근거 자동 수집</span> <span className="text-neutral-500">(선택 · 구글 뉴스에서 최근 72시간 기사 제목 최대 8건을 근거로 붙입니다. 주제를 입력했을 때만 동작. 근거가 기사 제목뿐이라 해석이 틀릴 수 있으니 발행 전에 사실을 확인해 주세요)</span></span>
            </label>
            <div>
              <label htmlFor="extra-instructions" className="text-xs font-semibold text-neutral-700">
                추가 지시 <span className="font-normal text-neutral-500">(선택 · {extraInstructions.length}/{MAX_EXTRA_INSTRUCTIONS}자)</span>
              </label>
              <textarea id="extra-instructions" rows={2} value={extraInstructions} maxLength={MAX_EXTRA_INSTRUCTIONS}
                onChange={(e) => setExtraInstructions(e.target.value)}
                placeholder="예: 초보자 눈높이로, 마지막에 체크리스트를 넣어 주세요"
                className="mt-2 w-full rounded-lg border border-neutral-300 bg-white px-3 py-2 text-sm text-neutral-900 placeholder:text-neutral-400 focus:border-neutral-900 focus:outline-none" />
            </div>
            <div>
              <label htmlFor="member-experience" className="text-xs font-semibold text-neutral-700">
                내 실제 경험 <span className="font-normal text-neutral-500">(선택 · {experience.length}/{MAX_EXPERIENCE}자 · 1인칭 경험은 여기 적은 것만 씁니다)</span>
              </label>
              <textarea id="member-experience" rows={3} value={experience} maxLength={MAX_EXPERIENCE}
                onChange={(e) => setExperience(e.target.value)}
                placeholder="예: 지난달 처음 오토캠핑을 갔는데 타프 없이 비를 맞아 고생했어요. 두 번째부터는 타프를 먼저 쳤어요."
                className="mt-2 w-full rounded-lg border border-neutral-300 bg-white px-3 py-2 text-sm text-neutral-900 placeholder:text-neutral-400 focus:border-neutral-900 focus:outline-none" />
              <div className="mt-1 flex flex-wrap items-center gap-2">
                <button type="button" onClick={requestExperienceQuestions} disabled={questionsState.loading || (!topic.trim() && !searchKeywords.trim())} className="rounded-lg border border-neutral-300 px-2.5 py-1 text-[11px] font-semibold text-neutral-700 disabled:opacity-40">{questionsState.loading ? "질문 만드는 중…" : "💡 경험을 떠올릴 질문 받기"}</button>
                <span className="text-[11px] text-neutral-500">선택한 AI의 본인 키로 짧은 질문 5개만 받습니다(1원 안팎). 답은 직접 적어 주세요.</span>
              </div>
              {questionsState.error && <p className="mt-1 text-[11px] text-rose-700">{questionsState.error}</p>}
              {experienceQuestions.length > 0 && <ul className="mt-2 list-disc space-y-0.5 pl-5 text-[12px] text-neutral-700">{experienceQuestions.map((q, i) => <li key={i}>{q}</li>)}</ul>}
            </div>
          </fieldset>
          <div className="pt-2 flex justify-end border-t border-neutral-100">
            <button
              type="submit"
              disabled={loading || !preferencesLoaded}
              className="py-3 px-6 rounded-xl bg-emerald-600 text-white text-sm font-bold hover:bg-emerald-700 transition-all shadow-sm flex items-center justify-center gap-2 disabled:opacity-50 min-w-[240px]"
            >
              {loading ? (
                <>
                  <RefreshCw className="w-4 h-4 animate-spin" />
                  <span>5단계 AI 에이전트 작업 중...</span>
                </>
              ) : (
                <>
                  <Sparkles className="w-4 h-4" />
                  <span>{preferencesLoaded ? "5단계 AI 블로그 글 생성 시작" : "기본 모델 설정 불러오는 중..."}</span>
                </>
              )}
            </button>
          </div>
        </form>
      </div>

      <section aria-labelledby="generation-model-settings" className="rounded-2xl border border-neutral-200 bg-white p-4 sm:p-6 shadow-sm space-y-4">
        <div>
          <h2 id="generation-model-settings" className="text-base font-bold text-neutral-900">AI 글·이미지 생성 기본 모델 설정</h2>
          <p className="mt-1 text-xs text-neutral-500">선택한 모델로 글과 이미지를 생성합니다. 기본값으로 저장하면 다음 접속에도 그대로 적용됩니다.</p>
        </div>
        <fieldset disabled={!preferencesLoaded || preferencesSaving} className="min-w-0 space-y-4 disabled:opacity-70">
          {/* 2-4. [🤖 AI 글 생성 엔진 선택] 카드 (threads-content-ops와 동일 구조) */}
          {(() => {
            const engineInfo = ENGINES.find((item) => item.provider === engine.provider) ?? ENGINES[0];
            const engineKeyReady = configuredProviders.includes(engine.provider);
            const imagePlatform = IMAGE_PLATFORMS.find((item) => item.id === imageSettings.platform) ?? IMAGE_PLATFORMS[0];
            const imageKeyReady = configuredProviders.includes(imagePlatform.keyProvider);

            return (
              <div className="space-y-4">
                <div className="rounded-xl border-2 border-emerald-300 bg-white p-4 shadow-2xs space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-sm font-bold text-neutral-900 flex items-center gap-1.5">
                      <span>🤖 AI 글 생성 엔진 선택</span>
                      <span className="hidden font-normal text-neutral-500 sm:inline text-xs">(GPT / Claude / Gemini)</span>
                    </p>
                    <span className="rounded-md border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[11px] font-bold text-emerald-700">
                      5단계 파이프라인 전체 적용
                    </span>
                  </div>

                  <div className="grid grid-cols-3 gap-2 text-xs">
                    {ENGINES.map((item) => {
                      const isPicked = engine.provider === item.provider;
                      const hasKey = configuredProviders.includes(item.provider);
                      return (
                        <button
                          key={item.provider}
                          type="button"
                          onClick={() => setEngine({ provider: item.provider, model: defaultModelOf(item) })}
                          aria-pressed={isPicked}
                          className={`flex flex-col items-center justify-center gap-0.5 rounded-xl border p-2.5 text-center font-bold transition-all ${
                            isPicked ? "border-emerald-600 bg-emerald-600 text-white shadow-xs" : "border-neutral-200 bg-white text-neutral-700 hover:bg-neutral-50"
                          }`}
                        >
                          <span className="text-base">{item.icon}</span>
                          <span className="text-sm font-extrabold tracking-tight">{item.label}</span>
                          <span className="text-[10px] font-normal opacity-80">
                            {item.sub}
                            {hasKey ? "" : " · 키 미등록"}
                          </span>
                        </button>
                      );
                    })}
                  </div>

                  <label className="block border-t border-neutral-100 pt-2 text-[11px] font-bold text-neutral-700">
                    🎯 {engineInfo.label} 세부 실행 모델
                    <select
                      className="w-full mt-1 rounded-lg border border-neutral-200 bg-white px-3 py-2 text-xs text-neutral-900 focus:outline-none focus:border-neutral-900"
                      value={engine.model}
                      onChange={(e) => setEngine({ ...engine, model: e.target.value })}
                    >
                      {engineInfo.models.map((item) => (
                        <option key={item.value} value={item.value}>
                          {item.label}
                        </option>
                      ))}
                    </select>
                  </label>

                  {engine.provider === "openai" && openAIModelBadge(engine.model) && (
                    <details className="rounded-lg border border-neutral-200 bg-neutral-50 px-3 py-2 text-xs text-neutral-700">
                      <summary className="cursor-pointer font-semibold" title={openAIModelTierHint(engine.model)}>
                        모델 성격: {openAIModelBadge(engine.model)} ⓘ
                      </summary>
                      <p className="mt-2 leading-relaxed">{openAIModelTierHint(engine.model)}</p>
                    </details>
                  )}
                  {engine.provider === "openai" && openAIModelNotice(engine.model) && (
                    <p className="text-xs leading-relaxed text-neutral-600">{openAIModelNotice(engine.model)}</p>
                  )}

                  {!engineKeyReady && (
                    <p className="flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 p-2.5 text-xs text-amber-900">
                      <AlertCircle size={15} className="mt-0.5 shrink-0 text-amber-700" />
                      <span>
                        {engineInfo.label} API 키가 등록되지 않았습니다.{" "}
                        <Link className="font-semibold underline" href="/settings">
                          API키등록·플랫폼연동
                        </Link>
                        에서 본인 키를 저장하거나 다른 엔진을 선택해 주세요.
                      </span>
                    </p>
                  )}
                </div>

                {/* 2-5. [🖼️ 이미지 생성 모델 설정] 카드 (4대 플랫폼) */}
                <div className="rounded-xl border-2 border-fuchsia-300 bg-white p-4 shadow-2xs space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-sm font-bold text-neutral-900 flex items-center gap-1.5">
                      <span>🖼️ 이미지 생성 모델 설정</span>
                      <span className="hidden font-normal text-neutral-500 sm:inline text-xs">(NanoBanana · GPT Image · FLUX · Z-Image)</span>
                    </p>
                    <span className="rounded-md border border-blue-200 bg-blue-50 px-2 py-0.5 text-[11px] font-bold text-blue-700">
                      자동 생성 선택 또는 결과의 이미지 생성 버튼에 적용
                    </span>
                  </div>

                  <div className="grid grid-cols-2 gap-2 text-xs sm:grid-cols-4">
                    {IMAGE_PLATFORMS.map((item) => {
                      const isPicked = imageSettings.platform === item.id;
                      const hasKey = configuredProviders.includes(item.keyProvider);
                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() =>
                            setImageSettings({
                              ...imageSettings,
                              platform: item.id,
                              model: DEFAULT_IMAGE_MODELS[item.id],
                            })
                          }
                          aria-pressed={isPicked}
                          className={`flex flex-col items-center justify-center gap-0.5 rounded-xl border p-2.5 text-center font-bold transition-all ${
                            isPicked ? "border-blue-600 bg-blue-600 text-white shadow-xs" : "border-neutral-200 bg-white text-neutral-700 hover:bg-neutral-50"
                          }`}
                        >
                          <span className="text-base">{item.icon}</span>
                          <span className="text-xs font-extrabold tracking-tight">{item.name}</span>
                          <span className="text-[10px] font-normal opacity-80">
                            {item.sub}
                            {hasKey ? "" : " · 키 미등록"}
                          </span>
                        </button>
                      );
                    })}
                  </div>

                  <div className="grid gap-3 border-t border-neutral-100 pt-2 sm:grid-cols-[1fr_auto_auto]">
                    <label className="block min-w-0 text-[11px] font-bold text-neutral-700">
                      🎯 {imagePlatform.name} 세부 실행 모델
                      <select
                        className="w-full mt-1 rounded-lg border border-neutral-200 bg-white px-3 py-2 text-xs text-neutral-900 focus:outline-none focus:border-neutral-900"
                        value={imageSettings.model}
                        onChange={(e) => setImageSettings({ ...imageSettings, model: e.target.value })}
                      >
                        {IMAGE_MODELS.filter((item) => item.platform === imageSettings.platform).map((item) => (
                          <option key={item.value} value={item.value}>
                            {item.label}
                          </option>
                        ))}
                      </select>
                    </label>

                    <label className="block text-[11px] font-bold text-neutral-700">
                      📐 비율
                      <select
                        className="w-full mt-1 rounded-lg border border-neutral-200 bg-white px-3 py-2 text-xs text-neutral-900 focus:outline-none focus:border-neutral-900"
                        value={imageSettings.ratio}
                        onChange={(e) => setImageSettings({ ...imageSettings, ratio: e.target.value as ImageRatio })}
                      >
                        {IMAGE_RATIOS.map((item) => (
                          <option key={item.value} value={item.value}>
                            {item.label}
                          </option>
                        ))}
                      </select>
                    </label>

                    <label className="block text-[11px] font-bold text-neutral-700">
                      🔢 생성 장수
                      <select
                        className="w-full mt-1 rounded-lg border border-neutral-200 bg-white px-3 py-2 text-xs text-neutral-900 focus:outline-none focus:border-neutral-900"
                        value={imageSettings.count}
                        onChange={(e) => setImageSettings({ ...imageSettings, count: Number(e.target.value) })}
                      >
                        {[1, 2, 3, 4, 5].map((num) => (
                          <option key={num} value={num}>
                            {num}장 {num === 2 ? "(썸네일+본문 기본)" : ""}
                          </option>
                        ))}
                      </select>
                    </label>
                  </div>

                  <p className="text-[11px] text-neutral-500">
                    💡 사람이 등장할 경우 항상 한국인/동아시아인으로 생성하며, 이미지 내 글자·워터마크를 넣지 않고 깔끔한 실사로 만듭니다.
                  </p>

                  <label id="image-generation-choice" className="flex cursor-pointer items-start gap-2 rounded-xl border border-sky-200 bg-sky-50 p-3 text-xs text-sky-950">
                    <input type="checkbox" aria-label="이번 원고 이미지도 생성" checked={autoGenerateImages} disabled={loading || imageGenerating !== null || singleGeneratingIndex !== null} onChange={event => setAutoGenerateImages(event.target.checked)} className="mt-0.5 h-4 w-4 shrink-0" />
                    <span><span className="block font-bold">이번 원고 이미지도 생성</span><span className="mt-1 block leading-relaxed">해제하면 글만 생성·저장하고, 이미지는 나중에 선택해 생성합니다. 글과 이미지에는 각각 선택 모델의 API 비용이 들며, 이 선택은 이번 화면에만 적용됩니다.</span></span>
                  </label>

                  {!imageKeyReady && (
                    <p className="flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 p-2.5 text-xs text-amber-900">
                      <AlertCircle size={15} className="mt-0.5 shrink-0 text-amber-700" />
                      <span>
                        {IMAGE_KEY_LABEL[imagePlatform.keyProvider]} API 키가 등록되지 않았습니다.{" "}
                        <Link className="font-semibold underline" href="/settings">
                          API키등록·플랫폼연동
                        </Link>
                        에서 본인 키를 저장하거나 다른 플랫폼을 선택해 주세요.
                      </span>
                    </p>
                  )}
                </div>
              </div>
            );
          })()}
        </fieldset>
                  <div className="flex flex-col gap-2 border-t border-neutral-100 pt-3 sm:flex-row sm:items-center sm:justify-between">
                    <p className="text-[11px] text-neutral-500">
                      {!preferencesLoaded
                        ? "회원님의 저장된 기본 모델을 불러오는 중입니다."
                        : preferencesUnchanged
                          ? "현재 글·이미지 모델 설정이 기본값으로 저장되어 있습니다."
                          : "현재 선택값으로 생성됩니다. 계속 사용하려면 기본 모델 설정을 저장해 주세요."}
                    </p>
                    <button
                      type="button"
                      onClick={saveGenerationPreferences}
                      disabled={!preferencesLoaded || preferencesSaving}
                      className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-lg bg-neutral-900 px-3 py-2 text-xs font-bold text-white transition-colors hover:bg-neutral-700 disabled:cursor-not-allowed disabled:bg-neutral-300"
                    >
                      {preferencesSaving ? <Loader2 size={14} className="animate-spin" /> : <Save size={14} />}
                      {preferencesSaving ? "저장 중" : "기본 모델 설정 저장"}
                    </button>
                  </div>

                  {preferencesNotice && (preferencesError || preferencesUnchanged) && (
                    <p
                      role="status"
                      className={`rounded-lg px-3 py-2 text-xs font-medium ${
                        preferencesError
                          ? "border border-rose-200 bg-rose-50 text-rose-800"
                          : "border border-emerald-200 bg-emerald-50 text-emerald-800"
                      }`}
                    >
                      {preferencesNotice}
                    </p>
                  )}

      </section>

      {/* 3. 하단 섹션: AI 생성 결과물 보이는 섹션 (결과물 보이는 섹션을 아래로 이동) */}
      <div id="result-section" className="space-y-4 pt-2">
        {error && (
          <div className="p-4 rounded-2xl border border-red-200 bg-red-50 text-red-700 text-xs flex items-start gap-2">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <div>
              <div className="font-semibold">오류 발생</div>
              <div>{error}</div>
            </div>
          </div>
        )}

        {result ? (
          <>
            <ContentRetentionNotice />
            <div className="rounded-2xl border border-neutral-200 bg-white p-6 md:p-8 shadow-sm space-y-6">
            {/* 상단 컨트롤 바 */}
            <div className="flex flex-col gap-3 border-b border-neutral-100 pb-4">
              <div className="flex flex-wrap items-center gap-2">
                <span className="px-2.5 py-1 rounded-lg text-xs font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                  {result.category}
                </span>
                <span className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-800 bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200">
                  <CheckCircle2 size={12} className="text-emerald-600" />
                  <span>{saveRevision && !imageSaveNotice?.startsWith("이미지 저장 실패") ? "서버 저장 확인됨" : "저장 확인 필요"}</span>
                </span>
                {result.personaName && (
                  <span className="px-2 py-0.5 rounded text-[11px] font-semibold bg-neutral-100 text-neutral-700">
                    🎭 {result.personaName} 관점
                  </span>
                )}
                {result.preferredTone && result.writingStyle && (
                  <span className="px-2 py-0.5 rounded text-[11px] font-semibold bg-neutral-100 text-neutral-700">
                    {result.preferredTone} · {WRITING_STYLES.find((s) => s.value === result.writingStyle)?.label || "기본"}
                  </span>
                )}
                <span className="text-xs text-neutral-400">·</span>
                <span className="text-xs text-neutral-700 font-semibold bg-neutral-100 px-2 py-0.5 rounded">
                  공백 포함 약 {result.content.length.toLocaleString()}자 (목표: {(result.targetLength || targetCharCount).toLocaleString()}자)
                </span>
                <span className="text-[11px] text-neutral-400">
                  (공백 제외 {result.content.replace(/\s/g, "").length.toLocaleString()}자)
                </span>
              </div>

              <div role="group" aria-label="원고 작업 버튼" className="flex w-full flex-wrap items-center justify-end gap-2">
                <button
                  onClick={copyContent}
                  className="px-3.5 py-2 rounded-xl border border-neutral-200 hover:bg-neutral-50 text-xs font-semibold text-neutral-700 flex items-center gap-1.5 transition-colors"
                >
                  <Copy className="w-3.5 h-3.5" />
                  <span>{copied ? "복사 완료!" : "원고 복사"}</span>
                </button>
                <button
                  type="button"
                  disabled={loading || imageGenerating!==null || singleGeneratingIndex!==null || Boolean(imageSaveNotice?.includes("저장 중"))}
                  onClick={() => {editorSaveRef.current=postSaveRef.current ? new PostSaveClient({id:postSaveRef.current.id,save_revision:postSaveRef.current.revision}) : null;setIsEditorOpen(true);}}
                  className="px-3.5 py-2 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-xs font-extrabold text-emerald-800 border border-emerald-300 flex items-center gap-1.5 transition-all shadow-2xs cursor-pointer"
                >
                  <SquarePen className="w-3.5 h-3.5 text-emerald-600" />
                  <span>✏️ 스마트 에디터 편집</span>
                </button>
                <button
                  type="button"
                  onClick={handleSaveDraft}
                  disabled={loading || imageGenerating!==null || singleGeneratingIndex!==null || Boolean(imageSaveNotice?.includes("저장 중"))}
                  className="px-3.5 py-2 rounded-xl border border-blue-600 bg-blue-600 hover:bg-blue-700 text-xs font-bold text-[#ffffff] flex items-center gap-1.5 shadow-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:ring-offset-2"
                >
                  <Save className="w-3.5 h-3.5" />
                  <span>보관함 저장</span>
                </button>
                <button
                  onClick={handlePublishToQueue}
                  disabled={publishingBlocked || reviewBlocked || loading || imageGenerating!==null || singleGeneratingIndex!==null || Boolean(imageSaveNotice?.includes("저장 중"))}
                  className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-xs font-bold text-white flex items-center gap-1.5 shadow-sm transition-colors"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>🚀 네이버 확장 작업 대기에 전송</span>
                </button>
              </div>
            </div>
            {publishSummary && <p className="-mt-2 text-right text-xs font-semibold text-emerald-700">전송하면: {publishSummary}</p>}

            <NaverPublishSettings postId={currentPostId} saveRevision={saveRevision} onBlockingChange={setPublishingBlocked} onSummary={setPublishSummary} onSaved={(tags,post,expected) => {
              const saver=postSaveRef.current;
              if(post.id!==postIdRef.current || !saver || saver.revision!==expected){setError("화면 원고와 저장본이 다릅니다. 편집 내용을 보관한 뒤 최신 원고를 다시 열어 주세요.");return;}
              saver.adopt(post,expected);setSaveRevision(post.save_revision);
              setResult(prev => prev ? { ...prev, tags } : prev);
              try {
                const cache = JSON.parse(localStorage.getItem("nba_saved_posts") || "[]");
                if (Array.isArray(cache)) localStorage.setItem("nba_saved_posts", JSON.stringify(cacheablePosts(mergeSavedPosts(cache,[post]))));
              } catch { /* Server settings remain saved if the browser cache is unavailable. */ }
            }} />
            <PostReviewGate key={currentPostId} postId={currentPostId} snapshot={postReviewSnapshot({blog_id:selectedBlogId,title:result.title,content:result.content,tags:result.tags,images:result.images})} onBlockingChange={setReviewBlocked} />

            <SourceEvidence source={result.sourceBundle} />
            <SavedPhotoReview images={result.images} review={result.photoReview} />

            {/* 5단계 에이전트 단계별 실행 내역 요약 박스 */}
            <div className="p-4 rounded-xl bg-neutral-50 border border-neutral-200 space-y-2">
              <div className="text-xs font-bold text-neutral-800 flex items-center gap-1.5">
                <Layers className="w-4 h-4 text-emerald-600" />
                <span>5단계 AI 에이전트 실행 내역:</span>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-1.5 pt-1">
                {result.stepsLog.map((log, idx) => (
                  <div key={idx} className="text-xs text-neutral-600 flex items-center gap-1.5 bg-white p-2 rounded-lg border border-neutral-100">
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                    <span className="font-semibold text-neutral-800 shrink-0">{log.step}:</span>
                    <span className="truncate">{log.message}</span>
                  </div>
                ))}
              </div>
            </div>

            {/* 제목 */}
            <div className="space-y-1">
              <div className="text-[11px] font-bold text-emerald-700 uppercase tracking-wide">
                네이버 블로그 제목
              </div>
              <h2 className="text-xl md:text-2xl font-extrabold text-neutral-900 leading-snug">
                {result.title}
              </h2>
            </div>

            {/* 본문 미리보기 (서식 및 인라인 이미지 렌더링) */}
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="space-y-0.5">
                  <span className="text-[11px] font-bold text-neutral-500 uppercase tracking-wide block">
                    스마트에디터 ONE 서식 원고 본문
                  </span>
                  <span className="text-xs text-neutral-400">
                    본문 사이사이에 고화질 이미지가 자동 배치되어 완성된 포스팅 형태로 렌더링됩니다.
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {editorSaveRef.current=postSaveRef.current ? new PostSaveClient({id:postSaveRef.current.id,save_revision:postSaveRef.current.revision}) : null;setIsEditorOpen(true);}}
                    className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold flex items-center gap-1.5 shadow-2xs transition-all cursor-pointer"
                  >
                    <SquarePen className="w-3.5 h-3.5" />
                    <span>✏️ 원고 편집</span>
                  </button>
                  <div className="flex items-center gap-1 bg-neutral-100 p-1 rounded-xl">
                    <button
                      type="button"
                      onClick={() => setPreviewMode("smart")}
                      className={`px-3 py-1 rounded-lg text-xs font-bold transition-all ${
                        previewMode === "smart"
                          ? "bg-blue-600 text-white shadow-2xs"
                          : "text-blue-700 hover:bg-blue-50"
                      }`}
                    >
                      🎨 서식·이미지 완성 뷰
                    </button>
                    <button
                      type="button"
                      onClick={() => setPreviewMode("raw")}
                      className={`px-3 py-1 rounded-lg text-xs font-bold transition-all ${
                        previewMode === "raw"
                          ? "bg-neutral-600 text-white shadow-2xs"
                          : "text-neutral-600 hover:bg-neutral-200"
                      }`}
                    >
                      📄 원본 텍스트
                    </button>
                  </div>
                </div>
              </div>

              {/* 1. 대표 썸네일 이미지 (생성된 경우 상단 렌더링) */}
              {coverImage?.url && previewMode === "smart" && (
                <figure className="my-2 rounded-2xl overflow-hidden border border-neutral-200 bg-white shadow-xs group cursor-zoom-in">
                  <div onClick={() => setViewingImageUrl(coverImage!.url)} className="relative overflow-hidden">
                    <img
                      src={coverImage!.url}
                      alt={`${result.title} 대표 썸네일`}
                      className="w-full max-h-[460px] object-cover group-hover:scale-[1.01] transition-transform duration-200"
                    />
                    <div className="absolute top-3 right-3 px-2 py-1 bg-black/60 backdrop-blur-xs text-white text-[11px] font-bold rounded-md opacity-0 group-hover:opacity-100 transition-opacity">
                      클릭하여 원본 확대
                    </div>
                  </div>
                  <figcaption className="text-center text-xs text-neutral-500 py-2.5 font-medium bg-neutral-50/80 border-t border-neutral-100">
                    📷 {result.title} 대표 썸네일
                  </figcaption>
                </figure>
              )}

              {/* 2. 본문 박스 */}
              {previewMode === "smart" ? (
                <div className="p-6 rounded-2xl bg-neutral-50/70 border border-neutral-200 font-sans shadow-inner space-y-2">
                  {renderSmartArticle(result.content)}
                </div>
              ) : (
                <div className="p-6 rounded-2xl bg-neutral-50/70 border border-neutral-200 font-sans text-sm text-neutral-800 leading-relaxed whitespace-pre-wrap max-h-[550px] overflow-y-auto shadow-inner">
                  {result.content}
                </div>
              )}
            </div>

            {/* 태그 */}
            <div className="space-y-2">
              <div className="text-[11px] font-bold text-neutral-500 uppercase tracking-wide">
                추천 SEO 검색 태그 ({result.tags.length})
              </div>
              <div className="flex flex-wrap gap-1.5">
                {result.tags.map((tag, idx) => (
                  <span
                    key={idx}
                    className="px-3 py-1.5 rounded-lg bg-neutral-100 text-neutral-800 text-xs font-semibold border border-neutral-200/60"
                  >
                    #{tag}
                  </span>
                ))}
              </div>
            </div>

            {/* AI 이미지 생성 & 갤러리 섹션 */}
            {result.images && result.images.length > 0 && !result.images.some(image=>image.storagePath) && (
              <div className="p-5 rounded-2xl bg-neutral-50/80 border border-neutral-200 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-neutral-200/60 pb-3">
                  <div className="space-y-0.5">
                    <div className="text-xs font-bold text-neutral-900 flex items-center gap-1.5">
                      <ImageIcon className="w-4 h-4 text-blue-600" />
                      <span>AI 블로그 이미지 생성 ({result.images.length}장 컷 추천)</span>
                    </div>
                    <div className="text-[11px] text-neutral-500">
                      모델: <span className="font-semibold text-neutral-700">{IMAGE_PLATFORMS.find((p) => p.id === imageSettings.platform)?.name} · {findImageModel(imageSettings.model)?.label}</span> ({IMAGE_RATIOS.find((r) => r.value === imageSettings.ratio)?.label || imageSettings.ratio})
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={handleGenerateImages}
                    disabled={imageGenerating !== null || singleGeneratingIndex !== null || pendingDraftImages(result.images).length === 0}
                    className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold transition-all shadow-sm flex items-center gap-2 disabled:opacity-50"
                  >
                    {imageGenerating ? (
                      <>
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        <span>AI 이미지 생성 중... ({imageGenerating.done}/{imageGenerating.total}장)</span>
                      </>
                    ) : (
                      <>
                        <Sparkles className="w-3.5 h-3.5" />
                        <span>🖼️ 미생성 컷 일괄 생성 ({pendingDraftImages(result.images).length}장)</span>
                      </>
                    )}
                  </button>
                </div>

                {imageSaveNotice && <p role="status" className="text-xs text-neutral-700">{imageSaveNotice}</p>}

                {/* 진행 상태 바 */}
                {imageGenerating && (
                  <div className="p-3 bg-blue-50 border border-blue-200 rounded-xl space-y-1.5">
                    <div className="flex items-center justify-between text-xs font-semibold text-blue-900">
                      <span className="flex items-center gap-1.5">
                        <Loader2 className="w-3.5 h-3.5 animate-spin text-blue-600" />
                        AI 이미지 실시간 생성 및 클라우드 업로드 중...
                      </span>
                      <span>
                        {imageGenerating.done} / {imageGenerating.total}장 완료
                      </span>
                    </div>
                    <div className="w-full bg-blue-200/60 rounded-full h-1.5 overflow-hidden">
                      <div
                        className="bg-blue-600 h-1.5 transition-all duration-300 rounded-full"
                        style={{
                          width: `${(imageGenerating.done / Math.max(imageGenerating.total, 1)) * 100}%`,
                        }}
                      />
                    </div>
                  </div>
                )}

                {/* 실제 생성된 이미지 갤러리 */}
                {generatedImages.length > 0 && (
                  <div className="space-y-3 pt-1">
                    <div className="flex items-center justify-between">
                      <div className="text-xs font-bold text-neutral-800 flex items-center gap-1.5">
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                        <span>생성 완료된 이미지 ({generatedImages.length}장)</span>
                      </div>
                      <span className="text-[11px] text-neutral-500">
                        발행 시 스마트에디터 ONE에 자동으로 첨부됩니다.
                      </span>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                      {generatedImages.map((genImg, idx) => (
                        <div
                          key={idx}
                          className="group relative rounded-xl border border-neutral-200 bg-white overflow-hidden shadow-xs hover:shadow-md transition-shadow"
                        >
                          {/* 이미지 썸네일 */}
                          <div
                            className="relative aspect-square w-full bg-neutral-100 cursor-pointer overflow-hidden"
                            onClick={() => setViewingImageUrl(genImg.url)}
                          >
                            <img
                              src={genImg.url}
                              alt={genImg.caption}
                              className={`w-full h-full ${genImg.originalUrl ? "object-contain bg-neutral-900" : "object-cover"} group-hover:scale-105 transition-transform duration-200`}
                            />
                            <div className="absolute top-2 left-2">
                              <span
                                className={`px-2 py-0.5 rounded-md text-[10px] font-bold shadow-xs ${
                                  genImg.type === "thumbnail"
                                    ? "bg-emerald-600 text-white"
                                    : "bg-blue-600 text-white"
                                }`}
                              >
                                {genImg.type === "thumbnail" ? "⭐ 대표 썸네일" : `본문 컷 #${idx + 1}`}
                              </span>
                            </div>
                            <div className="absolute inset-0 bg-black/30 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-2">
                              <span className="p-2 rounded-full bg-white/90 text-neutral-800 shadow-md">
                                <Maximize2 className="w-4 h-4" />
                              </span>
                            </div>
                          </div>

                          {/* 하단 정보 & 액션 */}
                          <div className="p-2.5 space-y-2">
                            <div className="text-xs font-medium text-neutral-800 line-clamp-1" title={genImg.caption}>
                              {genImg.caption}
                            </div>
                            <div className="flex flex-wrap items-center justify-between gap-1 pt-1 border-t border-neutral-100 text-[11px]">
                              <button
                                type="button"
                                onClick={() => {
                                  navigator.clipboard.writeText(genImg.url);
                                  notify("이미지 URL이 복사되었습니다!");
                                }}
                                className="px-2 py-1 rounded bg-neutral-100 hover:bg-neutral-200 text-neutral-700 font-medium flex items-center gap-1 transition-colors"
                              >
                                <Copy className="w-3 h-3" />
                                <span>URL 복사</span>
                              </button>
                              <a
                                href={genImg.url}
                                target="_blank"
                                rel="noopener noreferrer"
                                download={`blog-image-${idx + 1}.png`}
                                className="px-2 py-1 rounded bg-neutral-100 hover:bg-neutral-200 text-neutral-700 font-medium flex items-center gap-1 transition-colors"
                              >
                                <Download className="w-3 h-3" />
                                <span>다운로드</span>
                              </a>
                              {canTitleThumbnail(genImg) && (
                                <>
                                  <button
                                    type="button"
                                    disabled={thumbnailTitleBusy}
                                    onClick={() => handleThumbnailTitle("apply")}
                                    className="px-2 py-1 rounded bg-emerald-50 hover:bg-emerald-100 text-emerald-700 font-medium transition-colors disabled:opacity-40"
                                    title="원고 제목을 대표 이미지 아래쪽에 넣습니다(이미지를 다시 만들지 않음)"
                                  >
                                    {thumbnailTitleBusy ? "넣는 중…" : genImg.originalUrl ? "글자 다시" : "제목 글자"}
                                  </button>
                                  {genImg.originalUrl && (
                                    <button
                                      type="button"
                                      disabled={thumbnailTitleBusy}
                                      onClick={() => handleThumbnailTitle("restore")}
                                      className="px-2 py-1 rounded bg-neutral-100 hover:bg-neutral-200 text-neutral-700 font-medium transition-colors disabled:opacity-40"
                                      title="글자 없는 원본으로 되돌립니다"
                                    >
                                      원본
                                    </button>
                                  )}
                                </>
                              )}
                              {(() => {
                                const slot = imageMoveSlot(idx);
                                if (slot === null || !result) return null;
                                return (["up", "down"] as const).map((direction) => (
                                  <button
                                    key={direction}
                                    type="button"
                                    disabled={!moveImageMarker(result.content, slot, direction)}
                                    onClick={() => handleMoveGeneratedImage(slot, direction)}
                                    className="px-1.5 py-1 rounded bg-neutral-100 hover:bg-neutral-200 text-neutral-700 font-medium transition-colors disabled:opacity-30 disabled:cursor-not-allowed"
                                    title={direction === "up" ? "위 소제목으로 옮기기" : "아래 소제목으로 옮기기"}
                                  >
                                    {direction === "up" ? "▲" : "▼"}
                                  </button>
                                ));
                              })()}
                              <button
                                type="button"
                                onClick={() => handleRemoveGeneratedImage(idx)}
                                className="p-1 rounded text-neutral-400 hover:text-red-600 hover:bg-red-50 transition-colors"
                                title="이미지 삭제"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* 컷별 추천 프롬프트 세부 목록 */}
                <div className="space-y-2 pt-2 border-t border-neutral-200/60">
                  <div className="text-[11px] font-bold text-neutral-600 uppercase tracking-wide">
                    각 컷별 AI 프롬프트 상세 ({result.images.length}개)
                  </div>
                  <div className="space-y-2">
                    {result.images.map((img, idx) => (
                      <div key={idx} className="bg-white p-3 rounded-xl border border-neutral-200 space-y-1.5 shadow-xs">
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2">
                            <span
                              className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                                img.type === "thumbnail"
                                  ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                                  : "bg-blue-50 text-blue-700 border border-blue-200"
                              }`}
                            >
                              {img.type === "thumbnail" ? "⭐ 대표 썸네일" : `본문 컷 #${idx + 1}`}
                            </span>
                            <span className="text-xs font-semibold text-neutral-800">{img.caption}</span>
                          </div>

                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => {
                                navigator.clipboard.writeText(img.prompt);
                                notify("이미지 프롬프트가 복사되었습니다!");
                              }}
                              className="text-[11px] text-neutral-600 hover:text-neutral-900 font-medium underline flex items-center gap-1"
                            >
                              <Copy className="w-3 h-3" />
                              <span>프롬프트 복사</span>
                            </button>

                            <button
                              type="button"
                              onClick={() => handleGenerateSingleImage(idx, img)}
                              disabled={singleGeneratingIndex !== null || imageGenerating !== null}
                              className="px-2.5 py-1 rounded-lg bg-blue-50 hover:bg-blue-100 text-blue-700 text-[11px] font-bold border border-blue-200 flex items-center gap-1 transition-colors disabled:opacity-50"
                            >
                              {singleGeneratingIndex === idx ? (
                                <>
                                  <Loader2 className="w-3 h-3 animate-spin" />
                                  <span>생성 중...</span>
                                </>
                              ) : (
                                <>
                                  <Sparkles className="w-3 h-3" />
                                  <span>이 컷만 생성</span>
                                </>
                              )}
                            </button>
                          </div>
                        </div>

                        <div className="text-[11px] font-mono text-neutral-600 bg-neutral-50 p-2 rounded-lg border border-neutral-100 break-all leading-relaxed">
                          {img.prompt}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}
          </div>
          </>
        ) : (
          /* 대기 상태 안내 카드 */
          <div className="rounded-2xl border border-dashed border-neutral-300 bg-white p-12 text-center text-neutral-400 shadow-xs flex flex-col items-center justify-center min-h-[300px]">
            <Sparkles className="w-10 h-10 text-neutral-300 mb-3 animate-pulse" />
            <div className="font-bold text-neutral-700 text-base">
              5단계 AI 에이전트 파이프라인 대기 중
            </div>
            <p className="mt-1 text-xs max-w-md text-neutral-500 leading-relaxed">
              상단에서 <b>6대 상황별 페르소나</b>를 선택하거나 주제/키워드를 입력한 후 <b>[5단계 AI 블로그 글 생성 시작]</b>을 누르면, 리서치부터 휴머나이징 윤문이 완료된 스마트에디터 ONE 원고가 이 자리에 완성됩니다.
            </p>
          </div>
        )}
      </div>

      {/* 이미지 크게 보기 모달 */}
      {viewingImageUrl && (
        <div
          className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4 backdrop-blur-xs"
          onClick={() => setViewingImageUrl(null)}
        >
          <div
            className="relative max-w-4xl max-h-[90vh] bg-neutral-900 rounded-2xl overflow-hidden shadow-2xl flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between p-3 bg-neutral-900/90 text-white border-b border-neutral-800">
              <span className="text-xs font-medium text-neutral-300">AI 생성 이미지 원본 미리보기</span>
              <div className="flex items-center gap-2">
                <a
                  href={viewingImageUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-2.5 py-1 rounded bg-neutral-800 hover:bg-neutral-700 text-xs text-neutral-200 flex items-center gap-1 transition-colors"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  <span>새 탭에서 열기</span>
                </a>
                <button
                  onClick={() => setViewingImageUrl(null)}
                  aria-label="이미지 미리보기 닫기"
                  className="p-1 rounded-lg hover:bg-neutral-800 text-neutral-400 hover:text-white transition-colors"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>
            <div className="p-4 flex items-center justify-center bg-black/50 overflow-auto">
              <img
                src={viewingImageUrl}
                alt="AI Generated Blog Preview"
                className="max-h-[75vh] max-w-full object-contain rounded-lg shadow-lg"
              />
            </div>
          </div>
        </div>
      )}

      {/* The manager contains its own form, so render outside the generation form. */}
      {isCategoryModalOpen && (
        <CategoryManagementModal
          isOpen={isCategoryModalOpen}
          onClose={() => setIsCategoryModalOpen(false)}
          categories={registeredCategories}
          onUpdateCategories={handleUpdateRegisteredCategories}
        />
      )}

      {/* 4. 스마트 에디터 원고 편집 모달 */}
      {result && (
        <BlogSmartEditorModal
          isOpen={isEditorOpen}
          onClose={() => setIsEditorOpen(false)}
          title={result.title}
          content={result.content}
          excerpt={result.excerpt || ""}
          tags={result.tags}
          category={result.category}
          categories={registeredCategories}
          privatePhotos={result.images.some(image=>image.storagePath)}
          generatedImages={generatedImages}
          activeImageModel={imageSettings.model}
          onSave={handleSaveEditedContent}
        />
      )}

      {/* 5. 최근 저장된 원고 열기 모달 */}
      {isHistoryModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4 overflow-y-auto animate-in fade-in duration-150">
          <div className="relative w-full max-w-2xl bg-white rounded-3xl shadow-2xl border border-neutral-200 overflow-hidden flex flex-col max-h-[85vh]">
            <header className="border-b border-neutral-200 px-6 py-4 flex items-center justify-between bg-neutral-50 shrink-0">
              <div className="space-y-0.5">
                <span className="text-[11px] font-bold text-emerald-700 uppercase tracking-wide">
                  로컬 보관함 원고 목록
                </span>
                <h3 className="text-base font-extrabold text-neutral-900">
                  최근 보관된 원고 불러오기
                </h3>
              </div>
              <div className="flex items-center gap-2">
                <Link
                  href="/queue"
                  className="text-xs text-neutral-500 hover:text-neutral-900 font-semibold underline mr-2"
                >
                  전체 보관함 보기 ↗
                </Link>
                <button
                  type="button"
                  onClick={() => setIsHistoryModalOpen(false)}
                  aria-label="기록 창 닫기"
                  className="p-1 rounded-lg text-neutral-400 hover:text-neutral-700 transition-colors"
                >
                  <X size={18} />
                </button>
              </div>
            </header>

            <div className="px-5 pt-4 pb-1">
              <ContentRetentionNotice compact />
            </div>

            <div className="p-5 overflow-y-auto space-y-3 flex-1 divide-y divide-neutral-100">
              {(() => {
                const savedList = historyPosts;

                if (!Array.isArray(savedList) || savedList.length === 0) {
                  return (
                    <div className="p-8 text-center text-xs text-neutral-400">
                      보관된 원고가 없습니다. 새 글을 생성하면 자동으로 이곳에 보관됩니다.
                    </div>
                  );
                }

                return savedList.slice(0, 15).map((post, idx) => {
                  const thumb = post.images?.[0]?.url;
                  const imgCount = post.images?.length || 0;

                  return (
                    <div
                      key={post.id || idx}
                      className="pt-3 first:pt-0 flex items-center justify-between gap-3 group"
                    >
                      <div className="flex items-start gap-3 min-w-0 flex-1">
                        {thumb ? (
                          <img
                            src={thumb}
                            alt=""
                            className="w-12 h-12 rounded-lg object-cover border border-neutral-200 shrink-0"
                          />
                        ) : (
                          <div className="w-12 h-12 rounded-lg bg-neutral-100 border border-neutral-200 flex items-center justify-center text-neutral-400 shrink-0">
                            <BookOpen size={16} />
                          </div>
                        )}
                        <div className="min-w-0 flex-1 space-y-0.5">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span className="text-[10px] font-bold px-1.5 py-0.2 rounded bg-emerald-50 text-emerald-800 border border-emerald-200">
                              {post.category_name || "일반"}
                            </span>
                            {imgCount > 0 && (
                              <span className="text-[10px] text-neutral-400">
                                사진 {imgCount}장
                              </span>
                            )}
                            <span className="text-[10px] text-neutral-400">
                              · {new Date(post.created_at).toLocaleDateString("ko-KR")}
                            </span>
                            {(() => {
                              const left = retentionDaysLeft(post.created_at);
                              const isWarning = left <= 7;
                              return (
                                <span
                                  className={`text-[9px] font-bold px-1.5 py-0.2 rounded-full border ${
                                    isWarning
                                      ? "bg-rose-50 text-rose-700 border-rose-200"
                                      : "bg-amber-50 text-amber-800 border-amber-200"
                                  }`}
                                >
                                  {left === 0 ? "오늘 삭제 예정" : `D-${left}`}
                                </span>
                              );
                            })()}
                          </div>
                          <div
                            onClick={() => handleLoadSavedPost(post)}
                            className="font-bold text-xs sm:text-sm text-neutral-900 group-hover:text-emerald-700 transition-colors truncate cursor-pointer"
                          >
                            {post.title}
                          </div>
                          <p className="text-[11px] text-neutral-400 truncate">
                            {post.excerpt || post.content?.slice(0, 80)}
                          </p>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => handleLoadSavedPost(post)}
                        className="px-3 py-1.5 rounded-lg bg-neutral-900 hover:bg-neutral-800 text-white text-xs font-bold shrink-0 transition-colors cursor-pointer"
                      >
                        불러오기
                      </button>
                    </div>
                  );
                });
              })()}
            </div>

            <footer className="border-t border-neutral-200 px-6 py-3 bg-neutral-50 flex items-center justify-between shrink-0">
              <span className="text-xs text-neutral-400">
                원고를 선택하면 편집기 및 완성 뷰어에 즉시 로드됩니다.
              </span>
              <button
                type="button"
                onClick={() => setIsHistoryModalOpen(false)}
                className="px-3 py-1.5 rounded-lg bg-neutral-200 hover:bg-neutral-300 text-neutral-700 text-xs font-semibold"
              >
                닫기
              </button>
            </footer>
          </div>
        </div>
      )}
    </div>
  );
}
