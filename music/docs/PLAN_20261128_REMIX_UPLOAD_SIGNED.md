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
| 업로드 뒤 창 닫힘(행 없음) | 이번 최소 수정에서는 남습니다. 회원 본인 폴더이고 50MB 이하입니다. 후속 후보로 30일 정리에 「행이 가리키지 않는 30일 지난 `remix-sources` 파일」 단계를 추가합니다(별도 승인). |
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

## 참고 (범위 밖)

- 올린 파일 길이: 지금은 기본값을 목표로 둡니다. 브라우저 `<audio>`의 `duration`을 함께 넘기면 커버 자동 연장 판단이 정확해집니다(작은 후속 후보).
- 비용: 이번 설계 0. 구현 뒤 빌드 1회. 실호출은 별도 승인입니다.
