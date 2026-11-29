# B2B E12 — 운영 v1.18 기준 앱 전용 격리 후보와 독립 QA 계획 (CC-B2B-FRONT-IT12-01, Claude-IT12-b2bfront)

- 배정: Master msg_7defd3d96877 (수락 msg_bede0d0c152e). 앞 보고: msg_aa64831615a7(배포 전제).
- 격리 사본: `D:/PDS/_tmp/B2B-IT12-E12-RELEASE-CANDIDATE`(IT12 로컬, 주인 IT12-b2bfront). 출처 사본 `D:/PDS/_tmp/B2B-IT12-0118-PRODUCTION-APP-CANDIDATE`(IT12-b2bbackend)는 읽기만 했다.
- 하지 않은 것: 버전 올리기·계정·DB/API/네트워크·브라우저·공유 브랜치/색인·설치·tsc·빌드·시험 실행·push·배포. 공유 저장소 쓰기는 이 문서 하나뿐이고, stage/commit은 하지 않았다.

## 1. 매니페스트(보존할 지문)

| 항목 | 값 |
|---|---|
| 기준 트리(운영 v1.18 재구성) | `d35ad4b1696902d22902cd4d8f59b6a2afc42fa1`, 741파일 |
| 후보 트리(기준 + E12 11경로, 버전 줄 v1.18 그대로) | `1feb64ee62b782bd4660321197646c0771a365b5`, 750파일 |
| 차이 | 11 files, +1624/−4 |
| 패치 `e12-11paths.patch` | sha256 `05ea510e7ea7473e07651db44b5fcc0cf6b777fbe9cb8ab27c9c042263d4d011`, 1735줄, 기준에 `git apply --check` 통과(종료코드 0) |
| `MANIFEST.json`, `README.md`, 패치 | 사본의 `SHA256SUMS.txt`로 3/3 OK |
| 재확인 | 두 트리를 폴더로 풀어 놓은 뒤 지문을 다시 계산해도 같다. 11파일 모두 LF이고, candidate blob은 저장소 HEAD blob과 같다 |

| # | 경로 | 구분 | 기준 blob | 후보 blob | 줄 |
|---|---|---|---|---|---|
| 1 | `src/app/hq/templates/actions.ts` | 추가 | — | 50f87f7d1704de7331a5a4bf7224ba16df0cb217 | 140 |
| 2 | `src/app/hq/templates/hq-templates-admin.tsx` | 추가 | — | 0c1a8f7cc42f1531b94a5e2260468b3ec238cc80 | 257 |
| 3 | `src/app/hq/templates/page.tsx` | 추가 | — | e6f36554a3861b34c725eba95b5c3b1b79252933 | 53 |
| 4 | `src/app/s/[store]/admin/design/templates/hq-recommended.tsx` | 추가 | — | 602d7541680177309a26190cbf8262becc5f57fe | 59 |
| 5 | `src/lib/builder/hq-admin-rules.ts` | 추가 | — | 1e1116b2f827d800173b1ea57002c292aa5e4d0e | 409 |
| 6 | `src/lib/builder/hq-store.ts` | 추가 | — | 2f7d4253cddbb6060f1db8f1085ab81e87a99924 | 79 |
| 7 | `src/lib/builder/hq-open.ts` | 추가 | — | 78435834fe8205186fc264ef1d6d5468455ce388 | 94 |
| 8 | `src/lib/builder/hq-templates.ts` | 추가 | — | d528dab6918fc605582df83801b9b8237f2e5a2a | 330 |
| 9 | `src/lib/builder/hq-gallery.ts` | 추가 | — | 7c855edc31382fc0b7eec1c6cd681cb7d93b2f47 | 157 |
| 10 | `src/app/s/[store]/admin/design/page.tsx` | 변경 | 7cae19718cee1d2a070c8b16ec318b0a48b6a0a3 | a67166b5766f6be5ed50ff91fd05902b2de4836c | 116 |
| 11 | `src/app/s/[store]/admin/design/templates/page.tsx` | 변경 | bbd79017416b6bac06db881afba0e00519636725 | 8384eb7aa3b391f41be2caf2aa19532e5ec732a1 | 58 |

