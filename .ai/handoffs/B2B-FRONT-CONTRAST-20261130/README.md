# 대비·어두운 모드 묶음 격리 후보 (2026-11-30, CC-B2B-FRONT-IT12-01)

결과 문서: `.ai/results/B2B-FRONT-CONTRAST-ISOLATION-20261130-CC-B2B-FRONT-IT12-01.md`. 범위는 Master msg_eddc5e2c2728을 따랐다. 후보는 `theme.ts`·`globals.css`만이고, 취소선 색 1건은 따로 적는다. 버전 변경·빌드·배포·DB 0건.

| 파일 | 내용 |
|---|---|
| `front-contrast-2paths.patch` | **후보.** 기준 96513c49 → 1bb12beca5b3ea37874c25628fce0992cb4519a9. `src/lib/theme.ts` +93/−0, `src/app/globals.css` +20/−1 |
| `front-contrast-4paths.patch` | 참고용. 위 2파일에 취소선 색 2파일(86e5ad1bf)을 더한 판 → 7800316f7e8636a1bab96d43a79468b12ffa98a8 |
| `test-run-candidate.log` | 2파일 후보 26/27. 실패 1개는 취소선 시험 |
| `test-run-candidate4.log` | 4파일 참고판 27/27 |
| `test-run-combined.log` | 4파일 참고판 + 모바일·태블릿 4파일 패치 합본(349efd9364e082740dcf08c2696bb7e84913bfe2) 43/43. 경로 겹침 0 |
| `test-run-base.log` | 기준 17/27 |
| `nm-fallback.mjs` | 시험 보조. 격리 사본에 없는 패키지를 공유 `mall-builder/node_modules`에서 찾게 하는 resolve 훅이다. 설치하지 않는다 |

재현(격리 사본, 시험 파일은 HEAD의 `tests/theme|dark-header|timesale-dark.test.mjs`를 복사):

```
MB_NODE_MODULES_BASE=//Gt1_mega/d/AIMaster/mall-builder/node_modules NODE_PATH=$MB_NODE_MODULES_BASE \
node --import file:///<경로>/nm-fallback.mjs --test tests/theme.test.mjs tests/dark-header.test.mjs tests/timesale-dark.test.mjs
```

격리 사본: `D:/PDS/_tmp/B2B-IT12-FRONT-CONTRAST/{base,candidate,candidate4,combined,r-*}` (보존).
