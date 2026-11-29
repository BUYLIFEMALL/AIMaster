# B2B-FRONT-SUB-QUICKBAR-C1-FIXTURE — 빠른 메뉴·모바일 하위 메뉴 공존 시험 초안

- 담당: Claude-subb2bfront(CC-B2B-FRONT-SUB-01) · 배정 Master `msg_a8b37175db2b` · 검수 CX-MASTER-01
- 인수 기준: `.ai/results/B2B-FRONT-SUB-QUICKBAR-COEXIST-CRITERIA.md`(`00de306f2`) C1-1~C1-8. O1(667×375)은 별도 관찰로 유지했고 이 시험에 넣지 않았다.

## 1. 제출물(한 파일)

| 항목 | 값 |
|---|---|
| 파일 | `//Gt1_mega/d/PDS/_tmp/B2B-FRONT-SUB-QUICKBAR-C1-FIXTURE/mall-builder/tests/quick-bar-coexist.test.mjs` |
| 내용 지문 | LF 기준 git blob `66feecab9e418ddc4ad0311c48c86ba840ae8520`, 파일 sha256 `77c02744940f658a99535d9c9ba23e3d472e7cb6cb802d7be47b193255dae7a7` |
| 성격 | 새 파일 초안. 기존 `quick-bar-narrow.test.mjs`는 고치지 않았고, 같은 방식(typescript 변환 + happy-dom + 실제 컴포넌트)의 자체 하네스를 담았다 |
| 시험 4건 | C1-1~3(하위 메뉴 열기 → 820px → 767px), C1-4~6(두 메뉴 열기 → 820px → 1440px), C1-7(820px 빠른 메뉴 Esc), C1-8(767px 하위 메뉴 Esc, 빠른 메뉴 열린 채) |
| 추가 사항 | `MB_DEPS_PACKAGE` 환경변수(선택). 의존성 기준 package.json을 바꿀 때만 쓴다. 정식 반영 때는 지워도 된다 |

## 2. 기준 SHA

| 경로(`mall-builder/`) | `59677aa21` blob | 격리 사본(LF 기준) |
|---|---|---|
| `src/app/s/[store]/(shop)/quick-bar.tsx` | `5e68eb9a…` | 일치 |
| `src/app/s/[store]/(shop)/shop-frame.tsx` | `6350ebf7…` | 일치 |
| `src/app/s/[store]/(shop)/mobile-shop-menu.tsx` | `96d72ebc…` | 일치 |

- 커밋 `59677aa21e930ae148a7117ca2eaec1e985e185c`, 부모 `8fc618360`. 격리 사본은 `git archive 59677aa21`로 위 세 파일과 `package.json`, 기존 시험만 꺼냈다. 작업 트리의 CRLF 변환 때문에 원시 해시는 다르고, 줄바꿈을 LF로 맞추면 blob이 일치한다.
- 공유 작업본의 보존 두 경로(`96d72ebc`·`37801888`, CC-B2B-FRONT-01 소유)와 IT12 E12 경로는 읽기만 했다.

## 3. 집중 모의 확인

- 실행 위치: Sub 로컬 임시 폴더(세션 scratchpad `c1/mall-builder`). 격리 사본을 복사했고, 공유 `mall-builder/node_modules`에서 react·react-dom·scheduler·typescript·happy-dom과 그 의존 패키지 8개를 **복사만** 했다(새 설치 0).
- UNC 경로에서 바로 실행하면 Node 26.13이 `\\?\UNC\gt1_mega\package.json`을 읽다가 `ERR_INVALID_PACKAGE_CONFIG`로 실패한다. 시험 내용과 상관없는 Sub 환경 문제이고, 그래서 로컬 복사본에서 실행했다.
- `node --test tests/quick-bar-coexist.test.mjs`(Node v26.13.0): **4/4 통과**(`59677aa21` 기준).
- 대조(음성 확인): 로컬 복사본의 `mobile-shop-menu.tsx`만 HEAD판(`9ea63b3c`, 폭 전환 처리 없음)으로 바꾸면 **2/4 실패**했다. `C1-2 하위 메뉴 닫힘`, `C1-5 하위 메뉴 닫힘`이 실패해 시험이 D1을 잡아낸다. C1-7·C1-8은 HEAD에서도 통과했다(Esc 분리는 원래 정상). 실행 뒤 `96d72ebc`로 되돌리고 재실행 4/4를 확인했다.

## 4. 미확인 항목

- 실제 브라우저 CSS 폭 전환: happy-dom에는 반응형 CSS가 없어 숨김 클래스를 `getClientRects`로 흉내 냈다. 활성 요소 blur 순서도 흉내다. 실제 Chrome·Safari의 포커스 처리는 확인하지 않았다.
- 실제 터치·키보드 입력: `click()`과 합성 `keydown`만 썼다.
- 기존 `quick-bar-narrow.test.mjs`와 함께 돌리는 전체 시험과 `tsc`는 실행하지 않았다.
- Mac 독립 검수, 승인 후보 URL, 실기기: NOT_RUN.
- O1(667×375 겹침): 관찰로만 유지, 시험 없음.

## 5. 반영 제안(결정은 Master)

`59677aa21`을 master에 반영할 때 이 파일을 `mall-builder/tests/quick-bar-coexist.test.mjs`로 함께 넣거나, 네 시험을 `quick-bar-narrow.test.mjs`의 `mountBoth` 하네스로 옮긴다. 옮길 때는 폭 전환에서 두 경계의 change를 따로 보내는 `resizeTo`가 필요하다.

공유 제품·인덱스·GUI·실계정·빌드·배포·push 0.

비용: 없습니다
