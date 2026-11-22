import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/types/database.types";
import { sunoStatusHint, translateSunoErrorMessage } from "@/lib/ai/suno";
import { handleRemixCallback, type CallbackDeps, type CallbackResult } from "@/lib/remixCallbackCore";
import type { RemixCallbackRow } from "@/lib/remixEntry";
import { getUserApiKey } from "@/lib/apiKeys";
import { generateExtendLyrics } from "@/lib/ai/musicPrompts";
import { prepareExtendLyrics } from "@/lib/remixLyricsSource";
import { makeRemixCas, type PgClientLike } from "@/lib/remixSaveLockDb";
import { requestRemixRecordInfo } from "@/lib/remixRecordInfo";
import { makeRemixPersist, REMIX_BUCKET, type StorageLike } from "@/lib/remixPersist";
import { REMIX_VARIANTS_TABLE } from "@/lib/remixVariantInsert";
import { buildExtendBody, buildRemixExtendInput, requestRemixExtend, type RemixForExtend } from "@/lib/remixExtendRequest";

// 리믹스 저장 본 연결(2026-11-22, 리믹스 가사 보존 6단계) — 웹훅·수동 확인이 같은 핵심(handleRemixCallback)에 같은 주입을 넘긴다.
// 잡기 잠금(__rsync__:)·영속 표시(__rins__:)·CAS 승격으로 겹친 처리·중복 저장·연장 이중 호출을 막는다(옛 saveSunoRemixResult 대체).
// 회원 본인 Suno 키만 쓴다(조회·연장). 키가 없으면 호출부가 핵심을 부르지 않는다.
// v1.63: 자동 연장은 회원 본인 OpenAI 키로 새 구간 가사를 만들어 보낸다. 만들 수 없으면 요청 없이 완료(rejected = 보내지 않음·요금 없음).

type Supa = SupabaseClient<Database>;

export function buildRemixCallbackDeps(client: Supa, sunoKey: string, remix: RemixForExtend & { user_id: string; lyrics: string | null }): CallbackDeps {
  const persist = makeRemixPersist({
    fetch: (url, init) => fetch(url, init),
    storage: client.storage.from(REMIX_BUCKET) as unknown as StorageLike,
  });
  return {
    cas: makeRemixCas(client as unknown as PgClientLike),
    poll: (taskId) => requestRemixRecordInfo(taskId, sunoKey, { fetch, statusHint: sunoStatusHint }),
    persist,
    insert: async (rows) => {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const r = await (client as any).from(REMIX_VARIANTS_TABLE).insert(rows);
      return { error: r.error, status: r.status };
    },
    requestExtend: async (plan) => {
      let lyrics: string | undefined;
      if (!remix.instrumental) {
        const made = await prepareExtendLyrics(remix, { getKey: () => getUserApiKey(client, remix.user_id, "openai"), generate: generateExtendLyrics });
        if (!made) return { status: "rejected" };
        lyrics = made;
      }
      return requestRemixExtend(buildExtendBody(buildRemixExtendInput(remix, plan, lyrics)), sunoKey, { fetch });
    },
    failMessage: translateSunoErrorMessage,
    newToken: () => crypto.randomUUID(),
    now: () => new Date(),
  };
}

/** 웹훅·수동 공용 실행 — callbackTaskId는 웹훅이면 콜백 본문 작업 번호, 수동이면 null */
export function runRemixCallback(client: Supa, sunoKey: string, row: RemixCallbackRow, callbackTaskId: string | null): Promise<CallbackResult> {
  return handleRemixCallback(buildRemixCallbackDeps(client, sunoKey, row), row, callbackTaskId);
}
