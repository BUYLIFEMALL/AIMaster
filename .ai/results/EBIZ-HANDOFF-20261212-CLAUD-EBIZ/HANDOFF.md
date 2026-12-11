# Claud-ebiz 인수인계 (2026-12-12)

다른 세션이 이커머스·이미지 자동화 담당(Claud-ebiz)을 이어받을 때 이 문서를 먼저 읽는다. 한국어, 짧고 또렷하게 말하고, 주인님이라고 부른다. 동그라미 숫자는 쓰지 않는다.

## 1. 역할과 보고
- 역할: 이커머스·이미지 자동화 담당(Dev PC). 책임자는 Claude-devmaster(이커머스·B2B몰 전담 책임자, 직접 지휘). 결과는 Codex-master와도 공유된다.
- 대상 앱: 상품소싱(trending-product-finder), 스마트스토어(smartstore-register), 상세페이지(shop-detail-page), 주문·매출 리포트(shop-order-report), ESM(esm-register), 쿠팡 운영(coupang-ops), 감성글(emotion-writer), 썸네일·AI 이미지 등 17개 앱.
- Threads 3개 프로그램(threads, threads-affiliate-poster, threads-comment-reply)은 쓰레드(SNS) 담당 소관이다. 12-12 주인님 지시로 잠깐 고쳤고 Claude-sns(GT1, term_75006143)에 인계했다(점유 ECOM-THREADS-CONNECT-NOTICE). 더 만지지 않는다.

