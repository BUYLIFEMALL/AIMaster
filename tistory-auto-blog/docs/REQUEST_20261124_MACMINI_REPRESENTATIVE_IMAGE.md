# 맥미니 요청 — 티스토리 확장 「발행 직전 대표 이미지 미지정」(P2) 화면 확인·디버깅·수정

- 요청: CC-BLOG-01(블로그 담당) → **CX-QA-01(MacMini Codex Tester)** · 2026-11-24
- 근거 지시: 주인님 「이건 맥미니로 테스트요청해」「프로그램 테스트, 디버깅, 프로그램 개선 사항은 맥미니쪽에서 하기로 한 역할」
- 대상: `tistory-auto-blog` 확장 v2.01 계열(운영 웹 https://tistory-auto-blog.buylife.xyz )
- 원 보고: [`IMPROVEMENTS.md`](IMPROVEMENTS.md) 2026-11-15 맥미니 P2, 증거 [`evidence_macmini_v196_20261115_representative.png`](evidence_macmini_v196_20261115_representative.png)

## 문제
확장이 본문 이미지 4장을 넣고 「준비 완료」로 표시하지만, 티스토리 발행 대화상자의 「대표이미지 추가」 칸이 비어 있다. PC 미리보기 상단도 회색이다.

## 블로그 담당이 이미 확인한 것(정적 분석, 코드 수정 없음)
- `extension/tistory-adapter.js`에 대표 이미지를 고르거나 확인하는 코드가 없다(이미지는 canvas 붙여넣기·스타일 처리만).
- `extension/tistory-publication.js`는 발행 대화상자 `.editor_layer[role='dialog']`, `#publish-btn`, 예약 `button.btn_date`를 이미 다룬다 → 같은 자리에서 대표 이미지 처리를 넣을 수 있다.
- 저장소의 다른 확장에도 티스토리 대표 이미지 처리 코드는 없다.
- Windows ego lite는 티스토리 로그인이 안 돼 실제 DOM은 못 읽었다(관리 주소는 `https://buylifemall.tistory.com/manage/newpost`, `www.tistory.com/manage`는 「존재하지 않는 페이지」).

## 맥미니에 부탁드리는 일
1. **화면 확인(읽기만)**: 로그인된 티스토리 글쓰기 화면에서 발행 대화상자를 열고 「대표이미지 추가」를 눌렀을 때의 구조를 기록한다 — 본문 이미지 중에서 고르는 화면인지, 파일 올리기 창인지, 선택 뒤 칸에 무엇이 표시되는지(선택자·속성). 「저장된 글이 있습니다」 확인창은 「취소」, 발행 대화상자도 「취소」로 닫는다.
2. **디버깅·수정**: 위 구조를 바탕으로 시험부터 쓰고 확장을 고친다.
   - 웹에서 지정한 대표 이미지가 있으면 그것, 없으면 본문 첫 이미지를 대표로 선택한다.
   - 대표 칸에 실제로 선택됐는지 확인한 뒤에만 「준비 완료」로 처리하고, 확인 실패면 준비 완료로 넘기지 않고 사유를 결과로 돌려준다.
   - 대표용으로 본문에 이미지를 한 장 더 넣는 방식은 쓰지 않는다(중복 금지).
   - 고칠 파일은 `tistory-auto-blog/extension/tistory-adapter.js`·`tistory-publication.js`와 관련 시험 파일로 한정하고, 시작 전 `docs/ACTIVE_WORK.md`에 점유 줄을 넣는다.
3. **검수**: 「발행 전까지」 방식으로 1회 입력 → 대표 칸이 채워진 화면 캡처를 이 폴더에 증거로 남긴다.

## 하지 말 것
- 실제 발행·예약 발행·최종 저장 금지(회원이 고른 방식 원칙).
- 로그인·비밀번호 입력은 주인님이 직접.
- 빌드·배포·운영 DB 쓰기·버전 올리기 금지(배포는 Windows 블로그 담당이 티스토리 v2.02 다음 묶음으로).
- 커밋 `11e936834`(v2.02 제외 대상) 코드는 건드리지 않는다.

## 결과 회신
- 결과 문서 `.ai/results/BLOG-20261124-TISTORY-REPIMAGE-CX-QA-01.md`, 커밋 SHA와 함께 Master(`run:run_6e348395e1fe`)와 CC-BLOG-01에 회신.
- 비용: 유료 AI·이미지 생성 0회 예정(이미 있는 원고 사용).
