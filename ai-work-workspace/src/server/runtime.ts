// 원본 litpage 서버를 Next.js 라우트에서 부르기 위한 실행부.
// 원본 app.ts(Hono)가 하던 초기화(기능 명령 합치기·실시간 권한 연결)를 그대로 하되, 로그인은 AIMaster 통합 계정
// (Supabase 세션 + 프로그램 이용 권한)으로 바꾸고, 1단계에서 닫은 명령은 stagePolicy가 막는다.
import 'server-only';
import { handlers, ApiError, type Ctx } from '@/litpage/server/api/handlers.ts';
import { extraHandlers } from '@/litpage/server/api/extra.ts';
import { realtime } from '@/litpage/server/realtime.ts';
import { applyTransactions, blockRole, RecordMapBuilder, recordRole, setStrictUserVisibility, UserVisibility } from '@/litpage/server/records.ts';
import { redactDatabaseRecord } from '@/litpage/server/propaccess.ts';
import { getRecord, lockRecords, putRecord, tx, withRequestCache } from '@/litpage/server/db.ts';
import { createWorkspace } from '@/litpage/server/seed.ts';
import { KOREAN_TEAM, KOREAN_WELCOME } from './koreanSeed';
import { isSpaceMember } from '#shared/permissions.ts';
import type { BlockRecord, SpaceRecord, UserRecord, UserRootRecord, UserSettingsRecord } from '#shared/records.ts';
import { newId } from '#shared/ids.ts';
import { stageBlock, stageBodyBlock } from './stagePolicy';
import { installAutofillHook } from '@/litpage/server/ai/autofillAuto.ts';
import { workInboxHandlers } from './workInbox';
import { gmailHandlers } from './gmailHandlers'; // 2026-11-17 E4 Gmail(기능 스위치 기본 꺼짐)
import { receiptHandlers } from './receipts';
import { boltaHandlers } from './bolta';
import { boltaWebhookHandlers } from './boltaWebhook';
import { calendarHandlers } from './calendarSync';
import { collabHandlers } from './collabPoll';
import { portalHandlers } from './portal';
import { bookingHandlers } from './booking'; // 2026-11-17 E2 7-2 예약 링크(기능 스위치 기본 꺼짐 — 꺼져 있으면 모든 처리기 404·DB 0)
import { resolveInvitees, sharingChangeProblem } from './collab';
import { addOutlineBlock } from '@/litpage/server/api/modules/sidebar.ts';
import { db } from '@/litpage/server/db.ts';
import { memberSpaceIds } from './workInbox';
import './agentRuns'; // U12: 에이전트 백그라운드 실행을 주인 회원 본인 키로 감싸는 연결(불러오면 바로 설치됨)
import { notifyPrefHandlers } from './externalNotify';
import { aiModelPrefHandlers } from './aiModelPrefs'; // 2026-11-13: 자동화 알림·리마인더를 회원 본인 메일·카카오톡으로도(불러오면 바로 설치됨)
import { publicErrorFields } from '@/litpage/server/content/lectureImport/publicError.ts';
import { READ_ONLY_MEMBER_RPCS } from './readOnlyRpcs';
import { lecturePreviewKeyFromEnv } from './lecturePreviewKey';
import { searchPrefHandlers } from './searchPrefs'; // 2026-11-15 AI 비서 검색 도구 고르기

type Handler = (ctx: Ctx, body: any) => any | Promise<any>;

let ready = false;
function init() {
  if (ready) return;
  Object.assign(handlers, extraHandlers);
  installAutofillHook(); // U3: 원본은 AI 라우트 등록 때 켰음 — 데이터베이스 AI 자동 채우기(회원 본인 키로만 동작)
  setStrictUserVisibility(true); // U13: 다른 사용자 프로필은 같은 워크스페이스·함께 공유된 페이지 사람에게만
  realtime.setRoleResolver((table, rec, userId) => recordRole(table, rec, userId));
  realtime.setAccess({
    page: (pageId, userId) => blockRole(pageId, userId) !== 'none',
    space: (spaceId, userId) => isSpaceMember(getRecord<SpaceRecord>('space', spaceId), userId),
    view: (table, rec, userId) => (table === 'lit_user' ? new UserVisibility(userId).user(rec) : redactDatabaseRecord(table, rec, userId)),
  });
  ready = true;
}

