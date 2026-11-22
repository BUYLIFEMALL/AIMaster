# Workspace Notion 한 층 ZIP 가져오기 독립 재검수

2026-11-23 KST · MacMini CX-QA-01 · 요청 `msg_cea232ce13d7`, 수락 `msg_69d1f29b22f7`. 코드 `82b4e2c76cb73e00323e7a2c7090600241fa2852`, DOM 시험 `cf1f3c3385603bd44f951302d248493abf950caa`. macOS Node v24.18.0.

## 판정

**FAIL · 데이터 보존 반례 있음.** 실제 ZIP의 브라우저 전처리만 PASS. 전체 가져오기 VERIFIED 제안은 보류한다.

| 범위 | 결과 |
| --- | --- |
| 두 고정 SHA의 패치 | PASS · `git show --check` 종료 0. |
| CSV 기본 사례 | PASS · 고정 소스에서 발췌한 실제 `notionCsvToDb`, CSV 및 날짜 파서. `12,900`은 12900과 `number_with_commas`, `가,나`는 텍스트, 통화 기호가 있는 혼합 열은 그대로 텍스트, 실제 다중 선택 예는 두 값으로 복원. 속성 ID `9000`→`1000` 순서에도 날짜 끝 `2025-10-03` 보존. |
| CSV 반례 | FAIL · 아래 쉼표 문장, 정밀도, 첫 열 이름 참조. |
| 첨부·그림 | 정적 확인 · 인식한 한 층 ZIP의 Markdown 링크·그림은 자리 안내를 쓰고, HTML·표의 파일 경로 등에 자리가 없으면 별도 안내 페이지로 보낸다. 일반 첨부와 용량 초과 안내는 미리 만든 동일한 블록 ID를 쓰며 Markdown의 다음 참조가 이를 가리킨다. 아래 폴더 경계와 HTML 링크 위치는 추가 통합 확인 필요. |
| `omitted` 및 정리 | 정적 확인 · 안내 문자열 입력으로 쓰이며 파일 접근 경로에는 들어가지 않는다. 실제 파일은 기존 소유자·공간·작업 경계로 검증한다. 변환·트랜잭션 거절 시 이 요청이 기록한 ZIP 저장 파일을 파일 ID와 사용자 ID로 삭제 시도. 삭제 실패는 묵살된다. 직접 가져온 DOCX의 본문 이미지 정리는 별도 경로로 남는다. 실제 DB는 NOT_RUN. |
| 한 층 이외·DOM | 정적 확인 · `notionCsvToDb`와 안내 페이지는 한 층 분기에서만 실행한다. 일반 ZIP도 `omitted` 검증을 먼저 실행하므로 잘못된 부가 필드가 있으면 이전과 다른 오류가 날 수 있다. DOM 시험은 모의 전처리 응답을 `importFiles`에 전달하는 단언이며 독립 실행은 NOT_RUN. |

## 재현 및 개선 제안

