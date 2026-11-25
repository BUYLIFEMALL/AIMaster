"use client";

import { useEffect, useRef, useState } from "react";
import type { TopicsSnapshot } from "@/app/api/topics/snapshot/route";
import { EXPECTED_MEMBER_HEADER } from "@/lib/expectedMember";
import type { MemberTicket } from "@/lib/memberScreenGate";
import { clearTopicsForSettings, takeTopicForSettings } from "@/lib/perplexityTopicDraft";
import { usePerplexityMember } from "@/lib/usePerplexityMember";
import { ManualReportMember, TopicRow } from "./TopicRow";

export function TopicsScreen({ userId, revision }: { userId: string; revision: string }) {
  const { member, checked, isCurrent } = usePerplexityMember(userId);
  const [rejected, reject] = useState<MemberTicket | null>(null);
  const current = member !== null && isCurrent(member);
  const mismatch = checked && (!current || rejected === member);
  useEffect(() => {
    if (mismatch) clearTopicsForSettings();
  }, [mismatch]);

  if (!member || !current || mismatch) {
    return <p className="text-sm text-neutral-600" role="status">
      {mismatch ? "로그인한 계정이 바뀌었습니다. 페이지를 새로고침해 주세요." : "계정을 확인하는 중입니다."}
    </p>;
  }
  return <VerifiedTopics key={member.gen} revision={revision} ticket={member} isCurrent={isCurrent} reject={reject} />;
}

function VerifiedTopics({ revision, ticket, isCurrent, reject }: {
  revision: string;
  ticket: MemberTicket;
  isCurrent: (ticket: MemberTicket) => boolean;
  reject: (ticket: MemberTicket) => void;
}) {
  const [snapshot, setSnapshot] = useState<TopicsSnapshot | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [retry, setRetry] = useState(0);
  const restored = useRef(false);

  useEffect(() => {
    if (!isCurrent(ticket)) return;
    const controller = new AbortController();
    const current = () => !controller.signal.aborted && isCurrent(ticket);
    const load = async () => {
      try {
        const result = await fetch("/api/topics/snapshot", {
          cache: "no-store", headers: { [EXPECTED_MEMBER_HEADER]: ticket.owner }, signal: controller.signal,
        });
        if (!current()) return;
        if (result.status === 401 || result.status === 409) {
          reject(ticket);
          return;
        }
        if (result.status === 403) {
          setSnapshot(null);
          setError("이 프로그램의 이용 권한을 확인해 주세요.");
          return;
        }
        if (!result.ok) throw new Error("Topics unavailable");
        const data = await result.json() as TopicsSnapshot;
        if (current()) {
          setSnapshot(data);
          setError(null);
        }
      } catch {
        if (current()) setError("등록한 주제를 불러오지 못했습니다.");
      }
    };
    void load();
    return () => controller.abort();
  }, [ticket, isCurrent, reject, revision, retry]);

  useEffect(() => {
    if (!snapshot || restored.current || !isCurrent(ticket)) return;
    restored.current = true;
    const topicId = takeTopicForSettings(ticket.owner, Date.now());
    if (topicId && snapshot.topics.some((topic) => topic.id === topicId)) document.getElementById(`topic-${topicId}`)?.focus();
  }, [snapshot, isCurrent, ticket]);

  const feedback = error && <p className="text-sm text-neutral-600" role="status">
    {error}{" "}<button type="button" className="font-semibold underline" onClick={() => {
      setError(null);
      setRetry((count) => count + 1);
    }}>다시 불러오기</button>
  </p>;
  if (!snapshot) return feedback ?? <p className="text-sm text-neutral-600" role="status">등록한 주제를 불러오는 중입니다.</p>;

  return (
    <ManualReportMember.Provider value={{ ticket, isCurrent, reject }}>
      <div className="space-y-3">
        {feedback}
        {snapshot.topics.length === 0 ? (
          <p className="rounded-lg border border-dashed border-neutral-300 p-6 text-center text-sm text-neutral-500">
            아직 등록된 주제가 없습니다. 위에서 첫 주제를 등록해보세요.
          </p>
        ) : snapshot.topics.map((topic) => (
          <TopicRow
            key={topic.id}
            id={topic.id}
            topicName={topic.topic_name}
            keywords={topic.keywords}
            isActive={topic.is_active}
            lookbackDays={topic.lookback_days}
            scheduleEnabled={topic.schedule_enabled}
            intervalMinutes={topic.interval_minutes}
            activeHourStart={topic.active_hour_start}
            activeHourEnd={topic.active_hour_end}
            notifyChannels={topic.notify_channels}
            targetGroupId={topic.target_group_id}
            textModel={topic.text_model}
            groups={snapshot.groups}
          />
        ))}
      </div>
    </ManualReportMember.Provider>
  );
}
