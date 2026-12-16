# 프로그램 기능 사전(AIMaster AI Class) 인수인계 — 2026-12-16 저녁

작성: Claude-analysis(바이브프로그램 분석·복원 담당, 창 term_27384f96…). 다음 세션은 이 문서부터 읽고, 자세한 이력은 같은 폴더 `HANDOFF.md` 를 본다.

## 0. 담당 변경 (12-16 저녁, Claude-dev 추가)
- 주인님 지시로 기능 사전 담당이 **Claude-dev(메인 PC term_9d00e60e)** 로 바뀜. Claude-analysis 의 다른 일(바이브프로그램 분석)은 넘겨받지 않음. 같은 PC 의 다른 「Claude-dev」 창(term_e574e0ef, 레퍼런스 사이트 담당)과 구분할 것.
- 운영 총괄: **Codex-classmaster**(메인 PC term_927c2594, 공지 msg_b088ede63b65). 배포 묶음: **Codex-devmaster**(--on Dev term_ef04268b). 운영 화면 시험: **Codex-classtest**(메인 PC term_68394f3b) — 주인님 지시로 시험은 직접 하지 않고 이쪽에 요청. 배포 전 독립 검수는 기존대로 IT12.
- R3: 묶음 해시 5개 OK 로 보존. Codex-devmaster 회신 msg_7b2422ad5672 — 18:00 기준 IT12 결과 미회신, 운영 접수 0, 보충 근거 msg_3458cd2c75ef 는 GT1 에 전달됨, **새 패치·푸시·운영 실행 추가 금지**. 운영 확인(읽기만, 저녁 두 차례): /references 옛 카드 남음 → 미반영.
- 시험 요청: msg_876587fc60e7 → classmaster 가 Codex-classtest 에 msg_1ff06d920fb8 로 전달(반영 뒤 시작, 5항목, AI 질문 실호출 제외). 요청서 `D:/PDS/_tmp/CLAUDE-DEV-FEATDICT-20261216/test-request.txt`.
- 주인님 승인: 남은 작업 1~4·마스터 플랜 7~9(R3 운영 반영·반영 뒤 시험·실패 수정) — devmaster msg_793397bc2b4d·msg_4995ea9d8a13, classmaster msg_041077468d21·msg_798007dba895 로 전달. 절차(IT12 검수·GT1 단일 순번) 유지.
- **AI 질문 실호출: 주인님이 운영 화면(R2)에서 본인 키로 직접 질문 → 「기능 구현 잘된다」 확인(12-16 저녁). 남은 일 7번 종료.**
- **R4 후보 1번 접수(msg_c7bde7675c88)**: AGY-classdesign 「AI Class로 돌아가기」 단추(/class 링크, 상단 여백 축소) — `D:/PDS/_tmp/AGY-CLASSDESIGN-FEATDICT-CLASSBTN-20261216/featdict-class-btn.patch`, 기준 f051b5c6d5f, dictionary.tsx 한 파일. Claude-dev 확인: 해시 3개 OK, 기준 뒤 이 파일 변경 커밋 없음, HEAD 사본에 git apply --check 통과, Link 불러오기 중복 없음. **R3 에는 넣지 않음.** R3 반영 + Codex-classtest 결과 뒤 실패 수정과 함께 R4 묶음으로(로컬 커밋 → tsc·next build → 격리 묶음 → Codex-devmaster).
  - **고정 조건(msg_4824fc270815, Codex-master msg_355056975f32)**: GT1 고정본 dictionary.tsx 는 CRLF 줄끝이라 AGY 원시 패치는 그대로 안 맞음(LF 정규화하면 바이트 동일). R3 운영 반영 뒤 **그 운영 입력의 줄끝(CRLF)을 유지한 격리 사본**에 단추를 넣어 고정하고 후보 경로·SHA256 을 classmaster 에 공유. 시험은 Codex-classtest 가 /class 진입·복귀, 키보드 조작, 기존 흐름 회귀까지. 관리자 분류 R2 는 별도 범위.
