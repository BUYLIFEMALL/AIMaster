# 맥미니 시험 요청 — 상가·건물·토지 v1.35 ☰ 메뉴·수집 결과 화면

- 작업 ID: `RE-COMMERCIAL-V135-MAC-MENU-RESULTS-01`
- 근거: 2026-11-23 주인님 채팅 「맥미니에 테스트 요청해」
- 요청: [역할: realty] CC-REALTY-01 (`term_6a8992f7-e46b-4c0e-bae2-d77a857187cf`, GT1_Mega)
- 수행: MacMini Codex(Tester) CX-QA-01 (`--on MacMini`, `term_0d8ed57b-d422-4b95-919b-b66bd50eb79c`). 일정·우선순위 조정은 Codex(Master).
- 앞선 확인: `.ai/results/RE-COMMERCIAL-V135-MOBILE-READ-CC-REALTY-01.md`(`6c353f526`). 거기서 NOT_RUN으로 남은 두 항목이다.

## 대상과 환경
- 운영 https://commercial-land-trade-alert.buylife.xyz 의 v1.35. 저장소에는 미배포 변경(`42a2eddfd` 등)이 있으므로 최신 코드가 아니라 **운영 화면**을 판정한다.
- 맥미니 ego lite 실제 창, 작업 공간 하나, 시험 계정(`buylifemall@naver.com`, 상가 이용기간 2026-12-06까지).
- 로그인이 풀려 있으면 `handOff()`로 주인님께 넘긴다. 비밀번호는 입력하지 않는다.

## A. ☰ 메뉴 펼침 — 지금 수행
준비: 창 폭을 767px 이하(가능하면 390px 안팎)로 줄이고 실제 `innerWidth`를 적는다. 줄일 수 없으면 같은 사이트 390px iframe에서 누르고 「iframe 시험」으로 구분한다. `/guide`에서 시작한다.

| 번호 | 조작 | 기대 |
|---|---|---|
| A1 | ☰ 누름 | ✕로 바뀜, `aria-expanded=true`, 메뉴와 계정·로그아웃이 보임 |
| A2 | 펼친 메뉴를 끝까지 내림 | 마지막 항목까지 닿음, 가로 넘침 없음 |
| A3 | 저장공간 표시(💾)와 겹치는지 확인(`elementFromPoint` 병행) | 메뉴·로그아웃을 가려 못 누르는 곳이 없음. **로그아웃은 누르지 않음** |
| A4 | ✕ 누름 | 닫힘, `aria-expanded=false` |
| A5 | 다시 펼쳐 「수집 결과」 누름 | `/results`로 이동, 메뉴가 저절로 닫힘 |

## B. `/results` 읽기 — 지금 수행
| 번호 | 조건 | 확인 |
|---|---|---|
| B1 | 항상 | 로그인 유지, v1.35, 오류 화면 없음. 보이는 안내 문구를 그대로 기록 |
| B2 | 이 브라우저에 수집 결과가 **이미** 있을 때만 | 통계·그래프·표 표시, 건수 일치, 좁은 폭에서 표 상자만 옆으로 밀림. 보통 폭도 1회 |
| B3 | 결과가 없을 때 | 빈 상태 안내만 판정한다. 표 내용은 `BLOCKED(C 승인 필요)`로 적고 수집하지 않는다 |

## C. 새로 수집해서 표 확인 — **주인님 승인 전 수행 금지**
이 요청만으로는 승인되지 않았다. 승인되면 realty가 범위를 따로 보낸다. 코드로 확인한 부작용은 다음과 같다.

| 동작 | 부작용 | 근거 |
|---|---|---|
| 「바로 연결」 | 운영 DB에 연결 코드 추가. 같은 계정의 미사용·30일 넘게 안 쓴 자동 연결 코드 폐기 | `src/lib/actions/tokenActions.ts` |
| 확장 팝업 열기 | 연결돼 있으면 연결 코드 `last_used_at` 갱신 | `extension/popup.js`, `src/lib/extensionAuth.ts` |
| 「지금 수집」 | 연결된 텔레그램·이메일·카카오톡으로 요약·파일 발송(수동은 변동이 없어도 발송). 주간 리포트도 나갈 수 있음 | `extension/background.js` `deliver`·`sendWeekly` |
| 「지금 수집」 | 운영 DB 상태 기록. 첫 수집 전 지역이면 관심 지역 추가 → 서버의 공공 API 수집으로 이어짐 | `api/extension/status`·`market` |
| 연결·동의 뒤 | 예약이 켜져 있으면 맥에서도 자동 수집·발송 | `extension/background.js` 예약 |

## A·B에서 하지 않는 것
- 확장 설치·연결·동의·팝업 열기·「지금 수집」·「이 화면 감시」
- AI 분석 버튼, 설정 저장·삭제, 로그아웃
- 코드 수정, npm·빌드·배포·push, DB 직접 접근, 네이버·공공 API 호출

## 결과
- 파일: `.ai/results/RE-COMMERCIAL-V135-MAC-MENU-RESULTS-CX-QA-01.md` 하나(허용 경로). 커밋은 맥미니 규칙대로 이 경로만, 전후 인덱스 파일 수 확인.
- 항목별 `PASS / FAIL / NOT_RUN / BLOCKED`, 실제 폭, macOS·브라우저 버전, 캡처 위치(이메일·전화번호는 가림), 비용.
- 맥에서 창을 줄인 시험은 실제 휴대폰 시험이 아니므로 그렇게 구분해 적는다.
- 끝나면 요청 메시지에 `reply`하고 Master(`run:run_6e348395e1fe`)에도 보고한다. 작업 공간은 `finish({keep:[]})`로 닫는다.
