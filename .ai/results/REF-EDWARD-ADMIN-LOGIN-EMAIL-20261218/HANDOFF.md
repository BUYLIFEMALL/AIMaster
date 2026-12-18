# 에드워드 관리자 「로그인:」 표시를 메일 주소로 (2026-12-18)

Claude-dev `CC-REF-01`. 주인님 직접 지시: 「이름이 아니고 메일주소가 나와야지 정정해」(edward-demo.buylife.xyz/admin 왼쪽 아래).

## 바꾼 것 (격리 저장소 `D:/PDS/_tmp/REF-EDWARD-PRIVACY-P1-CAND-20261215`, 기준 c58e0c4 = 운영 판 → 커밋 d676b95)
- `web/src/lib/viewer.ts`: 관리자 viewer에 로그인 계정 이메일(`user.email`) 추가.
- `web/src/app/admin/layout.tsx`: 「로그인: 이름님」 → 「로그인: 로그인 이메일」(없으면 이름). 긴 주소는 줄임 + 마우스를 올리면 전체.
- 이유 보탬: 03 적용(12-18) 뒤 프로필 이름이 「체험 회원 ○○○○○○」이라 이름으로는 본인을 알 수 없다. 로그인 이메일은 본인 세션에서만 읽혀 다른 회원에게 보이지 않는다.
- 패치: `admin-login-email.patch`(59줄).

## 검증
- `tsc --noEmit` 통과, 관련 시험 3파일 31개 통과. 로그인 화면 확인은 배포 뒤.

## 배포
- 미배포. 운영 빌드 1회 필요(주인님 비용 승인 + Master 순번). 폴더 `D:/PDS/_tmp/REF-EDWARD-PRIVACY-P1-CAND-20261215/web`, 프로젝트 `edward-parts-demo`, 되돌릴 판 `dpl_2Xzgh88zpsqKrAY9TpUAQsmoeNTh`.
- 확인: 관리자 로그인 → 왼쪽 아래 「로그인: (본인 로그인 메일)」, 375 폭 가로 넘침 없음.

## 배포 결과 (2026-12-18, 주인님 직접 지시 「에드워드 지금 배포 진행해」)
- 격리 저장소에 버전 커밋 e37ddf8(`APP_VERSION` v1.03) → `git archive` 사본 `D:/PDS/_tmp/REF-EDWARD-DEPLOY-e37ddf8-20261218/web`(1,063개), 연결 `edward-parts-demo` 확인.
- 팀 진행·대기 0 확인 → `vercel deploy --prod --yes` 1회 → `dpl_26j6ibqfZQ1BuVwm1Msc9HpapJbg` READY, edward-demo.buylife.xyz가 이 판을 가리킴. 빌드 1회.
- 확인: 비로그인 `/`·`/admin` 303(메인 로그인), `robots.txt`·`ai.txt` 200, 서버 오류 0. ego(시험 계정)에서 관리자 왼쪽 아래 「로그인:」이 메일 형식, 「님」 없음, 메뉴 v1.03.
- 되돌릴 때: `vercel promote dpl_2Xzgh88zpsqKrAY9TpUAQsmoeNTh --scope buylife --yes`.
- 남은 일: DB `programs.version`(edward-parts-demo) v1.02 → v1.03 한 줄은 별도 DB 승인.

## DB 버전 (2026-12-18, 주인님 직접 지시 「에드워드 DB 버전 v1.03 진행해」)
- 운영 ref esgxyikcnnvmlhygjkth `programs`(slug `edward-parts-demo`) version v1.02 → v1.03, 07:42:28Z, 1행. 다시 읽어 v1.03 확인. 되돌릴 때: 같은 행을 v1.02로.
