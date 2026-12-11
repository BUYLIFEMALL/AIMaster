"use client";
// 출처: Threads 포스팅(threads/src) 「게시글 주제 수집」 — 2026-12-06 쇼핑제휴 /trends로 이식(Claude-sns, 주인님 지시). 주제·분류 표는 쓰레드 포스팅과 함께 씀.

import { createContext, useActionState, useCallback, useContext, useEffect, useRef, useState, useTransition, type ReactNode } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import {
  collectFromHttpAction,
  collectFromRssAction,
  collectFromPerplexityAction,
  type CollectState,
} from "@/lib/actions/topics";
import {
  saveNewsblurAccountAction,
  deleteNewsblurAccountAction,
  type SaveNewsblurAccountState,
} from "@/lib/actions/topicNewsblur";
import type { NewsblurFeedSummary } from "@/lib/topics/collector";

import type { ThreadsCategory } from "@/lib/topics/types";
import { EXPECTED_MEMBER_HEADER } from "@/lib/expectedMember";
import type { MemberTicket } from "@/lib/memberScreenGate";
import { PERPLEXITY_MODE_INFO, validatePerplexitySetting } from "@/lib/perplexityModels";
import { readSavedPerplexitySetting } from "@/lib/perplexitySetting";
import { clearCollectDraft, saveCollectDraft, takeCollectDraft, type CollectDraft } from "@/lib/perplexityCollectDraft";
import { usePerplexityMember } from "@/lib/usePerplexityMember";

type Method = "http" | "rss" | "perplexity";

const METHOD_LABELS: Record<Method, string> = {
  http: "HTTP (URL 지정)",
  rss: "RSS (NewsBlur 구독 피드)",
  perplexity: "Perplexity (트렌드 검색)",
};

const initialCollectState: CollectState = {};
const initialSaveState: SaveNewsblurAccountState = {};
const PERPLEXITY_SETTINGS_CODES = new Set(["no_key", "auth", "balance", "tier", "tier_or_balance", "forbidden", "model", "setting"]);
const MEMBER_CHANGED = "로그인한 계정이 바뀌었습니다. 화면을 새로고침한 뒤 다시 시도해 주세요.";
type CandidateIdentity = ReturnType<typeof usePerplexityMember> & { rejectMember: (member: MemberTicket) => void };
const MemberContext = createContext<CandidateIdentity>({
  member: null, checked: false, isCurrent: () => false, rejectMember: () => {},
});

function tabStorage() {
  try { return window.sessionStorage; } catch { return null; }
}

export function CandidateMemberBoundary({
  userId, children, className,
}: { userId: string; children: ReactNode; className?: string }) {
  const identity = usePerplexityMember(userId);
  const [rejected, setRejected] = useState<MemberTicket | null>(null);
  const verified = identity.member !== null && identity.isCurrent(identity.member);
  const mismatched = identity.checked && (!verified || rejected === identity.member);
  useEffect(() => {
    if (mismatched) clearCollectDraft(tabStorage());
  }, [mismatched]);

  return (
    <div className={className}>
      {!verified || mismatched ? (
        <p role="status" className="text-sm text-neutral-600">
          {mismatched ? MEMBER_CHANGED : "로그인한 계정을 확인하는 중입니다."}
        </p>
      ) : (
        <MemberContext.Provider value={{ ...identity, rejectMember: setRejected }}>
          {children}
        </MemberContext.Provider>
      )}
    </div>
  );
}

interface CandidateCollectorProps {
  newsblurConnected: boolean;
  newsblurUsername: string | null;
  newsblurFeeds: NewsblurFeedSummary[];
  newsblurError: string | null;
  categories: ThreadsCategory[];
}

