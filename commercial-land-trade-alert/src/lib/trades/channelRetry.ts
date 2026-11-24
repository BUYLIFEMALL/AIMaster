// 결함 C(2026-11-24, docs/PLAN_20261123_KAKAO_CHANNEL_RETRY.md): 받는 곳마다 따로 기록해, 실패한 받는 곳만 다음 회차에 다시 보낸다.
// 서버 전용 코드와 분리한 순수 함수라 시험에서 바로 불러 쓴다.

export type Channel = "telegram" | "email" | "kakao";

export type SentRow = { trade_id: string; notified_at: string | null; notified_channels: string[] | null };

/** 그 거래를 이 받는 곳으로 이미 보냈는가.
 *  기록 없음·notified_at 없음 → 안 보냄. notified_channels가 비어 있는(null) 옛 기록 → 예전 방식대로 「모든 받는 곳에 보냄」으로 본다(옛 거래를 한꺼번에 다시 보내지 않게) */
export function alreadySent(row: SentRow | undefined, channel: Channel): boolean {
  if (!row || !row.notified_at) return false;
  if (!Array.isArray(row.notified_channels)) return true;
  return row.notified_channels.includes(channel);
}

/** 받는 곳마다 보낼 거래(후보 순서 유지, 받는 곳마다 max건까지) */
export function pendingByChannel<T extends { id: string }>(
  candidates: T[],
  rows: SentRow[],
  channels: Channel[],
  max: number,
): Map<Channel, T[]> {
  const byId = new Map(rows.map((r) => [r.trade_id, r]));
  const out = new Map<Channel, T[]>();
  for (const ch of channels) {
    const list = candidates.filter((c) => !alreadySent(byId.get(c.id), ch)).slice(0, max);
    if (list.length) out.set(ch, list);
  }
  return out;
}

/** 이번에 성공한 받는 곳을 거래별로 합쳐 저장할 줄을 만든다. 처음 성공 시각(notified_at)은 유지한다. 성공이 없는 거래는 줄을 만들지 않는다 */
export function recordRows(
  userId: string,
  rows: SentRow[],
  succeeded: Map<Channel, { id: string }[]>,
  stamp: string,
): { user_id: string; trade_id: string; notified_at: string; notified_channels: string[] }[] {
  const byId = new Map(rows.map((r) => [r.trade_id, r]));
  const got = new Map<string, Set<string>>();
  for (const [ch, list] of succeeded) {
    for (const t of list) {
      if (!got.has(t.id)) got.set(t.id, new Set());
      got.get(t.id)!.add(ch);
    }
  }
  return [...got].map(([id, chs]) => {
    const prev = byId.get(id);
    const merged = new Set([...(prev?.notified_at && Array.isArray(prev.notified_channels) ? prev.notified_channels : []), ...chs]);
    return { user_id: userId, trade_id: id, notified_at: prev?.notified_at ?? stamp, notified_channels: [...merged].sort() };
  });
}
