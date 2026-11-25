"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Flame, Music2, Wand2 } from "lucide-react";
import type { CandidateSnapshot } from "@/app/api/candidates/snapshot/route";
import { EXPECTED_MEMBER_HEADER } from "@/lib/expectedMember";
import { createMemberScreenGate, type MemberInitialDecision, type MemberScreenGate, type MemberTicket } from "@/lib/memberScreenGate";
import { clearPerplexityDrafts } from "@/lib/perplexityCollectDraft";
import { createClient } from "@/lib/supabase/client";
import type { ShortsSourceType } from "@/types/database.types";
import { CandidateCollector } from "./CandidateCollector";
import { CandidateList } from "./CandidateList";

const SOURCE_LABELS: Record<ShortsSourceType, string> = {
  http: "HTTP URL 수집",
  rss: "NewsBlur RSS 피드",
  perplexity: "Perplexity 실시간 검색",
};
const MEMBER_CHANGED = "로그인한 계정이 바뀌었습니다. 페이지를 새로고침해 주세요.";

export function CandidatesScreen({ userId, revision }: { userId: string; revision: string }) {
  const gateRef = useRef<MemberScreenGate | null>(null);
  const [ticket, setTicket] = useState<MemberTicket | null>();
  const [rejected, setRejected] = useState(false);

  useEffect(() => {
    let live = true;
    const auth = createClient().auth;
    const gate = createMemberScreenGate();
    gateRef.current = gate;
    const initial = gate.beginInitial();
    const apply = (decision: MemberInitialDecision) => {
      if (decision === "keep" || decision === "stale") return;
      const next = gate.ticket();
      if (next?.owner !== userId) clearPerplexityDrafts();
      setTicket(next);
    };
    const { data: { subscription } } = auth.onAuthStateChange((event, session) => {
      // Verify the initial cookie through getUser. Later auth changes invalidate that lookup.
      if (live && event !== "INITIAL_SESSION") apply(gate.onAuthChange(event, session?.user.id));
    });
    void auth.getUser().then(
      ({ data }) => { if (live) apply(gate.acceptInitial(initial, data.user?.id)); },
      () => { if (live) apply(gate.acceptInitial(initial, null)); },
    );
    return () => {
      live = false;
      gate.onAuthChange("SIGNED_OUT", null);
      gateRef.current = null;
      subscription.unsubscribe();
    };
  }, [userId]);

  const isCurrent = useCallback((member: MemberTicket) => gateRef.current?.isCurrent(member) === true, []);
  const reject = useCallback((member: MemberTicket) => {
    const gate = gateRef.current;
    if (!gate?.isCurrent(member)) return;
    gate.onAuthChange("SIGNED_OUT", null);
    clearPerplexityDrafts();
    setRejected(true);
  }, []);

  if (ticket === undefined) return <p role="status">로그인한 계정을 확인하는 중입니다.</p>;
  if (!ticket || ticket.owner !== userId || rejected) return <p role="status">{MEMBER_CHANGED}</p>;

  return (
    <CandidatesContent
      key={ticket.gen}
      member={ticket}
      isCurrent={isCurrent}
      reject={reject}
      revision={revision}
    />
  );
}

