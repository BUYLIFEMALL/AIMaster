// U10 마무리(2026-11-13): 「📊 업무 현황판」 — 콘텐츠 캘린더·받은 업무 표·할 일을 한 페이지에서 본다.
// 템플릿은 회원마다 다른 표를 가리킬 수 없어서 서버 명령으로 만든다:
//  · 📅 콘텐츠 캘린더 / 📨 받은 업무 표 = 회원의 기존 표를 가리키는 「연결 보기」(원래 표의 보기를 복사, 데이터는 원래 표)
//  · ✅ 할 일 = 현황판 안의 새 표(상태·마감일·우선순위)
// 한 번 만든 현황판은 회원 설정(aww_work_dashboard)에 기억해 다시 누르면 그 페이지를 연다.
// 2026-11-21 WS-LECTURE-DASHBOARD-LOCAL(PLAN_20261120_NOTION_LECTURE_IMPORT §7): 새 현황판은 두 단(왼쪽 기존 내용, 오른쪽 「강의 일정」 달력
// 연결 보기 — 표가 없으면 안내). 기존 현황판은 자동으로 바꾸지 않고, 회원이 버튼을 눌렀을 때만 강의 달력 연결 보기를 한 번 붙인다.
import "server-only";
import { newId } from "#shared/ids.ts";
import type { Operation } from "#shared/ops.ts";
import type { RichText } from "#shared/richtext.ts";
import type { BlockRecord, CollectionViewRecord, SpaceRecord } from "#shared/records.ts";
import { roleAtLeast } from "#shared/permissions.ts";
import { getRecord, lockRecords, tx } from "@/litpage/server/db.ts";
import { applyTransactions, blockRole, RecordMapBuilder } from "@/litpage/server/records.ts";
import { OpsBuilder, dayOffset, type Spec } from "@/litpage/server/content/spec.ts";
import { spaceViewOf } from "@/litpage/server/ai/edit.ts";

export const DASHBOARD_SETTINGS_KEY = "aww_work_dashboard";
export const DASHBOARD_TITLE = "📊 업무 현황판";

const H2 = (s: string): Spec => ({ type: "sub_header", text: s });
const T = (s: string | RichText): Spec => ({ type: "text", text: s });
const link = (label: string, href: string): RichText => [[label, [["a", href]]]];

/** 원래 표(데이터베이스 블록)를 가리키는 연결 보기 블록 + 보기 복사 작업들. parentId = 연결 보기를 담을 블록(기본은 페이지, 두 단이면 그 단) */
export function linkedViewOps(source: BlockRecord, blockId: string, pageId: string, spaceId: string, userId: string, now = Date.now(), parentId = pageId): Operation[] {
  const collectionId = String(source.collection_id ?? "");
  const pointer = { id: collectionId, table: "collection", spaceId };
  const meta = {
    space_id: spaceId, alive: true,
    created_time: now, created_by_id: userId, created_by_table: "lit_user",
    last_edited_time: now, last_edited_by_id: userId, last_edited_by_table: "lit_user",
  };
  const ops: Operation[] = [];
  const viewIds: string[] = [];
  for (const vid of source.view_ids ?? []) {
    const v = getRecord<CollectionViewRecord>("collection_view", vid);
    if (!v || v.alive === false) continue;
    const id = newId();
    viewIds.push(id);
    const { version: _v, ...rest } = v as CollectionViewRecord & { version?: number };
    ops.push({
      pointer: { table: "collection_view", id, spaceId },
      path: [],
      command: "set",
      args: { ...rest, id, parent_id: blockId, parent_table: "block", alive: true, space_id: spaceId, format: { ...(v.format ?? {}), collection_pointer: pointer } },
    });
  }
  ops.push({
    pointer: { table: "block", id: blockId, spaceId },
    path: [],
    command: "set",
    args: { id: blockId, type: "collection_view", collection_id: collectionId, view_ids: viewIds, format: { collection_pointer: pointer }, parent_id: parentId, parent_table: "block", ...meta },
  });
  return ops;
}

/** 현황판 페이지를 「내 페이지」 맨 위에 만든다. calendar·inbox·lecture = 원래 표 블록(받은 업무·강의 일정 표는 아직 없을 수 있음).
 *  두 단: 왼쪽(넓게) 안내·콘텐츠 캘린더·받은 업무·할 일, 오른쪽 강의 일정 달력(없으면 안내 — 위 「강의 일정 가져오기」 버튼). */
