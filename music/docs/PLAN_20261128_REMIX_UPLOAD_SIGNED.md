# 리믹스 파일 올리기 413 — 서명 업로드로 바꾸는 최소 수정 설계 (2026-11-28, Claude-music · Master `MUSIC-REMIX-UPLOAD-413-DESIGN`)

- 범위: 읽기와 설계만 했습니다. 코드·업로드·유료 호출·운영 변경·배포는 0입니다.
- 근거: 유료 재시험 `docs/evidence/remix-paid-retest-20261128.json`. 운영 `POST /remix/new` 413 「Body exceeded 1 MB limit」, 시험 파일 3.45MB.
- 제외한 안: `serverActions.bodySizeLimit`만 올리기(Master 지시). 올려도 Vercel 함수 요청 본문 한도(약 4.5MB)에 다시 걸립니다.

## 지금 흐름 (읽은 코드)

| 단계 | 위치 | 지금 동작 | 문제 |
|---|---|---|---|
| 파일 고르기 | `components/remix/RemixForm.tsx` 111~118줄 | `accept="audio/*"`, 안내 「최대 50MB」 | 브라우저 쪽 크기·형식 검사 없음 |
| 보내기 | 같은 파일 `handleSubmit` 57~79줄 | 파일을 FormData째 서버 액션 `createRemixAction`으로 | 1MB 넘으면 Next가 413 → 액션 호출이 **예외**를 던짐. `try/finally`뿐이라 오류 안내가 안 뜸(버튼만 다시 켜짐) |
| 서버 검사 | `lib/actions/remix.ts` 168~174줄 | 파일 있음·`MAX_SOURCE_FILE_BYTES`(29줄, 50MB) | 형식 검사 없음(확장자만 경로에 사용) |
| 저장 | 같은 파일 176~186줄 | 회원 세션 클라이언트로 `music-audio/{user}/remix-sources/{시각}.{ext}` 업로드 | 413 때문에 여기까지 오지 못함 |
| 원곡 행 | 188~201줄 | `music_remix_sources`(kind `upload`, `audio_url` 공개 주소 형식 = 파일 위치) | — |
| Suno 전달 | 아래쪽 | 24시간 서명 주소(`signStorageUrl`, `SUNO_FETCH_TTL_SECONDS`) | 그대로 둡니다 |
| 목표 길이 | 90줄 | 올린 파일은 기본값(`DEFAULT_REMIX_DURATION_SECONDS`) | 이번 범위 밖(아래 참고) |

- 저장소 정책(운영 읽기): `music-audio`는 비공개이고 `insert/select/update/delete` 모두 `auth.uid() = 첫 폴더`입니다. 회원 소유 경로 규칙은 이미 있습니다.
- 프로젝트 업로드 한도: 50MB(지출 상한 유지 결정, v1.41). 화면 안내 50MB와 같습니다.
- 30일 정리: `app/api/cron/cleanup/route.ts` 4단계가 리믹스가 없는 30일 지난 원곡 행을 지우면서 `/remix-sources/` 파일도 지웁니다. **원곡 행이 없는 파일(올린 뒤 창을 닫은 경우)은 지우지 못합니다.**

## 재사용할 기준

- `ai-video-studio/app/api/generations/upload/route.ts` + `components/studio/UploadVideoCard.tsx`(v1.30, 운영 중).
  - 순서: `start`(권리·크기·형식 검사 → `createSignedUploadUrl`) → 브라우저 `uploadToSignedUrl` → `finish`(올라간 파일을 `list`로 크기까지 확인 → 행 저장) → 실패 시 `cancel`(행이 없는 내 파일만 지움).
- music은 이 순서를 서버 액션 두 개로 옮깁니다. 서버 액션에 오가는 것은 작은 JSON뿐이라 1MB 한도와 관계없습니다. 새 API 경로·DB 구조·환경변수는 추가하지 않습니다.

## 최소 수정

1. **새 파일 `lib/remixUpload.ts`(순수 함수)**
   - 허용 형식 `mp3·wav·m4a·aac·flac·ogg`(확장자 + `audio/*`), 크기 1바이트~50MB.
   - 경로 규칙 `^{user}/remix-sources/{uuid}\.{ext}$`.
   - 한국어 오류 문구.