function CandidatesContent({ member, isCurrent, reject, revision }: {
  member: MemberTicket;
  isCurrent: (member: MemberTicket) => boolean;
  reject: (member: MemberTicket) => void;
  revision: string;
}) {
  const [snapshot, setSnapshot] = useState<CandidateSnapshot | null>(null);
  const [error, setError] = useState("");
  const [retry, setRetry] = useState(0);

  useEffect(() => {
    if (!isCurrent(member)) return;
    const controller = new AbortController();
    const current = () => !controller.signal.aborted && isCurrent(member);

    async function load() {
      try {
        const response = await fetch("/api/candidates/snapshot", {
          cache: "no-store",
          headers: { [EXPECTED_MEMBER_HEADER]: member.owner },
          signal: controller.signal,
        });
        if (!current()) return;
        if (response.status === 401 || response.status === 409) {
          reject(member);
          return;
        }
        if (response.status === 403) {
          setSnapshot(null);
          setError("프로그램 이용 권한을 확인해 주세요.");
          return;
        }
        if (!response.ok) throw new Error();
        const data: CandidateSnapshot = await response.json();
        if (current()) {
          setSnapshot(data);
          setError("");
        }
      } catch {
        if (current()) setError("쇼츠 주제를 불러오지 못했습니다.");
      }
    }

    void load();
    return () => controller.abort();
  }, [member, isCurrent, reject, revision, retry]);

  const feedback = error && (
    <div role="status" className="text-sm text-slate-300">
      {error}{" "}
      <button type="button" className="font-semibold underline" onClick={() => { setError(""); setRetry((value) => value + 1); }}>
        다시 불러오기
      </button>
    </div>
  );
  if (!snapshot) return feedback || <p role="status">쇼츠 주제를 불러오는 중입니다.</p>;

  const { candidates, videos, missingProviders, newsblur } = snapshot;
  const videoIdByCandidateId = new Map(videos.map((video) => [video.candidate_id, video.id]));
  const sourceCounts: Record<ShortsSourceType, number> = { http: 0, rss: 0, perplexity: 0 };
  for (const candidate of candidates) sourceCounts[candidate.source_type] += 1;

  return (
    <>
      {/* 3대 핵심 KPI 카드 */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="stat-card">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-bold text-slate-400">바이럴 트렌드 수집</span>
            <span className="p-1.5 rounded-lg bg-rose-950/60 border border-rose-500/30 text-rose-400">
              <Flame className="w-4 h-4" />
            </span>
          </div>
          <div className="text-2xl font-black text-white">
            {candidates.length}
            <span className="text-xs text-slate-400 font-normal ml-1.5">개 후보</span>
          </div>
          <div className="mt-2 text-xs text-slate-400">
            Perplexity Sonar & RSS 피드 실시간 연동
          </div>
        </div>

        <div className="stat-card">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-bold text-slate-400">9:16 비주얼 스토리보드</span>
            <span className="p-1.5 rounded-lg bg-amber-950/60 border border-amber-500/30 text-amber-400">
              <Wand2 className="w-4 h-4" />
            </span>
          </div>
          <div className="text-2xl font-black text-white">
            {videos.length}
            <span className="text-xs text-slate-400 font-normal ml-1.5">편 제작완료</span>
          </div>
          <div className="mt-2 text-xs text-slate-400">
            나노바나나 2.1 6씬 시각 일관성 프롬프트
          </div>
        </div>

        <div className="stat-card">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-bold text-slate-400">Suno AI BGM & 렌더링</span>
            <span className="p-1.5 rounded-lg bg-emerald-950/60 border border-emerald-500/30 text-emerald-400">
              <Music2 className="w-4 h-4" />
            </span>
          </div>
          <div className="text-2xl font-black text-white">
            Full HD
            <span className="text-xs text-slate-400 font-normal ml-1.5">1080×1920 MP4</span>
          </div>
          <div className="mt-2 text-xs text-slate-400">
            WebCodecs 브라우저 GPU 가속 합성
          </div>
        </div>
      </div>

      {/* 수집 방식별 카운터 바 */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        {(Object.keys(sourceCounts) as ShortsSourceType[]).map((type) => (
          <div key={type} className="rounded-xl border border-[#202945] bg-[#13182c] p-3.5 flex items-center justify-between shadow-sm">
            <div>
              <div className="text-xs text-slate-400 font-medium">{SOURCE_LABELS[type]}</div>
              <div className="text-xl font-black text-white mt-0.5">{sourceCounts[type]}건</div>
            </div>
            <div className="w-2.5 h-2.5 rounded-full bg-rose-500 animate-rec-pulse" />
          </div>
        ))}
      </div>

      <CandidateCollector
        member={member}
        isCurrent={isCurrent}
        reject={reject}
        missingProviders={missingProviders}
        newsblurConnected={newsblur.username !== null}
        newsblurUsername={newsblur.username}
        newsblurFeeds={newsblur.feeds}
        newsblurError={newsblur.error}
      />
      {feedback}

      {/* 수집된 쇼츠 목록 */}
      <div className="space-y-3 pt-2">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-black text-white flex items-center gap-2">
            <span className="w-2.5 h-2.5 rounded-full bg-rose-500 animate-rec-pulse" />
            <span>수집된 쇼츠 주제 라이브러리</span>
          </h2>
          <span className="text-xs text-slate-400 font-mono">
            총 {candidates.length}개의 아이디어 보관 중
          </span>
        </div>
        <CandidateList candidates={candidates} videoIdByCandidateId={videoIdByCandidateId} />
      </div>
    </>
  );
}
