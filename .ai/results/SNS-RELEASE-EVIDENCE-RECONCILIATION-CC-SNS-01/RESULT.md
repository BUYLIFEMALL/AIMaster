# SNS 배포 근거 대조 (CC-SNS-01, 2026-11-28)

배정: Codex-master `msg_94a16326f3bb` (SNS-RELEASE-EVIDENCE-RECONCILIATION). 검수 CX-MASTER-01. 실발행·재배포·API·DB 0, 공용 `index.lock`·스테이징 조작 0.

## 1. 결과 문서 4개 — 경로·SHA

| 결과 폴더 | 파일 | SHA-256 | 문서에 적힌 값과 일치 |
|---|---|---|---|
| `STOCK-S4-IMPORT-FILE-CC-SNS-01` | `insta_stock_draft_import.patch` | `3771263359cf778a72f5ca2a20ee8758198197adea1c436d99e2c4df8b934373` | 일치(Master `msg_50053ec9291b`와도 같음) |
| | `RESULT.md` | `9b4393fd9797e46798117f34362e0d0fbc48a5962a8245cd197e3bd4b1ee0333` | — |
| `STOCK-S4-INSTA-V177-RELEASE-CC-SNS-01` | `RESULT.md` | `9fe138e7dcb51370ac620504c6a0bc651c4f973e85c18fe7af561c223e0b4301` | — |
| `WEBTOON-EXTERNAL-FALLBACK-CONSENT-V3-CC-SNS-01` | `webtoon_external_fallback_v3.patch` | `0aea4146dfa1c345fdc62076522eda8ca5bb2b1980fa925fb2a9962a46b7ff6d` | 일치(Mac 재검수 `msg_731e82b369f7`와도 같음) |
| | `RESULT.md` | `846b07113ef9ca5b609a71535a553a47c82b4e90145e00e9ac7de0d3ab08d1e7` | — |
| `WEBTOON-EXTERNAL-FALLBACK-CONSENT-V3-RELEASE-CC-SNS-01` | `RESULT.md` | `d8bb86e88381093458a3a74839b0c94d511a353a6e96070ee9d12168342659c1` | — |

(SHA는 이 문서를 커밋하기 직전의 작업 폴더 값입니다.)

## 2. 운영 기록 대조

- 웹툰 v1.35: 후보 `39e19c879` 앱 트리 `3aaae07f796f6824b68c1a4e4393b4325b5a3216`(V3 패치 결과와 같음), 버전 커밋 `edd7399cf` 앱 트리 `093fb44620f0c20715bc822b60161e7e0de943a3`(버전 파일만 다름). 묶음 `0a4a5b12b`·`37d862dc6`·`da94db490`·`39e19c879` 모두 HEAD 안에 있음. 운영 `dpl_A5pSoQCW94D34jCqCP3ffpZPZHWJ`, Mac 운영 동의·로그아웃 검수 `msg_dbff6c61c549`.
- INSTA v1.77: `26879ba29` → 버전 커밋 `802bba988`, 앱 트리 `30c8a57d3b3cc97038d62fd0b1d7181f6b1f5c4d`. 운영 `dpl_4qEdgGT8NF2uxabmANgUhKUZQFoH`, 별칭 3개, DB 한 줄 v1.77. `802bba988` 뒤로 `insta_auto_poster`를 바꾼 커밋은 0건.

## 3. 정리한 표시

- `insta_auto_poster/docs/IMPROVEMENTS.md`: 맨 위에 v1.77 배포 기록을 한 줄 넣었습니다. 「미배포」 표시 두 곳(Perplexity 수동 수집 `7fdc3bb1e`·`bb951c67a`, referenceCopy `fcc753214`)은 모두 `802bba988`보다 먼저 들어간 커밋이므로 「운영 반영됨」으로 바꿨습니다(예전 표시는 남김).
- `docs/roles/sns.md`: 「지금 하는 일」에 11-28 저녁 현황 표를 넣었습니다.

## 4. 남은 세 조건

1. 실제 인스타 게시 시험: 지정 시험 계정·연결된 인스타 시험 계정·공개 범위를 확정한 뒤 맥미니 기존 작업에서 이어 감(실발행 0).
2. 공용 `.git/index.lock`(14:38:12~): Master 승인 뒤 복구(`msg_d13a955b368b`).
3. 공용 스테이징 맞추기(웹툰·AIF·INSTA 경로): 잠금이 풀린 뒤.

## 5. 손대지 않은 것

- `docs/ACTIVE_WORK.md` 64행의 제 옛 점유 줄(주식 가져오기 격리 구현)은 지울 때가 됐지만, 그 파일에 다른 세션의 미커밋 변경이 있고 이번 범위가 공용 문서 수정 금지라 그대로 두었습니다. Master가 중앙표를 갱신할 때 함께 정리해 주시면 됩니다.