- **P2 · 문장 쉼표가 선택 항목으로 바뀜.** [import.ts:428](../../ai-work-workspace/src/litpage/server/api/modules/import.ts:428). CSV `Name,Description`에 `A,"권역(서울, 경기)"`, `B,"지역(인천, 경기)"`를 넣으면 공통 조각 `경기)` 때문에 `multi_select`로 판정하고 `["권역(서울","경기)"]` 등으로 분리한다. 일반 문장은 텍스트로 보존하고 확인 가능한 선택지 근거가 있을 때 유형을 변환할 것을 제안한다.
- **P2 · 큰 정수 정밀도 손실.** [import.ts:423](../../ai-work-workspace/src/litpage/server/api/modules/import.ts:423). `Name,Price`에 `A,"9,007,199,254,740,993"`을 넣으면 마지막 자리가 2인 `9007199254740992`로 저장 모델이 바뀐다. 숫자 변환으로 원문과 동등한 값을 표현할 수 없는 열은 텍스트로 보존할 것을 제안한다.
- **P3 · 이전 첫 열 제목 손실 재현.** [import.ts:440](../../ai-work-workspace/src/litpage/server/api/modules/import.ts:440). 제목 끝에 U+E000, 숫자 1, U+E001을 주면 그 첫 열은 표식을 붙인 적이 없는데도 복구 루프가 제목 끝을 제거한다. 직전 검수와 같은 결과다.
- **P3 · 안내 메타데이터 타입·길이.** [import.ts:343](../../ai-work-workspace/src/litpage/server/api/modules/import.ts:343). 단독 변환 함수에 합성 `omitted` 항목의 사유를 문자열 대신 객체로 넣으면 조용히 제외하거나 정상 안내로 대체하지 않고 `TypeError`가 난다. 한글 400자 이름도 1204 UTF-8 바이트가 남았다. 사유는 허용 문자열만 받고 경로 길이는 실제 UTF-8 기준으로 검사할 것을 제안한다. 실제 요청 상태 코드는 NOT_RUN.
- **첨부 경계 · Windows 통합 시험 요청.** [import.ts:475](../../ai-work-workspace/src/litpage/server/api/modules/import.ts:475), [import.ts:668](../../ai-work-workspace/src/litpage/server/api/modules/import.ts:668). 두 최상위 Notion 이름의 페이지와 `assets/demo.bin`이 있는 작은 ZIP은 경로의 슬래시 때문에 한 층 분기와 누락 안내에 진입하지 않는다. 같은 구성이 큰 ZIP 경로라면 미지원 파일이 먼저 제거돼 분류가 달라질 수 있다. `Export/` 공통 폴더가 있는 큰 ZIP도 본문 항목 접두사만 떼고 누락 목록 접두사는 유지하므로 상대 Markdown 링크의 인라인 안내 대신 묶음 안내로 갈 수 있다. 작은/큰 ZIP 각각 같은 합성 입력으로 분류·안내 위치를 비교해 달라. HTML의 이미지/링크 경로에는 `missingLink` 콜백이 없으므로 묶음 안내가 남는지 별도 확인한다.

## 지정 ZIP 전처리

PASS · 고정 `prepareLargeZip`를 Node에서 직접 사용했다. 디스크의 입력 ZIP을 읽었고, 전처리 묶음은 모의 `uploadPages`에서 메모리 Blob으로 받아 해시만 계산했다. 모의 `job`·`put` 호출 0. 회원 원문·누락 파일 이름은 기록하지 않았다.

- 입력 SHA-256 `95997533060cb52d9382ff306b77dd9c84fc692cec8ade1ba4f9e6083b7612a3`
- 묶음 **509940바이트**, SHA-256 `d805137d46474e1b3688af61885639dc723c57a2a630a572973c1e4b23b74620`
- 누락 **1건**, 사유 `too_large`, **122975744바이트**. 전처리 그림 업로드 0.

제품 소스 수정·DB 통합·설치·빌드·운영 접속·배포·push·유료 호출은 실행하지 않았다.

## 2차 · `b315a87d8acaf81cf6c5190fd7428b8238c9d7df`

2026-11-23 KST · 요청 `msg_4d48512e3ad5`, 수락 `msg_9f6fe35d6515`. **FAIL · CSV 이전 반례는 통과, 누락 목록이 실제 ZIP의 변환 경로를 바꿀 수 있다.**

