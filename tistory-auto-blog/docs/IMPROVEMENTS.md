> **⏳ 미배포 대기(2026-11-30, CC-BLOG-01 Claude-subblog, Master msg_8b95921ac2d7·msg_65ee86a48e1a·msg_e67c9b3b5982) — Perplexity 기본 수집을 공식 Agent API로(완료 상태만 통과)**: 운영은 v2.04(옛 Sonar `/chat/completions`). `utils/ai/collector.ts` 기본 분기(설정 없음·`sonar`)를 `POST /v1/agent` 1회로 — `effort: "fast"`, `max_output_tokens` 2000, 회원 본인 키, 자동 재호출 없음(ai-auto-blog `488a40dda`와 같은 요청·출처 규칙). 답변은 명시적 `status: "completed"`만 통과하고 `failed`·`incomplete`·빈 답변·진행 중·알 수 없는 상태·상태 없음은 정리·저장 전에 멈춤(맥 독립 반례 msg_b586eb57a562 보완). 「검색만」·「검색 + 모델」과 화면 이름표는 그대로. 시험 `tests/perplexity-agent-default.test.cjs` 새로(`test:perplexity`), flow·errors 기대값 갱신. 격리 후보 v2 `e4687f6`(누적 패치 sha256 `bf5d10b1…711c`) → 공유 반영 `d5c465b71`(정확 5경로 +379/−32, 앱 트리 86d50849→605eae03). 맥 독립 반례 3/3·고정 ZIP 302/302, 공유 사본 시험 초점 65/65·전체 347/347. **실제 API 미실행** — 배포 뒤 실계정 기본 수집 1회 확인 필요. 다음 배포 때 버전 +0.01.

> **⏳ 미배포 대기(2026-11-26, CC-BLOG-01, Master msg_c37d55ec0cf7) — Perplexity 기준 첫 재사용**: AI 자동 블로그 기준(모델·등급 검증·오류 분류·화면 회원 격리·요청 회원 일치)을 공용 사본 4개로 받고, 저장 키·입력 보관·설정 카드·후보 화면·수집 경로·모델 목록 경로는 티스토리 소유로 옮김. 시험 46 + 전체 328, tsc 0, webpack 빌드 통과. 상세 `docs/PLAN_20261126_PERPLEXITY_REUSE.md`. 다음: Mac 국소 검수 → 실계정·배포 별도 승인, 다음 배포 때 버전 +0.01.

> **✅ 완료(2026-11-25, CC-BLOG-01 · Master 수락 msg_c27f2f7681ef) — 두 창 실전송 통과:** 주인님 새 승인 `dd5f5f3d`(생성 1회·전송 1회, 보류 0) 사용 1회. 운영 인플루언서 v1.37(`1f939067c`, 시험 계정 본인 OpenAI 키 1회, HTTP 200·자동 저장 0) → 운영 티스토리 v2.02 `/write/import`: 받음 안내 표시·오류 0, 제목·본문 801자·해시태그까지 양쪽 같음, 클립보드 권한 창 0, 30초 무응답 안내·대체 버튼 0, 원고 저장·게시·예약·재전송 0(운영 DB 시험 계정 `tistory_posts` 최근 3시간 생성 0). 근거 Mac `msg_43b30583f506`·`msg_0feca22f56e2`, Blog `msg_47397faec430`, 증거 Mac `/tmp/cxqa-tistory-live.R2kduA/`. 생성·전송 반복 안 함. 대표 이미지 실사용 통과(2026-11-26, 주인님 새 1회 승인 · Mac msg_287d643d3bb8·msg_2516152d8eed · Blog msg_507779fbbe65 · Master 수락 msg_ddedb86384ce): 운영 latest ZIP(SHA-256 0047ffb7…, v2.02) 설치 확장으로 원고 11(이미지 4·비공개/현재) 1회 전송 → publish_ready(태그 10)·경고/REPRESENTATIVE_NOT_SET 없음·발행 창 대표 미리보기와 .ico_delete 있음·「대표이미지 추가」 없음, 캡처 Mac /tmp/cxqa-tistory-v202.P2oOKv/tistory-v202-representative-67.png(SHA-256 ad4a6ec40d6c…c22a), 취소 뒤 임시저장 0·재전송/재첨부/저장/발행 0. (앞 회차는 티스토리 로그인이 확장 대기 5분을 넘겨 미검증 — 별도 이력.) 아래는 원래 인계 기록. — **📮 블로그 담당께 — 두 창 실전송 시험 인계 (2026-11-25, SNS `CC-SNS-01`, 주인님 「티스토리 쪽은 블로그 자동화 담당이 있으니까 그쪽으로 테스트 해달라고 해」), 요청만**: AI 인플루언서 「블로그로 보내기 → 티스토리」에서 이 프로그램 `/write/import`로 원고를 실제로 보내 받는 시험을 블로그 담당께 넘깁니다(SNS는 인플루언서에 집중). 이전 SNS 쪽 승인 `APR-SNS-20261125-TISTORY1`·`TEXT1`은 사용 0으로 닫았으니 새 승인은 블로그 담당이 받아 주세요. 보내는 쪽 사실: 운영 인플루언서 v1.37(`1f939067c`)은 화면 메모리에 글이 있을 때만 「블로그로 보내기」 버튼이 보이고, 원고를 직접 넣거나 다시 불러오는 경로가 없어 새 글 만들기(`/api/platform-texts`, 시험 계정 본인 키 AI 1회)가 필요합니다 — 합성 원고만으로는 제품 화면에서 보낼 수 없음(맥미니 `msg_eecfc9eedebe`). 확인할 것: 제목·본문 원문 일치(글자 수), 클립보드 권한 창 없음, 30초 무응답 안내·「제목·본문 복사」 대체 버튼이 뜨지 않음, 「원고로 저장」·게시 0. 앞선 네이버 PASS·티스토리 받는 쪽 미배포 FAIL 기록: `ai-influencer-studio/docs/IMPROVEMENTS.md` v1.37 시험 줄 · `.ai/results/SNS-V137-BLOG2-CX-QA-01/RESULT.md`. 맥미니 ego 공간 11(v1.37 탭)은 아직 주인님 제어 상태.

> **✅ v2.02 배포 완료(2026-11-25, CC-BLOG-01, 주인님 채팅 「진행해」 빌드 1회 · Master 순번 2 msg_b35649a41962):** `dpl_DNztLs9bY2gyL5ieC3emoK3MPpzw` Ready·https://tistory-auto-blog.buylife.xyz 연결·DB version/extension_version v2.02(다운로드 주소 latest 그대로)·`check-extension-release` OK·라이브 latest ZIP 200(56,842B, 16개 항목 내용이 사본과 같음). **실린 것만:** 운영 v2.01 소스 `aa74feb1c` + 글 받기 입구 `e567e5e22` + 대표 이미지 `f574739b7` + 수신 편집 보존·안내 `0071969de`·`6b2ea8059`(10경로, 고정 사본 시험 205/205·tsc 0). **실리지 않음(그대로 미배포 대기):** 30일 정리 P3 `11e936834`(Master 제외), 아래 나머지 ⏳ 줄 전부(F2·F4·재조회·Responses·## 정리·이미지 안내·readPaste·safe-fetch·붙여넣기 안내·read-fail-copy). 확장 코드가 바뀌어 회원은 ZIP 다시 받기 → 기존 폴더 덮어쓰기 → `chrome://extensions` 새로고침 필요. 로그인 화면 읽기 검수 통과(2026-11-25, Mac CX-QA-01 msg_0c4d0854e11f · Blog 전달 msg_d3af622d9838 · Master 수락 msg_a844dc60e7ea): 시험 계정 /settings 왼쪽 메뉴 v2.02 · 「현재 v2.01 → 최신 v2.02 업데이트 필요」(설치 확장 v2.01이라 정상) · 다운로드 …-latest.zip · /write/import 직접 접속 정상(보내는 프로그램 없이 열린 화면 안내·빈 칸·저장 비활성). 대표 이미지 실사용 통과(2026-11-26, 주인님 새 1회 승인 · Mac msg_287d643d3bb8·msg_2516152d8eed · Blog msg_507779fbbe65 · Master 수락 msg_ddedb86384ce): 운영 latest ZIP(SHA-256 0047ffb7…, v2.02) 설치 확장으로 원고 11(이미지 4·비공개/현재) 1회 전송 → publish_ready(태그 10)·경고/REPRESENTATIVE_NOT_SET 없음·발행 창 대표 미리보기와 .ico_delete 있음·「대표이미지 추가」 없음, 캡처 Mac /tmp/cxqa-tistory-v202.P2oOKv/tistory-v202-representative-67.png(SHA-256 ad4a6ec40d6c…c22a), 취소 뒤 임시저장 0·재전송/재첨부/저장/발행 0. (앞 회차는 티스토리 로그인이 확장 대기 5분을 넘겨 미검증 — 별도 이력.) 두 창 실전송도 통과(2026-11-25, 기록 7400a0c80 · Master 수락 msg_c27f2f7681ef · SNS 쪽 기록 f3094bf41) — v2.02 배포 확인 항목 남은 것 없음.

