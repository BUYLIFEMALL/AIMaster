"use client";

import { notify, askConfirm } from "@/lib/uiDialog";
import { useState, useEffect, useMemo, useRef, useCallback } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Flame,
  Search,
  Globe,
  Video,
  Trash2,
  CheckCircle2,
  Archive,
  RotateCcw,
  ExternalLink,
  PenLine,
  AlertCircle,
  Sparkles,
  Play,
  Filter,
  Check,
  ChevronRight,
  TrendingUp,
  Folder,
  FolderInput,
  Settings2,
  ArrowRightLeft,
} from "lucide-react";
import type { BlogViralCandidate, ShortVideo, ShortsOrder, CollectorCategory } from "@/types/collector";
import { MAX_MEMO, MIN_MEMO } from "@/lib/memoSource";
import SourceEvidence from "@/components/SourceEvidence";
import { useContentCategories } from "@/hooks/useContentCategories";
import { CategoryManagementModal } from "@/components/collector/CategoryManagementModal";
import ContentRetentionNotice from "@/components/ContentRetentionNotice";
import { retentionDaysLeft, retentionDeleteAt } from "@/lib/retention";
import { createClient } from "@/lib/supabase/client";
import { createMemberScreenGate, type MemberInitialDecision, type MemberTicket } from "@/lib/memberScreenGate";
import { EXPECTED_MEMBER_HEADER } from "@/lib/expectedMember";
import { PERPLEXITY_MODE_INFO, validatePerplexitySetting, type PerplexityMode } from "@/lib/perplexityModels";
import { readSavedPerplexitySetting } from "@/lib/perplexitySetting";
import { clearCollectDraft, saveCollectDraft, takeCollectDraft } from "@/lib/perplexityCollectDraft";

const STATUS_MAP: Record<string, { label: string; tone: string }> = {
  ready: { label: "사용 가능", tone: "bg-emerald-50 text-emerald-700 border-emerald-200" },
  used: { label: "사용 완료", tone: "bg-sky-50 text-sky-700 border-sky-200" },
  archived: { label: "보관", tone: "bg-neutral-100 text-neutral-600 border-neutral-200" },
};

const GRADE_TONE: Record<string, string> = {
  초대박: "bg-rose-600 text-white",
  대박: "bg-orange-500 text-white",
  떡상: "bg-amber-400 text-amber-950 font-bold",
  양호: "bg-emerald-100 text-emerald-800",
  보통: "bg-neutral-100 text-neutral-600",
  판정불가: "bg-neutral-100 text-neutral-400",
};

function formatNumber(num: number | null): string {
  if (num === null) return "비공개";
  if (num >= 100_000_000) return `${(num / 100_000_000).toFixed(1)}억`;
  if (num >= 10_000) return `${(num / 10_000).toFixed(1)}만`;
  if (num >= 1_000) return `${(num / 1_000).toFixed(1)}천`;
  return num.toLocaleString();
}

function isoDay(offsetDays: number): string {
  const d = new Date();
  d.setDate(d.getDate() + offsetDays);
  return d.toISOString().split("T")[0];
}

const PERPLEXITY_SETTINGS_CODES = new Set(["no_key", "auth", "balance", "tier", "tier_or_balance", "forbidden", "model", "setting"]);
const MEMBER_CHANGED_TEXT = "로그인한 계정이 바뀌었습니다. 화면을 새로고침한 뒤 다시 시도해 주세요.";
function tabStorage() {
  try { return window.sessionStorage; } catch { return null; }
}

async function readMemberMaterials(ticket: MemberTicket, signal?: AbortSignal) {
  const response = await fetch("/api/collector/materials", {
    cache: "no-store",
    headers: { [EXPECTED_MEMBER_HEADER]: ticket.owner },
    signal,
  });
  if (response.status === 409) return { kind: "mismatch" } as const;
  const data = await response.json() as { candidates?: BlogViralCandidate[]; error?: string };
  if (!response.ok || !Array.isArray(data.candidates)) {
    return { kind: "error", message: data.error || "글감 목록을 불러오지 못했습니다." } as const;
  }
  return { kind: "ready", candidates: data.candidates } as const;
}