- **PASS 9, 국소 실행** — 고정 커밋의 CSV 변환기와 CSV·날짜·숫자 표시 함수를 발췌해 실행했다. 괄호 문장 보존, 큰 정수 텍스트 보존, 첫 열 표식 보존, 숫자 ID 날짜 범위, 숫자 12,900 표시, 통화 문자 보존, 확인 가능한 다중 선택 7건 통과. `omitted.reason` 객체는 제외, 한글 긴 이름은 UTF-8 1024바이트 이하 2건 통과. `git show --check` 종료 0.
- **P2 · `omitted`가 같은 ZIP의 분류와 가져오기 동작을 바꿈.** [import.ts:522](../../ai-work-workspace/src/litpage/server/api/modules/import.ts:522), [import.ts:717](../../ai-workspace/src/litpage/server/api/modules/import.ts:717). 같은 실제 엔트리 두 Notion 이름의 HTML과 `File.pdf`에서 빈 목록이면 한 층, `omitted: [{name:"fake/missing.bin",reason:"unsupported"}]` 하나를 넘기면 일반 ZIP으로 바뀌는 것을 고정 분류 함수에서 재현했다. 공급된 목록은 작은 ZIP에도 적용되고 해당 이름의 실제 존재는 입증되지 않는다. 정적 대조상 이때 한 층의 첨부 보존 대신 일반 PDF 페이지 변환이 선택되고, 누락 안내도 일반 분기에선 생성되지 않는다. 반대로 실제 폴더 속 미지원 항목도 두 경로를 모두 일반 ZIP으로 분류하면 동일성만 생기고 파일 안내는 사라진다. Windows에서 동일 ZIP으로 목록 유무 두 요청의 첨부 블록과 누락 안내를 대조할 것을 요청한다.
- **P3 · 날짜 표시와 명시 시간대.** [import.ts:413](../../ai-work-workspace/src/litpage/server/api/modules/import.ts:413), [import.ts:499](../../ai-work-workspace/src/litpage/server/api/modules/import.ts:499). `2025/07/15`는 날짜로 저장되어 기본 화면 포매터에서 `July 15, 2025`로 보인다. `2025-07-15 10:00 (GMT+9)`는 벽시계 10:00을 보존하지만 모델에 시간대가 남지 않고 기본 표시에서도 사라진다. 날짜 지역화가 의도라면 문서에서 문자 보존과 날짜 값 보존을 구분하고, 명시 시간대가 의미 있는 경우 텍스트로 남기거나 모델에 보존할 것을 제안한다.
- **NOT_RUN** — DB·DOM·실앱 시험. 지정 ZIP 전처리는 소스 변경이 없어 1차 지문 결과를 재사용했다. Windows 통합 시험 결과는 담당자 근거로만 참조했다.

## 3차 · `a7c4be7cb`

2026-11-23 KST · 요청 `msg_4d4ecdca5374`, 수락 `msg_a78ba29f506b`. **FAIL (P3 안내 누락). 앞선 P2 분류 변경과 P3 시간대 저장은 수정 확인.**

- **PASS 5 · ZIP 분류·경로.** 고정 `zipSpecs`·`isFlatExport`·`commonTop`를 발췌하고 ZIP 읽기·최종 블록 생성만 모의 처리했다. 가짜 경로가 있어도 같은 내부 문서 경로와 한 층 분기를 유지하고, 공통 폴더가 같은 방식으로 벗겨졌다. 실제 하위 폴더 미지원 파일과 공통 폴더 밖의 미지원 파일은 각각 안내 대상에 남았다. 폴더 내 그림은 이전 일반 ZIP 분기에 남았다.
- **PASS 3 · 날짜.** 고정 CSV 변환과 저장 인자 변환에서 시각의 `(GMT+9)`는 `time_zone: Asia/Seoul`을 전달했고, 명시 시간대 없는 시각에는 추가하지 않았다. 시각 없는 날짜의 명시 `(GMT+9)`는 원문 텍스트로 유지했다. 날짜 모양은 화면 포맷에 따른다는 명세 정정을 확인했다.
- **P3 · 공통 폴더 제거 때 같은 이름 두 파일 중 한 건의 안내가 사라진다.** [import.ts:743](../../ai-work-workspace/src/litpage/server/api/modules/import.ts:743). `Export/` 아래 Notion 문서 2개·PDF와 `Export/asset.bin`(3바이트), 바깥의 `asset.bin`(9바이트)을 넣는다. 공통 폴더 제거 뒤 작은 ZIP은 `entries` Map, 큰 ZIP은 `omitted` Map에서 두 경로가 모두 `asset.bin`으로 합쳐진다. 양쪽에서 안내 후보 1건(9바이트)만 남는 것을 국소 실행으로 재현했다. 본문 링크 확인용 상대 경로와 누락 파일 식별용 원본 경로를 따로 유지하거나, 충돌 시 원본 경로별 두 안내를 남길 것을 제안한다.
- 두 커밋 경계 앞뒤의 ZIP 재해시, 운영, DB·DOM·실앱은 실행하지 않았다. `git show --check` 종료 0. 제품 코드 미수정.

