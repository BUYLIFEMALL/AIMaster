# MOV-MVS-ARCHIVE-300 · 배포·시험 계정 승인 자료

2026-11-27 · Codex(Video) `CC-MOVIE-01` · Master `msg_a30b28456e84` · 문서 점유 `e140280da`

**대기 조건.** 300MB 저장소 설정 변경은 주인님 승인에 따라 완료했다. 앱 운영 빌드·배포 1회와 시험 계정 쓰기의 별도 승인은 확인되지 않았다. 이번에는 배포 기록, Git, 승인 이력과 기존 검수 자료를 읽어 대조했다. [저장소 반영 기록](MOV-MVS-ARCHIVE-300-CC-MOVIE-01.md)

## 고정 범위

- 운영 대조 및 앱 원복 대상은 Vercel `music-video-studio`의 `dpl_BcxM6NkTKCQmQW6pVpResQJmx7sM`이다. Vercel 읽기에서 `READY`, production, 공식 별칭 `music-video-studio.buylife.xyz`, Git `92be99e8855e2c60577c2518b182983def1602ca`, 앱 트리 `c09755e06d73ce3f2f298d5be85fb95ea1f57ed6`를 대조했다. 버전 v1.32다.
- 제품 후보는 `f5d8b34893d1ca9c9f6baeb64100dd6642a33f78`, 트리 `66d2627df0988013d67e0542ad4c3ec5f1efb158`이며 현재 앱 트리와 일치한다. 작성자 46/46·타입 검사, 맥 46/46 및 독립 3/3 기록을 대조했다. 이번 회차 검사 재실행은 0회다. [맥 검수](MOV-MVS-ARCHIVE-300-QA-CX-QA-01.md)
- 운영 Git 기준에서 후보까지 아래 12경로만 바뀐다. 루트 공용 모듈 등록 `94d04c266`은 배포 앱 트리에 들어가지 않는다.

| 내용 | `music-video-studio/` 기준 경로 |
|---|---|
| 보관함 메뉴·페이지 | `src/app/(dashboard)/archive/page.tsx`, `src/components/layout/Sidebar.tsx` |
| 결과 저장·보관함 목록 | `src/components/studio/FinalRender.tsx`, `src/components/studio/RenderArchive.tsx` |
| 저장 API·공용 용량 판정 | `src/app/api/music/renders/route.ts`, `src/lib/music/renderArchive.ts`, `src/lib/music/renders.ts`, `src/lib/storage/storageQuota.ts` |
| 검사·진입점·기록 | `tests/music.test.mjs`, `tests/renderArchive.test.mjs`, `package.json`의 시험 명령, `docs/IMPROVEMENTS.md` |

- 고정 후보의 `APP_VERSION`은 v1.32다. 저장소의 릴리스 번호 규칙에 따라 v1.33으로 올리려면 승인 범위에 버전 메타데이터 경로와 `programs.version` 1행을 명시하고, 배포 입력 SHA·트리를 다시 고정한다. 현재 파일·DB 버전은 수정하지 않았다.
- 음악 담당 독립 대조 `msg_707dbe625af5`와 Git 읽기에서 고정 후보의 `package.json`과 `package-lock.json` 상단 및 루트 패키지 버전이 모두 `1.27.0`임을 확인했다. v1.33 승인안의 파일 범위는 기존 12경로에 포함된 `package.json`의 버전 필드를 명시하고 `src/lib/version.ts`, `package-lock.json`의 자체 패키지 버전, 버전 행 하나만 갱신하는 신규 마이그레이션 SQL을 추가하는 것이다. 새 SQL 경로는 승인 때 확정한다. 의존성 버전은 유지하고, 후보에 반영한 뒤 새 앱 SHA와 트리를 대조한다.

## 승인 후 단일 배포와 원복

