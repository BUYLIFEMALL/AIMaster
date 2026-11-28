# ECOM-IT12-SDP-V151-RELEASE-PREFLIGHT — CC-ECOM-IT12-01 (Claude-IT12-ebiz)

- 배정 msg_ec5a1e0d374a / 수락 msg_c4dea3b66e3d (2026-11-28)
- 읽기만 함: 버전·코드·공용 문서 수정 0, 스테이징 0, 실로그인 0, 빌드·배포·DB 0, 시험·운영 GET 재실행 0
- 기준 `d65acdff7:shop-detail-page` = 트리 `430719f9d1483fa09c7eef0dcf9c1a4d622fe0ce`
- 후보 트리 `338a29b7c5303634b77deecc0248df1870d9bc01` = 현재 HEAD의 `shop-detail-page` 트리와 같음
- `git diff-tree -r 430719f9 338a29b7`로 비교: 4경로만 다름(M 2, A 2)

## 대조표

| 구분 | 경로 | 기준(v1.50) blob | 후보 blob | 판정 | 근거 |
|---|---|---|---|---|---|
| 제품 (069a13479) | `lib/actions/auth.ts` | `b39ab78553ba` | `fd36710d63a0` | 변경, 포함 | 제출본 blob과 같음. sanitizeRedirect가 helper를 부름(+3/-3) |
| 제품 (069a13479) | `lib/safeRedirect.ts` | 없음 | `d669225a68fd` | 새 파일, 포함 | 제출본과 같음 |
| 제품 (069a13479) | `tests/safeRedirect.test.mjs` | 없음 | `67df72c53e62` | 새 파일, 포함(시험 파일이라 화면 영향 없음) | 단위 3/3, MAC 독립 3/3·회귀 16/16, 타입 0, GT1 eslint 통과 |
| 문서 | `docs/IMPROVEMENTS.md` | `048d7a0b9510` | `b152c47167b6` | 변경(3줄), 실행 영향 없음 | 49b41a0eb·0dcc62914: "미배포 대기" → "v1.50 배포" 같은 상태 표기만 |
| 버전 (추가 예정) | `lib/version.ts` | `070ca54afb99` (`v1.50`) | `070ca54afb99` (`v1.50`) | **아직 같음** → 배포 커밋에서 `v1.51`로 한 줄 올림 | DB `programs.version`도 배포 뒤 `--version-only --set-version`으로 맞춤 |
| 고지 1 | `NOTICE` | `e1c32b8dda7a` | `e1c32b8dda7a` | 같음 | — |
| 고지 2 | `public/ai.txt` | `1f111924f1eb` | `1f111924f1eb` | 같음 | — |
| 고지 3 | `public/robots.txt` | `960335d5c700` | `960335d5c700` | 같음 | — |
| 저장공간 위젯 | `app/layout.tsx:19` (`storage-widget.js`) | `df195ef5f6ae` | `df195ef5f6ae` | 같음 | — |
| 로그인 경로 | `middleware.ts` | `740464bf2d09` | `740464bf2d09` | 같음 | 복귀 헤더·vercel.app 308 동작 그대로 |
| 빌드 (승인 후 1회) | GT1, `node scripts/deploy.mjs shop-detail-page --go` (필요하면 `--from-head`) | — | — | 주인님 빌드 1회 승인 + Master 순번 뒤 | 기준: 버전 커밋 뒤 트리 = `338a29b7` + version.ts 한 줄. 다른 경로가 섞이면 멈춤 |
| 배포 뒤 확인 | 운영 | — | — | 사이드바 v1.51 + DB v1.51 + 기존 로그아웃 GET 보존(기존 근거 SMOKE-PREP와 같은 방식) | 실로그인 복귀는 주인님 절차(SMOKE-PREP 3단계) |
| 되돌리기 기준 | Vercel 직전 배포 `shop-detail-page-5za6o8s2r`(v1.50) | — | — | 로그인 화면·복귀·목록 중 하나라도 깨지면 v1.50 배포로 되돌리고 DB 버전 v1.50 | 새 빌드 없이 기존 배포로 되돌릴 수 있음(비용 0) |

## 참고

- `docs/PENDING_DEPLOYS.md`의 「대기 중」에 shop-detail-page v1.51 줄이 아직 없음(171행은 v1.50 기록). 배포 담당이 순번 등록 때 추가해야 함(이번에는 수정 안 함).
- 후보 4경로 외에 다른 역할의 변경은 섞여 있지 않음.