## 4차 · `3682fd9fa`

2026-11-23 KST · 요청 `msg_161ec066202a`, 수락 `msg_216ef308a799`. **누적 범위 `d5a730a91`~`3682fd9fa` FAIL (P3 링크의 파일 크기 오표기).** 3차의 안내 건수 충돌과 안쪽 링크 오표기는 수정 확인.

- **PASS · 같은 이름 두 파일의 안내 후보 보존.** 고정 `zipSpecs`·`resolveRel`을 발췌하고 ZIP 읽기·최종 블록 생성만 모의 처리했다. 작은 ZIP(실제 엔트리)·큰 ZIP(누락 목록) 모두 `Export/asset.bin` 3바이트를 `asset.bin`, 바깥의 `asset.bin` 9바이트를 `../asset.bin`으로 보존한다. 안쪽 문서의 `asset.bin` 링크는 3바이트 후보를 찾는다. 가짜 누락 경로로 한 층 분류가 바뀌지 않았고, 폴더 내 그림은 일반 경로에 남았다. 중첩 ZIP 안내 사유는 두 경로 모두 `nested_zip`.
- **FAIL · 안쪽 문서에서 바깥 파일을 상대 링크하면 잘못 연결됨.** [import.ts:600](../../ai-work-workspace/src/litpage/server/api/modules/import.ts:600), [import.ts:745](../../ai-work-workspace/src/litpage/server/api/modules/import.ts:745). 위 합성 자료의 `Export/Parent … .md`에 `[바깥 파일](../asset.bin)`을 넣으면, `resolveRel('', '../asset.bin')`가 빈 경로에서 `..`을 지워 안쪽 `asset.bin`(3바이트)을 선택한다. 의도한 파일은 바깥 9바이트다. 같은 이름의 안쪽 파일이 없으면 링크 자리에 안내가 없고 바깥 파일은 별도 목록에만 남는다. 작은·큰 경로 양쪽에서 조회 후보를 독립 재현했다. 원본 경로 기준으로 상대 링크를 풀고 안내용 식별자를 매칭하는 회귀를 요청한다.
- **NOT_RUN** · DB·운영·실앱·DOM 및 실제 ZIP 재처리. 기존 범위의 이전 근거를 재사용했다. `git show --check` 종료 0.

## 5차 · `e7c42d11d`

2026-11-23 KST · 요청 `msg_215cf01dc580`, 수락 `msg_10cffbc0b54c`. **누적 `d5a730a91`~`e7c42d11d` PASS (독립 검수 범위). 재현한 결함 기준 새 배포 차단 사항 없음.**

- **PASS · 4차 반례.** 고정 커밋의 경로 함수를 발췌해 실행했다. 안쪽 `asset.bin`은 3바이트, 바깥 `../asset.bin`은 9바이트, `../Export/asset.bin`은 다시 3바이트를 찾았다. 바깥 파일만 있는 경우에도 9바이트를 찾았다.
- **PASS · 경로·호환.** ZIP 원본 경로에서 계산한 독립 POSIX 기준과 14개 링크를 대조했다. 인코딩, 쿼리·앵커, 외부 주소, 중첩 상대 경로를 포함했다. 공통 폴더가 없는 한 층과 일반 ZIP은 기존 함수와 각각 같아 대조 28개 통과. 이미지, 하위 페이지, 일반 링크, 누락 안내, 최상위 링크 탐색의 5곳 연결을 정적으로 확인했다.
- **NOT_RUN** · DB·DOM·실앱·운영 및 ZIP 재처리. 담당자 Windows 44/44·관련 397건·실제 ZIP 셀 비교는 독립 실행에 합산하지 않았다. `git show --check` 종료 0.
