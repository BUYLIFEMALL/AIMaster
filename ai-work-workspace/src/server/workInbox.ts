// U7 업무 받은편지함(플랜 docs/PLAN_20261024_U7_WORK_INBOX.md): 공용 표 public.work_inbox를 읽어
// 「페이지로 만들기」·「표에 행으로 넣기」·「삭제」를 한다. 새 내부 로직을 만들지 않고 원본의
// 파일 가져오기(importFiles)·CSV 합치기(mergeCsv)를 그대로 불러 쓴다.
// - 회원 데이터 격리: 모든 조회·수정에 user_id = 로그인 회원(ctx.userId) 조건. 서버 키는 RLS를 건너뛰므로 조건을 빼먹지 않는다.
// - 30일 자동 삭제: runWorkInboxRetention()을 하루 1회 운영 정리 작업(/api/cron/jobs)에서 부른다.
import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";
import { ApiError, type Ctx } from "@/litpage/server/api/handlers.ts";
import { extraHandlers } from "@/litpage/server/api/extra.ts";
import { getRecord, inTransaction, lockRecords, putRecord, tx } from "@/litpage/server/db.ts";
import { spaceViewOf } from "@/litpage/server/ai/edit.ts";
import { storeFile } from "@/litpage/server/content/files.ts";
import { compactId } from "#shared/ids.ts";
import { inboxRowCsv, isCalendarItem, calendarRowCsv } from "./workInboxCsv";
import { handlers as templateHandlers } from "@/litpage/server/api/modules/templates.ts";
import { uncheckedTodos, pageAsTask, plannerKey, skipPendingPlanner, PLANNER_ROWS_LIMIT, type PlannerSend } from "./workInboxPlannerItems";
import { cleanPageMarkdownForSend } from "./workInboxSendMarkdown";
import { sendToWorkInbox } from "@/lib/workInbox";
import { exemptInFilter } from "./retentionExempt";
import { mdSource } from "@/litpage/server/ai/context.ts";
import { pageToMarkdown } from "@/litpage/server/ai/prompts.ts";
import { addLectureCalendar, createDashboard, DashboardLectureError, DASHBOARD_SETTINGS_KEY, ensureDashboardFullWidth, lectureCalendarState } from "./workDashboard";
import { buildImportResponse, decodeText, importRateLimit, maxBytesFor, pageFromText, savedLectureTable, spaceOrThrow } from "@/litpage/server/api/modules/import.ts";
import { applyTransactions, blockRole } from "@/litpage/server/records.ts";
import { OpsBuilder } from "@/litpage/server/content/spec.ts";
import { newId } from "#shared/ids.ts";
import { roleAtLeast } from "#shared/permissions.ts";
import { listAllDatabases, ownDatabase } from "./calendarData"; // 2026-11-15 원하는 표에 넣기
import type { BlockRecord, CollectionRecord, SpaceRecord, SpaceViewRecord, UserRootRecord, UserSettingsRecord } from "#shared/records.ts";

const APP_ORIGIN = "https://ai-work-workspace.buylife.xyz";

export const WORK_INBOX_RETENTION_DAYS = 365; // 2026-11-11 보관 예외: 1년
const SETTINGS_KEY = "aww_work_inbox_db"; // 「📨 받은 업무 표」 데이터베이스 블록 id(회원 설정에 저장)
const INBOX_DB_TITLE = "📨 받은 업무 표";
const TARGET = "ai-work-workspace"; // U8-B: 받는 곳이 워크스페이스인 줄만 이 화면에서 다룬다
const CAL_SETTINGS_KEY = "aww_content_calendar_db"; // U10: 「📅 콘텐츠 캘린더」 데이터베이스 블록 id(회원 설정)
const CAL_TEMPLATE_ID = "content-calendar"; // litpage/server/content/catalog.ts

/** U9: 페이지를 보낼 수 있는 프로그램(받는 화면이 있는 곳만) */
const SEND_TARGETS: Record<string, { name: string; url: string }> = {
  "ai-slide-builder": { name: "AI 슬라이드", url: "https://ai-slide-builder.buylife.xyz" },
  "document-translator": { name: "AI 문서번역", url: "https://document-translator.buylife.xyz/translator" },
  "ai-doc-chatbot": { name: "AI 문서 챗봇", url: "https://ai-doc-chatbot.buylife.xyz/documents" },
};
const SEND_MAX_CHARS = 199_000;

export interface WorkInboxRow {
  id: string;
  source_slug: string;
  kind: string;
  title: string;
  body_md: string;
  data: Record<string, unknown>;
  source_url: string | null;
  created_at: string;
  imported_at: string | null;
  imported_ref: string | null;
}

