// Access requests :  "Request access" from the no-access screen,  "Request edit access" for
// people who can only view/comment,  non-member requests (Settings › Security › "Allow non-members to
// request page access", space.settings.allow_access_requests),  approve/deny in the Inbox, and 
// "Request" to join a closed teamspace (teamspace owners approve).
//
// A request is a row in `access_requests`; approvers get an Inbox item (`access_requested` / `team_join_requested`)
// whose activity carries the request id and status. Resolving updates every approver's item ("Approved by … on …")
// and notifies the requester (`access_granted` / `team_join_approved`). Page access is granted as an explicit
// user permission on the page through applyTransactions as the approver, so the usual sharing rules (full access,
// workspace guest policy) apply to approvals too.
import { newId } from '#shared/ids.ts';
import { isRestrictedMember, isSpaceAdmin, isSpaceMember, roleAtLeast, teamJoinMode, teamMembership } from '#shared/permissions.ts';
import type { BaseRecord, BlockRecord, NotificationRecord, Permission, Role, SpaceRecord, SpaceViewRecord, Table, TeamRecord } from '#shared/records.ts';
import { afterCommit, db, findUserIdByEmail, getRecord, lockRecords, lockRecordsMixed, tx } from '../../db.ts';
import { createUser, saveRecord } from '../../seed.ts';
import { ApiError, type Ctx } from '../handlers.ts';
import { RecordMapBuilder, applyTransactions, blockRole } from '../../records.ts';
import { realtime } from '../../realtime.ts';
import { hit, RateLimitError } from '../../ratelimit.ts';
import { policyProblem, restrictedPageAddProblem } from '../../policy.ts';
import { pushNotification, spaceViewOf, updateNotification } from '../../notify.ts';
import { blockAncestors } from './sharing.ts';

type Handler = (ctx: Ctx, body: any) => any;

db.exec(`
CREATE TABLE IF NOT EXISTS access_requests (
  id TEXT PRIMARY KEY,
  kind TEXT NOT NULL,
  target_id TEXT NOT NULL,
  space_id TEXT,
  requester_id TEXT NOT NULL,
  message TEXT,
  role TEXT,
  status TEXT NOT NULL,
  created_time INTEGER NOT NULL,
  resolved_by TEXT,
  resolved_time INTEGER
);
CREATE INDEX IF NOT EXISTS idx_access_requests_target ON access_requests(target_id, status);
CREATE INDEX IF NOT EXISTS idx_access_requests_requester ON access_requests(requester_id, kind, target_id);
`);
// v2: extra request data (guest invite emails)
if (!(db.prepare('PRAGMA table_info(access_requests)').all() as { name: string }[]).some((c) => c.name === 'data')) {
  db.exec('ALTER TABLE access_requests ADD COLUMN data TEXT');
}

export type RequestKind = 'page_access' | 'page_edit' | 'team_join' | 'guest_invite';
export type RequestStatus = 'pending' | 'approved' | 'denied';

export interface AccessRequest {
  id: string;
  kind: RequestKind;
  targetId: string;
  spaceId: string | null;
  requesterId: string;
  message: string;
  role: string | null;
  status: RequestStatus;
  createdTime: number;
  resolvedBy: string | null;
  resolvedTime: number | null;
  data?: { emails?: string[]; restricted?: boolean } | null;
}

const PAGE_ROLES = new Set(['editor', 'read_and_write', 'comment_only', 'reader']);
const MAX_MESSAGE = 1000;
const MAX_APPROVERS = 20;

function requireUser(ctx: Ctx): string {
  if (!ctx.userId) throw new ApiError('Unauthorized', 401);
  return ctx.userId;
}

function rowToRequest(r: any): AccessRequest {
  return {
    id: r.id, kind: r.kind, targetId: r.target_id, spaceId: r.space_id, requesterId: r.requester_id, message: r.message ?? '', role: r.role,
    status: r.status, createdTime: r.created_time, resolvedBy: r.resolved_by, resolvedTime: r.resolved_time,
    data: r.data ? (JSON.parse(r.data) as AccessRequest['data']) : null,
  };
}

export function getRequest(id: string): AccessRequest | null {
  const r = db.prepare('SELECT * FROM access_requests WHERE id = ?').get(String(id ?? ''));
  return r ? rowToRequest(r) : null;
}

export function pendingRequest(kind: RequestKind, targetId: string, requesterId: string): AccessRequest | null {
  const r = db.prepare("SELECT * FROM access_requests WHERE kind = ? AND target_id = ? AND requester_id = ? AND status = 'pending' ORDER BY created_time DESC LIMIT 1")
    .get(kind, targetId, requesterId);
  return r ? rowToRequest(r) : null;
}

function createRequest(r: Omit<AccessRequest, 'id' | 'status' | 'createdTime' | 'resolvedBy' | 'resolvedTime'>): AccessRequest {
  const req: AccessRequest = { ...r, id: newId(), status: 'pending', createdTime: Date.now(), resolvedBy: null, resolvedTime: null };
  db.prepare('INSERT INTO access_requests (id, kind, target_id, space_id, requester_id, message, role, status, created_time, data) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)')
    .run(req.id, req.kind, req.targetId, req.spaceId, req.requesterId, req.message, req.role, req.status, req.createdTime, req.data ? JSON.stringify(req.data) : null);
  return req;
}

function setStatus(id: string, status: RequestStatus, by: string, role: string | null) {
  db.prepare('UPDATE access_requests SET status = ?, resolved_by = ?, resolved_time = ?, role = COALESCE(?, role) WHERE id = ?').run(status, by, Date.now(), role, id);
}

