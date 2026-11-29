# E12 M12 보완 — 본사 템플릿 서버 동작의 DB 오류 처리 (2026-11-29, CC-B2B-FRONT-IT12-01)

- 배정: Master msg_d4bdd83f6970, 경로 수락 msg_36c561c9c18e. 검수자: 맥미니 독립 QA와 Master. 작성자는 판정하지 않는다.
- 격리본: `D:/PDS/_tmp/B2B-IT12-E12-M12-ACTIONS-ERRORS/work`(IT12). 원 후보 `B2B-IT12-E12-RELEASE-CANDIDATE`(1feb64ee)와 그 패치는 그대로다.
- 공유 작업본·운영·DB·빌드·push·배포 변경 0건. 설치 0건(외부 패키지는 공유 `mall-builder/node_modules`를 읽기만 함).

## 지문

| 항목 | 값 |
|---|---|
| 시작(원 후보) | 트리 `1feb64ee62b782bd4660321197646c0771a365b5`, 750파일 |
| 보완 후 제품 트리(actions.ts만 바뀜) | `96513c49741103e6b89fe26a0f0405c1bf2e5d38`, 750파일 |
| 보완 후 검수 트리(+ 시험 1개) | `aa1b43ca6c45912041428b864bdae974561d749e`, 751파일 |
| `src/app/hq/templates/actions.ts` | blob `cc083e049bd2acd2ffd29145fcaca143adeb1ea3`(이전 50f87f7d) |
| `tests/hq-actions-errors.test.mjs`(새 파일) | blob `aa9e56e078c84bc668be359d8527be747c508f96` |
| `m12-2paths.patch` | 1feb64ee → aa1b43ca, 2 files +296/−11, sha256 `d767d601a06563c561429f6cc95687356de97e6b963fa8256d35732f3c912d2c`, 원 후보에 `git apply --check` 종료코드 0 |

트리 지문은 `core.autocrlf=false`, `add -A -f`, `write-tree`로 계산했다. 두 파일은 LF다.

## 바뀐 내용(actions.ts)

- 원문을 돌려주던 4곳(capture·saveMeta·newVersion 저장, 상태 전환 5종 공통 transition)을 `dbFail(action, error)`로 바꿨다.
- 화면에는 고정 안내 4종만 보인다. 42501은 권한 안내, P0001은 상태 안내, 23xxx는 충돌·조건 안내, 그 밖은 일반 안내다.
- 서버 기록은 `[hq-templates] action=<동작> code=<코드>` 한 줄이다. 동작 이름은 정해진 8개 중 하나다. 코드는 형식 검사를 통과한 것(`^[0-9A-Z]{5}$` 또는 `^PGRST\d{3}$`)만 남기고, 나머지는 `unknown`으로 남긴다. 원문·details·hint·행·id·비밀은 기록하지 않는다.
- transition은 이제 RPC 이름 대신 동작 이름을 받아서 `mall_builder_hq_template_${action}`을 부른다. 부르는 RPC 이름 5개와 인자 이름은 이전과 같다(시험 1에서 확인).
- 로컬 유효성 안내와 권한 거부 문구는 바꾸지 않았다. G 경로(갤러리·편집기)와 다른 파일도 바꾸지 않았다.

## 실행 결과(IT12, node v26.13.1, 합성 대역만, 네트워크·DB 0)

| 실행 | 결과 |
|---|---|
| 새 시험 `hq-actions-errors` | 7/7 통과(assert 41곳). 오류 표 24칸 = 4경로 × 코드 6종 |
| 같은 시험을 고치기 전 actions.ts에 | 4/7 실패(오류·기록·정적 시험), 성공·유효성·권한 3/3 통과 → 시험이 결함을 가려냄 |
| 기존 E12 시험 5개 + 새 시험 | 64/64 통과(hq-admin-rules는 actions.ts 원문도 읽음) |
| tsc(actions.ts 하나, 임시 설정) | actions.ts 오류 0. 다른 파일 7건은 임시 설정에 타입이 없어서 생긴 것이며 고치기 전·후 같음 |

시험 1~7: 성공(8개 동작) / 오류 4경로 × 코드 6종 / 전환 5종의 동작 이름 / 형식이 틀린 코드는 unknown(18가지) / 로컬 유효성 14가지는 RPC 0·기록 0 / 관리자 아님·로그인 없음 × 8개 동작은 RPC 0·기록 0 / 정적 검사(error.message·details·hint 0, console 1곳, 안내 문구 일치).

실행 방법: 격리본 `work`에서 `MB_NODE_MODULES_BASE=<mall-builder/node_modules> node --test tests/hq-actions-errors.test.mjs`를 실행한다. 기존 시험 5개는 외부 패키지를 찾는 보조 파일(`--import`, 설치 없음)과 저장소 HEAD의 시험·0083 SQL을 격리본에 임시로 넣어 돌렸고, 돌린 뒤 뺐다.

## 알릴 점

- 작업 중 격리본 `work/supabase`를 실수로 통째로 지웠다가 원 후보에서 다시 복사했다. `diff -rq`로 원 후보와 같음을 확인했고, 위 지문은 복원한 뒤 계산한 것이다. 원 후보·공유 작업본은 건드리지 않았다.
- 실제 서버 기록이 어디에 쌓이는지(Vercel 함수 로그 등)와 그 보존 기간은 이 작업 범위 밖이다.

## 검수용 ZIP `m12-review-src.zip` (Master msg_355f8b6c0dcf)