export function createDashboard(ctx: { clientId?: string }, userId: string, space: SpaceRecord, calendar: BlockRecord, inbox: BlockRecord | undefined, lecture?: BlockRecord): string {
  const b = new OpsBuilder(space.id, userId);
  const calId = newId();
  const inboxId = newId();
  const lectureId = newId();
  const leftId = newId();
  const rightId = newId();
  const left: Spec[] = [
    { type: "callout", icon: "💡", text: [["콘텐츠 캘린더·받은 업무 표·할 일을 한곳에서 봅니다. 위 두 표는 원래 표를 그대로 보여 주는 「연결 보기」라 여기서 고쳐도 원래 표가 바뀝니다. 새로 들어온 항목은 "], ...link("📨 받은 업무", "/inbox"), [" 화면에서 넣으세요."]], format: { block_color: "gray_background" } },
    // 2026-11-13: 표에 제목이 붙어 나오므로 소제목은 두지 않는다(「할 일 / 할 일」 겹침 수정)
    { type: "text", id: calId, text: "" }, // 아래 연결 보기로 바뀜
    ...(inbox ? [] : [H2("📨 받은 업무 표")]),
    inbox
      ? { type: "text", id: inboxId, text: "" }
      : T([["아직 받은 업무 표가 없습니다. "], ...link("📨 받은 업무", "/inbox"), [" 화면에서 항목의 「표에 행으로 넣기」를 한 번 누르면 표가 생기고, 그 뒤 이 현황판을 다시 만들면 여기에 보입니다."]]),
    {
      type: "collection_view",
      db: {
        name: "✅ 할 일",
        schema: {
          title: { name: "할 일", type: "title" },
          dSta: { name: "상태", type: "status", options: ["할 일", "진행 중", "완료"] },
          dDue: { name: "마감일", type: "date" },
          dPri: { name: "우선순위", type: "select", options: [{ value: "높음", color: "red" }, { value: "보통", color: "yellow" }, { value: "낮음", color: "gray" }] },
        },
        rows: [{ values: { title: "(예시) 이번 주 발행 글 확인하기", dSta: "할 일", dDue: { date: dayOffset(2) }, dPri: "보통" } }],
        views: [
          { type: "board", name: "상태별", groupBy: "dSta", visible: ["dDue", "dPri"] },
          { type: "table", name: "전체", sort: [{ property: "dDue", direction: "ascending" }] },
        ],
      },
    },
  ];
  const right: Spec[] = lecture
    ? [{ type: "text", id: lectureId, text: "" }] // 아래 강의 일정 연결 보기로 바뀜
    : [{ type: "text", text: LECTURE_HINT, format: { [LECTURE_HINT_FLAG]: true } }];
  const children: Spec[] = [
    {
      type: "column_list",
      children: [
        { type: "column", id: leftId, format: { column_ratio: 0.62 }, children: left },
        { type: "column", id: rightId, format: { column_ratio: 0.38, [LECTURE_SLOT_FLAG]: true }, children: right },
      ],
    },
  ];
  // 2026-11-17 주인님 지시 「화면에 꽉 차게」: 노션처럼 「전체 너비」로 만든다(··· 메뉴에서 끌 수 있음)
  const pageId = b.block({ type: "page", text: DASHBOARD_TITLE, icon: "📊", format: { page_full_width: true }, children }, space.id, "space");
  const now = Date.now();
  const ops = [...b.ops, ...linkedViewOps(calendar, calId, pageId, space.id, userId, now, leftId)];
  if (inbox) ops.push(...linkedViewOps(inbox, inboxId, pageId, space.id, userId, now, leftId));
  if (lecture) ops.push(...linkedViewOps(lecture, lectureId, pageId, space.id, userId, now, rightId));
  const sv = spaceViewOf(userId, space.id);
  if (sv) ops.push({ pointer: { table: "space_view", id: sv.id, spaceId: space.id }, path: ["private_pages"], command: "listBefore", args: { id: pageId } });
  applyTransactions(userId, [{ id: newId(), spaceId: space.id, debug: { userAction: "awwWorkDashboard" }, operations: ops }], ctx.clientId);
  return pageId;
}

