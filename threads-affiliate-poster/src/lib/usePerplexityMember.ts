"use client";
// 출처: Threads 포스팅(threads/src) 「게시글 주제 수집」 — 2026-12-06 쇼핑제휴 /trends로 이식(Claude-sns, 주인님 지시). 주제·분류 표는 쓰레드 포스팅과 함께 씀.

import { useCallback, useEffect, useRef, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { createMemberScreenGate, type MemberTicket } from "@/lib/memberScreenGate";

/** Only allow the authenticated browser member that owns the server-rendered screen. */
export function usePerplexityMember(userId: string) {
  const gateRef = useRef<ReturnType<typeof createMemberScreenGate> | null>(null);
  const [ticket, setTicket] = useState<MemberTicket | null>();

  useEffect(() => {
    let live = true;
    const auth = createClient().auth;
    const gate = createMemberScreenGate();
    gateRef.current = gate;
    const initial = gate.beginInitial();
    const apply = (decision: ReturnType<typeof gate.acceptInitial>) => {
      if (live && decision !== "keep" && decision !== "stale") setTicket(gate.ticket());
    };
    const { data: { subscription } } = auth.onAuthStateChange((event, session) => {
      apply(gate.onAuthChange(event, session?.user.id ?? null));
    });
    void auth.getUser().then(
      ({ data }) => apply(gate.acceptInitial(initial, data.user?.id ?? null)),
      () => apply(gate.acceptInitial(initial, null)),
    );
    return () => {
      live = false;
      gate.onAuthChange("SIGNED_OUT", null);
      subscription.unsubscribe();
    };
  }, [userId]);

  const isCurrent = useCallback((member: MemberTicket) => gateRef.current?.isCurrent(member) === true, []);
  return { member: ticket?.owner === userId ? ticket : null, checked: ticket !== undefined, isCurrent };
}