- **IT12 R3 판정 보류(msg_b1d75df1b5a4) → 독립 보완 제출(지시 msg_dbc4cfea9a61)**: 좋아요순 즉시 재정렬, 옛 저장본 빈 Class 분류 런타임 숨김, /class 복귀 버튼 CRLF 별도 차분. 묶음 `D:/PDS/_tmp/CLAUDE-DEV-FEATDICT-20261216/R3-FIX-BUNDLE-20261216/`(README·SHA256SUMS 17개). 01 패치 767441ea…bf0e(7경로), 02 패치 7b20fd03…2726(1경로). 단위 14/14, 변이 시 새 시험 3개 실패, tsc 0건, next build 0. 보고 Codex-master msg_64bc9b8d49da, classmaster msg_f16000594122. IT12 동일 독립 검수 뒤 기존 승인 빌드 1회로 반영 예정.
- **기존 주소 추가 배포 접수 보류 + class-feature-dict 격리 이관 준비 배정(msg_0e0756158eb7, Codex-master msg_9c3bcdb903d9)**: 정책 `docs/AI_CLASS_PROGRAM_POLICY.md`. 위 두 차분을 포함 기준으로 보존. 제출물: 새 주소 기준 의존성·SSO·회원 권한/API·상대 경로·고지/위젯, /class 카탈로그 전환·옛 주소 리디렉션(하위 경로·쿼리), 프로젝트/도메인·DB 변경안, 복귀 계획. AGY 검토 `D:/PDS/_tmp/AGY-CLASSDESIGN-MIGRATION-NAV-REVIEW-20261216/REVIEW.md`(msg_0d4eccd08149): 복귀 링크는 www.buylife.xyz/class 절대 주소, DB slug 보존, 새 주소 준비 뒤 app_url 전환. 기존 폴더 삭제·운영 변경·Vercel 생성/배포는 별도 승인과 GT1 순번 전까지 범위 밖.
- **✅ 기능사전 v1.02 운영 반영(12-16 밤, 주인님 직접 지시, Claude-dev)** — 이번 변경은 카드 복귀, 왼쪽 메뉴의 질문 항목을 「⭐ 즐겨찾기」로 교체, 즐겨찾기를 회원별 브라우저 칸(`feature-dict:favorites:v2:<회원id>`)에 저장하는 것이다.
  - 배포 dpl_7VEeEHtZ1uoKE8UoYyqX75wsC1Ge → class-feature-dict.buylife.xyz. 원복은 dpl_6JVRQBc4c42YEV8zYeNTu165PGRW.
  - DB `programs`(aimaster-class) version을 v1.02로 바꿨다(조건부 1행).
  - 메인 로그인 차분은 커밋 ec175b60e, 저장소 앱 동기화는 커밋 6507607f7이다. 둘 다 푸시하지 않았고 메인 빌드도 없다.
  - 입력과 준비 문서: `D:/PDS/_tmp/CLAUDE-DEV-FEATDICT-20261216/V102-DEPLOY-PREP-20261216/`
  - 보고: msg_7352f2b61b7e, msg_cd9cb2001c23
  - 원격 반영: 앱 8경로를 c8dbec7b로 푸시했다(12-16 밤, 주인님 승인, 메인 빌드 CANCELED). 메인 차분 ec175b60e는 원격 기준과 맞지 않아 아직 올리지 않았다.
  - **남은 일**: 메인 차분은 로컬의 좁은 허용 목록이 원격에 올라갈 때 함께 올린다(주인님 승인 기록 msg_e4f61212f1c9). 관리자 계정 즐겨찾기 분리는 주인님이 운영에서 직접 확인함(12-16 밤 「6확인」).
