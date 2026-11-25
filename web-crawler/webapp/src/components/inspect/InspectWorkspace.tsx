"use client";

// 「🔎 한 페이지 분석」 작업 화면 — 2026-10-21 병합 A로 Website Scraper(ghost-scraper ScraperWorkspace)를 옮김.
// 바뀐 점: 키를 브라우저로 받아 두던 설정 창·브라우저 저장(localStorage)·브라우저 직접 AI 호출을 없애고,
// AI 목록 정리는 서버(/api/inspect/ai)가 회원 본인 키로 처리한다. 모델은 웹 크롤링과 같은 목록에서 고른다.
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { AlertCircle, Database } from "lucide-react";
import { UrlInputSection } from "@/components/inspect/UrlInputSection";
import { ScraperTabs, type TabId } from "@/components/inspect/InspectTabs";
import { SectorModal } from "@/components/inspect/SectorModal";
import { KpiCard, KpiGrid } from "@/components/ui/KpiCard";
import { AI_MODEL_OPTIONS, AI_MODEL_PROVIDER_ORDER, AI_MODEL_PROVIDER_SHORT_LABELS, DEFAULT_MODEL_BY_PROVIDER, type AiModel } from "@/lib/ai/models";
import { EXPECTED_MEMBER_HEADER } from "@/lib/expectedMember";
import { clearInspectAiDrafts, saveInspectAiDraft, takeInspectAiDraft, type InspectAiDraft } from "@/lib/inspect/aiDraft";
import { useInspectMember } from "@/lib/inspect/useInspectMember";
import type { AiStructuredItem, CrawlResult, SelectedSector } from "@/lib/inspect/types";
import type { MemberTicket } from "@/lib/memberScreenGate";
import type { ApiKeyProvider } from "@/types/database.types";

const SETTINGS_ERRORS = new Set(["no_key", "auth", "forbidden", "balance", "tier", "tier_or_balance", "rate_limit", "model"]);
const MEMBER_ERRORS = new Set(["member_mismatch", "login_required"]);

type ConfirmedMember = {
  member: MemberTicket;
  isCurrent: (ticket: MemberTicket) => boolean;
  reject: (ticket: MemberTicket) => void;
};

export function InspectWorkspace({ userId }: { userId: string }) {
  const { member, checked, isCurrent } = useInspectMember(userId);
  const [rejected, reject] = useState<MemberTicket | null>(null);
  const verified = member !== null && isCurrent(member);
  const mismatch = checked && (!verified || rejected === member);

  useEffect(() => {
    if (mismatch) clearInspectAiDrafts();
  }, [mismatch]);

  if (!member || !verified || mismatch) {
    return <p role="status" className="text-sm text-mx-muted">
      {mismatch ? "로그인한 계정이 바뀌었습니다. 페이지를 새로고침해 주세요." : "계정을 확인하는 중입니다."}
    </p>;
  }
  return <InspectProviderLoader key={member.gen} member={member} isCurrent={isCurrent} reject={reject} />;
}

function InspectProviderLoader({ member, isCurrent, reject }: ConfirmedMember) {
  const [loaded, setLoaded] = useState<{ providers: ApiKeyProvider[]; draft: InspectAiDraft | null } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [retry, setRetry] = useState(0);

  useEffect(() => {
    if (!isCurrent(member)) return;
    const controller = new AbortController();
    const current = () => !controller.signal.aborted && isCurrent(member);
    const load = async () => {
      try {
        const response = await fetch("/api/inspect/ai", {
          cache: "no-store", headers: { [EXPECTED_MEMBER_HEADER]: member.owner }, signal: controller.signal,
        });
        const data = await response.json();
        if (!current()) return;
        if (MEMBER_ERRORS.has(data.code)) {
          reject(member);
          return;
        }
        if (!response.ok || !Array.isArray(data.providers)) {
          setError(data.error || "AI 키 등록 상태를 확인하지 못했습니다.");
          return;
        }
        const providers = AI_MODEL_PROVIDER_ORDER.filter((provider) => data.providers.includes(provider));
        setLoaded({ providers, draft: takeInspectAiDraft(member.owner, Date.now()) });
      } catch {
        if (current()) setError("AI 키 등록 상태를 확인하지 못했습니다.");
      }
    };
    void load();
    return () => controller.abort();
  }, [member, isCurrent, reject, retry]);

  if (loaded) return <InspectScreen {...loaded} member={member} isCurrent={isCurrent} reject={reject} />;
  return <p role="status" className="text-sm text-mx-muted">
    {error || "AI 키 등록 상태를 확인하는 중입니다."}
    {error && <>{" "}<button type="button" className="underline" onClick={() => { setError(null); setRetry((value) => value + 1); }}>다시 확인</button></>}
  </p>;
}

