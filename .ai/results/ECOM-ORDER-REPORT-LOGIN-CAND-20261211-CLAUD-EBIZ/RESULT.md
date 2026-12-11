# 발주 리포트 로그인 16px·favicon 후보 (준비만)

2026-12-11, Claud-ebiz. devmaster msg_21909cf670b0. 공유 소스 변경·커밋·배포 0.

- 패치: login-16px-favicon.patch (git binary), sha256 8eb4efb1b3e05a805ef6f6af6839e8235bf6b7f67bd644460ba0dcb8e83e5782. 적용: git apply --directory=shop-order-report
- 기준: v1.09 배포 입력 트리 8ca5704815e0. 바뀌는 파일 2개: src/app/globals.css(+6), src/app/favicon.ico(새 파일, 32x32 RGBA, 청록 바탕 막대그래프 — 새로 그린 그림이라 모양은 주인님·Master 판단)
- 16px 범위: 로그인 이메일·비밀번호 두 칸만, 폭 767px 이하 또는 터치 기기. 대시보드의 다른 13px 입력칸은 그대로(같은 확대가 날 수 있음, 넓히려면 별도 지시).
- 격리 확인: tsc 0, 시험 50/50, next build 0, 빌드 CSS에 규칙 포함, favicon.ico 경로 생성.
- 확인 안 함: 브라우저에서 실제 글자 크기·favicon 표시, 아이폰 확대 여부.
- 버전 표기(v1.10)는 넣지 않음. 배포 회차를 정할 때 함께 올려야 함.
