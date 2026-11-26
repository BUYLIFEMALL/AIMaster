# MOV-MVS-ARCHIVE-300

## 2026-11-26 Codex(Video) · CC-MOVIE-01

- 작업 세션 `codex-win-20261126-video`, 터미널 `term_76d68029-d4c1-47cb-990a-1fb20e5b6091`, 점유 `ac6bac8fd`. Master 배정 `msg_d0953eb178cf`, 범위와 검수 확인 `msg_b747306667fa`.
- 기준 앱 커밋 `92be99e8855e2c60577c2518b182983def1602ca`, 기준 앱 트리 `c09755e06d73ce3f2f298d5be85fb95ea1f57ed6`.
- 제출 앱 커밋 `f5d8b34893d1ca9c9f6baeb64100dd6642a33f78`, 제출 앱 트리 `66d2627df0988013d67e0542ad4c3ec5f1efb158`. 공용 저장공간 모듈 사본 등록 `94d04c26653806a5ecebe0ead671ea1092a6cba9`.
- 왼쪽 「장면 영상 제작」 아래 「보관함」을 추가했다. 데스크톱과 모바일 메뉴가 같은 링크를 사용하며 `/archive`에서 기존 보관본을 재생·다운로드·삭제할 수 있다. 최종 화면에서 저장하면 「보관함 열기」가 표시된다.
- 파일당 300MB는 기존 화면 단위에 맞춰 314,572,800바이트로 적용했다. 720p 162초 50.5MB 화면을 같은 비율로 환산하면 3분 약 56.1MB다. 실제 영상 크기는 해상도와 장면에 따라 달라진다.
- 일반 회원은 공용 `member_storage_check`로 신청 크기를 더했을 때의 저장공간을 판정한다. 관리자·시험 계정은 공용 정책에서 총량 무제한으로 판정한다. 저장을 마칠 때 신청 크기와 저장소 객체의 크기를 비교한다.

### 검수

- `npm test` 46/46, TypeScript 검사 통과. 모의 검수로 52,953,088바이트와 314,572,800바이트 저장 요청 허용, 314,572,801바이트 거절, 실제 파일 크기 일치·불일치 및 완료 재요청, 일반 계정 총량 초과 403, 관리자와 시험 계정의 무제한 판정, 비로그인 401과 「보관함」의 렌더링을 확인했다.
- `node scripts/check-shared-modules.mjs --module storage-quota-client` 사본 5곳 일치. 0번 규칙 저작권·AI 분석 금지 고지 검사 통과. 변경 범위의 `git diff --check` 통과.

### 운영 반영 대기

