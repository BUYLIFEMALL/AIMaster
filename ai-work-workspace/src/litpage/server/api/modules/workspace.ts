// Settings (account & workspace) endpoints that need server-side validation: sessions ("Log out of all
// devices"), workspace domain / members / roles / invite link / leave / delete, custom emoji, guests.
// Regular preference writes (user_settings, space_view, admin space settings) go through applyChanges.
import { createHash, randomBytes } from 'node:crypto';
import { newId } from '#shared/ids.ts';
import { isSpaceAdmin, isSpaceMember, publicLinksOff } from '#shared/permissions.ts';
import type { BaseRecord, BlockRecord, SpaceRecord, SpaceViewRecord, Table, TeamRecord, UserRootRecord } from '#shared/records.ts';
import { afterCommit, atStartup, db, findUserIdByEmail, getRecord, lockRecords, tx } from '../../db.ts';
import { ApiError, handlers as coreHandlers, type Ctx } from '../handlers.ts';
import { memberRequestResolved, type MemberRequest } from './membership.ts';
import { RecordMapBuilder, blockRole, lookup } from '../../records.ts';
import { toPlainText } from '#shared/richtext.ts';
import { formConfigOf } from '#shared/form/index.ts';
import { addMember, lockSpaceDomain, saveRecord, spaceUsingDomain } from '../../seed.ts';
import { realtime } from '../../realtime.ts';
import { audit } from '../../audit.ts';
import { assertWorkspacePolicy } from '../../policy.ts';
import { registerJobHandler, scheduleJob } from '../../scheduler.ts';
import { notifyWorkspaceRequest, notifyWorkspaceRequestResolved } from '../../notify.ts';
import { hit, RateLimitError } from '../../ratelimit.ts';

type Handler = (ctx: Ctx, body: any) => any;

function inviteMembers(ctx: Ctx, body: unknown) {
  return coreHandlers.inviteMembers(ctx, body);
}

function requireUser(ctx: Ctx): string {
  if (!ctx.userId) throw new ApiError('Unauthorized', 401);
  return ctx.userId;
}

function sessionId(token: string): string {
  return createHash('sha256').update(token).digest('hex').slice(0, 24);
}

function spaceOrThrow(spaceId: unknown): SpaceRecord {
  const space = getRecord<SpaceRecord>('space', String(spaceId ?? ''));
  if (!space) throw new ApiError('Workspace could not be found', 404);
  return space;
}

function requireAdmin(space: SpaceRecord, uid: string) {
  if (!isSpaceAdmin(space, uid)) throw new ApiError('Only workspace owners and membership admins can do this.', 403);
}

function roleOf(space: SpaceRecord, uid: string): string {
  return (space.permissions ?? []).find((p) => p.type === 'user_permission' && p.user_id === uid)?.role ?? 'none';
}

function owners(space: SpaceRecord): string[] {
  return (space.permissions ?? []).filter((p) => p.type === 'user_permission' && (p.role as string) === 'owner' && p.user_id).map((p) => p.user_id!);
}

/** Persist (version bump) + realtime broadcast + add to the response recordMap. */
export function commitRecords(uid: string, items: { table: Table; record: BaseRecord }[]) {
  return commit(uid, items);
}

function commit(uid: string, items: { table: Table; record: BaseRecord }[]) {
  const rm = new RecordMapBuilder(uid);
  const changes: { table: Table; record: BaseRecord; spaceId: string | null }[] = [];
  for (const it of items) {
    const saved = saveRecord(it.table, it.record);
    const spaceId = (saved as any).space_id ?? (it.table === 'space' ? saved.id : null);
    changes.push({ table: it.table, record: saved, spaceId });
    rm.add(it.table, saved);
  }
  // 이식판 WS-USER-ROOT-SPACE-VIEWS 2단계: 거래 안에서 부르면 COMMIT 뒤에만 알린다(되돌려진 변경을 알리지 않음). 거래 밖이면 예전처럼 바로.
  afterCommit(() => realtime.broadcastChanges(changes as any));
  return rm.map;
}

/**
 * 이식판 WS-USER-ROOT-SPACE-VIEWS 2단계: space를 잠근 뒤(호출자) 이 공간의 team 전부와 대상 회원들의 user_root·이 공간 space_view를
 * 한 번에 잠근다 — lockRecords가 키를 정렬하므로 space_view < team < user_root 순서가 회원 설정 쓰기(applyChanges)·addMember와 같다.
 * space를 쥐고 있는 동안에는 addMember(이 공간의 space_view를 만드는 유일한 경로)가 기다리므로 대상 space_view 목록은 바뀌지 않는다.
 */
function lockDetachRows(spaceId: string, userIds: string[]) {
  if (!userIds.length) return;
  const teams = db.prepare(`SELECT id FROM records WHERE tbl = 'team' AND space_id = ?`).all(spaceId) as { id: string }[];
  const marks = userIds.map(() => '?').join(', ');
  const views = db.prepare(`SELECT id FROM records WHERE tbl = 'space_view' AND space_id = ? AND parent_id IN (${marks})`).all(spaceId, ...userIds) as { id: string }[];
  lockRecords([
    ...teams.map((r) => ({ table: 'team', id: r.id })),
    ...userIds.map((id) => ({ table: 'user_root', id })),
    ...views.map((r) => ({ table: 'space_view', id: r.id })),
  ]);
}

/** space 행을 실제로 잠그고 잠근 뒤의 최신 값을 돌려준다(0행이면 404) */
function lockSpace(spaceId: string): SpaceRecord {
  const locked = lockRecords([{ table: 'space', id: spaceId }]);
  const space = locked.has(`space\u0000${spaceId}`) ? getRecord<SpaceRecord>('space', spaceId) : undefined;
  if (!space) throw new ApiError('Workspace could not be found', 404);
  return space;
}

/**
 * 이식판 WS-MEMBER-REQUESTS-LOCK: space 한 행을 바꾸는 처리 — 한 거래에서 space를 실제로 잠근 뒤 최신 값으로 `change`가 바꿀 내용을 계산해 저장.
 * 잠금 전에 읽은 옛 space를 통째로 저장해 다른 서버가 그사이 바꾼 설정·권한을 덮지 않는다. `change`가 null이면 쓰기 0.
 */
function updateSpace(uid: string, spaceId: string, change: (space: SpaceRecord) => Partial<SpaceRecord> | null) {
  return tx(() => {
    const space = lockSpace(spaceId);
    const patch = change(space);
    return patch ? commit(uid, [{ table: 'space', record: { ...space, ...patch } as SpaceRecord }]) : null;
  });
}

/**
 * 이식판 WS-USER-ROOT-SPACE-VIEWS 2단계: 회원 내보내기·나가기를 한 거래로 — space 잠금 → 최신 값으로 `guard`(권한·소유자 수) 재판정 →
 * team·user_root·space_view 잠금 → 최신 값으로 detachMember·저장. 잠금 전에 읽은 옛 값으로 다른 서버의 동시 변경(권한·팀 멤버·사이드바)을 덮지 않는다.
 */
export function detachMemberLocked(uid: string, spaceId: string, userId: string, guard?: (space: SpaceRecord) => void) {
  return tx(() => {
    const space = lockSpace(spaceId);
    guard?.(space);
    lockDetachRows(space.id, [userId]);
    return commit(uid, detachMember(getRecord<SpaceRecord>('space', space.id) ?? space, userId));
  });
}

