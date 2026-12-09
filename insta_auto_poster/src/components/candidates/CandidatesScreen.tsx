"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import type { CandidateSnapshot } from "@/app/api/candidates/snapshot/route";
import { PROVIDER_LABELS } from "@/lib/apiKeyLabels";
import { EXPECTED_MEMBER_HEADER } from "@/lib/expectedMember";
import type { InstaSourceType } from "@/types/database.types";
import { CandidateCollector, CandidateMemberBoundary, useCandidateMember } from "./CandidateCollector";
import { CandidateList } from "./CandidateList";

const SOURCE_LABELS: Record<InstaSourceType, string> = {
  http: "HTTP",
  rss: "RSS",
  perplexity: "Perplexity",
};

export function CandidatesScreen({ userId, revision }: { userId: string; revision: string }) {
  return (
    <CandidateMemberBoundary key={userId} userId={userId} className="mx-auto max-w-4xl space-y-6">
      <CandidatesContent revision={revision} />
    </CandidateMemberBoundary>
  );
}

function CandidatesContent({ revision }: { revision: string }) {
  const identity = useCandidateMember();
  const member = identity?.ticket;
  const isCurrent = identity?.isCurrent;
  const reject = identity?.reject;
  const [snapshot, setSnapshot] = useState<CandidateSnapshot | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [retry, setRetry] = useState(0);

  useEffect(() => {
    if (!member || !isCurrent || !reject || !isCurrent(member)) return;
    const controller = new AbortController();
    const current = () => !controller.signal.aborted && isCurrent(member);

    const load = async () => {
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
          setError("이 프로그램의 이용 권한을 확인해 주세요.");
          return;
        }
        if (!response.ok) throw new Error("Candidate snapshot unavailable");
        const data = await response.json() as CandidateSnapshot;
        if (current()) {
          setSnapshot(data);
          setError(null);
        }
      } catch {
        if (current()) setError("게시글 주제를 불러오지 못했습니다.");
      }
    };

    void load();
    return () => controller.abort();
  }, [member, isCurrent, reject, revision, retry]);

  const feedback = error && (
    <div role="status" className="text-sm text-slate-300">
      {error}{" "}
      <button type="button" className="font-semibold underline" onClick={() => { setError(null); setRetry((value) => value + 1); }}>
        다시 불러오기
      </button>
    </div>
  );
  if (!snapshot) return feedback ?? <p role="status" className="text-sm text-slate-300">게시글 주제를 불러오는 중입니다.</p>;

  const { candidates, missingProviders, newsblur } = snapshot;
  const sourceCounts: Record<InstaSourceType, number> = { http: 0, rss: 0, perplexity: 0 };
  for (const candidate of candidates) sourceCounts[candidate.source_type] += 1;

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-pink-500/30 bg-gradient-to-r from-[#131822] via-[#1a1424] to-[#131822] p-6 shadow-[0_4px_25px_rgba(225,48,108,0.15)] relative overflow-hidden">
        <div className="absolute top-0 left-0 right-0 h-[2px] bg-gradient-to-r from-amber-500 via-rose-500 to-purple-600" />
        <div className="flex items-center gap-3">
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-tr from-[#833AB4] via-[#FD1D1D] to-[#FCB045] text-lg shadow-[0_4px_12px_rgba(225,48,108,0.4)] ring-2 ring-pink-500/30">
            📰
          </span>
          <div>
            <h1 className="text-xl sm:text-2xl font-black text-white tracking-tight">게시글 주제 수집</h1>
            <p className="mt-1 text-xs text-slate-300">
              HTTP(특정 URL), RSS(구독 피드), Perplexity(실시간 트렌드 검색)를 통해 인스타그램에 올릴 주제를 발굴합니다.
            </p>
          </div>
        </div>
        <Link href="/posts/new" className="btn-3d-insta-sunset px-4 py-2 text-xs text-white">
          <span>수집 없이 바로 글쓰기 →</span>
        </Link>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
        {(Object.keys(sourceCounts) as InstaSourceType[]).map((type) => (
          <div key={type} className="rounded-xl border border-pink-500/20 bg-[#131822] p-4.5 shadow-sm">
            <div className="text-2xl font-black text-white">{sourceCounts[type]}<span className="text-xs font-normal text-slate-400 ml-1">건</span></div>
            <div className="mt-1 text-xs font-semibold text-pink-400">{SOURCE_LABELS[type]} 레이더 수집</div>
          </div>
        ))}
      </div>

      {missingProviders.length > 0 && (
        <div className="mb-6 rounded-xl border border-amber-500/40 bg-amber-500/10 p-4 text-sm text-amber-200">
          <span className="font-semibold text-amber-100">{missingProviders.map((provider) => PROVIDER_LABELS[provider]).join(", ")}</span> API 키가 등록되어 있지 않습니다. 이 페이지의 AI 생성
          기능을 쓰려면 본인의 API 키를 먼저 등록해야 합니다.{" "}
          <Link href="/settings" className="font-semibold text-amber-300 underline hover:text-amber-100">API 키 설정하러 가기</Link>
        </div>
      )}

      <div className="mb-8">
        <CandidateCollector
          hasYoutubeKey={snapshot.hasYoutubeKey}
          newsblurConnected={newsblur.username !== null}
          newsblurUsername={newsblur.username}
          newsblurFeeds={newsblur.feeds}
          newsblurError={newsblur.error}
        />
      </div>

      <div className="mb-3 flex items-center justify-between gap-2">
        <h2 className="flex items-center gap-2 text-lg font-extrabold text-white">
          <span className="inline-block h-4 w-1 rounded-full bg-pink-500" aria-hidden="true" />
          수집된 게시글 주제
        </h2>
        <span className="rounded-full border border-[#3b4b66] bg-[#1e293b] px-2.5 py-0.5 text-xs font-bold text-pink-300">
          총 {candidates.length}건
        </span>
      </div>
      {feedback}
      <CandidateList candidates={candidates} />
    </>
  );
}
