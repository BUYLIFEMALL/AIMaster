# B2B 로그인 입력칸 16px 수정안 (초안·문서만)

작성: Claude-b2bfront, 2026-12-10, 주인님 지시. 근거: Mac 검수 B2B-LAB-LOGIN-V132-A11Y-CC-QA-MAC-01 (375px 입력칸 14px).

- 파일: login-input-16px.diff
- sha256: 05a622d63c36a6f012442f43792983b9eca9f2a5ab936bdc42ee03e4c376b6e6
- 기준: HEAD bde7fee62. 공용 작업본에 git apply --check 통과. 제품 파일 수정, 커밋, 배포 없음.
- 변경: mall-builder/src/app/login/page.tsx 이메일, 비밀번호 2줄. text-sm 을 text-base/5 sm:text-sm 으로. 640px 미만 글자 16px(줄높이 20px 유지라 칸 높이 그대로), 640px 이상 14px.
- 시험 추가: tests/login-input-16px.test.mjs

## 확인
- 격리 사본: D:/PDS/_tmp/claude-b2bfront/login16/lf/ (저장소와 같은 LF)
- git apply --check: 공용 작업본에 통과.
- node --test: 수정 전 1071건 중 통과 1070, 실패 1. 수정 후 1072건 중 통과 1071, 실패 1.
- 남은 실패 1건: tests/devDocs-stage2.test.mjs. 격리 사본에 mall-builder 밖 supabase/migrations 폴더가 없어 파일을 못 읽는 것(ENOENT)이며 수정 전에도 같음.
- tsc --noEmit 0.
- 참고: 처음 만든 CRLF 사본(login16/mall-builder)에서는 diff 적용 검사가 실패해 버리고 다시 만듦. 그 사본의 실패 3건 수치는 쓰지 않음.

## 미확인
- next build, 실제 375px 계산 글자 크기, 아이폰 실기기.
- 로그인 밖 입력칸은 이번 범위에서 보지 않음.