export function CandidateCollector({
  newsblurConnected,
  newsblurUsername,
  newsblurFeeds,
  newsblurError,
  categories,
}: CandidateCollectorProps) {
  const [method, setMethod] = useState<Method>("http");
  const [selectedCategoryId, setSelectedCategoryId] = useState<string>("");
  const { member, isCurrent, rejectMember } = useContext(MemberContext);
  const [prepared, setPrepared] = useState<{ member: MemberTicket; draft: CollectDraft | null } | null>(null);
  useEffect(() => {
    if (!member || !isCurrent(member)) return;
    const draft = takeCollectDraft(tabStorage(), member.owner, Date.now());
    setPrepared({ member, draft });
    if (draft) {
      setMethod(draft.method);
      setSelectedCategoryId(draft.categoryId);
    }
  }, [member, isCurrent]);
  const acknowledgeDraft = useCallback((owner: MemberTicket) => {
    setPrepared((current) => current?.member === owner ? { member: owner, draft: null } : current);
  }, []);
  const ready = prepared?.member === member ? prepared : null;

  return (
    <div className="rounded-lg border border-neutral-200 bg-white p-4">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3 border-b border-neutral-200 pb-3">
        <div className="flex gap-2">
          {(Object.keys(METHOD_LABELS) as Method[]).map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => setMethod(m)}
              className={`rounded-lg px-3 py-1.5 text-sm font-medium transition-colors ${
                method === m
                  ? "bg-neutral-900 text-white"
                  : "bg-neutral-100 text-neutral-600 hover:bg-neutral-200"
              }`}
            >
              {METHOD_LABELS[m]}
            </button>
          ))}
        </div>
        {categories.length > 0 && (
          <div className="flex items-center gap-2">
            <label htmlFor="collector-category" className="text-xs font-medium text-neutral-700">저장할 카테고리</label>
            <select
              id="collector-category"
              value={selectedCategoryId}
              onChange={(e) => setSelectedCategoryId(e.target.value)}
              style={{ colorScheme: "light" }}
              className="rounded-lg border border-neutral-300 bg-white px-2.5 py-1 text-xs text-neutral-900 outline-none focus:border-neutral-900"
            >
              <option value="">카테고리 없음</option>
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>
        )}
      </div>

      {method === "http" && <HttpForm categoryId={selectedCategoryId} />}
      {method === "rss" && (
        <NewsblurForm
          connected={newsblurConnected}
          username={newsblurUsername}
          feeds={newsblurFeeds}
          loadError={newsblurError}
          categoryId={selectedCategoryId}
        />
      )}
      {method === "perplexity" && (
        <PerplexityForm
          key={ready?.member.gen ?? "pending"}
          categoryId={selectedCategoryId}
          member={ready?.member ?? null}
          isCurrent={isCurrent}
          initialDraft={ready?.draft ?? null}
          onDraftRestored={acknowledgeDraft}
          rejectMember={rejectMember}
        />
      )}
    </div>
  );
}

function ResultMessage({ state }: { state: CollectState }) {
  if (state.error) return <p className="mt-2 text-sm text-red-600">{state.error}</p>;
  if (state.success) return <p className="mt-2 text-sm text-green-600">게시글 주제 {state.count}건을 수집했습니다.</p>;
  return null;
}

function HttpForm({ categoryId }: { categoryId: string }) {
  const [state, formAction, isPending] = useActionState(collectFromHttpAction, initialCollectState);

  return (
    <form action={formAction} className="space-y-3">
      <input type="hidden" name="categoryId" value={categoryId} />
      <div>
        <label htmlFor="collector-http-url" className="mb-1 block text-sm font-medium text-neutral-700">대상 페이지 URL</label>
        <Input id="collector-http-url" name="url" type="url" required placeholder="https://example.com/article/123" />
        <p className="mt-1 text-xs text-neutral-500">
          특정 게시글 URL이면 그 글로 1건, 카테고리/목록 페이지 URL이면 그 안의 게시글 중 무작위로
          최대 5건을 골라 각각 게시글 주제를 생성합니다.
        </p>
      </div>
      <Button type="submit" disabled={isPending}>
        {isPending ? "수집 중..." : "글감 수집"}
      </Button>
      <ResultMessage state={state} />
    </form>
  );
}

