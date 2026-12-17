# 모션 사전 R5 자체 제작 영상·사진 (2026-12-17)

- 근거: 주인님 채팅 「7영상은 새로 생성해서 넣어」, 질문 창 답 「영상 2개와 사진 3장 모두」「무료 자체 제작」. Master msg_c3a311e5f430(R5 준비 지시).
- 상태: **임시본(검수용 후보)** — Codex-classtest 독립 검수 PASS 뒤 최종본. 운영 등록·배포는 Master 순번에서 따로 합니다.
- 비용: 0원. 외부 유료 호출·외부 자산 없음. 사람·목소리 없음, 자막만.

## 무엇으로 바꿨나
| 원본(사람 나옴, 넣지 않음) | R5 자체 제작본 | 만든 방법 |
|---|---|---|
| 강사 촬영 장면 bg_talk.jpg | frames/bg_talk.jpg 1920×1080 빈 의자·책상·마이크·화분 | media-src/scenes.html?s=talk (SVG 그림) → ego 캡처 → ffmpeg JPG |
| 강연장 bg_hall.jpg | frames/bg_hall.jpg 1920×1080 빈 좌석·BUYLIFE 연단·화면(784,176–1586,658 그대로) | scenes.html?s=hall |
| 포장 작업자 ph_bag.jpg | frames/ph_bag.jpg 1344×768 종이백·종이 묶음·테이프·상자 | scenes.html?s=bag |
| 소개 영상 1분 42초 | media/motion-intro.mp4 56초 1280×720 H.264 무음 + 포스터 | 안내 화면(slides.html) + 사전 실제 화면 캡처(예시 카드 M01·S08·I06 움직임, 고르기·채우기·복사 화면) → build-video.mjs |
| 설치 영상 2분 8초 | media/install-guide.mp4 1분 7초 1280×720 H.264 무음 + 포스터 | 준비물 4가지·쉬운 길·맥·윈도·스킬·점검·주문 안내 화면 + 설치 안내 칸 캡처 |

- 사람이 오린 그림 층(*_person.webp, CUT61)은 계속 넣지 않습니다. 나무 벽 배경(bg_wood)은 R2의 자체 그림 bg_studio.svg 그대로입니다. 쓰지 않게 된 bg_stage.svg는 뺐습니다.
- 화면 글: 「1분 42초」→「56초」 5곳, 「2분 8초」→「1분 7초」 3곳, 「▶ 2분 영상」→「▶ 1분 영상」, 「자막이 영상에 들어 있어요.」→「소리 없이 자막으로 보여 드려요.」. 소개 칸·재생 단추·작게 접기·다시 보기와 설치 영상 칸은 원본 구조 그대로입니다.
- 작게 접기 기억(nd_motion_intro_v2)은 원본과 같은 화면 설정용 표시이며 회원 자료가 아닙니다(회원 자료는 기존 nd_motion_u:<회원 id>).

## 다시 만드는 법
1. 시험 서버: `node D:/PDS/_tmp/claude-class/R11-QA/serveM.mjs <후보> D:/PDS/_tmp/claude-class/WIDGET-FOCUS/prod.js`
2. 그림: `ego-browser nodejs < media-src/cap-scenes.mjs` → ffmpeg로 JPG(q:v 3)
3. 영상 장면: cap-slides.mjs, cap-motion.mjs(카드 번호 넣어 3번), cap-stills.mjs → `node media-src/build-video.mjs` → 포스터는 1.5초 장면
4. 변환: R4 변환 스크립트에 `node media-src/R5-patch.mjs scripts/port-original.mjs` 적용 → `node scripts/port-original.mjs <원본 수집 폴더>` (자체 제작 파일 위치는 환경변수 R5_MEDIA, 기본 D:/PDS/_tmp/claude-class/R5-MEDIA)

## 파일 지문(sha256)
```
e7ac0e927b2805b9a91b7f9640ed9505dee83657560dbd7e28f3b8718935db2b *frames/bg_talk.jpg
82ca62df2994aab84c0d729b267581a7a368d211c9a078b387479c2bd8875c4d *frames/bg_hall.jpg
55ef2bf23b4a25912884e770cc3fb0599fe34207608994e87754f5bdeaf4487a *frames/ph_bag.jpg
364c0150a03a462e3eeebf5fd71c37c9c1062b7ed4d75248435ff3673c9248f8 *media/motion-intro.mp4
2e38edd8b6578dee7a0bd595cf9bf8da8945160645a542993e03ec5f286abe8a *media/motion-intro-poster.jpg
a4725aa1a3ef680014e13b143220777e55cc7d314e0c6d94151d0cec76025706 *media/install-guide.mp4
3f6fd12e9fe51a0b507aa6c9c5a5b48a024e6509cdfddc655161724098b12f87 *media/install-guide-poster.jpg
```
