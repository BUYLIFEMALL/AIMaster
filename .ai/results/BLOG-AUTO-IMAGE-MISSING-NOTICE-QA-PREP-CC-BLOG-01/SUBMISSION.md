# 제출 안내 — BLOG-AUTO-IMAGE-MISSING-NOTICE-QA-PREP (CC-BLOG-01 Claude-subblog, 2026-11-29)

- Master `msg_66c72c795123` 요청에 따라 PDS 작업 폴더의 검수 자료만 이곳에 올렸습니다.
- 제품 코드, node_modules, 키, 실계정 자료는 넣지 않았습니다. 대조 사본(mutant)도 제품 코드를 고친 사본이라 뺐습니다.
- 원본 위치는 `D:/PDS/_tmp/blog-auto-image-missing-notice-qa-20261129`(GT1)이고, 맥 확인이 끝날 때까지 보존합니다.
- 파일 지문은 `SHA256SUMS`에 있습니다. PDS 원본과 바이트 단위로 같습니다.

## 파일

| 파일 | 원래 위치(PDS 작업 폴더 기준) | 내용 |
|---|---|---|
| `README.md` | `README.md` | 기준 판, 시험 경우, 재현 경로, Sub 실행 결과 |
| `qa-image-missing-notice-synthetic.test.cjs` | `src/ai-auto-blog/tests/` | 합성 시험 8개(React 19 + jsdom, 네트워크 0) |
| `image-missing-notice-repro.html` | `browser/` | 실제 브라우저로 여는 정적 재현 페이지(로그인·네트워크 없음) |
| `make-repro-page.cjs` | `browser/` | 재현 페이지 생성 스크립트(`TSPATH`=typescript 경로, 인자: brokenImageWatch.ts 경로, 출력 경로) |

## 맥에서 돌리는 방법

1. 맥 격리 위치에 공유 HEAD(기준 `d55b047bf`, 대상 4개 파일은 `2f88499da` 판과 같음)의 `ai-auto-blog`를 준비합니다.
2. `qa-image-missing-notice-synthetic.test.cjs`를 그 사본의 `ai-auto-blog/tests/`에 넣습니다. 이 시험은 `../utils/brokenImageWatch.ts`와 `../app/posts/[id]/page.tsx`를 읽습니다.
3. `AIMASTER_JSDOM_PATH`를 맥의 jsdom 경로로 지정하고 실행합니다: `node --test tests/broken-image-watch.test.cjs tests/broken-image-watch-react.test.cjs tests/qa-image-missing-notice-synthetic.test.cjs`. 기대값은 18/18 통과, 건너뜀 0입니다.
4. 대조 시험(선택): `utils/brokenImageWatch.ts`의 `useBrokenImageWatch`만 예전 방식으로 바꾼 사본에서는 QA-4만 실패해야 합니다. 예전 방식은 첫 칸을 `useRef`로만 잡고 `[html]`이 바뀔 때만 `watchBrokenImages`를 다시 붙이는 것입니다. 자세한 것은 README 4-2에 있습니다.
5. 실제 브라우저 확인: `image-missing-notice-repro.html`을 `file://`로 엽니다. 확인 순서는 README 4-3의 1~6단계입니다. 이 단계는 Sub에서 실제 브라우저로 해 보지 않았습니다.
