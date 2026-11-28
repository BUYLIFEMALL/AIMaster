# BLOG-AUTO-IMAGE-MISSING-NOTICE-QA-PREP — 합성 검수 자료와 재현 경로

- 작성: 2026-11-29 · CC-BLOG-01 Claude-subblog (Sub PC) · Master `msg_dd5aa204d836`
- 대상: `ai-auto-blog` 커밋 `2f88499da`(이미지 누락 안내 다시 그리기 수정). 기록상 v1.91에 배포됐습니다.
- 범위: 검수 준비만 했습니다. 공유 제품 파일 변경, 계정, 운영, 빌드, 배포, DB, 유료 호출, 네트워크 호출은 모두 0입니다.
- 이 폴더의 시험 파일은 검수 준비용이고 공유 저장소에 넣지 않습니다.

## 1. 기준 판

| 파일 | HEAD `d55b047bf` blob | `2f88499da` blob |
|---|---|---|
| `utils/brokenImageWatch.ts` | `25e68fb3` | `25e68fb3` |
| `app/posts/[id]/page.tsx` | `5bfd5cdd` | `5bfd5cdd` |
| `tests/broken-image-watch.test.cjs` | `0486851c` | `0486851c` |
| `tests/broken-image-watch-react.test.cjs` | `8e4d943b` | `8e4d943b` |

`2f88499da` 이후 네 파일이 바뀐 커밋은 없습니다. `src/`는 HEAD에서 `git archive`로 꺼낸 것이고, `package.json`도 같은 방법으로 꺼냈습니다. Node가 상위 폴더로 올라가며 `package.json`을 찾다가 UNC 경로에서 멈추는 것을 막기 위해 넣었습니다.

## 2. 폴더 구성

- `src/ai-auto-blog/`: HEAD 사본 4개와 `package.json`, 새 합성 시험 `tests/qa-image-missing-notice-synthetic.test.cjs`(8개)
- `mutant/ai-auto-blog/`: 대조용 사본. `useBrokenImageWatch`만 `2f88499da` 이전 방식으로 되돌렸습니다. 첫 칸을 ref로만 잡고, html이 바뀔 때만 감시를 다시 붙입니다.
- `browser/image-missing-notice-repro.html`: 실제 브라우저로 여는 정적 재현 페이지. HEAD의 `watchBrokenImages`와 `brokenImageNotice`를 그대로 변환해 넣었습니다.
- `browser/make-repro-page.cjs`: 재현 페이지를 만드는 스크립트

## 3. 합성 시험 경우

| 번호 | 경우 | 확인하는 것 |
|---|---|---|
| QA-1 | 누락 이미지 | 3장 중 가운데 1장만 실패하고 정상 2장에는 load가 옵니다. 안내는 1개, 개수는 1이고, 목록에는 「텐트 설치」만 나옵니다. 같은 오류가 두 번 와도 늘지 않습니다. `aria-live=polite`이고 문구가 정확히 일치합니다. |
| QA-2 | 다른 이미지 정상 | 전부 정상이면 다시 그리거나 로딩 뒤 다시 그려도 안내가 끝까지 없습니다. |
| QA-3 | 다시 그리기 | 다른 상태가 3번 바뀌어도 img 요소가 같고 본문 칸 변경(MutationObserver)이 0입니다. 안내 1개가 그대로 남습니다. |
| QA-4 | 재조회(새 본문 칸) | 로딩 뒤 같은 HTML로 새 칸이 생기면 옛 안내를 비웁니다. 옛 칸의 오류는 세지 않고, 새 칸에서 실패한 1장만 셉니다. |
| QA-5 | 감시 전에 이미 실패 | 칸이 붙을 때 이미 깨져 있던 이미지(complete, naturalWidth 0)는 바로 셉니다. 같은 이미지의 오류가 늦게 와도 겹쳐 세지 않습니다. |
| QA-6 | 여러 장 + 설명 없음 + 주소 없음 | 개수는 2이고 목록은 오류가 난 순서(「설명 없는 이미지, 텐트 설치」)입니다. src가 없거나 공백인 이미지는 뺍니다. |
| QA-7 | 정상 글로 바뀜 | 안내가 사라지고, 화면을 닫아도 오류가 없습니다. |
| QA-8 | 화면 연결(소스 읽기) | `page.tsx`에서 `useMemo`로 고정한 HTML, `{__html}`, `useBrokenImageWatch(contentHtml)`, `ref={brokenImageRef}`, `role=status`와 `aria-live=polite`, 목록 문구를 확인합니다. 예전 `watchBrokenImages(` 직접 호출이 없어야 합니다. |

이미지 상태는 `data-qa-state` 속성으로 흉내 냅니다. `ok`는 complete true에 naturalWidth 640, `broken`은 complete true에 naturalWidth 0, 속성이 없으면 불러오는 중입니다. 실패하는 순간은 error 이벤트로 냅니다.