> **✅ v2.02 배포됨(2026-11-25, dpl_DNztLs9bY2gyL5ieC3emoK3MPpzw, 고정 사본 aa74feb1c+이 항목) · 원래 미배포(2026-11-25, CC-BLOG-01, Master 배정 msg_9db9aa827a94 · DRAFT-IMPORT 편집 보존) — 받은 글이 회원 입력을 덮지 않게**: `app/write/import/page.tsx`는 메시지가 올 때마다 제목·본문을 바로 덮었고, 시간 초과 뒤에도 메시지를 받아 회원이 먼저 붙여 넣거나 고친 내용이 늦은·반복 메시지로 지워질 수 있었다. 새 `utils/importDraftGate.ts`(티스토리 전용, 공용 draft-import 사본 아님): 승인된 보내는 창의 올바른 글은 회원이 손대기 전에 한 번만 넣고(`fill`), 그 뒤 메시지는 무시, 회원이 먼저 입력했으면 넣지 않고 「직접 입력한 내용을 지켰다」 안내(`kept`), 잘못된 글은 손대기 전에만 오류(반영으로 치지 않아 뒤의 올바른 글은 받음), 회원 입력·반영 뒤에는 「준비됨」 알림 중단. 화면은 제목·본문 입력마다 `markEdited`, 시간 초과는 기다리는 중일 때만 표시. 출처·보내는 창 확인(`isAllowedSender`·`event.source`)·`readImportDraft` 검사·저장 요청(`/api/posts/import`에 title·body·from) 그대로, 서버 변경 0. 시험 새 `tests/draft-import-gate.test.cjs` 9개(정상 1회·첫 수신 뒤 수정·반복·먼저 붙여넣고 늦은 수신·한 글자 입력 뒤 지움·시간 초과 뒤 수신/붙여넣기·잘못된 글 뒤 올바른 글·무관 메시지·화면 연결 정적) — `test:draft-import`에 붙임(공용 시험 파일 `draft-import.test.cjs`는 ai-auto-blog와 같은 내용이라 건드리지 않음). 14/14, 전체 281/281, tsc 0. ESLint: 39줄 `setPhase('no-opener')` effect 오류 1건은 수정 전(35줄)과 같은 기존 오류. 저작권 고지 0, `check-shared-modules --module draft-import` OK. **ai-auto-blog 같은 화면(`app/write/import/page.tsx`)에도 같은 구조가 남아 있음 — 이번에는 고치지 않음(영향만 보고).** v2.02 고정 사본에는 별도 고정 검증 뒤 반영(Master). **보완(2026-11-25, Master msg_7ca9c6e5cf05) — 수신 안내 두 경계:** 첫째, 형식·길이가 틀린 글이 와도 화면을 「받았습니다」로 바꾸던 것을 기다리는 중 그대로 두어 성공 안내가 뜨지 않고 30초 미수신 안내가 정상 전환된다(뒤의 올바른 글은 손대기 전이면 1회 반영). 둘째, 받기 오류(`view.importError`, 노란 안내)와 저장 API 오류(`error`, 빨간 경고)를 분리하고, 회원이 제목·본문을 바꾸기 시작하면 지난 받기 오류를 지운다. 화면 상태 규칙도 `utils/importDraftGate.ts`의 `initialView·viewAfter·viewAfterEdit·viewAfterTimeout` 순수 함수로 두고 화면은 그 결과만 따른다. `tests/draft-import-gate.test.cjs` 10개(흐름 1·2 추가, 화면 흉내가 실제 화면 규칙 함수를 씀) — 보완 전 10/10 실패 확인 → 10/10, `test:draft-import` 15/15, 전체 282/282, tsc 0. ESLint는 기존 no-opener 1건(42줄)만 남음.

> **✅ v2.02 배포됨(2026-11-25, dpl_DNztLs9bY2gyL5ieC3emoK3MPpzw, 고정 사본 aa74feb1c+이 항목) · 원래 v2.02 후보(2026-11-25, CC-BLOG-01, Master 수락 msg_f3a5bbc047b2 · TISTORY-P2) — 발행 직전 대표 이미지 자동 지정**: 맥미니 커밋 `f574739b7`(`extension/tistory-adapter.js`·`extension/tistory-publication.js`·`tests/extension-representative.test.cjs`). 정상 삽입된 첫 본문 이미지를 발행 대화상자 대표 파일 칸(`.box_thumb input[type=file].inp_g`)에 1회 넣고, `span.txt_thumb` 「대표이미지 추가」 사라짐·`.ico_delete` 생김을 확인한 뒤에만 준비 완료(실패는 `REPRESENTATIVE_NOT_SET`, 자동 재첨부 없음, 이미지 0장이면 기존 흐름). 검수: Windows 국소 시험 9/9·24/24(Master msg_6d0bae8b12e9 수락) + 주인님 승인 실제 1회(맥미니 ego 공간 38, 원고 11·이미지 4장) — A 「발행 전까지」 대표 칸 채움 통과, B 취소 뒤 재열기 대표 유지 통과, 임시저장 0·저장/발행/재첨부 0(Mac msg_4ff50a147b5b). 증거 PNG 2장은 Mac 임시 경로 보존 중이며 저장소 반영은 맥미니 별도 담당. **확장 코드 변경이 있으므로 v2.02 배포 때 manifest·ZIP·DB 버전 함께, 후보 고정 시 `11e936834` 제외 조건 계속 적용.** 공용 PENDING_DEPLOYS 반영은 Master가 상단 플랜에서 처리(보류).

> **✅ v2.02 배포됨(2026-11-25, dpl_DNztLs9bY2gyL5ieC3emoK3MPpzw, 고정 사본 aa74feb1c+이 항목) · 원래 미배포(2026-11-24, CC-BLOG-01, 주인님 채팅 「A안」 승인 · DRAFT-IMPORT) — 다른 프로그램이 만든 글 받기 입구(ai-auto-blog와 같은 구조, 표만 `tistory_*`)**: 새 받는 화면 `app/write/import/page.tsx`(정해진 보내는 사이트·자기를 연 창의 메시지만 받음, 받을 때까지 1초마다 「준비됨」 알림, 30초 안에 못 받으면 직접 붙여넣기 안내, 제목·본문을 보고 고친 뒤 「원고로 저장」) + 새 API `app/api/posts/import/route.ts`(이용 권한 → JSON 요청만 → 같은 규칙으로 다시 검사 → 본인 작성자·본인 소유로 저장, `mdLiteToHtml`이 꺾쇠·주소를 거름, AI·외부 호출 0, `private, no-store`) + 공용 기준 `draft-import`(`ai-auto-blog/utils/draftImport.ts` → 사본 `tistory-auto-blog/utils/draftImport.ts`: 보내는 사이트 목록 `https://ai-influencer.buylife.xyz`, 메시지 모양, 제목 1~200자·본문 100~50,000자). 교차 출처 API는 열지 않음. 시험 `tests/draft-import.test.cjs` 5개(옛 코드 실패 확인), 전체 266 통과·tsc 0·새 파일 ESLint 0. 확장 변경 없음. 다음 배포 때 버전 +0.01과 함께.

> **⏳ 미배포 대기(2026-11-24, CC-BLOG-01, 주인님 채팅 「진행해」 · READ-FAIL-COPY) — 주소 읽기 실패 안내 문구 공용화의 기준**: 공용 기준 `read-fail-copy`(기준 `tistory-auto-blog/utils/news/readFailCopy.ts`, 사본 에이전트 `src/lib/`·SEO `lib/`·워드프레스 `src/lib/` — 문장 상수 5개+`readFailList`, 화면 모양은 각자·문장만 공용, 사본 직접 수정 금지·`--sync --module read-fail-copy`). 티스토리 `utils/news/sourceWarning.ts`가 이 문장으로 조립하되 확인 창 글자는 예전과 똑같음(시험으로 한 글자씩 대조). 시험 `tests/read-fail-copy.test.cjs` 4개(옛 코드 실패 확인)+`source-warning-paste` 불러오기 1줄, 전체 261 통과·tsc 0·ESLint 0. 확장 변경 없음. 다음 배포 때 버전 +0.01과 함께.