2. **`lib/actions/remix.ts`**
   - `startRemixUploadAction({ name, size, type })`
     - `requireProgramAccess()` 뒤 1번 검사를 하고, `createAdminClient().storage.from("music-audio").createSignedUploadUrl(경로)`.
     - `{ path, token }`을 돌려줍니다.
   - `createRemixAction`의 파일 가지(168~201줄)를 `uploadedPath` 가지로 바꿉니다.
     - 경로가 본인 규칙에 맞는지 확인합니다.
     - `list({user}/remix-sources)`로 그 파일이 있고 크기가 50MB 이하인지 확인합니다. 없으면 「올린 파일을 찾지 못했습니다」.
     - 그 뒤 원곡 행 저장 → 이하 기존 흐름 그대로입니다.
     - 행 저장 전에 실패하면 그 파일을 지웁니다.
   - `cancelRemixUploadAction(path)`: 본인 규칙 경로이고 그 주소를 가리키는 원곡 행이 없을 때만 지웁니다.
3. **`components/remix/RemixForm.tsx`**
   - 브라우저에서 크기·형식을 먼저 검사합니다(서버와 같은 `remixUpload.ts`).
   - 순서: `start` → `createClient().storage.from("music-audio").uploadToSignedUrl(path, token, file)` → FormData에서 파일을 빼고 `uploadedPath`를 넣어 `createRemixAction`.
   - 「올리는 중…」 표시를 넣습니다.
   - **모든 호출을 `try/catch`로 감싸** 실패하면 `setError`(413·연결 끊김 포함)를 띄웁니다.
   - 리믹스 생성 전에 실패하면 `cancel`을 부릅니다.
   - 안내 문구는 「mp3·wav·m4a·flac 등, 최대 50MB」로 바꿉니다.
4. **새 시험 `tests/remixUpload.test.mjs`**
   - 형식·크기 경계(0, 50MB, 50MB+1).
   - 남의 경로·`..`·다른 폴더 거절.
5. **문서**: `docs/IMPROVEMENTS.md` 2026-11-28 줄, `AGENTS.md` 버전 절, `lib/version.ts`·DB `programs.version`(배포 때 v1.66).

### 바꾸지 않는 것

- 내 곡·MR·매시업 원곡 경로
- Suno 24시간 서명 주소
- 웹훅·저장 잠금·30일 정리 코드
- 저장소 정책·DB 구조
- 다른 리믹스 방식

## 허용 파일 (점유 등록 대상)

- `music/lib/remixUpload.ts`(새 파일)
- `music/tests/remixUpload.test.mjs`(새 파일)
- `music/lib/actions/remix.ts`
- `music/components/remix/RemixForm.tsx`
- `music/docs/IMPROVEMENTS.md`, `music/AGENTS.md`, `music/docs/PLAN_20261128_REMIX_UPLOAD_SIGNED.md`
- 배포 때만: `music/lib/version.ts`, DB `programs.version`(`music-automation`)

## 실패 정리와 보관

| 상황 | 처리 |
|---|---|
| 브라우저 검사 실패 | 주소 발급·업로드 0 |
| 업로드 실패(연결·50MB 초과 413) | 오류 안내, `cancel`(파일이 없으면 할 일 없음) |
| 업로드 뒤 `createRemixAction` 실패(키 없음 등) | 원곡 행이 이미 저장됐으면 그대로 둡니다(지금과 같음, 30일 정리 4단계가 지움). 행 저장 전 실패면 서버가 파일을 지웁니다. |
| 업로드 뒤 창 닫힘(행 없음) | **보완(아래 「보관·재시도 보완」 2절)**: 30일 정리에 행 없는 올리기 파일 단계를 최소안에 넣습니다. 처음 설계의 「남겨 둠」은 보관 규칙 밖 파일이 생기므로 철회합니다. |
| 보관 기간 | 지금과 같습니다. 원곡 행 30일, 관리자·시험 계정 제외(`retention_exempt`). |

## 검수 계획

1. 로컬: 시험 전체·`tsc`·`npm run build`(무료)
2. Mac 독립 읽기 검수(Master 배정)
3. 배포 1회(Vercel 빌드 1, 주인님 승인·팀 순번)
4. 운영 확인
   - 3.45MB 파일 올리기 → 원곡 행·파일 경로 확인
   - 50MB 넘는 파일 → 브라우저 거절 안내
   - 연결 끊김 흉내 → 오류 안내
   - 업로드까지만 하면 Suno 호출이 없어 무료입니다.
5. 새 작사 리믹스 실호출 1회
   - Suno 약 12크레딧 + 시험 계정 OpenAI 1회
   - 별도 유료 승인을 받습니다.
   - 원곡 길이를 모르는 올린 파일이라 자동 연장도 이때 함께 관찰될 수 있습니다.