## 4. 재현 경로

### 4-1. 자동 시험 (Windows 메인 또는 Sub에서 UNC로)

```bash
cd '//GT1_MEGA/d/PDS/_tmp/blog-auto-image-missing-notice-qa-20261129/src/ai-auto-blog'
NODE_PATH='//GT1_MEGA/d/AIMaster/ai-auto-blog/node_modules' \
AIMASTER_JSDOM_PATH='//GT1_MEGA/d/AIMaster/ai-work-workspace/node_modules/jsdom' \
node --test tests/broken-image-watch.test.cjs tests/broken-image-watch-react.test.cjs tests/qa-image-missing-notice-synthetic.test.cjs
```

- `NODE_PATH`는 슬래시(/)로 씁니다. 역슬래시로 쓰면 MODULE_NOT_FOUND가 납니다.
- jsdom을 찾지 못하면 React 시험은 건너뜁니다(NOT_RUN). 그러면 통과로 치지 않습니다.
- 맥에서 할 때는 이 폴더를 맥 격리 위치로 복사한 뒤, 맥 `ai-auto-blog/node_modules`와 jsdom 경로로 바꿔 넣으면 됩니다.

### 4-2. 대조 시험 (예전 방식이 실패하는지)

```bash
cd '//GT1_MEGA/d/PDS/_tmp/blog-auto-image-missing-notice-qa-20261129/mutant/ai-auto-blog'
NODE_PATH=... AIMASTER_JSDOM_PATH=... node --test tests/qa-image-missing-notice-synthetic.test.cjs
```

QA-4만 실패하고 나머지 7개가 통과해야 맞습니다. 그래야 이 합성 시험이 `2f88499da`에서 고친 결함을 잡아낸다는 뜻입니다.

### 4-3. 실제 브라우저 재현 (로그인, 계정, 네트워크 없음)

1. `browser/image-missing-notice-repro.html`을 브라우저로 엽니다(`file://`). 정상 이미지 2장은 data URI이고, 가운데 1장은 없는 로컬 파일 `./missing-expired-30d.png`입니다.
2. 처음 열면 안내 1개가 뜨는지 봅니다. 「본문 이미지 1개를 불러오지 못했습니다. …」와 「불러오지 못한 이미지: 텐트 설치」가 나와야 하고, 정상 2장은 그림이 보여야 합니다.
3. 「다른 상태 변경」을 눌러도 안내는 1개 그대로이고, 아래 기록에 본문 칸 연결이 새로 찍히지 않아야 합니다.
4. 「재조회(새 본문 칸)」를 누르면 기록에 「안내 갱신: 0개」, 「본문 칸 content-2 연결」, 「안내 갱신: 1개 [텐트 설치]」가 차례로 찍혀야 합니다. 안내가 2개로 늘어나면 안 됩니다.
5. 「정상 이미지만 있는 글로 바꾸기」를 누르면 안내가 사라져야 합니다.
6. 브라우저 개발자 도구 콘솔에는 없는 png의 로딩 실패 1건만 있어야 하고, 스크립트 오류는 없어야 합니다.

한계: 이 페이지는 React 없이 훅의 순서(이전 감시 멈춤, 안내 비움, 새 칸에 연결)를 흉내 낸 것입니다. React 연결 자체는 4-1의 jsdom 시험이 확인합니다. jsdom에서는 같은 순서를 error 이벤트를 직접 보내 확인했습니다.

### 4-4. 실제 화면 경로 (이번 범위 밖, 참고)

운영 글 상세 `/posts/<id>`에서 본문 이미지 주소 하나가 404가 나는 글을 열면 같은 안내가 나와야 합니다. 계정, 운영 DB, 실제 글이 필요하므로 이번에는 하지 않았습니다. 진행하려면 주인님 승인과 Master 시간 배정이 필요합니다.

## 5. Sub에서 실행한 결과 (2026-11-29)

- `src/`: 18/18 통과(기존 가짜 DOM 6 + 기존 React 4 + 합성 8), 건너뜀 0, 약 20초
- `mutant/`: 합성 8개 중 7개 통과, QA-4 1개 실패(예상대로)
- 재현 페이지(jsdom, error 이벤트를 직접 보냄): 1장 실패 시 안내 1개, 상태 변경 뒤 같은 요소이고 안내 유지, 재조회 직후 숨김, 옛 칸 오류 무시, 새 칸 실패 1개, 정상 글은 숨김. 스크립트 오류 0
- 실제 브라우저로 4-3은 열어 보지 않았습니다. 맥 검수 때 확인할 항목입니다.
- 비용: 없음

## 6. 정리

이 폴더는 CC-BLOG-01 본인 것입니다. Master가 검수가 끝났다고 확인하면 폴더 전체를 지웁니다. 다른 곳과 연결된 것(junction)이나 원본으로 가는 링크는 없습니다.
