// 강의 일정 한 번 가져오기 화면 — 2026-11-21 WS-LECTURE-IMPORT-UI-LOCAL A1(플랜 §5·§9 4단계).
// 흐름: 열 지정(제목·날짜)·시간대·명시 선택 → 미리보기(쓰기 0) → 저장(표식이 있고, 만료 전이고, 미리보기 뒤 입력이 그대로일 때만).
// 저장 뒤에는 같은 물리 줄 번호끼리 미리보기와 비교해 바뀐 줄만 보인다(서버는 최종 판정만 돌려준다 — §5-2).
// 서버 계약(previewLectureImport·commitLectureImport)은 바꾸지 않는다. 판단 규칙은 lectureImportModel.ts.
import { useEffect, useMemo, useRef, useState } from 'react';
import { api } from '../../lib/api.ts';
import { records } from '../../lib/store/records.ts';
import { useSession } from '../../lib/store/session.ts';
import { t } from '../shell/i18n.ts';
import {
  BLOCK_MESSAGE, commitBlocker, defaultTimeZone, guessMapping, lectureTableFromSettings, ownSettingsFromResponse, REPREVIEW_CODES, RESULT_LABEL, reasonLabel, requestSignature, rowChanges, timeZoneOptions,
  type LectureJudged, type LectureRequest, type LectureTarget,
} from './lectureImportModel.ts';
import '../page/dialogs.css';

const browserZone = (): string | undefined => {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone;
  } catch {
    return undefined;
  }
};