type Handler = (ctx: Ctx, body: any) => any | Promise<any>;

function uid(ctx: Ctx): string {
  if (!ctx.userId) throw new ApiError("Unauthorized", 401);
  return ctx.userId;
}

/** 회원이 쓰는 워크스페이스 — 본인이 소유자인 곳을 먼저(U13: 초대받은 워크스페이스가 있어도 받은 업무·캘린더는 내 워크스페이스로), 없으면 처음 연결된 것 */
/** 회원 설정에 저장된 데이터베이스 블록(내 워크스페이스·살아 있는 표만) */
export function savedDbBlock(userId: string, key: string, space: SpaceRecord): BlockRecord | undefined {
  const settings = getRecord<UserSettingsRecord>("user_settings", userId);
  const savedId = (settings?.settings as Record<string, unknown> | undefined)?.[key];
  const saved = typeof savedId === "string" ? getRecord<BlockRecord>("block", savedId) : undefined;
  return saved && saved.alive !== false && saved.space_id === space.id ? saved : undefined;
}

/** 회원 설정에 블록 id 저장 */
export function saveSetting(userId: string, key: string, value: string) {
  const settings = getRecord<UserSettingsRecord>("user_settings", userId);
  if (!settings) return;
  putRecord("user_settings", { ...settings, version: (settings.version ?? 0) + 1, settings: { ...settings.settings, [key]: value } } as UserSettingsRecord);
}

/** 지금 이 트랜잭션이 회원 설정 잠금(withMemberSettingsLock)을 쥐고 있는 「회원 + 공간」 — 같은 회원·같은 공간으로 안쪽에서 다시 부를 때만
 *  같은 경계를 그대로 쓴다(다른 공간은 재사용 근거가 아님 — 그 공간의 space_view는 잠그지 않았다) */
let settingsLockedFor: string | null = null;
/** 그 경계에서 실제로 잡은 줄의 키 — 안쪽 호출은 요청한 줄이 모두 여기 있을 때만 재사용한다 */
let settingsLockedKeys: ReadonlySet<string> = new Set();
/** 시험 전용: 잠근 직후(잠근 결과 확인 전) 한 번 불림 — 0행 잠금 뒤 다른 연결이 줄을 넣고 커밋하는 창을 명시적으로 만든다 */
let settingsLockTestHook: (() => void) | undefined;
export function setSettingsLockTestHook(fn: (() => void) | undefined) {
  if (process.env.NODE_ENV === "production") throw new Error("test-only");
  settingsLockTestHook = fn;
}

/**
 * 2026-11-21(WS-LECTURE-DASHBOARD-LOCAL A2 → WS-CONTENT-CALENDAR-CREATE-LOCAL): 회원 설정에 표 id를 기억하는 「최초 생성」의 공통 경계.
 * 한 트랜잭션에서 실제로 있는 space_view·user_settings 두 행을 정렬 순서(space_view → user_settings, 강의 확정 저장의 잠금 순서와
 * 같은 방향)로 한 번 잠근 뒤(잠금 뒤 요청 캐시 비움) 공간·두 행을 다시 읽고 fn을 돌린다. 두 행 중 하나라도 없으면 409·0쓰기,
 * fn이 실패하면 생성·설정 쓰기 전부 되돌린다. 이미 같은 회원으로 이 경계 안이면(현황판 → 콘텐츠 캘린더) 다시 잠그지 않고 fn만 돌린다.
 * fn 안에서는 await를 쓰지 않는다(동기 트랜잭션) — 비동기 후속 작업(mergeCsv 등)은 경계 밖에서.
 */
