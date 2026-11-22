# 쇼츠를 상품에 붙이기 · 맥미니 독립 화면 검수

2026-11-23 KST · CX-QA-01 · `msg_a84b5bc5c2da` 수락 `msg_0f1c408a55e0` · 상세페이지 운영 표시 v1.48 · macOS 15.8.1 · ego lite / Chrome 156.0.0.0 · 기존 지정 시험 일반회원 세션 · 390×844 CSS px CDP 뷰포트.

| 항목 | 판정 | 화면 증거 |
| --- | --- | --- |
| 가-1 | NOT_RUN | 기존 시험 계정으로 로그인돼 있었다. 로그아웃하지 않았다. |
| 가-2 | PASS (안내·버튼) | 지정 합성 ID로 열면 「영상을 찾을 수 없습니다.」, 붙이기 버튼 0. 로그인 직후 복귀는 NOT_RUN. |
| 가-3 | PASS | `video=short`에서 「주소가 올바르지 않습니다.」, 붙이기 버튼 0. |
| 가-4 | PASS | 두 화면에서 접힌 메뉴 버튼 표시. `innerWidth`, 문서 `clientWidth`, `scrollWidth` 모두 390px. 안내 문구 줄바꿈과 위젯 위치를 캡처에서 확인했다. |
| 나-1~5 | BLOCKED | 담당자에게서 합의된 item·videoId·productId·링크·공개 범위를 기다린다. |

확인한 로컬 캡처는 `/tmp/aimaster-video-inbox-missing-redacted.png`와 `/tmp/aimaster-video-inbox-invalid-redacted.png`. 화면 조회만 했으며 붙이기 저장, 쇼츠 생성, 유튜브 업로드, AI 호출, DB 조작, 배포는 0회다. 검수용 브라우저 공간을 닫았다.
