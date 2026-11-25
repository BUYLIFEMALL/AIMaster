"use client";

import Link from "next/link";
import { useActionState, useEffect, useState } from "react";
import { Input } from "@/components/ui/Input";
import {
  collectFromHttpAction,
  collectFromRssAction,
  collectFromPerplexityAction,
  type CollectState,
} from "@/lib/actions/candidates";
import {
  saveNewsblurAccountAction,
  deleteNewsblurAccountAction,
  type SaveNewsblurAccountState,
} from "@/lib/actions/newsblurAccount";
import type { NewsblurFeedSummary } from "@/lib/ai/collector";
import { EXPECTED_MEMBER_HEADER } from "@/lib/expectedMember";
import type { MemberTicket } from "@/lib/memberScreenGate";
import { clearPerplexityDrafts, savePerplexityDraft, takePerplexityDraft } from "@/lib/perplexityCollectDraft";
import { AlertCircle, Globe, Key, Layers, Rss, Sparkles } from "lucide-react";

type Method = "http" | "rss" | "perplexity";

const METHOD_LABELS: Record<Method, { label: string; icon: React.ReactNode }> = {
  http: { label: "HTTP (URL 지정)", icon: <Globe className="w-3.5 h-3.5" /> },
  rss: { label: "RSS (NewsBlur 구독 피드)", icon: <Rss className="w-3.5 h-3.5" /> },
  perplexity: { label: "Perplexity (트렌드 검색)", icon: <Sparkles className="w-3.5 h-3.5" /> },
};

const initialCollectState: CollectState = {};
const initialSaveState: SaveNewsblurAccountState = {};

interface MemberBoundary {
  member: MemberTicket;
  isCurrent: (member: MemberTicket) => boolean;
  reject: (member: MemberTicket) => void;
}

interface CandidateCollectorProps extends MemberBoundary {
  missingProviders: ("openai" | "perplexity")[];
  newsblurConnected: boolean;
  newsblurUsername: string | null;
  newsblurFeeds: NewsblurFeedSummary[];
  newsblurError: string | null;
}

export function CandidateCollector({
  member,
  isCurrent,
  reject,
  missingProviders,
  newsblurConnected,
  newsblurUsername,
  newsblurFeeds,
  newsblurError,
}: CandidateCollectorProps) {
  const [method, setMethod] = useState<Method>("http");
  const [topic, setTopic] = useState("");

  useEffect(() => {
    let live = true;
    queueMicrotask(() => {
      if (!live || !isCurrent(member)) return;
      const draft = takePerplexityDraft(member.owner);
      if (draft !== null) {
        setTopic(draft);
        setMethod("perplexity");
      }
    });
    return () => { live = false; };
  }, [member, isCurrent]);

  function openSettings() {
    if (method === "perplexity" && isCurrent(member)) savePerplexityDraft(member.owner, topic);
  }

  return (
    <>
      {missingProviders.length > 0 && (
        <div className="mb-6 rounded-2xl border border-amber-500/40 bg-amber-950/30 p-4.5 text-xs text-amber-200/90 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-lg">
          <div className="flex items-start gap-3">
            <AlertCircle className="w-5 h-5 text-amber-400 shrink-0 mt-0.5" />
            <div>
              <p className="font-bold text-white text-sm mb-0.5">필수 API 키 등록 필요</p>
              <p className="text-slate-300">
                {missingProviders.map((provider) => provider === "openai" ? "OpenAI" : "Perplexity").join(", ")} 키를 설정에 등록해 주세요.
              </p>
            </div>
          </div>
          <Link href="/settings" onClick={openSettings} className="btn-3d-amber px-4 py-2 text-xs font-black shrink-0 self-start sm:self-auto">
            <Key className="w-3.5 h-3.5 text-zinc-900" />
            <span>API 키 설정하기</span>
          </Link>
        </div>
      )}
      <div className="rounded-2xl border border-[#202945] bg-[#131822] p-5 shadow-xl">
        <div className="mb-4 flex items-center gap-2 text-white font-black text-base">
          <Layers className="w-5 h-5 text-rose-400" />
          <span>신규 쇼츠 주제 수집 및 생성</span>
        </div>
        <div className="rounded-2xl border border-[#202945] bg-[#161c33] p-5 shadow-lg">
          <div className="mb-5 flex flex-wrap gap-2 border-b border-[#202945] pb-3">
            {(Object.keys(METHOD_LABELS) as Method[]).map((m) => {
              const item = METHOD_LABELS[m];
              const isSelected = method === m;
              return (
                <button
                  key={m}
                  type="button"
                  onClick={() => setMethod(m)}
                  className={isSelected
                    ? "btn-3d-rec px-4 py-2 text-xs font-black shadow-md"
                    : "rounded-xl border border-[#202945] bg-[#13182c] px-3.5 py-2 text-xs font-bold text-slate-400 hover:bg-[#1a223f] hover:text-white transition-all flex items-center gap-2"
                  }
                >
                  {item.icon}
                  {item.label}
                </button>
              );
            })}
          </div>

          {method === "http" && <HttpForm />}
          {method === "rss" && (
            <NewsblurForm
              key={newsblurUsername}
              connected={newsblurConnected}
              username={newsblurUsername}
              feeds={newsblurFeeds}
              loadError={newsblurError}
            />
          )}
          {method === "perplexity" && (
            <PerplexityForm
              member={member} isCurrent={isCurrent} reject={reject}
              topic={topic} setTopic={setTopic} openSettings={openSettings}
            />
          )}
        </div>
      </div>
    </>
  );
}

