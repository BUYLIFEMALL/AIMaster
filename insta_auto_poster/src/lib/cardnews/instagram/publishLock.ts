// 카드뉴스 「⚡ 지금 게시」·「다시 게시」 중복 방지(v1.87 후보, 2026-12-07 주인님 지시 「다시 게시」 · 계획서 PLAN_20261207_CARDNEWS_FLOW.md 2절).
//
// 같은 프로젝트에 지금 게시 요청이 동시에 와도 서버가 최대 한 건만 게시한다. 표 제약을 새로 만들 수 없으므로(마이그레이션 없음)
// 「읽고 나중에 쓰기」가 아니라 「먼저 내 게시 줄을 쓰고 → 다른 진행 줄을 확인」하는 순서로 선점한다.
//   1. 내 기록을 status=publishing 으로 먼저 넣는다(삽입은 한 문장으로 끝나 바로 보임).
//   2. 그다음 같은 회원·같은 프로젝트의 다른 진행 줄(게시 중, 또는 내 요청 시작 뒤 게시 완료)을 읽는다.
//   3. 하나라도 있으면 내 줄을 지우고 물러난다. 없으면 내가 선점한 것이다.
// 두 요청 A·B가 모두 통과하려면 A의 확인이 B의 줄을 못 보고(B 삽입이 A 확인 뒤) B의 확인도 A의 줄을 못 봐야 하는데,
// A 삽입 < A 확인 < B 삽입 < B 확인 이므로 B는 반드시 A의 줄을 본다 — 둘 다 통과하는 순서는 없다.
// 완전히 겹치면 둘 다 물러날 수 있어, 물러난 요청은 잠깐 기다린 뒤 한 번 더 시도한다(그래도 겹치면 409 「잠시 뒤 다시」).
// 서버 전용 모듈을 불러오지 않는다(시험에서 가짜 DB로 그대로 불러옴).

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Db = { from: (table: string) => any };

const POSTS = "cns_insta_posts";
const PROJECTS = "cns_projects";

/** 이보다 오래 「게시 중」인 줄은 멈춘 것으로 본다(게시 함수 최대 300초) */
export const PUBLISH_STALE_MS = 10 * 60 * 1000;

export const BUSY_MESSAGE = "이 카드뉴스는 지금 게시하는 중입니다. 잠시 뒤 게시 기록에서 결과를 확인해 주세요.";
export const CONFIRM_MESSAGE = "이 카드뉴스는 이미 게시했습니다. 새 게시물로 한 번 더 올리려면 「다시 게시」를 확인해 주세요.";
export const NOT_FOUND_MESSAGE = "게시할 카드뉴스를 찾지 못했습니다. 보관함에서 다시 열어 주세요.";
export const RECORD_FAIL_MESSAGE = "게시 준비 기록을 남기지 못해 게시하지 않았습니다. 잠시 뒤 다시 시도해 주세요.";

export interface ClaimInput {
  userId: string;
  /** 없으면(프로젝트 없이 올리는 경우) 묶음 확인 없이 기록만 남긴다 */
  projectId: string | null;
  title: string;
  paths: string[];
  caption: string;
  /** 화면에서 「다시 게시」 확인을 거쳤는가 */
  confirmRepublish: boolean;
  /** 시험용 — 지금 시각(ms) */
  now?: () => number;
  /** 시험용 — 물러난 뒤 기다리기 */
  sleep?: (ms: number) => Promise<void>;
}

export type ClaimResult =
  | { ok: true; postId: string }
  | { ok: false; status: number; error: string; busy?: boolean; needConfirm?: boolean; lastPublishedAt?: string | null };

const defaultSleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

/** 내 게시 줄(publishing)을 넣고 id를 돌려준다. 실패하면 null */
async function insertMine(db: Db, input: ClaimInput, nowIso: string): Promise<string | null> {
  try {
    const { data, error } = await db
      .from(POSTS)
      .insert({
        user_id: input.userId,
        project_id: input.projectId,
        title: input.title.slice(0, 120),
        image_paths: input.paths,
        page_count: input.paths.length,
        caption: input.caption,
        status: "publishing",
        updated_at: nowIso,
      })
      .select("id")
      .single();
    if (error || !data?.id) return null;
    return data.id as string;
  } catch {
    return null;
  }
}

