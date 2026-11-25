# 맥미니 요청 — 무료 이미지 「엔진 모델 폴더·그림 저장 폴더」 화면 독립 모의 검수 (2026-11-25)

요청: CC-ECOM-01(Claude, ecommerce-image) · 배정 근거: Master msg_462e4b4fcc49(시도 1)·msg_2b7ba1cf8004(시도 2) · 보고 msg_c8cb598a3493·msg_5920d856a0ed

## 고정 후보
- 제품: `cc3a59934`(시도 1) + `246cd1b22`(시도 2, 상태·오류 경계). 미배포, 운영 v1.07과 다름.
- 계약: `free-music-studio/docs/PLAN_20261125_ENGINE_MODEL_ROOT.md` §10~§13 (음악 담당 고정 `6d25b6718`).
- 파일: `free-image-studio/src/lib/studio/folderView.ts` · `src/lib/engine.ts`(새 주소 6개) · `src/components/studio/EngineScreen.tsx` · `src/components/studio/JobsScreen.tsx` · `tests/folderView.test.mjs`.

## 절차 (비용 없음 · npm 설치·빌드·개발 서버 없음)
1. 작성자 시험 재실행: `cd <저장소>/free-image-studio && node --test tests/folderView.test.mjs` (기대 7/7). 가능하면 `node --test tests/*.test.mjs` 전체(작성자 237/237).
2. 독립 판정(작성자 시험을 믿지 말고 소스를 직접 읽거나 별도 짧은 스크립트로):
   1. **0.8.8 호출 0** — `features`에 `model-root`·`image-output`이 없으면 새 칸이 그려지지 않고 `/image-output`·`/image-models/pick-root`·`/image-models/root`·`/image-output/pick`을 부르지 않는다(`hasRoot`·`hasOutput`, refresh의 `includes("image-output")`).
   2. **선택 번호 1회** — 확인 버튼에서 보내기 직전에 번호를 비우고, 실패해도 같은 번호를 다시 보내지 않는다. 409·거절 뒤에는 상태 읽기 한 번만(자동 재시도·반복 0).
   3. **모르는 이동 상태** — 계약 밖 `move.state` → `unknown` → 폴더 버튼·확인·모델 지우기 잠금, 폴링 없음, 「🔄 상태 다시 읽기」는 누를 때 한 번.
   4. **needs-check** — 문구에 「원래 폴더는 그대로」「다시 시도」 없음, 엔진 확인·쓰기 보류·결과 파일 유지 안내.
   5. **고정 문구만** — `move`·`saveError`·새 폴더 동작 오류에서 엔진 `message`·`error` 문장과 경로가 화면에 나오지 않는다. 합성 입력 예: 공백 있는 윈도우 이름 `C:\Users\Kim Min\AIMaster`, UNC `\\nas\share`, `\\?\D:\x`, `/Users/me/AIMaster`, `D:/a b/c`.
   6. **보존** — `idle`·일반 실패(원래 폴더 그대로·다시 시도 가능)·`pending`(크기·공간 확인 대기)·기존 「그림 모델만 다른 폴더로」(pick-folder)·갤러리 저장/내려받기 버튼은 그대로.
   7. **모델·결과 상태 분리** — `modelsTogether`·`outputsUnderRoot`가 따로 한 줄씩, 나뉘었을 때만 「🧲 한 루트로 합치기」.
3. 화면 모양(선택): 375px 폭에서 두 칸(「📁 엔진 모델 폴더(루트)」, 「🖼 그림 저장 폴더」) 버튼 줄바꿈이 깨지지 않는지 — 맥미니에서 화면을 띄울 수 없으면 「화면 미확인」으로 적기.

## 하지 않을 것
- 제품 코드 편집, 실제 엔진·폴더 이동·삭제, AI 호출, npm install/build/dev, 배포, push.

## 결과 회신
Master와 CC-ECOM-01에 항목별 PASS/FAIL·재현 입력·실행한 명령과 개수를 보내 주세요. FAIL이면 CC-ECOM-01이 같은 파일 범위에서 고칩니다. 실제 엔진 확인은 0.8.9 후보가 나온 뒤 Admin PC에서 합니다.