function NewsblurForm({
  connected,
  username,
  feeds,
  loadError,
  categoryId,
}: {
  connected: boolean;
  username: string | null;
  feeds: NewsblurFeedSummary[];
  loadError: string | null;
  categoryId: string;
}) {
  const [state, formAction, isPending] = useActionState(collectFromRssAction, initialCollectState);
  const [saveState, saveAction, isSaving] = useActionState(saveNewsblurAccountAction, initialSaveState);
  const [selectedFeed, setSelectedFeed] = useState<NewsblurFeedSummary | null>(feeds[0] ?? null);

  if (!connected) {
    return (
      <div className="space-y-3">
        <p className="text-sm text-neutral-600">
          NewsBlur(newsblur.com) 계정을 연결하면 구독 중인 피드 목록을 불러와서 고를 수 있습니다.
        </p>
        <form action={saveAction} className="space-y-3">
          <div>
            <label htmlFor="newsblur-username" className="mb-1 block text-sm font-medium text-neutral-700">NewsBlur 아이디</label>
            <Input id="newsblur-username" name="username" required autoComplete="off" />
          </div>
          <div>
            <label htmlFor="newsblur-password" className="mb-1 block text-sm font-medium text-neutral-700">NewsBlur 비밀번호</label>
            <Input id="newsblur-password" name="password" type="password" required autoComplete="off" />
          </div>
          <Button type="submit" disabled={isSaving}>
            {isSaving ? "연결 확인 중..." : "NewsBlur 계정 연결"}
          </Button>
          {saveState.error && <p className="text-sm text-red-600">{saveState.error}</p>}
        </form>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between rounded-lg border border-neutral-200 bg-neutral-50 p-3 text-sm">
        <span className="text-neutral-700">NewsBlur 연결됨: {username}</span>
        <form action={deleteNewsblurAccountAction}>
          <button type="submit" className="text-xs text-red-600 hover:underline">
            연결 해제
          </button>
        </form>
      </div>

      {loadError && <p className="text-sm text-red-600">{loadError}</p>}

      {!loadError && feeds.length === 0 && (
        <p className="text-sm text-neutral-500">구독 중인 피드가 없습니다.</p>
      )}

      {feeds.length > 0 && (
        <form action={formAction} className="space-y-3">
          <input type="hidden" name="categoryId" value={categoryId} />
          <div>
            <label htmlFor="newsblur-feed" className="mb-1 block text-sm font-medium text-neutral-700">구독 피드 선택</label>
            <select
              id="newsblur-feed"
              style={{ colorScheme: "light" }}
              className="w-full rounded-lg border border-neutral-300 bg-white px-3 py-2 text-sm text-neutral-900 outline-none focus:border-neutral-900"
              value={selectedFeed?.id ?? ""}
              onChange={(e) => setSelectedFeed(feeds.find((f) => f.id === e.target.value) ?? null)}
            >
              {feeds.map((f) => (
                <option key={f.id} value={f.id}>
                  {f.title}
                </option>
              ))}
            </select>
          </div>
          <input type="hidden" name="feedId" value={selectedFeed?.id ?? ""} />
          <input type="hidden" name="feedTitle" value={selectedFeed?.title ?? ""} />
          <Button type="submit" disabled={isPending || !selectedFeed}>
            {isPending ? "수집 중..." : "글감 수집"}
          </Button>
          <ResultMessage state={state} />
        </form>
      )}
    </div>
  );
}

function PerplexityForm({
  categoryId, member, isCurrent, initialDraft, onDraftRestored, rejectMember,
}: {
  categoryId: string;
  member: MemberTicket | null;
  isCurrent: (member: MemberTicket) => boolean;
  initialDraft: CollectDraft | null;
  onDraftRestored: (member: MemberTicket) => void;
  rejectMember: (member: MemberTicket) => void;
}) {
  const [state, setState] = useState(initialCollectState);
  const [topic, setTopic] = useState(initialDraft?.topic ?? "");
  const [modeLabel, setModeLabel] = useState("");
  const [isPending, startTransition] = useTransition();
  const inFlight = useRef(false);

  useEffect(() => {
    if (!member || !isCurrent(member)) return;
    const setting = validatePerplexitySetting(readSavedPerplexitySetting(member.owner));
    setModeLabel(setting.ok
      ? PERPLEXITY_MODE_INFO[setting.mode].label + (setting.mode === "search_model" ? ` · ${setting.model}` : "")
      : "설정 확인 필요");
    if (initialDraft) onDraftRestored(member);
  }, [member, isCurrent, initialDraft, onDraftRestored]);

  function saveDraftForSettings() {
    if (!member || !isCurrent(member)) return;
    saveCollectDraft(tabStorage(), member.owner, { method: "perplexity", topic, categoryId }, Date.now());
  }

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!member || !isCurrent(member) || inFlight.current) return;
    const saved = readSavedPerplexitySetting(member.owner);
    const setting = validatePerplexitySetting(saved);
    if (!setting.ok) {
      setState({ error: setting.error, code: "setting" });
      return;
    }
    const form = new FormData();
    form.set("topic", topic);
    form.set("categoryId", categoryId);
    form.set(EXPECTED_MEMBER_HEADER, member.owner);
    if (saved !== null) form.set("perplexitySetting", JSON.stringify(saved));
    inFlight.current = true;
    startTransition(async () => {
      try {
        const result = await collectFromPerplexityAction(initialCollectState, form);
        if (!isCurrent(member)) return;
        if (result.code === "member_mismatch") {
          rejectMember(member);
          return;
        }
        if (result.success) setTopic("");
        setState(result);
      } catch {
        if (isCurrent(member)) {
          setState({ error: "글감 수집 결과를 확인하지 못했습니다. 다시 실행하기 전에 후보 목록을 확인해 주세요." });
        }
      } finally {
        inFlight.current = false;
      }
    });
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-3">
      <div>
        <label htmlFor="collector-perplexity-topic" className="mb-1 block text-sm font-medium text-neutral-700">시드 주제</label>
        <Input id="collector-perplexity-topic" name="topic" required value={topic} onChange={(event) => setTopic(event.target.value)} placeholder="예: 다이어트 보조제" />
      </div>
      <Button type="submit" disabled={isPending || !member}>
        {isPending ? "수집 중..." : "글감 수집"}
      </Button>
      {modeLabel && (
        <p className="text-xs text-neutral-600">
          검색 방식: {modeLabel} ·{" "}
          <Link href="/settings" onClick={saveDraftForSettings} className="font-semibold underline">설정에서 변경</Link>
        </p>
      )}
      <ResultMessage state={state} />
      {state.code && PERPLEXITY_SETTINGS_CODES.has(state.code) && (
        <Link href="/settings" onClick={saveDraftForSettings} className="text-xs font-semibold text-red-700 underline">
          설정에서 Perplexity 확인하기
        </Link>
      )}
    </form>
  );
}
