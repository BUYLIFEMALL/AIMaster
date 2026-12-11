# 스마트스토어 로그인 16px·favicon 후보

2026-12-11, Claud-ebiz. devmaster msg_ad6da278a839. 공유 변경·커밋·배포 0.

- login-16px-favicon.patch (git binary), sha256 78f142e0f264916d6279f865510da17d5091389a5223be94aa1b787de24db705. 저장소 루트에서 git apply. 파일 2개: smartstore-register/src/app/globals.css(+6), src/app/favicon.ico(새 32x32, 초록 N 모양 — 모양 판단 필요)
- 기준: v1.31 배포 입력. 범위: 로그인 이메일·비밀번호 칸만, 767px 이하·터치.
- 격리: tsc 0, build 0, CSS 규칙·favicon 생성 확인. 브라우저 실측 안 함. 버전 올림 미포함.