/** 2026-11-17: 전체 너비가 생기기 전에 만든 현황판 — 회원이 한 번도 켜고 끄지 않았을 때(값 없음)만 한 번 켠다. 직접 끈 회원(false)은 그대로 */
export function ensureDashboardFullWidth(ctx: { clientId?: string }, userId: string, page: BlockRecord): void {
  if ((page.format as Record<string, unknown> | undefined)?.page_full_width !== undefined) return;
  applyTransactions(userId, [{ id: newId(), spaceId: page.space_id, debug: { userAction: "awwWorkDashboardFullWidth" }, operations: [
    { pointer: { table: "block", id: page.id, spaceId: page.space_id }, path: ["format"], command: "update", args: { page_full_width: true } },
  ] }], ctx.clientId);
}

/* ── 2026-11-21 강의 일정 달력(§7) ───────────────────────────────────────────── */

/** 새 두 단의 오른쪽 단 표시(강의 달력을 넣을 자리)·그 단의 안내 글 표시 */
export const LECTURE_SLOT_FLAG = "aww_lecture_slot";
export const LECTURE_HINT_FLAG = "aww_lecture_hint";
export const LECTURE_HINT = "🎓 강의 일정을 가져오면 여기에 달력이 보입니다. 위 「강의 일정 가져오기」 버튼으로 노션에서 내보낸 CSV를 한 번 가져오세요.";
/** 현황판 아래를 훑는 블록 수 상한(무한 순환·지나치게 큰 페이지 방지) */
const SCAN_MAX = 5000;

const alive = (b: BlockRecord | undefined): b is BlockRecord => !!b && b.alive !== false;

/** 현황판 아래 살아 있는 블록들(부모 → 자식 순서, 부모 표시가 이 현황판 쪽으로 이어지는 것만) */
function dashboardBlocks(page: BlockRecord): BlockRecord[] {
  const out: BlockRecord[] = [];
  const seen = new Set<string>([page.id]);
  const queue: { id: string; parent: string }[] = (page.content ?? []).map((id) => ({ id, parent: page.id }));
  while (queue.length && out.length < SCAN_MAX) {
    const { id, parent } = queue.shift()!;
    if (seen.has(id)) continue;
    seen.add(id);
    const b = getRecord<BlockRecord>("block", id);
    if (!alive(b) || b.parent_id !== parent || b.space_id !== page.space_id) continue;
    out.push(b);
    // 연결 보기·표 안(행)은 훑지 않는다 — 현황판 배치 블록만
    if (b.type === "collection_view" || b.type === "collection_view_page" || b.type === "page") continue;
    for (const c of b.content ?? []) queue.push({ id: c, parent: b.id });
  }
  return out;
}

export interface LectureCalendarState {
  /** 이 공간의 강의 일정 표(본인 설정·같은 공간·살아 있음·읽기 권한)가 있는가 */
  lecture: boolean;
  /** 현황판에 그 표를 가리키는 살아 있는 연결 보기가 이미 있는가(새 두 단에 처음부터 넣은 것 포함) */
  attached: boolean;
}

/** 현황판에 붙은 강의 달력 연결 보기 — 원래 표의 collection을 가리키는 살아 있는 collection_view 블록 */
export function attachedLectureView(page: BlockRecord, lecture: BlockRecord): BlockRecord | undefined {
  const cid = lecture.collection_id;
  if (!cid) return undefined;
  return dashboardBlocks(page).find((b) => b.type === "collection_view" && b.collection_id === cid);
}

/** 읽기만 — 쓰기 0 */
export function lectureCalendarState(userId: string, page: BlockRecord, lecture: BlockRecord | undefined): LectureCalendarState {
  const usable = lecture && roleAtLeast(blockRole(lecture.id, userId), "reader") ? lecture : undefined;
  return { lecture: !!usable, attached: !!(usable && attachedLectureView(page, usable)) };
}

/** 넣을 자리: 새 두 단의 오른쪽 단(표시가 있고 현황판 바로 아래 단 목록의 단) — 없으면 페이지 끝 */
function lectureSlot(page: BlockRecord): { slot?: BlockRecord; hint?: BlockRecord } {
  const blocks = dashboardBlocks(page);
  const slot = blocks.find((b) => b.type === "column" && (b.format as Record<string, unknown> | undefined)?.[LECTURE_SLOT_FLAG] === true
    && getRecord<BlockRecord>("block", String(b.parent_id))?.parent_id === page.id);
  if (!slot) return {};
  const hint = blocks.find((b) => b.parent_id === slot.id && (b.format as Record<string, unknown> | undefined)?.[LECTURE_HINT_FLAG] === true);
  return { slot, hint };
}

