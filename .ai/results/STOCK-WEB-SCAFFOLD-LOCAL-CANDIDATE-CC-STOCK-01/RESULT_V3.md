# STOCK-WEB-SCAFFOLD-LOCAL-CANDIDATE v3 — 클린 기준 LF 패치 (CC-STOCK-01, 2026-11-29)

- 배정: Master `msg_c357e918c19a`. v2를 고정 기준 `9969d6463`에 적용하니 `AGENTS.md`·`package.json`에서 실패했다(`msg_2284940950de`). 그래서 같은 기준의 클린 사본에서 줄 끝 차이를 확인하고 v3를 만든다.
- v1·v2 파일(`RESULT.md`, `RESULT_V2.md`, `stock_web_scaffold_stage1.patch`, `stock_web_scaffold_stage1_v2.patch`)은 그대로 두었다.
- 하지 않은 것: 공용 제품 파일·인덱스 쓰기, 설치, 빌드, 운영, 배포. 공용 저장소에서는 `git apply --check`(읽기)만 했다.

## 1. 원인 — 줄 끝

| 파일 | 기준 blob(`9969d6463`)의 CRLF 줄 | 이 PC(Sub, `core.autocrlf=true`) 작업 파일의 CRLF 줄 |
|---|---|---|
| `stock-market-dashboard/AGENTS.md` | 0 | 80 |
| `stock-market-dashboard/package.json` | 0 | 11 |

- v1·v2는 공용 **작업 파일**을 바이트 그대로 복사한 사본(`stock-web-scaffold`)에서 만들었다. 그래서 두 파일의 앞뒤 맥락 줄이 CRLF로 들어갔다.
- 이 PC 작업 파일에는 맞지만, blob 그대로 꺼낸 클린 사본(LF)에는 맞지 않는다.
- 같은 이유로 참고 프로그램에서 복사한 새 파일 8개(`access`·`auth`·`programAccess`·`supabase` 4개·`phone`)도 v2 패치 안에서는 CRLF 바이트였다.

## 2. v3 만드는 방법

1. 클린 사본 `D:/PDS/_tmp/stock-web-scaffold-v3`를 만든다.
   - `git -c core.autocrlf=false archive 9969d6463 stock-market-dashboard`로 꺼낸다.
   - 사본 저장소는 `core.autocrlf=false`이고, 커밋은 `12f9796`이다.
   - 36개 파일 모두 기준 blob과 같다(차이 0).
2. v2 후보(`86b8a64`)의 30개 경로를 **LF로 맞춰**(`tr -d '\r'`) 넣는다(커밋 `e5de8df`). 내용은 v2와 같다.
   - 30개 모두 v2의 LF blob과 같다(차이 0).
   - 후보 전체에서 CR 0.
3. 엄격 적용을 확인한다(공백·줄 끝 무시 옵션 없음).
   - 같은 기준에서 **새로 꺼낸 별도 클린 사본**에 `git apply --check -v` → 종료코드 0, `git apply` → 종료코드 0.
   - 적용 결과 30개 blob이 후보와 모두 같다(30/30).
   - 확인이 끝난 검사용 사본(`stock-web-scaffold-v3-applycheck`)은 지웠다.
4. 참고로 공용 작업 파일(Sub, CRLF 작업본)에도 `git apply --check`를 돌렸다. 종료코드 0이다.

## 3. v3 패치

| 항목 | 값 |
|---|---|
| 파일 | `.ai/results/STOCK-WEB-SCAFFOLD-LOCAL-CANDIDATE-CC-STOCK-01/stock_web_scaffold_stage1_v3.patch` |
| SHA256 | `9c131faa4394b408e59455d0b0ccad701e62c0ef7d38195b5524a821ab29c11a` |
| 기준 | `9969d6463fa2349e25c649543af7c4f8fa097384` |
| 범위 | **30 files +792 −0**: 새 파일 28(A), 기존 2(M) — `AGENTS.md`·`package.json`은 줄 추가만 |
| 엄격 적용 | 클린 기준 `check` 0 · `apply` 0 · 결과 blob 30/30 일치 |

## 4. 30경로 (모두 `stock-market-dashboard/` 아래, 내용 SHA-256 · Git blob)

