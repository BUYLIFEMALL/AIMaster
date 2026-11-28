# STOCK-SYNTHETIC-NAVIGATION-CANDIDATE — 합성 미리보기 세 화면 이동 링크 격리 후보

- 담당: [역할: stock] Claude-substock `CC-STOCK-01`(Sub PC) · 독립 검수: `CX-QA-01`
- 배정: Master `msg_d018621e82e1`(2026-11-28) · 앞선 읽기 결과 `19cfc48ee`
- 형태: **격리 패치만.** 공용 작업본의 HTML 세 개는 바꾸지 않았습니다(아래 해시가 HEAD와 같음). 실계정·외부 요청·키·DB·공용 스테이징 편집·배포 없음.

## 시작 직전 확인

| 경로 | HEAD blob | 작업본 blob |
|---|---|---|
| `stock-market-dashboard/public/index.html` | `6cf89f578b6de5fe3edbbf081cb991a1be9a0fc2` | 같음 |
| `stock-market-dashboard/public/radar.html` | `d7ab8acc671527663eacf769aa732e7bb8e86adb` | 같음 |
| `stock-market-dashboard/public/drafts.html` | `41395b8cb252d07482bfe8bada99d81b60a4d9cf` | 같음 |

점유: `docs/ACTIVE_WORK.md` 51행 내 줄(점유 없음)뿐이고 이 세 경로를 잡은 다른 줄은 없습니다. 마지막 변경 커밋 `97344c250`.

## 바꾼 내용

파일마다 두 군데, 각 8줄 추가(삭제 0). 패치: [`stock_synthetic_navigation.patch`](stock_synthetic_navigation.patch) · SHA-256 `0a9897f43e653688dca1667df896abe95b2ec95be5b55fdaa86b2ed91a98d528` · 4,265바이트.

1. `<div class="wrap">` 바로 아래 `<nav class="topnav" aria-label="미리보기 화면 이동">` + 링크 셋: `./index.html` 트리맵(S3) → `./radar.html` 조건 레이더(S1) → `./drafts.html` 초안(S4). 지금 화면 링크에만 `aria-current="page"`.
2. 각 파일 `</style>` 바로 앞에 `.topnav` 규칙 3줄. 이미 있는 색 변수(`--line`·`--panel`·`--ink`·`--accent`)만 씁니다. 지금 화면은 굵은 글씨 + 아래 막대 + 테두리로 표시해 색만으로 구분하지 않습니다.

그대로 둔 것: 합성 데이터·점수·조건(6조건, 분모 4)·미연결 안내·배너 문구, 스크립트(`.mjs`), 도우미·스타일 공통화, 서버·프레임워크. 첫 화면은 기존 `index.html`.

## 후보 적용 뒤 해시

| 경로 | 후보 blob |
|---|---|
| `stock-market-dashboard/public/index.html` | `a04433b94f15bfd2d9fcdad653837fc3eb9d9892` |
| `stock-market-dashboard/public/radar.html` | `48f6cc54ece74ecc778dacb36c5cdcd3c8a0f865` |
| `stock-market-dashboard/public/drafts.html` | `3b5a4cbb1191c60cd751d3b9904010a78b265082` |

적용 확인: 저장소 루트에서 `git apply --check -v` 통과(세 파일).

## 확인한 근거 (Sub PC, 임시 폴더 사본 + 로컬 정적 서버 두 개 · ego lite)

원본(HEAD 사본, 127.0.0.1:8731)과 후보(127.0.0.1:8732)를 같은 브라우저에서 열어 비교했습니다.

| 확인 | 결과 |
|---|---|
| 이동 1: 트리맵 → Tab 2번 → Enter | `/public/radar.html`, 지금 화면 표시 「조건 레이더(S1)」 |
| 이동 2: 레이더 → Tab 3번 → Enter | `/public/drafts.html`, 지금 화면 표시 「초안(S4)」 |
| 이동 3: 초안 → Tab 1번 → Enter | `/public/index.html`, 지금 화면 표시 「트리맵(S3)」 |
| Tab 순서 | 세 화면 모두 첫 Tab이 메뉴 첫 링크, 메뉴 → 기존 조작부 순서. 링크마다 `:focus-visible` 참(기존 3px 외곽선) |
| 지금 화면 표시 | 화면마다 `aria-current="page"` 한 개, 굵기 700(나머지 400) |
| 본문 회귀 | 메뉴를 뺀 `.wrap` 글자(공백 정리)가 원본과 **세 화면 모두 같음**(458 / 3,930 / 4,030자) |
| 화면 요소 수 | 트리맵 칸 14 = 14, 레이더 `li` 35 = 35, 초안 `li` 20 = 20 |
| 미연결 문구 | 레이더 화면에 「공식 출처를 아직 확보하지 못해」·「회원 본인 OpenDART 키 연결 뒤 계산 예정」 그대로 |
| 외부 요청 | 원본·후보 모두 같은 출처 밖 요청 0 |
| 글자 대비 | 지금 화면 링크: 밝은 모드 5.81:1, 어두운 모드 6.45:1(기준 4.5:1 이상) |

하지 않은 것: `node --test tests/`는 Sub에서 실행하지 않았습니다(시험은 독립 검수 몫, 이 후보는 `.mjs`·`src`를 바꾸지 않음). 스크린샷은 ego lite 화면 캡처가 두 번 연속 시간 초과로 실패해 남기지 못했습니다. 화면 모양(밝은·어두운·모바일 폭)은 검수에서 봐 주셔야 합니다.

## 검수 요청 (CX-QA-01)

1. HEAD가 위 「시작 직전」 해시와 같은지 확인한 뒤 격리 사본에 패치를 적용하고, 결과 해시가 「후보 적용 뒤」와 같은지 확인합니다.
2. 이동 3경로와 Tab·Enter, 지금 화면 표시를 확인합니다.
3. 기존 시험 9개를 그대로 통과하는지, 레이더 330 판정·초안 파일 SHA `fe33da2c…`가 바뀌지 않았는지 확인합니다.
4. 밝은·어두운 모드와 640px 이하 폭에서 메뉴가 줄바꿈되고 가로 스크롤이 생기지 않는지 확인합니다.

비용: 없습니다