function ResultMessage({ state }: { state: CollectState }) {
  if (state.error) return <p className="mt-3 text-xs text-rose-400 bg-rose-950/40 border border-rose-800/40 p-2.5 rounded-lg">{state.error}</p>;
  if (state.success) return <p className="mt-3 text-xs text-emerald-400 bg-emerald-950/40 border border-emerald-800/40 p-2.5 rounded-lg">🎉 쇼츠 주제 {state.count}건을 성공적으로 수집했습니다!</p>;
  return null;
}

function HttpForm() {
  const [state, formAction, isPending] = useActionState(collectFromHttpAction, initialCollectState);

  return (
    <form action={formAction} className="space-y-4">
      <div>
        <label className="mb-1.5 block text-xs font-bold text-white">대상 웹페이지 URL</label>
        <Input 
          name="url" 
          type="url" 
          required 
          placeholder="https://example.com/article/123" 
          className="bg-[#0f1325]! border-[#202945]! text-white! placeholder:text-slate-500 focus:border-rose-500!"
        />
        <p className="mt-1.5 text-xs text-slate-400">
          특정 뉴스/블로그 본문 URL이면 해당 글로 1건, 카테고리/목록 URL이면 주요 글을 선별해 최대 5건의 쇼츠 주제를 동시 생성합니다.
        </p>
      </div>
      <button 
        type="submit" 
        disabled={isPending}
        className="btn-3d-rec px-5 py-2.5 text-xs font-black shadow-lg"
      >
        {isPending ? "주제 수집 및 스크립트 기획 중..." : "이 웹페이지로 쇼츠 주제 생성"}
      </button>
      <ResultMessage state={state} />
    </form>
  );
}

