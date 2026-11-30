# E11 5차 템플릿 — 읽기 후보 분류 (2026-11-30, CC-B2B-FRONT-IT12-01)

- Master msg_d938094e9f22: 「E11은 읽기 후보 분류만 유지」. 그래서 인계 묶음·검수 요청은 만들지 않았다. 패치와 로그는 격리 사본 `D:/PDS/_tmp/B2B-IT12-FRONT-E11B5/`에만 둔다(보존).
- 기준: 운영 v1.19 고정 트리 96513c49. 제품·빌드·버전·운영·DB 변경 0건.

## 분류

| 항목 | 내용 |
|---|---|
| 제품 파일 3개 | `src/lib/builder/templates.ts` +2(운영 = `13049d0bd` 판, 위에 `5affff592` 하나만), `src/lib/builder/templates-extra-5.ts` 새 파일 +284(145~150 도매·B2B 6종), `admin/design/templates/template-gallery.tsx` +44/−10 |
| 갤러리에 섞인 커밋 | 운영이 `13049d0bd`(11-16) 판이라 HEAD 판에 `7c8ee3a81`(색 고르기 키보드: 로빙 tabIndex·화살표·Home/End, 업종 토글 `aria-pressed`), `e4ba29947`(테두리·미리보기 주소가 보이는 색 기준), `90248e5b1`(색 견본 터치 44px), `5affff592`(5차 등록)가 함께 들어 있다. 네 커밋 모두 다른 제품 파일은 고치지 않았고 import도 같다 |
| 격리 후보(참고) | 트리 5598543a7b70eb26fede14c89439ca62214300fc, 패치 `front-e11b5-3paths.patch` sha256 e1e7f3ff20e1ed553f18ff388d8e6d07c4a01f24282f81e054b0c835bdc5a721 |
| 시험(HEAD 템플릿·갤러리 10파일) | 기준 49/56, 후보 61/62 |
| 남은 실패 1개 | `hq-templates-sql.test.mjs`가 `supabase/migrations/0083…sql`을 읽는데 앱 트리에 없어서 ENOENT. 기준에서도 같은 실패라 E11과 무관한 환경 문제다 |
| 네 후보 합본(참고) | 모바일 4 + 대비 4 + 홈 탭 1 + E11 3 → 267a9895960c17bf7e0d05fce87928c1ef515c73, 17개 시험 파일 112/113(같은 ENOENT 1개). 경로 겹침 0 |
| 화면 영향 | 관리자 디자인 메뉴 템플릿 갤러리에만 해당한다. 손님 화면은 몰이 그 템플릿을 적용할 때만 바뀐다 |

## 다음

- 범위와 순번은 Master가 정할 때까지 이 분류만 유지한다.
