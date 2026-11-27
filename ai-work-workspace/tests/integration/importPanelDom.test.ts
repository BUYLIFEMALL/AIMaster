// @vitest-environment jsdom
// 2026-11-20(WS-IMPORT-PANEL-DOM-REGRESSION): 가져오기 완료 화면 회귀 — 실제 ImportPanel을 jsdom에 그려, 서버 응답 모양별로
// 「가져오기 완료」와 「저장됨 + 화면 일부는 새로 고침 뒤」 안내가 구분되어 보이는지, 추가 조회를 몇 번 하는지 확인한다.
// 서버 응답(lib/api.ts)만 모의한다. DB·서버·네트워크를 쓰지 않는다. 포인터 처리 규칙 자체(한도·연속 실패·빈 맵 종류)는
// importResponseSize.test.ts가 loadImportPending을 직접 불러 확인하므로 여기서는 화면에 이어지는 결과만 본다.
// 실제 브라우저의 모양(CSS·배치)과 실제 HTTP 응답 크기는 이 시험의 범위가 아니다.
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { act, createElement } from 'react';
import { createRoot } from 'react-dom/client';

type Call = { name: string; params: any };
const calls: Call[] = [];
let answer: (name: string, params: any) => unknown = () => ({});

vi.mock('../../src/litpage/web/lib/api.ts', () => {
  class ApiError extends Error {
    status = 0;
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

// 50MB 넘는 ZIP의 전처리만 모의(내용 검사는 importNotionFlat.test.ts) — 여기서는 화면이 빠진 파일 목록을 서버로 넘기는지만 본다
const OMITTED = [{ name: 'big.xlsx', reason: 'too_large', size: 117 * 1024 * 1024 }];
// 2026-11-27(WS-ZIP-LARGE-ATTACHMENT-NOTICE): 시험마다 바꿀 수 있게 — 기본은 OMITTED
let omittedNow: { name: string; reason: string; size?: number }[] = OMITTED;
vi.mock('../../src/litpage/web/features/import/largeZipImport.ts', async (orig) => ({
  ...(await orig<object>()),
  prepareLargeZip: async () => ({ name: 'big.zip', url: '/files/z1/big.zip', skipped: omittedNow, omitted: omittedNow, images: 0 }),
}));

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
// jsdom에는 matchMedia가 없다(테마 저장소가 불러올 때 쓴다)
if (!window.matchMedia) (window as any).matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {} });

const NOTICE = '가져온 내용은 모두 저장됐습니다. 일부를 이 화면에 불러오지 못했습니다. 페이지를 새로 고치면 보입니다.';
const ptr = (id: string) => ({ table: 'block', id });
const rec = (id: string, type = 'text') => ({ value: { value: { id, type, properties: { title: [[`제목 ${id}`]] }, alive: true }, role: 'editor' } });
/** importFiles 응답: 뿌리 쪽 하나 + 넘겨받은 추가 칸 */
const imported = (extra: Record<string, unknown> = {}) => ({ pageIds: ['p1'], pages: 1, databases: 0, recordMap: { __version__: 3, block: { p1: rec('p1', 'page') } }, ...extra });
/** fetchRecords 응답: 요청한 포인터를 그대로 돌려준다 */
const fetched = (params: any) => {
  const id = params.requests[0].pointer.id;
  return { recordMap: { __version__: 3, block: { [id]: rec(id) } } };
};

/** 패널을 그리고 파일 하나를 넣어 완료(또는 오류) 화면까지 기다린 뒤 화면 값을 읽는다 */
async function importOneFile(file: File = new File(['# 안녕하세요\n본문'], 'note.md', { type: 'text/markdown' })) {
  const { ImportPanel } = await import('../../src/litpage/web/features/import/ImportPanel.tsx');
  const { useSession } = await import('../../src/litpage/web/lib/store/session.ts');
  useSession.setState({ spaceId: 's1' } as any);
  const host = document.createElement('div');
  document.body.appendChild(host);
  const root = createRoot(host);
  await act(async () => {
    root.render(createElement(ImportPanel, {}));
  });
  const input = host.querySelector('input[type=file]') as HTMLInputElement;
  Object.defineProperty(input, 'files', { value: [file], configurable: true });
  await act(async () => {
    input.dispatchEvent(new Event('change', { bubbles: true }));
  });
  for (let i = 0; i < 200 && !host.querySelector('.nc-import-results'); i++) {
    await act(async () => {
      await new Promise((r) => setTimeout(r, 10));
    });
  }
  const seen = {
    done: !!host.querySelector('.nc-import-results'),
    title: host.querySelector('.nc-import-drop-title')?.textContent ?? '',
    notice: host.querySelector('.nc-import-drop-note')?.textContent ?? null,
    importCalls: calls.filter((c) => c.name === 'importFiles').length,
    fetchedIds: calls.filter((c) => c.name === 'fetchRecords').map((c) => c.params.requests.map((r: any) => r.pointer.id).join(',')),
  };
  // 빠진 파일 목록은 기존 시험의 반환 모양(toEqual)을 바꾸지 않도록 따로 남긴다
  lastOmitted = {
    title: host.querySelector('.nc-import-omitted-title')?.textContent ?? null,
    lines: [...host.querySelectorAll('.nc-import-omitted-list li')].map((li) => li.textContent ?? ''),
    more: host.querySelector('.nc-import-omitted-more')?.textContent ?? null,
  };
  await act(async () => root.unmount());
  host.remove();
  return seen;
}
let lastOmitted: { title: string | null; lines: string[]; more: string | null } = { title: null, lines: [], more: null };
/** importOneFile 결과 + 완료 창의 빠진 파일 목록 */
async function importWithOmitted(file?: File) {
  const seen = await importOneFile(file);
  return { ...seen, omittedTitle: lastOmitted.title, omittedLines: lastOmitted.lines };
}

describe('가져오기 완료 화면: 응답 모양별 안내와 추가 조회', () => {
  beforeEach(() => {
    calls.length = 0;
    localStorage.clear();
    omittedNow = OMITTED;
  });

  it.each([
    ['전체 응답', {}],
    ['줄인 응답(partial)', { partial: true }],
  ])('%s: 완료만 보이고 안내·추가 조회가 없다', async (_label, extra) => {
    answer = (name) => (name === 'importFiles' ? imported(extra) : {});
    const seen = await importOneFile();
    expect(seen).toEqual({ done: true, title: '가져오기 완료', notice: null, importCalls: 1, fetchedIds: [] });
  });

  it('못 실은 레코드(pending)를 모두 받으면 안내 없이 완료 — 포인터마다 한 번씩 조회', async () => {
    answer = (name, params) => (name === 'importFiles' ? imported({ partial: true, pending: [ptr('b1'), ptr('b2')] }) : fetched(params));
    const seen = await importOneFile();
    expect(seen).toEqual({ done: true, title: '가져오기 완료', notice: null, importCalls: 1, fetchedIds: ['b1', 'b2'] });
  });

  it('조회는 성공했지만 레코드가 오지 않으면 완료 + 안내 — 다시 조회하지 않는다', async () => {
    answer = (name) => (name === 'importFiles' ? imported({ partial: true, pending: [ptr('b1'), ptr('b2')] }) : { recordMap: { __version__: 3 } });
    const seen = await importOneFile();
    expect(seen).toEqual({ done: true, title: '가져오기 완료', notice: NOTICE, importCalls: 1, fetchedIds: ['b1', 'b2'] });
  });

  it('조회가 실패해도 가져오기는 실패로 보이지 않는다 — 완료 + 안내, importFiles를 다시 보내지 않는다', async () => {
    answer = (name) => {
      if (name === 'importFiles') return imported({ partial: true, pending: [ptr('b1'), ptr('b2'), ptr('b3'), ptr('b4'), ptr('b5')] });
      throw new Error('응답 없음');
    };
    const seen = await importOneFile();
    expect(seen).toEqual({ done: true, title: '가져오기 완료', notice: NOTICE, importCalls: 1, fetchedIds: ['b1', 'b2', 'b3'] });
  });

  it('포인터 목록에도 못 실은 레코드(pendingOmitted)가 있으면, 받은 포인터가 다 와도 안내한다', async () => {
    answer = (name, params) => (name === 'importFiles' ? imported({ partial: true, pending: [ptr('b1')], pendingOmitted: 7 }) : fetched(params));
    const seen = await importOneFile();
    expect(seen).toEqual({ done: true, title: '가져오기 완료', notice: NOTICE, importCalls: 1, fetchedIds: ['b1'] });
  });

  it('50MB 넘는 ZIP: 넣지 못한 파일 목록을 importFiles에 함께 보낸다', async () => {
    answer = (name) => (name === 'importFiles' ? imported() : {});
    const big = Object.defineProperty(new File(['z'], 'big.zip', { type: 'application/zip' }), 'size', { value: 60 * 1024 * 1024 });
    await importOneFile(big);
    expect(calls.find((c) => c.name === 'importFiles')!.params.files).toEqual([{ name: 'big.zip', url: '/files/z1/big.zip', job: undefined, omitted: OMITTED }]);
  });
});

// 2026-11-27(WS-ZIP-LARGE-ATTACHMENT-NOTICE, [역할: workspace] Claude-workspace): 큰 ZIP의 빠진 파일을 토스트 한 번이 아니라
// 완료 창에 남는 목록으로 보여 준다 — 이름·크기·사유(서버 본문 안내와 같은 한국어), 숨김·중복은 빼고, 0개면 칸을 그리지 않는다.
describe('큰 ZIP 완료 창: 넣지 못한 파일 목록', () => {
  const bigZip = () => Object.defineProperty(new File(['z'], 'big.zip', { type: 'application/zip' }), 'size', { value: 60 * 1024 * 1024 });
  beforeEach(() => {
    calls.length = 0;
    localStorage.clear();
    omittedNow = OMITTED;
  });

  it('너무 큰 첨부가 빠지면 완료 창에 이름·크기·사유가 남는다(완료 제목·결과 단추는 그대로)', async () => {
    omittedNow = [{ name: '노션/자료/2024 추석특판.xlsx', reason: 'too_large', size: 117 * 1024 * 1024 }];
    answer = (name) => (name === 'importFiles' ? imported() : {});
    const seen = await importWithOmitted(bigZip());
    expect(seen.done).toBe(true);
    expect(seen.title).toBe('가져오기 완료');
    expect(seen.notice).toBeNull();
    expect(seen.omittedTitle).toBe('넣지 못한 파일 1개');
    expect(seen.omittedLines).toEqual(['📎 2024 추석특판.xlsx — (117MB) 원본이 커서 함께 보관하지 않았습니다(파일당 50MB까지).']);
  });

  it('숨김·중복만 빠졌거나 빠진 파일이 없으면 목록 칸을 그리지 않는다', async () => {
    answer = (name) => (name === 'importFiles' ? imported() : {});
    omittedNow = [{ name: '.DS_Store', reason: 'hidden' }, { name: 'a/b.md', reason: 'duplicate', size: 10 }];
    const onlyHidden = await importWithOmitted(bigZip());
    omittedNow = [];
    const none = await importWithOmitted(bigZip());
    for (const seen of [onlyHidden, none]) {
      expect(seen.done).toBe(true);
      expect(seen.omittedTitle).toBeNull();
      expect(seen.omittedLines).toEqual([]);
    }
  });

  it('여러 사유는 각자 문구로, 크기가 없으면 크기 없이 — 작은 파일은 KB', async () => {
    omittedNow = [
      { name: 'x/video.mp4', reason: 'unsupported', size: 3 * 1024 },
      { name: 'x/inner.zip', reason: 'nested_zip' },
      { name: 'x/pic.png', reason: 'upload_failed', size: 2 * 1024 * 1024 },
      { name: 'x/.hidden', reason: 'hidden' },
    ];
    answer = (name) => (name === 'importFiles' ? imported() : {});
    const seen = await importWithOmitted(bigZip());
    expect(seen.omittedTitle).toBe('넣지 못한 파일 3개');
    expect(seen.omittedLines).toEqual([
      '📎 video.mp4 — (3KB) 가져오기가 지원하지 않는 형식이라 보관하지 않았습니다.',
      '📎 inner.zip — 압축 파일 안의 압축 파일이라 보관하지 않았습니다.',
      '📎 pic.png — (2MB) 올리지 못했습니다.',
    ]);
  });

  it('불완전 결과 안내와 빠진 파일 목록이 함께 보인다(서로 지우지 않음)', async () => {
    answer = (name) => (name === 'importFiles' ? imported({ partial: true, pending: [ptr('b1')] }) : { recordMap: { __version__: 3 } });
    const seen = await importWithOmitted(bigZip());
    expect(seen.notice).toBe(NOTICE);
    expect(seen.omittedTitle).toBe('넣지 못한 파일 1개');
    expect(seen.omittedLines).toHaveLength(1);
  });

  it('작은 파일 가져오기에는 목록 칸이 없다', async () => {
    answer = (name) => (name === 'importFiles' ? imported() : {});
    const seen = await importWithOmitted();
    expect(seen.omittedTitle).toBeNull();
  });

  it('50개를 넘으면 50줄만 보이고 나머지는 「외 N개」 — 제목 수는 전체', async () => {
    omittedNow = Array.from({ length: 60 }, (_, i) => ({ name: `d/f${i + 1}.mp4`, reason: 'unsupported', size: 2048 }));
    answer = (name) => (name === 'importFiles' ? imported() : {});
    const seen = await importWithOmitted(bigZip());
    expect(seen.omittedTitle).toBe('넣지 못한 파일 60개');
    expect(seen.omittedLines).toHaveLength(50);
    expect(seen.omittedLines[49]).toBe('📎 f50.mp4 — (2KB) 가져오기가 지원하지 않는 형식이라 보관하지 않았습니다.');
    expect(lastOmitted.more).toBe('외 10개');
  });

  it('가져오기 이력(localStorage)은 예전 모양 그대로 — 빠진 파일의 이름·사유·크기를 저장하지 않는다', async () => {
    omittedNow = [{ name: 'x/secret-big.xlsx', reason: 'too_large', size: 117 * 1024 * 1024 }];
    answer = (name) => (name === 'importFiles' ? imported() : {});
    const seen = await importWithOmitted(bigZip());
    expect(seen.omittedLines).toHaveLength(1);
    const raw = localStorage.getItem('nc:importHistory') ?? '';
    const history = JSON.parse(raw);
    expect(history).toHaveLength(1);
    expect(Object.keys(history[0]).sort()).toEqual(['databases', 'files', 'pageIds', 'pages', 'spaceId', 'time']);
    expect(history[0]).toMatchObject({ files: ['big.zip'], pageIds: ['p1'], pages: 1, databases: 0, spaceId: 's1' });
    expect(raw).not.toContain('secret-big');
    expect(raw).not.toContain('too_large');
  });
});
