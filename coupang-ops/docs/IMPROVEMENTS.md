# coupang-ops 개선 제안

작업 대기 체크리스트는 [`IMPROVEMENT_BACKLOG.md`](IMPROVEMENT_BACKLOG.md)입니다. 여기 있는 제안은 구현 승인이 아닙니다.

## 2026-11-23 쿠팡 운영 담당께 — [역할: realty] 카카오 동의 누락을 「있음」으로 저장 (발견만, 코드 수정 안 함, `.ai/results/RE-KAKAO-SCOPE-403-CC-REALTY-01.md`)
- `src/app/api/kakao/callback/route.ts` 56줄 `tok.scope || KAKAO_SCOPES.join(" ")`: 카카오가 `scope`를 주지 않으면 「카카오톡 메시지 전송」 동의가 없어도 있음으로 저장된다(같은 코드의 상가·매물 알림 콜백에서 모의 재현). 공용 카카오 연결(`member_platform_accounts`)을 함께 쓰므로 다른 프로그램 발송도 403 insufficient scopes로 실패한다.
  - 참고 구현(2026-11-23 상가 `4371650d2`·매물 알림 `3af1a3a92`): `scope`가 없으면 `GET https://kapi.kakao.com/v2/user/scopes`(회원 본인 토큰)로 실제 동의만 저장, 못 물으면 빈 목록 + 재연결 안내. 보내기 401·403이면 `markMemberAccountNeedsReconnect`. 모의 시험 `tests/kakaoCallbackGet.test.mjs`(scope 없음 4경우)·`tests/kakaoSendReconnect.test.mjs`를 같이 옮기면 된다.
- 제안: `scope`가 없으면 권한을 비워 저장하고 재연결 안내, 발송 403은 「다시 연결 필요」로 표시. 상가·매물 알림 수정과 같은 방식으로 맞추면 좋다.

## 1. 프로그램 로직·기능
- 쓰기 기능 실제 시험(S7): 실제 건이 생긴 뒤 건별 승인.
- 품절 임박 자동 알림, 예약 가격·판매 중지, 출고중지·미답변 수시 알림(R9·R10): 회원 본인 Fixie 호출을 쓰므로 회원이 켠 경우만.
- 이미지·옵션 구성 수정: 상품 수정 본문을 쿠팡이 받는지 확인한 뒤.
- 쿠팡 응답의 키 만료일 조회 가능 여부 확인(가능하면 수동 입력을 줄임).

## 2. UI·사용 편의
- Fixie 대시보드 실제 화면을 보고 매뉴얼에 캡처와 정확한 메뉴를 추가.
- 첫 화면 호출 수가 무료 한도에 가까우면 색으로 표시.

## 3. 다른 프로그램과 연계
- 고정 IP 프록시 공용 키를 토스 등 허용 IP가 필요한 다른 프로그램으로 확대.
- 상세페이지 자동화에서 쿠팡 등록 화면으로 바로 넘기기 흐름 점검.
- 아침 요약 전송 코드를 다른 판매 채널 프로그램의 기준 코드 후보로 검토.