/** Inbox items that carry this request (one per approver). */
function requestNotifications(requestId: string): NotificationRecord[] {
  return (db.prepare(`SELECT data FROM records WHERE tbl = 'notification' AND json_extract(data, '$.activity.request_id') = ?`).all(requestId) as { data: string }[])
    .map((r) => JSON.parse(r.data) as NotificationRecord);
}

function markResolved(req: AccessRequest, status: RequestStatus, by: string, role: string | null, opts: { deferPush?: boolean } = {}) {
  const now = Date.now();
  for (const n of requestNotifications(req.id)) {
    updateNotification(n.id, { activity: { status, resolved_by_id: by, resolved_time: now, granted_role: role } }, opts);
  }
}

/** WS-TEAM-JOIN-REQUEST-DECISION: 거래 안에서 요청 행을 실제로 잠그고 최신 값을 돌려준다(없으면 null). */
function lockRequest(id: string): AccessRequest | null {
  const r = db.prepare('SELECT * FROM access_requests WHERE id = ? FOR UPDATE').get(id);
  return r ? rowToRequest(r) : null;
}

/** 대기 중일 때만 결정을 적는다(잠근 뒤에도 조건을 남겨 두 번 결정되지 않게). */
function decidePending(id: string, status: RequestStatus, by: string, role: string | null) {
  db.prepare("UPDATE access_requests SET status = ?, resolved_by = ?, resolved_time = ?, role = COALESCE(?, role) WHERE id = ? AND status = 'pending'").run(status, by, Date.now(), role, id);
}

/** Persist server-side record changes and broadcast them (memberships the requester can't write themselves). */
function commit(items: { table: Table; record: BaseRecord }[]) {
  const changes = items.map((it) => {
    const saved = saveRecord(it.table, it.record);
    return { table: it.table, record: saved, spaceId: (saved as any).space_id ?? (it.table === 'space' ? saved.id : null) };
  });
  // WS-TEAM-JOIN-REQUEST-LOCK: 거래 안이면 COMMIT 뒤에만 알린다(되돌려진 변경을 알리지 않음), 거래 밖이면 바로
  afterCommit(() => realtime.broadcastChanges(changes as any));
  return changes;
}

// ---------------------------------------------------------------- pages
/** People who can approve page access: explicit full-access holders on the page or its ancestors, teamspace owners,
 *  the page creator (when they still have full access), else workspace owners with full access. */
export function pageApprovers(page: BlockRecord, requesterId: string): string[] {
  const out = new Set<string>();
  const chain = [page, ...blockAncestors(page)];
  for (const b of chain) for (const p of b.permissions ?? []) if (p.type === 'user_permission' && p.user_id && p.role === 'editor') out.add(p.user_id);
  const root = chain[chain.length - 1];
  if (root?.parent_table === 'team') {
    for (const m of getRecord<TeamRecord>('team', root.parent_id)?.membership ?? []) if (m.role === 'owner') out.add(m.user_id);
  }
  if (page.created_by_id) out.add(page.created_by_id);
  const ok = (u: string) => u !== requesterId && !!getRecord('lit_user', u) && blockRole(page.id, u) === 'editor';
  let list = [...out].filter(ok);
  if (!list.length) {
    const space = getRecord<SpaceRecord>('space', page.space_id);
    list = (space?.permissions ?? []).filter((p) => p.type === 'user_permission' && p.user_id && ((p.role as string) === 'owner' || (p.role as string) === 'membership_admin')).map((p) => p.user_id!).filter(ok);
  }
  return list.slice(0, MAX_APPROVERS);
}

function pageTitleOf(b: BlockRecord): string {
  const t = b.properties?.title;
  return Array.isArray(t) ? t.map((d) => (typeof d?.[0] === 'string' ? d[0] : '')).join('').replace(/[‣⁍]/g, '') : '';
}

/** What the current user can do about a page they opened (no-access screen, read-only banner, Share menu). */
function pageAccessState(uid: string | null, pageId: string) {
  const page = getRecord<BlockRecord>('block', pageId);
  if (!page) return { state: 'missing' as const };
  const role = blockRole(page.id, uid);
  const space = getRecord<SpaceRecord>('space', page.space_id);
  const member = !!uid && isSpaceMember(space, uid);
  if (role !== 'none') {
    const canAskEdit = !!uid && page.alive !== false && (role === 'reader' || role === 'comment_only' || role === ('content_only_editor' as Role));
    return {
      state: 'ok' as const, role, inTrash: page.alive === false,
      canRequestEdit: canAskEdit && pageApprovers(page, uid!).length > 0,
      editRequested: !!uid && !!pendingRequest('page_edit', page.id, uid),
    };
  }
  const allowed = member || !policyProblem(space, 'access_request', uid);
  return {
    state: 'no_access' as const,
    inTrash: page.alive === false,
    loggedIn: !!uid,
    isMember: member,
    // the workspace name only for its members (others learn nothing about where the page lives)
    workspaceName: member ? space?.name ?? null : null,
    canRequest: !!uid && page.alive !== false && allowed && pageApprovers(page, uid!).length > 0,
    requestsDisabled: !!uid && !allowed,
    requested: !!uid && !!pendingRequest('page_access', page.id, uid),
  };
}