export interface Member {
  id: string;
  email: string;
  name: string;
  /** 처음 사용자 레코드를 만들 때 메인 사이트 프로필 이름을 읽는다(없으면 name 사용) */
  resolveName?: () => Promise<string>;
}

/** 같은 회원의 첫 생성을 서버 인스턴스 사이에서 줄 세우는 거래 범위 잠금 키의 앞부분(연결 풀 transaction 모드에서도 안전 — COMMIT/ROLLBACK에 풀림) */
const MEMBER_CREATE_LOCK_PREFIX = 'aww-member-create:';

/**
 * 2026-11-21 WS-ENSURE-MEMBER-FIRST-CREATE: 첫 생성은 한 거래에서 — 회원 id 기준 advisory 잠금으로 같은 회원의 생성을 줄 세우고,
 * lit_user·user_root·user_settings를 잡아(요청 캐시도 비움 — 먼저 읽어 둔 「없음」을 버림) 최신 상태로 다시 확인한 뒤 없는 행만 만든다.
 * 세 행은 따로 판정한다 — lit_user가 이미 있어도(다른 서버가 먼저 만들었거나 예전 반쪽 데이터) 빠진 user_root·user_settings는 만든다.
 * 이미 있는 행·설정은 덮어쓰지 않는다(이미 있는 lit_user의 이메일·이름도 여기서는 건드리지 않음 — 이메일 맞추기는 ensureMember가
 * 다음 요청에서 최신 행을 다시 읽어 한다). 새 user_settings는 최종 기본값(한국어·서울 시간대)을 한 번에 쓴다. 실패하면 모두 되돌린다.
 * 경쟁 의미: 같은 회원의 생성은 advisory 잠금으로 한 줄로 서고, 잠금 뒤 다시 읽으므로 먼저 커밋한 쪽의 행이 그대로 남고 뒤쪽은 빠진 행만 채운다.
 * 행 잠금(lockRecords)은 정해진 순서로 잡으므로 환경설정 저장·강의 확정 잠금과 겹쳐도 기다릴 뿐 교착하지 않는다.
 */
function createMemberOnce(member: Member) {
  const id = member.id;
  tx(() => {
    db.prepare('SELECT pg_advisory_xact_lock(hashtext(?))').get(`${MEMBER_CREATE_LOCK_PREFIX}${id}`);
    const locked = lockRecords([{ table: 'lit_user', id }, { table: 'user_root', id }, { table: 'user_settings', id }]);
    const now = Date.now();
    const name = member.name;
    if (!locked.has(`lit_user\u0000${id}`)) {
      putRecord('lit_user', { id, version: 1, email: member.email.toLowerCase(), name, given_name: name, created_time: now, onboarding_completed: false } as UserRecord);
    }
    if (!locked.has(`user_root\u0000${id}`)) putRecord('user_root', { id, version: 1, space_views: [] } as UserRootRecord);
    // AIMaster 회원 기본값: 한국어 화면·서울 시간대(원본 createUser는 영어·서버 시간대 — Vercel 서버는 UTC)
    if (!locked.has(`user_settings\u0000${id}`)) {
      putRecord('user_settings', { id, version: 1, settings: { locale: 'ko-KR', time_zone: 'Asia/Seoul', start_day_of_week: 0, preferred_theme: 'system' } } as UserSettingsRecord);
    }
  });
}

