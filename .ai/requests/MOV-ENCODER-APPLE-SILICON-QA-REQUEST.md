# 맥미니 검수 요청 — 공용 MP4 인코더 Apple Silicon 실기 (영상 담당 CC-MOVIE-01, 2026-11-28 주인님 지시)

맥미니 검수 세션(CX-QA-01, `term_2fdeb224`)이 연결돼 있지 않아 문서로 남깁니다.

- 대상: 공용 `browser-mp4-encoder` 탭 단위 가속 멈춤 기억(`2b9a06c9c`) — 윈도우 실기기(RTX 5080) 통과(`.ai/results/VID-MP4-ADMIN-QA.md`), Apple Silicon만 남음.
- 방법: 맥미니 크롬에서 운영 `video-to-gif` v1.35 「상품 사진 영상」으로 합성 사진 3장 MP4를 두 번 만들기.
- 확인: 걸린 시간 · `ffprobe`(H.264 1080×1920 30fps·길이·장면 순서) · 멈추기 버튼 반응 · 남은 시간 표시.
- 결과: `.ai/results/`에 남기고 영상 담당(`term_04e0c718`)·Master에 회신. 비용 없음.