/** 페이지 요청 결정 의도(WS-PAGE-REQUEST-DECISION): 대기 요청의 승인/거절(decide) 또는 이미 승인된 요청의 역할 바꾸기(change_role). */
// ---------------------------------------------------------------- 상위 페이지(조상) 판정 범위 잠금
// 2026-11-28(WS-ANCESTOR-LOCK-IMPLEMENT, Master `msg_2c43b85210c4`, 플랜 PLAN_20261125_ANCESTOR_PERMISSION_LOCK §8 안 1): 접근 요청 결정·게스트
// 초대 결정만. 두 결정은 blockRole(=effectiveRole)로 상위 페이지·데이터베이스 컬렉션·마지막 팀과 권한 목록의 team_permission 팀을 읽는다.
// 그 줄들을 대상 page·space(FOR UPDATE)와 함께 한 번의 정렬 순서로 FOR SHARE로 잡고(lockRecordsMixed), 잠근 뒤 같은 거래에서 범위를 다시
// 모아 달라졌거나(이동·끊기·팀 변경) 잠그지 못한 줄이 있으면 409·쓰기 0. 결정끼리는 공유 잠금이라 서로 막지 않고, 조상을 FOR UPDATE로 고치는
// 편집기 쓰기만 결정이 끝날 때까지 기다린다. 쓰기용 prelocked에는 FOR UPDATE 키만 넘긴다. 편집기 쓰기 전체·되살리기는 범위 밖.
const ANCESTOR_LOCK_LIMIT = 2000;
type DecisionScope = { pointers: { table: Table; id: string }[]; signature: string };

/** effectiveRole(shared/permissions.ts)이 대상 페이지 판정에 읽는 줄의 목록 — 같은 멈춤 조건(끊긴 페이지·space·team·순환·2,000단계) */
export function decisionScope(pageId: string): DecisionScope {
  const pointers: { table: Table; id: string }[] = [];
  const steps: string[] = [];
  const seenKey = new Set<string>();
  const add = (table: Table, id: unknown) => {
    if (typeof id !== 'string' || !id) return;
    const k = `${table}\u0000${id}`;
    if (seenKey.has(k)) return;
    seenKey.add(k);
    if (getRecord(table, id)) pointers.push({ table, id });
  };
  const teamPerms = (b: BlockRecord) => {
    for (const p of (b.permissions ?? []) as { type?: string; team_id?: unknown }[]) if (p?.type === 'team_permission') add('team', p.team_id);
  };
  let cur = getRecord<BlockRecord>('block', pageId);
  const seen = new Set<string>();
  while (cur && !seen.has(cur.id) && seen.size < ANCESTOR_LOCK_LIMIT) {
    seen.add(cur.id);
    steps.push(`block:${cur.id}@${cur.space_id}`);
    if (cur.id !== pageId) add('block', cur.id);
    add('space', cur.space_id);
    teamPerms(cur);
    if ((cur as { permissions_unlinked?: boolean }).permissions_unlinked) { steps.push('end:unlinked'); break; }
    if (cur.parent_table === 'space') { steps.push(`end:space:${cur.parent_id}`); break; }
    if (cur.parent_table === 'team') { add('team', cur.parent_id); steps.push(`end:team:${cur.parent_id}`); break; }
    if (cur.parent_table === 'collection') {
      const c = getRecord<BaseRecord & { parent_id?: string }>('collection', cur.parent_id);
      add('collection', cur.parent_id);
      steps.push(`collection:${cur.parent_id}>${c?.parent_id ?? ''}`);
      cur = c?.parent_id ? getRecord<BlockRecord>('block', c.parent_id) : undefined;
      continue;
    }
    if (cur.parent_table === 'block') { cur = getRecord<BlockRecord>('block', cur.parent_id); continue; }
    steps.push(`end:${String(cur.parent_table)}`);
    break;
  }
  if (!cur) steps.push('end:missing');
  return { pointers, signature: steps.join('|') + '#' + pointers.map((p) => `${p.table}:${p.id}`).sort().join(',') };
}

/** 대상 page·space를 FOR UPDATE, 판정 범위를 FOR SHARE로 한 번에 잠근다. 돌려주는 집합은 FOR UPDATE로 잡힌 키만(쓰기용 prelocked). */
function lockDecision(page0: BlockRecord): { exclusive: ReadonlySet<string>; scope0: DecisionScope; shared: ReadonlySet<string> } {
  const scope0 = decisionScope(page0.id);
  const lk = lockRecordsMixed([{ table: 'block', id: page0.id }, { table: 'space', id: page0.space_id }], scope0.pointers, ANCESTOR_LOCK_LIMIT);
  if (lk.overflow) throw new ApiError('This page is nested too deeply to decide here. Move it higher and try again.', 409);
  return { exclusive: lk.exclusive, scope0, shared: lk.shared };
}

/** 잠근 뒤 같은 거래에서 범위를 다시 모아, 잠그기 전과 같고 모든 줄이 실제로 잠겼는지 확인한다(아니면 409·쓰기 0). */
function recheckDecisionScope(pageId: string, l: { exclusive: ReadonlySet<string>; scope0: DecisionScope; shared: ReadonlySet<string> }) {
  const now = decisionScope(pageId);
  const held = (k: string) => l.shared.has(k) || l.exclusive.has(k);
  if (now.signature !== l.scope0.signature || !now.pointers.every((p) => held(`${p.table}\u0000${p.id}`))) {
    throw new ApiError('This page moved or its sharing changed. Refresh and try again.', 409);
  }
}

type PageDecision = { intent: 'decide'; approve: boolean; roleIn: unknown } | { intent: 'change_role'; roleIn: unknown; expectRole: unknown };

