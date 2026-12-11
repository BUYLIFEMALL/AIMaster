"use client";

import { useState, useTransition, type ReactNode } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { ViralPostDetector } from "./ViralPostDetector";
import { TrendExplorer } from "./TrendExplorer";
import { MarketResearch } from "./MarketResearch";
import { Flame, BarChart2, FileText } from "lucide-react";

type TrendsTab = "viral" | "naver" | "topics";

// 2026-12-06: 세 번째 탭 「게시글 주제 수집」(쓰레드 포스팅에서 이식). 내용은 서버가 ?tab=topics일 때만 만들어 topicsPanel로 넘긴다.
export function TrendsContainer({ initialTab = "viral", topicsPanel = null }: { initialTab?: TrendsTab; topicsPanel?: ReactNode }) {
  const router = useRouter();
  const searchParams = useSearchParams();
  // 2026-12-06: 「주제 수집」 탭인지는 주소(?tab=topics)가 정한다 — 탭 버튼·직접 주소·새로고침·뒤로가기가 항상 같은 화면을 보이게.
  // 화면 안 상태로만 들고 있으면 주소가 바뀌어도 상태가 남아(탭 버튼이 안 먹거나 뒤로가기에서 멈춤) 어긋났다.
  const onTopics = searchParams.get("tab") === "topics";
  const [localTab, setLocalTab] = useState<Exclude<TrendsTab, "topics">>(initialTab === "naver" ? "naver" : "viral");
  const [pendingTopics, startTransition] = useTransition();
  const activeTab: TrendsTab = onTopics || pendingTopics ? "topics" : localTab;

  function choose(tab: TrendsTab) {
    if (tab === "topics") {
      if (!onTopics) startTransition(() => router.push("/trends?tab=topics"));
      return;
    }
    setLocalTab(tab);
    if (onTopics) router.push("/trends");
  }

  const tabClass = (tab: TrendsTab) =>
    `flex min-h-11 items-center gap-2 border-b-2 px-5 py-3.5 text-base font-bold transition-all ${
      activeTab === tab ? "border-amber-400 text-white" : "border-transparent text-neutral-300 hover:text-white"
    }`;

  return (
    <div className="space-y-8">
      {/* 3대 메인 탭 셀렉터 */}
      <div className="flex flex-wrap border-b border-neutral-700">
        <button onClick={() => choose("topics")} className={tabClass("topics")}>
          <FileText className={`h-5 w-5 ${activeTab === "topics" ? "text-amber-400" : ""}`} />
          <span>📝 게시글 주제 수집</span>
        </button>

        <button onClick={() => choose("naver")} className={tabClass("naver")}>
          <BarChart2 className="h-5 w-5" />
          <span>📊 네이버 상품 검색 트렌드</span>
        </button>

        <button onClick={() => choose("viral")} className={tabClass("viral")}>
          <Flame className={`h-5 w-5 ${activeTab === "viral" ? "text-amber-400 fill-amber-400" : ""}`} />
          <span>🔥 Threads 바이럴 떡상 탐지기</span>
        </button>
      </div>

      {/* 탭 콘텐츠 영역 */}
      {activeTab === "viral" && <ViralPostDetector />}
      {activeTab === "naver" && (
        <div className="space-y-10">
          <TrendExplorer />
          <hr className="border-neutral-700" />
          <MarketResearch />
        </div>
      )}
      {activeTab === "topics" &&
        (onTopics && topicsPanel ? topicsPanel : <p className="py-10 text-center text-sm text-neutral-400">게시글 주제 수집 화면을 불러오는 중입니다…</p>)}
    </div>
  );
}