- sha256 `b216a83bb93ac5ecf9f15a71ecb4c03c87f59fc0a5753408dd0acacd709a47bb`. 같은 입력으로 두 번 만들어도 같다.
  - 만든 방법: 시각을 2026-11-29T00:00:00+0900으로 고정한 커밋에서 `git archive --format=zip --prefix=mall-builder/`로 만들었다.
  - ZIP 안 트리는 `24ef92069f3e7e6916e4824aee93f25e34ef6a35`이다.
- 들어 있는 것: 파일 15개(폴더 항목 8개를 더하면 23항목).
  - 새 집중 시험이 **실제로 읽는 소스만** 넣었다. 목록은 load 훅과 readFileSync를 기록해서 뽑았다.
- 뺀 것: 운영·환경 파일(.env 등), 비밀, node_modules, 빌드 산출물, 그 밖의 후보 파일.
- 외부 패키지는 `sanitize-html`(package.json `^2.18.1`)과 그 하위 의존성뿐이다. `src/lib/sanitize.ts`가 이것을 쓴다. 이미 설치된 것을 쓰고, 새로 설치하지 않는다.

| # | 경로(`mall-builder/` 아래) | 1feb64ee 기준 blob | ZIP blob |
|---|---|---|---|
| 1 | `src/app/hq/templates/actions.ts` | `50f87f7d1704de7331a5a4bf7224ba16df0cb217` | `cc083e049bd2acd2ffd29145fcaca143adeb1ea3` |
| 2 | `src/lib/blocks.ts` | `21ee4e03d1ae37acae830222c2b44d9d38031322` | 같음 |
| 3 | `src/lib/builder/frame.ts` | `22f6dd7af0bc7bde69bd0ffc538bd858ab66175e` | 같음 |
| 4 | `src/lib/builder/hq-admin-rules.ts` | `1e1116b2f827d800173b1ea57002c292aa5e4d0e` | 같음 |
| 5 | `src/lib/builder/hq-templates.ts` | `d528dab6918fc605582df83801b9b8237f2e5a2a` | 같음 |
| 6 | `src/lib/builder/pages.ts` | `b2594a59b933f0391303d9fe7fe08df7e3b630d8` | 같음 |
| 7 | `src/lib/builder/templates.ts` | `e7caa25130f7b4d3ac0ff46005f54ebd7f9d9a03` | 같음 |
| 8 | `src/lib/builder/templates-extra.ts` | `bfe2c359a8217aa835007d57c00b02cb8d6472c3` | 같음 |
| 9 | `src/lib/builder/templates-extra-2.ts` | `d59b1400b3d53a907430c3f45cdb0b24563361df` | 같음 |
| 10 | `src/lib/builder/templates-extra-3.ts` | `76af7fa75331041f45a4e0019139db1ce6b0f0cd` | 같음 |
| 11 | `src/lib/builder/templates-extra-4.ts` | `a7c68e88c83e78b0ab50f36605779fb9a3b9576a` | 같음 |
| 12 | `src/lib/businessInfo.ts` | `7ecc71ed6046ccea1af286feca3306652f9155bc` | 같음 |
| 13 | `src/lib/sanitize.ts` | `1fd1d8e5aa4a5e6b5d62dadc020f79522ffe8862` | 같음 |
| 14 | `src/lib/theme.ts` | `2330b19589a3e95be9cdca53dcf896d5dbe93eb3` | 같음 |
| 15 | `tests/hq-actions-errors.test.mjs` | — (새 파일) | `aa9e56e078c84bc668be359d8527be747c508f96` |

- 13개는 기준과 같다(표의 「같음」). 바뀐 것은 `actions.ts` 하나이고, 시험 파일은 새로 추가됐다.

실행 명령(Node 22.15 이상 또는 23.5 이상, `registerHooks` 필요. IT12는 v26.13.1)
```sh
mkdir m12-review && cd m12-review && unzip ../m12-review-src.zip
shasum -a 256 ../m12-review-src.zip   # b216a83b… 와 대조
cd mall-builder
MB_NODE_MODULES_BASE=<이미 설치된 mall-builder/node_modules 절대 경로> node --test tests/hq-actions-errors.test.mjs
```
- 기대 결과: tests 7, pass 7, fail 0.
- IT12에서 빈 폴더에 풀어 돌린 결과도 같다.
- `MB_NODE_MODULES_BASE`는 시험 파일 안의 대체 경로다. 외부 패키지를 그 폴더에서만 찾는다. 네트워크·DB·설치는 쓰지 않는다.

## 격리본 supabase 복구 기록(보존)

1. 2026-11-29 M12 작업 중, 격리본 `D:/PDS/_tmp/B2B-IT12-E12-M12-ACTIONS-ERRORS/work`에서 일이 생겼다. 참고용으로 임시로 넣은 0083 SQL 하나만 빼야 했는데, `rm -r work/supabase`로 폴더를 통째로 지웠다.
2. 그 상태로 지문을 계산하자 원 후보에 있던 마이그레이션 101개와 prod 2개가 빠진 트리가 나왔다(3904dab3/c7fc145c, 649파일). 이 지문은 **폐기**했고 어디에도 제출하지 않았다.
3. 원 후보 `B2B-IT12-E12-RELEASE-CANDIDATE/candidate/supabase`를 `cp -r`로 다시 복사했다. `diff -rq`로 supabase가 같음을 확인했다. 후보 전체와 비교해도 차이는 `actions.ts` 변경과 시험 추가, 이 2경로뿐이다.
4. 제출한 지문(96513c49/aa1b43ca)은 복구한 뒤에 계산한 것이다. 원 후보, 공유 작업본, 이 ZIP은 이 일과 관계없다. ZIP에는 supabase가 들어 있지 않다.