function NewsblurForm({
  connected,
  username,
  feeds,
  loadError,
}: {
  connected: boolean;
  username: string | null;
  feeds: NewsblurFeedSummary[];
  loadError: string | null;
}) {
  const [state, formAction, isPending] = useActionState(collectFromRssAction, initialCollectState);
  const [saveState, saveAction, isSaving] = useActionState(saveNewsblurAccountAction, initialSaveState);
  const [selectedFeed, setSelectedFeed] = useState<NewsblurFeedSummary | null>(feeds[0] ?? null);

  if (!connected) {
    return (
      <div className="space-y-4">
        <p className="text-xs text-slate-300">
          NewsBlur(newsblur.com) 계정을 연결하면 구독 중인 RSS 피드 목록을 실시간으로 가져와 쇼츠 아이디어를 추출합니다.
        </p>
        <form action={saveAction} className="space-y-3">
          <div>
            <label className="mb-1 block text-xs font-bold text-white">NewsBlur 아이디</label>
            <Input name="username" required autoComplete="off" className="bg-[#0f1325]! border-[#202945]! text-white!" />
          </div>
          <div>
            <label className="mb-1 block text-xs font-bold text-white">NewsBlur 비밀번호</label>
            <Input name="password" type="password" required autoComplete="off" className="bg-[#0f1325]! border-[#202945]! text-white!" />
          </div>
          <button type="submit" disabled={isSaving} className="btn-3d-rec px-4 py-2 text-xs font-bold">
            {isSaving ? "계정 연결 확인 중..." : "NewsBlur 계정 연동하기"}
          </button>
          {saveState.error && <p className="text-xs text-rose-400">{saveState.error}</p>}
        </form>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between rounded-xl border border-[#202945] bg-[#0f1325] p-3 text-xs">
        <span className="text-white font-medium">NewsBlur 연결 계정: <b className="text-rose-400 font-bold">{username}</b></span>
        <form action={deleteNewsblurAccountAction}>
          <button type="submit" className="text-xs text-rose-400 hover:underline font-bold">
            연결 해제
          </button>
        </form>
      </div>

      {loadError && <p className="text-xs text-rose-400">{loadError}</p>}

      {!loadError && feeds.length === 0 && (
        <p className="text-xs text-slate-400">구독 중인 RSS 피드가 없습니다.</p>
      )}

      {feeds.length > 0 && (
        <form action={formAction} className="space-y-3">
          <div>
            <label className="mb-1 block text-xs font-bold text-white">구독 피드 선택</label>
            <select
              className="w-full rounded-xl border border-[#202945] bg-[#0f1325] px-3 py-2 text-xs text-white outline-none focus:border-rose-500"
              value={selectedFeed?.id ?? ""}
              onChange={(e) => setSelectedFeed(feeds.find((f) => f.id === e.target.value) ?? null)}
            >
              {feeds.map((f) => (
                <option key={f.id} value={f.id} className="bg-[#13182c] text-white">
                  {f.title}
                </option>
              ))}
            </select>
          </div>
          <input type="hidden" name="feedId" value={selectedFeed?.id ?? ""} />
          <input type="hidden" name="feedTitle" value={selectedFeed?.title ?? ""} />
          <button type="submit" disabled={isPending || !selectedFeed} className="btn-3d-rec px-4 py-2 text-xs font-bold">
            {isPending ? "피드 글 분석 중..." : "선택한 RSS 피드로 쇼츠 주제 생성"}
          </button>
          <ResultMessage state={state} />
        </form>
      )}
    </div>
  );
}

function PerplexityForm({ member, isCurrent, reject, topic, setTopic, openSettings }: MemberBoundary & {
  topic: string;
  setTopic: (topic: string) => void;
  openSettings: () => void;
}) {
  const [state, formAction, isPending] = useActionState(async (previous: CollectState, data: FormData) => {
    if (!isCurrent(member)) return initialCollectState;
    data.set(EXPECTED_MEMBER_HEADER, member.owner);
    const result = await collectFromPerplexityAction(previous, data);
    if (!isCurrent(member)) return initialCollectState;
    if (result.code === "member_mismatch") {
      reject(member);
      return initialCollectState;
    }
    if (result.success) clearPerplexityDrafts();
    return result;
  }, initialCollectState);

  return (
    <form action={formAction} className="space-y-4">
      <div>
        <label htmlFor="perplexity-topic" className="mb-1.5 block text-xs font-bold text-white">트렌드 시드 키워드</label>
        <Input 
          id="perplexity-topic"
          name="topic" 
          value={topic}
          onChange={(event) => setTopic(event.target.value)}
          required 
          placeholder="예: 2026 AI 자동화 트렌드, 직장인 부업 숏폼 팁" 
          className="bg-[#0f1325]! border-[#202945]! text-white! placeholder:text-slate-500 focus:border-rose-500!"
        />
        <p className="mt-1.5 text-xs text-slate-400">
          Perplexity Sonar 온라인 AI가 실시간 소셜 미디어 및 뉴스에서 가장 떡상 중인 앵글을 찾아 쇼츠 기획으로 가공합니다.
        </p>
      </div>
      <button 
        type="submit" 
        disabled={isPending}
        className="btn-3d-rec px-5 py-2.5 text-xs font-black shadow-lg"
      >
        {isPending ? "실시간 트렌드 검색 & 앵글 기획 중..." : "Perplexity 바이럴 앵글로 쇼츠 생성"}
      </button>
      <ResultMessage state={state} />
      {state.error && (
        <Link href="/settings" onClick={openSettings} className="text-xs font-semibold text-sky-300 underline">
          설정에서 API 키 확인하기
        </Link>
      )}
    </form>
  );
}