function pageRoleOf(v: unknown): Role | null {
  const s = typeof v === 'string' ? v.trim() : '';
  return PAGE_ROLES.has(s) ? (s as Role) : null;
}

/**
 * WS-PAGE-REQUEST-DECISION: 페이지 접근·편집 요청의 한 요청 한 결정. 한 거래에서 block·space를 한 번에(키 정렬 block → space, 게스트 초대 결정과
 * 같은 순서) 잠그고 → 요청 행(access_requests FOR UPDATE). 결정자 전체 권한·요청 상태·요청자 현재 역할·페이지 권한 목록은 잠근 최신 값으로
 * 다시 판정·계산한다(다른 사람이 그사이 바꾼 공유를 덮지 않음). 「결정」은 대기일 때만 한 번(아니면 쓰기 0·already — 늦게 도착한 승인이 역할 변경이
 * 되지 않음), 「바꾸기」는 잠근 요청이 approved이고 저장 역할이 호출자가 본 역할(expectRole)과 같을 때만. 권한 쓰기는 잠근 키 집합을 넘겨
 * (prelocked) 안쪽에서 다시 잠그지 않으며, 실시간 통지는 COMMIT 뒤(applyTransactions·deferPush). 응답 모양은 예전 그대로.
 */
function resolvePage(req: AccessRequest, uid: string, d: PageDecision, ctx: Ctx) {
  const page0 = getRecord<BlockRecord>('block', req.targetId);
  if (!page0) throw new ApiError('Not found', 404);
  // A2(Master msg_60772098474c): 바꾸기는 새 역할과 호출자가 본 역할(expectRole) 둘 다 허용 역할이어야 한다 — 빠짐·잘못된 expectRole이
  // null로 바뀌어 저장 역할이 null인 과거 데이터와 「일치」하는 일이 없게, 비교 전에 400(쓰기·알림 0)
  const expectRole = d.intent === 'change_role' ? pageRoleOf(d.expectRole) : null;
  if (d.intent === 'change_role' && (!pageRoleOf(d.roleIn) || !expectRole)) throw new ApiError('Choose a valid role.', 400);
  return tx(() => {
    const lk = lockDecision(page0);
    const locked = lk.exclusive;
    if (!locked.has(`block\u0000${page0.id}`)) throw new ApiError('Not found', 404);
    const cur = lockRequest(req.id);
    if (!cur) throw new ApiError('Request not found', 404);
    const page = getRecord<BlockRecord>('block', page0.id);
    if (!page || page.space_id !== page0.space_id || cur.targetId !== page.id) throw new ApiError('Not found', 404);
    if (d.intent === 'decide' && cur.status !== 'pending') return { status: cur.status, role: cur.role, already: true as const };
    if (d.intent === 'change_role' && (cur.status !== 'approved' || cur.role !== expectRole)) {
      throw new ApiError('This request changed. Refresh and try again.', 409);
    }
    recheckDecisionScope(page.id, lk);
    if (blockRole(page.id, uid) !== 'editor') throw new ApiError('Only people with full access can respond to this request.', 403);
    if (d.intent === 'decide' && !d.approve) {
      decidePending(cur.id, 'denied', uid, null);
      markResolved(cur, 'denied', uid, null, { deferPush: true });
      return { status: 'denied' as const, role: null };
    }
    const fallback: Role = cur.kind === 'page_edit' ? 'read_and_write' : 'reader';
    const role = pageRoleOf(d.roleIn) ?? fallback;
    if (d.intent === 'change_role' && role === cur.role) return { status: cur.status, role: cur.role, already: true as const };
    const current = blockRole(page.id, cur.requesterId);
    if (current !== role) {
      const perms: Permission[] = (page.permissions ?? []).filter((p) => !(p.type === 'user_permission' && p.user_id === cur.requesterId));
      perms.push({ type: 'user_permission', role, user_id: cur.requesterId, added_timestamp: Date.now() });
      // as the approver: full access + the workspace's guest policy are checked like any Share-menu change
      applyTransactions(uid, [{
        id: newId(), spaceId: page.space_id, debug: { userAction: 'approveAccessRequest' },
        operations: [{ pointer: { table: 'block', id: page.id, spaceId: page.space_id }, path: ['permissions'], command: 'set', args: perms }],
      }], ctx.clientId, { prelocked: locked });
    }
    if (d.intent === 'decide') decidePending(cur.id, 'approved', uid, role);
    else setStatus(cur.id, 'approved', uid, role); // 잠근 행이 approved임을 위에서 확인함
    markResolved(cur, 'approved', uid, role, { deferPush: true });
    pushNotification({
      user_id: cur.requesterId, space_id: page.space_id, type: 'access_granted', navigable_block_id: page.id, actor_id: uid,
      activity: { page_id: page.id, role, kind: cur.kind, request_id_resolved: cur.id },
    }, { deferPush: true });
    return { status: 'approved' as const, role };
  });
}

// ---------------------------------------------------------------- teamspaces
function teamOwners(team: TeamRecord): string[] {
  const owners = (team.membership ?? []).filter((m) => m.role === 'owner').map((m) => m.user_id);
  if (owners.length) return owners;
  const space = getRecord<SpaceRecord>('space', team.space_id);
  return (space?.permissions ?? []).filter((p) => p.type === 'user_permission' && p.user_id && ((p.role as string) === 'owner' || (p.role as string) === 'membership_admin')).map((p) => p.user_id!);
}