| 경로 | 구분 | SHA-256 | blob |
|---|---|---|---|
| `.gitignore` | A | `eb31a8305831d48ffd49b4661c4bfd4da62fe2f56aa56db5e38df87f22215a7d` | `c3461eb7c0` |
| `AGENTS.md` | M | `48f6bf7aeaa1f3dee262dd66fbc57d75038d4a291ae5e9e07a296464e395bc5d` | `cf963a346c` |
| `README.md` | A | `df81f84ebe7a397334099d4a303fdd0edcd7a43bed7635cf12dfb21f8ecac4d9` | `d1890676e2` |
| `next.config.ts` | A | `19179b94673457438fa71cdd5466fa1c282b3f4ff6310430ce2df380b1e065c4` | `bc1f27d857` |
| `package.json` | M | `c2ca1a6ededec44ea73c9f53384ff4d31cda3f33ae76a22bec19236b750db56e` | `c47408e345` |
| `public/ai.txt` | A | `a153349616a8513bf17e361eb4e70c87c41d9968e735934e3f16e69f7f0c897b` | `1f111924f1` |
| `public/robots.txt` | A | `a8d4f099324b508c24869863be4285f0858417b5b9212dba215d09171cfc4da2` | `960335d5c7` |
| `src/app/(workspace)/dashboard/page.tsx` | A | `a22dad7bd4d9a0b8e864fdea8e2c3676f2e3a98b62f2df9974ee941de965fd5c` | `bb5fd15a69` |
| `src/app/(workspace)/layout.tsx` | A | `38ff34b5961cf89ef37d1ca7855033f0c48f6f772a79928bc9af9c67bc8f701e` | `0fb3a0f83c` |
| `src/app/api/auth/logout/route.ts` | A | `a49e668d77cd832161a2f765be70afbeb45c286cdadc236278f53eb21ebe08d4` | `fcf1edb4de` |
| `src/app/globals.css` | A | `725f55b849895d9186f055d45076c876a6619b3562d7e8f257b2a760016bd6ce` | `afecc1db61` |
| `src/app/layout.tsx` | A | `75767a6418e83308d6a6f00169e3e8e71992bbc89d9937de4806165d06a81a09` | `b03680fcf6` |
| `src/app/login/page.tsx` | A | `f2383c812a2a33607b5be831aa8f638feb92039ba21dd0d66ba268e6bb1f568c` | `93d14a3e12` |
| `src/app/page.tsx` | A | `f3e6250b20d2287da896bb6151cdf357a0dbbb92143a41cc8c5b2c98f1bda5f5` | `afb7bd576c` |
| `src/app/setup/page.tsx` | A | `bb9d90582c3e491663d5cbb43c9ebdc9345289e86dcd440202f54f42e3bac1d1` | `182dfd7aaf` |
| `src/components/auth/LoginForm.tsx` | A | `d96de9befa0329f3c19ef87a17912cef181efd99805d361b73d23145b046cd5e` | `81a4538525` |
| `src/components/layout/Shell.tsx` | A | `8a95c54ba30c5843f87c63ff9636a6ee7a4ff431a9b4f196ed3761904588a783` | `e7c6e8410c` |
| `src/components/layout/Sidebar.tsx` | A | `3899fae9a2439c7e0df46e805036ea09711c0ad0d05de220bf14c2967233ff5f` | `8601372d32` |
| `src/lib/access.ts` | A | `0a4bd5543eaa07c7c5f700d998e38f3238eb325ba75bc669d589fb5bf82d6490` | `86bb7bc184` |
| `src/lib/auth.ts` | A | `4695283047bf10cb8b71ecd7db14cc7c588615c5c8c46363da60f5f17127b9a8` | `a08b85393a` |
| `src/lib/config.ts` | A | `ad6f66e297c9952f2073f2efe95fa38720bc81ffc5c5b69f8a6fe79286cdf215` | `d11bfa240e` |
| `src/lib/programAccess.ts` | A | `6d3cc299b36e824351d6270e311bf9b5f29186088e3e3fc38d0a98d2a1d5d7fb` | `2ed29679f2` |
| `src/lib/supabase/admin.ts` | A | `b8c3021694dc28a833865771c802888c4d7c4908faebf86551a24c726702f059` | `b5aba0167b` |
| `src/lib/supabase/client.ts` | A | `78f77b0a392ccb07f39b4c4c99212d35a27016e3a96aace06c7115cedcb23644` | `101749c576` |
| `src/lib/supabase/cookieDomain.ts` | A | `da4a8fa0e56bffd20d100010c96e70442d2c1a9ac03b6d76d70366d5e0365da6` | `42c7cce01f` |
| `src/lib/supabase/server.ts` | A | `64d96ad9b6912e9f5191316722238a4796c3c82da6d0193cb262ba8a8b912861` | `7e4406af4f` |
| `src/lib/utils/phone.ts` | A | `44c7a0538afb44d9c191b16aaad0ce83dcb76415828439626e947a36494e111a` | `1639dc7448` |
| `src/lib/version.ts` | A | `a94a74583ff88d34f87428ebc9d9a3d12faf643b54d4d2b49d807d2916bed081` | `1bcc29dfa2` |
| `src/proxy.ts` | A | `39fca23f53259fa41a159bf0bcc0340a682c10227bffd771318aa1ecb315b633` | `853e9a47dd` |
| `tsconfig.json` | A | `72efc4ecad22a444abd3dab3855fb97178831b42b14be1178749742a2ec90c1f` | `90efcad74c` |

SHA-256은 후보 파일 내용(LF 바이트)의 값이다. blob은 v2 `RESULT_V2.md` §3의 LF 기준 표와 같다.

## 5. 보존 확인

- `NOTICE`, `public/` 기존 8개(`index.html`·`radar.html`·`drafts.html`·`app.mjs`·`radar.mjs`·`drafts.mjs`·`ui.mjs`·`base.css`), `src/lib/*.mjs`, `src/data/*`, `tests/*`, `scripts/serve.mjs` 변경 **0**.
- 따라서 `npm run preview`와 고지는 그대로다. 고지는 `public/ai.txt`·`public/robots.txt` 두 파일을 더한 것이다.
- 범위·라우트·문법 결과는 v2와 같다(내용 같음, 줄 끝만 LF). 설치·타입 검사·빌드·`npm test`는 NOT_RUN.
