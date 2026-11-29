# B2B E12 운영 배포 고정 후보 — 검수자용 묶음 (2026-11-29, CC-B2B-FRONT-IT12-01)

- 배정: Master msg_011c6a88d91b. 앞선 단계: msg_7defd3d96877 → msg_f1afe12addfe, 문서 커밋 e72bcdea4.
- **검수자:** Master(CX-MASTER-01)와 독립 QA(Master가 배정). 작성자 IT12-b2bfront는 검수 판정을 하지 않는다.
- 이 묶음은 읽기용이다. 공유 작업본(`mall-builder/`)·브랜치·색인을 건드리지 않았다. 빌드·배포·운영 권한과도 분리되어 있다. IT12 계정 push는 403이라 push를 다시 시도하지 않았다.

## 1. 고정 지문

| 항목 | 값 |
|---|---|
| 기준 트리(운영 v1.18 재구성) | `d35ad4b1696902d22902cd4d8f59b6a2afc42fa1`, 741파일 |
| 후보 트리(기준 + E12 11경로, 버전 줄 v1.18 그대로) | `1feb64ee62b782bd4660321197646c0771a365b5`, 750파일 |
| 정확 패치 `e12-11paths.patch` | sha256 `05ea510e7ea7473e07651db44b5fcc0cf6b777fbe9cb8ab27c9c042263d4d011`, 11 files +1624/−4, 기준에 `git apply --check` 종료코드 0 |
| `MANIFEST.json` | sha256 `1276f9f842e784f28759848ac89e17c449c1699bcc2d5dc0e631ec04bb5ce5f6` |

- 패치와 MANIFEST는 IT12 격리 사본 `D:/PDS/_tmp/B2B-IT12-E12-RELEASE-CANDIDATE`의 파일을 그대로 복사했다(`cmp`로 바이트 같음 확인).
- 미확인: 기준 트리와 운영 v1.18 **실제 Vercel 업로드** 사이의 동일성. 지문은 배포 기록의 트리 앞자리 `d35ad4b1`과 맞을 뿐이다. 실제 업로드 목록이나 해시가 필요하다(Master).

## 2. 11경로(후보 blob = 저장소 HEAD blob)

| # | 경로(`mall-builder/` 아래) | 구분 | 기준 blob | 후보 blob |
|---|---|---|---|---|
| 1 | `src/app/hq/templates/actions.ts` | 추가 | — | 50f87f7d1704de7331a5a4bf7224ba16df0cb217 |
| 2 | `src/app/hq/templates/hq-templates-admin.tsx` | 추가 | — | 0c1a8f7cc42f1531b94a5e2260468b3ec238cc80 |
| 3 | `src/app/hq/templates/page.tsx` | 추가 | — | e6f36554a3861b34c725eba95b5c3b1b79252933 |
| 4 | `src/app/s/[store]/admin/design/templates/hq-recommended.tsx` | 추가 | — | 602d7541680177309a26190cbf8262becc5f57fe |
| 5 | `src/lib/builder/hq-admin-rules.ts` | 추가 | — | 1e1116b2f827d800173b1ea57002c292aa5e4d0e |
| 6 | `src/lib/builder/hq-store.ts` | 추가 | — | 2f7d4253cddbb6060f1db8f1085ab81e87a99924 |
| 7 | `src/lib/builder/hq-open.ts` | 추가 | — | 78435834fe8205186fc264ef1d6d5468455ce388 |
| 8 | `src/lib/builder/hq-templates.ts` | 추가 | — | d528dab6918fc605582df83801b9b8237f2e5a2a |
| 9 | `src/lib/builder/hq-gallery.ts` | 추가 | — | 7c855edc31382fc0b7eec1c6cd681cb7d93b2f47 |
| 10 | `src/app/s/[store]/admin/design/page.tsx` | 변경 | 7cae19718cee1d2a070c8b16ec318b0a48b6a0a3 | a67166b5766f6be5ed50ff91fd05902b2de4836c |
| 11 | `src/app/s/[store]/admin/design/templates/page.tsx` | 변경 | bbd79017416b6bac06db881afba0e00519636725 | 8384eb7aa3b391f41be2caf2aa19532e5ec732a1 |