function canManageTeam(team: TeamRecord, uid: string): boolean {
  const space = getRecord<SpaceRecord>('space', team.space_id);
  return teamMembership(team, uid)?.role === 'owner' || isSpaceAdmin(space, uid);
}

function resolveTeam(req: AccessRequest, uid: string, approve: boolean) {
  const team = getRecord<TeamRecord>('team', req.targetId);
  if (!team || team.alive === false) throw new ApiError('Teamspace not found', 404);
  if (!canManageTeam(team, uid)) throw new ApiError('Only team owners can respond to this request.', 403);
  // WS-TEAM-JOIN-REQUEST-DECISION: 한 요청 한 결정 — 승인·거절 모두 한 거래에서 space → 요청 행 → team·space_view 순서로 잠그고, 잠근 요청이
  // 아직 대기일 때만 결정한다(이미 결정됐으면 쓰기 0·알림 0, 기존 already 응답). 요청 상태·멤버십·인박스 갱신·요청자 알림 저장은 같은 거래라
  // 함께 커밋/되돌림(되돌려지면 요청은 대기 그대로 → 다시 시도 안전), 실시간 통지는 COMMIT 뒤(deferPush·commit의 afterCommit).
  return tx(() => {
    if (!lockRecords([{ table: 'space', id: team.space_id }]).has(`space\u0000${team.space_id}`)) throw new ApiError('Teamspace not found', 404);
    const cur = lockRequest(req.id);
    if (!cur) throw new ApiError('Request not found', 404);
    if (cur.status !== 'pending') return { status: cur.status, role: cur.role, already: true as const };
    const space = getRecord<SpaceRecord>('space', team.space_id);
    if (!space || (space as { deleted_time?: number }).deleted_time) throw new ApiError('Teamspace not found', 404);
    if (approve && !isSpaceMember(space, req.requesterId)) throw new ApiError('This person is no longer a member of the workspace.');
    const sv0 = approve ? spaceViewOf(req.requesterId, team.space_id) : undefined;
    lockRecords([{ table: 'team', id: team.id }, ...(sv0 ? [{ table: 'space_view', id: sv0.id }] : [])]);
    const fresh = getRecord<TeamRecord>('team', team.id);
    if (!fresh || fresh.alive === false || fresh.space_id !== space.id) throw new ApiError('Teamspace not found', 404);
    if (!canManageTeam(fresh, uid)) throw new ApiError('Only team owners can respond to this request.', 403);
    if (!approve) {
      decidePending(cur.id, 'denied', uid, null);
      markResolved(cur, 'denied', uid, null, { deferPush: true });
      return { status: 'denied' as const };
    }
    const items: { table: Table; record: BaseRecord }[] = [];
    if (!teamMembership(fresh, req.requesterId)) {
      items.push({ table: 'team', record: { ...fresh, membership: [...(fresh.membership ?? []), { user_id: req.requesterId, role: 'member', added_time: Date.now() }] } });
    }
    const sv = sv0 ? getRecord<SpaceViewRecord>('space_view', sv0.id) : undefined;
    if (sv && sv.alive !== false && !(sv.joined_teams ?? []).includes(team.id)) items.push({ table: 'space_view', record: { ...sv, joined_teams: [...(sv.joined_teams ?? []), team.id] } as SpaceViewRecord });
    if (items.length) commit(items);
    decidePending(cur.id, 'approved', uid, 'member');
    markResolved(cur, 'approved', uid, 'member', { deferPush: true });
    pushNotification({
      user_id: req.requesterId, space_id: team.space_id, type: 'team_join_approved', actor_id: uid,
      activity: { team_id: team.id, kind: 'team_join', request_id_resolved: req.id },
    }, { deferPush: true });
    return { status: 'approved' as const };
  });
}

// ---------------------------------------------------------------- guest invite requests 
function spaceAdmins(space: SpaceRecord): string[] {
  return (space.permissions ?? []).filter((p) => p.type === 'user_permission' && p.user_id && ((p.role as string) === 'owner' || (p.role as string) === 'membership_admin')).map((p) => p.user_id!);
}