/** The page or one of its ancestors is published to the web as a site (Share › Publish), not just "anyone with the link". */
function isPublishedSitePage(page: BlockRecord): boolean {
  let cur: BlockRecord | undefined = page;
  for (let i = 0; cur && i < 200; i++) {
    const p = (cur.permissions ?? []).find((x) => x.type === 'public_permission' && x.role !== 'none');
    if (p) return !!p.published && !(p.expiry_time && p.expiry_time < Date.now());
    if (cur.parent_table !== 'block') return false;
    cur = getRecord<BlockRecord>('block', cur.parent_id);
  }
  return false;
}

function spaceViewOf(userId: string, spaceId: string): SpaceViewRecord | undefined {
  const root = getRecord<UserRootRecord>('user_root', userId);
  for (const id of root?.space_views ?? []) {
    const sv = getRecord<SpaceViewRecord>('space_view', id);
    if (sv?.space_id === spaceId) return sv;
  }
  return undefined;
}

/** Remove a user from a workspace: permission, space_view (dead), teamspace memberships. */
export function detachMember(space: SpaceRecord, userId: string): { table: Table; record: BaseRecord }[] {
  const out: { table: Table; record: BaseRecord }[] = [];
  out.push({ table: 'space', record: { ...space, permissions: (space.permissions ?? []).filter((p) => !(p.type === 'user_permission' && p.user_id === userId)) } });
  const sv = spaceViewOf(userId, space.id);
  if (sv) out.push({ table: 'space_view', record: { ...sv, alive: false } });
  const root = getRecord<UserRootRecord>('user_root', userId);
  if (root && sv) out.push({ table: 'user_root', record: { ...root, space_views: (root.space_views ?? []).filter((id) => id !== sv.id), left_spaces: [...(root.left_spaces ?? []), space.id] } });
  const teams = db.prepare(`SELECT data FROM records WHERE tbl = 'team' AND space_id = ?`).all(space.id) as { data: string }[];
  for (const r of teams) {
    const team = JSON.parse(r.data) as TeamRecord;
    if (team.membership?.some((m) => m.user_id === userId)) out.push({ table: 'team', record: { ...team, membership: team.membership.filter((m) => m.user_id !== userId) } });
  }
  return out;
}

/** Delete a workspace: every member is detached (sidebars, teamspaces) and the space is marked deleted. */
// 이식판 WS-USER-ROOT-SPACE-VIEWS 2단계: 한 거래 — space 잠금 → 최신 값으로 `guard` 재판정 → 최신 회원 전원의 team·user_root·space_view 잠금 →
// 회원별 정리와 삭제 표시. 이미 삭제된 공간이면(동시 삭제의 뒤쪽) 아무것도 쓰지 않는다. 중간에 실패하면 전부 되돌린다.
export function deleteWorkspace(space: SpaceRecord, uid: string, guard?: (space: SpaceRecord) => void) {
  tx(() => {
    const fresh = lockSpace(space.id);
    guard?.(fresh);
    if (fresh.deleted_time) return;
    const members = (fresh.permissions ?? []).filter((p) => p.type === 'user_permission' && p.user_id).map((p) => p.user_id!);
    lockDetachRows(fresh.id, members);
    let current = getRecord<SpaceRecord>('space', fresh.id) ?? fresh;
    for (const m of members) {
      const items = detachMember(current, m);
      const sp = items.find((i) => i.table === 'space');
      if (sp) current = sp.record as SpaceRecord;
      commit(uid, items.filter((i) => i.table !== 'space'));
    }
    commit(uid, [{ table: 'space', record: { ...current, permissions: [], deleted_time: Date.now(), deleted_by_id: uid } as SpaceRecord }]);
  });
}

/** Consumer email providers can't be allowed domains (anyone could join). */
const PUBLIC_EMAIL_DOMAINS = new Set(['gmail.com', 'googlemail.com', 'outlook.com', 'hotmail.com', 'live.com', 'yahoo.com', 'icloud.com', 'me.com', 'aol.com', 'proton.me', 'protonmail.com', 'naver.com', 'daum.net', 'hanmail.net', 'kakao.com', 'qq.com', '163.com']);

/** A (former) member's top-level private pages in a workspace: only they had access. */
function privatePagesOf(spaceId: string, userId: string): BlockRecord[] {
  const rows = db.prepare(`SELECT data FROM records WHERE tbl = 'block' AND space_id = ? AND parent_table = 'space' AND alive = 1 AND data LIKE ?`).all(spaceId, `%"user_id":"${userId.replace(/[^\w-]/g, '')}"%`) as { data: string }[];
  return rows.map((r) => JSON.parse(r.data) as BlockRecord)
    .filter((b) => (b.type === 'page' || b.type === 'collection_view_page') && (b.permissions ?? []).length > 0
      && (b.permissions ?? []).every((p) => p.type === 'user_permission' && p.user_id === userId));
}

const DOMAIN_RE = /^[a-z0-9](?:[a-z0-9-]{1,61}[a-z0-9])?$/;
const EMOJI_NAME_RE = /^[\p{L}\p{N}_-]{1,48}$/u;