- 경로별 LF sha256은 사본의 `MANIFEST.json`에 있다.
- 참고 자료(배포 입력 아님): 0083 SQL(blob 02edab45…, 운영 적용 20261129065806), 시험 5개(hq-templates, hq-gallery, hq-admin-rules, hq-templates-sql, hq-open). 검수자가 필요할 때만 검수 사본에 넣고, 그 경우 「검수 사본 지문」을 따로 남긴다. 후보 트리 지문은 바꾸지 않는다.

## 2. 빠진 배포 증거(별도 보고)

1. **Vercel 업로드 바이트 대조:** 운영 v1.18(`dpl_54qyBQfPaG5ZQAs8ShBhPPhXJ6kw`)의 실제 업로드 파일 목록이나 해시가 저장소·결과 폴더에 없다. d35ad4b1은 배포 기록의 트리 앞자리와 맞을 뿐이고, 실제 업로드와의 동일성은 아직 확인하지 않았다. 필요한 것은 배포 때의 업로드 목록이나 파일 해시이고, 담당은 Master다.
2. **기준 사본의 보존:** base는 IT12-b2bbackend의 사본에서 만들었다. 그 사본을 지워도 이 폴더의 `base/`와 RECIPE 레시피로 다시 만들 수 있다. 다만 원 사본 주인에게 보존을 알려 두는 것이 좋다.
3. **v1.18 판 version.ts blob(2f45d271):** 저장소에 없다. 저장소 HEAD는 아직 v1.17이다. 배포 기록 커밋이 없다는 뜻이고, 판 기록 정리는 Master 몫이다.

## 3. 독립 QA 계획(관리·갤러리 경로)

공통 조건
- 검수자 자신의 격리 사본(예: `D:/PDS/_tmp/<QA작업명>`)에 이 폴더의 `candidate/`를 복사한다. 의존성은 공유 `mall-builder`의 node_modules를 junction 없이 복사하거나, 승인된 방식으로 준비한다(설치는 별도 승인).
- 시작할 때 candidate 트리가 `1feb64ee…`인지 다시 계산한다. 참고 시험을 넣었다면 검수 사본 지문을 따로 기록한다.
- 실제 계정·DB·API·네트워크·배포는 쓰지 않는다. Supabase는 합성 대역(rpc와 from을 기록하는 가짜 client)으로 바꾼다.
- 판정 근거로 남길 것: 명령, 통과 수, 로그 sha256.

### Q0. 기준 동등성(먼저)
1. 차이 범위: `git diff --stat d35ad4b1 1feb64ee`가 정확히 11경로여야 한다. 다른 경로가 보이면 멈춘다.
2. 타입 검사: candidate에서 `tsc --noEmit` 0. base에서도 같은 명령으로 돌려 기준선을 남긴다. base가 이미 실패하면 실패 목록이 같아야 한다.
3. 기존 시험: base에 있던 시험 전체를 base와 candidate에서 각각 돌린다. 통과 수가 같아야 한다(E12가 기존 경로를 깨지 않았는지 확인).
4. 참고 시험 5개를 candidate(+ 0083 SQL 참고 파일)에서 돌린다. 이 시험들은 base의 `LAYOUTS` 전부로 앱·DB 구조 검사를 한다(hq-admin-rules 451~455행). HEAD 기준 결과(5차 포함)와 달리 v1.18 레이아웃 세트로는 처음 돌리는 것이다.

