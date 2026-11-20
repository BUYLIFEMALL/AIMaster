// @vitest-environment jsdom
// 2026-11-21 WS-LECTURE-IMPORT-UI-LOCAL A1: 강의 일정 가져오기 화면 회귀 — 실제 ImportPanel을 jsdom에 그려
// 「강의 일정」 타일 → 파일 선택 → 미리보기 → 저장 흐름을 사람이 누르는 순서대로 따라가며 인수 조건을 확인한다.
// 확인: 표식 없음/만료(표시 시각·누른 순간)/입력 변경이면 저장 불가, 연속 클릭은 한 번만 보냄, 저장 뒤 같은 줄 번호끼리의
// 이전→이후 변화와 잘림 안내, 다시 미리보기해야 하는 거절이면 표식을 버림, 이미 있는 표에 합칠 대상, 기존 CSV 타일 회귀.
// 서버 응답(lib/api.ts)과 페이지 열기(router)만 모의한다. DB·서버·네트워크를 쓰지 않는다. CSS·실제 HTTP는 범위 밖.
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';

type Call = { name: string; params: any };
const calls: Call[] = [];
let answer: (name: string, params: any) => unknown = () => ({});
const opened: string[] = [];

vi.mock('../../src/litpage/web/lib/api.ts', () => {
  class ApiError extends Error {
    status: number;
    data: any;
    constructor(message: string, status = 400, data: any = {}) {
      super(message);
      this.status = status;
      this.data = data;
    }
  }
  return {
    ApiError,
    api: async (name: string, params: any) => {
      calls.push({ name, params });
      return answer(name, params);
    },
    uploadFile: async (_file: File, name: string) => ({ url: `/files/f1/${name}`, name }),
  };
});

vi.mock('../../src/litpage/web/lib/router.ts', async (orig) => ({
  ...(await orig<any>()),
  openPage: (id: string) => {
    opened.push(id);
  },
}));

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
if (!window.matchMedia) (window as any).matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {} });

const HEADER = ['강의명', '날짜', '장소'];
const csvPreview = { columns: HEADER.map((name, index) => ({ index, name, type: index ? 'text' : 'title', samples: [] })), rows: 2, types: [] };
const totals = (o: Partial<Record<string, number>> = {}) => ({ rows: 2, created: 2, duplicate: 0, failed: 0, tz_mismatch: 0, wall_clock: 0, similar: 0, ...o });
/** 미리보기 응답(표식 포함) */
const previewOk = (o: Record<string, unknown> = {}) => ({
  totals: totals(),
  rows: [[2, 'created', ''], [3, 'created', '']],
  dupOf: [null, null],
  token: 'tok-1',
  expiresAt: Date.now() + 10 * 60_000,
  ...o,
});
/** 저장 응답 */
const committed = (o: Record<string, unknown> = {}) => ({
  totals: totals({ created: 1, duplicate: 1 }),
  rows: [[2, 'created', ''], [3, 'duplicate', 'dup_table']],
  dupOf: [null, 'b-old'],
  written: { rows: 1, tableId: 'tbl-new', createdTable: true },
  ...o,
});

let host: HTMLDivElement;
let root: Root;
const $ = (sel: string) => host.querySelector(sel) as HTMLElement | null;
const btn = (id: string) => $(`[data-testid="${id}"]`) as HTMLButtonElement;
const count = (name: string) => calls.filter((c) => c.name === name).length;
const last = (name: string) => [...calls].reverse().find((c) => c.name === name)?.params;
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
async function click(el: Element | null) {
  await act(async () => {
    el!.dispatchEvent(new MouseEvent('click', { bubbles: true }));
  });
}
async function choose(el: Element | null, value: string) {
  await act(async () => {
    const setter = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value')!.set!;
    setter.call(el, value);
    el!.dispatchEvent(new Event('change', { bubbles: true }));
  });
}

