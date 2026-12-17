// 🔥 편집 효과 사전 많이 쓰는 순위 — 글자 만들기는 모션 사전과 한 곳(../motion/rank-view.js)을 같이 씀. 여기는 «처음이라면 이것부터» 목록만 다름.
//   데이터: 서버가 6시간마다 쓰는 공개 문서 edit_rank (functions editRankSixHourly → rank.js EDIT 프로필, 2026-10-11부터 셈)
//   빌드(build.mjs 7.58, 검색 노출용 정적 글자)와 페이지(edit.js, 열 때 최신으로 바꿈)가 함께 씀 — 사이트에서도 /edit/ → /motion/rank-view.js 로 같은 파일을 읽음.
import { rankModel as baseModel } from '../motion/rank-view.js';
export { parseRankDoc, rankHtml, MIN_TOTAL } from '../motion/rank-view.js';
// 처음 편집하는 사람이 가장 먼저 쓰는 다섯 가지(편집 순서대로): 말 없는 곳 자르기 → 점프 컷 → 팝 인 자막 → 펀치 인 줌 → 디졸브 전환
export const STARTER = ['A03', 'A02', 'B07', 'C03', 'D01'];
export const rankModel = (data, names) => baseModel(data, names, STARTER);