/** AIMaster 회원이 처음 들어오면 원본 사용자 레코드(lit_user·user_root·user_settings)를 만든다. 셋 중 하나라도 빠졌으면 빠진 행만 채운다. 이메일이 바뀌면 맞춘다. */
export function ensureMember(member: Member) {
  const existing = getRecord<UserRecord>('lit_user', member.id);
  let current = existing;
  if (!existing || !getRecord('user_root', member.id) || !getRecord('user_settings', member.id)) {
    createMemberOnce(member);
    // 처음 만든 회원(또는 이번 잠금 안에서 다른 서버가 먼저 만든 회원)은 이메일을 여기서 다시 맞추지 않는다 — 먼저 커밋한 쪽 값을 보존하고 다음 요청에서 맞춘다
    if (!existing) return;
    // 2026-11-21 Master 검토(stale-row): existing은 잠금을 기다리기 전에 읽은 값이라 그사이 다른 연결이 고친 칸이 빠져 있다.
    // createMemberOnce의 lockRecords가 요청 캐시를 비웠으므로 여기서 다시 읽으면 잠근 뒤의 최신 lit_user — 이메일·version만 그 위에 바꾼다.
    current = getRecord<UserRecord>('lit_user', member.id);
    if (!current) return;
  }
  const email = member.email.toLowerCase();
  if (current && email && (current as { email?: string }).email !== email) {
    putRecord('lit_user', { ...current, email, version: (current.version ?? 0) + 1 } as UserRecord);
  }
}

/** 이식판에서 원본 명령 대신 쓰는 명령(돌려주는 모양은 원본과 같음) */
const OVERRIDES: Record<string, Handler> = {
  // U13: 「공유됨」에 다른 워크스페이스에서 나에게 페이지만 공유된 것도 함께(원본은 지금 워크스페이스 안만 찾아 게스트가 찾을 길이 없었음)
  getSharedWithMe(ctx, input) {
    if (!ctx.userId) throw new ApiError('Unauthorized', 401);
    const uid = ctx.userId;
    const base = (handlers as Record<string, Handler>).getSharedWithMe(ctx, input) as { pageIds: string[]; recordMap: any };
    const mine = memberSpaceIds(uid);
    const rows = db.prepare("SELECT data FROM records WHERE tbl = 'block' AND alive = 1 AND data LIKE ? ORDER BY last_edited_time DESC LIMIT 200").all(`%"user_id":"${uid}"%`) as { data: string }[];
    const rm = new RecordMapBuilder(uid);
    const extra: string[] = [];
    for (const r of rows) {
      const b = JSON.parse(r.data) as BlockRecord;
      if (b.type !== 'page' && b.type !== 'collection_view_page') continue;
      if (!b.space_id || mine.has(b.space_id) || base.pageIds.includes(b.id)) continue;
      if (!b.permissions?.some((p: any) => p.type === 'user_permission' && p.user_id === uid && p.role !== 'none')) continue;
      if (b.parent_table === 'block' && blockRole(b.parent_id, uid) !== 'none') continue;
      if (blockRole(b.id, uid) === 'none') continue;
      addOutlineBlock(b, rm);
      extra.push(b.id);
    }
    if (!extra.length) return base;
    const merged: any = { ...(base.recordMap ?? {}) };
    for (const [tbl, recs] of Object.entries(rm.map as any)) if (tbl !== '__version__') merged[tbl] = { ...(merged[tbl] ?? {}), ...(recs as object) };
    if ((rm.map as any).__version__) merged.__version__ = (rm.map as any).__version__;
    return { pageIds: [...base.pageIds, ...extra], recordMap: merged };
  },
  // U13 협업(2026-11-11): 초대는 AIMaster 회원 + 이 프로그램 이용 권한이 있는 사람만. 내부 사용자를 그 회원 id로 먼저 만든 뒤 원본 명령에 넘긴다
  async inviteMembers(ctx, input) {
    if (!ctx.userId) throw new ApiError('Unauthorized', 401);
    const people = await resolveInvitees(input?.emails, [], ctx.userId);
    for (const p of people) ensureMember(p);
    return handlers.inviteMembers(ctx, { ...input, emails: people.map((p) => p.email) });
  },
  async invitePagePermissions(ctx, input) {
    if (!ctx.userId) throw new ApiError('Unauthorized', 401);
    const people = await resolveInvitees(input?.emails, input?.userIds, ctx.userId);
    for (const p of people) ensureMember(p);
    // 워크스페이스 최상위 페이지의 권한 목록이 비어 있으면 「멤버 모두 각자 역할」이라는 뜻 — 사람만 넣으면 멤버·본인이 빠지므로
    // 화면 공유 메뉴(ShareMenu)처럼 먼저 「멤버 모두 편집 가능」 + 「공유하는 사람 전체 권한」을 넣는다
    const page = getRecord<BlockRecord>('block', String(input?.pageId ?? ''));
    if (page && page.parent_table === 'space' && !(page.permissions ?? []).length && blockRole(page.id, ctx.userId) !== 'none') {
      applyTransactions(ctx.userId, [{
        id: newId(), spaceId: page.space_id, debug: { userAction: 'invitePagePermissions' },
        operations: [{ pointer: { table: 'block', id: page.id, spaceId: page.space_id }, path: [], command: 'update', args: { permissions: [
          { type: 'space_permission', role: 'read_and_write', added_timestamp: Date.now() },
          { type: 'user_permission', role: 'editor', user_id: ctx.userId, added_timestamp: Date.now() },
        ] } }],
      }] as any, ctx.clientId);
    }
    return (handlers as Record<string, Handler>).invitePagePermissions(ctx, { ...input, emails: people.map((p) => p.email), userIds: [] });
  },
  // 한국어 환영 문서·팀 이름으로 워크스페이스를 만든다(원본 handlers.createWorkspace와 같은 결과 모양)
  createWorkspace(ctx, { name, icon }) {
    if (!ctx.userId) throw new ApiError('Unauthorized', 401);
    const { space } = createWorkspace(ctx.userId, String(name || '내 워크스페이스').slice(0, 200), icon, { welcome: KOREAN_WELCOME, team: KOREAN_TEAM });
    return { spaceId: space.id, recordMap: new RecordMapBuilder(ctx.userId).map };
  },
  // U7 업무 받은편지함(src/server/workInbox.ts)
  ...workInboxHandlers,
  // 영수증·세금계산서(2026-11-11, src/server/receipts.ts)
  ...receiptHandlers,
  ...boltaHandlers, // 2026-11-13: 볼타 세금계산서 발급(회원 본인 키)
  ...boltaWebhookHandlers, // 2026-11-13: 볼타 결과 자동 수신(웹훅 주소 만들기)
  ...notifyPrefHandlers, // 2026-11-13: 리마인더를 내 메일·카카오톡으로도(설정 읽기·저장)
  ...searchPrefHandlers, // 2026-11-15 AI 비서 「🔎 웹 검색 도구」 고르기(읽기·저장)
  ...aiModelPrefHandlers, // 2026-11-14: AI 비서 플랫폼별 기본 모델(설정 읽기·저장)
  // 구글 캘린더 연동(2026-11-11, src/server/calendarSync.ts)
  ...calendarHandlers,
  ...collabHandlers,
  ...portalHandlers, // 2026-11-17 E2 7-3 손님 포털(src/server/portal.ts, 기능 스위치 기본 꺼짐)
  ...bookingHandlers, // 2026-11-17 E2 7-2 예약 링크 회원 설정·목록(src/server/booking.ts)
  ...gmailHandlers, // 2026-11-17 E4 Gmail 상태·목록·받은 업무 넣기·끊기(src/server/gmailHandlers.ts, 꺼짐 기본)
};

