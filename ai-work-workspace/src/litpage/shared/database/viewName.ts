import { viewTypeMeta } from './schema.ts';

/**
 * 2026-11-28 WS-MAC-TABLE-LABEL A안: 보기 이름을 화면에 보여 줄 때만 번역한다.
 * 노션 ZIP·CSV 가져오기, AI 생성·편집처럼 서버가 영어 기본 이름("Table"·"Board" 등)으로 저장한 보기도
 * 한국어 화면에서는 "표"·"보드"로 보이게 한다. 저장값(collection_view.name)은 바꾸지 않는다.
 * 이름이 그 보기 종류의 영어 기본 이름과 정확히 같을 때만 번역하고, 회원이 지은 이름·빈 이름은 그대로 돌려준다
 * (빈 이름의 대신 글자는 부르는 쪽이 정한다).
 * 번역 함수는 부르는 쪽(화면의 tx)이 넘긴다 — 이 파일은 화면 전용 모듈을 불러오지 않는다.
 */
export function localizeViewName(name: string | null | undefined, type: string | undefined, translate: (s: string) => string): string {
  if (!name) return '';
  const label = viewTypeMeta(type).label;
  return name === label ? translate(label) : name;
}
