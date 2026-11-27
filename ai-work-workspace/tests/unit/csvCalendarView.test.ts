// 2026-11-28 WS-NOTION-CSV-CALENDAR-LOCAL: ZIP으로 가져오는 표의 「달력」 보기 보정(withSingleDateCalendar) — DB 없이 순수 함수만 본다.
// 기준: 달력 화면이 날짜를 고르는 속성(date·created_time·last_edited_time·날짜 formula)이 정확히 하나이고 그것이 date이며 값이 있을 때만 더한다.
import { describe, expect, it } from 'vitest';
import { rowsToDb, withSingleDateCalendar } from '../../src/litpage/server/content/csv.ts';
import type { DbSpec } from '../../src/litpage/server/content/spec.ts';

const dateIds = (db: DbSpec) => Object.entries(db.schema).filter(([, p]) => p.type === 'date').map(([id]) => id);

describe('withSingleDateCalendar', () => {
  it('날짜 속성 하나 + 값 있음 → 기존 Table 뒤에 「달력」 하나(그 속성), 행·값·속성은 그대로', () => {
    const db = rowsToDb('일정', [['속성', '날짜', '메모'], ['특강A', '2025-05-01', 'a'], ['특강B', '', 'b']]);
    const before = JSON.stringify({ schema: db.schema, rows: db.rows });
    const [pid] = dateIds(db);
    expect(pid).toBeTruthy();
    const out = withSingleDateCalendar(db);
    expect(out.views).toEqual([{ type: 'table', name: 'Table' }, { type: 'calendar', name: '달력', visible: [pid] }]);
    expect(JSON.stringify({ schema: out.schema, rows: out.rows })).toBe(before);
    expect(out.name).toBe('일정');
    expect(db.views).toEqual([{ type: 'table', name: 'Table' }]); // 입력은 바꾸지 않는다
  });

  it('날짜 속성 0개 → 그대로', () => {
    const db = rowsToDb('목록', [['이름', '수량'], ['사과', '3']]);
    expect(withSingleDateCalendar(db)).toBe(db);
  });

  it('날짜 속성 2개 → 그대로(화면이 어느 쪽인지 추측하지 않게)', () => {
    const db = rowsToDb('기간', [['이름', '시작', '끝'], ['행사', '2025-05-01', '2025-05-03']]);
    expect(dateIds(db)).toHaveLength(2);
    expect(withSingleDateCalendar(db)).toBe(db);
  });

  it('날짜 속성 하나지만 값이 모두 빔 → 그대로', () => {
    const db = rowsToDb('빈 날짜', [['이름', '날짜'], ['a', '2025-05-01']]);
    const [pid] = dateIds(db);
    const empty: DbSpec = { ...db, rows: db.rows.map((r) => ({ ...r, values: { ...r.values, [pid]: undefined } })) };
    expect(withSingleDateCalendar(empty)).toBe(empty);
    const blank: DbSpec = { ...db, rows: db.rows.map((r) => ({ ...r, values: { ...r.values, [pid]: { date: '' } } })) };
    expect(withSingleDateCalendar(blank)).toBe(blank);
  });

  it('date + created_time / last_edited_time / formula가 함께 있으면 → 그대로', () => {
    const db = rowsToDb('혼합', [['이름', '날짜'], ['a', '2025-05-01']]);
    for (const type of ['created_time', 'last_edited_time', 'formula'] as const) {
      const mixed: DbSpec = { ...db, schema: { ...db.schema, zz: { name: '다른 날짜', type } } };
      expect(withSingleDateCalendar(mixed)).toBe(mixed);
    }
  });

  it('후보가 created_time 하나뿐(date 아님) → 그대로', () => {
    const db: DbSpec = { name: 't', schema: { title: { name: '이름', type: 'title' }, ct: { name: '만든 시각', type: 'created_time' } }, rows: [{ values: { title: 'a' } }], views: [{ type: 'table', name: 'Table' }] };
    expect(withSingleDateCalendar(db)).toBe(db);
  });

  it('이미 달력 보기가 있으면 → 그대로(두 번 더하지 않음)', () => {
    const db = rowsToDb('일정', [['속성', '날짜'], ['a', '2025-05-01']]);
    const once = withSingleDateCalendar(db);
    expect(withSingleDateCalendar(once)).toBe(once);
  });

  it('기존 보기 순서·이름 보존(보기가 여럿이어도 맨 뒤에만 더함)', () => {
    const db = rowsToDb('일정', [['속성', '날짜'], ['a', '2025-05-01']]);
    const multi: DbSpec = { ...db, views: [{ type: 'table', name: '전체' }, { type: 'board', name: '보드' }] };
    const out = withSingleDateCalendar(multi);
    expect(out.views.slice(0, 2)).toEqual(multi.views);
    expect(out.views[2]).toMatchObject({ type: 'calendar', name: '달력' });
  });
});