1. 현재 비공개 `music-video-studio` 버킷은 52,428,800바이트, MIME 형식은 `video/mp4`로 운영에서 읽기 확인했다. 프로젝트 전역 상한은 확인 대기다.
2. 주인님 승인 후 프로젝트 전역 상한이 314,572,800바이트 이상인지 먼저 확인한다. 전역 상한을 올려야 하면 별도 승인 대상으로 올린다. 대상 버킷의 크기 상한을 314,572,800바이트로 설정하면서 비공개와 `video/mp4` 제한을 유지한다. 상한을 되돌릴 때 쓸 값은 52,428,800바이트다. [Supabase 업로드 상한](https://supabase.com/docs/guides/storage/uploads/file-limits) · [버킷 설정 변경 API](https://supabase.com/docs/reference/javascript/file-buckets-updatebucket)
3. 승인된 빌드·배포 뒤 실제 Edge의 시험 계정으로 50.5MB 및 300MB MP4를 올리고, 초과 파일이 거절되는지 확인한다. 새로고침 뒤 기존·신규 영상 표시, 재생·내려받기, 시험 영상 삭제를 검수한다. 일반 회원 총량 초과 안내도 확인한다.
4. 이번 작업의 운영 설정 변경, 업로드, 빌드, 배포, 유료 호출, push는 0회다.

## 2026-11-27 운영 사전 점검

- 주인님 지시 「순서대로 작업 진행해」에 따라 보관함부터 착수했다. Master 순번 대조 요청 `msg_d12c4482af56`, 문서 점유 `61ded82ed`. 배포 후보 앱 트리 `66d2627df0988013d67e0542ad4c3ec5f1efb158`가 현재 앱 트리와 일치한다. Mac 독립 검수 49/49를 Master가 수락했다. [맥 검수 기록](MOV-MVS-ARCHIVE-300-QA-CX-QA-01.md)
- 운영 읽기 결과 `programs.version=v1.32`, 활성 상태. 대상 버킷은 비공개, `video/mp4`, 52,428,800바이트였다. 프로젝트 전체 한도는 미확인이다. Management API 읽기 자격이 세션에 연결돼 있지 않고, 실제 Edge는 Supabase 대시보드 로그인 화면까지 확인했다. [저장소 설정 조회 API](https://supabase.com/docs/reference/api/v1-get-storage-config)
- 합성 H.264 MP4 3개를 `%TEMP%/mvs-archive-qa-20261127-53e428d0`에 준비했다. `ffprobe`로 각 2초 및 52,953,088·314,572,800·314,572,801바이트를 확인했다. 파일은 승인된 크기 경계 검수에 사용한다. 제품 화면의 저장 흐름은 시험 프로젝트에서 만든 영상으로 별도 검수한다.
- 다음 순서는 로그인 뒤 AIMaster 프로젝트 전체 상한 확인, 적용 범위와 배포 순번 대조, 대상 버킷 300MiB 설정 및 운영 반영이다. 이번 회차 운영 설정 변경·업로드·빌드·배포는 0회다.

### 02:05 KST · 프로젝트 전체 상한 확인

- 2026-11-27 02:05:31 KST, 실제 Edge에서 로그인한 AIMaster 운영 프로젝트의 **Storage → Files → Settings → Global file size limit** 값이 **50 MB**임을 확인했다. 화면은 이 값이 모든 버킷의 업로드를 제한한다고 표시했다. 해당 화면을 읽은 뒤 Master에 회신했다(`msg_4169fd080b6a`). [Supabase 대시보드 설정](https://supabase.com/dashboard/project/esgxyikcnnvmlhygjkth/storage/files/settings) · [크기 제한 문서](https://supabase.com/docs/guides/storage/uploads/file-limits)
- 읽기 집계에서 버킷 46곳 중 개별 상한 미지정이 18곳, 개별 상한이 50MiB보다 높은 곳이 1곳이다. 뮤직비디오를 제외한 이 19곳은 전역 상한을 올리면 실제 파일 크기 허용 범위가 커질 수 있다. 읽기 집계에는 회원 파일이나 회원 정보가 포함되지 않았다.
- 보관함 300MiB 운영 반영에는 현재 전역 상한 조정이 선행돼야 한다. 전역값 변경 승인과 Master 운영 순번을 기다린다. Edge에서 설정 저장·실업로드·빌드·배포는 0회다.

### 02:16 KST · 운영 저장소 300MB 반영

- 주인님이 전역 상한 영향 보고를 인용해 「진행해」라고 승인했다. Master 알림 `msg_6fda4003272e`. 실제 Edge에서 02:12:57 KST에 AIMaster → Storage → Files → Settings의 전역값을 50 MB에서 **300 MB**로 저장했다. 저장 성공 메시지와 이어 연 버킷 설정의 전역 300 MB 표시를 확인했다.
- 02:16:44 KST에 같은 프로젝트의 `music-video-studio` → Edit bucket → Bucket settings에서 개별 상한을 50 MB에서 **300 MB**로 저장했다. 성공 메시지 뒤 운영 읽기에서 `file_size_limit=314572800`, `public=false`, `allowed_mime_types=[video/mp4]`를 확인했다. 두 설정의 이전 화면 값은 50 MB이며, 버킷의 이전 바이트 값은 52,428,800이다.
- 이번 범위의 전역·대상 버킷 저장은 각 1회 완료했다. 운영 앱은 DB 표시 v1.32이며, 고정 앱 `f5d8b3489` 배포와 실제 업로드 검수는 별도 승인 대기다. 빌드·배포·실업로드·유료 호출·push는 0회다.
