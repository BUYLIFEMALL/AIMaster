# class-design-style 권리·자산 대장 (RIGHTS-LEDGER)

원본: https://edu.aiacademykim.co.kr/design-style/ — **BUYLIFE 소유(2026-12-17 주인님 확인).** AI Class 판 이식.
작성: Claude-class, 2026-12-17. 암호 공격·비번 우회 없이, 공개로 서빙되는 자원만 받아 씀.

| 자산 | 출처 | 권리/라이선스 | 변경 | 포함 여부 |
|---|---|---|---|---|
| `public/app.css` | 원본 사이트가 공개로 서빙(`/design-style/app.css`, 66KB) | BUYLIFE 저작물 | 그대로 사용(디자인 토큰·부품) | 포함 |
| `public/fonts/PretendardVariable.woff2` | 원본 공개 경로 `/fonts/` (502KB) | Pretendard = SIL OFL(상업 무료) | 그대로 | 포함 |
| Noto Serif KR | CSS에서 참조(웹폰트) | SIL OFL | 참조만 | 시스템/웹폰트 |
| 원본 `index.html` 구조 | 공개 HTML(71KB) | BUYLIFE 저작물 | 참고본 `docs/ORIGINAL-index.html`로만 보관, 운영 미포함 | 참고 |
| **스타일 항목 내용(카탈로그)** | 원본은 AES-GCM 금고 안(비번 필요) | 미확보 — 기관/담당 제공본 **없음** | **BUYLIFE가 새로 작성** | 새 작성 |

## 금고 콘텐츠 처리
- 원본 본문은 미리보기 비밀번호로 열리는 AES-GCM(PBKDF2 15만 회) 금고 안에만 있고, 공개 항목 경로(`/design-style/<id>/`)는 없음(모두 404). 비번 분실 상태.
- 암호 해제·비번 우회는 하지 않음. 따라서 **스타일 항목은 BUYLIFE가 새로 작성**해 채운다(형제 프로그램 UI사전과 같은 방식).

## 제거 대상(원본 → 이식에서 뺌)
- 미리보기 비밀번호 잠금(`dsGate*`) → 우리 로그인·권한으로 대체
- Firebase/Firestore 분석·방문 추적(`CFG.ev/fb/db/project/key`, firestore.googleapis.com 전송)
- 비공개 의견함(`ndfb-*`)·사연함(`ndst-*`)·외부 전송(`/api/wf-inquiry`)
- 다운로드본 안내 배너(`file://` 감지)