/**
 * 「오른쪽에 강의 일정 달력 넣기」 — 회원이 누를 때만. 한 트랜잭션에서 현황판·넣을 자리·안내 글·강의 표를 잠근 뒤 다시 확인해
 * 이미 붙어 있으면 0쓰기(멱등), 아니면 연결 보기 하나를 새 두 단의 오른쪽 단(있으면, 안내 글은 숨김) 또는 페이지 끝에 붙인다.
 * 현황판 편집 권한·강의 표 읽기 권한이 없으면 거절. 회원 설정은 쓰지 않는다(붙었는지는 현황판의 실제 블록으로 판단).
 */
export function addLectureCalendar(ctx: { clientId?: string }, userId: string, pageId: string, lectureId: string): { added: boolean; blockId: string; recordMap?: unknown } {
  const pre = getRecord<BlockRecord>("block", pageId);
  const preSlot = alive(pre) ? lectureSlot(pre) : {};
  return tx(() => {
    const ptrs = [{ table: "block", id: pageId }, { table: "block", id: lectureId }];
    if (preSlot.slot) ptrs.push({ table: "block", id: preSlot.slot.id });
    if (preSlot.hint) ptrs.push({ table: "block", id: preSlot.hint.id });
    lockRecords(ptrs);
    const locked = new Set(ptrs.map((p) => `${p.table}\u0000${p.id}`));
    const page = getRecord<BlockRecord>("block", pageId);
    const lecture = getRecord<BlockRecord>("block", lectureId);
    if (!alive(page) || page.type !== "page") throw new DashboardLectureError("dashboard_missing");
    if (!roleAtLeast(blockRole(page.id, userId), "editor")) throw new DashboardLectureError("forbidden");
    if (!alive(lecture) || lecture.space_id !== page.space_id || lecture.type !== "collection_view_page" || !lecture.collection_id) throw new DashboardLectureError("lecture_missing");
    if (!roleAtLeast(blockRole(lecture.id, userId), "reader")) throw new DashboardLectureError("forbidden");
    const existing = attachedLectureView(page, lecture);
    if (existing) return { added: false, blockId: existing.id };
    // 잠근 뒤 다시 찾은 자리가 잠근 자리와 같을 때만 그 단에 넣는다(아니면 페이지 끝 — 잠그지 않은 블록은 쓰지 않음)
    const { slot, hint } = lectureSlot(page);
    const useSlot = slot && locked.has(`block\u0000${slot.id}`) ? slot : undefined;
    const parent = useSlot ?? page;
    const blockId = newId();
    const ops: Operation[] = [
      ...linkedViewOps(lecture, blockId, page.id, page.space_id, userId, Date.now(), parent.id),
      { pointer: { table: "block", id: parent.id, spaceId: page.space_id }, path: ["content"], command: "listAfter", args: { id: blockId } },
    ];
    if (useSlot && hint && locked.has(`block\u0000${hint.id}`)) {
      ops.push({ pointer: { table: "block", id: hint.id, spaceId: page.space_id }, path: [], command: "update", args: { alive: false } });
      ops.push({ pointer: { table: "block", id: useSlot.id, spaceId: page.space_id }, path: ["content"], command: "listRemove", args: { id: hint.id } });
    }
    const changes = applyTransactions(userId, [{ id: newId(), spaceId: page.space_id, debug: { userAction: "awwWorkDashboardLecture" }, operations: ops }], ctx.clientId, { userInitiated: true, prelocked: locked });
    const rm = new RecordMapBuilder(userId);
    for (const ch of changes) rm.add(ch.table, ch.record);
    return { added: true, blockId, recordMap: rm.map };
  });
}

/** 공개 사유 코드만 싣는 오류(부르는 쪽이 ApiError로 바꾼다) */
export class DashboardLectureError extends Error {
  constructor(public code: "dashboard_missing" | "lecture_missing" | "forbidden") {
    super(code);
  }
}
