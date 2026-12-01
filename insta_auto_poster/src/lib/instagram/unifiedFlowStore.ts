import "server-only";
// 통합 로그인 연결 흐름의 운영 서버 저장소(2026-12-02, 후보 표 insta_unified_connect_flows — 운영 적용 전).
// RLS 켬·정책 없음 = 서버 키로만 읽고 씀. state·참조값은 sha256 해시만, 토큰은 봉인문만 저장.
// consume = DELETE … RETURNING 한 문장(PostgREST delete + select) → 같은 값으로 두 번 와도 한 번만 성공.
import { createAdminClient } from "@/lib/supabase/admin";
import type { FlowKind, FlowRow, FlowStore } from "./unifiedFlow";

const TABLE = "insta_unified_connect_flows";

type Row = { kind: FlowKind; key_hash: string; user_id: string; expires_at: string; payload_sealed: string | null };
const toFlow = (r: Row): FlowRow => ({ kind: r.kind, keyHash: r.key_hash, userId: r.user_id, expiresAt: Date.parse(r.expires_at), payloadSealed: r.payload_sealed });

/**
 * 만료된 행 전체 정리 — 다시 접속하지 않는 회원의 행도 지우도록 운영자 예약 호출(5분마다 dispatch-scheduled)에서 부른다.
 * 실패(표 없음·네트워크)는 무시하고 지운 개수만 돌려준다(예약 게시에 영향 없음).
 */
export async function purgeExpiredUnifiedFlows(now = Date.now()): Promise<number> {
  try {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const db = createAdminClient() as any;
    const { data, error } = await db.from(TABLE).delete().lt("expires_at", new Date(now).toISOString()).select("id");
    return error || !Array.isArray(data) ? 0 : data.length;
  } catch {
    return 0;
  }
}

export function supabaseFlowStore(): FlowStore {
  // 형식 정의(database.types)에 아직 없는 후보 표라 이 파일에서만 느슨한 형식으로 다룬다.
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const db = createAdminClient() as any;
  return {
    async insert(row) {
      const nowIso = new Date().toISOString();
      // 이 회원의 지난 행 정리(10분 수명이라 쌓이지 않게) — 실패해도 진행
      await db.from(TABLE).delete().eq("user_id", row.userId).lt("expires_at", nowIso).then(() => null, () => null);
      const { error } = await db.from(TABLE).insert({
        kind: row.kind,
        key_hash: row.keyHash,
        user_id: row.userId,
        expires_at: new Date(row.expiresAt).toISOString(),
        payload_sealed: row.payloadSealed,
      });
      if (error) throw new Error("flow_store_insert");
    },
    async consume(kind, keyHash, userId, now) {
      const { data, error } = await db
        .from(TABLE)
        .delete()
        .eq("kind", kind)
        .eq("key_hash", keyHash)
        .eq("user_id", userId)
        .gt("expires_at", new Date(now).toISOString())
        .select("kind,key_hash,user_id,expires_at,payload_sealed");
      if (error || !Array.isArray(data) || data.length !== 1) return null;
      return toFlow(data[0] as Row);
    },
    async peek(kind, keyHash, userId, now) {
      const { data, error } = await db
        .from(TABLE)
        .select("kind,key_hash,user_id,expires_at,payload_sealed")
        .eq("kind", kind)
        .eq("key_hash", keyHash)
        .eq("user_id", userId)
        .gt("expires_at", new Date(now).toISOString())
        .maybeSingle();
      return error || !data ? null : toFlow(data as Row);
    },
  };
}