function resolveGuestInvite(req: AccessRequest, uid: string, approve: boolean, roleIn: unknown) {
  const page0 = getRecord<BlockRecord>('block', req.targetId);
  const space0 = page0 ? getRecord<SpaceRecord>('space', page0.space_id) : undefined;
  if (!page0 || !space0) throw new ApiError('Not found', 404);
  if (!isSpaceAdmin(space0, uid)) throw new ApiError('Only workspace owners can respond to this request.', 403);
  // WS-GUEST-INVITE-DECISION: 한 요청 한 결정 — 한 거래에서 block·space를 한 번에(키 정렬 = block → space, 편집기 applyTransactions의
  // lockRecords 정렬 순서와 같음) 잠그고 → 요청 행(access_requests FOR UPDATE). 잠근 요청이 대기일 때만 결정(아니면 쓰기 0·알림 0,
  // already 응답). 관리자 여부·요청자의 페이지 전체 권한·페이지 권한 목록은 잠근 최신 값으로 다시 판정·계산해 다른 회원의 권한을 보존.
  // 새 사용자 생성(createUser — DB 레코드만)·권한·요청 상태·인박스 갱신·초대/결과 알림 저장은 같은 거래(함께 커밋/되돌림),
  // 실시간 통지는 COMMIT 뒤(deferPush·commit의 afterCommit).
  return tx(() => {
    const lk = lockDecision(page0);
    const locked = lk.exclusive;
    if (!locked.has(`block\u0000${page0.id}`) || !locked.has(`space\u0000${page0.space_id}`)) throw new ApiError('Not found', 404);
    const cur = lockRequest(req.id);
    if (!cur) throw new ApiError('Request not found', 404);
    if (cur.status !== 'pending') return { status: cur.status, role: cur.role, already: true as const };
    const page = getRecord<BlockRecord>('block', page0.id);
    const space = getRecord<SpaceRecord>('space', page0.space_id);
    if (!page || !space || (space as { deleted_time?: number }).deleted_time) throw new ApiError('Not found', 404);
    // WS-RESTORE-GUEST-LOCK-ORDER: 최신 페이지가 잠근 페이지·공간, 원 요청의 대상·소속과 일치해야 한다(대기 중 다른 공간으로 옮겨졌으면
    // 잠그지 않은 공간 기준 판정이 되므로 쓰기 0·요청 대기 유지). 휴지통 페이지는 승인만 거부, 거절은 기존 의미 그대로.
    if (page.space_id !== space.id || cur.targetId !== page.id || (cur.spaceId && cur.spaceId !== page.space_id)) throw new ApiError('Not found', 404);
    if (approve && page.alive === false) throw new ApiError('Not found', 404);
    recheckDecisionScope(page.id, lk);
    if (!isSpaceAdmin(space, uid)) throw new ApiError('Only workspace owners can respond to this request.', 403);
    const emails = cur.data?.emails ?? [];
    const role = (PAGE_ROLES.has(String(roleIn)) ? roleIn : cur.role ?? 'reader') as Role;
    if (approve) {
      // workspace owners may always invite guests: the permission is written server-side (the owner may not have
      // access to the page itself), on behalf of the requester who still needs full access to it
      if (blockRole(page.id, cur.requesterId) !== 'editor') throw new ApiError('The requester no longer has full access to this page.');
      const ids: string[] = [];
      for (const e of emails) {
        let id = findUserIdByEmail(e);
        if (!id) {
          id = newId();
          createUser(id, e);
        }
        ids.push(id);
      }
      const now = Date.now();
      const perms = (page.permissions ?? []).filter((p) => !(p.type === 'user_permission' && p.user_id && ids.includes(p.user_id)));
      for (const id of ids) perms.push({ type: 'user_permission', role, user_id: id, added_timestamp: now });
      commit([{ table: 'block', record: { ...page, permissions: perms, last_edited_time: now } as BaseRecord }]);
      for (const id of ids) {
        pushNotification({ user_id: id, space_id: page.space_id, type: 'invite', navigable_block_id: page.id, actor_id: cur.requesterId, activity: { page_id: page.id, role, title: pageTitleOf(page) } }, { deferPush: true });
      }
    }
    const status: RequestStatus = approve ? 'approved' : 'denied';
    decidePending(cur.id, status, uid, approve ? role : null);
    markResolved(cur, status, uid, approve ? role : null, { deferPush: true });
    pushNotification({
      user_id: cur.requesterId, space_id: page.space_id, type: 'access_granted', navigable_block_id: page.id, actor_id: uid,
      activity: { page_id: page.id, kind: 'guest_invite', status, for_emails: emails, role, request_id_resolved: cur.id, ...(cur.data?.restricted ? { restricted: true } : {}) },
    }, { deferPush: true });
    return { status, role: approve ? role : null };
  });
}

