# 엔진 0.9.3 공개 · free-music-studio v1.78 (CC-MUSIC-01, 2026-12-03)

- 근거: 주인님 「1번 진행」(12-02)과 남은 작업 표 「진행해」(12-03). A1·덮어 설치 검수를 기다리지 않는 공개로 받음. Master 순번 `msg_202fadca8804`(운영 1회, `--prod --skip-domain` 후 같은 배포 승격, 재시도 0, 푸시 없음).
- 고정 입력: `.ai/results/ENGINE-093-PUBLISH-INPUT-CC-MUSIC-01/RESULT.md`.

## 입력
- 버전 커밋 `55c89d2ba`: `public/downloads/engine-latest.json` 0.9.2에서 0.9.3, `src/lib/version.ts` v1.77에서 v1.78(2경로). `HEAD:free-music-studio` 315764ef.
- 0.9.2 공개(33170fdb0) 이후 배포 대상 웹 코드 차이는 위 2경로뿐. 나머지(engine/src 등)는 0.9.3 설치판 안에 들어감.
- 격리 사본 `D:\PDS\_tmp\music-v178-input`(`git archive 55c89d2ba`, `desktop/` 제외, 설치판 0.8.5~0.9.3 8개 복사, `.vercel/project.json`). 고지 `NOTICE`·`public/ai.txt`·`public/robots.txt` 있음.
- 설치판 112,169,397바이트, sha256 `2e48b9275d7fdb9ea8b579601fa63df7d01d3dc44c8a286063615f37ca22a3d0`.
- 배포 직전 팀 빌드 대기 0.

## 배포
- `vercel deploy --prod --skip-domain` 1회: `dpl_GmxHLt9prtP1xQg38KUQsvosKUoN`(`free-music-studio-322s0kcf8-buylife.vercel.app`) Ready, 빌드 35초.
- 승격 전(`vercel curl`, 팀 인증): `engine-latest.json` 0.9.3, 0.9.3 설치판 크기·sha256 일치, 0.9.2 설치판 200.
- `vercel promote` 같은 배포 승격 성공(재빌드 없음).
- 공식 `https://free-music-studio.buylife.xyz`: `engine-latest.json` 0.9.3, 0.9.3 설치판 200·112,169,397바이트·sha256 일치, `/` 307, `/login` 200, `/robots.txt`·`/ai.txt` 200, 0.9.2 설치판 200.
- DB `programs` free-music-studio v1.77에서 v1.78(조건부 update 1행).
- 되돌리기: `vercel promote dpl_3oXjvXdRiY4Gww6HejNwVPuXTTb4 --scope buylife` + DB v1.77.

## 남은 일
- Admin PC 0.9.2 A1 실기와 0.9.3 덮어 설치 실기는 미완료(공개 결과와 별도).
- 격리 사본 `music-v178-input`은 Master 확인 뒤 정리. 옛 사본 `music-expiry-p12`·`music-v174-input`·`music-v175-input`은 정션을 먼저 떼고 삭제(원본 `music/node_modules` 335개 그대로).
- 푸시는 Master 순번.

## 비용
- Vercel 빌드 1회(승인 범위 안). AI·외부 유료 호출 0.