/** 패널을 그리고 tile 타일을 누른 뒤 파일을 고른다 */
async function openWith(tile: string, file: File, opts: { tableId?: string } = {}) {
  const { ImportPanel } = await import('../../src/litpage/web/features/import/ImportPanel.tsx');
  const { useSession } = await import('../../src/litpage/web/lib/store/session.ts');
  const { records } = await import('../../src/litpage/web/lib/store/records.ts');
  useSession.setState({ spaceId: 's1', userId: 'u1' } as any);
  records.mergeServer('user_settings', 'u1', { id: 'u1', version: Date.now(), settings: opts.tableId ? { aww_lecture_schedule_db: { s1: opts.tableId } } : {} } as any, 'editor');
  host = document.createElement('div');
  document.body.appendChild(host);
  root = createRoot(host);
  await act(async () => {
    root.render(createElement(ImportPanel, {}));
  });
  await click($(`[data-source="${tile}"]`));
  await tick(); // pick()의 setTimeout(파일 창 열기)
  const input = $('input[type=file]') as HTMLInputElement;
  Object.defineProperty(input, 'files', { value: [file], configurable: true });
  await act(async () => {
    input.dispatchEvent(new Event('change', { bubbles: true }));
  });
}
const lectureCsv = () => new File(['강의명,날짜,장소\nA,2026-12-01 10:00,1관\nB,2026-12-02 10:00,2관\n'], 'lectures.csv', { type: 'text/csv' });
async function openLecture(opts: { tableId?: string } = {}) {
  await openWith('lecture', lectureCsv(), opts);
  await waitFor(() => !!$('[data-testid="lecture-import"]'), '강의 일정 화면');
}
async function doPreview() {
  await click(btn('lecture-preview-btn'));
  await waitFor(() => !!$('[data-testid="lecture-preview"]') || !!$('[data-testid="lecture-error"]'), '미리보기 결과');
}