1. Master가 실행 순번, 운영 대상, 한 번의 빌드·배포, 원복 권한, 시험 계정의 경계 파일 두 건과 제품 화면 검수가 분리될 때의 한 건 추가 여부 및 삭제·확인 범위를 기록한다. 버전 반영을 포함할 경우 허용 경로·DB 한 행을 함께 고정한다.
2. 깨끗한 후보 소스의 앱 트리와 허용 경로, 공용 스테이징 충돌, 동일 프로젝트 Vercel 빌드·대기를 확인한다. 다른 경로가 섞였거나 현재 production 별칭이 바뀌었으면 작업을 멈추고 그 차이를 먼저 대조한다.
3. 예정된 후보로 운영 빌드 한 번을 수행하고, 배포 객체 하나에서 Ready와 배포 ID를 확인한다. 도메인 연결을 분리할 수 있으면 같은 배포를 연결하는 순서를 사용한다. 실패하면 두 번째 빌드를 자동으로 시작하지 않는다. [Vercel 배포](https://vercel.com/docs/cli/deploy)
4. 로그인·기존 목록 회귀, 승인 크기의 저장 실패, 다른 회원의 보관본 노출, 반복 오류 또는 잘못된 트리·별칭이 확인되면 시험 쓰기를 중단한다. 승인된 원복 경로로 이전 Ready 배포 `dpl_BcxM6NkTKCQmQW6pVpResQJmx7sM`에 production 별칭을 되돌리고 해당 버전과 이전 보관본 조회를 확인한다. 앱 원복에는 재빌드가 필요 없다. 이번에 별도 승인된 300MB 저장소 설정은 앱 원복과 분리하고, 시험 산출물과 DB 버전 메타데이터 정리는 승인된 범위에서만 한다. [Vercel 즉시 원복](https://vercel.com/docs/instant-rollback)

## 승인 후 실제 Edge에서 검수할 순서

1. 지정 시험 계정과 이 회차에서 만든 합성 프로젝트를 사용한다. 기존 보관본 수, 기존 제목 일부와 저장 가능 개수, 이전 미완료 업로드가 있는지 확인한다. 저장 경로는 오래된 미완료 업로드를 정리하므로 기존 항목이나 검수 범위와 겹치면 먼저 조정한다. 계정·서명 주소·쿠키는 증거에 남기지 않는다.
2. **제품 화면 경로**에서 합성 재료를 최종 MP4로 만든 뒤 「보관함에 저장」을 누른다. 제품 화면에는 임의 MP4를 올리는 입력이 없으므로, **파일 크기 경계**는 지정 계정에서 승인된 저장 API 경로와 준비한 합성 파일로 따로 확인한다. 52,953,088 및 314,572,800바이트를 저장하고, 314,572,801바이트는 서버가 업로드 주소와 새 행을 만들기 전에 거절하는지 확인한다. 제품 화면 영상이 50MB 초과 시험 파일과 같으면 하나를 겸해서 시험 객체 수를 줄인다. 실제 필요한 생성물 수가 승인 범위를 넘으면 추가 저장을 멈춘다.
3. 각 성공의 회원 소유 `mvs_renders` 행 ID와 `uploaded=true`, `output_bytes`, 실제 Storage 객체 크기 일치, MP4 형식, 미리보기 재생과 다운로드 파일 크기·내용을 대조한다. 새로고침 후 왼쪽 「보관함」에서 기존·신규 영상을 확인한다.
4. 버킷이 비공개·`video/mp4`이며, 서명 없는 객체 URL과 로그아웃 요청으로 자료를 읽을 수 없는지 확인한다. 다른 시험 계정이 별도로 승인되면 본인 목록에 상대 영상이 없는지 확인한다. 일반 회원 총량 초과 403은 모의 근거를 유지하고 실제 회원을 대상으로 한도를 소진하거나 정책을 수정하지 않는다.
5. 검수용 행과 객체만 삭제하고 목록·객체가 사라졌는지 확인한다. 기존 보관본과 프로젝트는 보존한다. 정리 결과가 불명확하면 시험 ID만 보고한다.

이번 회차의 운영 업로드·시험 계정 쓰기·운영 DB 쓰기·빌드·배포·제품 수정은 0회다.

## 2026-11-27 · 운영 v1.33 배포

- 주인님이 직전 보고 순서에 「진행해」라고 승인했다. Master 착수 알림 `msg_18bbc81cf6fe`, 파일 점유 `ea21421ff`.
- 고정 보관함 후보 `f5d8b34893d1ca9c9f6baeb64100dd6642a33f78`에 v1.33 버전 커밋 `b587deafcf44d6c4b62835e626876bacecd662f0`의 4개 파일을 조립했다. 실제 업로드한 Git 트리는 `81ca2f2f97311a8683b4c8b42e78a541ebf0d97b`이며 별도 가이드 수정은 포함하지 않았다. 자체 시험 46/46, TypeScript, diff·고지 검사 통과.
- Vercel 운영 설정으로 **빌드 1회**를 수행했다. `dpl_C6rtEZAWM7Kd6nDgSZweVeP3GARo`가 Ready가 된 뒤 같은 배포를 공식 도메인에 연결했다. 원복 기준은 이전 Ready `dpl_BcxM6NkTKCQmQW6pVpResQJmx7sM`이다. [Vercel 배포](https://vercel.com/buylife/music-video-studio/C6rtEZAWM7Kd6nDgSZweVeP3GARo)
- 후보와 운영에서 비로그인 보관함은 로그인으로 307, 보관함 API는 401, 로그인과 `/ai.txt`는 200으로 확인했다. 운영 `/robots.txt`는 200, 보관함 API 처리 지역은 `icn1`이다. 기존 v1.32이며 활성인 `music-video-studio` 행 하나에만 운영 버전 v1.33을 반영해 재조회했다. 저장소 상한은 이번 배포에서 별도로 변경하지 않았다.
- 지정 시험 계정의 Edge 로그인은 요청했다. 본인 보관함 목록·합성 파일 실저장·재생·다운로드·정리는 로그인 뒤 검수한다. Master `msg_8b060f859f5e`, Music `msg_8d97ad9acceb`에 배포 범위와 남은 검수를 공유했다.
- 실제 Edge의 기존 지정 시험 계정 로그인에서 v1.33, 왼쪽 「보관함」 메뉴와 `/archive`의 본인 목록 0/20개를 확인했다. 메뉴 진입에는 추가 로그인이 필요하지 않았다. 보관함에는 MP4 직접 입력이 없고 장면에 쓰는 이미지·영상은 기존 창의 메모리에 남는 구조다. 현재 작업을 바꾸거나 외부 생성을 호출하지 않고 합성 MP4 실저장·재생·다운로드·삭제는 미검수로 남겼다.