export default function CollectorPage() {
  const router = useRouter();

  // 글감 목록 상태
  const [candidates, setCandidates] = useState<BlogViralCandidate[]>([]);
  const [mounted, setMounted] = useState(false);

  // 카테고리 관리 상태
  const { categories, saveCategories } = useContentCategories();
  const [isCategoryModalOpen, setIsCategoryModalOpen] = useState(false);
  const [categoryFilter, setCategoryFilter] = useState<string>("all");

  // 수집 시 저장할 카테고리 선택
  const [collectCategory, setCollectCategory] = useState<string>("");

  // 선택한 글감 카테고리 일괄 이동 상태
  const [bulkMoveCategory, setBulkMoveCategory] = useState<string>("");

  // 수집 탭 및 입력값
  const [activeTab, setActiveTab] = useState<"url" | "rss" | "perplexity" | "shorts" | "memo">("url");
  const [urlInput, setUrlInput] = useState("");
  const [memoInput, setMemoInput] = useState("");
  const [rssInput, setRssInput] = useState("");
  const editBusy = useRef(false);
  const [topicInput, setTopicInput] = useState("");
  const [perplexityMember, setPerplexityMember] = useState("");
  const [perplexityMode, setPerplexityMode] = useState<PerplexityMode | null>(null);
  const [perplexityModeLabel, setPerplexityModeLabel] = useState("");
  const gateRef = useRef(createMemberScreenGate());
  const authClient = useRef<ReturnType<typeof createClient> | null>(null);
  const pendingPerplexity = useRef<MemberTicket | null>(null);

  // 쇼츠 검색 필터 및 결과
  const [shortsQuery, setShortsQuery] = useState("");
  const [shortsDateFrom, setShortsDateFrom] = useState(() => isoDay(-30));
  const [shortsDateTo, setShortsDateTo] = useState(() => isoDay(0));
  const [shortsOrder, setShortsOrder] = useState<ShortsOrder>("viewCount");
  const [minViews, setMinViews] = useState("");
  const [maxSubs, setMaxSubs] = useState("");
  const [shortsList, setShortsList] = useState<ShortVideo[]>([]);
  const [searchingShorts, setSearchingShorts] = useState(false);
  const [analyzingShortId, setAnalyzingShortId] = useState<string | null>(null);

  // 공통 로딩 및 메시지
  const [collecting, setCollecting] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ type: "success" | "error"; text: string; needKey?: boolean; perplexitySettings?: boolean } | null>(null);

  // 글감 상태 필터 & 체크박스 선택
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [checkedIds, setCheckedIds] = useState<string[]>([]);

  const clearMemberScreen = useCallback(() => {
    gateRef.current.markDisplayed(null);
    pendingPerplexity.current = null;
    setPerplexityMember("");
    setPerplexityMode(null);
    setPerplexityModeLabel("");
    setTopicInput("");
    setCollectCategory("");
    setCandidates([]);
    setCheckedIds([]);
    setMessage(null);
    setCollecting(false);
  }, []);

  const rejectScreenMember = useCallback(() => {
    gateRef.current.onAuthChange("SIGNED_OUT", null);
    clearMemberScreen();
    setMessage({ type: "error", text: MEMBER_CHANGED_TEXT });
    setMounted(true);
  }, [clearMemberScreen]);

  // 서버 목록과 초안은 확인된 회원의 것만 표시한다. 늦은 인증 결과와 이전 회원 요청은 버린다.
  useEffect(() => {
    const client = createClient();
    const gate = createMemberScreenGate();
    const controller = new AbortController();
    authClient.current = client;
    gateRef.current = gate;
    function enter(decision: MemberInitialDecision, id: string | null, ticket: MemberTicket | null) {
      if (controller.signal.aborted) return;
      const plan = gate.planAfterAuth(decision, id, ticket);
      if (plan.reset) clearMemberScreen();
      if (plan.redirect) {
        clearCollectDraft(tabStorage());
        setMessage({ type: "error", text: "로그인한 뒤 글감 목록을 다시 열어 주세요." });
        setMounted(true);
      }
      if (!plan.enter || !ticket) return;
      setMounted(false);
      gate.markDisplayed(ticket.owner);
      setPerplexityMember(ticket.owner);
      const setting = validatePerplexitySetting(readSavedPerplexitySetting(ticket.owner));
      setPerplexityMode(setting.ok ? setting.mode : null);
      setPerplexityModeLabel(setting.ok
        ? PERPLEXITY_MODE_INFO[setting.mode].label + (setting.mode === "search_model" ? ` · ${setting.model}` : "")
        : "설정 확인 필요");
      const draft = takeCollectDraft(tabStorage(), ticket.owner, Date.now());
      if (draft) {
        setActiveTab(draft.method);
        setTopicInput(draft.topic);
        setCollectCategory(draft.category);
      }
      const isCurrent = () => !controller.signal.aborted && gate.isCurrent(ticket);
      void readMemberMaterials(ticket, controller.signal).then((result) => {
        if (!isCurrent()) return;
        if (result.kind === "mismatch") {
          rejectScreenMember();
        } else if (result.kind === "error") {
          setMessage({ type: "error", text: result.message });
        } else {
          setCandidates(result.candidates);
        }
      }).catch(() => {
        if (isCurrent()) setMessage({ type: "error", text: "글감 목록을 불러오지 못했습니다." });
      }).finally(() => {
        if (isCurrent()) setMounted(true);
      });
    }

    const initial = gate.beginInitial();
    const { data: { subscription } } = client.auth.onAuthStateChange((event, session) => {
      const id = session?.user?.id ?? null;
      const decision = gate.onAuthChange(event, id);
      if (decision === "keep") return;
      const ticket = gate.ticket();
      setTimeout(() => enter(decision, id, ticket), 0);
    });
    const acceptInitial = (id: string | null) => enter(gate.acceptInitial(initial, id), id, gate.ticket());
    void client.auth.getUser().then(({ data }) => acceptInitial(data.user?.id ?? null), () => acceptInitial(null));
    return () => {
      controller.abort();
      subscription.unsubscribe();
      gate.onAuthChange("SIGNED_OUT", null);
      authClient.current = null;
    };
  }, [clearMemberScreen, rejectScreenMember]);

  const persistCandidates = async (updated: BlogViralCandidate[]) => {
    if (editBusy.current) return false;
    const editingMember = gateRef.current.ticket();
    editBusy.current = true;
    setBusy(true);
    try {
      const changes = candidates.flatMap<Record<string, unknown>>(previous => {
        const next = updated.find(item => item.id === previous.id);
        if (!next) return [{id: previous.id, revision: previous.revision, delete: true}];
        const fields = {title: next.title, content: next.content, category: next.category, status: next.status === "used" ? "used" : "ready", is_archived: Boolean(next.is_archived)};
        const old = {title: previous.title, content: previous.content, category: previous.category, status: previous.status === "used" ? "used" : "ready", is_archived: Boolean(previous.is_archived)};
        return JSON.stringify(fields) === JSON.stringify(old) ? [] : [{id: previous.id, revision: previous.revision, fields}];
      });
      const response = await fetch("/api/collector/materials", changes.length ? {method: "PATCH", headers: {"Content-Type": "application/json"}, body: JSON.stringify({changes})} : {cache: "no-store"});
      const data = await response.json();
      if (editingMember && !gateRef.current.isCurrent(editingMember)) return false;
      if (!response.ok) throw new Error(data.error || "글감 저장을 확인하지 못했습니다.");
      setCandidates(data.candidates);
      return true;
    } catch (error) {setMessage({type: "error", text: error instanceof Error ? error.message : "글감 저장 오류"}); return false;}
    finally {editBusy.current = false; setBusy(false);}
  };

  // 3. 카테고리 저장 헬퍼
  const persistCategories = (updated: CollectorCategory[]) => {
    return saveCategories(updated);
  };

  // 4. 카테고리 삭제 시 기존 글감 미분류 전환
  const handleCategoryDeleted = async (deletedName: string) => {
    const updated = candidates.map((c) =>
      c.category === deletedName ? { ...c, category: "미분류" } : c
    );
    if (!await persistCandidates(updated)) return;
    setMessage({
      type: "success",
      text: `"${deletedName}" 카테고리가 삭제되었으며, 기존 글감은 '미분류'로 안전하게 재분류되었습니다.`,
    });
  };

  // 5. 통계 집계 (사용 가능, 사용 완료, 보관 중)
  const readyCount = candidates.filter((c) => c.status === "ready").length;
  const usedCount = candidates.filter((c) => c.status === "used").length;
  const archivedCount = candidates.filter((c) => Boolean(c.is_archived)).length;

  // 카테고리별 글감 수 집계
  const categoryCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const cat of categories) {
      counts[cat.name] = 0;
    }
    let uncategorized = 0;
    for (const c of candidates) {
      if (counts[c.category] !== undefined) {
        counts[c.category] += 1;
      } else {
        uncategorized += 1;
      }
    }
    return { counts, uncategorized };
  }, [categories, candidates]);

  // 필터링된 글감 목록 (상태 필터 + 카테고리 필터)
  const visibleCandidates = useMemo(() => {
    return candidates.filter((c) => {
      // 상태 필터 (보관과 무관한 사용 가능/완료 및 보관함 전용 필터)
      if (statusFilter === "ready" && c.status !== "ready") return false;
      if (statusFilter === "used" && c.status !== "used") return false;
      if (statusFilter === "archived" && !c.is_archived) return false;
      if (statusFilter === "unarchived" && c.is_archived) return false;

      // 카테고리 필터
      if (categoryFilter !== "all") {
        if (categoryFilter === "uncategorized") {
          return !categories.some((cat) => cat.name === c.category);
        }
        if (c.category !== categoryFilter) return false;
      }
      return true;
    });
  }, [candidates, statusFilter, categoryFilter, categories]);

  // 삭제 가능한 일반 글감 (보관된 글감은 전체 삭제 대상에서 무조건 제외 및 보호)
  const deletable = visibleCandidates.filter((c) => !c.is_archived);
  const checkedDeletable = checkedIds.filter((id) => deletable.some((c) => c.id === id));
  const unarchivedCount = candidates.filter((c) => !c.is_archived).length;

  // 체크박스 토글
  const toggleCheck = (id: string) => {
    setCheckedIds((prev) => (prev.includes(id) ? prev.filter((i) => i !== id) : [...prev, id]));
  };

  // 특정 글감 1건의 카테고리 변경
  const handleMoveSingleCandidate = async (candidateId: string, newCategory: string) => {
    if (!newCategory) return;
    const updated = candidates.map((c) =>
      c.id === candidateId ? { ...c, category: newCategory } : c
    );
    if (!await persistCandidates(updated)) return;
    setMessage({
      type: "success",
      text: `글감 카테고리를 "${newCategory}"(으)로 변경했습니다.`,
    });
  };

  // 선택한 글감 일괄 카테고리 이동
  const handleBulkMoveCategory = async () => {
    if (!checkedIds.length || !bulkMoveCategory) return;
    const updated = candidates.map((c) =>
      checkedIds.includes(c.id) ? { ...c, category: bulkMoveCategory } : c
    );
    if (!await persistCandidates(updated)) return;
    const count = checkedIds.length;
    setCheckedIds([]);
    setMessage({
      type: "success",
      text: `선택한 ${count}건의 글감을 "${bulkMoveCategory}" 카테고리로 성공적으로 이동했습니다.`,
    });
  };

  // URL 스크랩 수집 실행
  const handleCollectUrl = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!urlInput.trim() || collecting) return;
    setCollecting(true);
    setMessage(null);

    try {
      const res = await fetch("/api/collector", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "url",
          url: urlInput.trim(),
          targetCategory: collectCategory || undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setMessage({ type: "error", text: data.error || "수집 실패", needKey: data.needKey });
        return;
      }
      const newItems: BlogViralCandidate[] = (data.candidates || []).map((c: any) => ({
        ...c,
        status: "ready" as const,
        is_archived: false,
      }));
      const updated = [...newItems, ...candidates];
      if (!await persistCandidates(updated)) return;
      setUrlInput("");
      setMessage({
        type: "success",
        text: `웹 페이지에서 블로그 글감 ${newItems.length}건을 성공적으로 발굴·생성했습니다. (카테고리: ${collectCategory || "AI 자동 판정"})`,
      });
    } catch (err: any) {
      setMessage({ type: "error", text: "수집 요청 오류: " + err.message });
    } finally {
      setCollecting(false);
    }
  };

  const handleCollectRss = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!rssInput.trim() || collecting) return;
    setCollecting(true); setMessage(null);
    try {
      const response = await fetch("/api/collector", {method: "POST", headers: {"Content-Type": "application/json"}, body: JSON.stringify({action: "rss", url: rssInput.trim(), targetCategory: collectCategory || undefined})});
      const data = await response.json();
      if (!response.ok) {setMessage({type: "error", text: data.error || "피드 수집 실패", needKey: data.needKey}); return;}
      if (!await persistCandidates([...data.candidates, ...candidates])) return;
      setMessage({type: "success", text: `피드 글감 ${data.count}건을 서버에 저장했습니다. 원문과 출처를 확인해 주세요.`});
    } catch {setMessage({type: "error", text: "피드 수집 결과를 확인하지 못했습니다. 목록을 다시 확인해 주세요."});}
    finally {setCollecting(false);}
  };

  // 병합 A-7: 메모·텍스트 파일 → 글감(메모 원문이 사실 근거). 파일은 브라우저에서 글자만 읽고 서버에 올리지 않는다.
  const handleMemoFile = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    if (!/\.(txt|md|markdown|text)$/i.test(file.name) || file.size > 1024 * 1024) {setMessage({type: "error", text: "1MB 이하 텍스트 파일(.txt·.md)만 불러올 수 있습니다."}); return;}
    const text = (await file.text()).replace(/\r\n?/g, "\n").trim();
    setMemoInput(text.slice(0, MAX_MEMO));
    setMessage(text.length > MAX_MEMO ? {type: "error", text: `파일이 길어 앞 ${MAX_MEMO.toLocaleString()}자만 불러왔습니다.`} : null);
  };

  const handleCollectMemo = async (event: React.FormEvent) => {
    event.preventDefault();
    if (memoInput.trim().length < MIN_MEMO || collecting) return;
    setCollecting(true); setMessage(null);
    try {
      const response = await fetch("/api/collector", {method: "POST", headers: {"Content-Type": "application/json"}, body: JSON.stringify({action: "memo", memo: memoInput, targetCategory: collectCategory || undefined})});
      const data = await response.json();
      if (!response.ok) {setMessage({type: "error", text: data.error || "메모 글감 만들기 실패", needKey: data.needKey}); return;}
      if (!await persistCandidates([...data.candidates, ...candidates])) return;
      setMessage({type: "success", text: `메모로 글감 ${data.count}건을 만들었습니다. 이 글감으로 글을 쓰면 메모 원문이 사실 근거로 들어갑니다.`});
    } catch {setMessage({type: "error", text: "메모 글감 결과를 확인하지 못했습니다. 목록을 다시 확인해 주세요."});}
    finally {setCollecting(false);}
  };

  // 랭킹 주소 상태(서버 30분 보관, 무료 점검). 실패한 랭킹 버튼에 빨간 점을 보여 준다.
  const [rankingHealth, setRankingHealth] = useState<Record<string, { ok: boolean; error?: string }>>({});
  useEffect(() => {
    fetch("/api/collector/ranking-health", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!data || !Array.isArray(data.health)) return;
        setRankingHealth(Object.fromEntries(data.health.map((h: { kind: string; ok: boolean; error?: string }) => [h.kind, { ok: h.ok, error: h.error }])));
      })
      .catch(() => {});
  }, []);

  // 네이버 연예·스포츠·경제 랭킹 글감 수집 실행
  const handleCollectRanking = async (kind: "entertainment" | "sports" | "economy", label: string) => {
    if (collecting) return;
    setCollecting(true);
    setMessage(null);

    try {
      const res = await fetch("/api/collector", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "ranking",
          kind,
          targetCategory: collectCategory || undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setMessage({ type: "error", text: data.error || "수집 실패", needKey: data.needKey });
        return;
      }
      const newItems: BlogViralCandidate[] = (data.candidates || []).map((c: any) => ({
        ...c,
        status: "ready" as const,
        is_archived: false,
      }));
      if (!await persistCandidates([...newItems, ...candidates])) return;
      setMessage({
        type: "success",
        text: `네이버 ${label} 상위 기사로 블로그 글감 ${newItems.length}건을 만들었습니다. (카테고리: ${collectCategory || "AI 자동 판정"})`,
      });
    } catch (err: any) {
      setMessage({ type: "error", text: "수집 요청 오류: " + err.message });
    } finally {
      setCollecting(false);
    }
  };

  // Perplexity 실시간 트렌드 수집 실행
  const savePerplexityDraft = () => {
    if (!perplexityMember || gateRef.current.owner() !== perplexityMember) return;
    saveCollectDraft(tabStorage(), perplexityMember, { method: "perplexity", topic: topicInput, category: collectCategory }, Date.now());
  };

  const handleCollectPerplexity = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const ticket = gateRef.current.ticket();
    if (!topicInput.trim() || collecting || pendingPerplexity.current || !ticket || ticket.owner !== perplexityMember) return;
    pendingPerplexity.current = ticket;
    setCollecting(true);
    setMessage(null);

    try {
      const current = (await authClient.current?.auth.getUser())?.data.user;
      if (!gateRef.current.isCurrent(ticket)) return;
      if (current?.id !== ticket.owner) {
        rejectScreenMember();
        return;
      }
      const saved = readSavedPerplexitySetting(ticket.owner);
      const setting = validatePerplexitySetting(saved);
      if (!setting.ok) {
        setMessage({ type: "error", text: setting.error, perplexitySettings: true });
        return;
      }
      const res = await fetch("/api/collector", {
        method: "POST",
        headers: { "Content-Type": "application/json", [EXPECTED_MEMBER_HEADER]: ticket.owner },
        body: JSON.stringify({
          action: "perplexity",
          topic: topicInput.trim(),
          targetCategory: collectCategory || undefined,
          ...(saved === null ? {} : { perplexitySetting: saved }),
        }),
      });
      const data = await res.json();
      if (!gateRef.current.isCurrent(ticket)) return;
      if (!res.ok) {
        if (res.status === 409 && data.code === "member_mismatch") {
          rejectScreenMember();
          return;
        }
        setMessage({ type: "error", text: data.error || "수집 실패", perplexitySettings: Boolean(data.needKey) || PERPLEXITY_SETTINGS_CODES.has(data.code) });
        return;
      }
      const latest = await readMemberMaterials(ticket);
      if (!gateRef.current.isCurrent(ticket)) return;
      if (latest.kind === "mismatch") {
        rejectScreenMember();
        return;
      }
      if (latest.kind === "error") {
        setMessage({ type: "error", text: latest.message });
        return;
      }
      setCandidates(latest.candidates);
      clearCollectDraft(tabStorage());
      setTopicInput("");
      const count = Array.isArray(data.candidates) ? data.candidates.length : 0;
      const source = setting.mode === "sonar" ? "최근 72시간 화제 이슈" : "Perplexity 검색 자료";
      setMessage({
        type: "success",
        text: `${source}에서 네이버 블로그 글감 ${count}건을 수집했습니다. (카테고리: ${collectCategory || "AI 자동 판정"})`,
      });
    } catch {
      if (gateRef.current.isCurrent(ticket)) {
        setMessage({ type: "error", text: "화제 검색 결과를 확인하지 못했습니다. 다시 수집하기 전에 글감 목록을 확인해 주세요." });
      }
    } finally {
      if (pendingPerplexity.current === ticket) pendingPerplexity.current = null;
      if (gateRef.current.isCurrent(ticket)) setCollecting(false);
    }
  };

  // 쇼츠 검색 실행
  const handleSearchShorts = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!shortsQuery.trim() || searchingShorts) return;
    setSearchingShorts(true);
    setMessage(null);

    try {
      const res = await fetch("/api/collector", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "shorts_search",
          query: shortsQuery.trim(),
          dateFrom: shortsDateFrom,
          dateTo: shortsDateTo,
          order: shortsOrder,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setMessage({ type: "error", text: data.error || "쇼츠 검색 실패", needKey: data.needKey });
        return;
      }
      setShortsList(data.videos || []);
    } catch (err: any) {
      setMessage({ type: "error", text: "쇼츠 검색 중 오류 발생: " + err.message });
    } finally {
      setSearchingShorts(false);
    }
  };

  // 필터링된 쇼츠 목록
  const filteredShorts = useMemo(() => {
    const minV = minViews ? Number(minViews) : null;
    const maxS = maxSubs ? Number(maxSubs) : null;
    return shortsList.filter((v) => {
      if (minV !== null && v.views < minV) return false;
      if (maxS !== null && (v.subs === null || v.subs > maxS)) return false;
      return true;
    });
  }, [shortsList, minViews, maxSubs]);

  // 쇼츠 1건 분석 후 글감으로 추출
  const handleAnalyzeShort = async (video: ShortVideo) => {
    setAnalyzingShortId(video.id);
    setMessage(null);

    try {
      const res = await fetch("/api/collector", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "shorts_analyze",
          video,
          targetCategory: collectCategory || undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setMessage({ type: "error", text: data.error || "분석 실패", needKey: data.needKey });
        return;
      }
      const newItems: BlogViralCandidate[] = (data.candidates || []).map((c: any) => ({
        ...c,
        status: "ready" as const,
        is_archived: false,
      }));
      const updated = [...newItems, ...candidates];
      if (!await persistCandidates(updated)) return;
      setMessage({
        type: "success",
        text: `"${video.title.slice(0, 30)}..." 쇼츠에서 떡상 블로그 글감 ${newItems.length}건을 생성했습니다! (카테고리: ${collectCategory || "AI 자동 판정"})`,
      });
    } catch (err: any) {
      setMessage({ type: "error", text: "영상 분석 오류: " + err.message });
    } finally {
      setAnalyzingShortId(null);
    }
  };

  // 1) 사용 상태 토글 (ready ↔ used: 보관 여부와 100% 무관하게 독립 동작)
  const toggleCandidateStatus = async (id: string) => {
    const updated = candidates.map((c) => {
      if (c.id !== id) return c;
      const nextStatus: "ready" | "used" = c.status === "used" ? "ready" : "used";
      return { ...c, status: nextStatus };
    });
    if (!await persistCandidates(updated)) return;
  };

  // 2) 보관 상태 토글 (is_archived: 사용 상태와 100% 무관하게 독립 동작, 전체 삭제 보호용)
  const toggleCandidateArchive = async (id: string) => {
    const updated = candidates.map((c) => {
      if (c.id !== id) return c;
      const nextArchived = !c.is_archived;
      return { ...c, is_archived: nextArchived };
    });
    if (!await persistCandidates(updated)) return;
    const target = candidates.find((c) => c.id === id);
    if (target) {
      const willBeArchived = !target.is_archived;
      setMessage({
        type: "success",
        text: willBeArchived
          ? `"${target.title.slice(0, 25)}..." 글감을 보관함에 보관했습니다. 전체 선택 삭제 시에도 안전하게 보호됩니다.`
          : `"${target.title.slice(0, 25)}..." 글감의 보관을 해제했습니다.`,
      });
    }
  };

  // 글감 인라인 편집 (제목/요약 수정)
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState("");
  const [editContent, setEditContent] = useState("");

  const startEdit = (item: BlogViralCandidate) => {
    setEditingId(item.id);
    setEditTitle(item.title);
    setEditContent(item.content);
  };

  const cancelEdit = () => {
    setEditingId(null);
    setEditTitle("");
    setEditContent("");
  };

  const saveEdit = async (id: string) => {
    if (!editTitle.trim()) {
      notify("글감 제목을 입력해 주세요.");
      return;
    }
    const updated = candidates.map((c) =>
      c.id === id ? { ...c, title: editTitle.trim(), content: editContent.trim() } : c
    );
    if (!await persistCandidates(updated)) return;
    setEditingId(null);
    setMessage({ type: "success", text: "글감 정보가 수정되었습니다." });
  };

  // 단일 삭제
  const deleteCandidate = async (item: BlogViralCandidate) => {
    const warning = item.is_archived
      ? `⚠️ 이 글감은 [보관] 상태로 보호 중입니다!\n정말 삭제하시겠습니까?\n("${item.title.slice(0, 30)}")`
      : `"${item.title.slice(0, 30)}" 글감을 삭제하시겠습니까?`;
    if (!await askConfirm(warning)) return;
    const updated = candidates.filter((c) => c.id !== item.id);
    if (!await persistCandidates(updated)) return;
    setCheckedIds((prev) => prev.filter((i) => i !== item.id));
  };

  // 일괄 삭제 (보관된 글감 보호 원칙 100% 적용)
  const bulkDelete = async (mode: "selected" | "all_unarchived") => {
    if (mode === "selected") {
      if (!checkedIds.length) return;
      // 보관된 글감은 일괄 삭제 대상에서 무조건 제외
      const toDeleteIds = candidates
        .filter((c) => checkedIds.includes(c.id) && !c.is_archived)
        .map((c) => c.id);
      const archivedProtectedCount = checkedIds.length - toDeleteIds.length;

      if (!toDeleteIds.length) {
        notify("선택하신 글감은 모두 [보관] 상태로 보호 중입니다.\n보관된 콘텐츠는 전체 삭제 대상에서 안전하게 제외됩니다.\n삭제를 원하시면 먼저 개별 보관 해제를 진행해 주세요.");
        return;
      }

      const confirmMsg = archivedProtectedCount > 0
        ? `선택한 ${checkedIds.length}건 중 보관된 ${archivedProtectedCount}건은 안전하게 제외(보호)되고, 일반 글감 ${toDeleteIds.length}건만 삭제됩니다.\n계속 진행하시겠습니까?`
        : `선택한 글감 ${toDeleteIds.length}건을 삭제하시겠습니까?`;

      if (!await askConfirm(confirmMsg)) return;

      const updated = candidates.filter((c) => !toDeleteIds.includes(c.id));
      if (!await persistCandidates(updated)) return;
      setCheckedIds([]);
      setMessage({
        type: "success",
        text: archivedProtectedCount > 0
          ? `선택 글감 중 보관된 ${archivedProtectedCount}건은 안전하게 보존되었으며, 일반 글감 ${toDeleteIds.length}건이 삭제되었습니다.`
          : `선택한 글감 ${toDeleteIds.length}건을 삭제했습니다.`,
      });
    } else {
      if (!unarchivedCount) {
        notify("정리할 수 있는 일반 글감이 없습니다. (모든 글감이 [보관] 상태로 안전하게 보호 중입니다)");
        return;
      }
      const archivedTotal = candidates.length - unarchivedCount;
      if (!await askConfirm(`보관된 글감(${archivedTotal}건)은 100% 안전하게 보호되며, 보관되지 않은 일반 글감 전체 ${unarchivedCount}건만 모두 삭제됩니다.\n계속 진행하시겠습니까?`)) return;
      const updated = candidates.filter((c) => Boolean(c.is_archived));
      if (!await persistCandidates(updated)) return;
      setCheckedIds([]);
      setMessage({
        type: "success",
        text: `보관된 글감 ${archivedTotal}건을 안전하게 보존하고, 일반 글감 ${unarchivedCount}건을 일괄 정리했습니다.`,
      });
    }
  };

  // 이 글감으로 자동 생성기 이동
  const handleUseCandidate = (item: BlogViralCandidate, format?: "homefeed") => {
    router.push(`/?viralId=${item.id}${format ? `&format=${format}` : ""}`);
  };

  if (!mounted) {
    return <div className="p-8 text-neutral-500 text-sm">글감 수집를 불러오는 중...</div>;
  }

  return (
    <div className="space-y-6 max-w-6xl mx-auto pb-16">
      {/* 1. 상단 브리핑 헤더 */}
      <section className="rounded-2xl border border-neutral-200 bg-white p-6 shadow-sm">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2">
              <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-rose-600 text-white font-bold text-sm shadow-sm">
                🔥
              </span>
              <p className="text-xs font-bold uppercase tracking-wider text-rose-600">
                Viral Content Collector
              </p>
            </div>
            <h1 className="mt-2 text-2xl font-black text-neutral-900 tracking-tight">
              떡상 글감 수집
            </h1>
            <p className="mt-1.5 text-sm leading-relaxed text-neutral-600 max-w-3xl">
              실제 검색량과 대중 반응이 터진 소재를 발굴하여, 네이버 C-Rank / D-I-A+ 검색 상위 노출에 최적화된
              블로그 글감으로 자동 변환합니다. 웹 뉴스 스크랩, Perplexity 72시간 핫이슈, 유튜브 쇼츠 대박 분석을
              통해 매력적인 소재를 선점하세요.
            </p>
          </div>
          <Link
            href="/"
            className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl bg-neutral-900 px-4 py-2.5 text-sm font-bold text-white shadow-sm hover:bg-neutral-800 transition-all"
          >
            <PenLine size={16} />
            글 자동 생성기로 이동
          </Link>
        </div>
      </section>

      {/* 2. 통계 지표 카드 (사용 상태 및 보관함 독립 집계) */}
      <section className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="rounded-2xl border border-neutral-200 bg-white p-4 shadow-sm">
          <span className="text-xs font-semibold text-neutral-500">전체 수집 글감</span>
          <p className="mt-1.5 text-2xl font-black text-neutral-900">{candidates.length}</p>
        </div>
        <div className="rounded-2xl border border-emerald-200 bg-emerald-50/50 p-4 shadow-sm">
          <span className="text-xs font-semibold text-emerald-700">사용 가능</span>
          <p className="mt-1.5 text-2xl font-black text-emerald-700">{readyCount}</p>
        </div>
        <div className="rounded-2xl border border-sky-200 bg-sky-50/50 p-4 shadow-sm">
          <span className="text-xs font-semibold text-sky-700">사용 완료 (발행)</span>
          <p className="mt-1.5 text-2xl font-black text-sky-700">{usedCount}</p>
        </div>
        <div className="rounded-2xl border border-indigo-200 bg-indigo-50/50 p-4 shadow-sm">
          <span className="text-xs font-semibold text-indigo-700 flex items-center gap-1">
            <Archive size={12} /> 보관함 (삭제 보호)
          </span>
          <p className="mt-1.5 text-2xl font-black text-indigo-700">{archivedCount}</p>
        </div>
      </section>

      {/* 2-2. 30일 보관 정책 안내 공지 배너 */}
      <ContentRetentionNotice />
      <p className="rounded-xl border border-sky-200 bg-sky-50 p-4 text-sm text-sky-950">글감은 본인 서버 목록에 저장되며 수집일부터 30일 후 정리됩니다. 보관·편집·원고 작성은 기간을 늘리지 않습니다. 과거 브라우저 공용 목록은 소유자를 확인할 수 없어 자동 이관하지 않습니다. 최근 최대 500건을 표시합니다.</p>

      {/* 메시지 알림 바 */}
      {message && (
        <div
          className={`flex items-start gap-2.5 rounded-xl border p-4 text-sm ${
            message.type === "success"
              ? "border-emerald-200 bg-emerald-50 text-emerald-900"
              : "border-rose-200 bg-rose-50 text-rose-900"
          }`}
        >
          {message.type === "success" ? (
            <CheckCircle2 size={18} className="text-emerald-600 mt-0.5 shrink-0" />
          ) : (
            <AlertCircle size={18} className="text-rose-600 mt-0.5 shrink-0" />
          )}
          <div className="flex-1">
            <p className="font-medium">{message.text}</p>
            {message.needKey && (
              <p className="mt-1.5 text-xs text-rose-700">
                키 등록이 필요하신가요?{" "}
                <Link href="/settings" className="font-bold underline hover:text-rose-950">
                  [API키등록·플랫폼연동] 메뉴로 이동하기 →
                </Link>
              </p>
            )}
            {message.perplexitySettings && (
              <p className="mt-1.5 text-xs text-rose-700">
                <Link href="/settings" onClick={savePerplexityDraft} className="font-bold underline hover:text-rose-950">
                  설정에서 Perplexity 확인하기
                </Link>
              </p>
            )}
          </div>
        </div>
      )}

      {/* 3. [🗂 카테고리 관리] 섹션 (ai-auto-blog 스타일 이식) */}
      <section className="rounded-2xl border border-neutral-200 bg-white p-5 shadow-sm">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <Folder size={17} className="text-indigo-600" />
              <h2 className="text-sm font-bold text-neutral-900">🗂 글감 수집 카테고리 관리</h2>
              <span className="rounded-full bg-neutral-100 px-2 py-0.5 text-[11px] font-bold text-neutral-600">
                {categories.length}개 카테고리
              </span>
            </div>
            <p className="mt-1 text-xs text-neutral-500">
              카테고리를 추가하고 ▲▼ 버튼으로 순서를 정렬할 수 있으며, 글감 수집 시 자동으로 분류하거나 보관함에서 원하는 카테고리로 이동할 수 있습니다.
            </p>
          </div>

          <button
            type="button"
            onClick={() => setIsCategoryModalOpen(true)}
            className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-xl bg-indigo-50 border border-indigo-200 px-3.5 py-2 text-xs font-bold text-indigo-700 hover:bg-indigo-100 transition-all shadow-sm"
          >
            <Settings2 size={14} />
            ⚙️ 카테고리 추가·수정·삭제 (순서 정렬)
          </button>
        </div>

        {/* 등록된 카테고리 칩 목록 */}
        <div className="mt-3.5 flex flex-wrap items-center gap-2 pt-3 border-t border-neutral-100">
          {categories.map((cat, idx) => (
            <span
              key={cat.id}
              className="inline-flex items-center gap-1.5 rounded-xl border border-neutral-200 bg-neutral-50 px-3 py-1.5 text-xs font-semibold text-neutral-700"
            >
              <span className="flex h-4 w-4 items-center justify-center rounded-full bg-neutral-200 text-[10px] font-bold text-neutral-600">
                {idx + 1}
              </span>
              {cat.name}
              <span className="text-[10px] text-neutral-400 font-mono">
                ({categoryCounts.counts[cat.name] || 0}건)
              </span>
            </span>
          ))}
          {categoryCounts.uncategorized > 0 && (
            <span className="inline-flex items-center gap-1 rounded-xl border border-dashed border-amber-300 bg-amber-50 px-2.5 py-1.5 text-xs font-semibold text-amber-800">
              미분류 ({categoryCounts.uncategorized}건)
            </span>
          )}
        </div>
      </section>

      {/* 4. 수집 컨트롤러 박스 (3대 수집 방식 탭 + 수집할 카테고리 선택) */}
      <section className="rounded-2xl border-2 border-neutral-200 bg-white p-5 md:p-6 shadow-sm">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
          <div className="flex items-center gap-2">
            <Search size={18} className="text-emerald-600" />
            <h2 className="text-base font-bold text-neutral-900">글감 수집 방식 선택</h2>
          </div>

          {/* 수집할 카테고리 선택 드롭다운 (핵심 기능) */}
          <div className="flex items-center gap-2">
            <label className="text-xs font-bold text-neutral-700 shrink-0">
              📁 수집할 카테고리:
            </label>
            <select
              value={collectCategory}
              onChange={(e) => setCollectCategory(e.target.value)}
              className="rounded-xl border border-neutral-300 bg-white px-3 py-1.5 text-xs font-semibold text-neutral-800 focus:border-neutral-900 focus:outline-none"
            >
              <option value="">✨ AI 자동 판정 (기본)</option>
              {categories.map((cat) => (
                <option key={cat.id} value={cat.name}>
                  {cat.name}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* 탭 버튼들 */}
        <div className="flex flex-wrap gap-2 border-b border-neutral-200 pb-3">
          <button type="button" onClick={() => setActiveTab("rss")} aria-pressed={activeTab === "rss"} className={`rounded-lg px-4 py-2 text-sm font-bold ${activeTab === "rss" ? "bg-rose-600 text-white" : "bg-neutral-100 text-neutral-700"}`}>RSS/Atom 피드</button>
          <button type="button" onClick={() => setActiveTab("memo")} aria-pressed={activeTab === "memo"} className={`rounded-lg px-4 py-2 text-sm font-bold ${activeTab === "memo" ? "bg-rose-600 text-white" : "bg-neutral-100 text-neutral-700"}`}>📝 메모·파일</button>
            <button
            type="button"
            onClick={() => setActiveTab("url")}
            className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-sm font-bold transition-all ${
              activeTab === "url"
                ? "bg-neutral-900 text-white shadow-sm"
                : "bg-neutral-100 text-neutral-600 hover:bg-neutral-200"
            }`}
          >
            <Globe size={15} />
            ① 웹 페이지 / 뉴스 URL 지정
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("perplexity")}
            className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-sm font-bold transition-all ${
              activeTab === "perplexity"
                ? "bg-neutral-900 text-white shadow-sm"
                : "bg-neutral-100 text-neutral-600 hover:bg-neutral-200"
            }`}
          >
            <Sparkles size={15} />
            ② 화제 검색 (Perplexity 72h)
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("shorts")}
            className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-sm font-bold transition-all ${
              activeTab === "shorts"
                ? "bg-neutral-900 text-white shadow-sm"
                : "bg-neutral-100 text-neutral-600 hover:bg-neutral-200"
            }`}
          >
            <Video size={15} />
            ③ 유튜브 쇼츠 떡상 분석
          </button>
        </div>

        {/* 탭 1: URL 수집 */}
        {activeTab === "rss" && <form onSubmit={handleCollectRss} className="mt-4 space-y-3"><label className="block text-sm font-semibold" htmlFor="public-rss-url">공개 RSS/Atom 피드 주소</label><input id="public-rss-url" type="url" required maxLength={2000} value={rssInput} onChange={event => setRssInput(event.target.value)} placeholder="https://사이트/피드.xml" className="w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm"/><p className="text-xs text-neutral-500">본문이 있는 공개 항목 최대 5개를 읽고 본인 AI 키로 정리합니다. 로그인 피드·NewsBlur 계정은 연결하지 않습니다.</p><button disabled={collecting || busy} className="rounded-lg bg-rose-600 px-4 py-2 text-sm font-bold text-white disabled:opacity-50">{collecting ? "피드 수집 중…" : "피드 글감 수집"}</button></form>}
        {activeTab === "memo" && (
          <form onSubmit={handleCollectMemo} className="mt-4 space-y-3">
            <label className="block text-sm font-semibold" htmlFor="member-memo">아이디어 메모·초안·강의 노트</label>
            <textarea id="member-memo" rows={8} maxLength={MAX_MEMO} value={memoInput} onChange={event => setMemoInput(event.target.value)} placeholder="쓰고 싶은 내용, 직접 겪은 일, 정리해 둔 자료를 자유롭게 적어 주세요." className="w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm"/>
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-neutral-500">
              <label className="cursor-pointer rounded-lg bg-neutral-100 px-3 py-1.5 font-semibold text-neutral-700 hover:bg-neutral-200">
                📄 텍스트 파일 불러오기(.txt·.md)
                <input type="file" accept=".txt,.md,.markdown,.text,text/plain,text/markdown" onChange={handleMemoFile} className="hidden"/>
              </label>
              <span>{memoInput.length.toLocaleString()} / {MAX_MEMO.toLocaleString()}자</span>
            </div>
            <p className="text-xs text-neutral-500">본인 AI 키로 메모를 글감 후보 최대 4개로 정리합니다. 이 글감으로 글을 쓰면 메모 원문이 사실 근거로 들어가, 메모에 없는 내용을 지어내면 검수에서 표시됩니다. 파일은 이 브라우저에서 글자만 읽고 서버에 올리지 않습니다.</p>
            <button disabled={collecting || busy || memoInput.trim().length < MIN_MEMO} className="rounded-lg bg-rose-600 px-4 py-2 text-sm font-bold text-white disabled:opacity-50">{collecting ? "글감 만드는 중…" : "메모로 글감 만들기"}</button>
          </form>
        )}

        {activeTab === "url" && (
          <form onSubmit={handleCollectUrl} className="mt-4 space-y-3">
            <p className="text-xs text-neutral-600 leading-relaxed">
              기사 1건의 주소를 넣으면 해당 기사를, 목록 페이지(예: 네이버 뉴스 섹션, IT 포털)를 넣으면 상위 기사 중
              무작위로 선별하여 네이버 블로그에 최적화된 글감 후보로 재가공합니다.
              {collectCategory && (
                <span className="font-bold text-indigo-600 ml-1">
                  (선택된 &quot;{collectCategory}&quot; 카테고리로 등록됩니다)
                </span>
              )}
            </p>
            <div className="flex flex-col sm:flex-row gap-2">
              <input
                type="url"
                value={urlInput}
                onChange={(e) => setUrlInput(e.target.value)}
                placeholder="https://news.naver.com/section/105 또는 기사 전체 URL"
                className="flex-1 rounded-xl border border-neutral-300 bg-white px-3.5 py-2.5 text-sm text-neutral-900 placeholder:text-neutral-400 focus:border-neutral-900 focus:outline-none"
              />
              <button
                type="submit"
                disabled={collecting || !urlInput.trim()}
                className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl bg-neutral-900 px-5 py-2.5 text-sm font-bold text-white hover:bg-neutral-800 disabled:opacity-50 disabled:cursor-not-allowed transition-all"
              >
                <Flame size={16} />
                {collecting ? "분석 및 글감 생성 중..." : "글감 수집"}
              </button>
            </div>
            <div className="rounded-xl border border-neutral-200 bg-neutral-50 p-3">
              <p className="text-xs font-semibold text-neutral-700">주소 없이 네이버 랭킹에서 바로 가져오기</p>
              <p className="mt-0.5 text-[11px] text-neutral-500">
                지금 많이 읽히는 상위 기사 5건의 내용으로 홈판형 글감을 만듭니다. 기사 사진은 가져오지 않습니다.
              </p>
              <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-3">
                {([
                  ["entertainment", "연예 많이 본 뉴스", "🎬"],
                  ["sports", "스포츠 인기 뉴스", "⚽"],
                  ["economy", "경제 최신 뉴스", "📈"],
                ] as const).map(([kind, label, icon]) => (
                  <button
                    key={kind}
                    type="button"
                    disabled={collecting}
                    onClick={() => handleCollectRanking(kind, label)}
                    className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-neutral-300 bg-white px-3 py-2 text-xs font-bold text-neutral-800 hover:border-neutral-900 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    <span aria-hidden>{icon}</span>
                    {label}
                    {rankingHealth[kind] && (
                      <span
                        title={rankingHealth[kind].ok ? "랭킹 정상" : `점검 필요: ${rankingHealth[kind].error || "불러오지 못함"} — URL 수집을 이용해 주세요`}
                        aria-label={rankingHealth[kind].ok ? "랭킹 정상" : "랭킹 점검 필요"}
                        className={`ml-1 inline-block h-2 w-2 rounded-full ${rankingHealth[kind].ok ? "bg-emerald-500" : "bg-rose-500"}`}
                      />
                    )}
                  </button>
                ))}
              </div>
            </div>
            <p className="text-[11px] text-neutral-500">
              ※ SSRF 안전 필터링이 적용되어 공개 웹 페이지만 수집 가능하며, 본인 등록 OpenAI / Gemini / Claude 키가 활용됩니다.
            </p>
          </form>
        )}

        {/* 탭 2: Perplexity 화제 검색 */}
        {activeTab === "perplexity" && (
          <form onSubmit={handleCollectPerplexity} className="mt-4 space-y-3">
            <p className="text-xs text-neutral-600 leading-relaxed">
              {perplexityMode === "sonar"
                ? "시드 키워드나 관심 주제를 입력하면, Perplexity AI가 최근 72시간 이내 한국어권에서 대중의 클릭이 폭발한 핫이슈와 핵심 팩트를 실시간 웹 검색으로 요약한 뒤, 블로그 글감 후보 4건으로 즉시 기획합니다."
                : "시드 키워드나 관심 주제를 입력하면 선택한 방식으로 자료를 모아 블로그 글감 후보를 최대 4건 기획합니다."}
              {collectCategory && (
                <span className="font-bold text-indigo-600 ml-1">
                  (선택된 &quot;{collectCategory}&quot; 카테고리로 등록됩니다)
                </span>
              )}
            </p>
            <div className="flex flex-col sm:flex-row gap-2">
              <input
                type="text"
                value={topicInput}
                onChange={(e) => setTopicInput(e.target.value)}
                placeholder="예: 2026 청년 복지 지원금 정책, 봄 환절기 보습 꿀템, AI 직무 자동화 트렌드"
                className="flex-1 rounded-xl border border-neutral-300 bg-white px-3.5 py-2.5 text-sm text-neutral-900 placeholder:text-neutral-400 focus:border-neutral-900 focus:outline-none"
              />
              <button
                type="submit"
                disabled={collecting || !topicInput.trim() || !perplexityMember}
                className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl bg-neutral-900 px-5 py-2.5 text-sm font-bold text-white hover:bg-neutral-800 disabled:opacity-50 disabled:cursor-not-allowed transition-all"
              >
                <Sparkles size={16} />
                {collecting ? "실시간 검색 및 기획 중..." : perplexityMode === "sonar" ? "72h 화제 검색" : "화제 검색"}
              </button>
            </div>
            <p className="text-[11px] text-neutral-500">
              ※ [API키등록·플랫폼연동] 메뉴에 Perplexity API 키(pplx-...)가 연동되어 있어야 합니다.
            </p>
            {perplexityModeLabel && (
              <p className="text-xs text-neutral-600">
                검색 방식: {perplexityModeLabel} ·{" "}
                <Link href="/settings" onClick={savePerplexityDraft} className="font-semibold underline">설정에서 변경</Link>
              </p>
            )}
          </form>
        )}

        {/* 탭 3: 유튜브 쇼츠 떡상 분석 */}
        {activeTab === "shorts" && (
          <div className="mt-4 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-neutral-600">
              <p>
                검색어를 입력하여 최근 조회수가 폭발한 쇼츠를 발굴하고, 대박 훅(Hook)과 시청자 공감 포인트를 분석해
                네이버 블로그 포스팅으로 재가공합니다.
              </p>
              {collectCategory && (
                <span className="font-bold text-indigo-600 shrink-0">
                  📁 수집 시 &quot;{collectCategory}&quot; 카테고리로 등록
                </span>
              )}
            </div>

            {/* 검색 폼 */}
            <form onSubmit={handleSearchShorts} className="grid grid-cols-1 sm:grid-cols-4 gap-2">
              <input
                type="text"
                value={shortsQuery}
                onChange={(e) => setShortsQuery(e.target.value)}
                placeholder="검색어 (예: 살림 꿀팁, 청소 노하우, 재테크)"
                className="sm:col-span-2 rounded-xl border border-neutral-300 bg-white px-3.5 py-2.5 text-sm text-neutral-900 placeholder:text-neutral-400 focus:border-neutral-900 focus:outline-none"
              />
              <select
                value={shortsOrder}
                onChange={(e) => setShortsOrder(e.target.value as ShortsOrder)}
                className="rounded-xl border border-neutral-300 bg-white px-3 py-2.5 text-sm text-neutral-800"
              >
                <option value="viewCount">조회수 높은 순</option>
                <option value="relevance">정확도 관련도 순</option>
                <option value="date">최신 등록 순</option>
              </select>
              <button
                type="submit"
                disabled={searchingShorts || !shortsQuery.trim()}
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-neutral-900 px-4 py-2.5 text-sm font-bold text-white hover:bg-neutral-800 disabled:opacity-50 disabled:cursor-not-allowed transition-all"
              >
                <Search size={15} />
                {searchingShorts ? "검색 중..." : "쇼츠 검색"}
              </button>
            </form>

            {/* 검색 결과 표시 */}
            {shortsList.length > 0 && (
              <div className="mt-4 border-t border-neutral-200 pt-4">
                <div className="flex items-center justify-between mb-3">
                  <h3 className="text-sm font-bold text-neutral-800">
                    쇼츠 검색 결과 <span className="text-emerald-600 font-semibold">({filteredShorts.length}건)</span>
                  </h3>
                  <span className="text-xs text-neutral-400">떡상 점수 및 배지 기준 정렬</span>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-3 max-h-[420px] overflow-y-auto pr-1">
                  {filteredShorts.map((video) => {
                    const isAnalyzing = analyzingShortId === video.id;
                    return (
                      <div
                        key={video.id}
                        className="flex gap-3 rounded-xl border border-neutral-200 bg-neutral-50/50 p-3 hover:bg-white hover:shadow-sm transition-all"
                      >
                        {/* 썸네일 */}
                        <div className="relative w-24 h-32 shrink-0 rounded-lg overflow-hidden bg-neutral-200">
                          {video.thumbnail && (
                            <img
                              src={video.thumbnail}
                              alt={video.title}
                              className="w-full h-full object-cover"
                            />
                          )}
                          <span
                            className={`absolute top-1 left-1 rounded px-1.5 py-0.5 text-[10px] font-bold ${
                              GRADE_TONE[video.grade] || "bg-neutral-800 text-white"
                            }`}
                          >
                            {video.grade}
                          </span>
                        </div>

                        {/* 영상 정보 */}
                        <div className="flex-1 min-w-0 flex flex-col justify-between">
                          <div>
                            <p className="text-xs font-bold text-neutral-900 line-clamp-2 leading-tight">
                              {video.title}
                            </p>
                            <p className="mt-1 text-[11px] text-neutral-500 truncate">
                              {video.channelName} • {video.publishedAt.slice(0, 10)}
                            </p>
                            <div className="mt-2 flex flex-wrap gap-1.5 text-[10px]">
                              <span className="rounded bg-neutral-200/70 px-1.5 py-0.5 font-medium text-neutral-700">
                                👁️ {formatNumber(video.views)}
                              </span>
                              <span className="rounded bg-neutral-200/70 px-1.5 py-0.5 font-medium text-neutral-700">
                                👥 {formatNumber(video.subs)}
                              </span>
                              {video.vsRatio && (
                                <span className="rounded bg-amber-100 text-amber-900 px-1.5 py-0.5 font-bold">
                                  {video.vsRatio.toFixed(1)}배 터짐
                                </span>
                              )}
                            </div>
                          </div>

                          <div className="mt-2.5 flex items-center gap-2">
                            <a
                              href={`https://www.youtube.com/shorts/${video.id}`}
                              target="_blank"
                              rel="noreferrer"
                              className="text-[11px] text-neutral-500 hover:text-neutral-900 inline-flex items-center gap-0.5"
                            >
                              <Play size={10} />
                              보기
                            </a>
                            <button
                              type="button"
                              onClick={() => handleAnalyzeShort(video)}
                              disabled={isAnalyzing}
                              className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1.5 text-xs font-bold text-white hover:bg-emerald-700 disabled:opacity-50 disabled:cursor-not-allowed transition-all"
                            >
                              <Sparkles size={12} />
                              {isAnalyzing ? "분석 중..." : "글감 추출"}
                            </button>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        )}
      </section>

      {/* 5. 수집한 글감 목록 섹션 */}
      <section className="rounded-2xl border border-neutral-200 bg-white p-5 md:p-6 shadow-sm">
        {/* 상단 타이틀 및 상태 필터 */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-neutral-100">
          <div className="flex items-center gap-2">
            <h2 className="text-lg font-bold text-neutral-900">
              수집된 글감 보관함
            </h2>
            <span className="rounded-full bg-neutral-100 px-2.5 py-0.5 text-xs font-bold text-neutral-700">
              {visibleCandidates.length}건
            </span>
          </div>

          <div className="flex items-center gap-2">
            <Filter size={15} className="text-neutral-400" />
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="rounded-xl border border-neutral-300 bg-white px-3 py-1.5 text-xs font-semibold text-neutral-800 focus:border-neutral-900 focus:outline-none"
            >
              <option value="all">전체 상태 보기</option>
              <option value="ready">사용 가능만</option>
              <option value="used">사용 완료만</option>
              <option value="archived">🗄 보관함만 보기 ({archivedCount}건)</option>
              <option value="unarchived">일반 글감만 (보관 제외)</option>
            </select>
          </div>
        </div>

        {/* 카테고리 필터 탭 바 (ai-auto-blog 스타일) */}
        <div className="mt-3 flex flex-wrap items-center gap-1.5 pb-3 border-b border-neutral-100">
          <span className="text-xs font-bold text-neutral-500 mr-1 flex items-center gap-1">
            <Folder size={13} /> 분류 필터:
          </span>
          <button
            type="button"
            onClick={() => setCategoryFilter("all")}
            className={`rounded-xl px-3 py-1.5 text-xs font-bold transition-all ${
              categoryFilter === "all"
                ? "bg-neutral-900 text-white shadow-sm"
                : "bg-neutral-100 text-neutral-600 hover:bg-neutral-200"
            }`}
          >
            전체 ({candidates.length})
          </button>
          {categories.map((cat) => {
            const count = categoryCounts.counts[cat.name] || 0;
            const isActive = categoryFilter === cat.name;
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => setCategoryFilter(cat.name)}
                className={`rounded-xl px-3 py-1.5 text-xs font-bold transition-all ${
                  isActive
                    ? "bg-neutral-900 text-white shadow-sm"
                    : "bg-neutral-100 text-neutral-600 hover:bg-neutral-200"
                }`}
              >
                {cat.name} ({count})
              </button>
            );
          })}
          {categoryCounts.uncategorized > 0 && (
            <button
              type="button"
              onClick={() => setCategoryFilter("uncategorized")}
              className={`rounded-xl px-3 py-1.5 text-xs font-bold transition-all ${
                categoryFilter === "uncategorized"
                  ? "bg-amber-600 text-white shadow-sm"
                  : "bg-amber-50 text-amber-800 border border-amber-200 hover:bg-amber-100"
              }`}
            >
              미분류 ({categoryCounts.uncategorized})
            </button>
          )}
        </div>

        {/* 일괄 제어 바 (선택 삭제 + 선택 글감 카테고리 이동) */}
        {candidates.length > 0 && (
          <div className="mt-3.5 flex flex-wrap items-center justify-between gap-2.5 rounded-xl bg-neutral-50 p-3 text-xs text-neutral-700 border border-neutral-200">
            {/* 좌측: 체크박스 및 삭제 */}
            <div className="flex flex-wrap items-center gap-2">
              <label className="inline-flex items-center gap-1.5 font-semibold cursor-pointer">
                <input
                  type="checkbox"
                  className="h-4 w-4 accent-neutral-900 rounded"
                  checked={deletable.length > 0 && checkedDeletable.length === deletable.length}
                  disabled={busy || !deletable.length}
                  onChange={(e) =>
                    setCheckedIds(e.target.checked ? deletable.map((c) => c.id) : [])
                  }
                />
                일반 목록 전체 선택
              </label>
              <span className="text-neutral-300">|</span>
              <span className="text-neutral-600 font-medium">선택 {checkedIds.length}건</span>
              <button
                type="button"
                disabled={!checkedIds.length || busy}
                onClick={() => bulkDelete("selected")}
                className="inline-flex items-center gap-1 rounded-lg border border-rose-300 bg-white px-2.5 py-1 text-xs font-semibold text-rose-700 hover:bg-rose-50 disabled:opacity-40 disabled:cursor-not-allowed"
                title="보관된 글감은 자동 제외되고 보호됩니다"
              >
                <Trash2 size={12} />
                선택 삭제 (보관 보호)
              </button>
              <button
                type="button"
                disabled={!unarchivedCount || busy}
                onClick={() => bulkDelete("all_unarchived")}
                className="inline-flex items-center gap-1 rounded-lg bg-rose-600 px-2.5 py-1 text-xs font-bold text-white hover:bg-rose-700 disabled:opacity-40 disabled:cursor-not-allowed"
              >
                <Trash2 size={12} />
                보관 제외 전체 정리 ({unarchivedCount}건)
              </button>
            </div>

            {/* 우측: 선택한 글감 카테고리 일괄 이동 (핵심 기능) */}
            <div className="flex items-center gap-1.5 ml-auto">
              <ArrowRightLeft size={13} className="text-indigo-600" />
              <span className="font-bold text-neutral-700">카테고리 이동:</span>
              <select
                value={bulkMoveCategory}
                onChange={(e) => setBulkMoveCategory(e.target.value)}
                disabled={!checkedIds.length}
                className="rounded-lg border border-neutral-300 bg-white px-2.5 py-1 text-xs font-medium text-neutral-800 disabled:opacity-50"
              >
                <option value="">이동할 카테고리 선택</option>
                {categories.map((cat) => (
                  <option key={cat.id} value={cat.name}>
                    {cat.name}
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={handleBulkMoveCategory}
                disabled={!checkedIds.length || !bulkMoveCategory}
                className="inline-flex items-center gap-1 rounded-lg bg-indigo-600 px-2.5 py-1 text-xs font-bold text-white hover:bg-indigo-700 disabled:opacity-40 disabled:cursor-not-allowed transition-all shadow-sm"
              >
                선택 이동
              </button>
            </div>
          </div>
        )}

        {/* 글감 리스트 */}
        {visibleCandidates.length === 0 ? (
          <div className="mt-6 rounded-xl border border-dashed border-neutral-200 bg-neutral-50 p-8 text-center text-sm text-neutral-500">
            조건에 맞는 글감이 없습니다. 상단에서 URL이나 검색어로 새 글감을 수집하거나 필터를 조정해 보세요.
          </div>
        ) : (
          <div className="mt-4 space-y-3.5">
            {visibleCandidates.map((item) => {
              const statusCfg = STATUS_MAP[item.status] || STATUS_MAP.ready;
              const isLocked = item.status === "archived";

              return (
                <div
                  key={item.id}
                  className={`rounded-2xl border p-5 transition-all ${
                    item.status === "ready"
                      ? "border-neutral-200 bg-white shadow-sm hover:border-neutral-400"
                      : "border-neutral-200 bg-neutral-50/70"
                  }`}
                >
                  {/* 상단 뱃지 및 메타 정보 */}
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex flex-wrap items-center gap-2">
                      <label className="inline-flex items-center gap-1.5 cursor-pointer">
                        <input
                          type="checkbox"
                          className="h-4 w-4 accent-neutral-900 rounded"
                          checked={checkedIds.includes(item.id)}
                          disabled={busy}
                          onChange={() => toggleCheck(item.id)}
                        />
                      </label>
                      <span className="rounded-full bg-neutral-100 px-2.5 py-0.5 text-[11px] font-bold text-neutral-700">
                        {item.method === "perplexity"
                          ? "⚡ Perplexity 핫이슈"
                          : item.method === "shorts"
                          ? "🎬 유튜브 쇼츠"
                          : item.method === "memo"
                          ? "📝 내 메모"
                          : "🌐 웹 기사"}
                      </span>

                      {/* 카테고리 뱃지 & 원클릭 카테고리 변경 셀렉트 */}
                      <div className="inline-flex items-center gap-1 bg-emerald-50 text-emerald-900 border border-emerald-200 rounded-full px-2.5 py-0.5 text-[11px] font-semibold">
                        <span>📁 {item.category}</span>
                        <select
                          value=""
                          onChange={(e) => handleMoveSingleCandidate(item.id, e.target.value)}
                          className="bg-transparent text-[10px] text-emerald-700 font-bold border-l border-emerald-300 pl-1.5 ml-0.5 focus:outline-none cursor-pointer"
                          title="다른 카테고리로 변경"
                        >
                          <option value="" disabled>
                            변경 ▼
                          </option>
                          {categories.map((cat) => (
                            <option key={cat.id} value={cat.name}>
                              {cat.name}
                            </option>
                          ))}
                        </select>
                      </div>

                      {/* 사용 상태 뱃지 (ready: 사용 가능, used: 사용 완료) */}
                      <span
                        className={`rounded-full border px-2 py-0.5 text-[11px] font-bold ${
                          item.status === "used"
                            ? "bg-sky-50 text-sky-700 border-sky-200"
                            : "bg-emerald-50 text-emerald-700 border-emerald-200"
                        }`}
                      >
                        {item.status === "used" ? "사용 완료" : "사용 가능"}
                      </span>

                      {/* 보관 상태 뱃지 (보관 중일 때 독립적으로 표시) */}
                      {item.is_archived ? (
                        <span
                          className="inline-flex items-center gap-1 rounded-full border border-emerald-300 bg-emerald-50 px-2 py-0.5 text-[10px] font-bold text-emerald-800"
                          title="이 글감은 [보관] 상태로 자동 삭제 대상에서 영구 제외 및 보호됩니다."
                        >
                          <Archive size={10} />
                          <span>보관 (영구 보호)</span>
                        </span>
                      ) : (
                        (() => {
                          const left = retentionDaysLeft(item.created_at);
                          const isWarning = left <= 7;
                          return (
                            <span
                              className={`inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full border ${
                                isWarning
                                  ? "bg-rose-50 text-rose-700 border-rose-200"
                                  : "bg-amber-50 text-amber-800 border-amber-200"
                              }`}
                              title={`생성일시: ${new Date(item.created_at).toLocaleString("ko-KR")}\n자동삭제 예정: ${retentionDeleteAt(item.created_at).toLocaleDateString("ko-KR")}`}
                            >
                              <span>{left === 0 ? "오늘 자동삭제 예정" : `${left}일 후 자동삭제`}</span>
                            </span>
                          );
                        })()
                      )}

                      <span className="text-[11px] text-neutral-400">
                        {new Date(item.created_at).toLocaleDateString("ko-KR")}
                      </span>
                    </div>

                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => (editingId === item.id ? cancelEdit() : startEdit(item))}
                        className={`transition-colors p-1 rounded ${
                          editingId === item.id
                            ? "text-indigo-600 bg-indigo-50"
                            : "text-neutral-400 hover:text-indigo-600 hover:bg-neutral-100"
                        }`}
                        title={editingId === item.id ? "편집 취소" : "글감 제목·내용 수정"}
                      >
                        <PenLine size={14} />
                      </button>
                      <button
                        type="button"
                        onClick={() => deleteCandidate(item)}
                        className="text-neutral-400 hover:text-rose-600 hover:bg-neutral-100 transition-colors p-1 rounded"
                        title="글감 삭제"
                      >
                        <Trash2 size={15} />
                      </button>
                    </div>
                  </div>

                  {/* 제목 & 본문 (수정 모드 vs 일반 모드) */}
                  {editingId === item.id ? (
                    <div className="mt-3 space-y-2.5 rounded-xl border border-indigo-200 bg-indigo-50/40 p-3.5">
                      <div>
                        <label className="text-[11px] font-bold text-neutral-600">글감 제목</label>
                        <input
                          type="text"
                          value={editTitle}
                          onChange={(e) => setEditTitle(e.target.value)}
                          className="mt-1 w-full rounded-lg border border-neutral-300 bg-white px-3 py-1.5 text-sm font-bold text-neutral-900 focus:border-indigo-600 focus:outline-none"
                          placeholder="블로그 제목을 입력하세요"
                        />
                      </div>
                      <div>
                        <label className="text-[11px] font-bold text-neutral-600">본문 요약 및 배경 팩트</label>
                        <textarea
                          rows={3}
                          value={editContent}
                          onChange={(e) => setEditContent(e.target.value)}
                          className="mt-1 w-full rounded-lg border border-neutral-300 bg-white px-3 py-1.5 text-xs text-neutral-800 focus:border-indigo-600 focus:outline-none"
                          placeholder="본문 요약 및 전개 가이드를 입력하세요"
                        />
                      </div>
                      <div className="flex items-center justify-end gap-1.5 pt-1">
                        <button
                          type="button"
                          onClick={cancelEdit}
                          className="rounded-lg border border-neutral-300 bg-white px-2.5 py-1 text-xs font-semibold text-neutral-600 hover:bg-neutral-100"
                        >
                          취소
                        </button>
                        <button
                          type="button"
                          onClick={() => saveEdit(item.id)}
                          className="rounded-lg bg-indigo-600 px-3 py-1 text-xs font-bold text-white hover:bg-indigo-700 shadow-sm"
                        >
                          저장하기
                        </button>
                      </div>
                    </div>
                  ) : (
                    <>
                      {/* 제목 */}
                      <h3 className="mt-2.5 text-base font-bold text-neutral-900 leading-snug">
                        {item.title}
                      </h3>

                      {/* 공략 앵글 */}
                      {item.angle && (
                        <div className="mt-1.5 flex items-center gap-1.5 text-xs text-amber-900 bg-amber-50/70 px-2.5 py-1 rounded-lg border border-amber-200/50">
                          <TrendingUp size={13} className="text-amber-700 shrink-0" />
                          <span className="font-semibold">공략 앵글:</span>
                          <span className="text-amber-800">{item.angle}</span>
                        </div>
                      )}

                      {/* 요약 본문 */}
                      <p className="mt-2 text-sm leading-relaxed text-neutral-700 whitespace-pre-wrap">
                        {item.content}
                      </p>
                    </>
                  )}

                  {/* 키워드 태그 */}
                  {item.keywords && item.keywords.length > 0 && (
                    <div className="mt-2.5 flex flex-wrap gap-1.5">
                      {item.keywords.map((kw, idx) => (
                        <span
                          key={idx}
                          className="rounded-md bg-neutral-100 px-2 py-0.5 text-xs font-medium text-neutral-600"
                        >
                          #{kw}
                        </span>
                      ))}
                    </div>
                  )}

                  {/* 출처 */}
                  <div className="mt-2.5 flex items-center gap-1 text-xs text-neutral-400 truncate">
                    <span>출처:</span>
                    {item.source_input.startsWith("http") ? (
                      <a
                        href={item.source_input}
                        target="_blank"
                        rel="noreferrer"
                        className="text-sky-600 hover:underline inline-flex items-center gap-0.5 truncate"
                      >
                        <span className="truncate">{item.source_input}</span>
                        <ExternalLink size={11} className="shrink-0" />
                      </a>
                    ) : (
                      <span className="truncate">{item.source_input}</span>
                    )}
                  </div>

                  <SourceEvidence source={item.source} />

                  {/* 하단 액션 버튼 그룹 */}
                  <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-neutral-100 pt-3">
                    <div className="flex flex-wrap items-center gap-1.5">
                      {/* 1) 사용완료 상태 토글 (ready ↔ used, 파란색 바탕 계열) */}
                      {item.status === "used" ? (
                        <button
                          type="button"
                          onClick={() => toggleCandidateStatus(item.id)}
                          className="inline-flex items-center gap-1.5 rounded-lg border border-blue-300 bg-blue-50 px-3 py-1.5 text-xs font-bold text-blue-700 hover:bg-blue-100 transition-colors shadow-sm"
                          title="이 글감을 다시 사용 가능 상태로 복원합니다"
                        >
                          <RotateCcw size={13} className="text-blue-600" />
                          사용 가능으로 복원
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => toggleCandidateStatus(item.id)}
                          className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-bold text-white shadow-sm hover:bg-blue-700 transition-colors"
                          title="이 글감을 사용 완료(발행 완료) 상태로 표시합니다"
                        >
                          <CheckCircle2 size={13} className="text-white" />
                          사용 완료 표시
                        </button>
                      )}

                      {/* 2) 보관 상태 토글 (is_archived: 초록색 계열, 전체 삭제 보호용) */}
                      {item.is_archived ? (
                        <button
                          type="button"
                          onClick={() => toggleCandidateArchive(item.id)}
                          className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-300 bg-emerald-50 px-3 py-1.5 text-xs font-bold text-emerald-800 hover:bg-emerald-100 transition-colors shadow-sm"
                          title="보관을 해제하여 일반 상태로 되돌립니다"
                        >
                          <RotateCcw size={13} className="text-emerald-700" />
                          보관 해제
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => toggleCandidateArchive(item.id)}
                          className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-bold text-white shadow-sm hover:bg-emerald-700 transition-colors"
                          title="이 글감을 보관함에 보관합니다 (전체선택 삭제 대상에서 100% 제외 및 보호)"
                        >
                          <Archive size={13} className="text-white" />
                          보관
                        </button>
                      )}
                    </div>

                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => handleUseCandidate(item, "homefeed")}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-500 bg-emerald-50 px-4 py-2 text-xs font-bold text-emerald-800 hover:bg-emerald-100 transition-all"
                      >
                        🏠 홈판형으로 바로 쓰기
                      </button>
                      <button
                        type="button"
                        onClick={() => handleUseCandidate(item)}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-neutral-900 px-4 py-2 text-xs font-bold text-white shadow-sm hover:bg-neutral-800 transition-all"
                      >
                        <PenLine size={14} />
                        ✍️ 이 글감으로 블로그 글 생성
                        <ChevronRight size={13} />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* 카테고리 관리 모달 */}
      <CategoryManagementModal
        isOpen={isCategoryModalOpen}
        onClose={() => setIsCategoryModalOpen(false)}
        categories={categories}
        onUpdateCategories={persistCategories}
        onCategoryDeleted={handleCategoryDeleted}
      />
    </div>
  );
}