export const handlers: Record<string, Handler> = {
  /** Members ask workspace owners to invite guests when Settings › Security only allows guest invites by request. */
  requestGuestInvite(ctx, { pageId, emails, role, message }) {
    const uid = requireUser(ctx);
    if (!hit(`guest-request:user:${uid}`, 30, 3600_000)) throw new RateLimitError();
    const page = getRecord<BlockRecord>('block', String(pageId ?? ''));
    if (!page || page.alive === false) throw new ApiError('Not found', 404);
    if (blockRole(page.id, uid) !== 'editor') throw new ApiError('Only people with full access can add others.', 403);
    const space = getRecord<SpaceRecord>('space', page.space_id);
    if (!space || !isSpaceMember(space, uid)) throw new ApiError('Not found', 404);
    const problem = policyProblem(space, 'request_guest', uid);
    if (problem) throw new ApiError(problem, 403);
    const list = [...new Set((Array.isArray(emails) ? emails : []).map((e) => String(e).trim().toLowerCase()).filter((e) => /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(e) && e.length <= 254))].slice(0, 20);
    if (!list.length) throw new ApiError('Enter an email address to invite.');
    const r = PAGE_ROLES.has(String(role)) ? String(role) : 'reader';
    const req = createRequest({ kind: 'guest_invite', targetId: page.id, spaceId: space.id, requesterId: uid, message: String(message ?? '').trim().slice(0, MAX_MESSAGE), role: r, data: { emails: list } });
    for (const a of spaceAdmins(space).filter((x) => x !== uid).slice(0, MAX_APPROVERS)) {
      pushNotification({
        user_id: a, space_id: space.id, type: 'access_requested', navigable_block_id: page.id, actor_id: uid,
        activity: { page_id: page.id, request_id: req.id, kind: 'guest_invite', for_emails: list, requested_role: r, status: 'pending', message: req.message || undefined },
      });
    }
    return { requested: true, requestId: req.id };
  },

  /**
   *  : Security › "Who can add restricted members to pages" = Any member with admin approval — a
   * member who shares a page with restricted members asks the workspace owners instead (the toast "Requested access
   * for …", Settings › Requests "Allow {email} to view page"). Same request type as guest invites (data.restricted);
   * owners approve in their Inbox or Settings › Requests (decideAccessRequest writes the page permission).
   */
  requestRestrictedMemberAccess(ctx, { pageId, userIds, role, message }) {
    const uid = requireUser(ctx);
    if (!hit(`guest-request:user:${uid}`, 30, 3600_000)) throw new RateLimitError();
    const page = getRecord<BlockRecord>('block', String(pageId ?? ''));
    if (!page || page.alive === false) throw new ApiError('Not found', 404);
    if (blockRole(page.id, uid) !== 'editor') throw new ApiError('Only people with full access can add others.', 403);
    const space = getRecord<SpaceRecord>('space', page.space_id);
    if (!space || !isSpaceMember(space, uid)) throw new ApiError('Not found', 404);
    const problem = restrictedPageAddProblem(space, uid);
    if (!problem) return { requested: false, allowed: true };
    if (!/workspace owner must approve/.test(problem)) throw new ApiError(problem, 403);
    const ids = [...new Set((Array.isArray(userIds) ? userIds : []).map(String))].filter((id) => isRestrictedMember(space, id)).slice(0, 20);
    const emails = ids.map((id) => String(getRecord<{ id: string; version: number; email?: string }>('lit_user', id)?.email ?? '').toLowerCase()).filter(Boolean);
    if (!emails.length) throw new ApiError('Choose a restricted member to request access for.');
    const r = PAGE_ROLES.has(String(role)) ? String(role) : 'reader';
    const req = createRequest({ kind: 'guest_invite', targetId: page.id, spaceId: space.id, requesterId: uid, message: String(message ?? '').trim().slice(0, MAX_MESSAGE), role: r, data: { emails, restricted: true } });
    for (const a of spaceAdmins(space).filter((x) => x !== uid).slice(0, MAX_APPROVERS)) {
      pushNotification({
        user_id: a, space_id: space.id, type: 'access_requested', navigable_block_id: page.id, actor_id: uid,
        activity: { page_id: page.id, request_id: req.id, kind: 'guest_invite', restricted: true, for_emails: emails, requested_role: r, status: 'pending', message: req.message || undefined },
      });
    }
    return { requested: true, requestId: req.id };
  },

  /** No-access screen / read-only banner state for a page id (works without a session: "Log in to request"). */
  getPageAccessState(ctx, { pageId }) {
    const id = String(pageId ?? '');
    if (!/^[\w-]{1,64}$/.test(id)) return { state: 'missing' };
    return pageAccessState(ctx.userId, id);
  },

  /** "Request access" (no access) or "Request edit access" (can view / can comment). */
  requestPageAccess(ctx, { pageId, message, kind }) {
    const uid = requireUser(ctx);
    if (!hit(`access-request:user:${uid}`, 30, 3600_000)) throw new RateLimitError();
    const page = getRecord<BlockRecord>('block', String(pageId ?? ''));
    if (!page || page.alive === false) throw new ApiError('Not found', 404);
    const role = blockRole(page.id, uid);
    const wantEdit = kind === 'edit' || kind === 'page_edit';
    let reqKind: RequestKind;
    if (role === 'none') reqKind = 'page_access';
    else if (wantEdit && !roleAtLeast(role, 'read_and_write')) reqKind = 'page_edit';
    else throw new ApiError('You already have access to this page.');
    const space = getRecord<SpaceRecord>('space', page.space_id);
    const member = isSpaceMember(space, uid);
    if (reqKind === 'page_access' && !member) {
      const problem = policyProblem(space, 'access_request', uid);
      if (problem) throw new ApiError('People outside this workspace cannot request page access right now.', 403);
    }
    const existing = pendingRequest(reqKind, page.id, uid);
    if (existing) return { requested: true, requestId: existing.id, already: true };
    const approvers = pageApprovers(page, uid);
    if (!approvers.length) throw new ApiError('No one can approve this request right now.', 403);
    const req = createRequest({
      kind: reqKind, targetId: page.id, spaceId: page.space_id, requesterId: uid, message: String(message ?? '').trim().slice(0, MAX_MESSAGE),
      role: reqKind === 'page_edit' ? 'read_and_write' : 'reader',
    });
    for (const a of approvers) {
      pushNotification({
        user_id: a, space_id: page.space_id, type: 'access_requested', navigable_block_id: page.id, actor_id: uid,
        activity: {
          page_id: page.id, request_id: req.id, kind: reqKind, message: req.message || undefined, external: !member, status: 'pending',
          requested_role: req.role, title: pageTitleOf(page),
        },
      });
    }
    return { requested: true, requestId: req.id };
  },

  /** Inbox "Approve" (with the chosen role) / "Change" / "Deny" for page and teamspace requests. */
  decideAccessRequest(ctx, { requestId, approve, role, intent, expectRole }) {
    const uid = requireUser(ctx);
    const req = getRequest(String(requestId ?? ''));
    if (!req) throw new ApiError('Request not found', 404);
    // WS-PAGE-REQUEST-DECISION: 페이지 요청은 의도로 구분한다 — intent가 없거나 'decide'면 결정(대기일 때만, 화면 Inbox·설정의 기존 호출),
    // 'change_role'이면 이미 승인된 요청의 역할 바꾸기(expectRole = 호출자가 본 현재 역할). 예전의 「approved + 다른 역할 = 바꾸기」
    // 암묵 분기는 없앴다(오래된 화면의 늦은 승인이 역할을 바꾸던 경로). 상태 판정은 resolvePage가 잠근 최신 값으로 한다.
    if (req.kind === 'page_access' || req.kind === 'page_edit') {
      if (intent !== undefined && intent !== 'decide' && intent !== 'change_role') throw new ApiError('Invalid request.', 400);
      const d: PageDecision = intent === 'change_role' ? { intent, roleIn: role, expectRole } : { intent: 'decide', approve: !!approve, roleIn: role };
      return { ...resolvePage(req, uid, d, ctx), requestId: req.id };
    }
    if (req.status !== 'pending') return { status: req.status, role: req.role, requestId: req.id, already: true };
    const res = req.kind === 'team_join' ? resolveTeam(req, uid, !!approve) : resolveGuestInvite(req, uid, !!approve, role);
    return { ...res, requestId: req.id };
  },

  /** Teamspace browse: "Request" to join a closed teamspace (owners approve in their Inbox). */
  requestJoinTeam(ctx, { teamId, message }) {
    const uid = requireUser(ctx);
    if (!hit(`team-request:user:${uid}`, 30, 3600_000)) throw new RateLimitError();
    const team = getRecord<TeamRecord>('team', String(teamId ?? ''));
    const space = team ? getRecord<SpaceRecord>('space', team.space_id) : undefined;
    const mode = teamJoinMode(team, space, uid);
    if (!team || mode === 'none') throw new ApiError('Teamspace not found', 404);
    if (mode === 'member') return { requested: false, member: true };
    if (mode === 'join') throw new ApiError('Anyone can join this team. Use Join.');
    const existing = pendingRequest('team_join', team.id, uid);
    if (existing) return { requested: true, requestId: existing.id, already: true };
    const req = createRequest({ kind: 'team_join', targetId: team.id, spaceId: team.space_id, requesterId: uid, message: String(message ?? '').trim().slice(0, MAX_MESSAGE), role: 'member' });
    for (const o of teamOwners(team).filter((x) => x !== uid).slice(0, MAX_APPROVERS)) {
      pushNotification({
        user_id: o, space_id: team.space_id, type: 'team_join_requested', actor_id: uid,
        activity: { team_id: team.id, request_id: req.id, kind: 'team_join', message: req.message || undefined, status: 'pending' },
      });
    }
    return { requested: true, requestId: req.id };
  },

  /** Settings › Requests (admins): pending guest-invite requests of the workspace . Resolve with
   *  decideAccessRequest {requestId, approve, role?}. */
  getWorkspaceRequests(ctx, { spaceId }) {
    const uid = requireUser(ctx);
    const space = getRecord<SpaceRecord>('space', String(spaceId ?? ''));
    if (!space || !isSpaceAdmin(space, uid)) throw new ApiError('Only workspace owners and membership admins can see requests.', 403);
    const rows = (db.prepare("SELECT * FROM access_requests WHERE space_id = ? AND kind = 'guest_invite' AND status = 'pending' ORDER BY created_time DESC LIMIT 200").all(space.id) as any[]).map(rowToRequest);
    const rm = new RecordMapBuilder(uid);
    for (const r of rows) {
      rm.add('lit_user', getRecord('lit_user', r.requesterId), 'reader');
      const page = getRecord<BlockRecord>('block', r.targetId);
      if (page) rm.add('block', page); // only when the admin can open it
    }
    return {
      requests: rows.map((r) => ({ id: r.id, kind: r.kind, pageId: r.targetId, requesterId: r.requesterId, emails: r.data?.emails ?? [], role: r.role, message: r.message, createdTime: r.createdTime, restricted: !!r.data?.restricted })),
      recordMap: rm.map,
    };
  },

  /** Pending requests I sent in a workspace (teamspaces → "Requested", pages → "Requested access"). */
  getMyAccessRequests(ctx, { spaceId }) {
    const uid = requireUser(ctx);
    const rows = db.prepare("SELECT * FROM access_requests WHERE requester_id = ? AND space_id = ? AND status = 'pending' ORDER BY created_time DESC LIMIT 200")
      .all(uid, String(spaceId ?? '')) as any[];
    const list = rows.map(rowToRequest);
    return {
      teamIds: list.filter((r) => r.kind === 'team_join').map((r) => r.targetId),
      pageIds: list.filter((r) => r.kind !== 'team_join').map((r) => r.targetId),
    };
  },

  /** Request details for an Inbox item (requester's current access, so the item can say "already has access"). */
  getAccessRequest(ctx, { requestId }) {
    const uid = requireUser(ctx);
    const req = getRequest(String(requestId ?? ''));
    if (!req) throw new ApiError('Request not found', 404);
    const rm = new RecordMapBuilder(uid);
    if (req.kind === 'team_join') {
      const team = getRecord<TeamRecord>('team', req.targetId);
      if (!team || !canManageTeam(team, uid)) throw new ApiError('Request not found', 404);
      rm.add('team', team);
      rm.add('lit_user', getRecord('lit_user', req.requesterId), 'reader');
      return { request: req, requesterRole: teamMembership(team, req.requesterId) ? 'member' : 'none', recordMap: rm.map };
    }
    const page = getRecord<BlockRecord>('block', req.targetId);
    if (!page || blockRole(page.id, uid) !== 'editor') throw new ApiError('Request not found', 404);
    rm.add('lit_user', getRecord('lit_user', req.requesterId), 'reader');
    return { request: req, requesterRole: blockRole(page.id, req.requesterId), recordMap: rm.map };
  },
};