## 보관·재시도 보완 (2026-11-28, Master `MUSIC-REMIX-UPLOAD-413-DESIGN-FOLLOWUP`)

- 범위: 읽기와 이 문서 한 개만 고쳤습니다. 제품 코드·운영 설정·DB·업로드·유료 호출·빌드·배포는 0입니다.
- 읽은 근거
  - music: `lib/actions/remix.ts` 168~201줄(지금은 원곡 행을 **API 키 확인보다 먼저** 저장함), `app/api/cron/cleanup/route.ts` 4단계, `supabase/migrations/0002_storage.sql`(회원 폴더 정책), `0009_wav_bucket_size_limit.sql`(버킷 한도 200MB).
  - 공용: `lib/storage/storageQuota.ts`(공용 기준 코드 `storage-quota-client`, DB `member_storage_check`), `docs/HANDOFF_20261111_STORAGE_WIDGET_ROLLOUT.md` §8, `docs/PLAN_20261111_MEMBER_STORAGE_QUOTA.md`(경로 첫 폴더 = 회원 번호인 파일을 회원 사용량으로 셈).
  - 기준 구현: `ai-video-studio/app/api/generations/upload/route.ts`(start·finish·cancel), `ai-video-studio/lib/uploadOrphans.ts`·정리 라우트(행 없는 올리기 파일을 하루 뒤 지움).
- 확인한 사실
  - music에는 지금 회원 용량 검사가 **없습니다**(`storageQuota` 사본 없음). 롤아웃 문서 §8은 음악 프로그램도 다음 배포 때 붙이라고 정해 두었습니다.
  - Supabase 서명 업로드 주소는 기본이 덮어쓰기 금지라, 같은 경로에 두 번 올리면 두 번째가 실패합니다. 실제 크기는 프로젝트 한도 50MB에서 먼저 막힙니다.

### 1. 사전 승인·용량·형식·경로를 어디서 강제하는가

| 검사 | 브라우저 | `startRemixUploadAction`(주소 발급) | `createRemixAction` 완료 가지(유료 호출 전) |
|---|---|---|---|
| 로그인·프로그램 권한 | — | `requireProgramAccess()` | `requireProgramAccess()`(지금과 같음) |
| API 키(OpenAI·Suno) | — | **먼저 확인**(없으면 주소를 주지 않아 파일이 생기지 않음) | 다시 확인 |
| 형식(확장자 6종 + `audio/*`) | 미리 검사(안내용) | 신고한 이름·형식 검사 | **경로 확장자 재검사 + 저장소 `list` 메타의 `mimetype`이 `audio/`로 시작하는지 확인** |
| 크기 1B~50MB | 미리 검사 | 신고한 크기 검사 | **저장소 `list` 메타의 실제 바이트**로 재검사(신고값을 믿지 않음) |
| 회원 용량 | — | `checkStorageQuota(admin, uid, 신고 크기)` | `checkStorageQuota(admin, uid, 실제 바이트)` — Suno·OpenAI 호출 전 |
| 경로 | — | 서버가 `{uid}/remix-sources/{uuid}.{ext}`를 직접 만듦 | `^{uid}/remix-sources/{uuid}\.(mp3\|wav\|m4a\|aac\|flac\|ogg)$` 정규식, `..`·다른 폴더·남의 번호 거절 |

- 완료 가지 순서: 권한 → 키 → 경로 정규식 → 실제 파일·바이트·형식 → 용량 → 원곡 행 저장 → 이하 기존 흐름.
- 완료 가지의 검사에서 막히면(형식·크기·용량) 그 파일을 서버가 지우고 안내합니다(행이 없을 때만).
- 지금 코드의 「행 먼저 저장 → 키 없음」 순서는 올린 파일 가지에서만 키 확인을 앞으로 옮깁니다. 다른 가지(내 곡·MR)는 이번에 바꾸지 않습니다.
- 한계: 파일 내용(앞쪽 바이트)까지 열어 보지는 않습니다. 이름만 바꾼 가짜 파일은 Suno가 거절하고 실패 안내로 끝납니다. 내용 검사는 내려받기 비용이 들어 범위 밖입니다.
- 용량은 업로드 직후 바로 사용량에 잡히지 않을 수 있어(측정 주기), 완료 단계에서 실제 바이트를 더해 판정합니다. 이미 측정된 경우 조금 보수적으로(두 번 셈) 판정될 수 있습니다.
- 용량 검사가 DB 오류로 판정을 못 하면 공용 코드 규칙대로 허용합니다. 관리자·시험 계정·무제한 요금제는 항상 허용입니다.

