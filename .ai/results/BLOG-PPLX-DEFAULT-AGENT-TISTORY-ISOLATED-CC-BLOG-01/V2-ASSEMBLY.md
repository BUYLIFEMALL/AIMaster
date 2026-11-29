# 티스토리 Agent 후보 v2 재현 꾸러미 (2026-11-30, CC-BLOG-01 Claude-subblog, Master msg_acd9af59f0a1)

- 맥미니 저장소에 v2 앱 트리 `605eae0311e236adb16f2d5cd5b5d21a9f9668ab`가 없어서 검수가 멈춘 문제를 풀기 위한 자료입니다.
- 아래 두 방법 모두 Sub에서 빈 폴더에 그대로 해 보았고, 앱 트리가 `605eae03…`으로 나오는 것을 확인했습니다.
- 외부 호출, 제품 편집, 빌드는 없었습니다.

## 방법 1. 정확 소스 ZIP

- 파일: `tistory-auto-blog-v2-e4687f6-src.zip`(격리 커밋 `e4687f6`의 `tistory-auto-blog` 전체를 `git -c core.autocrlf=false archive --format=zip`으로 만듦, 7,305,348바이트)
- SHA-256은 같은 폴더의 `SHA256SUMS`에 있습니다.
- 확인 방법:
  ```bash
  mkdir v2 && cd v2 && unzip -q ../tistory-auto-blog-v2-e4687f6-src.zip
  git init -q && git config core.autocrlf false && git add -A
  git rev-parse "$(git write-tree)":tistory-auto-blog   # → 605eae0311e236adb16f2d5cd5b5d21a9f9668ab
  ```

## 방법 2. 공유 기준 + 누적 패치

1. 공유 저장소의 `e4750d624`에서 `tistory-auto-blog`를 꺼냅니다. 이 커밋의 티스토리 앱 트리는 `86d50849832b7756869bcf7c45d1c94ae14f3feb`이고, 격리 기준 `14003ed`와 같습니다. 그 뒤 티스토리 트리가 바뀌지 않았으므로 지금 공유 HEAD에서 꺼내도 결과는 같습니다.
   ```bash
   mkdir v2b && git -C <공유 저장소> -c core.autocrlf=false archive e4750d624 tistory-auto-blog | tar -x -C v2b
   ```
2. `candidate-v2-cumulative.patch`를 적용합니다. 5경로, +379/−32입니다.
   ```bash
   cd v2b && git init -q && git config core.autocrlf false
   git apply --whitespace=nowarn <이 폴더>/candidate-v2-cumulative.patch
   git add -A && git rev-parse "$(git write-tree)":tistory-auto-blog   # → 605eae0311e236adb16f2d5cd5b5d21a9f9668ab
   ```

## 바뀐 5개 파일

| 경로 | 기준 blob | v2 blob | v2 SHA-256 |
|---|---|---|---|
| `tistory-auto-blog/utils/ai/collector.ts` | `e0ad7ba2a5e7` | `6c5054832695` | `075f09b2ca782393ab7765113ed13490eedbc779117403818850cd2d42f8c0b8` |
| `tistory-auto-blog/tests/perplexity-agent-default.test.cjs` | (새 파일) | `3a71b66b80bd` | `e531fd4e22560637514cf2ab4a07ac9a6f405c60092dfd897392e7bd16eb1a1e` |
| `tistory-auto-blog/tests/perplexity-flow.test.cjs` | `40b669918f2a` | `096ad594c58c` | `12d107644f256d0a50841d57ab2dd8755605ffd7f1545dafc7a009d11a596841` |
| `tistory-auto-blog/tests/perplexity-errors.test.cjs` | `7a6897fa6fd8` | `609b029f956b` | `421805a2251c36b1dd73ee106701c3694d02d432f73c74a5441b90cb0e3ea8ae` |
| `tistory-auto-blog/package.json` | `a72846566daf` | `d3deb0faeeed` | `d7867ed4fc169bc399428416dcdd293cdc64a0ac7dcf6f98811ad45a6cdfa413` |

- 전체 302개 파일의 git blob과 SHA-256 목록은 `v2-FILES.tsv`에 있습니다. 칸은 blob, sha256, 경로 순입니다.

## 검수 실행 (Sub에서 확인한 값)

- `npm run test:perplexity` 해당 6개 파일: 65/65
- 앱 시험 35개 파일 전체: 347/347
- 이전 후보 `3298038`의 `collector.ts`로 바꾸면 `tests/perplexity-agent-default.test.cjs` 16개 중 새 반례 3개만 실패합니다.
- 필요한 의존(새로 설치한 것 없음):
  - 앱 `node_modules`(`typescript`, `react` 등)
  - `collect-draft` 화면 시험용 jsdom(`AIMASTER_JSDOM_PATH`)
  - 35개 파일 전체를 돌릴 때만: 공유 HEAD의 `naver-blog-seo-studio/`와 `scripts/`를 앱 옆에 두어야 합니다(기준 비교 시험이 읽음).
