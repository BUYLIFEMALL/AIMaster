# MOV-ONESTOP-V162-ISOLATED-BUILD — 원스톱 v1.62 후보 격리 조립·시험·로컬 빌드

- 담당: Claude-video `CC-MOVIE-01` (`term_04e0c718`) · 2026-11-28 · 주인님 「진행시켜」
- 범위: 저장소 밖 격리 폴더에서 로컬 검사만. Vercel 빌드·배포·버전 커밋·운영 DB·유료 호출 0. 제품 소스·공용 스테이징 무변경. `.env*` 생성 없음.

## 입력

- 후보 앱 트리 `68b7ed7d04971419486483f0e262c87aaaa71fae` (고정 근거 `068462dc1`) 전체를 `git archive`로 `D:/onestop-v162-build/app`·`app2`에 풂.
- 패키지: `shorts-onestop-studio/node_modules`(이미 설치됨, 484MB) — `app`은 연결(junction), `app2`는 실제 복사(robocopy). 새 설치 없음.

## 결과

| 검사 | 결과 |
|---|---|
| `npm test` | 161개 중 160 통과 + 1 실패 → 실패 원인은 격리 환경: `tests/productInbox.test.ts`가 옆 폴더 `../shop-detail-page/lib/shortsLink.ts`를 읽음. HEAD의 그 파일을 격리 폴더 옆에 복사 후 그 시험 파일 7/7 통과 → **사실상 161/161** |
| `tsc --noEmit` | 오류 0 |
| `next build` (`app`, junction) | 실패 — Turbopack이 작업 폴더 밖 연결을 따라가지 않음(「Could not find the Next.js package」). 제품 코드와 무관 |
| `next build` (`app2`, 실제 복사) | **성공(exit 0)**, 전체 라우트 생성(동적 ƒ), `prebuild` copy-ort 정상 |

## 남은 조건

- Admin PC 실렌더(음량 끔·켬 MP4, 재생·ffprobe·ebur128) — `MOV-ONESTOP-V162-OFFLINE-RENDER-PACKET-CC-MOVIE-01`
- `src/lib/version.ts` v1.62 버전 커밋 → 주인님 빌드 승인 → Master 순번 → 팀 빌드 대기열 0 → 배포 → DB `programs.version`
- 격리 폴더 `D:/onestop-v162-build/`는 저장소 밖 임시 자료(지우지 않고 남김, 필요 없으면 주인님이 정리)