/** 2026-11-13: /api/mcp(토큰으로 들어오는 외부 AI 도구)용 — 원본 서버 초기화만 */
export function initRuntime() {
  init();
}

/** U3: AI 스트림 라우트용 — 초기화와 회원 레코드 준비(RPC와 같은 순서). */
export async function readyMember(member: Member): Promise<Member> {
  init();
  if (member.resolveName && !getRecord<UserRecord>('lit_user', member.id)) member = { ...member, name: await member.resolveName() };
  ensureMember(member);
  return member;
}

export interface RpcResult {
  status: number;
  body: unknown;
}

/** 원본 /api/rpc/:name 과 같은 응답 모양({errorId, name, message})으로 처리한다. */
const PAGE_READ_RPCS = new Set(['getSite', 'getPublishedPage', 'loadPage', 'loadPageCached']); // publicPages.ts PUBLIC_RPCS와 같게
const IMPORT_RPCS = new Set(['importFiles', 'previewCsv', 'mergeCsv', 'previewLectureImport', 'commitLectureImport']); // 올린 파일을 읽는 가져오기 명령(import.ts uploadOf)
/**
 * 2026-11-20(WS-LECTURE-PREVIEW-ONLY): DB에 한 줄도 쓰지 않아야 하는 명령. 회원 레코드를 만들거나(`ensureMember`) 이메일을 맞추거나
 * 메인 사이트 이름을 읽지 않고, 이미 준비된 회원인지만 읽어서 확인한다. 준비되지 않은 회원은 403(평소 권한 오류와 같은 모양)으로 거절한다 —
 * 이 명령이 회원을 만들어 주지 않으므로, 워크스페이스를 한 번 열면(다른 명령) 준비된다. 다른 명령은 예전과 같다.
 */
