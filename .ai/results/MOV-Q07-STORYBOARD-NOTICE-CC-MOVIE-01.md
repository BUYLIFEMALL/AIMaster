# Q-07 스토리보드 공개 고지 정확 경로 임시 후보

2026-11-27 · Codex(Video) `CC-MOVIE-01` · 배정 `msg_cb85a3e456ff` · 착수 `msg_8303a63580b7` · 제보 `msg_15a68c381ef5` · 점유 `c99f4a542`.

`cinematic-storyboard-studio/src/proxy.ts` 한 경로를 임시 사본에서 고쳤다. 고지 파일 이름을 기존 공개 접두사 목록과 매처의 제외 조건에서 제거했고, 프록시에 진입하면 정확한 `/robots.txt`와 `/ai.txt`를 인증 호출 전에 통과시킨다. 로그인·가입·홈·보호 화면의 인증과 기존 정적 파일·API 매처를 보존한다. 이커머스의 선행 `b181c096e7b73cad1c322dbd4a8d814c76f62169`와 같은 방식이다.

- 기준 커밋 `0e2e6aa2ea9879057583e34f4d63e9d0282eeb40`, 기준 blob `f3e7cefd9b543f579e8c987ea691b1f948641280`, 후보 blob `8a544396607d16da6dcde428e6ae287ed215b6a6`. 공유 기준의 blob과 작업 트리가 대조 시점에 일치했다. 임시 기준에 패치를 적용해 1경로 8줄 추가·4줄 삭제와 후보 SHA-256 `e85165887750571eb6083be031460f3a42accb5c9aa0a7bf0e904f2ce437c22a`를 확인했다.
- 기존 Next `16.4.2`의 프록시 매처와 실제 후보 함수의 격리 검수 **22/22**. 정확한 고지 두 경로의 로그인 전후 4건은 인증 호출 0회로 통과했다. 접두사가 유사한 4경로는 미인증 상태에서 원래 경로를 담은 로그인 307을 반환했다. 홈·로그인·가입·스튜디오의 두 인증 상태 8건과 정적 파일·API 등 매처 비교 6건은 기존과 일치했다.
- **0번 규칙 고지 확인.** 기존 `apply-source-notice --check`에서 보완 0개, 후보 프록시 정적 판정 `ok`, 기존 도구 회귀 **27/27**이다. 저장된 `robots.txt`를 공용 판정 함수에 넣어 검색·광고·AI 검색 9종 허용, AI 학습 4종 차단을 확인했다. `NOTICE`, `public/robots.txt`, `public/ai.txt`가 있다.
- 테스트는 합성 인증을 사용하고 외부 호출은 0회였다. 임시 인증 모듈을 정리했다. 공유 제품·운영·빌드·배포 변경은 없었다. 실제 배포 주소의 검색 로봇 접속은 이번 검수 범위 밖이다.

## 로컬 증거

폴더 `%TEMP%/q07-storyboard-notice-zVn3zX/`.

| 파일 | SHA-256 |
| --- | --- |
| `storyboard-exact-public-notice.patch` | `581c43740211a6e6299f48f4f10a4e68da81362598062f54ba13d7a7b264be9e` |
| `focused.json` | `d8183a7feb78b92d6d10b7e9291ea6af0933b30803a3eee42ba8a8c40a22436a` |
| `notice-tool.tap` | `ac33c328aa0ba6e879bbed841e68d0d9ba754f1a293283c922d4984400d3e7cd` |
| `run-notice-proxy.mjs` | `a1690a642d448b14a35f55a43918ed640cf087fb22c9a28fd120dbca4b86b582` |

## 공유 로컬 반영

2026-11-27 · 배정 `msg_58f2224f0ce9` · 착수 `msg_ee7919065143` · 작업 순서 `2e00b5933` · 점유 `ac7e1fb9d`.

- 편집 직전 다른 세션 점유와 인덱스 잠금, 대상 파일 상태를 확인했다. 스토리보드 기준 HEAD·인덱스 blob `f3e7cefd9b543f579e8c987ea691b1f948641280`, 고정 패치 SHA-256 `581c43740211a6e6299f48f4f10a4e68da81362598062f54ba13d7a7b264be9e`가 일치했다.
- `git apply --check --whitespace=error` 후 승인된 패치를 적용했다. 제품 커밋 `be6cf3a98a80b84e9f1e3cf9cabf4bfa8bdd8c40`에는 `cinematic-storyboard-studio/src/proxy.ts`만 있다. 커밋 및 작업 트리의 결과 blob `8a544396607d16da6dcde428e6ae287ed215b6a6`을 확인했고 대상 상태는 clean이다.
- 반영 뒤 0번 규칙 고지 검사 보완 0개다. 고정 blob에는 앞 절의 집중 검수 22/22와 도구 검수 27/27 결과가 적용된다. 다음 승인 배포 묶음 대기 상태다.