> **📮 블로그 담당께 — 다른 프로그램이 만든 블로그 글 받기 입구 (2026-11-23, SNS 담당 `CC-SNS-01`, 요청만·코드 변경 없음)**: 주인님 결정 「AI 인플루언서의 네이버·티스토리 글은 블로그 자동화로 보내기」. 지금은 AI 인플루언서가 제목+본문을 클립보드에 복사하고 이 프로그램(https://tistory-auto-blog.buylife.xyz)을 새 탭으로 여는 데까지만 합니다(`ai-influencer-studio/src/lib/platformTexts.ts` `BLOG_TARGETS`, 커밋 `c7988bd60`, 미배포). 회원이 붙여 넣지 않아도 되도록 「외부 글 받기」 입구(예: 로그인 회원 본인 소유로 원고 초안을 만드는 API 또는 글쓰기 화면의 붙여넣기 전용 칸)를 검토해 주세요. 원문·이미지는 웹에서 완성 → 확장 입력 → 회원이 고른 발행 방식이라는 블로그 핵심 지침은 그대로입니다. 입구가 생기면 SNS 담당이 버튼을 그 입구로 바꿉니다.
> **↪ 블로그 담당 회신(2026-11-24, CC-BLOG-01)**: 검토했습니다. 받는 쪽에는 AI 없이 글을 그대로 저장하는 길이 없어 새 입구가 필요합니다. 추천은 A안 — 인플루언서가 `/write/import` 창을 열고 `postMessage`로 제목·본문을 넘기면(양쪽 출처 고정 목록 확인) 받는 화면에서 회원이 보고 「원고로 저장」(같은 사이트 새 API, AI 호출 0). 교차 출처 API를 열지 않아 보안 범위가 늘지 않습니다. 플랜·결정 항목: `ai-auto-blog/docs/PLAN_20261124_EXTERNAL_DRAFT_IMPORT.md`. **주인님 방식 결정 뒤** 받는 쪽을 만들고, 보내는 쪽 버튼 변경은 SNS 담당께 규칙 파일과 함께 넘기겠습니다.

> **⏳ 미배포 대기(2026-11-23, CC-BLOG-01, 주인님 채팅 요청 · SOURCE-WARNING-PASTE) — 참고 자료를 읽지 못하면 「원문 붙여넣기」로 바로 안내**: 새 `utils/news/sourceWarning.ts` `sourceWarningNotice`. 붙여넣기를 아직 안 썼으면 확인창으로 「확인 = 이 화면에 남아 붙여넣기 칸으로 이동 / 취소 = 만든 글 보기」를 묻고, 다시 만들면 새 글이 하나 더 생기고 AI 요금이 다시 든다는 점을 문구에 밝힘(이미 붙여넣기를 썼으면 예전처럼 알림만). `app/write/ai-form/page.tsx` 경고 부분만 수정. 시험 `tests/source-warning-paste.test.cjs` 4개, 전체 257 통과·tsc 0. NOT_RUN: 실제 화면(로그인)·빌드.

> **⏳ 미배포 대기(2026-11-23, CC-BLOG-01, 주인님 채팅 요청 · SAFE-FETCH-STANDARD) — 공용 `safe-fetch` 주소 대역 판정 정리 + `readPaste` 기준 일치 복구**: `utils/safeFetch.ts`의 특수 대역 판정을 에이전트 기준과 맞추고 사본 3곳(wp-blogger-auto·insta_auto_poster·SEO 스튜디오) 동기화. `b74f3ace0`은 SEO 1a3c4456d 뒤 어긋난 `readPaste`를 맞춘 것. 시험: 티스토리 253, wp 76, SEO 196+건너뜀 1, INSTA 6, 네 곳 tsc 0. NOT_RUN: 빌드·실제 외부 주소 요청. **배포 전 확인: 11e936834는 v2.02 제외 결정이지만 코드가 HEAD에 남아 있어 고정 사본 또는 되돌림이 필요(Master 결정 대기).**

> **⏳ 미배포 대기(2026-11-21, CC-BLOG-01, Master 배정 msg_11601a5fe68c · BLOG-POST-EXPIRED-IMAGE-FALLBACK) — 글 보기에서 이미지를 못 불러오면 30일 보관 안내**: Master 결정으로 30일 보관 상한은 그대로 두고(아래 11e936834 정리 보호는 **release 보류·v2.02 제외**, 코드·시험·문서 보존), 화면에서만 알린다. `utils/brokenImageWatch.ts` — 본문 칸에서 이미지 error를 캡처 단계로 받아 실패한 이미지 수만 센다(감시 전에 이미 실패한 것 포함, 주소 없는 이미지·다른 요소 제외). `app/posts/[id]/page.tsx` — 본문 칸에 ref 연결, 실패가 1개 이상일 때만 본문 위에 role=status·aria-live=polite 안내 「본문 이미지 N개를 불러오지 못했습니다… 보관 기간이 지나 삭제되었을 수 있습니다.」 본문 HTML·이미지 요소 변경·재시도·삭제·대체 이미지 없음. 서버 정리·Storage·API·DB·보존기간 변경 0. 시험 `npm run test:broken-image` 6(가짜 DOM 객체), tsc 통과, ESLint 오류 0(경고 6개는 수정 전과 동일). 실제 브라우저 화면 확인은 배포 뒤. 유료 호출·빌드·배포·DB 0. **후속(2026-11-22, CC-BLOG-01 자율 착수 → Master msg_f3dd356a2a25 순서 지시, 별도 미배포 후보 TISTORY-IMAGE-NOTICE-RERENDER-FIX)**: 같은 글을 다시 불러오면 로딩 화면 뒤 본문 칸이 새로 생기는데 감시는 `post?.content`만 보고 다시 붙지 않아 새 칸을 감시하지 못하고 이전 개수가 남을 수 있었다(ai-auto-blog 2f88499da와 같은 결함) → `useBrokenImageWatch(html)` 훅(콜백 ref로 실제 칸을 받아 칸·HTML이 바뀔 때마다 이전 감시 정리·개수 0·새 칸에 다시 연결), 화면은 본문 HTML과 `{__html}` 객체를 `useMemo`로 고정. 시험 `tests/broken-image-watch-react.test.cjs` 4개(React 19 + jsdom, 예전 방식은 재조회 시험 실패 확인), 정적 시험 6개 갱신. jsdom은 설치하지 않고 다른 폴더 사본을 경로로 찾으며 없으면 건너뜀(NOT_RUN), `package.json` 시험 스크립트에는 넣지 않음. 11e936834·버전·빌드·배포 손대지 않음.

> **⏳ 미배포 대기(2026-11-21, CC-BLOG-01, Master 착수 보고 msg_2a9fc06609c6) — 30일 정리 P3: 남은 글이 쓰는 이미지는 글과 함께 지우기**: `app/api/cron/cleanup-images/route.ts`가 글은 published_at, 이미지는 파일 생성 시각으로 따로 판정해, 이미지가 글보다 조금 먼저 만들어지면 정리 날 이미지만 지워지고 글은 남아 본문이 깨졌다(11-15 원고 4와 같은 경로). 이제 지우기 직전에 해당 회원의 남는 글(published_at이 기준일 이후이거나 비어 있음) 본문을 읽어, 그 글이 쓰는 이미지는 이번에 지우지 않고 글이 기준일을 넘는 날 글과 함께 지운다(지워지는 글과 남는 글이 같은 이미지를 써도 보존). 회원 글을 더 지우지 않으며 늦어지는 것은 최대 하루 안팎. 남는 글을 읽지 못하면 아무것도 지우지 않음(500). 응답·로그에 keptReferencedImages. 새 시험 tests/cleanup-referenced-images.test.cjs 4개(수정 전 코드로 실패 재현), 공유 시험 retention-exempt 2개 그대로 통과 → `npm run test:cleanup-images` 6, tsc 통과. 유료 호출·빌드·배포·DB 0. 다음 티스토리 배포(v2.02) 때 함께. **ai-auto-blog 정리 라우트도 같은 구조일 수 있음 — 블로그 포스팅 자동화 담당께 확인 요청(이번에 고치지 않음).**

# 티스토리 포스팅 자동화 (tistory-auto-blog) 개선 과제 및 제안서 (IMPROVEMENTS.md)

> **⏳ 미커밋·독립 검수 대기(2026-11-22, CC-BLOG-01, 주인님 채팅 승인 · Master msg_e835bf714b6b · task_a27a678c0c83 P2와 한 묶음 · BLK-F4 2안) — PDF 자료 읽기 + 깨진 출처 주소 보완**: 첫째(P2), 붙여넣기 출처 주소가 `http://`처럼 형식만 맞고 깨졌으면 예외 없이 출처 없는 원문으로 쓴다(`utils/news/sourceUrl.ts` `pasteSource`) — 예전에는 유료 영상 읽기 뒤 `new URL` 예외로 글 생성 전체가 실패했다. 둘째(2안), 참고 주소가 `.pdf`로 끝나면 최대 3개를 뉴스·영상과 동시에 읽어 「PDF 문서」 근거 자료로 넣는다(`app/api/auto-post/route.ts`, 키 불필요, 실패는 `sourceWarnings`로만). PDF 읽기 `utils/news/sourceReaders.ts` `readPdf`는 기준 `naver-blog-seo-studio/lib/sourceReaders.ts` 그대로(3MB 선언·실제 크기, 12초, `%PDF-` 확인, 그림 PDF는 붙여넣기 안내, 티스토리 `utils/safeFetch.ts`). 패키지 `unpdf` ^1.8.1 추가 — 잠금 1.8.1, integrity가 기준 잠금과 같음(MIT, Node 22 이상). 글쓰기 화면 참고 주소 안내에 PDF 한 줄. 시험 `tests/source-pdf.test.cjs` 5개(시험 안에서 만든 작은 PDF를 실제 unpdf로 해석·PDF 아님·404·3MB 초과 두 경로·글자 없는 PDF·잠금 일치) + `tests/source-reading.test.cjs` 10개(1안의 「unpdf 불러오기 없음」 확인을 2안 계약으로 뒤집고 PDF 연결·라벨·7개 자료 확인 추가) + generator-response 6·narrative-structure 5·post-source 8·extension-api 44·openai-request 30·blc12 3·collect-safety 3·tsc 0, 세 코드 파일 ESLint 0. 빌드·실제 PDF 주소 읽기·화면 확인은 NOT_RUN(Master 지시로 로컬 시험·tsc만). 다음 티스토리 배포 때 코드·manifest·ZIP·DB 함께(확장 코드 변경 없음) — 배포 빌드에서 unpdf가 서버 번들에 들어가는지 확인 필요.

> **⏳ 미배포 대기(2026-11-22, CC-BLOG-01, 주인님 채팅 「바로 진행해」 · Master 착수 보고 msg_5c5d2fe009de · BLK-F4 1안) — 자료 읽기(붙여넣기·유튜브)**: 그동안 참고 주소 3칸은 AI 지시문에 주소 글자만 넘기고 내용은 읽지 않았다. 이제 첫째, 참고 주소 중 **유튜브 영상(최대 3개)은 회원 본인 Gemini 키로 영상 내용을 읽어** 근거 자료로 넣고(키가 없거나 읽기 실패면 글은 그대로 만들고 화면에 경고), 둘째, 글쓰기 화면 새 칸 **「원문 붙여넣기(선택, 100~20,000자)」**와 출처 주소를 근거 자료로 넣는다. 기준 코드: `utils/news/sourceUrl.ts` = `naver-blog-seo-studio/lib/sourceUrl.ts` 그대로 + 티스토리 추가 `readSourcesRule`(자료 3,000자에서 자름·자료 안 지시문 무시 지시), `utils/news/sourceReaders.ts` = 기준 `lib/sourceReaders.ts`의 `readYoutube`만(티스토리 `utils/safeFetch.ts`로 oEmbed 제목). **PDF 읽기는 `unpdf` 패키지가 필요해 이번에 넣지 않았다(2안, package.json 승인 필요).** `utils/news/generator.ts`는 글감 근거 줄 아래에 자료 줄을 붙이며 **자료가 없으면 지시문이 예전과 한 글자도 다르지 않다**(시험 확인). `app/api/auto-post/route.ts`는 붙여넣기 길이를 AI 호출 전에 검사하고, 영상 읽기를 뉴스 수집과 동시에 돌리며, 응답에 `sourceWarnings`를 준다. 저장 형식·DB·확장·package.json 변화 없음. 시험 `node --test tests/source-reading.test.cjs` 8개(기준 일치·유튜브 주소 판별·붙여넣기 검사·자료 없으면 지시문 동일·자료 줄만 추가·3,000자 자름·회원 키 머리글/공식 제목/짧은 요약 실패·경로/화면 연결) + generator-response 6·narrative-structure 5(새 파일 연결)·post-source 8·extension-api 44·openai-request 30·blc12 3·collect-safety 3·tsc 0, ESLint 경고 4개는 수정 전과 같음. **주의:** 영상 읽기는 최대 110초라 이미지 여러 장과 함께면 300초 한도에 가까워질 수 있다(뉴스 수집과 동시 실행으로 줄임) — 실제 시간 확인 필요. 실제 Gemini 영상 읽기·AI 생성 품질·브라우저 화면은 NOT_RUN(유료). 다음 티스토리 배포 때 코드·manifest·ZIP·DB 함께(확장 코드 변경 없음).

> **⏳ 미배포 대기(2026-11-22, CC-BLOG-01, Master 자율 착수 보고 msg_7b43d6e07620 · BLK-F2) — 글 전개 구조 선택**: 글쓰기 화면 「세부 옵션 설정」에 「글 전개 구조」 칸(기본 = 지금처럼 · 답 먼저 · 막힌 문제 해결 · 장면에서 시작 · 고르는 기준 · 단계별 따라하기 · 질문 이어가기 · 사실 하나에서 넓히기 · 내 관점과 이유)을 넣었다. 목록·설명·순서 문구는 기준 `naver-blog-seo-studio/lib/narrativeStructure.ts`(D-2)를 그대로 옮긴 `utils/news/narrativeStructure.ts`이고, 티스토리 고정 형식(요약글·소제목 4개·문단 4개)에 맞춘 규칙 한 줄만 새로 썼다. `utils/news/generator.ts` — [사용자 세부 맞춤 옵션 지침]의 대상 독자 줄 바로 아래에 한 줄(「형식·분량·태그 규칙은 그대로, 푸는 순서만」). **기본·모르는 값이면 지시문이 예전과 한 글자도 다르지 않다**(시험으로 확인). `app/api/auto-post/route.ts`가 `narrativeStructure`·`narrative_structure`를 `readNarrativeStructure`로 검사해 넘긴다. 저장 형식·DB·확장·과금 변화 없음. 시험 `node --test tests/narrative-structure.test.cjs` 5개(기준 목록 일치·잘못된 값은 기본·기본 지시문 동일·선택 시 한 줄만·요청/화면 연결) + 기존 generator-response 6(새 파일 연결)·post-source 8·extension-api 44·openai-request 30·blc12 3·collect-safety 3·tsc 0. ESLint는 코드 파일 경고 4개가 수정 전과 같고, 새 시험 파일의 `require` 오류는 기존 시험 파일과 같은 방식. package.json 시험 스크립트 등록은 범위 밖(다음 배포 때 함께 등록 권장). 실제 AI 생성 품질은 유료라 NOT_RUN. 다음 티스토리 배포 때 코드·manifest·ZIP·DB 함께(확장 코드 변경 없음).

> **⏳ 미배포 대기(2026-11-21, CC-BLOG-01) — 옛 원고 소제목 「##」 글자 정리**: a27861137 이전에 저장된 원고는 소제목 HTML에 「## 」(또는 「## ## 」)가 글자로 들어 있다. 예전 기록은 「확장 전송 때 한 겹은 지워진다」였지만 재현해 보니 `htmlToInputBlocks`의 서식(html) 블록은 기호를 그대로 보내고, 확인용 text만 한 겹 지워 둘이 어긋났다. `utils/extensionContent.ts` — 제목·문단 맨 앞 글자 「#… 」 묶음을 여러 겹까지 지우고(`#해시태그`·문장 중간 `#`은 유지) `clean()`도 같은 규칙으로. 저장된 원고는 바꾸지 않고 보낼 때만 정리. 시험 extension-content에 1개 추가(수정 전 코드로 실패 재현) → `test:extension` 87·post-source 8·tsc 통과. 유료 호출·빌드·배포·DB 0. 다음 티스토리 배포(v2.02) 때 확장 코드 변경 없음(서버 변환만)·manifest/ZIP/DB 버전 함께.

> **⏳ 미배포 대기(2026-11-21, CC-BLOG-01, Master 자율 착수 보고 msg_b024d9f73b7f) — OpenAI Responses 대체 판정 엄격화**: `utils/ai/contentJson.ts`가 Chat Completions 400/404 본문에 `not supported|unsupported|responses api`만 있어도 Responses로 다시 보내, 일반 옵션 오류(unsupported_parameter 등)에도 유료 요청이 한 번 더 나갈 수 있었다. 기준 ai-auto-blog `shouldSwitchToResponses`(2614a18e2~720efa08c, v1.90 배포됨)를 그대로 옮겨 명시적 경로 비호환·직접 전환 권고일 때만 1회 전환한다. 시험 `npm run test:openai-request` 30개 통과(수정 전 코드로는 11개 실패 재현), tsc·generator-response 6·post-source 8 통과. 유료 호출·빌드·배포·DB 0. 위 v1.99 줄의 「다음 작업 후보」를 처리한 것. **다음 티스토리 배포(v2.02) 때 코드·manifest·ZIP·DB 함께, 이 줄을 「배포됨」으로.**

> **✅ 배포됨(2026-11-19 v1.99, 커밋 71b4dcff1, CC-BLOG-01 묶음 배포 · Next.js 16.4.6 보안 업데이트는 같은 날 v2.00 f334bd4d9) — 본문 모델 목록 최신화 (2026-11-19, CC-BLOG-01, 주인님 지시 「나머지 블로그 프로그램 모델 목록도 같은 기준으로 맞춰줘」, 기준: ai-auto-blog `f8f4520f9`·`c213647a4`)**: 플랫폼마다 최신 모델을 위로(GPT-6.2 Astra·Sol, GPT-6.1 Terra·Sol, Claude Fable 5.2·Opus/Sonnet/Haiku 5.5, Gemini 4 Carbon·Neon·Argon·Hydrogen), 종료 예정·자동 연결 모델(gpt-4.1·gpt-4o·gpt-4o-mini·claude-haiku-4-5·gemini-3.5-flash·gemini-3.7-flash) 제거, 저장돼 있던 옛 값은 대체 모델로 읽음. 기본값: OpenAI gpt-6.1-terra · Claude claude-sonnet-5-5 · Gemini gemini-3.8-flash(모델 선택표 「중가 균형」). 새 모델 ID는 공식 문서와 ai-auto-blog 실제 호출 확인(모델 조회 23개 200·생성 9회 성공, `docs/AI_MODEL_CATALOG.md` 0-1절)으로 검증. 유료 호출·빌드·배포 없음. **다음 배포 때 버전 +0.01·확장 ZIP·DB 함께, 이 줄을 「배포됨」으로.** 파일: `utils/ai/contentModels.ts`. 시험: tsc·extension-api 44·shorts 18·post-source 8·blc12 3·collect-safety 3 통과. 참고: 이 프로그램의 OpenAI Responses 대체 조건(`utils/ai/contentJson.ts`)은 ai-auto-blog에서 엄격하게 고친 판정(`720efa08c`)이 아직 반영되지 않음 — 다음 작업 후보.

> **✅ 배포됨(2026-11-20 v2.01, dpl_9hmDeNNU8aEGSKfG223iArBJAXmF, 옛 ZIP v1.96 삭제 포함) · ✅ 맥미니 독립 검수 통과(6/6·모의 API, Master msg_df5a0217a902) (2026-11-20, CC-BLOG-01, Master msg_00f267650a0d) — AI 응답 형식 검사 `49f136fe4`**: `utils/news/generator.ts` `validatePostJson()` — 필수 10칸(제목·요약글·소제목 1~4·문단 1~4, 문단은 「1문단」 별칭 허용)이 빠졌거나 글자가 아니거나 비었으면 저장·이미지 생성 전에 거절하고 문제 칸을 화면에 알린다(예전엔 기본 문구로 채워 저장). 시험 `npm run test:generator-response` 6개(수정 전 코드에서 4개 실패 재현), tsc·기존 시험 통과. 외부 호출·새 의존성 0. 다음 티스토리 배포(v2.01) 때 코드·manifest·ZIP·DB 함께(확장 코드 변경 없음).

## 2026-11-16 [역할: blog] Claude(Blog) — B-4 P2 소제목 「##」 글자 잔류 수정 (✅ v1.98로 배포됨, 2026-11-20 정정: a27861137 → 97ee4acbb)

- **원인 확정:** AI가 「소제목 1~4」 값 앞에 「## 」를 붙여 주면 `utils/news/generator.ts`의 `renderSection`이 「## 」를 한 번 더 붙여 「## ## 제목」이 됐고, 화면 H2에 「##」가 글자로 남았다(맥미니 원고 25). 지시문이 「소제목은 ## 태그로 표현됩니다」라고만 해 AI가 기호를 값에 넣도록 유도한 것도 원인이다.
- **수정:** `utils/news/headingDedupe.ts`에 `plainHeading()`을 추가해 앞뒤의 「# 」 기호를 지운다. 띄어쓰기 없는 `#해시태그`는 남긴다. `generator.ts`는 소제목을 이 함수로 정리한 뒤 조립하고, 지시문에는 「소제목 값에는 # 기호 없이 글자만」을 추가했다.
- **검수:** `tests/post-source.test.cjs`에 재현 시험을 추가했다(수정 전 실패 → 수정 후 8개 통과). `tsc`도 통과했다. 유료 재생성은 하지 않았다.
- **이미 저장된 원고 25:** 저장된 원고는 바뀌지 않는다. 확장으로 보낼 때는 `extensionContent.ts`가 맨 앞 「## 」 한 묶음을 지우므로 「##」가 하나 남을 수 있다. 새로 생성한 글부터 정상이다.
- **배포:** 미배포 대기. 다음 티스토리 배포 때 v1.98로 코드·DB·manifest·ZIP을 함께 올린다. 다음 배포 전에 `openaiRequestParams` 사본 등 다른 미배포 항목이 있는지 AGENTS.md 맨 아래를 확인한다.

## 윈도우 블로그 담당께 — B4 생성1회 성공·원고25/H2 기호 P2(2026-11-15 맥미니)

- 승인기록 a4cceac0c/사용자계속진행에따라 시험Nav 본인OpenAI/GPT-6.1 Terra, 이미지0장/500단어/발행전까지로 생성1회→새원고25·제목/본문/2026예시/태그·홈목록저장확인. 시험회원보관기한없음 안내/배지도통과, 관리자안내는기완료. 이미지·확장입력·발행·예약·재생성0.
- **P2 표시:** H2소제목4개 앞에##가문자로남음. generator.ts headings의parsed값+renderSection의##접두 중복가능성(원시JSON미확보,코드추론). 소제목JSON은평문요구/조립전선행#정규화·고정예제무료회귀제안. 소스수정하지않음.
- [원요청서 결과·캡처2장](REQUEST_20261110_MACMINI_TEST.md). 생성요청1회·예상수십원승인범위지만**실청구액/토큰/내부공급사요청수미확인**, 0원으로보고안함. 본인키18:07~18:09 KST/원고25의실사용량대조부탁드립니다. 빌드/배포/직접DB쓰기0.


## 2026-11-15 [역할: blog] 원고 id4 이미지 깨짐(NoSuchKey) 원인 확인 — 열외 배포 전 30일 정리로 1회 삭제, 신규 회귀 아님

- **근거(운영 DB 읽기 전용 조회, 쓰기 0):** `usage_logs` `cleanup_expired`의 티스토리·시험 계정(`retention_exempt=true`) 기록은 **2026-11-02 18:00 UTC(11-03 03:00 KST) 1건뿐**: 이미지 28개·글감 15개 삭제. 열외 회원 제외(`204080c43`)는 v1.95 배포 **11-03 08:34 KST**부터 적용 → 그 직전 정리에서 지워졌다. 30일 정리는 정책 시작(10-01)+30일인 10-31부터 실제 삭제를 시작했다.
- 원고 4(작성 2026-10-03)의 본문 이미지 4개 경로는 모두 `<시험계정>/tistory-auto-blog/*.png`이고 10-03에 만든 파일이라, 정리 2단계(「만든 지 30일 지난 이미지 파일」)의 대상이었다. 글 행은 남고 파일만 사라져 본문은 열리지만 이미지가 깨진다.
- **판정:** v1.96/v1.97 신규 회귀 아님. 11-03 이후 열외 회원 정리 기록 0건(재발 없음). 저장소 백업이 없어 4개 파일은 복구 불가 — 원고 4는 이미지 없는 예전 원고로 남는다.
- **검수 대안:** 맥미니가 확인한 이미지 정상 원고 11(이미지 4개 2752×1536)로 「발행 전까지」 비율 비교를 진행. 새 원고·이미지 생성 불필요(비용 0).
- 개선 제안(P3, 미착수): 정리 작업이 글은 남기고 그 글의 이미지만 지우면 본문이 깨진다. 일반 회원에게도 같은 상황이 생길 수 있으므로, 이미지만 지울 때 그 이미지를 쓰는 남은 글을 함께 정리하거나 화면에 「보관 기간이 지나 이미지가 삭제됨」 안내를 넣는 방안을 다음 작업 때 검토.

## 윈도우 블로그 담당께 — B-4 v1.97 관리자안내 통과·생성은승인전(2026-11-15 맥미니)

- Gmail관리자홈·원고16배지에「보관기한없음」·설정DOM같은안내확인,원요청서끝표/evidence_v197_admin_retention.png. 부분설정캡처공백은증거제외. AI글쓰기실제기본GPT-6.1 Terra표시확인,생성/선택변경0.
- B-4전체완료아님: 기존시험회원Nav의열외안내는로그인필요,새모델생성1회는승인전이라유료0. 기존A3본문4장검수반복안함·대표P2/스킨P3보존. 설치/앱소스/빌드/배포/DB직접쓰기0·비용0.


## 2026-11-15 [역할: mac-mini] 블로그 담당께 — v1.96 실제 입력 1회·본문 이미지 통과, 대표 미지정

운영 https://tistory-auto-blog.buylife.xyz · 기존 원고11 → buylifemall.tistory.com · 시험회원 buylifemall@naver.com. 사용자 설치·로그인 뒤 ego 공간8에서 검수했습니다. 확장 v1.96(1.96.0), ID dhjohaboicdanmalfjhkgboakghflalc. 공식 연결 버튼과 확장 설정 UI에서 계정 연결 완료, 블로그명 buylifemall 저장. 공식 sidepanel.html을 탭으로 열어 확인했으며 네이티브 사이드패널 열기 자체는 별도 미검수입니다.

| 항목 | 판정·실측 |
|---|---|
| 발행 전까지 입력 | 보내기 **1회** → `publish_ready`·「발행 직전 준비 완료」·태그10개. 최종 비공개 저장/발행/예약 누르지 않음 |
| 이미지 위치·수량 | 웹 원고와 편집기 H2/H3·이미지 순서 동일, 본문4장 모두 업로드·누락/중복 없음 |
| 편집기 비율 | 원본2752×1536, 편집기862×482(테두리 제외860×480), 잘림/왜곡 없음 |
| PC 미리보기 | 본문4장 모두 로드, 740×412.78(티스토리 파생1280×714). 블로그 아바타는 본문 집계에서 제외 |
| 모바일390×844 | 본문4장327×182.40, 오른쪽351px로 본문 이미지 넘침/왜곡 없음. **페이지 전체 가로 넘침은 별도 지적** |

**P2 — 발행 직전 대표 이미지 미지정:** 본문4장 입력 후 준비 완료인데 발행 대화상자 「대표이미지 추가」가 빈 상태이고 PC 미리보기 상단도 회색입니다. 재현: 원고11→입력기로 보내기1회→준비 완료의 대표 칸 확인. 실제 발행 결과/목록 썸네일은 시험하지 않았습니다. 원인 범위: `extension/tistory-adapter.js` 이미지 canvas 붙여넣기·스타일 처리에는 대표 선택/확인 로직이 보이지 않습니다. 방향: 웹에서 지정한 대표(없으면 첫 이미지)를 실제 대표로 선택하고 검증한 뒤 준비 완료 처리. 본문 첫 이미지를 추가로 넣어 중복시키지 말 것.

**P3 — 모바일 미리보기 가로 스크롤(스킨·광고 확인):** 프레임390×844, 문서 clientWidth375/scrollWidth764. `adsbygoogle > #aswift_3_host`가740px 고정폭이고 숨겨진 `.sidebar`도 화면 오른쪽으로 나가 있습니다. 본문 이미지는 정상327px입니다. 현재 근거는 티스토리 미리보기이며 확장 신규 결함/실제 발행 페이지 문제로 확정하지 않습니다. 방향: 블로그 스킨·반응형 광고 설정과 발행된 기존 페이지를 담당이 대조. 검수 중 CSS 수정/광고 설정 변경 없음.

근거: [원본](evidence_macmini_v196_20261115_source.png), [대표 미지정](evidence_macmini_v196_20261115_representative.png), [PC 본문](evidence_macmini_v196_20261115_desktop.png), [모바일](evidence_macmini_v196_20261115_mobile.png), [실측 JSON](evidence_macmini_v196_20261115_metrics.json). 모바일 fullPage 캡처가 프레임을 PC 폭으로 바꾸는 도구 영향은 제외하고390×844 재확인 뒤 viewport 캡처했습니다.

편집기의 자동 저장만 관찰했으며 최종 저장/발행은0회입니다. 입력 내용을 보존하도록 공간8 편집기만 남깁니다. 새 원고/이미지 생성0, AI0·비용$0·빌드/배포0·운영DB 직접쓰기0·앱 소스수정0. 나머지 구형 모델 저장값 변환·과거 원고4 이미지 손상·열외 안내의 수정 배포 확인은 이번 입력 시험과 별개입니다.


## 2026-11-14 [역할: mac-mini] 원고11 이미지기준선·확장설치준비

원고11 이미지4개2752×1536 정상·프로그램미리보기contain, ZIPv1.96 일반14파일과공유extension동일확인. ego설치목록에티스토리없어폴더선택창열기·공간6 handOff. 설치경로 `/Volumes/gt1_mega/AIMaster/tistory-auto-blog/extension`. 실제편집기입력/비율비교는사용자폴더선택뒤후속, 발행/예약/AI/비용0. 열외안내ae8ea7473은Windows미배포보고유지, 운영변경실측아님.

## 2026-11-12 [역할: mac-mini] 담당께 — 남은 검수·수정 통합 인계

- [담당자별 인수인계](../../docs/HANDOFF_20261112_MACMINI_BLOG_REVIEW.md)에 우선순위·재현 근거·수정 방향·맥미니 재검수 조건·Windows 전달 프롬프트를 정리했습니다. 실제 담당 수신 확인은 아직 없으며 공유 문서/관리자 결과함으로 전달합니다.
- C3 웹Gmail/확장시험회원 기기88b7… 불일치를 정상 status브리지로 재확인했습니다. 권한 복사·강제 재연결·실수락/댓글/공감/AI 재호출 없음. 계정 일치 뒤 미검수2건 재개, 이미 성공한 카페 초대와 Haiku1회는 반복하지 않습니다.
- 이번 추가AI0회·비용$0·코드편집/커밋/푸시/빌드/배포/운영DB 직접쓰기0.


## 2026-11-12 02:20 KST [역할: mac-mini] v1.96 부분 검수 — 오래된 글 접근 통과·이미지 손상/보관문구 지적

- ego 공간24·시험회원 buylifemall@naver.com, 웹v1.96·운영 ZIP1.96.0/v1.96(15파일) 확인. ZIP `_workspace/tistory-v196.zip`, SHA256 d433f6ab97b74975bf7d5d382f600164ae31ccc63522700fa553e917fc77ed46. 실제 티스토리 확장 설치/팝업/사이드패널은 미검수(현재 ego확장 목록에 티스토리 없음).
- **통과**: 목록에 2026-10-03 원고id4·10-05 id11(30일초과)이 보임, id4 상세 실제 열리고 본문 표시. 캡처 evidence_macmini_v196_old_post.png. 실제 삭제정리 실행/운영DB 열외플래그 수정은 안 함.
- **P1 지적(기존원고 이미지손상)**: id4 미리보기 이미지4개 모두 complete=true·naturalWidth/Height0, 대표이미지 공개URL GET은 HTTP400·본문 `{"statusCode":"404","error":"not_found","message":"Object not found","code":"NoSuchKey"}`. 원고본문은 남지만 이미지가 깨져 비율/크롭 비교가 불가능. **현재재현이며 v1.96 신규회귀/정리삭제원인으로 확정하지 않음.** 방향: 해당 경로의 실제오브젝트·과거정리/이전기록을 Windows가 읽기대조, 정상기존이미지원고 준비 후 「발행전까지」 비교 재개. 새이미지생성/파일복구/스토리지쓰기 없음.
- **P2 지적(열외회원 삭제안내오류)**: 30일지난글은 목록에 살아있지만 「오늘 자동삭제 예정」, 최근글도 n일후자동삭제 표시. 목록 위/작성화면도 일반30일 안내만 보임. 원인확인: `app/_components/HomePage.tsx` 약393줄에서 retentionDaysLeft(post.published_at)만으로 배지 생성, 열외여부 분기 없음. 방향: 회원열외상태로 배지/안내를 「보관기한없음」으로 분기. 삭제정책 자체 변경은 하지 말 것.
- 모델UI 실물: OpenAI gpt-4.1/4o-mini/4o·gpt-5.6-luna/terra/sol·gpt-6-luna/6.1-sol/6-astra. Claude Haiku4.5·Sonnet5·Opus5·Fable5. Gemini3.5Flash/Flash-Lite·3.6/3.7/3.8Flash·3.1ProPreview. gpt-5 단독/o3/gemini-2.5는 안 보이나 **gpt-5.6 3종은 남음** — 요청서 「gpt-5계열」의 금지범위와 12월모델A실제대체표를 담당이 대조할 것. 예전저장값변환은 미검수(현재기본gpt-4.1, 저장설정을 임의주입하지 않음). 공급자선택은 읽기확인뒤원래OpenAI로복귀·AI생성버튼누름0.
- Windows 확인요청55534f15 등록, 공간24 finish({keep:[]}) 완료. 미검수입력/확장은 정상기존이미지원고·설치준비뒤후속.
- **미검수**: 실제 티스토리 편집기로 입력·대표이미지/중복/위치/비율·편집기미리보기·모바일폭 비교. 입력준비/발행/예약/신규원고·이미지생성0. AI0회·실제비용$0·소스수정/테스트/빌드/배포/운영DB쓰기0.


> **🗓️ 보관 규칙 「발행 1년 · 생성만 30일」 적용 요청 — 블로그 담당께 (2026-11-11, 세션 `claude-win-rea`, 주인님 지시)**: `tistory_publish->>'state'='published'` 글은 `publishedAt`+1년 보관, 이미지는 그 글 본문이 쓰는 경로 제외(`app/api/cron/cleanup-images/route.ts:49-53`). `published_at` 칸은 실제로 생성일이라 조건에 쓰지 말 것. 관리자·시험 계정(`retention_exempt`) 열외 유지. 다음에 이 프로그램을 손댈 때 적용하고, 끝나면 `docs/TOP_RULE_PERSONAL_ACCOUNT_API.md` §8 「모든 발행형 프로그램 공통」 줄 비고에 「적용: tistory-auto-blog vX.YY(날짜)」를 적어 주세요. 전체 표·공통 주의: `docs/HANDOFF_20261111_RETENTION_PUBLISH_1Y.md`
> **❌ 위 「발행 1년」 요청 취소 (2026-11-11 주인님 최종 결정, 세션 `claude-win-rea`)**: 일반 회원은 **발행 여부와 상관없이 30일**, 연장은 **저장 구독·등급·관리자 지정**으로 DB가 자동 처리한다(연장 회원은 `profiles.retention_exempt`가 매일 자동으로 켜짐, 기간 초과 파일은 메인 사이트 중앙 정리). **이 프로그램의 30일 정리 코드는 지금처럼 「`retention_exempt` 회원 제외」만 유지하면 되고 발행 1년 조건을 넣지 않는다.** 근거: `docs/TOP_RULE_PERSONAL_ACCOUNT_API.md` §0 ⚠️ 최종 개정, `docs/PLAN_20261111_MEMBER_STORAGE_QUOTA.md`.

> **🗂️ 「내 자료함」 연동 안내 — 블로그 담당께 (2026-11-11, 세션 `claude-win-rea`, 주인님 지시)**: 운영 DB `supabase/migrations/0061_member_assets_video_text.sql`로 이 프로그램의 원고(`tistory_posts`, 숫자 id → md5 고정 번호)이(가) 공용 자료 목록 `member_assets`에 자동 등록되고, **원본 줄을 지우면 자료함 줄도 함께 지워집니다**(보관 기간 = 이 프로그램 정리 규칙, 발행된 원고는 「발행 1년」 규칙 대상). **이 프로그램 코드·배포는 바꾸지 않았습니다.** 칸 이름·저장 경로(`{user_id}/…`)·상태 값을 바꾸면 트리거 함수 `member_assets_sync_tistory`도 함께 고쳐 주세요(트리거 오류 = 원본 저장 실패). 화면: https://www.buylife.xyz/library · 플랜 `docs/PLAN_20261111_MEMBER_LIBRARY.md` §9

> **작성일**: 2026-10-18  
> **기록자**: Antigravity (Windows)  
> **기준 버전**: `v1.81` ➔ `v1.82`  
> **연계 문서**: [`docs/DESIGN_HANDOFF.md`](DESIGN_HANDOFF.md), [`docs/IMPROVEMENT_BACKLOG.md`](IMPROVEMENT_BACKLOG.md)

---

## 1. 프로그램 로직 및 기능 개선

1. **티스토리 크롬 확장 연결 상태 실시간 웹 브릿지 표시**:
   - 현재는 확장이 설치되어 있는지 여부를 사이드바나 웹 상단에서 직관적으로 알기 어렵고, 카테고리 불러오기나 발행 패널을 눌러야 확장의 존재 여부를 알 수 있음.
   - 대시보드 및 헤더에 `chrome.runtime` / `window.postMessage` 웹 브릿지 핑을 통해 "확장 연동 활성화됨 (v1.82)" 또는 "확장 미설치/꺼짐" 상태 뱃지를 상시 띄워 사용자 피드백 강화 필요.
2. **글감 수집 시 뉴스 키워드 자동 트렌드 추천**:
   - 현재는 사용자가 직접 검색어/URL/RSS를 넣어야 함. 네이버 실시간 검색어나 Google Trends API 또는 Perplexity 실시간 핫토픽을 자동으로 크롤링/제안하여 클릭 한 번으로 후보를 자동 채워주는 기능 도입 검토.
3. **티스토리 서식(HTML) 템플릿 프리셋 다양화**:
   - 현재는 단일 블로그 본문 서식(소제목 밑줄, 요약 인용구, 이미지 라운딩)만 지원.
   - 'IT 리뷰형', '정보성 가이드형', '스토리텔링형', '뉴스 브리핑형' 등 4가지 HTML/CSS 템플릿 프리셋을 선택할 수 있도록 옵션 확장 제안.

---

## 2. 사용자 인터페이스/UI 가독성, 사용편리성 개선

1. **모바일(375px~390px) 햄버거 헤더 및 반응형 드로어 완비**:
   - 모바일 접속 시 사이드바가 상단에 넓게 차지하여 스크롤이 길어지는 문제 해결. 슬림 헤더(로고 + ☰ 햄버거 버튼)와 좌측 슬라이딩 오버레이 드로어로 깔끔한 모바일 UX 제공.
2. **비주얼 연동 & 사용 매뉴얼(/guide) 신설**:
   - 4단계 파이프라인(확장설치 ➔ 블로그이름연동 ➔ API키설정 ➔ 글생성 ➔ 1-Click 자동발행) 다이어그램 및 키캡 치트시트, 트러블슈팅 FAQ 아코디언 완비.
3. **플로우 위저드 스텝퍼의 실시간 작업 상태 연동**:
   - 사이드바의 1단계(주제수집) ➔ 2단계(AI글쓰기) ➔ 3단계(게시글관리)에 현재 작성 중인 글이나 임시저장 데이터 유무에 따른 동적 카운트 뱃지 표시.

---

## 3. 현재 만들어져 있는 다른 자동화 프로그램과의 연계가능한 기능

1. **쇼츠 떡상 분석(`shorts-viral-studio`, 31번)과의 글감 파이프라인 결합**:
   - `shorts-viral-studio`에서 분석 완료된 대본 및 핵심 분석 포인트를 티스토리의 `/candidates`로 "1-Click 티스토리 원문 글감으로 내보내기" 버튼 연계.
   - 쇼츠 영상의 핵심 요약과 해설을 티스토리 롱폼 블로그 글로 원스톱 변환하는 크로스 플랫폼 워크플로우 구축 가능.
2. **AI 이미지 자동화(`ai-image-studio`, 34번) 레퍼런스 및 갤러리 연동**:
   - 본문 내 삽입 이미지를 생성할 때 `ai-image-studio`의 최신 이미지 모델 엔진(`gemini-nano-banana-2.1`, `gemini-3-pro-image`)을 사용하는 공용 모듈을 고도화하고, 이미지 스튜디오에서 생성해 둔 갤러리 보관함에서 직접 이미지를 불러와 에디터에 배치하는 기능 연계.
3. **네이버 블로그 원스톱 자동화(`naver-blog-agent`, 29번)와의 원문 교차 발행**:
   - 동일한 주제로 생성된 원문을 티스토리용(TinyMCE/HTML 포맷)과 네이버 블로그용(SmartEditor ONE 클립보드 포맷)으로 동시 분기하여 1회 생성으로 2대 블로그에 동시 발행할 수 있는 크로스 퍼블리싱 파이프라인.

---

## 4. 타 서브프로그램 탐색 기반 추가개선 제안

1. **`ai-auto-blog` (네이버 블로그 자동화)**:
   - 티스토리와 유사하게 크롬 확장을 사용하고 있으나, 티스토리처럼 예약 발행이나 홈주제 매핑이 세분화되어 있지 않음. 티스토리의 발행 설정 패널(`TistoryPublishPanel`)의 UX 패턴을 네이버 블로그에도 동일하게 적용 권장.
2. **`threads-content-ops` (Threads 콘텐츠 운영 자동화)**:
   - 티스토리에서 작성된 고품질 장문 포스팅을 3~5줄 스레드 연작(Thread Series)으로 자동 요약/변환하여 스레드로 바로 내보내는 원스톱 콘텐츠 리사이클링 기능 제안.


## 2026-10-21 최종 자동 발행·URL 기록 착수

기존 publish_ready는 실제 게시 완료가 아니다. 최신 주인님 요청에 따라 [자동 포스팅 플랜](PLAN_20261021_AUTO_PUBLISH.md)으로 선점/잠금·최종 클릭 1회·실제 결과 기록/불확실 복구를 추가한다. 구현/실제 발행 검수 전 완료 표시 금지. SEO v1.83 종료 뒤 순차 착수, DB esgxyikcnnvmlhygjkth 스키마 변경 예정 없음.


### 실구현 중 검토·보완 근거

- 새 자동 모드는 기존 임대 만료 뒤 재전송도 차단하며 발행 선점 기록을 보존한다. 수정/삭제/재전송의 서버 조건부 갱신을 묶어 늦은 저장/옛 결과가 덮지 못하게 했다. 기존 DB JSON에 revision/자동 실행 상태만 저장하며 스키마 변경은 없다.
- 오래된 확장에는 자동 발행 작업을 전달하지 않도록 capability를 분리했다. 기존 수동 준비·예약 동작은 회귀로 보존한다.
- 최종 검사에서는 HTML 원문과 화면 전체 문자열을 직접 비교하지 않고 기존 의미 구조/문단 검사를 유지한다. 그 검사를 통과한 실제 편집기 스냅샷을 기준으로 설정 중 변경/링크·소제목 소실·발행 저장 원본 불일치를 최종 클릭 직전에 차단한다. setContent로 전체 재작성하지 않는다.
- 자동 경로는 기존 ‘못 받은 이미지 건너뛰기’를 허용하지 않으며 모든 원고 이미지를 받을 때만 진행한다.
- 실제 저장 요청 응답에서 확인한 URL만 따라가 게시 제목을 대조한다. 과거 관리 목록의 같은 제목을 새 발행 증거로 추측하지 않는다. 실제 응답 필드/선택자 검수는 티스토리 로그인 후 진행할 잔여다.
- 공용 OpenAI 사본에 이미 들어 있던 모델 성격/비용 안내를 이번 호출 화면에 연결한다(기준·사본 수정 없음). 무료 시험용 Playwright 1.47.0은 기존 SEO 검수와 동일한 버전으로 개발 의존성에만 추가, 실제 Edge·headless=false 모의 화면 시험을 사용한다.

### 2026-10-21 주인님 표시 이름 확정
- 기존 생성 전용 이름에서 **티스토리 포스팅 자동화**로 변경. 웹·확장·프로그램 목록 일치 대상이며 주소/slug/확장 ID는 유지합니다. 소스 반영 중이며 배포/실제 발행 완료와는 구분합니다.

### 2026-10-21 실세션 전송 전 로그인 복구
- P1: 기존 회원 표시가 남아 있어도 API는 401이었습니다. 새로고침 후 로그아웃을 확인했으며 세션 만료/갱신의 근본 원인은 미확정입니다. 인증 구조는 바꾸지 않았습니다. 실제 로그인 링크가 없는 `/login`을 가리킨 문제는 `/auth`+현재 글 복귀로 소스 수정했습니다. 웹 재로그인 후 실제 입력/발행 검수와 배포는 대기입니다. [최신 인수인계](IMPROVEMENT_HANDOFF_20261021_AUTO_PUBLISH.md).

### 2026-10-21 실제 입력 후 발행 설정 차이 (v1.83 검수 중)
- P1/재현: 본인 합성 13번의 제목·본문/저장 원본 입력은 completed, 댓글 설정에서 중단. 실제 listbox의 menuitem 내부 span이 기존 후보 선택/자식 제외 규칙으로 0개가 됐습니다. 또 비공개 창에는 현재/예약 버튼 자체가 없습니다. 해당 구조 테스트 3개를 먼저 실패시킨 뒤 span 후보 포함·비공개 현재 경로를 수정 중입니다. 최종 버튼은 누르지 않았고 기존 준비 탭은 보존했습니다. 공개/예약은 기존 날짜 버튼 확인을 유지합니다.

### 2026-10-22 명칭 운영 반영 완료 / 후속 버전 구분
- 사용자 화면의 옛 이름은 소스 수정만 하고 미배포한 것이 원인이었습니다. 별도 유지보수 브랜치 v1.83/8589073f로 운영 배포·DB 메타데이터·Edge 탭/헤더/메뉴 새 이름을 확인했습니다. 자동 발행 구현은 master v1.84로 보존했습니다. 로컬 검수용 확장의 run30c55e1c는 실제 publish_ready까지 도달했으며 최종 발행은 아직0입니다. [상세 운영 인수인계](IMPROVEMENT_HANDOFF_20261022_NAME_RELEASE.md).

### 2026-10-22 v1.84 실제 비공개 저장 후 URL 결과 불확실 — 보완 중
- 합성14번은 실제 비공개 저장됐고 관리 화면에서 본인 글/230번/제목·비공개를 확인했습니다. 서버는 uncertain으로 보호됐으며 최종 재클릭0입니다. 게시 주소가 /entry/slug 형태일 때 커스텀 도메인 응답을 숫자 경로만 정규화한 결과 추적이 불완전했습니다. 공식 편집기 번들의 저장 요청 경로·entryUrl 사용을 읽기 확인하고 실패 테스트2개를 추가했습니다. v1.85는 관찰한 own save entryUrl과 정확히 같은 URL/제목의 본인 관리 행만 대조해 번호를 얻고 읽기 전용 관리 글 제목으로 영수증을 확인합니다. 저장 응답이 없으면 과거 목록에서 URL을 추론하지 않습니다. 첫 글은 본인 결과 번호 확인 후 결과만 복구하고, 수정 뒤 별도 합성1건으로 자동 연결을 검수합니다.

### 2026-10-22 v1.85 배포 — 저장 응답 보존 추가·15번 결과 복구 (Claude Code 윈도우, Codex 작업 이어받음)
- Codex가 크레딧 제한으로 멈춘 v1.85를 이어받음(주인님 지시). 남아 있던 실패 테스트 1개의 원인 = 저장 직후 화면 이동으로 응답 본문을 잃음 → `watchPublication`이 `Network.enable` 뒤 `Network.configureDurableMessages`(1MB/256KB, 미지원 브라우저는 기존 동작)를 켜도록 추가(`extension/tistory-publication.js`). 전체 157개 통과, tsc·빌드 통과, 진단 파일 `extension/result-observer.*` 삭제.
- 15번(v1.85 검수 글): 관리 목록 읽기 확인 — 제목 일치 1건·번호 231·비공개·중복 없음 → 서버 `published` 처리와 같은 조건(본인·같은 실행 번호·state=uncertain)으로 DB 결과만 복구(`url …/231`, `manualRecovery` 표시). **자동 성공 근거로 세지 않음.** 재발행 0.
- 배포 `dpl_Gt2BLBWf1k7Mo9jvvcCqVqQ5wZgr` Ready, DB/확장/ZIP v1.85, `check-extension-release` OK, 운영 ZIP 파일 15개 내용이 로컬과 동일, 운영 화면 v1.85 확인(웨일).
- **남은 일: 새 합성 원고 1건으로 실제 비공개 자동 발행 → 주소 자동 기록 확인**(회원 PC에 v1.85 확장 설치·연결 필요). 확인 전에는 「자동 결과 기록 완료」로 표시하지 않는다.
- 발견: `scripts/sync-program-version.mjs`가 다운로드 주소를 옛 `tistory-auto-blog-pearl.vercel.app`로 고정해 DB에 옛 주소가 들어감(지금은 옛 주소도 정상). 옛 주소 정리 때 새 주소 `tistory-auto-blog.buylife.xyz`로 바꿀 것 — 미처리.

### 2026-10-22 v1.85 실제 자동 기록 검수 완료 (Claude Code 윈도우, 웨일)
- 웨일에 운영 v1.85 확장을 설치·연결(주인님, 관리자 계정 토큰) → 관리자 계정에 비공개 합성 원고 16번 생성 → 글 화면 발행 설정을 **비공개**로 바꾸고 「비공개 자동 포스팅 시작」.
- 결과(약 30초): 입력 completed → 자동 state `published`, url `https://buylifemall.tistory.com/232` **자동 기록**(수동 복구 아님). 티스토리 관리 목록: 같은 제목 1건·232번·비공개·12:12 저장, 중복 없음. 웹 화면 「실제 발행 완료 · 2026.10.22 오후 12:13:01」.
- 시험 글: 230(14번)·231(15번)·232(16번) 모두 비공개. 정리(삭제)는 주인님 판단.
- 참고: 같은 시각 시험 계정(naver) 토큰 2개가 다른 브라우저의 확장에서 계속 사용 중이었음(Codex 검수용 확장으로 추정). 시험 계정 글을 자동 포스팅으로 보내면 그쪽 확장이 가져갈 수 있으니 검수 때 계정·브라우저를 구분할 것.
- 미시험: 공개·예약·이미지 포함 자동 발행.
- 2026-10-22 처리: `scripts/sync-program-version.mjs` 다운로드 주소를 새 주소 `https://tistory-auto-blog.buylife.xyz/downloads/tistory-auto-blog-extension-latest.zip`로 변경, DB 재동기화·`check-extension-release` OK(빌드 없음). 확장의 옛·새 주소 허용 목록은 그대로 둠.
- 2026-10-22 관찰: 엣지를 닫은 뒤에도 시험 계정(naver) 확장 토큰 1개가 계속 사용됨(03:17 기준) — 엣지가 아닌 다른 브라우저/PC에 시험 계정으로 연결된 티스토리 확장이 켜져 있음. 시험 계정 글 자동 포스팅 검수 전에 그 확장을 확인할 것.

## 2026-10-22 v1.86 (Claude Code 윈도우·웨일) — BLC-12 검증 부품 적용
- **처리:** 글감 URL 수집 보안(공용 `safe-fetch` 사본, 15초·3MB), 생성 결과 연도 보정(공용 `year-policy` 사본 — 제목·태그·주제 후보·쇼츠 후보·요약·본문). 확장·TinyMCE·태그·예약·자동 발행 변경 없음. 상세: [플랜](PLAN_20261022_BLC12_VERIFIED_PARTS.md).
- **검수:** 시험 3(새)+148 통과, tsc 0, 빌드·배포 Ready, DB/확장/ZIP v1.86 OK. 웨일: 내부 주소 거절 안내, 위키백과 주소 주제 1건 수집(OpenAI 1회, 시험 계정 키). 시험으로 수집한 주제 1건(「캠핑의 역사와 정의…」)은 남겨 둠(30일 자동 삭제 대상).
- **남은 후보:** 출처 객체(소유자·만료·원본 주소를 원고까지), RSS 안전 해석(에이전트 `rss.ts`), 글 생성 AI 호출 시간 제한(검증된 기준 없음 — SEO도 없음), `tests/publication-page.test.cjs`가 test 스크립트에 연결되지 않음, AGENTS.md 본문 하단 「진행 상태」 표가 옛 내용(조사 단계)으로 남아 있음.

## 2026-10-22 (Claude Code 윈도우) — 남은 후보 4개 처리 ⏳ 미배포 대기
- **처리:** AGENTS.md 맨 위 「미배포 대기」 항목(RSS 안전 해석·글 생성 150초 제한·시험 연결·옛 진행 상태 표 안내). 새 배포 지침에 따라 배포하지 않고 모아 둠.
- **판단:** 「RSS 안전 해석」은 에이전트 `rss.ts`를 통째로 가져오지 않고, 티스토리 해석기에서 실제로 문제가 되는 3곳만 고침(과제 조건 「실제 변경 없는 부품은 작업하지 않음」). NewsBlur 경로는 고정 주소 API 응답이라 변경 없음. AI 시간 제한은 검증된 공용 기준이 없어 이 프로그램 안에서만 적용(공용화는 다른 프로그램에서도 검증된 뒤 BLC-13 후보).
- **남은 후보:** 출처 객체(소유자·만료·원본 주소를 원고까지) — DB 변경이 필요해 별도 플랜으로 주인님께 보고.

## 2026-10-22 v1.87 (Claude Code 윈도우·웨일) — 글감 출처 + 모아 둔 수정 4가지 배포
- **처리:** AGENTS.md 맨 위 v1.87 항목. DB 변경은 `tistory_posts.source` 빈 칸 1개 추가(주인님 승인, 웨일 Supabase SQL 편집기로 운영 적용·칸 확인).
- **검수:** 위 항목. 첫 생성 시도는 웨일 탭의 로그인 정보가 맞지 않아 401로 막힘(AI 호출 전, 비용 없음) — 알림 창을 주인님이 닫은 뒤 로그인 확인(200) 후 다시 생성해 통과. 시험 글 17번과 글감 1건은 남겨 둠(30일 자동 삭제 대상).
- **남은 후보:** 글감 출처를 원고 본문 근거(인용)로까지 쓰는 기능은 없음(지금은 표시·추적만). 이미지 장수 최솟값이 1이라 이미지 없이 글을 만들 수 없음 — 시험 비용을 줄이려면 0장 선택지 검토.

## 2026-10-23 (Claude Code 윈도우·웨일) — v1.88 「이미지 0장」·「글감 출처를 본문 근거로」 실제 생성 확인
- **방법:** 글감 「캠핑의 역사와 장비: 야외 레크리에이션의 모든 것」(`ec2fddbc`, 위키백과 HTTP 수집) → 「이 주제로 글쓰기」 → 이미지 0장·OpenAI gpt-4o-mini(시험 계정 본인 키, 1회, 약 5원) → 글 18번.
- **결과:** 본문 `<img>` 0개(이미지 키 미사용) ✅, `tistory_posts.source`에 글감 번호·위키백과 주소·모은 날·만료일 저장 ✅, 첫 문장이 글감 요약과 거의 같고 「역사 → 필수 장비 → 야영지 종류」 구성이 요약을 따름 ✅.
- **발견(후보, 미처리):** ① 글감의 구체 사실(「영국의 토머스 히람 홀딩」)이 「오래전부터」로 흐려짐 — 「자료에 없는 사실은 지어내지 말라」 지시와 함께 「자료의 사실은 살려 쓰라」를 넣는 보완 검토 ② 본문 1,219자로 화면 분량(1,000단어)보다 짧음 ③ 소제목 바로 아래 같은 문구의 작은 제목이 한 번 더 나오는 곳 2군데(예: 「캠핑 장비: 필수 아이템과 선택 가이드」) — gpt-4o-mini 특성인지 지시문 문제인지 확인 필요.

## 2026-10-23 (Claude Code 윈도우·웨일) — v1.90 글 품질 보완 실검수(글 19번)
- 같은 조건(글감 「캠핑의 역사」, 이미지 0장, gpt-4o-mini, 시험 계정 본인 키 1회 약 5원)으로 글 18번(전)과 19번(후) 비교: 구체 사실 「영국의 토머스 히람 홀딩」 흐려짐 → 첫 문장·소제목에 살려 씀 ✅ / 소제목과 같은 작은 제목 2군데 → 0 ✅ / 분량 1,219자 → 1,800자(공백 제외 1,389자), 목표(공백 제외 약 3,500자) 미달.
- **남은 후보(주인님 결정 대기):** (가) 목표의 60% 미만이면 문단 보충 AI 호출 1회 추가(비용·시간 증가, 300초 안 계산 필요) (나) 글쓰기 화면 모델 설명에 「긴 글은 GPT-4.1 이상 권장」 안내(비용 없음).

## 2026-10-23 (Claude Code 윈도우) — 본문 기본 모델 확인(주인님 지시 「4.1을 기본 모델로」)
- 코드 기본값은 원래 `gpt-4.1`(`utils/ai/contentModels.ts` OpenAI 기본, 서버 자동 생성도 모델 미지정 시 4.1). 글쓰기 화면은 마지막 선택을 브라우저 `localStorage` `tistory-auto-blog:model-selection`에 기억해 다음에도 씀 — 시험 계정 웨일에 시험 비용 절감용 `gpt-4o-mini`·0장이 남아 있었음 → 화면에서 GPT-4.1·3장으로 되돌려 저장 확인. 코드 변경 없음.
- 따라서 v1.90 기록의 분량 후보 (가) 보충 호출·(나) 4.1 권장 안내는 진행하지 않음(분량 부족은 4o-mini 선택 때 생긴 문제).

## 2026-10-23 (Claude Code 윈도우·웨일) — ⑩ GPT-4.1 분량 실측(글 20번, 주인님 승인 1회)
- 같은 조건(글감 「캠핑의 역사와 장비」 `ec2fddbc`, 이미지 0장, 1,000단어, 전문적)에서 본문 모델만 **gpt-4.1**(시험 계정 본인 OpenAI 키, 1회, 약 50~60원) → 글 20번: 공백 포함 2,723자·**공백 제외 2,097자**(19번 4o-mini 1,389자의 약 1.5배)·띄어쓰기 단어 약 630개·소제목 4·이미지 0. 발행 안 함.
- **판정:** 목표(공백 제외 약 3,500자)의 59.9% — 「4.1이면 충분」이라 보기엔 경계선. 4.1도 「1,000단어」 요청에 약 63%만 씀.
- **남은 선택(주인님 결정 대기):** (가) 목표의 60% 미만이면 문단 보충 호출 1회 (나) 지시문에서 소제목마다 최소 분량을 정해 한 번에 길게 쓰게 함(호출 수 그대로, 확인 시험 1회 필요) (다) 지금대로 두고 화면 분량 설명만 「실제로는 요청의 약 60~70%」로 정직하게 안내.

## 2026-10-23 (Claude Code 윈도우, 블로그 전담 `claude-win-20261023-seo-bg`) — ⏳ 미배포 대기: 30일 정리 회원별 기록
- 매일 30일 정리 크론이 **실제로 지운 것만** 회원별로 세어 `usage_logs`(action `cleanup_expired`)에 한 줄씩 남김 — 메인 관리자 「30일 자동 정리」 표·「운영 상태」 진행률용. 공용 기준 `cleanup-usage-log`(기준 `four-cut-comics/src/lib/cleanupUsageLog.ts`) 사본을 `check-shared-modules.mjs --sync`로 받음(직접 고치지 않음). 미리 보기(`?dry=1`)는 기록 안 함, 기록 실패해도 정리는 계속. 다음 배포 때 함께(버전 +0.01).

## 2026-10-23 (Claude Code 윈도우, 블로그 전담 `claude-win-20261023-blog2`) — ⏳ 미배포 대기: 긴 글 분량 지시문 보강 (나) + 실측(글 저장 안 함, 주인님 승인 1회)
- 바꾼 것: `utils/news/lengthPlan.ts`(새) — 목표 글자 수(단어×3.5, 없으면 2,000자)를 문단 4개로 나누고 단락 1개≈250자로 문단마다 단락 수 계산(1,000단어 → 단락 4개). `utils/news/generator.ts` 지시문을 「문단마다 ### 작은 제목 1개 + 단락 N개, 단락마다 3~4문장·예시/수치/방법」 개수 구조로, 「약 N단어」 → 「공백 제외 약 N자」, `###` 「정확히 3번」 → 「문단마다 1개(총 4개)」. 시험 `test:post-source`에 단락 수 계산 1개 추가(7 통과), tsc·extension 86·extension-api 44·shorts 18·publication 9·blc12 3·collect-safety 3 통과.
- **실측(GPT-4.1 1회, 시험 계정 본인 키, 로컬 실행·DB 저장 안 함, 글 20번과 같은 조건 — 글감 `ec2fddbc`·1,000단어·전문적·이미지 0장):** 공백 제외 **2,276자 = 목표 3,500자의 65%**(글 20번 2,097자 → +8.5%). 소제목 4·작은 제목 4·목록 8. **단락 수는 문단마다 정확히 4개로 지켰지만 단락 하나가 50~140자로 짧음**(문단별 공백 제외 526/470/507/538자). → 통과 기준(약 3,000자, 85%) **미달**.
- 판단: 지시문만으로는 GPT-4.1이 단락을 짧게 쓰는 습관을 넘지 못함. 구조(문단마다 ### 1개)는 좋아져 코드는 유지. **남은 선택(주인님 결정 대기):** (가) 결과가 목표의 85% 미만이면 문단을 늘리는 보충 호출 1회 추가(호출 2회 → 회원 비용 약 2배 이하) (다) 지금대로 두고 화면 분량 설명을 「실제로는 요청의 약 65%」로 정직하게 안내.
- 미배포 대기: 다음 티스토리 배포 v1.92 때 함께(코드·manifest·ZIP·DB). 확장 코드 변경 없음.
- **2차 조정·재실측(같은 날, 주인님 「(나)로 하기로 하지 않았나」 → (나) 안에서 다듬기 승인, GPT-4.1 1회 추가):** 1차에서 AI가 단락 「개수」는 정확히 지키고 단락 길이만 짧았으므로(평균 약 110자) `CHARS_PER_UNIT` 250 → **120**(1,000단어 → 문단마다 단락 7개), 지시문의 「공백 제외 약 250자」 표기는 뺌(숫자가 단락을 짧게 만들 수 있어). 같은 조건 재실측: 공백 제외 **3,104자 = 목표의 88.7% → 통과(기준 85%)**. 문단별 766/677/662/745자·단락 7/6/6/6·소제목 4·작은 제목 4·목록 16. 저장 안 함. (가)/(다)는 필요 없어짐.

## 2026-10-26 v1.93 — 보안 업데이트·운영 반영(Codex)

- Next.js/eslint-config-next16.4.2·sharp0.35.5 적용, React19.2.4 유지. 코드 c0e151740; 새 UI/게시 엔진을 만들지 않았고 기존 작업을 보존했습니다.
- 무료 검사175개·tsc·로컬빌드 통과 → 팀 빌드0 확인 뒤 한 곳씩 배포 → READY/공식alias·HTTP 버전·인증 응답·DB/확장/라이브ZIP v1.93 OK. 최근15분 운영 오류 기록0.
- Vercel 빌드1회(인수인계 앱별1회 승인), AI/이미지/영상 생성0. 운영 ref esgxyikcnnvmlhygjkth의 programs 해당1행만 이전버전/예상다운로드URL 조건으로 갱신했고 배포 도우미의 ops집계 갱신 포함. 회원원고/키/연결/권한/스키마 변경0, 실제 입력/발행/예약0.
- 기존 분량 지시문 대기 fef7491d6·756a2ca7a도 이번 배포 포함을 확인했습니다. 기존 AI 품질 실측은 당시 기록이며 이번 재생성은0입니다.
- [세 앱 공통 근거](../../docs/analysis-blog-consolidation-20261020/evidence/blog-security-batch-20261026.json)·[이 앱 검사](../../docs/analysis-blog-consolidation-20261020/evidence/tistory-auto-blog-security-tests-20261026.json). 실제 회원 화면/확장 설치본 검수는 별도입니다.

## 2026-11-01 v1.94 사용법 「✨ 새로 생긴 기능」 카드 (맥미니 `claude-mac-20261101-blog`, 주인님 승인 바로 배포)
- 블로그 정리 뒤 남은 프로그램의 소구점을 사용법(/guide) 맨 위 카드로 안내(기능·설명·「📍 어디서」 실제 메뉴 이름·💡 팁·⚠️ 주의). 컴포넌트 `GuideHighlights.tsx`(블로그 5개 공통 사본, 인라인 스타일). 메인 사이트 소개 문구도 같은 소구점으로 갱신(SQL `docs/program-descriptions/blog-copy-2026-11-01.sql`, DB만). tsc 통과.