// 목록은 ./readOnlyRpcs.ts(진입점과 함께 씀)

/**
 * 시험 전용 주입(강의 일정 미리보기·확정 저장): 서명 키·응답 예산. 운영 코드는 부르지 않는다. 운영(`NODE_ENV=production`)에서 부르면 멈춘다.
 * 2026-11-21 WS-LECTURE-KEY-LOCAL: 운영 경로는 서명 키를 환경변수 AWW_IMPORT_PREVIEW_KEY에서 읽는다(./lecturePreviewKey.ts — 형식이 어긋나면 키 없음).
 * 시험이 이 함수를 한 번이라도 부르면 그 뒤로는 주입한 키만 쓰고 환경변수는 보지 않는다(기존 시험과 격리) — 환경변수 경로를 시험할 때만 useEnv: true.
 */
let lectureTestOverrides: { key?: Uint8Array; budget?: number; useEnv?: boolean } | null = null;
export function setLecturePreviewTestOverrides(o: { key?: Uint8Array; budget?: number; useEnv?: boolean }) {
  if (process.env.NODE_ENV === 'production') throw new Error('test-only');
  lectureTestOverrides = { ...o };
}
/** 두 강의 명령의 서명 키: 시험 주입(환경변수 무시) 또는 환경변수 */
function lectureKeyFor(): Uint8Array | undefined {
  const o = lectureTestOverrides;
  if (o && !o.useEnv) return o.key;
  return o?.key ?? lecturePreviewKeyFromEnv();
}