export function LectureImport({ file, header, spaceId, existingTableId, onCancel, onOpenTable }: {
  file: { name: string; url: string };
  /** 올린 CSV의 머리줄(열 이름) */
  header: string[];
  spaceId: string;
  /** 이 공간에 이미 있는 강의 일정 표(있으면 그 표에 합친다 — 「새 표」는 공간마다 한 번) */
  existingTableId?: string;
  onCancel: () => void;
  onOpenTable?: (tableId: string) => void;
}) {
  const columns = useMemo(() => header.map((h) => h.trim()).filter(Boolean), [header]);
  const zones = useMemo(() => timeZoneOptions(), []);
  const [mapping, setMapping] = useState(() => guessMapping(header));
  const [timeZone, setTimeZone] = useState(() => defaultTimeZone(zones, browserZone()));
  const [wallClock, setWallClock] = useState(false);
  // 합칠 표: 처음엔 패널이 넘긴 값. 다른 탭이 먼저 만들어 table_exists로 거절되면 최신 회원 설정에서 다시 찾는다(A2)
  const [tableId, setTableId] = useState(existingTableId);
  const [targetUnknown, setTargetUnknown] = useState(false);
  const [targetNote, setTargetNote] = useState<string | null>(null);
  const target: LectureTarget = tableId ? { kind: 'table', blockId: tableId } : { kind: 'new' };
  const request: LectureRequest = { spaceId, url: file.url, name: file.name, target, mapping, timeZone, wallClock };
  const currentSig = requestSignature(request);

  const [preview, setPreview] = useState<LectureJudged | null>(null);
  const [previewSig, setPreviewSig] = useState<string | null>(null);
  const [result, setResult] = useState<LectureJudged | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const busyRef = useRef(false); // 같은 순간의 두 번 누름도 막는다(상태 갱신을 기다리지 않음)
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 5_000);
    return () => clearInterval(id);
  }, []);

  const blocker = commitBlocker({ preview, previewSig, currentSig, now, busy, committed: !!result, targetUnknown });
  const sameColumn = !!mapping.title && mapping.title === mapping.date;
  const canPreview = !busy && !result && !targetUnknown && !!mapping.title && !!mapping.date && !sameColumn;

  /**
   * table_exists: 이 공간의 강의 일정 표가 그사이(다른 탭 등) 만들어졌다. 지금 표식은 버리고, fetchRecords로 내 회원 설정을 다시 받아
   * **그 응답에 실린 본인 설정의 이 공간 표만**(A3 — 캐시는 판단에 쓰지 않음) 새 대상으로 삼는다. 대상이 바뀌므로 새 미리보기 전까지 저장은 꺼진다(자동 저장 없음).
   * 읽기 실패·응답에 레코드 없음·다른 회원·이 공간 값 없음이면 캐시에 값이 있어도 새로 고침 안내와 함께 미리보기·저장을 막는다.
   */
  const adoptExistingTable = async () => {
    // 표식은 이미 버려졌다(저장 거절: REPREVIEW_CODES에 table_exists 포함, 미리보기 거절: 미리보기 자체를 비움)
    const userId = useSession.getState().userId;
    let id: string | undefined;
    try {
      if (userId) {
        const res = await api<{ recordMap?: unknown }>('fetchRecords', { requests: [{ pointer: { table: 'user_settings', id: userId }, version: -1 }] });
        const own = ownSettingsFromResponse(res?.recordMap, userId);
        id = lectureTableFromSettings(own?.value, userId, spaceId);
        // A4: 응답 전체를 캐시에 병합하지 않는다 — 본인 키·값 id·이 공간 표가 모두 확인된 설정 레코드 한 건만(다시 열 때 바로 그 표로).
        // 어긋난 응답·다른 버킷·다른 회원 값은 캐시에 넣지 않는다.
        if (id && own) records.mergeServer('user_settings', userId, own.value as any, own.role as any);
      }
    } catch {
      id = undefined;
    }
    if (id) {
      setTableId(id);
      setTargetNote(t('lp.import.lecture_target_switched', '이 워크스페이스에 「강의 일정」 표가 이미 있어 그 표에 합치도록 바꿨습니다. 미리보기를 다시 해 주세요.'));
    } else {
      setTargetUnknown(true);
    }
  };
  const codeOf = (e: any): string | undefined => (typeof e?.data?.code === 'string' ? e.data.code : undefined);

  const run = async <T,>(fn: () => Promise<T>): Promise<T | undefined> => {
    if (busyRef.current) return undefined;
    busyRef.current = true;
    setBusy(true);
    try {
      return await fn();
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  };

  const doPreview = () =>
    run(async () => {
      setError(null);
      try {
        const res = await api<LectureJudged>('previewLectureImport', request);
        setPreview(res);
        setPreviewSig(currentSig);
        setNow(Date.now()); // 받은 표식의 만료를 바로 판단한다(5초 갱신을 기다리지 않게)
      } catch (e: any) {
        setPreview(null);
        setPreviewSig(null);
        setError(e?.message ?? t('lp.import.lecture_preview_failed', '미리보기를 하지 못했습니다.'));
        if (codeOf(e) === 'table_exists') await adoptExistingTable();
      }
    });

  const doCommit = () => {
    // 누른 순간의 시각·입력으로 다시 판단한다(화면 표시가 몇 초 늦어도 만료된 표식을 보내지 않게)
    if (commitBlocker({ preview, previewSig, currentSig, now: Date.now(), busy: busyRef.current, committed: !!result, targetUnknown })) {
      setNow(Date.now());
      return;
    }
    const token = preview!.token!;
    return run(async () => {
      setError(null);
      try {
        const res = await api<LectureJudged>('commitLectureImport', { ...request, token });
        setResult(res);
        // 업무 현황판이 열려 있으면 「강의 일정 달력 넣기」 상태를 다시 확인한다(WorkDashboardLecture.tsx)
        window.dispatchEvent(new CustomEvent('aww-lecture-imported'));
      } catch (e: any) {
        const code = codeOf(e);
        // 다시 미리보기해야 하는 거절이면 지금 표식을 버린다(같은 표식으로 다시 보내지 않게)
        if (code && REPREVIEW_CODES.has(code)) setPreview((p) => (p ? { ...p, token: undefined } : p));
        setError(e?.message ?? t('lp.import.lecture_commit_failed', '저장하지 못했습니다.'));
        if (code === 'table_exists') await adoptExistingTable();
      }
    });
  };

  const shown = result ?? preview;
  const diff = result && preview ? rowChanges(preview, result) : null;

  return (
    <div className="nc-lecture-import" role="group" aria-label={t('lp.import.lecture_import', '강의 일정 가져오기')} data-testid="lecture-import">
      <div className="nc-csv-mapping-head">
        <div className="nc-csv-mapping-title">{t('lp.import.lecture_title', '강의 일정 가져오기 — {file}', { file: file.name })}</div>
        <div className="nc-csv-mapping-sub">
          {tableId
            ? t('lp.import.lecture_into_existing', '이 워크스페이스의 「강의 일정」 표에 새 일정만 더합니다. 이미 있는 일정은 건너뜁니다.')
            : t('lp.import.lecture_into_new', '「강의 일정」 표를 새로 만들고 달력으로 보여 줍니다.')}
        </div>
      </div>

      <div className="nc-lecture-fields">
        <label className="nc-lecture-field">
          <span>{t('lp.import.lecture_title_column', '제목 열')}</span>
          <select data-testid="lecture-title-col" value={mapping.title} disabled={busy || !!result} onChange={(e) => setMapping((m) => ({ ...m, title: e.target.value }))}>
            {columns.map((c) => <option key={c} value={c}>{c}</option>)}
          </select>
        </label>
        <label className="nc-lecture-field">
          <span>{t('lp.import.lecture_date_column', '날짜 열')}</span>
          <select data-testid="lecture-date-col" value={mapping.date} disabled={busy || !!result} onChange={(e) => setMapping((m) => ({ ...m, date: e.target.value }))}>
            {columns.map((c) => <option key={c} value={c}>{c}</option>)}
          </select>
        </label>
        <label className="nc-lecture-field">
          <span>{t('lp.import.lecture_time_zone', '시간대')}</span>
          <select data-testid="lecture-zone" value={timeZone} disabled={busy || !!result} onChange={(e) => setTimeZone(e.target.value)}>
            {zones.map((z) => <option key={z} value={z}>{z}</option>)}
          </select>
        </label>
        <label className="nc-lecture-check">
          <input type="checkbox" data-testid="lecture-wall-clock" checked={wallClock} disabled={busy || !!result} onChange={(e) => setWallClock(e.target.checked)} />
          <span>{t('lp.import.lecture_wall_clock', '표기된 시간대가 달라도 적힌 시각 그대로 가져오기')}</span>
        </label>
        {sameColumn && <div className="nc-import-error" data-testid="lecture-same-column">{t('lp.import.lecture_same_column', '제목 열과 날짜 열을 다르게 골라 주세요.')}</div>}
      </div>

      {shown && (
        <div className="nc-lecture-result" data-testid={result ? 'lecture-committed' : 'lecture-preview'}>
          <div className="nc-lecture-totals" data-testid="lecture-totals">
            {result
              ? t('lp.import.lecture_saved', '{n}개 일정을 넣었습니다.', { n: result.written?.rows ?? result.totals.created })
              : t('lp.import.lecture_will_add', '새로 넣을 일정 {n}개', { n: shown.totals.created })}
            {' · '}{t('lp.import.lecture_dup', '중복 {n}', { n: shown.totals.duplicate })}
            {' · '}{t('lp.import.lecture_failed', '읽지 못함 {n}', { n: shown.totals.failed })}
            {' · '}{t('lp.import.lecture_tz', '시간대 다름 {n}', { n: shown.totals.tz_mismatch })}
            {shown.totals.wall_clock ? ` · ${t('lp.import.lecture_wall_n', '적힌 시각 그대로 {n}', { n: shown.totals.wall_clock })}` : ''}
            {shown.totals.similar ? ` · ${t('lp.import.lecture_similar_n', '비슷한 일정 {n}', { n: shown.totals.similar })}` : ''}
          </div>
          {!result && (
            <table className="nc-lecture-rows" data-testid="lecture-rows">
              <thead><tr><th>{t('lp.import.lecture_line', '줄')}</th><th>{t('lp.import.lecture_result', '결과')}</th><th>{t('lp.import.lecture_reason', '사유')}</th></tr></thead>
              <tbody>
                {shown.rows.map(([line, res, reason], i) => (
                  <tr key={line} data-line={line} data-result={res}>
                    <td>{line}</td>
                    <td>{RESULT_LABEL[res] ?? res}</td>
                    <td>{reasonLabel(reason)}{shown.dupOf[i] != null && typeof shown.dupOf[i] === 'number' ? ` (${t('lp.import.lecture_same_as_line', '{n}줄과 같음', { n: shown.dupOf[i] as number })})` : ''}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
          {shown.rowsOmitted ? <div className="nc-import-drop-note" data-testid="lecture-omitted">{t('lp.import.lecture_omitted', '줄별 상세 {n}줄은 생략했습니다. 합계로 확인해 주세요.', { n: shown.rowsOmitted })}</div> : null}
          {diff && (
            <div className="nc-lecture-diff" data-testid="lecture-diff">
              {diff.changes.length === 0 ? (
                <div>{t('lp.import.lecture_no_change', '미리보기와 결과가 같습니다.')}</div>
              ) : (
                <ul>
                  {diff.changes.map((c) => (
                    <li key={c.line} data-line={c.line}>
                      {t('lp.import.lecture_change', '{line}줄: {before} → {after}', {
                        line: c.line,
                        before: `${RESULT_LABEL[c.before[0]] ?? c.before[0]}${c.before[1] ? `(${reasonLabel(c.before[1])})` : ''}`,
                        after: `${RESULT_LABEL[c.after[0]] ?? c.after[0]}${c.after[1] ? `(${reasonLabel(c.after[1])})` : ''}`,
                      })}
                    </li>
                  ))}
                </ul>
              )}
              {diff.partial && <div className="nc-import-drop-note" data-testid="lecture-diff-partial">{t('lp.import.lecture_diff_partial', '상세 일부가 생략되어 보이는 줄끼리만 비교했습니다. 합계를 함께 확인해 주세요.')}</div>}
            </div>
          )}
        </div>
      )}

      {error && <div className="nc-import-error" role="alert" data-testid="lecture-error">{error}</div>}
      {targetNote && !result && <div className="nc-import-drop-note" data-testid="lecture-target-note">{targetNote}</div>}
      {!result && blocker && blocker !== 'busy' && (preview || blocker === 'target_unknown') && <div className="nc-import-drop-note" data-testid="lecture-blocker" data-reason={blocker}>{BLOCK_MESSAGE[blocker]}</div>}

      <div className="nc-csv-mapping-actions">
        {result ? (
          <>
            <button type="button" className="nc-dialog-btn outline" onClick={onCancel}>{t('lp.import.lecture_close', '닫기')}</button>
            {result.written?.tableId && onOpenTable && (
              <button type="button" className="nc-dialog-btn primary" data-testid="lecture-open" onClick={() => onOpenTable(result.written!.tableId)}>{t('lp.import.lecture_open', '강의 일정 열기')}</button>
            )}
          </>
        ) : (
          <>
            <button type="button" className="nc-dialog-btn outline" disabled={busy} onClick={onCancel}>{t('lp.import.cancel', 'Cancel')}</button>
            <button type="button" className="nc-dialog-btn outline" data-testid="lecture-preview-btn" disabled={!canPreview} onClick={() => void doPreview()}>{t('lp.import.lecture_preview', '미리보기')}</button>
            <button type="button" className="nc-dialog-btn primary" data-testid="lecture-commit-btn" disabled={!!blocker} onClick={() => void doCommit()}>{t('lp.import.lecture_commit', '저장')}</button>
          </>
        )}
      </div>
    </div>
  );
}