export function withMemberSettingsLock<T>(userId: string, space: SpaceRecord, fn: (locked: ReadonlySet<string>) => T, opts: { lockSpace?: boolean } = {}): T {
  const scope = `${userId}\u0000${space.id}`;
  const sv0 = spaceViewOf(userId, space.id);
  // 잠글 줄: (space →) space_view → user_settings — lockRecords가 키를 정렬해 이 순서로 잡는다(강의 확정 저장과 같은 방향)
  const want = [...(opts.lockSpace ? [`space\u0000${space.id}`] : []), ...(sv0 ? [`space_view\u0000${sv0.id}`] : []), `user_settings\u0000${userId}`];
  if (settingsLockedFor === scope && inTransaction() && sv0 && want.every((k) => settingsLockedKeys.has(k))) return fn(settingsLockedKeys);
  return tx(() => {
    const sv = spaceViewOf(userId, space.id);
    if (!sv) throw new ApiError("회원 설정을 찾지 못했습니다. 페이지를 새로 고친 뒤 다시 해 주세요.", 409);
    // A2(Mac P2): 직렬화 근거는 「다시 읽어 보이는 줄」이 아니라 이 FOR UPDATE가 실제로 잡은 줄이다. 잡을 때 0행이던 줄은
    // 그 뒤 다른 연결이 넣고 커밋하면 다시 읽을 때 보이지만 잠기지 않았으므로 — 요청한 줄을 실제로 잡지 못했으면 409·되돌림(0쓰기)
    const ptrs = [...(opts.lockSpace ? [{ table: "space", id: space.id }] : []), { table: "space_view", id: sv.id }, { table: "user_settings", id: userId }];
    const locked = lockRecords(ptrs);
    settingsLockTestHook?.();
    if (!ptrs.every((p) => locked.has(`${p.table}\u0000${p.id}`))) throw new ApiError("회원 설정을 찾지 못했습니다. 페이지를 새로 고친 뒤 다시 해 주세요.", 409);
    const lockedSpace = memberSpace(userId);
    if (lockedSpace.id !== space.id) throw new ApiError("워크스페이스가 바뀌었습니다. 페이지를 새로 고친 뒤 다시 해 주세요.", 409);
    const sv2 = spaceViewOf(userId, space.id);
    if (!sv2 || sv2.id !== sv.id || !getRecord<UserSettingsRecord>("user_settings", userId)) throw new ApiError("회원 설정을 찾지 못했습니다. 페이지를 새로 고친 뒤 다시 해 주세요.", 409);
    const prev = settingsLockedFor;
    const prevKeys = settingsLockedKeys;
    settingsLockedFor = scope;
    settingsLockedKeys = locked;
    try {
      return fn(locked);
    } finally {
      settingsLockedFor = prev;
      settingsLockedKeys = prevKeys;
    }
  });
}

/** U10 「📅 콘텐츠 캘린더」 표 — 있으면 그것, 없으면 템플릿으로 「내 페이지」에 처음 한 번 만든다(현황판도 같이 씀).
 *  2026-11-21: 최초 생성은 withMemberSettingsLock 안 — 잠근 뒤 다시 확인해 그사이 다른 요청이 만들었으면 그 표(캘린더 1개),
 *  템플릿 생성과 설정 기억이 한 트랜잭션, 설정은 잠금 안 최신 값에 키만 더한다. 이미 있으면 잠그지 않고 바로 돌려준다(기존 성공 계약 그대로). */
export function ensureCalendarDb(ctx: Ctx, userId: string, space: SpaceRecord): string {
  const saved = savedDbBlock(userId, CAL_SETTINGS_KEY, space);
  if (saved && saved.type === "collection_view_page") return saved.id;
  return withMemberSettingsLock(userId, space, () => {
    const again = savedDbBlock(userId, CAL_SETTINGS_KEY, space);
    if (again && again.type === "collection_view_page") return again.id;
    const t = templateHandlers.getTemplate(ctx, { templateId: CAL_TEMPLATE_ID, spaceId: space.id }) as { pageId?: string } | undefined;
    if (!t?.pageId) throw new ApiError("콘텐츠 캘린더를 만들지 못했습니다. 다시 시도해 주세요.", 500);
    saveSetting(userId, CAL_SETTINGS_KEY, t.pageId);
    return t.pageId;
  });
}

/** 받은 업무 표 설정 키(현황판에서 연결 보기로 씀) */
export const INBOX_DB_SETTINGS_KEY = SETTINGS_KEY;

export function memberSpace(userId: string): SpaceRecord {
  const root = getRecord<UserRootRecord>("user_root", userId);
  let first: SpaceRecord | null = null;
  for (const id of root?.space_views ?? []) {
    const sv = getRecord<SpaceViewRecord>("space_view", id);
    if (!sv || sv.alive === false) continue;
    const space = getRecord<SpaceRecord>("space", sv.space_id);
    if (!space || space.alive === false) continue;
    if ((space.permissions ?? []).some((p) => p.user_id === userId && (p.role as string) === "owner")) return space;
    first ??= space;
  }
  if (first) return first;
  throw new ApiError("워크스페이스를 찾지 못했습니다. 워크스페이스를 먼저 열어 주세요.", 404);
}

/** 회원이 연결된 모든 워크스페이스 id */
export function memberSpaceIds(userId: string): Set<string> {
  const root = getRecord<UserRootRecord>("user_root", userId);
  const ids = new Set<string>();
  for (const id of root?.space_views ?? []) {
    const sv = getRecord<SpaceViewRecord>("space_view", id);
    if (sv && sv.alive !== false) ids.add(sv.space_id);
  }
  return ids;
}