export async function runRpc(name: string, body: unknown, member: Member, clientId?: string): Promise<RpcResult> {
  init();
  const handler: Handler | undefined = Object.hasOwn(OVERRIDES, name)
    ? OVERRIDES[name]
    : Object.hasOwn(handlers, name) ? (handlers as Record<string, Handler>)[name] : undefined;
  if (!handler) return { status: 404, body: { errorId: newId(), name: 'NotFound', message: 'Unknown endpoint' } };
  const blocked = stageBlock(name);
  if (blocked) return { status: blocked.status, body: { errorId: newId(), name: 'PermissionError', message: blocked.message } };
  const input = body && typeof body === 'object' && !Array.isArray(body) ? body : {};
  const blockedBody = stageBodyBlock(name, input);
  if (blockedBody) return { status: blockedBody.status, body: { errorId: newId(), name: 'PermissionError', message: blockedBody.message } };
  try {
    const result = await withRequestCache(async () => {
      if (READ_ONLY_MEMBER_RPCS.has(name)) {
        // 읽기만: 회원 레코드가 이미 있어야 한다(만들지도, 이메일을 맞추지도 않는다)
        if (!getRecord<UserRecord>('lit_user', member.id)) throw new ApiError('먼저 워크스페이스를 한 번 열어 계정을 준비한 뒤 다시 시도해 주세요.', 403);
      } else {
        if (member.resolveName && !getRecord<UserRecord>('lit_user', member.id)) member = { ...member, name: await member.resolveName() };
        ensureMember(member);
      }
      // 2026-11-15: 남의 게시 페이지를 회원 화면으로 열 때도 관리자 내리기·게시자 이용 기간 종료를 적용(publicPages.ts가 runtime을 불러오므로 여기서는 필요할 때만 동적으로 불러옴)
      if (PAGE_READ_RPCS.has(name)) {
        const { closedForOutsider } = await import('./publicPages');
        if (await closedForOutsider(name, input, member.id, memberSpaceIds(member.id))) throw new ApiError('이 페이지는 지금 볼 수 없습니다(관리자가 공개를 내렸거나 게시한 회원의 이용 기간이 끝났습니다).', 404);
      }
      if (name === 'submitFormResponse') {
        const { memberFormGate } = await import('./publicForms');
        const why = memberFormGate(name, input as Record<string, unknown>, member.id, memberSpaceIds(member.id));
        if (why) throw new ApiError(why, 429);
      }
      if (name === 'applyChanges') {
        const problem = sharingChangeProblem(input, {
          block: (id) => getRecord<BlockRecord>('block', id) as any,
          isMember: (sid, uid) => { const sp = getRecord<SpaceRecord>('space', sid); return !!sp && isSpaceMember(sp, uid); },
        });
        if (problem) throw new ApiError(problem, 403);
      }
      const ctx: Ctx = { userId: member.id, clientId: clientId?.slice(0, 100), secure: true, setCookie: () => {} };
      // 2026-11-19 WS-20261119-02: 가져오기 세 명령만 Storage에 둔 올린 파일을 읽을 수 있다(연결만 — 확인·호출은 import.ts)
      if (IMPORT_RPCS.has(name)) {
        const uid = member.id;
        ctx.loadStoredUpload = async (file, maxBytes) => (await import('./fileStorage')).readImportUpload(uid, file.storagePath, maxBytes);
      }
      if (name === 'previewLectureImport' || name === 'commitLectureImport') {
        const key = lectureKeyFor();
        if (key) ctx.lecturePreviewKey = key;
        if (lectureTestOverrides?.budget !== undefined) ctx.lectureResponseBudget = lectureTestOverrides.budget;
      }
      return handler(ctx, input);
    });
    return { status: 200, body: result ?? {} };
  } catch (e: any) {
    const st = typeof e?.status === 'number' && e.status >= 400 && e.status < 600 ? e.status : 500;
    const status = e instanceof ApiError ? e.status : st;
    if (status >= 500) console.error(`[api] ${name} failed`, e);
    else if (status === 403 || (status === 400 && name === 'applyChanges')) console.warn(`[authz] ${name} ${status} user=${member.id}: ${String(e?.message ?? '').slice(0, 300)}`);
    const kind = status === 401 ? 'UnauthorizedError' : status === 403 ? 'PermissionError' : status === 429 ? 'RateLimitedError' : status >= 500 ? 'InternalError' : 'ValidationError';
    // 내부 오류는 기록만 하고 SQL·스택은 보내지 않는다(원본과 같음)
    // 2026-11-20(플랜 §19-2): 선택 칸 code·detail·limit은 허용 목록으로 거른 것만, 500 이상에는 없음. extra가 없는 기존 오류는 예전과 같다
    const pub = publicErrorFields(status, e instanceof ApiError ? e.extra : undefined);
    return { status, body: { errorId: newId(), name: kind, message: status >= 500 ? '요청을 처리하는 중 문제가 생겼습니다. 잠시 후 다시 시도해 주세요.' : (e?.message ?? 'Error'), ...pub } };
  }
}

/**
 * 2026-11-14 공개 페이지 1단계(플랜 docs/PLAN_20261114_STORAGE_AND_PUBLIC.md B): 로그인 없는 방문자(사용자 없음)로 원본 명령을 실행한다.
 * 허용 명령·공개 여부·관리자 내리기·주인 이용 기간 확인은 부르는 쪽(src/server/publicPages.ts)이 끝낸 뒤 부른다.
 */
export async function runPublicRpc(name: string, body: unknown): Promise<RpcResult> {
  init();
  const handler: Handler | undefined = Object.hasOwn(handlers, name) ? (handlers as Record<string, Handler>)[name] : undefined;
  if (!handler) return { status: 404, body: { errorId: newId(), name: 'NotFound', message: 'Unknown endpoint' } };
  const input = body && typeof body === 'object' && !Array.isArray(body) ? body : {};
  try {
    const result = await withRequestCache(() => handler({ userId: null, secure: true, setCookie: () => {} } as unknown as Ctx, input));
    return { status: 200, body: result ?? {} };
  } catch (e: any) {
    const status = e instanceof ApiError ? e.status : 500;
    if (status >= 500) console.error(`[public] ${name} failed`, e);
    return { status: status >= 500 ? 500 : 404, body: { errorId: newId(), name: 'NotFound', message: '페이지를 찾을 수 없습니다.' } };
  }
}
