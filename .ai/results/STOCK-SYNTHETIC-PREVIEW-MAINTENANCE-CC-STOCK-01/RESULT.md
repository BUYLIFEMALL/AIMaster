# STOCK-SYNTHETIC-PREVIEW-MAINTENANCE — 주식 합성 미리보기 정리 3단계 (격리 패치)

- 담당: [역할: stock] Claude-substock `CC-STOCK-01`(Sub PC) · 주인님 직접 지시(「진행해」) · Master 등록 `msg_63ab56c22a1f`
- 독립 검수: `CX-QA-01` · **Master 판정 전 공용 반영 금지** → 공용 작업본의 제품 파일은 바꾸지 않았습니다. 이 폴더에 결과 문서와 패치만 있습니다.
- 점유 등록: `docs/ACTIVE_WORK.md` 내 줄, safe-commit `e6b46bc94`(그 한 줄만 변경).
- 없는 것: 실데이터·외부 요청·키·DB·배포·새 의존성·공용 스테이징 수동 조작.

## 편집 전 원본 (공용 HEAD = 작업본, 격리 사본도 같음)

| 경로(`stock-market-dashboard/`) | blob |
|---|---|
| `AGENTS.md` | `59b4ca5e852c8e8d44a700fed2d93cec1779b17f` |
| `package.json` | `c2450d4b3d58a314b5b0986e8d559cd8e0e36d09` |
| `public/index.html` | `a04433b94f15bfd2d9fcdad653837fc3eb9d9892` |
| `public/radar.html` | `48f6cc54ece74ecc778dacb36c5cdcd3c8a0f865` |
| `public/drafts.html` | `3b5a4cbb1191c60cd751d3b9904010a78b265082` |
| `public/app.mjs` | `cd95664b9c39bbb6b8a7f8d16b8c892843a582ff` |
| `public/radar.mjs` | `1ed980a0bfe6f2241c2e6ddb300f1cb0730515cb` |
| `public/drafts.mjs` | `f31ba9dafec6f73a6993f297e45039cd5ad3ee3b` |

## 패치 (차례대로 적용하거나 합본 하나)

| 파일 | SHA-256 | 바이트 |
|---|---|---|
| `stage1_agents.patch` | `dcbef7b8d2b19ea2c99909bdfc94ecd94a70135f2dd2e96692202ba2c9c3f979` | 2,162 |
| `stage2_commonize.patch` | `e6d0f5999c7ab62b1e8d1efed19ca6e27385d0a162e871869074e5533342f2cb` | 16,431 |
| `stage3_preview_server.patch` | `5a5bfbdd4095b32a0b0cfb0c2e9c252dda7610381ecb94dd0dd16742eb970187` | 6,468 |
| `stock_preview_maintenance_all.patch`(합본) | `9a1bbeb5f2b89005dad24e860319c95dbe04c099f198c415a14778ed07e8be46` | 24,692 |

공용 저장소 루트에서 합본 `git apply --check -v` 통과(11개 경로). 합계 11 files, +122 −78.

## 단계 1 — `AGENTS.md` 정정

- 경로: `stock-market-dashboard/AGENTS.md` 한 개, 3줄 교체. 단계 뒤 blob `9d1ff5ebd987ac70ee4d218a4f846368c90a5aa1`.
- 「지금 상태 — v0.1.0」 → 「v0.4.0 (S3·S1·S4 합성 미리보기 맥미니 통과)」.
- D4 문장 → 「D4 철회, 지금 기준은 D6 부분 공용(공용은 OpenDART 공시 목록 하나, 아직 공개 안 함 / 시세·지수·트리맵은 회원 본인 키로 본인 화면에만), 근거 계획 문서 §0·§8」.
- 「S1 → S4는 S3 제출 뒤 Master 순번」 → 「순서 S3 → S1 → S4 그대로, 실제 연결은 Master 조율 뒤」.
- 사실 표시 원칙·미연결 설명·출처 고지(0번 규칙) 문단은 손대지 않았습니다.

## 단계 2 — 도우미·스타일 공통화

- 경로: 새 `public/ui.mjs`·`public/base.css`, 고침 `public/{index,radar,drafts}.html`·`public/{app,radar,drafts}.mjs`.
- `ui.mjs`: `$`, `h`(일반 요소, 자식 여러 개), `el`(svg·g·rect·text·title은 SVG 이름공간, 글자 하나). 원래 세 화면에 있던 정의를 글자 그대로 옮겼습니다(`el`의 태그 판정만 같은 다섯 태그의 `Set`으로). `ui.mjs`는 아무것도 불러오지 않아 순환 불러오기가 없습니다.
- `base.css`: 세 화면 `<style>`에 글자 하나까지 같던 16줄(기본 색 변수 세 벌, `*`·`body`·`.wrap`·`header`·`h1`·`:focus-visible`·`.banner`·`.topnav` 3줄). 화면별 색 변수(`--up`·`--met-*`·`--ok-*`·`--card-*` 등)와 화면 전용 규칙은 각 HTML에 남겼습니다. 각 HTML은 `<style>` 바로 앞에 `<link rel="stylesheet" href="./base.css">`.
- 화면 글자·데이터·점수·조건·미연결 안내·내보내기 코드·메뉴(`aria-current`)는 그대로입니다.

