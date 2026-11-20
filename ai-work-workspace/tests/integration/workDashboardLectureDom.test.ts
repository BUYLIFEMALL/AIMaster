// @vitest-environment jsdom
// 2026-11-21 WS-LECTURE-DASHBOARD-LOCAL(PLAN_20261120_NOTION_LECTURE_IMPORT §7·A11·A14) — 실제 PageView를 jsdom에 그려 확인한다.
// 현황판에만 aww-work-dashboard 클래스·강의 달력 버튼(옆 미리보기·공개 보기·다른 페이지·읽기 전용은 없음), 버튼 상태별 동작,
// 연속 클릭 한 번, 가져오기 저장 알림 뒤 다시 확인, 현황판 전용 CSS의 선택자 범위. 서버 응답(lib/api.ts)·가져오기 창·설정만 모의한다.
// 실제 브라우저 배치(767px에서 단이 쌓이는 모양)는 이 시험의 범위가 아니다(배포 뒤 브라우저 확인).
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

const h = vi.hoisted(() => ({
  calls: [] as { name: string; params: any }[],
  answer: (_name: string, _params: any): unknown => ({}),
  prefs: { aww_work_dashboard: 'dash' } as Record<string, unknown>,
}));
vi.mock('../../src/litpage/web/lib/api.ts', () => {
  class ApiError extends Error {
    status = 0;
  }
  return {
    ApiError,
    clientId: 'test-client',
    api: async (name: string, params: any) => {
      h.calls.push({ name, params });
      return h.answer(name, params);
    },
    uploadFile: async () => ({ url: '/files/x', name: 'x' }),
  };
});
vi.mock('../../src/litpage/web/features/settings/userSettings.ts', async (orig) => ({ ...(await orig<any>()), getUserPrefs: () => h.prefs }));
// 가져오기 창은 모의하지 않는다(Mac P2-1) — 실제 openImport → ImportModal → ImportPanel(강의 일정 타일)까지 그린다

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
if (!window.matchMedia) (window as any).matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {} });
if (!(window as any).ResizeObserver) (window as any).ResizeObserver = class { observe() {} unobserve() {} disconnect() {} };
if (!(window as any).IntersectionObserver) (window as any).IntersectionObserver = class { observe() {} unobserve() {} disconnect() {} takeRecords() { return []; } };

let host: HTMLDivElement;
let root: Root;
const $ = (sel: string) => host.querySelector(sel) as HTMLElement | null;
const statusCalls = () => h.calls.filter((c) => c.name === 'workInboxDashboardLectureStatus');
const addCalls = () => h.calls.filter((c) => c.name === 'workInboxDashboardLecture');
const tick = async (ms = 0) => {
  await act(async () => {
    await new Promise((r) => setTimeout(r, ms));
  });
};
async function waitFor(pred: () => boolean, label: string) {
  for (let i = 0; i < 200; i++) {
    if (pred()) return;
    await tick(5);
  }
  throw new Error(`기다림 시간 초과: ${label}`);
}

let ver = 1;
async function seed(role: 'editor' | 'reader' = 'editor') {
  const { records } = await import('../../src/litpage/web/lib/store/records.ts');
  const { useSession } = await import('../../src/litpage/web/lib/store/session.ts');
  useSession.setState({ spaceId: 's1', userId: 'u1', status: 'ready' } as any);
  const perms = [{ type: 'user_permission', user_id: 'u1', role }];
  records.mergeServer('space', 's1', { id: 's1', version: ver++, name: '팀', permissions: perms } as any, role);
  for (const id of ['dash', 'other']) {
    records.mergeServer('block', id, { id, version: ver++, type: 'page', alive: true, space_id: 's1', parent_id: 's1', parent_table: 'space', properties: { title: [[id === 'dash' ? '📊 업무 현황판' : '다른 페이지']] }, content: [], permissions: perms, format: {} } as any, role);
  }
}
async function render(props: { pageId: string; inPeek?: boolean; publicView?: boolean }) {
  const { PageView } = await import('../../src/litpage/web/features/page/PageView.tsx');
  host = document.createElement('div');
  document.body.appendChild(host);
  root = createRoot(host);
  await act(async () => {
    root.render(createElement(PageView, { state: 'ok', ...props }));
  });
  await tick(10);
}
const scrollerClass = () => (host.querySelector('.nc-page-scroller') as HTMLElement | null)?.className ?? '';