### 2. 업로드 직후 창을 닫거나 완료 응답이 사라진 경우

| 상황 | 남는 것 | 30일 보관 | 회원 용량 |
|---|---|---|---|
| 업로드 뒤 완료를 부르기 전에 창 닫힘 | 행 없는 파일 | **새 5단계가 지움** | 지워지기 전까지 회원 사용량에 잡힘(경로 첫 폴더가 회원 번호) |
| 완료가 성공했는데 응답만 사라짐 | 원곡 행 + 리믹스 | 기존 3·4단계 그대로 | 그대로 |
| 완료 도중 서버가 끊김(행 저장 전) | 행 없는 파일 | 새 5단계 | 위와 같음 |

- 새 5단계(행 없는 올리기 파일, `ai-video-studio` 기준 그대로)
  - 대상: `{uid}/remix-sources/` 안에서 이름이 `{uuid}.{허용 확장자}`인 파일만.
  - 조건 세 가지를 모두 만족할 때만 지웁니다.
    1. 그 파일을 가리키는 `music_remix_sources.audio_url`이 없음
    2. 올라간 지 24시간이 지남(지금 올리는 중인 파일 보호, 서명 주소 유효 2시간보다 김)
    3. `retention_exempt` 회원이 아님
  - 예전 방식 파일(`{시각}.{ext}`)은 이름이 uuid가 아니라 건드리지 않습니다. 이들은 지금처럼 원곡 행과 함께 4단계가 지웁니다.
  - 행 목록을 못 읽으면 지우지 않습니다. 한 번에 최대 100개입니다.
  - 판정은 순수 함수(`lib/remixUpload.ts`의 `isOrphanRemixUpload`)로 두고 시험합니다.
- 기간 비교: 24시간(기준 구현과 같음, 추천) / 30일(생성 콘텐츠 기간과 같음). 행이 없는 파일은 회원이 볼 수 없는 자료라 24시간을 추천합니다. 둘 다 기존 보관 규칙 안입니다.

### 3. 완료(finish)와 취소(cancel)가 겹칠 때 연결된 원곡을 지우지 않는 조건

- 위험: 화면이 응답을 못 받아 취소를 부르는 순간, 서버에서는 완료가 원곡 행을 막 저장하는 중일 수 있습니다. 「행 없음 확인 → 삭제」 사이에 행이 생기면 원곡이 사라집니다.

| 안 | 방법 | 판단 |
|---|---|---|
| 가 | 화면 규칙: **완료(`createRemixAction`)를 한 번이라도 보낸 뒤에는 취소를 부르지 않음**. 취소는 업로드 실패·업로드 전 검사 실패 때만. 남은 파일은 5단계가 24시간 뒤 정리 | 추천. 겹침 자체가 생기지 않음 |
| 나 | 서버 취소가 행을 확인하고 지움(기준 구현 방식) | 가와 함께 둠. 단독으로는 아주 짧은 겹침 틈이 남음 |
| 다 | DB 잠금·상태 표로 완료와 취소를 줄 세움 | DB 변경 필요 → 별도 승인 |

- 최소안 = 가 + 나.
  - 서버 취소는 경로 정규식을 통과하고, 그 파일을 가리키는 원곡 행이 없을 때만 지웁니다.
  - 완료 쪽은 행 저장 직후 파일이 아직 있는지 한 번 더 확인합니다. 없으면 행을 지우고 「다시 올려 주세요」로 끝냅니다(Suno 호출 전이라 비용 없음).

### 4. 같은 제출을 다시 보냈을 때 중복 방지

- 위험: 두 번 누르기, 응답 유실 뒤 다시 누르기 → 원곡 행·리믹스가 두 벌 생기고 **Suno가 두 번 과금**됩니다(지금 코드도 같은 위험).

| 안 | 방법 | 막는 범위 | 판단 |
|---|---|---|---|
| 가 | 버튼 잠금(지금 `isPending`) | 같은 화면의 두 번 누르기 | 유지 |
| 나 | 올린 파일 경로(uuid)를 제출 번호로 씀. 완료 가지가 같은 회원·같은 `audio_url` 원곡 행을 먼저 찾고, 있으면 **새 리믹스를 만들지 않고 그 `sourceId`를 돌려줌**(화면은 그 원곡 화면으로 이동) | 응답 유실 뒤 다시 보내기, 새 창에서 같은 경로 재사용 | 추천(최소안) |
| 다 | 서명 주소 덮어쓰기 금지 | 같은 경로 두 번 올리기 | 기본값이라 추가 작업 없음 |
| 라 | DB에 `music_remix_sources(user_id, audio_url)` 부분 고유 색인 | 두 요청이 동시에 「없음」을 읽는 아주 짧은 틈까지 | DB 변경 → 별도 승인 |

