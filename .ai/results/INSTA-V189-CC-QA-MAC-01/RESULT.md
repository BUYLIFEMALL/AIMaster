# INSTA v1.89 후보 맥 독립 검수 (CC-QA-MAC-01, Claude-mactest)

- 2026-12-10 KST · MacMini · 배정 Master `msg_1543b17c6f47` · 대상 `.ai/results/INSTA-V189-CAND-20261210-CC-SNS-01/`(Claude-sns).
- 격리: `git archive ac1754521 insta_auto_poster`를 저장소 밖 임시 폴더에 풀어 기준/후보 두 벌 사용. 공용 인덱스·제품 파일·운영 DB·배포·게시·유료 호출 0. 설치 0(저장소 `node_modules` 연결).

## 판정: 조건부 PASS (공용 사본 순번 조건 1건)

| 항목 | 결과 |
|---|---|
| 패치 지문 | `bfad1367a76806879905aa4580fe13ac3f1a60e5ca8469dd9e44457d95d830c2` 일치 |
| 기준 트리 | `afa3bdc92`·`ac1754521` 모두 `insta_auto_poster` 트리 `752e922890e3`(같음) |
| 적용 | `git apply --check` 통과, 실제 적용 뒤 바뀐 파일 정확히 11개, `APP_VERSION` v1.89 |
| 타입 검사 | `tsc --noEmit` 기준 0 / 후보 0 오류 |
| 집중·전체 시험 24파일 | 기준 241개 중 통과 229·실패 6 = 후보 통과 229·실패 6, **시험별 결과 완전 동일**(`base-tests.txt`·`cand-tests.txt`) → 신규 회귀 0 |
| 모바일 | 반응형(`sm:`) 클래스 증감 없음, 44px 높이 `h-11` 6→8곳(감소 0) |
| 다크 | 지운 줄의 밝은 색(`bg-white` 5, `neutral-*` 32 등) → 더한 줄은 어두운 화면용 `text-slate-100~300` 13개, 새 흰 배경 0 |

### 실패 6건 = 모두 기존·환경(기준에서도 같음)
1~3. `recordPosted` R5·R7 3건 — 퇴역한 옛 로그인 가정(Claude-sns 보고와 같음).
4. 「권유 표현 사본은 draftGuard 원본과 같다」, 5. 「공용 게시 사본 3곳이 기준과 같다」 — 격리 사본에 다른 프로그램 원본이 없어 실패(환경).
6. 「피드 이미지는 JPEG로 저장」 — 공용 `node_modules`가 Windows 설치라 `sharp` 맥용 실행 파일이 없음(환경). Windows 결과(통과 230·실패 5)와의 차이 1건이 이것.
- 맥 실행 조건: `tsx`가 쓰는 `esbuild`도 Windows판이라 이미 설치된 같은 버전 0.28.2 맥판을 `ESBUILD_BINARY_PATH`로 지정해 실행.

## 조건: 공용 safeFetch 사본 순번
- 후보 사본 `insta_auto_poster/src/lib/cardnews/safeFetch.ts` = `06b44d63`(현재 HEAD 기준 원본과 같음).
- 원격 `afa3bdc92`·`ac1754521`의 기준 원본 `tistory-auto-blog/utils/safeFetch.ts`와 다른 사본들은 예전 판 `66a79d96`.
- 기준 원본을 바꾼 커밋은 **`90e2ca734`**(blog), 다른 사본 6곳은 **`d2a742fb0`**. 둘 다 원격 두 기준에 미포함.
- 따라서 INSTA 후보만 원격에 올리면 `check-shared-modules`가 INSTA 사본 불일치로 실패한다. **`90e2ca734` + `d2a742fb0`을 같은 순번(또는 먼저)** 올려야 한다. Claude-sns RESULT §5는 `d2a742fb0`만 적어 기준 원본 커밋 `90e2ca734`가 빠져 있음 — 순번표에 함께 적을 것.

## 범위 밖
- 실제 화면 375px·다크 실측(운영 배포 전이라 정적 대조만), 실제 게시, Windows Next 빌드.