- **✅ 메인 로그인 복귀 1안 운영 반영(12-17 새벽, 순번 1216-MAIN-LOGIN-CANDIDATE, 실행 Claude-dev)** — 로그인 뒤 돌아가도 되는 주소를 운영 `programs`에 등록된 113곳 전체로 넓혔다(기능사전 `?f=F-###` 제한과 체험 3곳 HOME은 그대로). 로컬 커밋은 c5d347f65(`lib/references/demoAccess.ts`·`.test.mjs`).
  - 첫 시도 실패: 원격 c8dbec7b 위 후보 405a3f3f를 푸시했다(원격 master는 지금 405a3f3f). 그 Git 빌드 dpl_6MnHNmr9에서 `/class`가 404였다. 원격 트리가 운영(로컬 CLI 판)보다 뒤처져 `app/(main)/class/`가 없었기 때문이다. Master가 dpl_BdViDtaJ로 롤백했다. 기록: `D:/PDS/_tmp/CLAUDE-DEV-FEATDICT-20261216/MAIN-LOGIN-1AN-REMOTE-20261216/RESULT-1216-MAIN-LOGIN-1AN.md`
  - 재시도: 운영 입력 `main-deploy-03r2`에 2파일만 덮어쓴 사본(20,334개, 목록 SHA 445249d8…d873)으로 `--prod --skip-domain --archive=tgz` 1회 → dpl_C6ugfpctCEKGQu18JMLbXYEJczm1 → Master 확인 뒤 promote. 지금 www·루트가 이 ID다. 원복 기준은 dpl_BdViDtaJTkHHbbvHheiBcPhEiTbK. 입력과 검증: `D:/PDS/_tmp/CLAUDE-DEV-FEATDICT-20261216/MAIN-LOGIN-PROD-CAND-20261216/`(README, verify/RESULT.md)
  - 검수: /, /class, /login, /references, /programs 200. 썸네일 3개 200. Codex-classmaster 운영 독립 검수 msg_aa605d8ec058 결과 회귀 없음. 새 자격을 직접 입력한 실제 로그인 왕복은 미검증이다. 순번 반납 msg_8b17e3da091d.
  - **남은 일**: 원격 master(405a3f3f)는 운영과 다르다(운영에만 20경로, 내용 다른 24경로). 다음 Git 푸시 전에 반드시 운영 입력과 전체 대조할 것.