/** 나 말고 진행 중이거나 내 요청 시작 뒤 게시를 마친 같은 프로젝트 줄이 있는가. 읽기 실패는 「있음」으로 본다(안전 쪽). */
async function othersActive(db: Db, input: ClaimInput & { projectId: string }, mineId: string, startedIso: string, staleIso: string): Promise<boolean> {
  try {
    const busy = await db
      .from(POSTS)
      .select("id")
      .eq("user_id", input.userId)
      .eq("project_id", input.projectId)
      .eq("status", "publishing")
      .gte("updated_at", staleIso)
      .neq("id", mineId);
    if (busy.error) return true;
    if ((busy.data ?? []).length > 0) return true;
    // 내가 확인하는 사이 다른 요청이 게시를 끝냈을 수 있다 — 내 요청 시작 뒤 게시된 줄도 막는다
    const justDone = await db
      .from(POSTS)
      .select("id")
      .eq("user_id", input.userId)
      .eq("project_id", input.projectId)
      .eq("status", "published")
      .gte("published_at", startedIso)
      .neq("id", mineId);
    if (justDone.error) return true;
    return (justDone.data ?? []).length > 0;
  } catch {
    return true;
  }
}

async function deleteMine(db: Db, userId: string, id: string) {
  try {
    await db.from(POSTS).delete().eq("id", id).eq("user_id", userId).eq("status", "publishing");
  } catch {
    /* 지우지 못한 줄은 10분 뒤 멈춘 줄로 보고, 30분 뒤 정리 작업이 실패로 바꾼다 */
  }
}

/** 이 회원 프로젝트의 마지막 게시 시각(없으면 null). 읽기 실패는 undefined */
export async function lastPublishedAt(db: Db, userId: string, projectId: string): Promise<string | null | undefined> {
  try {
    const { data, error } = await db
      .from(POSTS)
      .select("published_at")
      .eq("user_id", userId)
      .eq("project_id", projectId)
      .eq("status", "published")
      .order("published_at", { ascending: false })
      .limit(1)
      .maybeSingle();
    if (error) return undefined;
    return (data?.published_at as string | undefined) ?? null;
  } catch {
    return undefined;
  }
}

/**
 * 지금 게시 선점. 성공하면 내 publishing 기록 id를 돌려준다 — 호출부는 게시 뒤 finishPublish로 결과를 적는다.
 * - 다른 회원 프로젝트 → 404(존재 여부도 알려 주지 않음)
 * - 이미 게시한 프로젝트를 확인 없이 → 409 needConfirm(마지막 게시 시각 포함)
 * - 같은 프로젝트가 게시 중 → 409 busy
 */
export async function claimNowPublish(db: Db, input: ClaimInput): Promise<ClaimResult> {
  const now = input.now ?? Date.now;
  const sleep = input.sleep ?? defaultSleep;
  const startedIso = new Date(now()).toISOString();

  if (input.projectId === null) {
    const id = await insertMine(db, input, startedIso);
    return id ? { ok: true, postId: id } : { ok: false, status: 503, error: RECORD_FAIL_MESSAGE };
  }

  // 내 프로젝트인지 먼저 확인
  try {
    const { data, error } = await db.from(PROJECTS).select("id").eq("id", input.projectId).eq("user_id", input.userId).maybeSingle();
    if (error) return { ok: false, status: 503, error: RECORD_FAIL_MESSAGE };
    if (!data) return { ok: false, status: 404, error: NOT_FOUND_MESSAGE };
  } catch {
    return { ok: false, status: 503, error: RECORD_FAIL_MESSAGE };
  }

  // 이미 게시한 카드뉴스는 화면 확인을 거친 요청만(다시 게시 = 새 기록 한 줄, 예전 기록은 그대로)
  if (!input.confirmRepublish) {
    const last = await lastPublishedAt(db, input.userId, input.projectId);
    if (last === undefined) return { ok: false, status: 503, error: RECORD_FAIL_MESSAGE };
    if (last) return { ok: false, status: 409, error: CONFIRM_MESSAGE, needConfirm: true, lastPublishedAt: last };
  }

  const project = { ...input, projectId: input.projectId };
  for (let attempt = 0; attempt < 2; attempt++) {
    const nowMs = now();
    const mine = await insertMine(db, input, new Date(nowMs).toISOString());
    if (!mine) return { ok: false, status: 503, error: RECORD_FAIL_MESSAGE };
    const blocked = await othersActive(db, project, mine, startedIso, new Date(nowMs - PUBLISH_STALE_MS).toISOString());
    if (!blocked) return { ok: true, postId: mine };
    await deleteMine(db, input.userId, mine);
    if (attempt === 0) await sleep(150 + Math.floor(Math.random() * 350));
  }
  return { ok: false, status: 409, error: BUSY_MESSAGE, busy: true };
}

/** 선점한 내 기록에 게시 결과를 적는다(게시 중인 내 줄만). 적었으면 true */
export async function finishPublish(db: Db, input: { userId: string; postId: string; fields: Record<string, unknown>; nowIso?: string }): Promise<boolean> {
  try {
    const { data, error } = await db
      .from(POSTS)
      .update({ ...input.fields, updated_at: input.nowIso ?? new Date().toISOString() })
      .eq("id", input.postId)
      .eq("user_id", input.userId)
      .eq("status", "publishing")
      .select("id")
      .maybeSingle();
    return !error && !!data;
  } catch {
    return false;
  }
}