async function loadRow(userId: string, id: unknown): Promise<WorkInboxRow> {
  const { data, error } = await createAdminClient()
    .from("work_inbox")
    .select("id, source_slug, kind, title, body_md, data, source_url, created_at, imported_at, imported_ref")
    .eq("user_id", userId).eq("target_slug", TARGET)
    .eq("id", String(id ?? ""))
    .maybeSingle();
  if (error) throw new ApiError("받은 업무를 불러오지 못했습니다. 잠시 후 다시 시도해 주세요.", 500);
  if (!data) throw new ApiError("이 항목을 찾지 못했습니다. 이미 지웠거나 보관 기간(1년)이 지나 정리됐을 수 있습니다.", 404);
  return data as WorkInboxRow;
}

async function markImported(userId: string, id: string, ref: string) {
  await createAdminClient().from("work_inbox").update({ imported_at: new Date().toISOString(), imported_ref: ref }).eq("user_id", userId).eq("target_slug", TARGET).eq("id", id);
}

export function pageUrl(space: SpaceRecord, pageId: string): string {
  return `/${space.domain}/${compactId(pageId)}`;
}

/** 파일 이름에 쓸 수 없는 글자를 뺀 제목 */
function fileSafe(title: string): string {
  return title.replace(/[\\/:*?"<>|\r\n]+/g, " ").trim().slice(0, 80) || "받은 업무";
}

/** 이식판에서 추가하는 명령(runtime OVERRIDES에 합침) */
export const workInboxHandlers: Record<string, Handler> = {
  /** 목록(최근 100개) + 안 가져간 수 */
  async workInboxList(ctx) {
    const userId = uid(ctx);
    const { data, error } = await createAdminClient()
      .from("work_inbox")
      .select("id, source_slug, kind, title, body_md, data, source_url, created_at, imported_at, imported_ref")
      .eq("user_id", userId).eq("target_slug", TARGET)
      .order("created_at", { ascending: false })
      .limit(100);
    if (error) throw new ApiError("받은 업무를 불러오지 못했습니다. 잠시 후 다시 시도해 주세요.", 500);
    const rows = (data ?? []) as WorkInboxRow[];
    let space: SpaceRecord | null = null;
    try {
      space = memberSpace(userId);
    } catch {
      space = null;
    }
    return {
      items: rows.map((r) => ({ ...r, imported_url: r.imported_ref && space ? pageUrl(space, r.imported_ref) : null })),
      unread: rows.filter((r) => !r.imported_at).length,
    };
  },

  /** 「페이지로 만들기」: 본문 마크다운을 「내 페이지」 맨 위에 새 페이지로(원본 importFiles 재사용) */
  async workInboxImportPage(ctx, { id }) {
    const userId = uid(ctx);
    const row = await loadRow(userId, id);
    const space = memberSpace(userId);
    const md = `# ${row.title}\n\n${row.body_md || ""}${row.source_url ? `\n\n---\n원본: ${row.source_url}` : ""}\n`;
    const name = `${fileSafe(row.title)}.md`;
    const file = storeFile(name, md, userId, space.id, "text/markdown", { private: true });
    const r = await extraHandlers.importFiles(ctx, { spaceId: space.id, files: [{ name, url: file.url }] });
    const pageId = r?.pageIds?.[0] as string | undefined;
    if (!pageId) throw new ApiError("페이지를 만들지 못했습니다. 다시 시도해 주세요.", 500);
    await markImported(userId, row.id, pageId);
    return { pageId, url: pageUrl(space, pageId), recordMap: r.recordMap };
  },

  /** 「표에 행으로 넣기」: 「📨 받은 업무 표」(없으면 「내 페이지」에 새로 만듦)에 한 줄 추가 */
  /** 2026-11-15 「표에 행으로 넣기」에서 고를 수 있는 내 표 목록(기본 「📨 받은 업무 표」 id도 함께) */
  workInboxDatabases(ctx) {
    const userId = uid(ctx);
    const settings = getRecord<UserSettingsRecord>("user_settings", userId);
    const savedId = (settings?.settings as Record<string, unknown> | undefined)?.[SETTINGS_KEY];
    return { databases: listAllDatabases(userId), defaultId: typeof savedId === "string" ? savedId : null };
  },

  async workInboxImportRow(ctx, { id, dbId: pickId }) {
    const userId = uid(ctx);
    const row = await loadRow(userId, id);
    const space = memberSpace(userId);
    const csv = inboxRowCsv(row);
    // 2026-11-15 회원이 고른 표에 넣기(열 이름이 같으면 그 칸에, 없는 열은 글자 칸으로 새로 생김 — mergeCsv 규칙)
    if (typeof pickId === "string" && pickId) {
      const own = ownDatabase(userId, pickId);
      if (!own) throw new ApiError("고른 표를 찾지 못했습니다. 표 목록을 새로 고쳐 다시 골라 주세요.", 404);
      const name = "받은업무.csv";
      const file = storeFile(name, csv, userId, own.block.space_id ?? space.id, "text/csv", { private: true });
      const r = await extraHandlers.mergeCsv(ctx, { blockId: own.block.id, url: file.url, name });
      await markImported(userId, row.id, own.block.id);
      const dbSpace = getRecord<SpaceRecord>("space", own.block.space_id ?? space.id) ?? space;
      return { pageId: own.block.id, url: pageUrl(dbSpace, own.block.id), recordMap: r?.recordMap };
    }
    const settings = getRecord<UserSettingsRecord>("user_settings", userId);
    const savedId = (settings?.settings as Record<string, unknown> | undefined)?.[SETTINGS_KEY];
    const saved = typeof savedId === "string" ? getRecord<BlockRecord>("block", savedId) : undefined;
    let dbId: string;
    let recordMap: unknown;
    if (saved && saved.alive !== false && saved.space_id === space.id && saved.type === "collection_view_page") {
      const name = "받은업무.csv";
      const file = storeFile(name, csv, userId, space.id, "text/csv", { private: true });
      const r = await extraHandlers.mergeCsv(ctx, { blockId: saved.id, url: file.url, name });
      dbId = saved.id;
      recordMap = r?.recordMap;
    } else {
      // 2026-11-21 WS-INBOX-FIRST-CREATE-LOCAL(안 b): 입력(표 스펙)은 트랜잭션 밖에서 importFiles와 같은 순서로 만든다
      // (Buffer → decodeText → pageFromText, 같은 열 유형) — 파일 저장·읽기는 필요 없다(CSV가 이미 메모리에 있음).
      const name = `${INBOX_DB_TITLE}.csv`;
      spaceOrThrow(space.id, userId); // importFiles와 같은 권한 확인(파일·잠금 전에)
      // A2(Mac P2): importFiles(uploadOf)와 같은 크기 한도 — 글자 수가 아니라 실제 UTF-8 바이트를, 해석(파싱) 전에 본다.
      // 한도를 넘으면 413·표/설정/표시/가져오기 횟수 모두 그대로(importFiles는 횟수를 먼저 깎고 413 — 이 경로는 깎지 않음)
      const bytes = Buffer.from(csv, "utf8");
      const tooLarge = (s: SpaceRecord) => {
        const max = maxBytesFor(s, name);
        if (bytes.length > max) throw new ApiError(`${name} is larger than ${Math.round(max / (1024 * 1024))} MB`, 413);
      };
      tooLarge(space);
      const spec = pageFromText(name, decodeText(bytes), {}, { 1: "select", 2: "select", 3: "date", 4: "url" });
      // 첫 생성과 설정 기억은 한 트랜잭션: space → space_view → user_settings를 실제로 잡고 다시 확인한 뒤, 그사이 다른 요청이 기억한
      // 표가 있으면 만들지 않고 그 표(승자)로 — 승자에게는 아래 기존 mergeCsv(트랜잭션 밖, 그쪽이 가져오기 횟수 1회)로 넣는다.
      const out: { winner: string } | { created: string; recordMap: unknown } = withMemberSettingsLock<{ winner: string } | { created: string; recordMap: unknown }>(userId, space, (locked) => {
        tooLarge(spaceOrThrow(space.id, userId)); // 잠근 뒤 권한과 최신 공간 플랜의 크기 한도 다시(그사이 플랜이 바뀌었을 수 있음)
        const winner = savedDbBlock(userId, SETTINGS_KEY, space);
        if (winner && winner.type === "collection_view_page") return { winner: winner.id };
        importRateLimit(userId, 1); // importFiles와 같은 키·한도, 생성할 때만 1회
        const builder = new OpsBuilder(space.id, userId);
        const rootId = builder.block(spec, space.id, "space", { permissions: [{ type: "user_permission", role: "editor", user_id: userId }] });
        const sv = spaceViewOf(userId, space.id)!;
        const ops = [...builder.ops, { pointer: { table: "space_view" as const, id: sv.id, spaceId: space.id }, path: ["private_pages"], command: "listBefore" as const, args: { id: rootId } }];
        const changes = applyTransactions(userId, [{ id: newId(), spaceId: space.id, debug: { userAction: "importFiles" }, operations: ops }], ctx.clientId, { prelocked: locked });
        saveSetting(userId, SETTINGS_KEY, rootId);
        return { created: rootId, recordMap: buildImportResponse(userId, { pageIds: [rootId] }, changes, { table: "space", id: space.id }).recordMap };
      }, { lockSpace: true });
      if ("winner" in out) {
        const mergeName = "받은업무.csv";
        const file = storeFile(mergeName, csv, userId, space.id, "text/csv", { private: true });
        const r = await extraHandlers.mergeCsv(ctx, { blockId: out.winner, url: file.url, name: mergeName });
        dbId = out.winner;
        recordMap = r?.recordMap;
      } else {
        dbId = out.created;
        recordMap = out.recordMap;
      }
    }
    await markImported(userId, row.id, dbId);
    return { pageId: dbId, url: pageUrl(space, dbId), recordMap };
  },

  /** U10 「📅 콘텐츠 캘린더에 넣기」: 발행 기록(채널·날짜가 있는 항목)을 회원의 콘텐츠 캘린더 표에 한 줄 추가.
   *  표가 없으면 템플릿 'content-calendar'로 「내 페이지」에 처음 한 번 만든다(달력·상태별·전체 보기 포함). */
  async workInboxImportCalendar(ctx, { id }) {
    const userId = uid(ctx);
    const row = await loadRow(userId, id);
    if (!isCalendarItem(row.data)) throw new ApiError("채널과 날짜(발행일·예약일)가 있는 발행 기록만 캘린더에 넣을 수 있습니다.", 400);
    const space = memberSpace(userId);
    const csv = calendarRowCsv(row);
    const dbId = ensureCalendarDb(ctx, userId, space);
    const name = "콘텐츠캘린더.csv";
    const file = storeFile(name, csv, userId, space.id, "text/csv", { private: true });
    const r = await extraHandlers.mergeCsv(ctx, { blockId: dbId, url: file.url, name });
    await markImported(userId, row.id, dbId);
    return { pageId: dbId, url: pageUrl(space, dbId), recordMap: r?.recordMap };
  },

  /** 2026-11-13 「📊 업무 현황판」: 있으면 그 페이지, 없으면 콘텐츠 캘린더(없으면 먼저 만듦)·받은 업무 표 연결 보기 + 할 일 표로 새로 만든다 */
  async workInboxDashboard(ctx) {
    const userId = uid(ctx);
    const space = memberSpace(userId);
    const saved = savedDbBlock(userId, DASHBOARD_SETTINGS_KEY, space);
    if (saved && saved.type === "page") {
      ensureDashboardFullWidth(ctx, userId, saved);
      return { pageId: saved.id, url: pageUrl(space, saved.id), created: false };
    }
    // 2026-11-21 WS-LECTURE-DASHBOARD-LOCAL A2: 최초 생성은 withMemberSettingsLock 한 트랜잭션 — 잠근 뒤 다시 읽어, 그사이 다른 요청이
    // 만들었으면 그 현황판을 연다(현황판 1개). 안쪽 콘텐츠 캘린더 생성(ensureCalendarDb)은 같은 경계를 그대로 쓴다(다시 잠그지 않음).
    // 안쪽 템플릿·applyTransactions는 새 레코드와 이미 잡은 space_view만 잠근다(space·기존 블록 잠금 없음 → 교착 순환 없음).
    return withMemberSettingsLock(userId, space, () => {
      const again = savedDbBlock(userId, DASHBOARD_SETTINGS_KEY, space);
      if (again && again.type === "page") return { pageId: again.id, url: pageUrl(space, again.id), created: false };
      const calendar = getRecord<BlockRecord>("block", ensureCalendarDb(ctx, userId, space));
      if (!calendar?.collection_id) throw new ApiError("콘텐츠 캘린더를 찾지 못했습니다. 다시 시도해 주세요.", 500);
      const inbox = savedDbBlock(userId, INBOX_DB_SETTINGS_KEY, space);
      // 2026-11-21: 이 공간의 강의 일정 표가 있으면 오른쪽 단에 달력 연결 보기(없으면 안내) — PLAN_20261120_NOTION_LECTURE_IMPORT §7
      const lecture = savedLectureTable(userId, space.id);
      const pageId = createDashboard(ctx, userId, space, calendar, inbox?.collection_id ? inbox : undefined, lecture && roleAtLeast(blockRole(lecture.id, userId), "reader") ? lecture : undefined);
      saveSetting(userId, DASHBOARD_SETTINGS_KEY, pageId);
      return { pageId, url: pageUrl(space, pageId), created: true };
    });
  },

  /** 2026-11-21 업무 현황판의 강의 일정 달력 상태(PLAN_20261120_NOTION_LECTURE_IMPORT §7) — 읽기 전용 명령(readOnlyRpcs: 회원 준비·후처리 쓰기 0).
   *  이 회원의 현황판에서만: 강의 표가 있는지·이미 붙었는지·편집할 수 있는지 */
  async workInboxDashboardLectureStatus(ctx, { pageId }) {
    const userId = uid(ctx);
    const space = memberSpace(userId);
    const saved = savedDbBlock(userId, DASHBOARD_SETTINGS_KEY, space);
    if (!saved || saved.type !== "page" || typeof pageId !== "string" || saved.id !== pageId) throw new ApiError("업무 현황판에서만 쓸 수 있습니다.", 404);
    const lecture = savedLectureTable(userId, space.id);
    return { ...lectureCalendarState(userId, saved, lecture), canEdit: roleAtLeast(blockRole(saved.id, userId), "editor") };
  },

  /** 2026-11-21 「오른쪽에 강의 일정 달력 넣기」 — 회원이 누를 때 한 번 붙인다(멱등, 평소 명령 경로). 이 회원의 현황판에서만 */
  async workInboxDashboardLecture(ctx, { pageId, action }) {
    // A2 P3(Mac msg_cf3445995103): 상태 조회는 workInboxDashboardLectureStatus로 나뉘었다 — 예전 화면이 보내는 action:"status" 같은
    // 지원하지 않는 요청은 현황판을 보기 전에 400(달력을 붙이지 않음). 받는 것은 action 없음 또는 "add"뿐
    if (action !== undefined && action !== "add") throw new ApiError("지원하지 않는 요청입니다. 페이지를 새로 고친 뒤 다시 해 주세요.", 400);
    const userId = uid(ctx);
    const space = memberSpace(userId);
    const saved = savedDbBlock(userId, DASHBOARD_SETTINGS_KEY, space);
    if (!saved || saved.type !== "page" || typeof pageId !== "string" || saved.id !== pageId) throw new ApiError("업무 현황판에서만 쓸 수 있습니다.", 404);
    const lecture = savedLectureTable(userId, space.id);
    {
      if (!lecture) throw new ApiError("먼저 강의 일정을 가져와 주세요.", 409);
      try {
        return addLectureCalendar(ctx, userId, saved.id, lecture.id);
      } catch (e) {
        if (!(e instanceof DashboardLectureError)) throw e;
        if (e.code === "forbidden") throw new ApiError("이 현황판을 고칠 권한이 없습니다.", 403);
        if (e.code === "lecture_missing") throw new ApiError("강의 일정 표를 찾지 못했습니다. 페이지를 새로 고친 뒤 다시 해 주세요.", 409);
        throw new ApiError("업무 현황판을 찾지 못했습니다. 페이지를 새로 고친 뒤 다시 해 주세요.", 404);
      }
    }
  },

  /** U8-B 「할 일 플래너로 보내기」: mode "todos" = 체크 안 된 할 일 항목들, "page" = 이 페이지를 할 일 하나로,
   *  "rows" = 표에서 고른 행들(최대 50개, 행마다 마감일·우선순위 함께, 2026-11-15). 회원 본인 공간의 페이지만.
   *  플래너가 아직 가져가지 않은 같은 항목(같은 원본 주소 + 같은 제목)은 다시 보내지 않고 건너뛴다. */
  async workInboxSendToPlanner(ctx, { pageId, pageIds, mode }) {
    const userId = uid(ctx);
    const spaces = memberSpaceIds(userId);
    const space = memberSpace(userId);
    const own = (id: unknown) => {
      const b = getRecord<BlockRecord>("block", String(id ?? ""));
      return b && b.alive !== false && spaces.has(b.space_id) ? b : undefined;
    };
    const collectionOf = (b: BlockRecord) => (b.parent_table === "collection" ? getRecord<CollectionRecord>("collection", b.parent_id) : undefined);
    const urlOf = (b: BlockRecord) => `${APP_ORIGIN}${pageUrl(space, b.id)}`;
    let items: PlannerSend[];
    let origin = "";
    if (mode === "rows") {
      const ids = Array.isArray(pageIds) ? [...new Set(pageIds.map(String))] : [];
      if (!ids.length) throw new ApiError("보낼 행을 골라 주세요.", 400);
      if (ids.length > PLANNER_ROWS_LIMIT) throw new ApiError(`한 번에 ${PLANNER_ROWS_LIMIT}개까지 보낼 수 있습니다.`, 400);
      const rows = ids.map(own);
      if (rows.some((r) => !r)) throw new ApiError("보낼 행을 찾지 못했습니다. 목록을 새로 고친 뒤 다시 시도해 주세요.", 404);
      items = (rows as BlockRecord[]).map((r) => ({ ...pageAsTask(r, collectionOf(r)), sourceUrl: urlOf(r) }));
      const col = collectionOf(rows[0] as BlockRecord);
      origin = (col?.name ?? []).map((d) => d[0]).join("").trim() || "표";
    } else {
      const page = own(pageId);
      if (!page) throw new ApiError("보낼 페이지를 찾지 못했습니다.", 404);
      const sourceUrl = urlOf(page);
      items = mode === "page"
        ? [{ ...pageAsTask(page, collectionOf(page)), sourceUrl }]
        : uncheckedTodos((id) => getRecord<BlockRecord>("block", id), page).map((title) => ({ title, data: {}, sourceUrl }));
      if (!items.length) throw new ApiError("이 페이지에 체크하지 않은 할 일 항목이 없습니다.", 400);
      origin = (page.properties?.title ?? []).map((d) => d[0]).join("").trim() || "제목 없는 페이지";
    }
    const { data: waiting, error } = await createAdminClient().from("work_inbox").select("title, source_url")
      .eq("user_id", userId).eq("source_slug", "ai-work-workspace").eq("target_slug", "ai-task-planner").is("imported_at", null)
      .in("source_url", [...new Set(items.map((i) => i.sourceUrl))]);
    if (error) throw new ApiError("보낸 항목을 확인하지 못했습니다. 잠시 후 다시 시도해 주세요.", 502);
    const { send, skipped } = skipPendingPlanner(items, (waiting ?? []).map((w) => plannerKey(w.source_url as string | null, String(w.title ?? ""))));
    for (const t of send) {
      await sendToWorkInbox({ userId, sourceSlug: "ai-work-workspace", targetSlug: "ai-task-planner", kind: "task", title: t.title, bodyMd: `업무 워크스페이스 「${origin}」에서 보냄`, data: t.data, sourceUrl: t.sourceUrl })
        .catch((e) => { throw new ApiError(e instanceof Error ? e.message : "할 일 플래너로 보내지 못했습니다.", 502); });
    }
    return { count: send.length, skipped, plannerUrl: "https://ai-task-planner.buylife.xyz/dashboard" };
  },

  /** U9 「다른 프로그램으로 보내기」: 이 페이지 본문(회원이 읽을 수 있는 내용만, 마크다운)을 슬라이드·번역·문서 챗봇의 받은편지함으로 */
  async workInboxSendPage(ctx, { pageId, target }) {
    const userId = uid(ctx);
    const dest = SEND_TARGETS[String(target ?? "")];
    if (!dest) throw new ApiError("보낼 프로그램을 확인할 수 없습니다.", 400);
    const page = getRecord<BlockRecord>("block", String(pageId ?? ""));
    if (!page || page.alive === false || !memberSpaceIds(userId).has(page.space_id)) throw new ApiError("보낼 페이지를 찾지 못했습니다.", 404);
    const body = cleanPageMarkdownForSend(pageToMarkdown(page.id, mdSource(userId), { includeTitle: false, maxChars: SEND_MAX_CHARS }).markdown);
    if (!body) throw new ApiError("이 페이지에 보낼 내용이 없습니다.", 400);
    const space = memberSpace(userId);
    const title = (page.properties?.title ?? []).map((d) => d[0]).join("").trim().slice(0, 200) || "제목 없는 페이지";
    await sendToWorkInbox({ userId, sourceSlug: "ai-work-workspace", targetSlug: String(target), kind: "document", title, bodyMd: body, sourceUrl: `${APP_ORIGIN}${pageUrl(space, page.id)}` })
      .catch((e) => { throw new ApiError(e instanceof Error ? e.message : `${dest.name}(으)로 보내지 못했습니다.`, 502); });
    return { name: dest.name, url: dest.url };
  },

  /** 삭제(본인 줄만) */
  async workInboxDelete(ctx, { id }) {
    const userId = uid(ctx);
    const { error } = await createAdminClient().from("work_inbox").delete().eq("user_id", userId).eq("target_slug", TARGET).eq("id", String(id ?? ""));
    if (error) throw new ApiError("삭제하지 못했습니다. 잠시 후 다시 시도해 주세요.", 500);
    return { ok: true };
  },
};

/** 30일 자동 삭제(운영 정리 작업) — 생성 30일 지난 받은편지함 줄. 가져가 만든 페이지·표 행은 남는다.
 *  exempt: 30일 자동 삭제 예외 회원 id(관리자·시험 계정) — 이 회원들의 줄은 지우지 않는다. */
export async function runWorkInboxRetention(now = Date.now(), exempt: ReadonlySet<string> = new Set()): Promise<{ deleted: number }> {
  const cutoff = new Date(now - WORK_INBOX_RETENTION_DAYS * 86_400_000).toISOString();
  let q = createAdminClient().from("work_inbox").delete().lt("created_at", cutoff);
  const skip = exemptInFilter(new Set(exempt));
  if (skip) q = q.not("user_id", "in", skip);
  const { data, error } = await q.select("id");
  if (error) throw new Error(`work_inbox retention failed: ${error.message}`);
  return { deleted: data?.length ?? 0 };
}