describe('업무 현황판 화면(jsdom, 실제 PageView)', () => {
  beforeEach(async () => {
    h.calls.length = 0;
    h.prefs = { aww_work_dashboard: 'dash' };
    h.answer = (name) => (name === 'workInboxDashboardLectureStatus' ? { lecture: false, attached: false, canEdit: true } : name === 'previewCsv' ? { columns: [{ index: 0, name: '제목', type: 'title', samples: [] }, { index: 1, name: '날짜', type: 'text', samples: [] }], rows: 1, types: [] } : {});
    await seed();
  });
  afterEach(async () => {
    if (root) await act(async () => root.unmount());
    host?.remove();
  });

  it('현황판: 클래스·상태 조회 1회, 「강의 일정 가져오기」 → 실제 가져오기 창이 강의 일정 타일로 열리고 CSV를 고르면 강의 일정 화면', async () => {
    const { GlobalModals } = await import('../../src/litpage/web/features/shell/GlobalModals.tsx');
    const { useUI } = await import('../../src/litpage/web/lib/store/ui.ts');
    useUI.getState().set({ importOpen: false });
    await render({ pageId: 'dash' });
    const modalHost = document.createElement('div');
    document.body.appendChild(modalHost);
    const modalRoot = createRoot(modalHost);
    await act(async () => {
      modalRoot.render(createElement(GlobalModals));
    });
    try {
      expect(scrollerClass()).toContain('aww-work-dashboard');
      await waitFor(() => !!$('[data-testid="wd-lecture"]'), '강의 달력 안내');
      expect(statusCalls().map((c) => c.params)).toEqual([{ pageId: 'dash' }]);
      expect($('[data-testid="wd-lecture"]')!.getAttribute('data-state')).toBe('import');
      await act(async () => {
        $('[data-testid="wd-lecture-import"]')!.dispatchEvent(new MouseEvent('click', { bubbles: true }));
      });
      await waitFor(() => !!document.querySelector('.nc-import-modal [data-testid="import-file-input"]'), '가져오기 창');
      await tick(5); // 강의 일정 타일 선택(파일 창 열기 setTimeout)
      const input = document.querySelector('.nc-import-modal [data-testid="import-file-input"]') as HTMLInputElement;
      expect(input.getAttribute('accept')).toBe('.csv,text/csv'); // 강의 일정 타일의 파일 형식
      Object.defineProperty(input, 'files', { value: [new File(['제목,날짜\nA,2026-12-01 10:00\n'], 'lectures.csv', { type: 'text/csv' })], configurable: true });
      await act(async () => {
        input.dispatchEvent(new Event('change', { bubbles: true }));
      });
      await waitFor(() => !!document.querySelector('.nc-import-modal [data-testid="lecture-import"]'), '강의 일정 화면');
      expect(h.calls.filter((c) => c.name === 'previewCsv')).toHaveLength(1);
      expect(document.querySelector('.nc-import-modal .nc-csv-mapping')).toBeNull();
      expect(addCalls()).toHaveLength(0);
    } finally {
      await act(async () => modalRoot.unmount());
      modalHost.remove();
      useUI.getState().set({ importOpen: false });
    }
  });

  it.each([
    ['옆 미리보기', { pageId: 'dash', inPeek: true }],
    ['공개 보기', { pageId: 'dash', publicView: true }],
    ['다른 페이지', { pageId: 'other' }],
  ])('%s: 클래스도 버튼도 없고 상태 조회 0회', async (_label, props) => {
    await render(props);
    await tick(20);
    expect(scrollerClass()).not.toContain('aww-work-dashboard');
    expect($('[data-testid="wd-lecture"]')).toBeNull();
    expect(statusCalls()).toHaveLength(0);
  });

  it('읽기 전용(보기 권한)인 현황판: 클래스는 붙지만 버튼·상태 조회는 없다', async () => {
    await seed('reader');
    await render({ pageId: 'dash' });
    await tick(20);
    expect(scrollerClass()).toContain('aww-work-dashboard');
    expect(statusCalls()).toHaveLength(0);
    expect($('[data-testid="wd-lecture"]')).toBeNull();
  });

  it('표가 있고 아직 안 붙음: 「넣기」를 같은 순간 두 번 눌러도 한 번만 보내고, 붙은 뒤에는 사라진다', async () => {
    let attached = false;
    let release!: () => void;
    h.answer = (name, params) => {
      if (name === 'workInboxDashboardLectureStatus') return { lecture: true, attached, canEdit: true };
      return new Promise((r) => (release = () => {
        attached = true;
        r({ added: true, blockId: 'lv1', recordMap: { __version__: 3 } });
      }));
    };
    await render({ pageId: 'dash' });
    await waitFor(() => !!$('[data-testid="wd-lecture-add"]'), '넣기 버튼');
    await act(async () => {
      const b = $('[data-testid="wd-lecture-add"]')!;
      b.dispatchEvent(new MouseEvent('click', { bubbles: true }));
      b.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    });
    expect(addCalls().map((c) => c.params)).toEqual([{ pageId: 'dash' }]);
    expect(($('[data-testid="wd-lecture-add"]') as HTMLButtonElement).disabled).toBe(true);
    await act(async () => release());
    await waitFor(() => !$('[data-testid="wd-lecture"]'), '버튼 사라짐');
    expect(addCalls()).toHaveLength(1);
  });

  it.each([
    ['이미 붙음(새 두 단 포함)', { lecture: true, attached: true, canEdit: true }],
    ['편집 권한 없음', { lecture: true, attached: false, canEdit: false }],
  ])('%s: 아무것도 그리지 않는다', async (_label, st) => {
    h.answer = (n) => (n === 'workInboxDashboardLectureStatus' ? st : {});
    await render({ pageId: 'dash' });
    await waitFor(() => statusCalls().length === 1, '상태 조회');
    await tick(10);
    expect($('[data-testid="wd-lecture"]')).toBeNull();
  });

  it('상태 조회 실패: 버튼을 그리지 않는다(실수로 두 번 붙이지 않게)', async () => {
    h.answer = () => {
      throw new Error('응답 없음');
    };
    await render({ pageId: 'dash' });
    await waitFor(() => statusCalls().length === 1, '상태 조회');
    await tick(10);
    expect($('[data-testid="wd-lecture"]')).toBeNull();
  });

  it('「넣기」 실패: 오류 문구를 보이고 상태를 다시 확인한다', async () => {
    h.answer = (n) => {
      if (n === 'workInboxDashboardLectureStatus') return { lecture: true, attached: false, canEdit: true };
      throw new Error('강의 일정 표를 찾지 못했습니다. 페이지를 새로 고친 뒤 다시 해 주세요.');
    };
    await render({ pageId: 'dash' });
    await waitFor(() => !!$('[data-testid="wd-lecture-add"]'), '넣기 버튼');
    await act(async () => {
      $('[data-testid="wd-lecture-add"]')!.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    });
    await waitFor(() => !!$('[data-testid="wd-lecture-error"]'), '오류 문구');
    expect(statusCalls()).toHaveLength(2);
  });

  it('강의 일정 저장 알림(aww-lecture-imported)이 오면 상태를 다시 확인해 「넣기」로 바뀐다', async () => {
    let lecture = false;
    h.answer = (n) => (n === 'workInboxDashboardLectureStatus' ? { lecture, attached: false, canEdit: true } : {});
    await render({ pageId: 'dash' });
    await waitFor(() => $('[data-testid="wd-lecture"]')?.getAttribute('data-state') === 'import', '가져오기 안내');
    lecture = true;
    const { LECTURE_IMPORTED_EVENT } = await import('../../src/litpage/web/features/page/WorkDashboardLecture.tsx');
    await act(async () => {
      window.dispatchEvent(new CustomEvent(LECTURE_IMPORTED_EVENT));
    });
    await waitFor(() => $('[data-testid="wd-lecture"]')?.getAttribute('data-state') === 'add', '넣기로 바뀜');
    expect(statusCalls()).toHaveLength(2);
  });
});