function InspectScreen({ providers, draft, member, isCurrent, reject }: ConfirmedMember & {
  providers: ApiKeyProvider[];
  draft: InspectAiDraft | null;
}) {
  const available = AI_MODEL_PROVIDER_ORDER.filter((p) => providers.includes(p));
  const [model, setModel] = useState<AiModel | "">(draft?.model || (available.length ? DEFAULT_MODEL_BY_PROVIDER[available[0]] : ""));
  const [url, setUrl] = useState(draft?.url ?? "");
  const [crawlResult, setCrawlResult] = useState<CrawlResult | null>(null);
  const [aiItems, setAiItems] = useState<AiStructuredItem[] | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [isAiLoading, setIsAiLoading] = useState(false);
  const [error, setError] = useState<{ message: string; settings?: boolean } | null>(null);
  const [activeTab, setActiveTab] = useState<TabId>("overview");
  const [isSectorModalOpen, setIsSectorModalOpen] = useState(false);
  const [restored, setRestored] = useState(draft !== null);
  const crawlRequest = useRef<AbortController | null>(null);
  const aiRequest = useRef<AbortController | null>(null);
  const modelOption = AI_MODEL_OPTIONS.find((option) => option.value === model);
  const modelReady = modelOption && available.includes(modelOption.provider);

  useEffect(() => () => {
    crawlRequest.current?.abort();
    aiRequest.current?.abort();
  }, []);

  const saveForSettings = () => {
    if (isCurrent(member)) saveInspectAiDraft(member.owner, { url, model }, Date.now());
  };

  const handleStartCrawl = async (targetOverride?: string) => {
    if (!isCurrent(member) || crawlRequest.current) return;
    const target = (targetOverride || url).trim();
    if (!target) { setError({ message: "분석할 페이지 주소를 넣어 주세요." }); return; }
    const controller = new AbortController();
    crawlRequest.current = controller;
    const current = () => !controller.signal.aborted && isCurrent(member);
    setIsLoading(true); setError(null); setRestored(false);
    try {
      const res = await fetch("/api/inspect", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ url: target }), signal: controller.signal });
      const data = await res.json();
      if (!current()) return;
      if (!res.ok) throw new Error(data.error || "페이지를 분석하지 못했습니다.");
      setCrawlResult(data); setAiItems(null); setActiveTab("overview");
    } catch (err) {
      if (current()) setError({ message: err instanceof Error ? err.message : "페이지 분석 중 오류가 발생했습니다." });
    } finally {
      crawlRequest.current = null;
      if (current()) setIsLoading(false);
    }
  };

  const handleRunAiAnalysis = async (customHtml?: string) => {
    if (!isCurrent(member) || aiRequest.current) return;
    const html = customHtml || crawlResult?.cleanedHtml;
    if (!html) { setError({ message: "먼저 페이지를 분석하거나 화면에서 영역을 골라 주세요." }); return; }
    if (!modelReady) {
      setError({ message: "AI 목록 정리를 하려면 설정에서 선택한 AI의 본인 키를 먼저 등록해 주세요.", settings: true });
      return;
    }
    const controller = new AbortController();
    aiRequest.current = controller;
    const current = () => !controller.signal.aborted && isCurrent(member);
    setIsAiLoading(true); setError(null); setRestored(false);
    try {
      const res = await fetch("/api/inspect/ai", {
        method: "POST",
        headers: { "Content-Type": "application/json", [EXPECTED_MEMBER_HEADER]: member.owner },
        body: JSON.stringify({ url: crawlResult?.metadata.url || url, html, model }),
        signal: controller.signal,
      });
      const data = await res.json();
      if (!current()) return;
      if (MEMBER_ERRORS.has(data.code)) { reject(member); return; }
      if (!res.ok) { setError({ message: data.error || "AI 분석에 실패했습니다.", settings: SETTINGS_ERRORS.has(data.code) }); return; }
      setAiItems(data.items); setActiveTab("aiResult");
    } catch {
      if (current()) setError({ message: "AI 분석 중 오류가 발생했습니다. 다시 시도해 주세요." });
    } finally {
      aiRequest.current = null;
      if (current()) setIsAiLoading(false);
    }
  };

  const handleSelectSectorForAi = (sector: SelectedSector) => {
    setIsSectorModalOpen(false);
    void handleRunAiAnalysis(sector.html);
  };

  return (
    <div className="space-y-6">
      {error && (
        <div className="flex items-start gap-3 rounded-2xl border border-mx-danger bg-[#4c0519]/40 p-4 text-sm text-[#fecdd3]">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-mx-danger" />
          <div className="flex-1" role="status">
            <p className="font-bold">안내 및 오류</p><p className="mt-0.5 leading-relaxed">{error.message}</p>
            {error.settings && <Link href="/settings" onClick={saveForSettings} className="underline">설정에서 AI 키 확인하기</Link>}
          </div>
          <button type="button" onClick={() => setError(null)} className="min-h-[36px] px-2 text-xs font-bold text-[#fda4af] hover:text-white">닫기</button>
        </div>
      )}

      <div className="mx-card flex flex-wrap items-end gap-3 p-4">
        <label className="text-xs text-mx-muted">
          AI 목록 정리에 쓸 모델(본인 키)
          {available.length ? (
            <select value={model} onChange={(e) => setModel(e.target.value as AiModel)} className="mt-1 block min-w-[260px] rounded-lg border border-mx-border bg-mx-raised px-3 py-2 text-sm text-mx-text">
              {modelOption && !modelReady && <option value={modelOption.value} disabled>{modelOption.label} (키 미등록)</option>}
              {available.map((p) => (
                <optgroup key={p} label={AI_MODEL_PROVIDER_SHORT_LABELS[p]}>
                  {AI_MODEL_OPTIONS.filter((m) => m.provider === p).map((m) => <option key={m.value} value={m.value}>{m.label}</option>)}
                </optgroup>
              ))}
            </select>
          ) : (
            <span className="mt-1 block text-sm text-mx-accent">등록된 AI 키가 없습니다. <Link href="/settings" onClick={saveForSettings} className="underline">설정에서 등록</Link> (페이지 분석·영역 선택은 키 없이 됩니다)</span>
          )}
        </label>
        {available.length > 0 && <Link href="/settings" onClick={saveForSettings} className="text-xs text-mx-muted underline">설정에서 AI 키 관리</Link>}
      </div>

      {restored && <p role="status" className="text-sm text-mx-muted">분석 설정을 복원했습니다. 페이지를 다시 분석하거나 영역을 선택해 주세요.</p>}
      <UrlInputSection url={url} onChangeUrl={setUrl} onStartCrawl={() => void handleStartCrawl()} onOpenSectorModal={() => {
        if (!isCurrent(member)) return;
        if (!url.trim()) { setError({ message: "영역을 고를 페이지 주소를 먼저 넣어 주세요." }); return; }
        setRestored(false);
        setIsSectorModalOpen(true);
      }} isLoading={isLoading} />

      {crawlResult && (
        <KpiGrid>
          <KpiCard icon="📝" label="감지된 글목록" value={crawlResult.stats.listItemsCount} hint="반복 목록 후보" />
          <KpiCard icon="🔗" label="링크" value={crawlResult.stats.linksCount} tone="green" />
          <KpiCard icon="🖼️" label="이미지" value={crawlResult.stats.imagesCount} tone="amber" />
          <KpiCard icon="🤖" label="AI 정리 항목" value={aiItems ? aiItems.length : "—"} hint={aiItems ? "AI 분석 완료" : `표 ${crawlResult.stats.tablesCount}개 · ${crawlResult.stats.payloadSizeKb} KB`} tone="muted" />
        </KpiGrid>
      )}

      {crawlResult ? (
        <ScraperTabs activeTab={activeTab} onChangeTab={setActiveTab} crawlResult={crawlResult} aiItems={aiItems} onRunAiAnalysis={() => void handleRunAiAnalysis()} isAiLoading={isAiLoading} />
      ) : (
        <div className="space-y-3 rounded-2xl border border-dashed border-mx-border bg-mx-surface p-8 py-16 text-center">
          <Database className="mx-auto h-10 w-10 text-mx-muted" />
          <h3 className="text-sm font-bold text-mx-text">아직 분석한 페이지가 없습니다</h3>
          <p className="mx-auto max-w-md text-sm leading-relaxed text-mx-muted">
            위 입력창에 페이지 주소를 넣고 분석을 시작하거나, 화면에서 원하는 영역을 직접 눌러 그 부분만 가져오세요.
            여러 페이지를 한꺼번에 모으려면 <Link href="/jobs/new" className="underline">새 작업 만들기</Link>를 쓰세요.
          </p>
        </div>
      )}

      <SectorModal isOpen={isSectorModalOpen} onClose={() => setIsSectorModalOpen(false)} targetUrl={url} onSelectSectorForAi={handleSelectSectorForAi} onNavigateUrl={(newUrl) => { setUrl(newUrl); void handleStartCrawl(newUrl); }} />
    </div>
  );
}