describe('강의 일정 가져오기 화면(jsdom)', () => {
  beforeEach(() => {
    calls.length = 0;
    opened.length = 0;
    localStorage.clear();
    answer = (name) => {
      if (name === 'previewCsv') return csvPreview;
      if (name === 'previewLectureImport') return previewOk();
      if (name === 'commitLectureImport') return committed();
      return {};
    };
  });
  afterEach(async () => {
    vi.restoreAllMocks();
    if (root) await act(async () => root.unmount());
    host?.remove();
  });

  it('강의 일정 타일 → CSV 선택: 머리줄만 읽고 강의 일정 화면을 연다(쓰기·미리보기 호출 없음, 저장 꺼짐)', async () => {
    await openLecture();
    expect(calls.map((c) => c.name)).toEqual(['previewCsv']);
    expect(($('[data-testid="lecture-title-col"]') as HTMLSelectElement).value).toBe('강의명');
    expect(($('[data-testid="lecture-date-col"]') as HTMLSelectElement).value).toBe('날짜');
    expect(btn('lecture-preview-btn').disabled).toBe(false);
    expect(btn('lecture-commit-btn').disabled).toBe(true);
    expect($('.nc-csv-mapping')).toBeNull();
  });

  it('미리보기 → 저장: 미리보기 요청 그대로 + 표식으로 한 번 저장하고, 같은 줄 번호끼리 바뀐 줄과 잘림을 보인다', async () => {
    answer = (name) =>
      name === 'previewCsv' ? csvPreview : name === 'previewLectureImport' ? previewOk() : committed({ rowsOmitted: 4 });
    await openLecture();
    await doPreview();
    expect($('[data-testid="lecture-rows"]')!.querySelectorAll('tr[data-line]').length).toBe(2);
    expect(btn('lecture-commit-btn').disabled).toBe(false);
    const sent = last('previewLectureImport');
    expect(sent).toMatchObject({ spaceId: 's1', url: '/files/f1/lectures.csv', name: 'lectures.csv', target: { kind: 'new' }, mapping: { title: '강의명', date: '날짜' }, wallClock: false });

    await click(btn('lecture-commit-btn'));
    await waitFor(() => !!$('[data-testid="lecture-committed"]'), '저장 결과');
    expect(count('commitLectureImport')).toBe(1);
    expect(last('commitLectureImport')).toEqual({ ...sent, token: 'tok-1' });
    const items = [...$('[data-testid="lecture-diff"]')!.querySelectorAll('li[data-line]')].map((li) => li.getAttribute('data-line'));
    expect(items).toEqual(['3']); // 2줄은 그대로라 보이지 않는다
    expect($('[data-testid="lecture-diff-partial"]')).not.toBeNull();
    expect($('[data-testid="lecture-omitted"]')).not.toBeNull();
    expect($('[data-testid="lecture-commit-btn"]')).toBeNull(); // 저장 뒤에는 저장 버튼이 없다
    await click(btn('lecture-open'));
    expect(opened).toEqual(['tbl-new']);
  });

  it('잘림이 없고 바뀐 줄도 없으면 「같음」만 보이고 잘림 안내는 없다', async () => {
    answer = (name) =>
      name === 'previewCsv' ? csvPreview : name === 'previewLectureImport' ? previewOk() : committed({ rows: [[2, 'created', ''], [3, 'created', '']], dupOf: [null, null], totals: totals() });
    await openLecture();
    await doPreview();
    await click(btn('lecture-commit-btn'));
    await waitFor(() => !!$('[data-testid="lecture-committed"]'), '저장 결과');
    expect($('[data-testid="lecture-diff"]')!.querySelectorAll('li').length).toBe(0);
    expect($('[data-testid="lecture-diff-partial"]')).toBeNull();
    expect($('[data-testid="lecture-omitted"]')).toBeNull();
  });

  it('표식 없음: 미리보기 결과만 보이고 저장은 꺼져 있으며 눌러도 보내지 않는다', async () => {
    answer = (name) => (name === 'previewCsv' ? csvPreview : name === 'previewLectureImport' ? previewOk({ token: undefined, expiresAt: undefined }) : committed());
    await openLecture();
    await doPreview();
    expect($('[data-testid="lecture-blocker"]')!.getAttribute('data-reason')).toBe('no_token');
    expect(btn('lecture-commit-btn').disabled).toBe(true);
    await click(btn('lecture-commit-btn'));
    expect(count('commitLectureImport')).toBe(0);
  });

  it('만료(표시): 받은 표식이 이미 지났으면 저장 꺼짐 + 만료 안내', async () => {
    answer = (name) => (name === 'previewCsv' ? csvPreview : name === 'previewLectureImport' ? previewOk({ expiresAt: Date.now() - 1 }) : committed());
    await openLecture();
    await doPreview();
    expect($('[data-testid="lecture-blocker"]')!.getAttribute('data-reason')).toBe('expired');
    expect(btn('lecture-commit-btn').disabled).toBe(true);
  });

  it('만료(누른 순간): 화면 시각이 늦어 버튼이 켜져 있어도, 누른 순간 지났으면 보내지 않고 만료로 바뀐다', async () => {
    const base = Date.now();
    answer = (name) => (name === 'previewCsv' ? csvPreview : name === 'previewLectureImport' ? previewOk({ expiresAt: base + 60_000 }) : committed());
    await openLecture();
    await doPreview();
    expect(btn('lecture-commit-btn').disabled).toBe(false);
    vi.spyOn(Date, 'now').mockReturnValue(base + 120_000);
    await click(btn('lecture-commit-btn'));
    expect(count('commitLectureImport')).toBe(0);
    expect($('[data-testid="lecture-blocker"]')!.getAttribute('data-reason')).toBe('expired');
    expect(btn('lecture-commit-btn').disabled).toBe(true);
  });

  it.each([
    ['시간대', async () => {
      const zone = $('[data-testid="lecture-zone"]') as HTMLSelectElement;
      await choose(zone, zone.value === 'UTC' ? 'Asia/Seoul' : 'UTC');
    }],
    ['날짜 열', async () => choose($('[data-testid="lecture-date-col"]'), '장소')],
    ['적힌 시각 그대로', async () => click($('[data-testid="lecture-wall-clock"]'))],
  ])('입력 변경(%s): 미리보기 뒤 바꾸면 저장 꺼짐, 다시 미리보기하면 새 입력으로 저장', async (_label, change) => {
    await openLecture();
    await doPreview();
    await change();
    expect($('[data-testid="lecture-blocker"]')!.getAttribute('data-reason')).toBe('changed');
    expect(btn('lecture-commit-btn').disabled).toBe(true);
    await click(btn('lecture-commit-btn'));
    expect(count('commitLectureImport')).toBe(0);
    await doPreview();
    expect(count('previewLectureImport')).toBe(2);
    expect(btn('lecture-commit-btn').disabled).toBe(false);
    await click(btn('lecture-commit-btn'));
    await waitFor(() => !!$('[data-testid="lecture-committed"]'), '저장 결과');
    expect(last('commitLectureImport')).toEqual({ ...last('previewLectureImport'), token: 'tok-1' });
  });

  it('연속 클릭: 저장과 미리보기를 같은 순간 두 번 눌러도 한 번씩만 보낸다', async () => {
    let releaseCommit!: () => void;
    let releasePreview: (() => void) | null = null;
    answer = (name) => {
      if (name === 'previewCsv') return csvPreview;
      if (name === 'previewLectureImport') {
        if (!releasePreview) return previewOk();
        return new Promise((r) => (releasePreview = () => r(previewOk())));
      }
      return new Promise((r) => (releaseCommit = () => r(committed())));
    };
    await openLecture();
    await doPreview();
    // 미리보기 두 번 누름 — 두 번째는 걸러진다
    releasePreview = () => {};
    await act(async () => {
      btn('lecture-preview-btn').dispatchEvent(new MouseEvent('click', { bubbles: true }));
      btn('lecture-preview-btn').dispatchEvent(new MouseEvent('click', { bubbles: true }));
    });
    expect(count('previewLectureImport')).toBe(2);
    await act(async () => releasePreview!());
    await tick();
    // 저장 두 번 누름
    await act(async () => {
      btn('lecture-commit-btn').dispatchEvent(new MouseEvent('click', { bubbles: true }));
      btn('lecture-commit-btn').dispatchEvent(new MouseEvent('click', { bubbles: true }));
    });
    expect(count('commitLectureImport')).toBe(1);
    expect(btn('lecture-commit-btn').disabled).toBe(true); // 처리 중에는 꺼진다
    await act(async () => releaseCommit());
    await waitFor(() => !!$('[data-testid="lecture-committed"]'), '저장 결과');
    expect(count('commitLectureImport')).toBe(1);
  });

  it.each(['preview_expired', 'preview_invalid', 'table_changed', 'table_exists'])('다시 미리보기해야 하는 거절(%s): 표식을 버려 같은 표식으로 다시 못 보낸다', async (code) => {
    const { ApiError } = (await import('../../src/litpage/web/lib/api.ts')) as any;
    answer = (name) => {
      if (name === 'previewCsv') return csvPreview;
      if (name === 'previewLectureImport') return previewOk();
      throw new ApiError('다시 미리보기 해 주세요.', 409, { code });
    };
    await openLecture();
    await doPreview();
    await click(btn('lecture-commit-btn'));
    await waitFor(() => !!$('[data-testid="lecture-error"]'), '오류');
    expect($('[data-testid="lecture-blocker"]')!.getAttribute('data-reason')).toBe('no_token');
    expect(btn('lecture-commit-btn').disabled).toBe(true);
    await click(btn('lecture-commit-btn'));
    expect(count('commitLectureImport')).toBe(1);
    expect($('[data-testid="lecture-committed"]')).toBeNull();
  });

  it('다시 미리보기와 무관한 거절(settings_missing): 표식을 그대로 두어 다시 시도할 수 있다', async () => {
    const { ApiError } = (await import('../../src/litpage/web/lib/api.ts')) as any;
    let fail = true;
    answer = (name) => {
      if (name === 'previewCsv') return csvPreview;
      if (name === 'previewLectureImport') return previewOk();
      if (fail) {
        fail = false;
        throw new ApiError('설정을 다시 확인해 주세요.', 409, { code: 'settings_missing' });
      }
      return committed();
    };
    await openLecture();
    await doPreview();
    await click(btn('lecture-commit-btn'));
    await waitFor(() => !!$('[data-testid="lecture-error"]'), '오류');
    expect(btn('lecture-commit-btn').disabled).toBe(false);
    await click(btn('lecture-commit-btn'));
    await waitFor(() => !!$('[data-testid="lecture-committed"]'), '저장 결과');
    expect(calls.filter((c) => c.name === 'commitLectureImport').map((c) => c.params.token)).toEqual(['tok-1', 'tok-1']);
  });

  it('이미 있는 강의 일정 표: 회원 설정의 이 공간 표로 합치기 대상을 잡는다(다른 공간 값은 쓰지 않음)', async () => {
    await openLecture({ tableId: 'tbl-exist' });
    await doPreview();
    expect(last('previewLectureImport').target).toEqual({ kind: 'table', blockId: 'tbl-exist' });
    await click(btn('lecture-commit-btn'));
    await waitFor(() => !!$('[data-testid="lecture-committed"]'), '저장 결과');
    expect(last('commitLectureImport').target).toEqual({ kind: 'table', blockId: 'tbl-exist' });
  });

  it('강의 일정 타일에 CSV가 아닌 파일: 오류로 멈추고 미리보기·저장을 부르지 않는다', async () => {
    await openWith('lecture', new File(['# 제목'], 'note.md', { type: 'text/markdown' }));
    await waitFor(() => $('.nc-import-drop')?.getAttribute('data-state') === 'error', '오류 화면');
    expect(calls.map((c) => c.name)).toEqual([]);
    expect($('[data-testid="lecture-import"]')).toBeNull();
  });

  it('기존 CSV 타일 회귀: 같은 CSV를 CSV 타일로 고르면 열 지정 화면이 열리고 강의 일정 화면은 열리지 않는다', async () => {
    await openWith('csv', lectureCsv());
    await waitFor(() => !!$('.nc-csv-mapping'), 'CSV 열 지정');
    expect(calls.map((c) => c.name)).toEqual(['previewCsv']);
    expect($('[data-testid="lecture-import"]')).toBeNull();
  });

  it('강의 일정 → 취소 뒤 CSV 타일: 강의 흐름 표시가 남지 않는다', async () => {
    await openLecture();
    await click([...host.querySelectorAll('.nc-lecture-import button')].find((b) => !b.getAttribute('data-testid')) ?? null);
    expect($('[data-testid="lecture-import"]')).toBeNull();
    await click($('[data-source="csv"]'));
    await tick();
    const input = $('input[type=file]') as HTMLInputElement;
    Object.defineProperty(input, 'files', { value: [lectureCsv()], configurable: true });
    await act(async () => {
      input.dispatchEvent(new Event('change', { bubbles: true }));
    });
    await waitFor(() => !!$('.nc-csv-mapping'), 'CSV 열 지정');
    expect($('[data-testid="lecture-import"]')).toBeNull();
  });
});
