// @vitest-environment jsdom
// 2026-11-28 WS-MAC-RECENT-PAGES-SPACE-GUARD(Master msg_6f0df71e988e): 워크스페이스를 바꾸면 이전 워크스페이스의 「최근 본 페이지」가
// 왼쪽 메뉴(Sections.tsx)와 홈 최근 탭(home/library/data.ts useRecentVisits)에 보이지 않아야 한다.
// 서버 응답(lib/api.ts)만 모의하고 응답 도착 순서를 시험이 정한다. DB·서버·네트워크를 쓰지 않는다.
// 서버의 워크스페이스·본인 거르기(handlers.ts listRecentPages)는 이 시험의 범위가 아니다(바꾸지 않음).
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { act, createElement } from 'react';
import { createRoot } from 'react-dom/client';

type Pending = { spaceId: string; resolve: (ids: string[]) => void; reject: () => void };
const pending: Pending[] = [];

vi.mock('../../src/litpage/web/lib/api.ts', () => {
  class ApiError extends Error {
    status = 0;
  }
  return {
    ApiError,
    isPublicView: () => false,
    api: (name: string, params: any) => {
      if (name !== 'listRecentPages') return Promise.resolve({});
      return new Promise((res, rej) => {
        pending.push({
          spaceId: params.spaceId,
          resolve: (ids) => res({ pages: ids.map((id, i) => ({ id, visitedAt: 1000 - i })), recordMap: {} }),
          reject: () => rej(new Error('network')),
        });
      });
    },
    uploadFile: async () => ({ url: '', name: '' }),
  };
});

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
// jsdom에는 matchMedia가 없다(테마 저장소가 불러올 때 쓴다) — importPanelDom.test.ts와 같은 준비. 반드시 아래 불러오기보다 먼저.
if (!window.matchMedia) (window as any).matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {} });

const { useSession } = await import('../../src/litpage/web/lib/store/session.ts');
const { useSidebarData, resetRecentsFor, refreshRecents, useCurrentRecents } = await import('../../src/litpage/web/features/shell/sidebar/Sections.tsx');
const { useRecentVisits } = await import('../../src/litpage/web/features/home/library/data.ts');

const flush = () => act(async () => { await Promise.resolve(); await Promise.resolve(); });
const take = (spaceId: string) => {
  const i = pending.findIndex((p) => p.spaceId === spaceId);
  if (i < 0) throw new Error(`no pending request for ${spaceId}`);
  return pending.splice(i, 1)[0];
};
/** 왼쪽 메뉴 로더(useSidebarDataLoader)가 워크스페이스 전환 때 하는 일과 같은 순서 */
const switchSidebar = (spaceId: string) => {
  useSession.setState({ spaceId });
  resetRecentsFor(spaceId);
  refreshRecents(spaceId);
};

beforeEach(() => {
  pending.length = 0;
  useSession.setState({ spaceId: null });
  useSidebarData.setState({ recents: [], recentsSpaceId: null });
});

describe('왼쪽 메뉴 최근 본 페이지 — 워크스페이스 경계', () => {
  it('A→B 전환 즉시 A 목록이 사라지고, 늦게 온 A 응답은 B 목록을 덮지 않는다', async () => {
    switchSidebar('A');
    const a = take('A');
    switchSidebar('B');
    expect(useSidebarData.getState().recents).toEqual([]);
    take('B').resolve(['b1']);
    await flush();
    a.resolve(['a1']);
    await flush();
    expect(useSidebarData.getState()).toMatchObject({ recents: ['b1'], recentsSpaceId: 'B' });
  });

  it('빠른 A→B→A: 옛 A 응답·B 응답이 늦게 와도 마지막 A 응답만 남는다', async () => {
    switchSidebar('A');
    const a1 = take('A');
    switchSidebar('B');
    const b = take('B');
    switchSidebar('A');
    take('A').resolve(['a-new']);
    await flush();
    b.resolve(['b1']);
    a1.resolve(['a-old']);
    await flush();
    expect(useSidebarData.getState()).toMatchObject({ recents: ['a-new'], recentsSpaceId: 'A' });
  });

  it('B 요청이 실패해도 A 목록이 다시 보이지 않는다', async () => {
    switchSidebar('A');
    take('A').resolve(['a1']);
    await flush();
    switchSidebar('B');
    take('B').reject();
    await flush();
    expect(useSidebarData.getState()).toMatchObject({ recents: [], recentsSpaceId: 'B' });
  });

  it('같은 워크스페이스 안 새로고침(방문 이벤트)은 기존대로 목록을 바꾼다', async () => {
    switchSidebar('A');
    take('A').resolve(['a1']);
    await flush();
    refreshRecents('A');
    take('A').resolve(['a2', 'a1']);
    await flush();
    expect(useSidebarData.getState()).toMatchObject({ recents: ['a2', 'a1'], recentsSpaceId: 'A' });
  });

  it('저장소에 다른 워크스페이스 목록이 남아 있어도 그리는 쪽(useCurrentRecents)은 빈 목록', async () => {
    useSidebarData.setState({ recents: ['a1'], recentsSpaceId: 'A' });
    useSession.setState({ spaceId: 'B' });
    let seen: string[] | null = null;
    const Probe = () => { seen = useCurrentRecents(); return null; };
    const root = createRoot(document.createElement('div'));
    await act(async () => root.render(createElement(Probe)));
    expect(seen).toEqual([]);
    await act(async () => useSession.setState({ spaceId: 'A' }));
    expect(seen).toEqual(['a1']);
    await act(async () => root.unmount());
  });
});

describe('홈 최근 탭(useRecentVisits) — 워크스페이스 경계', () => {
  const mount = async () => {
    const seen: { rows: { id: string }[]; loaded: boolean }[] = [];
    const Probe = () => { seen.push(useRecentVisits(true)); return null; };
    const root = createRoot(document.createElement('div'));
    await act(async () => root.render(createElement(Probe)));
    return { seen, last: () => seen[seen.length - 1], root };
  };

  it('A→B 전환 첫 화면부터 A 목록이 없고, 늦은 A 응답·B 실패에도 A 목록이 보이지 않는다', async () => {
    useSession.setState({ spaceId: 'A' });
    const h = await mount();
    take('A').resolve(['a1']);
    await flush();
    expect(h.last().rows.map((r) => r.id)).toEqual(['a1']);
    const before = h.seen.length;
    await act(async () => useSession.setState({ spaceId: 'B' }));
    // 전환 뒤 그려진 모든 화면에 A 목록이 없어야 한다(효과가 돌기 전 첫 화면 포함)
    expect(h.seen.slice(before).every((s) => s.rows.length === 0)).toBe(true);
    take('B').reject();
    await flush();
    expect(h.last()).toEqual({ rows: [], loaded: true });
    await act(async () => h.root.unmount());
  });

  it('빠른 A→B→A에서 B 응답이 늦게 와도 A 목록만 보인다', async () => {
    useSession.setState({ spaceId: 'A' });
    const h = await mount();
    take('A');
    await act(async () => useSession.setState({ spaceId: 'B' }));
    const b = take('B');
    await act(async () => useSession.setState({ spaceId: 'A' }));
    take('A').resolve(['a2']);
    await flush();
    b.resolve(['b1']);
    await flush();
    expect(h.last().rows.map((r) => r.id)).toEqual(['a2']);
    await act(async () => h.root.unmount());
  });
});