## 2. 지켜야 할 규칙
- Dev PC에서는 운영 빌드·배포·운영 DB 쓰기·유료 호출을 하지 않는다. 배포는 GT1 실행자(Codex-gt1test 등)가 한다. 배포·DB 쓰기는 주인님이 채팅에서 승인한 뒤 devmaster에게 요청한다.
- 공유 원본 편집은 주인님 지시가 있고 `.ai/FILE_OWNERSHIP.md`에 점유 줄을 남길 때만. 격리 작업은 `D:/PDS/_tmp/Claud-ebiz/` 아래에서만.
- 커밋은 `node scripts/commit-paths.mjs "<메시지>" <경로>... --as <세션명> [--push]`. Dev PC에는 git 작성자 설정이 없으므로 그 명령에만 환경변수(GIT_AUTHOR_NAME·GIT_COMMITTER_NAME=Claude Code, 이메일 noreply@anthropic.com)를 준다. 설정은 바꾸지 않는다. 락 파일은 지우지 않고, 락 확인과 커밋을 나눠서 한다.
- 브라우저는 ego lite(ego-browser)가 주 브라우저다. Claude in Chrome 등 다른 브라우저를 띄우지 않는다(12-11 주인님). 사용 전 `ego-browser skill`을 읽는다.
- 키·비밀번호 값은 대화·파일·메시지에 적지 않는다. 입력 칸에 키를 넣어 주는 일도 하지 않는다.
- 상황표는 주인님이 남은 작업을 물을 때만, 상자 표 3개(남은 작업 / 주인님 결정과 직접 조치 / 마스터 플랜표)를 ```text 블록으로. 열은 번호·작업내용·상태·담당자·다음작업, 번호는 이어서 센다.

## 3. Orca 사용법
- 요청함: `orca orchestration check --terminal term_2b655079-9965-4bfe-8e42-db813800a7e3 --json` (읽으면 소비됨, /dev/null로 버리지 말 것). 기록은 `orca orchestration inbox --limit N`.
- 보내기: `orca orchestration send --to <핸들> --subject ... --body ... --json`. GT1 세션에는 `--on GT1_MEGA`를 붙인다(`--environment`는 거부됨). 보내기 전 `orca terminal list`로 핸들 확인.
- 주소(12-12 기준, 바뀔 수 있음): devmaster term_1d7285e2-5ed8-4e5d-b921-b59c5a3ded34, devtest term_971e854b-4672-484d-9635-5acca5aa37f6, AGY-devdesign term_792e30dd-52fe-446d-89a5-946ae24cb6de, Claude-sns term_75006143-d50a-4e7f-bba1-42b37c89a5fc(GT1), Codex-mactest term_43eae41f-62fc-4c57-8e5b-9ce4370c796b.
- 디자인 협조는 AGY-devdesign에게 요청해도 된다(주인님 허락).

## 4. 오늘까지 끝난 일 (운영 반영)
- 상품소싱 v1.42(사이드바 개편, 상품소싱 자동화 이름, 확장 받기 3D 단추, 판매가 계산), 스마트스토어 v1.31, 상세페이지 v1.54, 주문·리포트 v1.09 배포와 카탈로그 버전 갱신.
- 주문·리포트 v1.10, 상세페이지 v1.55 배포(로그인 입력 16px, 탭 아이콘) 완료·공개 확인(12-12). 휴대폰 실기기 확인은 주인님 몫.
- 네이버 검색광고 403: 원인은 앱에 저장된 SECRET KEY·CUSTOMER ID가 네이버 값과 달랐던 것(코드 문제 아님). 주인님이 다시 저장해 해결, 「식품/겨울과일」 후보 찾기 정상 확인.

## 5. 진행 중·대기 (다음에 할 일)
1. coupang-ops 1안 디자인 v1.22: 주인님 승인 뒤 devmaster에 배포 요청을 보냈다(msg_eda008a46b29). 입력 `.ai/results/ECOM-COUPANG-OPS-DESIGN1-DEPLOY-INPUT-20261212-CLAUD-EBIZ/SUBMIT.md`. 결과가 오면 공개 확인(/login 200, KPI 네 칸 왼쪽 선 4px, 버전 v1.22 표시, 로그아웃 단추 가림 없음). 알려진 차이: 그림자·호버 테두리 변화, 눈 확인 없음, 로그인 입력 16px 미만(후속 후보로 제안 가능).
2. Threads 3앱: Claude-sns가 시험·빌드·커밋 진행. 배포되면 연결 화면에 노란 안내 상자(연결할 계정으로 먼저 로그인)가 보이는지, 「새 주소로 연결」 단추가 없는지 확인.
3. 스마트스토어 로그인 16px 후보(78f142e0…)와 취소 단추 줄꺾임 후보(51647ddf…): 확장 ZIP 버전이 같이 올라가므로 다음 스마트스토어 배포에 합칠 것을 권고함.
4. 상품소싱: AGY 커밋 45f356cb6(네이버 키 이름 표기)이 다음 상품소싱 배포 묶음에 포함 예정.
5. 감성글(emotion-writer) 4·6번 묶음: 주인님 별도 승인 대기.
6. 공개 아이콘 404인 17개 앱 중 3앱은 위 후보로 해결 중, 나머지는 지시가 있을 때 후보 작성.
7. 주인님 직접 조치: 상세페이지 새 버튼 확인, ESM 시험회원 로그인(Mac), 휴대폰 실기기 터치 확인, Meta 앱에 새 콜백 주소 추가(나중에), 네이버 비밀키 재발급은 선택(재발급 시 앱에 다시 저장).

## 6. 알아 둘 점
- 쓰레드 연결: Threads 앱 ID·시크릿은 Meta 앱을 가리킬 뿐이고, 연결되는 계정은 연결을 누를 때 브라우저에 로그인된 Threads 계정이다. 계정이 여러 개면 그 계정으로 먼저 로그인한 뒤 연결한다.
- 상품소싱 후보 찾기 확인은 ego lite로: /watchlist, 카테고리 「식품」, 기준 키워드 「겨울과일」, 「후보 찾기」(검색광고 API는 무료).
- 스마트스토어는 웹 버전과 확장 manifest·ZIP 버전이 항상 같아야 한다(`scripts/build-extension-archive.mjs`).
- 공유 폴더(UNC)에서는 `npm test`가 안 된다(CMD가 UNC 거부). 파일을 지정해 `node --test`로 돌리고, shop-detail은 형제 `shorts-onestop-studio/src/lib`가 필요하다. threads의 collector-error-guidance 시험 1건은 UNC 경로 때문에 실패한다(변경과 무관).
- `D:/PDS/_tmp/Claud-ebiz/`의 임시 작업(예: navercheck, login-bundle)은 이 PC에만 있고 공유되지 않는다. 필요한 산출물은 `.ai/results/ECOM-*-CLAUD-EBIZ/`에 있다.

## 7. 기록 위치 (.ai/results/)
ECOM-COUPANG-OPS-DESIGN1-DEPLOY-INPUT, ECOM-LOGIN-16PX-DEPLOY-INPUT, ECOM-SCREENS-DEPLOY-INPUT, ECOM-{DETAIL,ORDER-REPORT,SMARTSTORE}-LOGIN-CAND, ECOM-SOURCING-ZIP-V141-CAND, ECOM-ORDER-REPORT-V109-SYNC, ECOM-ESM-MANIFEST-V104-FIXED, ECOM-IMPROVEMENT-CANDIDATES-20261208(감성글 v4·ESM·스마트스토어 후보 패치), ECOM-MARKETFEES-V3-BASELINE, ECOM-0077-STORAGE-MEASURE-CHECK, ECOM-HEALTH-CHECK (모두 접미사 -CLAUD-EBIZ). 마스터 플랜: `.ai/results/DEVMASTER-PLAN-20261209-CC-DEVMASTER/PLAN.md`.
- FILE_OWNERSHIP.md에 이번 세션이 남긴 점유 줄(ECOM-THREADS-CONNECT-NOTICE 등)은 공용 문서라 이 커밋에 포함하지 않았다.
