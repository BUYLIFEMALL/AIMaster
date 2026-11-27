# 뮤직비디오 보관함 한글 다운로드 파일명 후보

2026-11-27 · Codex(Video) `CC-MOVIE-01` · 착수 `msg_ee71a7ffe0ef` · 점유 `9d7c4ef19`.

운영 프로그램 표를 읽기 전용으로 확인했다. `music-video-studio`는 활성, v1.33, 음악 카테고리다. 앞선 운영 검수에서 300MB MP4 내용은 정상이고 한글 파일명만 퍼센트 문자열로 표시됐다. [앞선 운영 검수](MOV-MVS-ARCHIVE-300-RELEASE-PREP-CC-MOVIE-01.md)

설치 및 잠금 버전이 같은 `@supabase/storage-js` 2.117.3에서 `download`에 한글을 주면, 쿼리를 직렬화한 뒤 전체 주소를 다시 인코딩한다. 설치된 SDK와 고정 제품의 `listRenders`로 재현하니 요청을 한 번 해석한 값이 `%ED%95%A9%EC%84%B1-…`로 남았다. 저장소는 이 쿼리 값을 `Content-Disposition`의 파일명으로 사용한다. [Supabase 다운로드 문서](https://supabase.com/docs/guides/storage/serving/downloads) · [저장소 응답 헤더 구현](https://github.com/supabase/storage/blob/master/src/storage/renderer/renderer.ts#L185)

## 한 파일 임시 후보

`music-video-studio/src/lib/music/renders.ts`의 보관함 다운로드 주소에만 파일명을 한 번 인코딩해 붙였다. 재생·다운로드는 각각 기존 비공개 경로에 3,600초 서명을 요청하고, MP4는 계속 저장소에서 직접 받는다. 기존 300MB 크기·회원 필터·서명 실패 시 `null` 동작을 확인했다.

- 운영 배포 기록의 앱 트리 `81ca2f2f97311a8683b4c8b42e78a541ebf0d97b`와 공유 HEAD 파일 기준 Git blob `0e49b74604f73ad884c7d3fddd1cff74ada8cd6c` 일치.
- 패치 사용 경로 1개, 임시 기준에 적용·재대조한 결과 Git blob `45d64c24b25e4946b4e94b2a42f034229f883924`, SHA-256 `6e7906b9452d02fdf3a44342bb5e2695f1632775aff721a83a6f046aa098e151`.
- 실제 기준·후보 `listRenders`와 설치 SDK로 한글·영문·구두점 제목, 서명과 재생 응답, 다운로드/재생 서명 각각 실패를 대조했다. 보관함 기존 회귀 `node --test tests/renderArchive.test.mjs` 8/8.
- 실제 Windows Edge `158` 창에서 다른 로컬 포트의 다운로드 응답을 사용해 기존·후보를 각각 한 번 다운로드했다. 기존 파일명은 퍼센트 문자열이고 후보 파일명은 **`합성-영상-123456.mp4`**였다. 두 파일의 시험 데이터 24바이트 및 SHA-256 `9f76e24fc8542b7fd66f70148f1d785be47486fb0a7ca3f5d2fb16f05e408d88`가 일치했다. 시험은 파일명과 다운로드 전달 경계 검수이며, 실제 300MB 콘텐츠 재전송과 운영 저장소 헤더 재검수는 남아 있다.
- 0번 규칙 고지 확인, 보완 0. 격리 Edge 프로필과 로컬 서버 정리 확인. 공유 제품 편집·운영 쓰기·비용·빌드·배포 없음.

## 증거

로컬 `%TEMP%/mvs-download-name-S3sstB/`.

| 파일 | SHA-256 |
| --- | --- |
| `mvs-archive-download-name.patch` | `87930ad82942ff3f98e990048ce7170d5680ba5145af3fbdfdf89ee42ae3d8dd` |
| `list-renders.json` | `038c042f73d5c33fc4324d17b3ef3d8bf1678bf6ce108c0e7b26b6de3d89fc59` |
| `edge-download.json` | `c9a5a812c3b302dbcff13556bccad2eeb9329f603364710d74dfa02776efa02c` |

## 2026-11-27 · 공유 로컬 반영

Master 전달 `msg_2e3fc704b331`, 계획 등록 `e92498a8e`, 점유 `f00534cd6`. `music-video-studio/src/lib/music/renders.ts`의 HEAD와 인덱스가 기대 기준 blob `0e49b74604f73ad884c7d3fddd1cff74ada8cd6c`와 일치했다. 위 고정 패치의 SHA-256을 다시 확인하고 공유 작업 공간의 한 경로에 적용했다.

- 커밋 `96ee1428a7df4a004b4c39d2e8e925d37f0c97cb`, 결과 blob `45d64c24b25e4946b4e94b2a42f034229f883924`. 격리 Edge에서 검수한 후보와 같은 바이트다. 한 경로 커밋, `git show --check` 통과, 해당 경로의 미커밋 변경 0.
- 보관함 회귀를 공유 작업 공간에서 다시 실행해 8/8 통과. 0번 저작권·분석 금지 고지 검사 누락 0. 이번 반영은 로컬이며, 실제 저장소의 파일명 응답과 300MB 재전송 검수는 운영 승인 뒤 범위다.