describe('현황판 전용 CSS — 선택자 범위(A14)', () => {
  const css = readFileSync(resolve(process.cwd(), 'src/litpage/web/features/page/workDashboard.css'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
  const media = css.match(/@media[^{]*\{([\s\S]*)\}\s*$/);
  const outside = media ? css.slice(0, media.index) : css;
  const selectors = (block: string) => [...block.matchAll(/([^{}]+)\{[^{}]*\}/g)].flatMap((m) => m[1].split(',').map((s) => s.trim())).filter(Boolean);

  it('767px 규칙은 하나뿐이고, 안의 선택자는 모두 .aww-work-dashboard 아래의 단 블록', () => {
    expect(media).not.toBeNull();
    expect(css.match(/@media/g)).toHaveLength(1);
    expect(css).toMatch(/@media \(max-width: 767px\)/);
    const inner = selectors(media![1]);
    expect(inner).toEqual(['.aww-work-dashboard .nc-columns-2', '.aww-work-dashboard .nc-column-wrap-2', '.aww-work-dashboard .nc-column-gap']);
  });

  it('밖의 선택자는 모두 이 기능의 .aww-wd-lecture* 클래스(공용 단 블록 규칙 없음)', () => {
    const out = selectors(outside);
    expect(out.length).toBeGreaterThan(0);
    expect(out.every((s) => s.startsWith('.aww-wd-lecture'))).toBe(true);
    expect(outside).not.toMatch(/nc-column/);
  });
});