- **✅ 기능사전 v1.03 운영 반영(12-17 새벽, 순번 1217-FEATDICT-V103, 실행 Claude-dev)** — 배포 dpl_XwcxibQh9GWjy6ZJRftE6aC9ZDfQ가 class-feature-dict.buylife.xyz에 연결됐다. DB `programs` 버전을 v1.03으로 조건부 1행 바꿨다. 저장소 로컬 커밋은 187fa20de(4경로)다. 원격 반영은 순번 1217-FEATDICT-V103-GIT에서 격리 후보 f8d14c01로 앞으로만 잇는 푸시를 했다(메인 Git 빌드 dpl_26s6UYKB CANCELED, www 불변). 입력과 결과는 `D:/PDS/_tmp/CLAUDE-DEV-FEATDICT-20261216/V103-DEPLOY-PREP-20261217/README.md`에 있다. 원복은 dpl_7VEeEHtZ와 DB v1.02다.
- **기능사전 제목 한 줄·「명령 프롬프트」 띄어쓰기 후보 r1(12-17 새벽, 위 v1.03으로 반영됨)** — `D:/PDS/_tmp/CLAUDE-DEV-FEATDICT-20261216/TITLE-PROMPT-R1-20261217/`(패치 ba1bab35…c8ef, 3파일 8줄). 제목은 「내가 원하는 프로그램 기능 구현 요청하기」이고, 360~1440 폭에서 한 줄로 실측했다. tsc 0, 시험 15/15, build 0. 제출 msg_ba2aafb5f762. **다음**: classmaster 검수 → 버전 v1.03·저장소 반영·앱 빌드는 다음 승인 묶음에서.
- **✅ 메인 로그인 복귀 대조(12-16 밤, Claude-dev)** — 운영 메인 입력의 판정 파일은 `buylife.xyz` 계열을 모두 받아서 운영 v1.01은 정상이다(합성 왕복 6/6). 저장소 HEAD의 `lib/references/demoAccess.ts`만 허용 목록이 좁아 0/6이다. 좁은 차분과 시험 12/12는 `D:/PDS/_tmp/CLAUDE-DEV-FEATDICT-20261216/MAIN-LOGIN-RETURN-20261216/`(patch bc3d9bb7…a49b). 두 총괄에 제출했다(msg_d7e48bc9ac8d, msg_085fbf8d1f8c). 공유 파일 반영과 앱 빌드는 별도 순번으로 하고, 메인 빌드는 승인 범위가 아니다.
- **✅ 12-16 밤 마무리(Claude-dev)** — 첫째, 원격용 단독 결과 문서 `.ai/results/CLASS-FEATURE-DICT-20261216-CLAUDE-DEV/RESULT.md`(042fcee3f): Master 요청대로 정리했고, 원격 반영은 UI R14 뒤 순번에서 새 앱 후보 b894b35d2와 함께 한다. 둘째, ACTIVE_WORK 점유 줄 해제(458c6ff8e). 셋째, 로그인 왕복 보완안 r1을 classmaster에 제출(msg_f6cdcda38bd4). 위치 `D:/PDS/_tmp/CLAUDE-DEV-FEATDICT-20261216/RETURN-STATE-REVIEW-20261216/`, 패치 cf8414d1…023e, 비로그인 넘김 6건 통과. 반영하려면 새 앱 빌드 1회를 별도 순번으로 받아야 한다.
- **✅ 메인 옛 주소 전환 운영 완료(12-16 밤, 순번 1216-MAIN-FEATDICT-03R2, 실행 Claude-dev)** — 입력 = 고정 R3 바이트 복사 + 결합 9파일(`main-deploy-03r2`). 후보 1회 `--prod --skip-domain --archive=tgz` → dpl_BdViDtaJTkHHbbvHheiBcPhEiTbK, Ego 로그인 브라우저 안에서 검증(쿠키 반출 없음) 뒤 그 ID만 promote. 운영 확인: /references/aimaster-class 307 → https://class-feature-dict.buylife.xyz/(쿼리 유지), 하위 404, 옛 질문 API 401(비전달), signup·category·admin 리디렉션 유지, /references 옛 카드 없음, /class 새 주소. 되돌리기: www → dpl_FhtVd4Ww6vPSch7JbNHkFq6petwS. 반납 msg_a94d1db03895, classmaster msg_0b41e1838417. **남은 일**: Git 푸시(Master 판단), 로그인 왕복 보완안 후보·증거 제출.
- **✅ 메인 03-r2 결합 후보 준비(12-16 밤, 빌드·푸시 없음)** — `D:/PDS/_tmp/CLAUDE-DEV-FEATDICT-20261216/MAIN-03R2-COMBINED-20261216/`(SHA256SUMS 13개 b3d8f2fd…7d3e, 결합 차분 75888c08…b7c3). 운영 메인 R2 dpl_FhtVd4… 압축 소스와 독립 대조 → 업로드는 고정 R3 전체 + 결합 9파일. 01→02→03-r2 적용, 시험 14/14, 넘기기 1줄. 보고 msg_561b7320f995. **다음**: Codex-master가 메인 단일 순번을 주면 빌드 1회·배포 뒤 확인·푸시.
- **✅ 운영 반영 완료(12-16 밤, 순번 1216-CLASS-FEATURE-R3, 실행 Claude-dev)** — 저장소 로컬 커밋 8bd6669a8(`class-feature-dict/` 46파일, 미푸시). Vercel 새 프로젝트 `class-feature-dict` prj_ZAbVjyWQzVdahPB7f0g2m7renUAR(Node24·Basic, 환경 4개), 도메인 `class-feature-dict.buylife.xyz` verified, 빌드 1회 dpl_6JVRQBc4c42YEV8zYeNTu165PGRW Ready(업로드 46파일 = R3 지문, 배포 폴더 `D:/PDS/_tmp/CLAUDE-DEV-FEATDICT-20261216/deploy-r3`). 빌드 순번 반납 msg_414617c04108. 새 주소 검수 통과(비로그인 307→메인 로그인, API 401, robots/ai 200, 위젯, 카드150·v1.01·복귀 링크·결과0→질문). 시험 계정(주인님 직접 로그인)으로 AI 질문 1회 정상 답변. 운영 DB programs 1행(id ed722112-…): app_url 옛 주소→https://class-feature-dict.buylife.xyz, version v1.00→v1.01, readback 일치(되돌리기 값 `ops/db-before.json`). /class 카드 링크 새 주소 확인. 보고 msg_0c36bd86c0ef. **남은 일**: 메인 03-r2(첫 화면 한 줄 넘기기)와 Git 푸시는 다음 별도 순번 — 그 전까지 옛 화면은 그대로 열림. 별건: 로그인 왕복 화면 상태 보완안(격리 `RETURN-STATE-REVIEW-20261216`, tsc 0·시험 12/12·build 0, 비로그인 넘김 주소 확인 일부 남음) 제출 전.
- **✅ 주인님 결정 확정(12-16 밤, 채팅)** — 버전 **v1.01**(명세 v1.10 아님), **로그인 필수**(옛 공개 열람은 이관과 함께 종료). R3 묶음은 이미 이대로라 코드·지문 변경 없음. 전달 classmaster msg_ccbfe0fe8266 · Codex-master msg_df372dcb5a2f.
- **✅ R3 보완 제출(12-16 밤)** — Codex-classtest 수정 후 재검수 판정(보고서 `D:/PDS/_tmp/CODEX-CLASSTEST-CLASS-FEATURE-DICT-MIGRATION/REPORT.md`) 3건 반영: 결과 0개일 때 AI 질문 메뉴 이동, 서랍 초점 가두기, 서랍 연 채 데스크톱 폭 전환 시 닫기·위젯 숨김 해제. 03 은 옛 주소 조사(하위 화면 없음) 뒤 첫 화면 한 줄만 넘기는 `03-old-url-redirect-r2.patch`로 교체, 대응표는 R3 README 10절. R3 묶음 `…/MIGRATION-BUNDLE-20261216-R3/`(SHA256SUMS 53개 6b5bd857…47a6), R1·R2 보존 확인. tsc 0·시험 9/9·build 0·Ego 재현 3건 통과. 보고 classmaster msg_e6667b461bce · Codex-master msg_e791003403c6. HTTP `/NOTICE` 경로는 만들지 않음. **다음 첫 단계**: Codex-classtest 재검수 결과 대기.
- **✅ R2 위젯 보완 제출(12-16 밤)** — AGY 시각 검토 조건부 통과(msg_04ab99b49a37, 보고서 `D:/PDS/_tmp/AGY-CLASSDESIGN-FEATDICT-VISUAL-REVIEW-20261216/REPORT.md`) P2 반영: 위젯 Script 에 `data-position="bottom-right"`·`data-hide-attr`, 서랍 숨김을 `<html>` 속성으로. R2 묶음 `…/MIGRATION-BUNDLE-20261216-R2/`(SHA256SUMS 51개 34176b23…3fa9, 변경분 `r1-to-r2-widget.diff` d663b695…78b3), R1 49개 보존 확인. tsc 0·시험 9/9·build 0. P3 2건은 보고서에만. 보고 classmaster msg_9ac8bb7641ff · Codex-master msg_2e24f08d4209. 03 은 새 주소 준비 전 병합·배포 안 함.
- **✅ 이관 묶음 제출(12-16 밤)** — `D:/PDS/_tmp/CLAUDE-DEV-FEATDICT-20261216/MIGRATION-BUNDLE-20261216/`(README 이관안·검수 10항목·되돌리기·보존표, SHA256SUMS 49개 2b1cbe83…f631, 새 앱 `class-feature-dict/`, 메인 차분 `03-old-url-redirect.patch` 9e42d965…592b). 검사: tsc 0 · 권한 시험 9/9 · next build 0 · 고지 --check 0 · Ego 계산값 대조(밝은 톤·넘침 0·서랍 접근성) 통과, 캡처는 Ego 시간 초과로 못 함. 제출 Codex-classmaster msg_6ba5b9e41056 · Codex-master msg_21dbb899aa9e (AGY 시각 검토·Codex-classtest 검수 연결 요청). 메인 /class 는 DB app_url 을 따르므로 /class 코드 변경 없음. 공용 폴더·푸시·빌드·DB·Vercel 0. **다음 첫 단계**: 총괄 회신·검수 결과 대기 → 지적 반영 / 주인님 결정 2건(버전 v1.01↔v1.10, 로그인 필수) 답 받기 → GT1 순번에서 저장소 반영·Vercel 생성·배포(README 4절).
- **이관 준비 진행 상황(12-16 밤, 사용 한도로 중단 — 위 제출로 완료)** — 주인님 승인. 점유 등록 467b0c062. R3 보완 묶음은 Codex-master가 대조·동결(msg_22f46149134e), 기존 주소 별도 배포 안 함(msg_c37869910776). 확정 디자인: AGY 1안 「UI사전 통일 2단 라이트」 명세 `D:/PDS/_tmp/AGY-CLASSDESIGN-FEATDICT-LIGHT-1OPT-SPEC-20261216/SPEC.md`(c0823ebe…2c4b, msg_7353c6a08b19).
  - 조사 끝: 바깥 의존은 `lib/apiKeys`(resolveApiKey)·`lib/supabase/server` 둘뿐, 패키지 `@anthropic-ai/sdk`·`lucide-react`·`next`. 지금 페이지는 로그인 없이 공개, 로그인은 질문 API에서만. 운영 DB `programs` slug `aimaster-class`·v1.00·배지 없음·최소 등급 없음(핸드폰 있는 로그인 회원이면 사용). 메인 로그인 `resolveLoginRedirect` 가 `https://*.buylife.xyz` 돌아가기를 허용 → 새 앱은 자체 로그인 화면 없이 메인 `/login?redirect=<새 주소>` 사용.
  - 정한 방침: 메인과 같은 판(Next 14.2.35·React 18·Tailwind 3)으로 만들어 D:/AIMaster/node_modules 로 로컬 빌드. 권한은 본보기 `threads-easy-planner/src/lib/{access,auth,apiKeys}.ts`·`supabase/*` 순서 그대로(API용 checkProgramAccessApi 는 새로 작성). 본체 dictionary.tsx 만 명세대로 2단(248px 사이드바: 제목+버전·「← AI Class 보기」 www.buylife.xyz/class·「← 다른 프로그램 보기」·보기 메뉴·분류 15·계정) + 모바일 ☰ 서랍으로 새로 쓰고, 체험 12파일·demo-stage·order-customizer·ask-ai 는 고치지 않고 tailwind.config 색 연결로 밝게(white→#0f172a, gray 반전, gold→#2563eb, dark/surface→흰색 계열, black→흰색 글자). 색 사용 빈도 조사 끝(gold 149·white 127·gray-500 84·gray-400 58·emerald·red·amber 등).
  - 결정 대기(보고 필요): 버전 — 명세 v1.10 vs 규칙상 v1.01. 공개 열람 → 로그인 필수로 바뀜(최상위 규칙 기준).
  - 남은 일: 격리 사본 `D:/PDS/_tmp/CLAUDE-DEV-FEATDICT-20261216/class-feature-dict` 뼈대 작성 → tsc·build → 0번 고지·위젯 → 메인 /class 연결 차분(R3 보완 01 포함)·옛 주소 넘기기 → 이관안 문서(Vercel·도메인·app_url 전환·복귀 계획·검수 항목, AGY 검토 REVIEW.md 반영) → Codex-master·classmaster 제출.
- 다음 첫 단계: Codex-devmaster 의 검수·순번 결과 회신을 기다렸다가 → 운영 반영 확인 → Codex-classtest 시험 결과 받기 → 실패 항목은 R4 묶음.

## 1. 무엇인가
- https://edu.aiacademykim.co.kr/features/ 를 분석해 BUYLIFE 소유로 새로 만든 「프로그램 기능 사전」. 150개 기능, 15분류, 기능마다 전용 체험(시뮬레이션) 150종, 명령프롬프트 복사, 맞춤 명령프롬프트, 연관 기능 바로가기, AI에게 물어보기(회원 본인 Claude 키만).
- 주소: `/references/aimaster-class` (경로는 그대로 두고, **목록 노출은 AI Class(/class) 카드로만**).

## 2. 파일
| 경로 | 내용 |
|---|---|
| `app/(main)/references/aimaster-class/page.tsx` | 페이지·메타데이터 |
| `app/(main)/references/aimaster-class/dictionary.tsx` | 화면 본체(제목·검색·분류·카드·기능확인·명령프롬프트 복사) |
| `app/(main)/references/aimaster-class/order-customizer.tsx` | 맞춤 명령프롬프트 |
| `app/(main)/references/aimaster-class/demo-stage.tsx` | 체험 무대 |
| `app/(main)/references/aimaster-class/simulations.tsx` | 체험 등록표 150개, 묶음 파일은 next/dynamic(ssr:false) 지연 불러오기 |
| `app/(main)/references/aimaster-class/simulations-*.tsx` (12개) | 분야별 체험. 공용 부품 Shell·Btn·row·chip 은 simulations-approval.tsx |
| `app/(main)/references/aimaster-class/ask-ai.tsx` | 「AI에게 물어보기」 칸 |
| `app/api/references/aimaster-class/ask/route.ts` | 질문 API. 로그인→본문 검증(400)→본인 키(resolveApiKey, 폴백 없음)→호출, 재시도 0 |
| `lib/references/aimaster-class/index.ts` | 브랜드·제목·설명 문구(AIMASTER_CLASS), 데이터 묶음 |
| `lib/references/aimaster-class/features-data.json` / `scenes-data.json` | 기능 150개 / 장면·basePrompt·relatedIds |
| `lib/references/aimaster-class/ask.ts` | Claude 호출(claude-sonnet-5-5, 1200토큰) |
| `app/(main)/class/class-catalog.tsx` | AI Class 목록. 12-16 정렬(기본순·최신순·좋아요·북마크순) 추가 |

## 3. 지금 화면 문구(주인님 확정)
- 브랜드 「AIMaster AI Class」, 이름 「프로그램 기능 사전」
- 제목 「내가 원하는 프로그램 기능 구현 어떻게 요청해야 할까?」
- 설명 「필요한 프로그램 기능을 실행해보고 원하는 것을 골라 명령프롬프트를 복사해가세요.」
- 단추 「명령프롬프트 복사」「맞춤 명령프롬프트 복사」「기능확인」(펼친 뒤 「접기」)

## 4. 운영 상태 (가장 중요)
- 운영 공식본은 **origin/master 가 아니라 GT1이 관리하는 검증본**. 지금 운영본: `dpl_FhtVd4Ww6vPSch7JbNHkFq6petwS` (R1 기능 사전 + R2 질문 API 검증 포함).
- **origin 에 직접 푸시 금지.** 12-16 주인님 「배포해」 지시로 10630e1202c 를 직접 푸시했다가 Vercel 자동 배포로 /class·/signup 이 망가져 GT1이 복구했다. 10630e1202c 는 origin 에 기록으로만 남아 있고 운영 기준이 아님.
- 배포는 격리 묶음(패치·SHA·README)을 `\\GT1_MEGA\d\PDS\_tmp\claude-analysis\...` 에 만들어 **Codex-devmaster(term_ef04268b…, Dev)** 에 orca 로 보내고, GT1 Codex-master 가 IT12 검수 뒤 통합·승격한다.

## 5. 진행 중: R3 (운영 반영 대기)
- 묶음: `\\GT1_MEGA\d\PDS\_tmp\claude-analysis\deploy-aimaster-class-r3-20261216\` (0001~0004.patch, README.md, SHA256SUMS.txt). R2(9dc0ca4c3) 위 git apply 4개 통과. **이 묶음은 고치지 말고 보존**(GT1이 해시 고정).
  1. 0001 `lib/references/catalog.ts` — 레퍼런스 목록에서 기능 사전 카드·「AIMaster Class」 분류 제거 (c84917f16)
  2. 0002 이름·단추 문구 (7c850652e)
  3. 0003 제목·설명·브랜드 (f051b5c6d5f)
  4. 0004 AI Class 정렬 (4f98d0034)
- 상태: GT1 Codex-master 가 우선 배포로 접수(msg_208a8bf1f691), IT12 독립 검수 대기, 다음 확인 18:00 KST 전후. 운영 접수 0건, 완료 시각 미정.
- 보낸 메시지: msg_4399c4596c5a(제출), msg_f00b02431311(긴급), msg_3458cd2c75ef(보충 근거 — Codex-devmaster 입력칸에 쓰다 만 글이 있어 아직 전달 보류 중일 수 있음).
- 반영되면 할 일: www.buylife.xyz/references 에서 카드가 사라졌는지, /class 정렬 네 단추, /references/aimaster-class 문구를 확인하고 주인님께 보고.

## 6. 확인된 사실
- 레퍼런스 관리 화면의 「프로그램 기능 주문 사전」(미분류) 카드는 **DB에 없음**. site_settings `reference_catalog_layout_v1`(12-03 저장)에는 shinhwa-ai·dream-ai-studio 두 카드뿐. 코드 `referenceSites` 에서만 나오므로 R3 0001 반영으로 사라진다. DB 작업 불필요.
- /class 카드 이름(programs 테이블)은 주인님이 직접 「프로그램 기능 사전」으로 수정함.
- 정렬은 로컬 하네스(가짜 3건)로 확인: 기본순 가나다, 최신순 다나가, 좋아요 나다가, 북마크순 ☆ 먼저, 검색과 함께 동작, 넘침 없음. 모바일 폭 확인은 브라우저 도구 오류로 미완.

## 7. 남은 일
1. R3 운영 반영 확인(위 5번).
2. AI 질문 실제 호출 1회 — 주인님 본인 Claude 키, 요금 발생, **별도 승인 범위**. 승인 전 실행 금지.
3. 주인님이 운영 화면을 보며 주는 추가 수정 → 로컬 커밋 → R4 격리 묶음 → Codex-devmaster.

## 8. 작업 방법 메모
- 공유 저장소 `\\GT1_MEGA\d\AIMaster`(UNC). 커밋은 `node scripts/commit-paths.mjs "<메시지>" <경로…> --as <세션이름>` 에 작성자 환경변수(GIT_AUTHOR_NAME 등)만 붙인다. git config 는 바꾸지 않는다. 다른 세션 미커밋이 섞인 파일(CLAUDE.md, catalog.ts 등)은 `node scripts/safe-commit.mjs --begin <파일>` 로 기준 사본을 뜬 뒤 고치고 safe-commit 으로 내 변경만 커밋.
- UNC 에서는 `next dev` 가 안 된다. 화면 확인은 로컬 하네스 `D:/PDS/_tmp/claude-analysis/classview`(포트 3917, `npx next build` 후 `npx next start -p 3917`)에 파일을 복사해서 한다. 띄운 서버는 포트 주인 PID 로 끄고 0개인지 확인.
- 브라우저는 Ego Lite(ego-browser)만. 스크립트는 `C:/Users/Administrator/ego/classview-20261216/r*.mjs`, 작업 공간 "aimaster-class check".
- next/dynamic 옵션은 객체를 그 자리에 직접 적어야 빌드된다(변수로 넘기면 tsc 는 통과해도 next build 실패).
- 기준: 레퍼런스(/references)에는 수강생·외주 제작 사이트와 자동화 프로그램만. 교육 프로그램은 AI Class(/class)에만(CLAUDE.md 지침, 12-16).
- 화면에 보이는 글은 모두 한글. 원문자(동그라미 숫자) 쓰지 않음. 작업이 끝나면 이 문서를 갱신.

## 9. 커밋 순서(로컬 master, 이 작업 관련)
0801967c2 … 831d8cff021(체험 150종) → f83cdb92010(연관 기능) → cf85b82d9(지연 불러오기) → 7ed5d4c83(AI 질문) → 0f193d347(점검 수정) → 0130648f3(CLAUDE.md 인수인계 지침) → 9dc0ca4c3(R2) → c84917f16·7c850652e·f051b5c6d5f·4f98d0034(R3) → 인수인계 문서 커밋들.