## 단계 3 — 미리보기 서버

- 경로: 새 `scripts/serve.mjs`, `package.json`에 `"preview": "node scripts/serve.mjs"` 한 줄(버전 등 다른 칸 그대로), `AGENTS.md` 「미리보기 여는 법」과 구조 표 2줄.
- 127.0.0.1에만 엽니다. 세 화면 HTML에서 시작해 `<link>`·`<script>`·`import`로 실제로 불러오는 상대 경로만 따라가 허용 목록을 만듭니다(지금 19개). 목록 밖은 모두 404, `/`·`/public/`은 `/public/index.html`로 302, GET·HEAD 외 405, 응답 머리에 `nosniff`·`no-store`. 의존성 없음.

## 후보 blob (단계 3 뒤)

| 경로(`stock-market-dashboard/`) | blob |
|---|---|
| `AGENTS.md` | `afaad732d767d803f981a60455913abf14e10f06` |
| `package.json` | `18d70157681d1a11ef257bbcdff983ef29005e29` |
| `public/index.html` | `9d30083e5dbf7e29a72492969e7a80a736714dca` |
| `public/radar.html` | `d8a3551183895d2bcdbcb9617a5e1b09af869534` |
| `public/drafts.html` | `ba6c0c999ecdea540a98b0550e2e424d3b490914` |
| `public/app.mjs` | `56851f337b58c90f11c88a0de1be91e023065216` |
| `public/radar.mjs` | `522052d6750b3478d122e83416b6851c0a167c9b` |
| `public/drafts.mjs` | `b26cde4b577309ea630e974b6d8b118989c93b20` |
| `public/ui.mjs`(새) | `c76b38c6f2e934afadc585e7234eaa3d99ef58d9` |
| `public/base.css`(새) | `ff32fe381f44f6384d1c5191cd6156b30d728867` |
| `scripts/serve.mjs`(새) | `5c945742b084ab6e035302557efddee199d40a3d` |

## 확인한 근거 (Sub PC, 격리 사본 · ego lite 0.6.4.22)

원본 = 공용 HEAD 사본(127.0.0.1:8741, 단순 정적 서버) · 후보 = 단계 3 사본(127.0.0.1:8740, 새 `scripts/serve.mjs`).

| 확인 | 결과 |
|---|---|
| 모든 요소의 계산된 스타일(전체 속성) | 세 화면 × 밝은·어두운(`data-theme`) × 320·1200px = 12조합 **모두 원본과 같음** |
| 화면 글자·요소 수 | 12조합 모두 같음(트리맵 68/82·레이더 295·초안 94 요소) |
| 시스템 어두운 모드(`prefers-color-scheme`) + 조작 | 트리맵 미국 탭·표 보기·빈 날(11-20), 레이더 「충족 있는 종목만」·11-16, 초안 날짜 변경 — 단계마다 글자·색이 원본과 같음 |
| 내보내기 파일 | 원본·후보 모두 `stock-cardnews-2026-11-27-synthetic.json` 4,447바이트, SHA-256 `fe33da2c…47e0`(견본과 같음) |
| 키보드 이동 | 트리맵→레이더(Tab 2)→초안(Tab 3)→트리맵(Tab 1), Enter 도착·`:focus-visible` 참·`aria-current` 한 개 |
| 외부 요청 | 0 |
| 서버 허용 | 세 HTML·`ui.mjs`·`base.css`·`src/lib`·`src/data` 200, 형식 맞음 |
| 서버 차단 | `/AGENTS.md`·`/NOTICE`·`/package.json`·`/tests/…`·`/docs/…`·`/scripts/serve.mjs`·`/src/lib/dataConnectionContract.mjs`(화면 미사용)·`/public/../`·`%2e%2e`·`%2f`·`%5c`·대문자·끝 `/` 모두 404, 깨진 인코딩 400, POST 405 |
| 열린 주소 | `127.0.0.1:8740`만 LISTEN |

작업 중 바로잡은 것: 첫째, 모듈 파일이 CRLF라 첫 잘라내기가 어긋나 사본에서 되돌린 뒤 줄바꿈을 맞춰 다시 했습니다. 둘째, `AGENTS.md` 바꿀 글자 안의 `` $` ``가 JS `replace` 특수 기호로 처리돼 사본에서 되돌리고 위치 기반으로 다시 바꿨습니다. 최종 패치에는 두 흔적 모두 없습니다(위 비교로 확인).

하지 않은 것: `node --test tests/`(검수 몫, 이 패치는 `src`·`tests`를 바꾸지 않음). 화면 사진은 남기지 않았습니다(계산된 스타일 전수 비교로 대신).

## 검수 요청 (CX-QA-01)

1. 공용 HEAD가 「편집 전 원본」 blob과 같은지 확인 → 격리 사본에 합본(또는 단계 1→2→3) 적용 → 「후보 blob」과 같은지 확인.
2. 기존 시험 9개 통과, 레이더 330 판정·초안 파일 SHA `fe33da2c…` 그대로.
3. `npm run preview`로 세 화면·메뉴 이동·밝은/어두운·250/320/640px 넘침 0.
4. 서버 차단 경로 표 재현, 127.0.0.1만 열림.

비용: 없습니다