### Q1. 관리 경로(`/hq/templates`, 01edc0636). 지금까지 작성자 시험 78/78뿐이라 가장 중요하다
| # | 확인 | 기대 |
|---|---|---|
| M1 | page: 로그인 없음 | `requireUser("/hq/templates")`가 로그인으로 보냄 |
| M2 | page: `mall_builder_is_hq_admin`이 false, 오류, 또는 함수 없음 | `notFound()`(404). 표 읽기(from) 0회 |
| M3 | page: 관리자 | `listHqTemplates`(from 1회)와 `getMyStores`. items에 hasChecklist(`checklistMatches`), otherPublished, problems(`verifyHqDesign`) |
| M4 | actions 7개 공통: 관리자 아님 | 오류를 돌려주고 쓰기 RPC 0회(rpc 기록으로 확인) |
| M5 | capture: 내 몰이 아님, 원본 읽기 실패, 기록 없음, 게시본과 다름 | 저장 RPC 0회 |
| M6 | capture 정상 | `mall_builder_hq_template_save` 인자 6개 이름·값. design에 몰 그림·상품·이름·연락처·footer.show_bank가 없음. 타임세일 ends_at은 빈칸, 일수만 |
| M7 | saveMeta: draft가 아님, 메타 잘못됨 | RPC 0회 |
| M8 | newVersion | design·timesale_days·source_store_id를 그대로 넘기고 p_id는 null |
| M9 | 상태 전환: id 형식이 틀림, 반려 사유 0자·201자, 점검표 4/5, revision이 0·1.5·문자 | 각각 RPC 0회 |
| M10 | 상태 전환 정상 | 함수 이름과 인자 이름(p_id, p_reason, p_checklist, p_revision)이 0083 서명과 같음 |
| M11 | 화면 단추(hq-templates-admin) | `actionsFor` 기준: draft는 save·submit, review는 reject·publish, published는 withdraw·newVersion, withdrawn은 republish(hasChecklist이고 otherPublished가 아닐 때만)·newVersion. 자동 검사 problems가 있으면 submit·publish 비활성. 점검표 5개가 다 돼야 publish 활성 |
| M12 | 오류 문구 | DB 예외 message가 화면 안내에 그대로 보이고, 화면이 멈추지 않음 |
| M13 | 375·1280 합성 렌더 | 넘침 없음(실제 브라우저 대신 합성 렌더. 실제 화면은 배포 뒤 A단계) |

### Q2. 갤러리·편집기 경로(76a89ffaa + hq-gallery·hq-open)
| # | 확인 | 기대 |
|---|---|---|
| G1 | 갤러리: 직원 아님 | `<NoPermission />`. RPC 0회 |
| G2 | 갤러리: RPC error, throw, 배열 아님, [] | 본사 칸 없음(HqRecommended null). 기존 갤러리 출력이 base와 같음(레이아웃 수는 base `LAYOUTS.length`로 판정. 「39종」 고정 문구로 판정하지 않음) |
| G3 | 갤러리: 유효한 공개 행 | 「🏢 본사 추천」 칸, 카드 href `?template=hq-<key>`. 색 고르기를 끈 카드는 색 인자 없음 |
| G4 | 갤러리: 잘못된 행(id가 UUID 아님, 등록표 id와 겹침, design 오염, show_bank, timesaleDays 오류, status가 published 아님) | 해당 카드 없음 |
| G5 | **회귀(앞선 QA 반례 2건)** | 최신 판 기간 0, 최신 판 footer.show_bank 오염 → 목록과 클릭이 같은 판을 고른다(QA-R2와 같은 결과) |
| G6 | 편집기 `?template=hq-<key>` 정상 | 보라색 미리보기. 바닥글 계좌 표시는 이 몰의 initialFrame 값. 타임세일 끝 = now + 일수. 색 고르기 off면 원본 색 |
| G7 | 편집기: unavailable, none, invalid | 각각 노란 안내 문구(HQ_OPEN_MESSAGE 3종)와 「템플릿 고르기로」. 기존 초안이 열림 |
| G8 | 편집기 `?template=hq-BAD!`, 등록표 id | 본사 분기 없음. 등록표 미리보기는 base와 같은 출력 |
| G9 | RPC 호출 수 | 갤러리 1회. 편집기는 hq일 때만 1회, 아니면 0회 |

### 판정과 중지 조건
- 통과 기준: Q0 1~4, Q1 전부, Q2 전부.
- 즉시 멈추고 보고할 때
  - 11경로 밖의 차이
  - base 대비 기존 시험의 통과 수가 달라짐
  - 관리자가 아닌데 쓰기 RPC가 1회라도 불림
  - 본사 카드나 미리보기에 원본 몰 자료가 보임
- 결과는 Master에게 제출하고, 공식 판정은 Master가 한다. 통과하면 다음 단계(판 번호 결정 → 승인 빌드 1회 → 배포 승인 → READINESS A)는 Master와 주인님이 정한다.

## 4. 현재 상태

- 후보: ready_review. 지문 두 개(d35ad4b1, 1feb64ee)와 패치 sha 05ea510e를 고정한다. 후보를 바꿀 일이 생기면 새 폴더와 새 지문으로 만든다.
- 다른 IT12 격리 사본 13개와 이번 사본 1개는 보존 중이다. 정리 지시가 오면 내 사본만 지운다.
