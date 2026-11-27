// 2026-11-28 WS-MAC-TABLE-LABEL A안: 서버가 영어 기본 이름으로 저장한 보기 이름을 화면에서만 번역한다(저장값은 그대로).
// 번역은 화면의 tx와 같은 사전(i18n.literals.ko-KR.json)으로 흉내 낸다 — i18n.ts는 불러올 때 document를 써서 직접 부르지 않는다.
import { describe, expect, it } from 'vitest';
import { localizeViewName } from '../../src/litpage/shared/database/viewName.ts';
import { VIEW_TYPES } from '../../src/litpage/shared/database/schema.ts';
import literals from '../../src/litpage/web/features/shell/i18n.literals.ko-KR.json';

const ko = (s: string) => (literals as Record<string, string>)[s] ?? s;
const en = (s: string) => s;

describe('localizeViewName', () => {
  it('가져오기·AI가 저장한 영어 기본 이름은 한국어 화면에서 번역된다', () => {
    expect(localizeViewName('Table', 'table', ko)).toBe('표');
    expect(localizeViewName('Board', 'board', ko)).toBe('보드');
    expect(localizeViewName('Calendar', 'calendar', ko)).toBe('캘린더');
    expect(localizeViewName('Chart', 'chart', ko)).toBe('차트');
    expect(localizeViewName('Form', 'form', ko)).toBe('폼');
  });

  it('회원이 지은 이름은 그대로 둔다', () => {
    expect(localizeViewName('달력', 'calendar', ko)).toBe('달력');
    expect(localizeViewName('강의 표', 'table', ko)).toBe('강의 표');
    expect(localizeViewName('Table (1)', 'table', ko)).toBe('Table (1)');
  });

  it('종류와 다른 기본 이름은 번역하지 않는다(표 보기를 Board라고 지은 경우)', () => {
    expect(localizeViewName('Board', 'table', ko)).toBe('Board');
  });

  it('빈 이름은 빈 글자로 돌려줘 부르는 쪽의 대신 글자를 쓰게 한다', () => {
    expect(localizeViewName('', 'table', ko)).toBe('');
    expect(localizeViewName(undefined, 'table', ko)).toBe('');
    expect(localizeViewName(null, 'board', ko)).toBe('');
  });

  it('영어 화면에서는 저장된 이름 그대로', () => {
    expect(localizeViewName('Table', 'table', en)).toBe('Table');
  });

  it('보기 종류의 기본 이름은 모두 한국어 사전에 있다', () => {
    const missing = VIEW_TYPES.filter((v) => v.addMenu && ko(v.label) === v.label).map((v) => v.label);
    expect(missing).toEqual([]);
  });
});