검수자 확인 방법(로컬, 네트워크 없이)
1. 기준 트리를 만든다. 저장소 `4e7a6959:mall-builder`(autocrlf 끔), version.ts 60384be4의 v1.17→v1.18 한 줄, IT12 백엔드 3경로 blob(fc67bdba, 118bf497, 27e2af2a)을 쓴다. 레시피는 `.ai/results/B2B-E12-RELEASE-PREREQ-20261129-CC-B2B-FRONT-IT12-01.md` 6절에 있다. 결과가 `write-tree` → d35ad4b1…인지 본다.
2. 그 위에 `git apply e12-11paths.patch` 한 뒤 `write-tree` → 1feb64ee…인지 본다.
3. 11경로의 blob을 위 표와 대조한다. 위 표의 후보 blob은 `git rev-parse HEAD:mall-builder/<경로>`로도 확인할 수 있다.

## 3. 독립 QA 계획 — 정정판

원 계획은 `.ai/results/B2B-E12-RELEASE-CANDIDATE-20261129-CC-B2B-FRONT-IT12-01.md` 3절에 있다. Master 지적(msg_011c6a88d91b)에 따라 **M12를 아래로 바꾼다.** 나머지 Q0, Q1 M1~M11·M13, Q2 G1~G9는 원 계획과 같다.

| # | 확인 | 통과 조건(정정) |
|---|---|---|
| M12 | 서버 동작이 DB·PostgREST 오류를 화면에 보이는 방식 | DB·PostgREST 예외 원문(SQL 상태·제약 이름·함수 이름·스키마 등 내부 정보)이 화면 안내에 **그대로 나오지 않는다.** 사용자에게는 정해진 안전한 안내 문구만 보이고, 원문은 내부 기록(서버 로그 등)으로 **따로** 남는다. 「원문이 그대로 보이고 화면이 멈추지 않음」만으로는 통과가 아니다 |

**작성자가 미리 알리는 예상 결과: M12는 현재 후보에서 불통과가 예상된다.**
- 근거: `src/app/hq/templates/actions.ts` 72·88·104·115행이 `{ ok: false, error: error.message }`로 Supabase 오류 원문을 그대로 화면에 돌려준다.
  - 72·88·104행은 저장, 115행은 상태 전환 6종이 공통으로 거치는 곳이다.
- hq 경로 전체에 내부 기록(`console.error` 등)은 0곳이다.
- 0083이 내는 `raise exception` 문구는 사람이 읽을 한국어로 쓰여 있다. 하지만 같은 통로로 제약 위반, 함수 없음, 권한 오류 같은 PostgREST 원문도 그대로 지나갈 수 있다.
- 고치려면 제품 코드를 바꿔야 한다. 그러면 후보 트리 지문이 바뀌므로 새 후보와 새 지문으로 다시 만들어야 한다.
- 고칠지, 이 판에서 받아들일지는 Master가 정한다. IT12는 배정이 있을 때만 고친다.
- 갤러리·편집기 경로(76a89ffaa)는 RPC 오류를 null이나 [] 또는 정해진 안내 3종(HQ_OPEN_MESSAGE)으로 바꾸고 원문을 보이지 않는다. 그래서 G7은 이 기준과 충돌하지 않는다. 다만 그쪽도 내부 기록은 0곳이니, 「내부 기록 분리」를 G 경로에도 요구할지 Master가 정한다.

## 4. 이 폴더 파일

- `README.md`(이 문서)
- `e12-11paths.patch`
- `MANIFEST.json`
- `SHA256SUMS.txt`(위 세 파일)
