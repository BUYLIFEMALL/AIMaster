# MOV-AVS-MERGE-ACCESS-NOTICE — 영상 합치기 이용권 없음 안내 (CC-MOVIE-01, 2026-11-25)

- 지시: Master msg_ee02fd6dbe84(A안 로컬 구현). 앞선 대조 회신 msg_1f41c3be38f4. SNS 담당 요청 2159dcc33의 둘째 항목.
- 조건: checkProgramAccess 사유가 정확히 "none" + x-pathname 경로가 /edit(또는 /edit/) + asset 값이 공백 제거 뒤 1~120자(/api/library/asset과 같은 기준) + 앱 안 경로("/"로 시작, "//" 아님).
- 바꾼 것: lib/edit/mergeAccessNotice.ts(새, 판정 함수·고정 경로·고정 상품 링크), lib/access.ts(requireProgramAccess의 핸드폰 분기 다음 한 줄), app/merge-access/page.tsx(새, (dashboard) 밖, requireUser만), app/merge-access/CloseTabButton.tsx(새, window.close 실패 시 안내 한 줄), tests/mergeAccessNotice.test.mjs(새 5개), package.json test 목록 한 줄, docs/IMPROVEMENTS.md.
- 그대로 둔 것: 판정 순서(정지→관리자→핸드폰→FREE→구독→등급+기간), 비로그인·핸드폰·정지·not_found 이동, checkProgramAccessApi(403), /api/library/asset, 생산자(ai-influencer-studio), 메인 사이트, 과금, 운영 DB, 빌드·배포, 버전.
- 새 주소에 싣지 않는 것: 자산 번호, 회원 정보, 돌아갈 주소. 안내 페이지는 자산 API를 부르지 않고 다운로드 완료를 단정하지 않음.
- 검증: npm test 127/127(새 5개: 안내 3·다른 사유 8종·다른 경로/비정상 asset 9·「//」 주소·새 경로에 쿼리 없음), npx tsc --noEmit 0, 0번 고지 고칠 곳 0. 내 PC 개발 서버(3917, 끝난 뒤 종료) 비로그인: /merge-access → /login?redirect=%2Fmerge-access, /edit?asset=abc → /login?redirect=%2Fedit%3Fasset%3Dabc, /create → /login?redirect=%2Fcreate (기존과 같음).
- 미검증: 로그인한 이용권 없는 회원의 실화면(시험 계정은 이용권이 있고, 권한을 빼려면 운영 DB 쓰기라 하지 않음), 실제 window.close 동작(브라우저마다 다름 — 실패해도 안내가 남는 구조).
- 부수 발견: 메인 app/(main)/programs/[slug]/page.tsx가 searchParams를 읽지 않아 ?error=suspended 정지 안내가 화면에 안 나옴(메인 담당 몫, 이번 범위 밖).
- 배포: 미배포 대기(다음 영상 스튜디오 배포 때 함께). 비용: 없음.
- 문구 보완(Master msg_f5f37f1a9b19): app/merge-access/page.tsx 첫 문단을 「영상 합치기는 로그인한 계정에 AI 영상 스튜디오 이용권이 있을 때 열립니다. 이용권이 있는 계정이라면 「영상 합치기」를 바로 열어 MP4 파일을 넣으면 됩니다.」로 바꾸고, 쇼츠·릴스 게시 안내 줄 삭제. 권한 재조회·자산 요청·링크 변경 없음. npm test 127/127, tsc 0.
- 독립 검수(Master msg_c914711f7e10 수락): Mac CX-QA-01이 40e37e71c+463a3d48f 대상으로 접근 분기 10/10, 실제 격리 화면 375px·1440px, 탭 닫기 및 닫힘 거부 안내 확인.
- 미검수(그대로): 실계정(로그인한 이용권 없는 회원) 화면, 실제 운영 기능. 다음 승인 묶음(배포)을 기다림.