- 「다시 시도」 버튼처럼 회원이 일부러 같은 원곡으로 새 리믹스를 더 만드는 것은 지금처럼 `sourceId` 가지(원곡 화면의 추가 생성)로 합니다. 같은 파일 경로로 새 제출을 받지 않으므로 둘이 섞이지 않습니다.
- 한계: 나 안은 동시에 들어온 두 요청이 모두 「행 없음」을 읽으면 막지 못합니다. 버튼 잠금이 있어 실제로는 드뭅니다. 완전히 막으려면 라 안이 필요합니다.

### 5. 최소안과 별도 승인 항목

| 구분 | 항목 | 필요한 것 |
|---|---|---|
| 최소안(기존 보관·용량 정책 안) | 1절 검사 표 전부(완료 단계 실제 바이트·형식·경로·용량, 키 확인 앞당김) | 코드만 |
| 최소안 | `storage-quota-client` 사본을 `music/lib/storage/storageQuota.ts`로 추가 | 공용 등록부 `scripts/check-shared-modules.mjs` `copies` 한 줄 — **music 밖 파일이라 Master 점유 조정 필요** |
| 최소안 | 2절 새 5단계(24시간, 행 없음, 열외 회원 제외) | `app/api/cron/cleanup/route.ts` 수정 — 처음 허용 파일 목록에 추가 |
| 최소안 | 3절 가+나, 4절 가+나+다 | 코드만 |
| 별도 승인 | 3절 다(DB 잠금·상태 표), 4절 라(부분 고유 색인) | 운영 DB 마이그레이션 |
| 별도 승인 | 파일 내용 검사(앞쪽 바이트 내려받기) | 저장소 전송 비용 |
| 별도 승인 | 5단계 기간을 30일로(추천 24시간 대신) | 주인님·Master 결정 |
| 별도 승인 | 새 작사 실호출 1회 | Suno 약 12크레딧 + OpenAI 1회 |

- 허용 파일 추가(처음 목록 + 아래 두 개)
  - `music/app/api/cron/cleanup/route.ts`
  - `music/lib/storage/storageQuota.ts`(공용 사본, `--sync`로만 만듦)
  - (Master 조정) `scripts/check-shared-modules.mjs` `storage-quota-client.copies` 한 줄
- 시험 추가(`tests/remixUpload.test.mjs`)
  - 고아 판정: uuid 아님·행 있음·24시간 안·열외 회원 → 지우지 않음
  - 완료 단계: 신고 크기와 실제 크기가 다를 때 실제 값으로 판정, `mimetype`이 오디오가 아니면 거절
  - 중복: 같은 경로 원곡 행이 있으면 Suno 호출 함수가 불리지 않음(모의)
  - 취소: 행이 있으면 지우지 않음

### 6. 검수 조건 (CX-MASTER-01 설계 검토 → 구현 뒤 CX-QA-01)

1. 설계 검토: 1~5절이 코드 근거(파일·줄)와 맞는지, 최소안이 DB 변경 없이 되는지.
2. 구현 뒤 로컬: 시험 전체·`tsc`·`npm run build`(무료).
3. Mac 독립 읽기 검수: 완료 가지 검사 순서(유료 호출 전 용량), 취소가 행 있는 파일을 지우지 않음, 5단계가 예전 방식 파일·열외 회원을 건드리지 않음.
4. 운영 무료 확인(배포 뒤, 시험 계정): 3.45MB 올리기 → 원곡 행·경로, 같은 제출 다시 보내기 → 리믹스 행 늘지 않음, 업로드만 하고 창 닫기 → 행 없는 파일이 다음 날 정리에서 지워짐(시험 계정은 열외라 일반 회원 흉내 대신 판정 함수 시험으로 대체).
5. 유료 실호출은 별도 승인 뒤 1회.

## 참고 (범위 밖)

- 올린 파일 길이: 지금은 기본값을 목표로 둡니다. 브라우저 `<audio>`의 `duration`을 함께 넘기면 커버 자동 연장 판단이 정확해집니다(작은 후속 후보).
- 비용: 이번 설계 0. 구현 뒤 빌드 1회. 실호출은 별도 승인입니다.
