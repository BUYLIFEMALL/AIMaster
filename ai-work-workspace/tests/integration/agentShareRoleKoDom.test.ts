// @vitest-environment jsdom
// 에이전트 공유 창의 권한 이름·설명 한국어(WS-AGENTSHARE-ROLE-KO). 실제 openAgentShare를 합성 사용자로 그린다.
// 모의는 겹침 창·메뉴·에이전트 API 경계만. DB·서버·네트워크를 쓰지 않는다.
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';

const spies = vi.hoisted(() => ({
  setPermissions: vi.fn(),
  menus: [] as any[],
  overlay: null as null | ((close: () => void) => any),
}));

vi.mock('../../src/litpage/web/components/overlay.tsx', () => ({
  openOverlay: (render: (close: () => void) => any) => {
    spies.overlay = render;
  },
  PopoverSurface: ({ children }: { children: any }) => createElement('div', null, children),
}));
vi.mock('../../src/litpage/web/features/database/automations/keepMenu.ts', () => ({
  openKeepMenu: (_anchor: unknown, menu: unknown) => {
    spies.menus.push(menu);
  },
}));
vi.mock('../../src/litpage/web/features/agents/agentsApi.ts', () => ({
  agentApi: {
    sharing: async () => ({
      role: 'editor',
      recordMap: {},
      groups: [],
      warnings: { privatePages: [], workspaceAccess: false, connections: [], web: false },
      sharing: [
        { type: 'user_permission', userId: 'fake-full', name: '합성 전체', email: 'full@example.invalid', role: 'editor' },
        { type: 'user_permission', userId: 'fake-edit', name: '합성 편집', email: 'edit@example.invalid', role: 'read_and_write' },
        { type: 'user_permission', userId: 'fake-view', name: '합성 보기', email: 'view@example.invalid', role: 'reader' },
      ],
    }),
    setPermissions: spies.setPermissions,
  },
  agentUrl: () => '/agent/fake',
  applyAnswer: () => {},
  toastError: (e: unknown) => {
    throw e;
  },
}));
vi.mock('../../src/litpage/web/features/agents/agentPage.ts', () => ({ useAgentPage: { getState: () => ({ refresh: async () => {} }) } }));

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
if (!window.matchMedia) (window as any).matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {} });

const { openAgentShare } = await import('../../src/litpage/web/features/agents/AgentShare.tsx');
const { setLocale, t } = await import('../../src/litpage/web/features/shell/i18n.ts');
const { AGENT_ROLES, AGENT_ROLE_CAPTION, AGENT_ROLE_LABEL } = await import('../../src/litpage/shared/agents.ts');
const ko = (await import('../../src/litpage/web/features/shell/i18n.ko-KR.json')).default as Record<string, string>;

const LABELS = { editor: '전체 권한', read_and_write: '편집 가능', reader: '보기 및 사용' } as const;
const CAPTIONS = {
  editor: '설정을 관리하고, 에이전트를 사용·공유하며, 알림을 받습니다',
  read_and_write: '설정을 관리하고 에이전트를 사용합니다',
  reader: '설정을 보고, 사용할 수 있는 곳에서 에이전트를 사용합니다',
} as const;
const ROWS = { 'fake-full': 'editor', 'fake-edit': 'read_and_write', 'fake-view': 'reader' } as const;

let host: HTMLDivElement;
let root: Root;
const roleCell = (userId: string) => host.querySelector(`[data-share-row="${userId}"] .nc-agent-role`) as HTMLElement;

beforeAll(async () => {
  setLocale('ko-KR');
  openAgentShare({ agent: { id: 'fake-agent' }, role: 'editor', isAdmin: false, warnings: { privatePages: [], workspaceAccess: false, connections: [], web: false } } as any, document.body);
  host = document.body.appendChild(document.createElement('div'));
  root = createRoot(host);
  await act(async () => {
    root.render(spies.overlay!(() => {}));
  });
});
afterAll(() => {
  act(() => root.unmount());
  host.remove();
});

describe('에이전트 공유 창 권한 번역', () => {
  it('사용자 줄의 권한 이름이 한국어다', () => {
    for (const [userId, role] of Object.entries(ROWS)) expect(roleCell(userId).textContent).toBe(LABELS[role]);
  });

  it('초대 칸의 기본 권한 이름이 한국어다', () => {
    expect(host.querySelector('.nc-agent-share-invite .nc-agent-role')?.textContent).toBe(LABELS.reader);
  });

  it('권한 메뉴의 이름·설명 6개가 한국어고, 순서·선택 표시는 그대로며, 열기만으로는 저장하지 않는다', async () => {
    spies.menus.length = 0;
    await act(async () => {
      roleCell('fake-edit').dispatchEvent(new MouseEvent('click', { bubbles: true }));
    });
    expect(spies.menus).toHaveLength(1);
    const items = spies.menus[0].sections[0].items;
    expect(items.map((i: any) => [i.label, i.description, i.checked])).toEqual(AGENT_ROLES.map((r) => [LABELS[r], CAPTIONS[r], r === 'read_and_write']));
    expect(spies.setPermissions).not.toHaveBeenCalled();
  });

  it('한국어 사전의 에이전트 권한 키는 정확히 6개고, 영어 화면은 원문 그대로다', () => {
    const keys = Object.keys(ko).filter((k) => /^nc\.agents\.role(Caption)?\./.test(k)).sort();
    expect(keys).toEqual(AGENT_ROLES.flatMap((r) => [`nc.agents.role.${r}`, `nc.agents.roleCaption.${r}`]).sort());
    setLocale('en-US');
    for (const r of AGENT_ROLES) {
      expect(t(`nc.agents.role.${r}`, AGENT_ROLE_LABEL[r])).toBe(AGENT_ROLE_LABEL[r]);
      expect(t(`nc.agents.roleCaption.${r}`, AGENT_ROLE_CAPTION[r])).toBe(AGENT_ROLE_CAPTION[r]);
    }
    setLocale('ko-KR');
  });
});