export const handlers: Record<string, Handler> = {
  // ---------------- sessions / devices ----------------
  getMySessions(ctx) {
    const uid = requireUser(ctx);
    const rows = db.prepare('SELECT token, created_time, expires FROM sessions WHERE user_id = ? AND expires > ? ORDER BY created_time DESC').all(uid, Date.now()) as { token: string; created_time: number; expires: number }[];
    return {
      sessions: rows.map((r) => ({ id: sessionId(r.token), createdTime: r.created_time, current: r.token === ctx.token })),
    };
  },
  /** "Log out of all devices": ends every other session of this user (the current one remains active). */
  logoutOtherSessions(ctx) {
    const uid = requireUser(ctx);
    const res = db.prepare('DELETE FROM sessions WHERE user_id = ? AND token != ?').run(uid, ctx.token ?? '');
    return { count: Number(res.changes ?? 0) };
  },
  revokeSession(ctx, { id }) {
    const uid = requireUser(ctx);
    const rows = db.prepare('SELECT token FROM sessions WHERE user_id = ?').all(uid) as { token: string }[];
    const hit = rows.find((r) => sessionId(r.token) === String(id));
    if (!hit) throw new ApiError('Session not found', 404);
    if (hit.token === ctx.token) throw new ApiError('Use “Log out” to end the current session.');
    db.prepare('DELETE FROM sessions WHERE token = ?').run(hit.token);
    return {};
  },

  // ---------------- workspace general ----------------
  checkSpaceDomain(ctx, { domain, spaceId }) {
    requireUser(ctx);
    const d = String(domain ?? '').trim().toLowerCase();
    if (!DOMAIN_RE.test(d)) return { available: false, reason: 'invalid' };
    const row = db.prepare(`SELECT id FROM records WHERE tbl = 'space' AND json_extract(data, '$.domain') = ?`).get(d) as { id: string } | undefined;
    return { available: !row || row.id === spaceId, reason: row && row.id !== spaceId ? 'taken' : undefined };
  },
  setSpaceDomain(ctx, { spaceId, domain }) {
    const uid = requireUser(ctx);
    const space = spaceOrThrow(spaceId);
    // a workspace setting (also the Sites domain): owners only, like the name and icon (policy.ts)
    if (roleOf(space, uid) !== 'owner') throw new ApiError('Only workspace owners can change the domain', 403);
    const d = String(domain ?? '').trim().toLowerCase();
    if (!DOMAIN_RE.test(d)) throw new ApiError('Domains can only contain lowercase letters, numbers and hyphens.');
    if (spaceUsingDomain(d, space.id)) throw new ApiError('This domain is already taken.');
    // WS-SPACE-SETTINGS-LOCK: 소유자 확인은 잠근 최신 space로 다시, 도메인 한 칸만 바꿔 동시에 바뀐 권한·설정을 덮지 않음, 감사는 거래 뒤
    // WS-SPACE-DOMAIN-UNIQUE 1단계: 같은 거래에서 새 도메인 판정 잠금을 행 잠금보다 먼저 기다려 잡고, 잡은 뒤 다시 확인한다 —
    // 같은 값을 노리는 두 요청은 차례로만 판정되어 하나만 저장된다(위 확인은 빠른 안내용)
    let oldDomain: string | undefined;
    const recordMap = tx(() => {
      lockSpaceDomain(d);
      if (spaceUsingDomain(d, space.id)) throw new ApiError('This domain is already taken.');
      return updateSpace(uid, space.id, (s) => {
        if (roleOf(s, uid) !== 'owner') throw new ApiError('Only workspace owners can change the domain', 403);
        oldDomain = s.domain;
        return { domain: d };
      });
    });
    if (d !== oldDomain) audit('workspace_domain_changed', { spaceId: space.id, actorId: uid, targetId: space.id, ip: ctx.ip, data: { oldValue: oldDomain, newValue: d } });
    return { recordMap };
  },
  leaveSpace(ctx, { spaceId }) {
    const uid = requireUser(ctx);
    const space = spaceOrThrow(spaceId);
    // 2단계: 판정·기록·감사를 잠근 뒤의 최신 space로(동시에 다른 소유자가 나가도 마지막 소유자 규칙이 지켜진다)
    detachMemberLocked(uid, space.id, uid, (fresh) => {
      if (!isSpaceMember(fresh, uid)) throw new ApiError('You are not a member of this workspace.', 403);
      const os = owners(fresh);
      if (os.length === 1 && os[0] === uid && (fresh.permissions ?? []).filter((p) => p.type === 'user_permission').length > 1) {
        throw new ApiError('Make someone else a workspace owner before leaving.');
      }
    });
    // 감사 기록은 거래 밖(COMMIT 뒤) — 기록 실패가 거래를 깨뜨리지 않게, 되돌려진 나가기는 기록하지 않게
    audit('member_left', { spaceId: space.id, actorId: uid, targetId: uid, ip: ctx.ip });
    return {};
  },
  deleteWorkspace(ctx, { spaceId, confirmName }) {
    const uid = requireUser(ctx);
    const space = spaceOrThrow(spaceId);
    const check = (s: SpaceRecord) => {
      if (roleOf(s, uid) !== 'owner') throw new ApiError('Only workspace owners can delete a workspace.', 403);
      if (String(confirmName ?? '').trim() !== s.name.trim()) throw new ApiError('Workspace name does not match.');
    };
    check(space);
    deleteWorkspace(space, uid, check);
    return {};
  },

  // ---------------- people ----------------
  setMemberRole(ctx, { spaceId, userId, role }) {
    const uid = requireUser(ctx);
    const space = spaceOrThrow(spaceId);
    requireAdmin(space, uid);
    const r = String(role);
    if (!['owner', 'membership_admin', 'editor', 'restricted_member'].includes(r)) throw new ApiError('Unknown role');
    // WS-SPACE-PERMISSIONS-LOCK: 권한·소유자 규칙은 잠근 최신 space로 다시 판정하고 그 권한 목록에서만 바꾼다 — 옛 목록 통째 저장으로
    // 동시에 바뀐 다른 회원 권한을 덮거나, 그사이 내려진 관리자의 변경이 저장되거나, 소유자 0명이 되는 것을 막는다. 감사 기록은 거래 뒤.
    let oldRole: ReturnType<typeof roleOf> | undefined;
    const recordMap = updateSpace(uid, space.id, (s) => {
      requireAdmin(s, uid);
      // Restricted members (only what's shared with them) are an Enterprise feature
      if (r === 'restricted_member' && s.plan_type !== 'enterprise') throw new ApiError('Upgrade your plan to add restricted members', 403);
      // membership admins can't create or demote owners
      if (roleOf(s, uid) !== 'owner' && (r === 'owner' || roleOf(s, String(userId)) === 'owner')) throw new ApiError('Only workspace owners can change owner roles.', 403);
      const os = owners(s);
      if (os.length === 1 && os[0] === userId && r !== 'owner') throw new ApiError('A workspace needs at least one owner.');
      oldRole = roleOf(s, String(userId));
      return { permissions: (s.permissions ?? []).map((p) => (p.type === 'user_permission' && p.user_id === userId ? { ...p, role: r as any } : p)) };
    });
    if (oldRole !== r) audit('member_role_updated', { spaceId: space.id, actorId: uid, targetId: String(userId), ip: ctx.ip, data: { oldRole, newRole: r } });
    return { recordMap };
  },
  removeMember(ctx, { spaceId, userId }) {
    const uid = requireUser(ctx);
    const space = spaceOrThrow(spaceId);
    const target = String(userId);
    // 2단계: 관리자·소유자 규칙을 잠근 뒤의 최신 space로 다시 판정(동시 역할 변경·내보내기와 겹쳐도 소유자 0명이 되지 않음)
    let oldRole = 'none';
    const recordMap = detachMemberLocked(uid, space.id, target, (fresh) => {
      requireAdmin(fresh, uid);
      if (roleOf(fresh, uid) !== 'owner' && roleOf(fresh, target) === 'owner') throw new ApiError('Only workspace owners can remove owners.', 403);
      const os = owners(fresh);
      if (os.length === 1 && os[0] === target) throw new ApiError('A workspace needs at least one owner.');
      oldRole = roleOf(fresh, target);
    });
    audit('member_removed', { spaceId: space.id, actorId: uid, targetId: target, ip: ctx.ip, data: { oldRole } });
    return { recordMap };
  },
  resetInviteLink(ctx, { spaceId }) {
    const uid = requireUser(ctx);
    const space = spaceOrThrow(spaceId);
    requireAdmin(space, uid);
    const code = randomBytes(15).toString('base64url');
    // WS-SPACE-SETTINGS-LOCK: 관리자 확인은 잠근 최신 space로, 코드 한 칸만 바꿈
    const recordMap = updateSpace(uid, space.id, (s) => {
      requireAdmin(s, uid);
      return { invite_link_code: code };
    });
    audit('invite_link_reset', { spaceId: space.id, actorId: uid, targetId: space.id, ip: ctx.ip });
    return { code, recordMap };
  },
  setInviteLinkEnabled(ctx, { spaceId, enabled }) {
    const uid = requireUser(ctx);
    const space = spaceOrThrow(spaceId);
    requireAdmin(space, uid);
    // WS-SPACE-SETTINGS-LOCK: 잠근 최신 설정에 한 칸만 바꿈(동시에 바뀐 다른 설정 보존), 감사는 거래 뒤
    let changed = false;
    const recordMap = updateSpace(uid, space.id, (s) => {
      requireAdmin(s, uid);
      changed = (s.settings as any)?.invite_link_enabled !== false !== !!enabled;
      return { settings: { ...(s.settings ?? {}), invite_link_enabled: !!enabled }, invite_link_code: s.invite_link_code || randomBytes(15).toString('base64url') };
    });
    if (changed) audit('invite_link_toggled', { spaceId: space.id, actorId: uid, targetId: space.id, ip: ctx.ip, data: { enabled: !!enabled } });
    return { recordMap };
  },
  joinSpaceByInviteLink(ctx, { code }) {
    const uid = requireUser(ctx);
    const row = db.prepare(`SELECT data FROM records WHERE tbl = 'space' AND json_extract(data, '$.invite_link_code') = ?`).get(String(code ?? '')) as { data: string } | undefined;
    if (!row) throw new ApiError('This invite link is invalid or has been reset.', 404);
    const space = JSON.parse(row.data) as SpaceRecord;
    if ((space.settings as any)?.invite_link_enabled === false) throw new ApiError('This invite link has been disabled.', 403);
    if (!isSpaceMember(space, uid)) {
      addMember(space.id, uid, 'editor');
      audit('member_joined', { spaceId: space.id, actorId: uid, targetId: uid, ip: ctx.ip, data: { via: 'invite_link' } });
    }
    return { spaceId: space.id, domain: space.domain };
  },
  /** Users that have page access in this workspace without being members (Settings › People › Guests: workspace
   *  owners and membership admins, who invite and remove guests). Only pages the caller can open are listed. */
  getWorkspaceGuests(ctx, { spaceId }) {
    const uid = requireUser(ctx);
    const space = spaceOrThrow(spaceId);
    requireAdmin(space, uid);
    const members = new Set((space.permissions ?? []).filter((p) => p.type === 'user_permission' && p.role !== 'none').map((p) => p.user_id));
    const rows = db.prepare(`SELECT data FROM records WHERE tbl = 'block' AND space_id = ? AND alive = 1 AND data LIKE '%"user_permission"%'`).all(space.id) as { data: string }[];
    const guests = new Map<string, Set<string>>();
    const rm = new RecordMapBuilder(uid);
    for (const r of rows) {
      const b = JSON.parse(r.data) as BlockRecord;
      for (const p of b.permissions ?? []) {
        if (p.type !== 'user_permission' || !p.user_id || members.has(p.user_id) || p.role === 'none') continue;
        if (!guests.has(p.user_id)) guests.set(p.user_id, new Set());
        // a member's private page shared with a guest stays private: neither its id nor its record are listed
        if (blockRole(b.id, uid) === 'none') continue;
        guests.get(p.user_id)!.add(b.id);
        rm.add('block', b);
      }
    }
    for (const id of guests.keys()) rm.add('lit_user', getRecord('lit_user', id), 'reader');
    return { guests: [...guests.entries()].map(([userId, pages]) => ({ userId, pageIds: [...pages] })), recordMap: rm.map };
  },

  // ---------------- teamspaces ----------------
  /** Settings › Teamspaces › Default teamspaces: newly-default teamspaces are joined by every current member
   *  (new members join them through addMember). */
  setDefaultTeams(ctx, { spaceId, teamIds }) {
    const uid = requireUser(ctx);
    const space = spaceOrThrow(spaceId);
    requireAdmin(space, uid);
    const ids = [...new Set((Array.isArray(teamIds) ? teamIds : []).map(String))];
    // WS-SPACE-SETTINGS-LOCK: 한 거래에서 space를 먼저 잠그고(회원 내보내기·삭제와 같은 순서) 관리자·회원 목록을 최신 값으로 → 대상 팀·회원 사이드바를
    // 잠근 뒤 최신 값에 덧붙임. 옛 값 통째 저장으로 동시에 바뀐 권한·팀 멤버·사이드바를 덮거나 그사이 나간 회원을 팀에 넣지 않는다.
    return tx(() => {
      const s = lockSpace(space.id);
      requireAdmin(s, uid);
      const members = (s.permissions ?? []).filter((p) => p.type === 'user_permission' && p.user_id && p.role !== 'none').map((p) => p.user_id!);
      const svIds = members.map((m) => spaceViewOf(m, s.id)?.id).filter((id): id is string => !!id);
      lockRecords([...ids.map((id) => ({ table: 'team', id })), ...svIds.map((id) => ({ table: 'space_view', id }))]);
      const teams = ids.map((id) => getRecord<TeamRecord>('team', id)).filter((tm): tm is TeamRecord => !!tm && tm.space_id === s.id && tm.alive !== false && !tm.archived_by);
      if (!teams.length) throw new ApiError('Select at least one default team');
      const before = new Set(s.default_team_ids ?? []);
      const items: { table: Table; record: BaseRecord }[] = [{ table: 'space', record: { ...s, default_team_ids: teams.map((tm) => tm.id) } }];
      const views = new Map<string, SpaceViewRecord>();
      const now = Date.now();
      for (const team of teams) {
        if (before.has(team.id)) continue;
        const have = new Set((team.membership ?? []).map((m) => m.user_id));
        const membership = [...(team.membership ?? []), ...members.filter((m) => !have.has(m)).map((m) => ({ user_id: m, role: 'member' as const, added_time: now }))];
        items.push({ table: 'team', record: { ...team, membership, settings: { ...(team.settings ?? {}), type: 'open' } } });
        for (const m of members) {
          const sv = views.get(m) ?? spaceViewOf(m, s.id);
          if (sv && !(sv.joined_teams ?? []).includes(team.id)) views.set(m, { ...sv, joined_teams: [...(sv.joined_teams ?? []), team.id] });
        }
      }
      for (const sv of views.values()) items.push({ table: 'space_view', record: sv });
      return { recordMap: commit(uid, items) };
    });
  },

  // ---------------- requests (Settings › Requests; members ask, admins approve) ----------------
  requestMembers(ctx, { spaceId, emails }) {
    const uid = requireUser(ctx);
    const space = spaceOrThrow(spaceId);
    if (!isSpaceMember(space, uid)) throw new ApiError('Not a member', 403);
    assertWorkspacePolicy(space, 'member_request', uid);
    const list = [...new Set((Array.isArray(emails) ? emails : []).map((e) => String(e).trim().toLowerCase()).filter((e) => /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(e)))];
    if (!list.length) throw new ApiError('Enter at least one valid email address.');
    const req = { id: newId(), emails: list, requested_by: uid, created_time: Date.now() };
    // WS-MEMBER-REQUESTS-LOCK: 잠근 뒤 최신 요청 목록에 덧붙인다(그사이 들어온 다른 요청·설정을 덮지 않음), 알림은 거래 뒤
    const recordMap = updateSpace(uid, space.id, (s) => {
      if (!isSpaceMember(s, uid)) throw new ApiError('Not a member', 403);
      return { settings: { ...(s.settings ?? {}), member_requests: [...(((s.settings as any)?.member_requests ?? []) as unknown[]), req] } };
    });
    notifyWorkspaceRequest({ spaceId: space.id, requesterId: uid, kind: 'member', emails: list, requestId: req.id });
    return { request: req, recordMap };
  },
  resolveMemberRequest(ctx, { spaceId, requestId, approve }) {
    const uid = requireUser(ctx);
    const space = spaceOrThrow(spaceId);
    requireAdmin(space, uid);
    const reqs = ((space.settings as any)?.member_requests ?? []) as MemberRequest[];
    const req = reqs.find((r) => r.id === requestId);
    if (!req) throw new ApiError('Request not found', 404);
    let userIds: string[] = [];
    if (approve) userIds = (inviteMembers(ctx, { spaceId: space.id, emails: req.emails, role: 'editor' }) as { userIds: string[] }).userIds;
    // : admins' Inbox items show the outcome; teamspace-invite requests also join that teamspace
    memberRequestResolved(space, req, !!approve, uid, userIds);
    for (const email of req.emails) audit('membership_request_resolved', { spaceId: space.id, actorId: uid, ip: ctx.ip, data: { email, status: approve ? 'approved' : 'declined' } });
    // WS-MEMBER-REQUESTS-LOCK: 잠근 뒤 최신 목록에서 이 요청만 뺀다(예전엔 처음 읽은 목록으로 저장해 그사이 들어온 요청이 사라졌음)
    const rm = new RecordMapBuilder(uid);
    rm.map = updateSpace(uid, space.id, (s) => {
      const cur = ((s.settings as any)?.member_requests ?? []) as MemberRequest[];
      return { settings: { ...(s.settings ?? {}), member_requests: cur.filter((r) => r.id !== requestId) } };
    }) ?? rm.map;
    for (const id of userIds) rm.add('lit_user', getRecord('lit_user', id), 'reader');
    if (req.requested_by) notifyWorkspaceRequestResolved({ spaceId: space.id, requesterId: req.requested_by, actorId: uid, kind: 'member', status: approve ? 'approved' : 'denied', emails: req.emails, self: !!req.self, spaceName: space.name ?? '' });
    return { userIds, recordMap: rm.map };
  },
  requestUpgrade(ctx, { spaceId, plan, note }) {
    const uid = requireUser(ctx);
    const space = spaceOrThrow(spaceId);
    if (!isSpaceMember(space, uid)) throw new ApiError('Not a member', 403);
    if ((space.settings as any)?.allow_upgrade_requests === false) throw new ApiError('Workspace owners have turned off upgrade requests.', 403);
    const p = String(plan ?? '');
    if (!['plus', 'business', 'enterprise', 'lit_ai'].includes(p)) throw new ApiError('Unknown plan');
    const list = ((space.settings as any)?.upgrade_requests ?? []) as { plan: string; requested_by: string }[];
    if (list.some((r) => r.plan === p && r.requested_by === uid)) throw new ApiError('You already requested this upgrade.');
    const req = { id: newId(), plan: p, note: String(note ?? '').slice(0, 500), requested_by: uid, created_time: Date.now() };
    // WS-MEMBER-REQUESTS-LOCK: 잠근 뒤 최신 목록으로 중복 판정·덧붙임
    const recordMap = updateSpace(uid, space.id, (s) => {
      const cur = ((s.settings as any)?.upgrade_requests ?? []) as { plan: string; requested_by: string }[];
      if (cur.some((r) => r.plan === p && r.requested_by === uid)) throw new ApiError('You already requested this upgrade.');
      return { settings: { ...(s.settings ?? {}), upgrade_requests: [...cur, req] } };
    });
    notifyWorkspaceRequest({ spaceId: space.id, requesterId: uid, kind: 'upgrade', plan: p, message: req.note, requestId: req.id });
    return { request: req, recordMap };
  },
  /** Simulated billing: owners switch plan tiers locally (no payment), clearing matching upgrade requests. */
  changePlan(ctx, { spaceId, plan }) {
    const uid = requireUser(ctx);
    const space = spaceOrThrow(spaceId);
    if (roleOf(space, uid) !== 'owner') throw new ApiError('Only workspace owners can change the plan.', 403);
    const p = String(plan ?? '');
    if (!['free', 'plus', 'business', 'enterprise'].includes(p)) throw new ApiError('Unknown plan');
    // a request is met once the workspace has that plan or a higher one; AI comes with Business and Enterprise
    const rank: Record<string, number> = { free: 0, plus: 1, business: 2, enterprise: 3 };
    const met = (r: { plan: string }) => (r.plan === 'lit_ai' ? rank[p] >= rank.business : (rank[r.plan] ?? 99) <= rank[p]);
    // WS-MEMBER-REQUESTS-LOCK: 잠근 뒤 최신 값으로 소유자 재확인·충족된 요청 계산(그사이 들어온 요청·설정 보존)
    let reqs: { plan: string; requested_by?: string }[] = [];
    const recordMap = updateSpace(uid, space.id, (s) => {
      if (roleOf(s, uid) !== 'owner') throw new ApiError('Only workspace owners can change the plan.', 403);
      reqs = ((s.settings as any)?.upgrade_requests ?? []) as { plan: string; requested_by?: string }[];
      return { plan_type: p as SpaceRecord['plan_type'], settings: { ...(s.settings ?? {}), upgrade_requests: reqs.filter((r) => !met(r)), plan_changed_time: Date.now() } };
    });
    for (const r of reqs) {
      if (met(r) && r.requested_by) notifyWorkspaceRequestResolved({ spaceId: space.id, requesterId: r.requested_by, actorId: uid, kind: 'upgrade', status: 'approved', plan: r.plan });
    }
    return { recordMap };
  },

  /** Settings › Public pages tiles: pages shared publicly (Share › Publish = Sites, General access link = Anyone with the link). */
  getPublicPages(ctx, { spaceId }) {
    const uid = requireUser(ctx);
    const space = spaceOrThrow(spaceId);
    if (!isSpaceMember(space, uid)) throw new ApiError('Not a member', 403);
    const rows = db.prepare(`SELECT data FROM records WHERE tbl = 'block' AND space_id = ? AND alive = 1 AND data LIKE '%"public_permission"%'`).all(space.id) as { data: string }[];
    const rm = new RecordMapBuilder(uid);
    const pages: { blockId: string; kind: 'site' | 'link' | 'form'; published_time?: number; published_by_id?: string; viewId?: string; title?: string }[] = [];
    for (const r of rows) {
      const b = JSON.parse(r.data) as BlockRecord;
      const p = (b.permissions ?? []).find((x) => x.type === 'public_permission' && x.role !== 'none');
      if (!p || (p.expiry_time && p.expiry_time < Date.now())) continue;
      // publishing switched off for the workspace or the page's teamspace: the link is down
      if (publicLinksOff(lookup, space, b)) continue;
      pages.push({ blockId: b.id, kind: p.published ? 'site' : 'link', published_time: p.published_time ?? p.added_timestamp ?? (b as any).last_edited_time, published_by_id: p.published_by_id ?? (b as any).created_by_id });
      rm.add('block', b);
      const by = p.published_by_id ?? (b as any).created_by_id;
      if (by) rm.add('lit_user', getRecord('lit_user', by), 'reader');
    }
    // Public forms (form views shared with "Anyone on the web with link")
    if (!space.disable_public_access) {
      const views = db.prepare(`SELECT data FROM records WHERE tbl = 'collection_view' AND space_id = ? AND alive = 1 AND data LIKE '%"form_config"%'`).all(space.id) as { data: string }[];
      for (const r of views) {
        const v = JSON.parse(r.data) as any;
        const form = v.type === 'form' ? formConfigOf(v.format) : undefined;
        if (!form || form.permission !== 'public') continue;
        const host = getRecord<BlockRecord>('block', v.parent_id);
        if (!host || !host.alive || blockRole(host.id, uid) === 'none') continue;
        const title = String((form as any).title ?? '').trim() || toPlainText(v.name) || toPlainText(host.properties?.title);
        pages.push({ blockId: host.id, kind: 'form', viewId: v.id, title, published_time: v.last_edited_time ?? host.last_edited_time, published_by_id: (form as any).ownerId ?? host.created_by_id });
        rm.add('block', host);
        const by = (form as any).ownerId ?? host.created_by_id;
        if (by) rm.add('lit_user', getRecord('lit_user', by), 'reader');
      }
    }
    pages.sort((a, b) => (b.published_time ?? 0) - (a.published_time ?? 0));
    return { pages, recordMap: rm.map };
  },

  /** Sites domain root (/site/<domain>, Settings › Public pages › Domains › Homepage): the
   *  workspace's homepage when it is a live published page. Works without a session, like a public site. */
  getSiteHome(_ctx, { domain }) {
    const d = String(domain ?? '').trim().toLowerCase().replace(/\.litpage\.site$/, '');
    const row = /^[a-z0-9-]{1,63}$/.test(d) ? db.prepare(`SELECT data FROM records WHERE tbl = 'space' AND json_extract(data, '$.domain') = ?`).get(d) as { data: string } | undefined : undefined;
    const space = row ? JSON.parse(row.data) as SpaceRecord : undefined;
    if (!space || (space as any).deleted_time || space.disable_public_access) throw new ApiError('Not found', 404);
    const homeId = (space.settings as any)?.public_home_page as string | undefined;
    const page = homeId ? getRecord<BlockRecord>('block', homeId) : undefined;
    if (!page || !page.alive || page.space_id !== space.id || !isPublishedSitePage(page) || blockRole(page.id, null) === 'none') throw new ApiError('Not found', 404);
    return { pageId: page.id, title: toPlainText(page.properties?.title) };
  },

  /** People › Guests › Remove from workspace: drops the guest's page permissions in this workspace. */
  removeGuest(ctx, { spaceId, userId }) {
    const uid = requireUser(ctx);
    const space = spaceOrThrow(spaceId);
    requireAdmin(space, uid);
    const target = String(userId ?? '');
    if (isSpaceMember(space, target)) throw new ApiError('This person is a workspace member.');
    const rows = db.prepare(`SELECT data FROM records WHERE tbl = 'block' AND space_id = ? AND data LIKE ?`).all(space.id, `%${target}%`) as { data: string }[];
    const items: { table: Table; record: BaseRecord }[] = [];
    for (const r of rows) {
      const b = JSON.parse(r.data) as BlockRecord;
      const perms = b.permissions ?? [];
      const next = perms.filter((p) => !(p.type === 'user_permission' && p.user_id === target));
      if (next.length !== perms.length) items.push({ table: 'block', record: { ...b, permissions: next } });
    }
    if (items.length) audit('guest_removed', { spaceId: space.id, actorId: uid, targetId: target, ip: ctx.ip });
    return { count: items.length, recordMap: commit(uid, items) };
  },

  // ---------------- General › Allowed domains (people with these email domains join on sign-up) ----------------
  setAllowedEmailDomains(ctx, { spaceId, domains }) {
    const uid = requireUser(ctx);
    const space = spaceOrThrow(spaceId);
    if (roleOf(space, uid) !== 'owner') throw new ApiError('Only workspace owners can change allowed email domains.', 403);
    const list = [...new Set((Array.isArray(domains) ? domains : []).map((d) => String(d).trim().toLowerCase().replace(/^@/, '')))].filter(Boolean).slice(0, 50);
    // only domains that members of this workspace already use
    const memberDomainsOf = (s: SpaceRecord) => new Set((s.permissions ?? []).filter((p) => p.user_id && p.role !== 'none')
      .map((p) => String(getRecord<any>('lit_user', p.user_id!)?.email ?? '').split('@')[1]).filter(Boolean));
    const notMember = (d: string) => new ApiError(`Add a domain that a member of this workspace uses (“${d}” isn’t one).`);
    const memberDomains = memberDomainsOf(space);
    for (const d of list) {
      if (!/^([a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,}$/.test(d)) throw new ApiError(`“${d}” is not a valid domain.`);
      if (PUBLIC_EMAIL_DOMAINS.has(d)) throw new ApiError('That domain is not allowed');
      if (!memberDomains.has(d)) throw notMember(d);
    }
    // WS-SPACE-SETTINGS-LOCK: 소유자 확인·이전 목록·「소속 회원이 쓰는 도메인인가」는 잠근 최신 space로 다시 판정(그사이 그 도메인의 마지막
    // 회원이 빠졌으면 거절·이전 설정 그대로), 한 칸만 바꿈, 감사는 거래 뒤. 형식·공용 도메인 검사는 공간 값과 무관해 바깥에 둠.
    let before = new Set<string>();
    const recordMap = updateSpace(uid, space.id, (s) => {
      if (roleOf(s, uid) !== 'owner') throw new ApiError('Only workspace owners can change allowed email domains.', 403);
      const fresh = memberDomainsOf(s);
      for (const d of list) if (!fresh.has(d)) throw notMember(d);
      before = new Set<string>(((s.settings as any)?.allowed_email_domains ?? []) as string[]);
      return { settings: { ...(s.settings ?? {}), allowed_email_domains: list } };
    });
    for (const d of list) if (!before.has(d)) audit('allowed_email_domain_added', { spaceId: space.id, actorId: uid, targetId: space.id, ip: ctx.ip, data: { addedValue: d } });
    for (const d of before) if (!list.includes(d)) audit('allowed_email_domain_removed', { spaceId: space.id, actorId: uid, targetId: space.id, ip: ctx.ip, data: { removedValue: d } });
    return { domains: list, recordMap };
  },

  // ---------------- People › Add members: who an email belongs to ----------------
  /** Preferences › Profile discoverability : an invite shows the invitee's name and photo only
   *  when they allow it (user_settings.settings.profile_discoverable, default on); otherwise just the email — the
   *  answer doesn't reveal whether the address has an account. */
  lookupInvitees(ctx, { spaceId, emails }) {
    const uid = requireUser(ctx);
    const space = spaceOrThrow(spaceId);
    if (!isSpaceMember(space, uid)) throw new ApiError('Not a member', 403);
    if (!hit(`invitee-lookup:user:${uid}`, 120, 10 * 60_000)) throw new RateLimitError();
    const list = [...new Set((Array.isArray(emails) ? emails : []).map((e) => String(e).trim().toLowerCase()).filter((e) => /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(e)))].slice(0, 20);
    return {
      invitees: list.map((email) => {
        const id = findUserIdByEmail(email);
        if (!id) return { email };
        const prefs = (getRecord<any>('user_settings', id)?.settings ?? {}) as Record<string, unknown>;
        if (prefs.profile_discoverable === false) return { email };
        const u = getRecord<any>('lit_user', id);
        return { email, name: u?.name || undefined, profilePhoto: u?.profile_photo || undefined };
      }),
    };
  },

  // ---------------- guests → members (People › Guests › Upgrade, Suggestions) ----------------
  upgradeGuests(ctx, { spaceId, userIds, role }) {
    const uid = requireUser(ctx);
    const space = spaceOrThrow(spaceId);
    requireAdmin(space, uid);
    // "Upgrade to restricted member" (Enterprise) keeps them limited to what's shared with them
    const r = role === 'restricted_member' ? 'restricted_member' : 'editor';
    if (r === 'restricted_member' && space.plan_type !== 'enterprise') throw new ApiError('Upgrade your plan to add restricted members', 403);
    const ids = [...new Set((Array.isArray(userIds) ? userIds : []).map(String))].slice(0, 100);
    const added: string[] = [];
    for (const id of ids) {
      if (!getRecord('lit_user', id) || isSpaceMember(getRecord<SpaceRecord>('space', space.id), id)) continue;
      addMember(space.id, id, r);
      audit('member_invited', { spaceId: space.id, actorId: uid, targetId: id, ip: ctx.ip, data: { newRole: r, fromGuest: true } });
      added.push(id);
    }
    const rm = new RecordMapBuilder(uid);
    rm.add('space', getRecord<SpaceRecord>('space', space.id));
    for (const id of added) rm.add('lit_user', getRecord('lit_user', id), 'reader');
    return { userIds: added, recordMap: rm.map };
  },

  // ---------------- groups (People › Groups; "Allow all members to create groups", group owners) ----------------
  createGroup(ctx, { spaceId, name, memberIds }) {
    const uid = requireUser(ctx);
    const space = spaceOrThrow(spaceId);
    const n = String(name ?? '').trim().slice(0, 100);
    if (!n) throw new ApiError('Give the group a name.');
    // WS-SPACE-PERMISSIONS-LOCK: 잠근 최신 space로 자격 판정·그룹 목록에 덧붙임(동시에 만든 다른 그룹·설정 보존), 감사 기록은 거래 뒤
    let group!: { id: string; name: string; member_ids: string[]; owner_ids: string[]; created_time: number; created_by_id: string };
    const recordMap = updateSpace(uid, space.id, (s) => {
      if (!isSpaceMember(s, uid)) throw new ApiError('Not a member', 403);
      if ((s.settings as any)?.restrict_group_creation && !isSpaceAdmin(s, uid)) throw new ApiError('Only workspace owners or membership admins can add a permission group.', 403);
      const members = new Set((s.permissions ?? []).filter((p) => p.user_id && p.role !== 'none').map((p) => p.user_id!));
      const list = ((s.settings as any)?.groups ?? []) as any[];
      group = { id: newId(), name: n, member_ids: (Array.isArray(memberIds) ? memberIds : []).map(String).filter((id) => members.has(id)), owner_ids: [uid], created_time: Date.now(), created_by_id: uid };
      return { settings: { ...(s.settings ?? {}), groups: [...list, group] } };
    });
    audit('workspace.group.created', { spaceId: space.id, actorId: uid, targetId: group.id, ip: ctx.ip, data: { groupName: n } });
    return { group, recordMap };
  },
  /** Rename / members / owners. Workspace admins and the group's owners (Make group owner). */
  updateGroup(ctx, { spaceId, groupId, name, memberIds, ownerIds }) {
    const uid = requireUser(ctx);
    const space = spaceOrThrow(spaceId);
    type Group = { id: string; name: string; member_ids: string[]; owner_ids?: string[]; created_by_id?: string };
    // WS-SPACE-PERMISSIONS-LOCK: 잠근 최신 space의 그룹·권한으로 판정·계산(동시에 바뀐 다른 그룹·멤버를 덮지 않음)
    let next!: Group;
    const recordMap = updateSpace(uid, space.id, (s) => {
      const list = ((s.settings as any)?.groups ?? []) as Group[];
      const g = list.find((x) => x.id === groupId);
      if (!g) throw new ApiError('Group not found', 404);
      const groupOwner = (g.owner_ids ?? (g.created_by_id ? [g.created_by_id] : [])).includes(uid);
      if (!isSpaceAdmin(s, uid) && !groupOwner) throw new ApiError('Only group owners and workspace admins can manage this group.', 403);
      const members = new Set((s.permissions ?? []).filter((p) => p.user_id && p.role !== 'none').map((p) => p.user_id!));
      next = { ...g };
      if (name !== undefined) {
        const n = String(name).trim().slice(0, 100);
        if (!n) throw new ApiError('Give the group a name.');
        next.name = n;
      }
      if (Array.isArray(memberIds)) next.member_ids = [...new Set(memberIds.map(String))].filter((id) => members.has(id));
      if (Array.isArray(ownerIds)) next.owner_ids = [...new Set(ownerIds.map(String))].filter((id) => members.has(id) && next.member_ids.includes(id) || id === uid);
      return { settings: { ...(s.settings ?? {}), groups: list.map((x) => (x.id === g.id ? next : x)) } };
    });
    return { group: next, recordMap };
  },
  deleteGroup(ctx, { spaceId, groupId }) {
    const uid = requireUser(ctx);
    const space = spaceOrThrow(spaceId);
    // WS-SPACE-PERMISSIONS-LOCK: 잠근 최신 그룹 목록에서 이 그룹만 뺀다(동시에 만든·고친 다른 그룹 보존)
    const recordMap = updateSpace(uid, space.id, (s) => {
      const list = ((s.settings as any)?.groups ?? []) as { id: string; owner_ids?: string[]; created_by_id?: string }[];
      const g = list.find((x) => x.id === groupId);
      if (!g) throw new ApiError('Group not found', 404);
      if (!isSpaceAdmin(s, uid) && !(g.owner_ids ?? (g.created_by_id ? [g.created_by_id] : [])).includes(uid)) throw new ApiError('Only group owners and workspace admins can delete this group.', 403);
      return { settings: { ...(s.settings ?? {}), groups: list.filter((x) => x.id !== groupId) } };
    });
    return { recordMap };
  },

  // ---------------- temporary members (Add members › Temporary member, Edit expiration date) ----------------
  setMemberExpiration(ctx, { spaceId, userId, expiry }) {
    const uid = requireUser(ctx);
    const space = spaceOrThrow(spaceId);
    const target = String(userId ?? '');
    const ms = expiry === null ? null : Number(expiry);
    if (ms !== null && (!Number.isFinite(ms) || ms <= Date.now() || ms > Date.now() + 366 * 86_400_000)) throw new ApiError('Choose an expiration date within the next year.');
    // WS-SPACE-PERMISSIONS-LOCK: 소유자 확인·대상 역할·기한은 잠근 최신 권한으로 판정하고 그 목록에서만 바꾼다, 감사 기록은 거래 뒤
    let oldDate: number | null = null;
    const recordMap = updateSpace(uid, space.id, (s) => {
      if (roleOf(s, uid) !== 'owner') throw new ApiError('Only workspace owners can manage temporary members.', 403);
      if (roleOf(s, target) === 'owner') throw new ApiError('Workspace owners can’t be temporary members.');
      let found = false;
      const permissions = (s.permissions ?? []).map((p) => {
        if (p.type !== 'user_permission' || p.user_id !== target || p.role === 'none') return p;
        found = true;
        const { expires_at: _old, ...rest } = p as any;
        return ms === null ? rest : { ...rest, expires_at: ms };
      });
      if (!found) throw new ApiError('Not a member', 404);
      oldDate = ((s.permissions ?? []).find((p) => p.user_id === target) as any)?.expires_at ?? null;
      return { permissions };
    });
    audit('workspace.member.expiry.updated', { spaceId: space.id, actorId: uid, targetId: target, ip: ctx.ip, data: { oldDate, newDate: ms } });
    return { recordMap };
  },

  // ---------------- People › Recently left (Enterprise): transfer a former member's private pages ----------------
  getRecentlyLeft(ctx, { spaceId }) {
    const uid = requireUser(ctx);
    const space = spaceOrThrow(spaceId);
    if (roleOf(space, uid) !== 'owner') throw new ApiError('Only workspace owners can transfer content.', 403);
    const since = Date.now() - 30 * 86_400_000;
    // 이식판: SQLite의 MAX() 바깥 칸(가장 최근 행의 값)과 같은 결과를 Postgres DISTINCT ON으로 얻는다
    const rows = db.prepare(`SELECT DISTINCT ON (target_id) target_id, actor_id, event, time FROM audit_log WHERE space_id = ? AND event IN ('member_removed', 'member_left') AND time > ? ORDER BY target_id, time DESC`).all(space.id, since) as { target_id: string; time: number }[];
    const rm = new RecordMapBuilder(uid);
    const people = rows
      .filter((r) => r.target_id && !isSpaceMember(space, r.target_id))
      .map((r) => {
        const pages = privatePagesOf(space.id, r.target_id);
        rm.add('lit_user', getRecord('lit_user', r.target_id), 'reader');
        return { userId: r.target_id, leftTime: r.time, privatePages: pages.length };
      })
      .filter((p) => p.privatePages > 0);
    return { people, recordMap: rm.map };
  },
  transferPrivatePages(ctx, { spaceId, fromUserId, toUserId }) {
    const uid = requireUser(ctx);
    const space = spaceOrThrow(spaceId);
    if (roleOf(space, uid) !== 'owner') throw new ApiError('Only workspace owners can transfer content.', 403);
    const from = String(fromUserId ?? '');
    const to = String(toUserId ?? '');
    if (isSpaceMember(space, from)) throw new ApiError('This person is still a member of the workspace.');
    if (!isSpaceMember(space, to)) throw new ApiError('Pages can only be transferred to a workspace member.');
    const pages = privatePagesOf(space.id, from);
    const sv = spaceViewOf(to, space.id);
    if (!sv) throw new ApiError('Workspace could not be found', 404);
    const items: { table: Table; record: BaseRecord }[] = pages.map((b) => ({
      table: 'block' as Table,
      record: { ...b, permissions: [{ type: 'user_permission', role: 'editor', user_id: to, added_timestamp: Date.now() }] } as BlockRecord,
    }));
    items.push({ table: 'space_view', record: { ...sv, private_pages: [...pages.map((b) => b.id).filter((id) => !(sv.private_pages ?? []).includes(id)), ...(sv.private_pages ?? [])] } });
    for (const b of pages) audit('page_permission_updated', { spaceId: space.id, actorId: uid, targetId: b.id, ip: ctx.ip, data: { pageName: '', kind: 'user_permission', userId: to, oldRole: 'none', newRole: 'editor', transferredFrom: from, withAdminPerms: true } });
    commit(uid, items);
    return { count: pages.length };
  },

  // ---------------- custom emoji (any member may add; creator or admin may remove) ----------------
  addCustomEmoji(ctx, { spaceId, name, url }) {
    const uid = requireUser(ctx);
    const space = spaceOrThrow(spaceId);
    const n = String(name ?? '').trim().toLowerCase().replace(/\s+/g, '-');
    if (!EMOJI_NAME_RE.test(n)) throw new ApiError('Emoji names can only contain letters, numbers, dashes and underscores.');
    if (!/^(\/files\/|https?:\/\/|data:image\/)/.test(String(url ?? ''))) throw new ApiError('Upload an image first.');
    const emoji = { id: newId(), name: n, url: String(url), created_by_id: uid, created_time: Date.now() };
    // WS-SPACE-SETTINGS-LOCK: 자격·이름 중복은 잠근 최신 목록으로 판정하고 거기에 덧붙임(동시에 추가된 이모지 보존·같은 이름 두 번 방지), 감사는 거래 뒤
    const recordMap = updateSpace(uid, space.id, (s) => {
      if (!isSpaceMember(s, uid)) throw new ApiError('Not a member', 403);
      if ((s.settings as any)?.emoji_admin_only && !isSpaceAdmin(s, uid)) throw new ApiError('Only workspace owners can add custom emojis.', 403);
      const list = ((s.settings as any)?.custom_emojis ?? []) as { id: string; name: string }[];
      if (list.some((e) => e.name === n)) throw new ApiError(`An emoji named “${n}” already exists.`);
      return { settings: { ...(s.settings ?? {}), custom_emojis: [emoji, ...list] } };
    });
    audit('workspace.custom_emoji.created', { spaceId: space.id, actorId: uid, targetId: emoji.id, ip: ctx.ip, data: { name: n } });
    return { emoji, recordMap };
  },
  editCustomEmoji(ctx, { spaceId, emojiId, name, url }) {
    const uid = requireUser(ctx);
    const space = spaceOrThrow(spaceId);
    // WS-SPACE-SETTINGS-LOCK: 잠근 최신 목록으로 권한·이름 중복 판정, 그 이모지만 바꿈, 감사는 거래 뒤
    let n = '';
    const recordMap = updateSpace(uid, space.id, (s) => {
      const list = ((s.settings as any)?.custom_emojis ?? []) as { id: string; name: string; url: string; created_by_id: string }[];
      const e = list.find((x) => x.id === emojiId);
      if (!e) throw new ApiError('Emoji not found', 404);
      if (e.created_by_id !== uid && !isSpaceAdmin(s, uid)) throw new ApiError('You cannot change this emoji', 403);
      n = String(name ?? e.name).trim().toLowerCase().replace(/\s+/g, '-');
      if (!EMOJI_NAME_RE.test(n)) throw new ApiError('Emoji names can only contain letters, numbers, dashes and underscores.');
      if (list.some((x) => x.name === n && x.id !== e.id)) throw new ApiError('That name is already in use');
      const u = String(url ?? e.url);
      if (!/^(\/files\/|https?:\/\/|data:image\/)/.test(u)) throw new ApiError('Upload an image first.');
      return { settings: { ...(s.settings ?? {}), custom_emojis: list.map((x) => (x.id === e.id ? { ...x, name: n, url: u } : x)) } };
    });
    audit('workspace.custom_emoji.updated', { spaceId: space.id, actorId: uid, targetId: String(emojiId), ip: ctx.ip, data: { name: n } });
    return { recordMap };
  },
  removeCustomEmoji(ctx, { spaceId, emojiId }) {
    const uid = requireUser(ctx);
    const space = spaceOrThrow(spaceId);
    // WS-SPACE-SETTINGS-LOCK: 잠근 최신 목록에서 그 이모지만 뺌(동시에 추가된 이모지 보존), 감사는 거래 뒤
    const recordMap = updateSpace(uid, space.id, (s) => {
      const list = ((s.settings as any)?.custom_emojis ?? []) as { id: string; created_by_id: string }[];
      const e = list.find((x) => x.id === emojiId);
      if (!e) throw new ApiError('Emoji not found', 404);
      if (e.created_by_id !== uid && !isSpaceAdmin(s, uid)) throw new ApiError('Only the person who added this emoji or a workspace owner can remove it.', 403);
      return { settings: { ...(s.settings ?? {}), custom_emojis: list.filter((x) => x.id !== emojiId) } };
    });
    audit('workspace.custom_emoji.deleted', { spaceId: space.id, actorId: uid, targetId: String(emojiId), ip: ctx.ip });
    return { recordMap };
  },
};

/** Temporary members (People › Add members › Temporary member) lose access when their expiration date passes. */
export function expireTemporaryMembers(now = Date.now()): number {
  let n = 0;
  const rows = db.prepare(`SELECT data FROM records WHERE tbl = 'space' AND data LIKE '%"expires_at"%'`).all() as { data: string }[];
  const expired = (s: SpaceRecord, userId: string) => (s.permissions ?? []).some((p: any) => p.type === 'user_permission' && p.user_id === userId && typeof p.expires_at === 'number' && p.expires_at <= now);
  for (const r of rows) {
    const space = JSON.parse(r.data) as SpaceRecord;
    for (const p of [...(space.permissions ?? [])] as any[]) {
      if (p.type !== 'user_permission' || !p.user_id || !expired(space, p.user_id)) continue;
      // 이식판 WS-USER-ROOT-SPACE-VIEWS 2단계 후속: 회원마다 한 거래 — space를 잠근 뒤 최신 값으로 아직 만료인지 다시 보고(그사이 기한 연장·
      // 정식 회원 전환·이미 나감이면 건너뜀), 최신 값으로 정리한다. 처음 목록은 후보일 뿐이다.
      let skip = false;
      try {
        detachMemberLocked(p.user_id, space.id, p.user_id, (fresh) => {
          if (!expired(fresh, p.user_id)) {
            skip = true;
            throw new ApiError('not expired', 409);
          }
        });
      } catch (e) {
        if (skip || (e instanceof ApiError && e.status === 404)) continue;
        throw e;
      }
      audit('member_removed', { spaceId: space.id, actorId: null, targetId: p.user_id, data: { reason: 'temporary_member_expired' } });
      n++;
    }
  }
  return n;
}

registerJobHandler('w3set-temp-members', () => {
  expireTemporaryMembers();
  scheduleJob('w3set-temp-members', 'w3set-temp-members:hourly', Date.now() + 3600_000);
});
atStartup(() => scheduleJob('w3set-temp-members', 'w3set-temp-members:hourly', Date.now() + 5 * 60_000), 'temp members schedule'); // WS-20261119-REL: DB를 처음 쓸 때 예약
