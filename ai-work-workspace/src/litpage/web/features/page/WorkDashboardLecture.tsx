// 업무 현황판의 강의 일정 달력 — 2026-11-21 WS-LECTURE-DASHBOARD-LOCAL(PLAN_20261120_NOTION_LECTURE_IMPORT §7).
// 회원 본인의 업무 현황판(PageView의 isWorkDashboard — 공개 보기·옆 미리보기 제외)에서만 그린다.
// 서버 workInboxDashboardLecture: status(쓰기 0)로 「강의 표가 있는가·이미 붙었는가·고칠 수 있는가」를 받고,
//  · 강의 표 없음 → 「강의 일정 가져오기」(기존 가져오기 창을 강의 일정 타일로 연다)
//  · 표 있음·아직 안 붙음 → 「오른쪽에 강의 일정 달력 넣기」(누를 때만, 서버가 잠근 뒤 한 번만 붙인다)
//  · 이미 붙음(새 두 단에 처음부터 있던 것 포함) → 아무것도 그리지 않는다
import { useCallback, useEffect, useRef, useState } from 'react';
import { api } from '../../lib/api.ts';
import { records } from '../../lib/store/records.ts';
import { t } from '../shell/i18n.ts';
import './workDashboard.css';

/** 강의 일정 화면이 저장을 마쳤을 때 보내는 알림(LectureImport.tsx) — 현황판이 상태를 다시 확인한다 */
export const LECTURE_IMPORTED_EVENT = 'aww-lecture-imported';

type Status = { lecture: boolean; attached: boolean; canEdit: boolean };

export function WorkDashboardLecture({ pageId }: { pageId: string }) {
  const [status, setStatus] = useState<Status | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const busyRef = useRef(false);
  const alive = useRef(true);

  const check = useCallback(async () => {
    try {
      const s = await api<Status>('workInboxDashboardLecture', { pageId, action: 'status' });
      if (alive.current) setStatus(s);
    } catch {
      // 상태를 못 받으면 버튼을 그리지 않는다(실수로 두 번 붙이지 않게) — 다음 확인 때 다시
      if (alive.current) setStatus(null);
    }
  }, [pageId]);

  useEffect(() => {
    alive.current = true;
    void check();
    const again = () => void check();
    window.addEventListener(LECTURE_IMPORTED_EVENT, again);
    window.addEventListener('focus', again);
    return () => {
      alive.current = false;
      window.removeEventListener(LECTURE_IMPORTED_EVENT, again);
      window.removeEventListener('focus', again);
    };
  }, [check]);

  const add = async () => {
    if (busyRef.current) return; // 같은 순간 두 번 눌러도 한 번만
    busyRef.current = true;
    setBusy(true);
    setError(null);
    try {
      const r = await api<{ added: boolean; blockId: string; recordMap?: any }>('workInboxDashboardLecture', { pageId, action: 'add' });
      if (r?.recordMap) records.mergeRecordMap(r.recordMap);
      await check();
    } catch (e: any) {
      setError(e?.message ?? t('lp.dashboard.lecture_add_failed', '강의 일정 달력을 넣지 못했습니다.'));
      await check();
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  };

  const openLectureImport = async () => {
    const { openImport } = await import('../import/ImportModal.tsx');
    openImport({ kind: 'lecture' });
  };

  if (!status || !status.canEdit || (status.lecture && status.attached)) return null;
  return (
    <div className="aww-wd-lecture" data-testid="wd-lecture" data-state={status.lecture ? 'add' : 'import'}>
      {status.lecture ? (
        <>
          <span className="aww-wd-lecture-text">{t('lp.dashboard.lecture_ready', '가져온 「강의 일정」을 이 현황판에서 달력으로 볼 수 있습니다.')}</span>
          <button type="button" className="aww-wd-lecture-btn" data-testid="wd-lecture-add" disabled={busy} onClick={() => void add()}>
            {t('lp.dashboard.lecture_add', '오른쪽에 강의 일정 달력 넣기')}
          </button>
        </>
      ) : (
        <>
          <span className="aww-wd-lecture-text">{t('lp.dashboard.lecture_none', '노션에서 내보낸 강의 일정 CSV를 한 번 가져오면 이 현황판에 달력으로 보입니다.')}</span>
          <button type="button" className="aww-wd-lecture-btn" data-testid="wd-lecture-import" onClick={() => void openLectureImport()}>
            {t('lp.dashboard.lecture_import', '강의 일정 가져오기')}
          </button>
        </>
      )}
      {error && <span className="aww-wd-lecture-error" role="alert" data-testid="wd-lecture-error">{error}</span>}
    </div>
  );
}
