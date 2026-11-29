# MOV-N2 HyperFrames 렌더 사전 검증 (CC-MOVIE-01 Claud-video, 2026-11-29)

- 근거: 승인된 플랜 `docs/PLAN_20261125_VIDEO_AUTOMATION_TECH.md` §2 N2(비용 0, 판단 자료만). 주인님 「진행시켜」, Master 보고 `msg_6a8adef53aca`.
- 범위: 저장소 밖 `D:/PDS/_tmp/mov-n2-hyperframes/`에서만. 운영 코드 연결·저장소 제품 파일 수정·빌드·배포·DB·유료 호출 0. HyperFrames 이용 기록 전송(`events`·`feedback`)은 주인님 확인 전이라 보내지 않음.
- 판정: **PASS(렌더 가능)** · 추천: **회원 PC 실행기 2세대로는 보류**, 내부 시안·검사 도구로만 부분 채택 검토.

## 1. 무엇을 만들었나

원스톱 v1.57 단어 강조 자막 3종(`shorts-onestop-studio/src/lib/render/scene.ts` `drawWordCaption`)을 같은 값으로 HTML·CSS·GSAP으로 다시 만들어 1080×1920·30fps·5초로 렌더했다.

| 모양 | 원스톱 값(코드) | HyperFrames 재현 |
|---|---|---|
| bounce | 800 굵기 58px, 검정 12px 외곽선, 지금 낱말 `#fde047` + 1.30→1.08배(0.18초) | `-webkit-text-stroke:12px` + `paint-order:stroke fill`, GSAP `fromTo scale` |
| boxword | 줄 상자 `rgba(0,0,0,.5)` 반경 18, 지금 낱말 강조색 상자(반경 12) + `#111827` 글자 | 같은 값, 강조색 `#818cf8`(미드나잇 테마) |
| karaoke | 줄 상자 + 지금 `#fde047` · 지난 흰색 · 앞으로 흰색 72% | 같은 값 |
| (추가) 한글 줄바꿈 | 원스톱은 줄바꿈 없이 글자를 줄임(34px까지) | 960px 폭 `word-break: keep-all` |

낱말 시작 시각은 0.4·1.2·2.0·2.8초로 고정했다. 화면 원본은 [`index.html.txt`](index.html.txt)이다. 글꼴은 Windows 기본 `C:/Windows/Fonts/NotoSansKR-VF.ttf`(가변, 굵기 800)를 프로젝트 `assets/fonts/`에 복사해 `@font-face`로 썼다. Noto Sans KR은 HyperFrames 내장 글꼴이 아니라서 파일이 필요하다.

## 2. 결과

| 항목 | 값 |
|---|---|
| 버전·라이선스 | `hyperframes` 0.9.93, Apache License 2.0(플러그인 `LICENSE` 확인) |
| 검사 `check --json` | ok=true, 오류 0. 경고는 `nested_structure_needs_subcomposition` 등 구조 권고 4건과 안전 영역 7건, 대비 85/85 통과 |
| 렌더 looks | 종료 0, **렌더 17.4초**(명령 전체 28.6초, 준비 5.2초·캡처 9.3초), 192KB |
| 렌더 delivery | 종료 0, **렌더 15.2초**(명령 전체 20.0초), 204KB, H.264 High |
| ffprobe | h264, 1080×1920, yuv420p, 30/1, 150장, 5.000초(두 파일 모두) |
| 캡처 방식 | 스크린샷 캡처, 하드웨어 GPU, 작업자 5개 |
| 한글 품질 | 글자 깨짐 0, 굵기 800 정상, `keep-all`이 낱말 단위로 두 줄로 줄바꿈(「…들어도 / 부담 없는…」) |
| 결과 SHA-256 앞 16자 | looks `4897fb2ee14e7147`, delivery `95cd06cae3ef5fa6` |

대표 프레임(위아래를 잘라 432px로 줄임):

| 0.45초(첫 낱말) | 3.0초(마지막 낱말) |
|---|---|
| ![0.45초](frame-0.45s.png) | ![3.0초](frame-3.0s.png) |

## 3. 설치 부담 (회원 PC에 넣는다면)

| 필요한 것 | 이 PC 측정 | 회원 기준 |
|---|---|---|
| Node.js 22 이상 | v26.13.0 | 새로 설치(약 30MB 설치본) |
| HyperFrames CLI | npx 캐시 97MB | 첫 실행 때 받음 |
| 헤드리스 크롬 | `~/.cache/hyperframes/chrome` 284MB(시스템 크롬도 인식) | 받거나 회원 크롬 사용 |
| FFmpeg·FFprobe | 9.0.2(winget) | 지금 내 PC 렌더러(`video-to-gif/local-renderer`)가 이미 FFmpeg를 받음 → 일부 재사용 가능 |
| 네트워크 | GSAP를 jsDelivr에서 받음, Noto Sans JP 외 글꼴은 Google Fonts에서 받음 | 오프라인 렌더는 GSAP·글꼴을 미리 넣어야 함 |

지금 원스톱(Canvas + WebCodecs)과 AVS(Remotion `renderMediaOnWeb`)는 **설치 0, 브라우저 안에서** 렌더한다. HyperFrames를 회원 PC에서 쓰면 기존 실행기(PowerShell 호스트 + FFmpeg)에 Node 22와 헤드리스 크롬(약 400MB)이 더해져 **설치 단계와 용량이 크게 는다**.

## 4. 판단

| 기준 | 판단 |
|---|---|
| 회원 PC 실행기 2세대(헤드리스 크롬 포함)를 만들 가치 | **낮음**. 5초 영상에 15~17초(실시간의 약 3배)가 걸려 브라우저 Canvas 렌더보다 빠르지 않다. 설치 약 400MB+ 추가는 「처음 설정 5단계 이하」 자동화 원칙에 불리하다 |
| Canvas·Remotion보다 나은 점 | 첫째, **CSS 배치**: `keep-all` 줄바꿈, flex 정렬, `paint-order` 외곽선을 측정 코드 없이 쓴다. 원스톱 Canvas는 `measureText`로 손수 줄이고 줄바꿈하지 않는다. 둘째, 프레임 단위 탐색이라 **결과가 매번 같다**. 셋째, `check`가 **틱톡·릴스·쇼츠 안전 영역**과 글자 대비를 자동으로 검사한다 |
| 회원 설치 단계 | 늘어남(Node·크롬·CLI). 서버 렌더는 「하지 않음」 항목이라 대안이 아님 |
| 라이선스 | Apache 2.0이라 사용·수정·배포 가능(NOTICE 표기 필요) |

**추천**
1. **회원 기능 채택은 보류.** 회원 PC 실행기 2세대는 만들지 않는다. 지금 브라우저 렌더(Canvas·Remotion)를 유지한다.
2. **내부 용도만 부분 채택 검토.** 새 자막·카드 템플릿을 HTML로 빠르게 시안해 보는 도구로, 그리고 안전 영역·대비 검사 도구로 쓴다. 이 PC에서만 쓰고 비용은 0이다. 채택 여부는 Master가 판단한다.
3. **바로 쓸 발견 1건: 원스톱 기본 자막 위치가 안전 영역 밖이다.** 기본값 `captions.y=380`(자막 가운데 y=1540, 줄 상자 아래 끝 약 y=1583)이 HyperFrames 안전 영역 검사에서 **틱톡·인스타그램 릴스·유튜브 쇼츠 모두 아래쪽 안전 영역 밖**으로 나왔다. 앱의 좋아요·댓글 버튼과 설명 글이 자막을 가릴 수 있다. 기본값을 올리는 안(예: y=520 전후)은 원스톱 개선 후보로 따로 배정받아 다룬다. 이번 범위에서는 코드를 바꾸지 않았다.

## 5. 재현 명령

```bash
P="$HOME/AppData/Roaming/orca/claude-profiles/<계정>/home/plugins/cache/hyperframes/hyperframes/0.9.93"
H="node $P/skills/hyperframes/scripts/plugin-cli.mjs"
mkdir -p D:/PDS/_tmp/mov-n2-hyperframes && cd D:/PDS/_tmp/mov-n2-hyperframes
$H init proj --skip-skills
mkdir -p proj/assets/fonts && cp /c/Windows/Fonts/NotoSansKR-VF.ttf proj/assets/fonts/
cp <이 폴더>/index.html.txt proj/index.html
cd proj && $H lint && $H check --json
$H render --quality looks -o ../out-looks.mp4
$H render --quality delivery -o ../out-delivery.mp4
ffprobe -v error -show_entries format=duration,size:stream=codec_name,width,height,r_frame_rate,nb_frames -of compact ../out-looks.mp4
```

## 6. 한계

- 원스톱은 낱말 시각을 음성(Whisper·Gemini)이나 글자 수 비율로 받는다. 여기서는 고정 시각으로만 재현했다. 음성·배경 영상·상품 사진은 넣지 않았다.
- 원스톱 Canvas 결과와 같은 문장으로 화소 단위 비교는 하지 않았다(눈 확인만). 외곽선은 Canvas `strokeText`와 CSS `text-stroke`가 조금 다르게 그려질 수 있다.
- 렌더 시간은 이 PC(GT1, 하드웨어 GPU) 1회 측정이다. 회원의 낮은 사양 PC는 더 느릴 수 있다.
- 클라우드·Docker 렌더는 시험하지 않았다(서버 렌더는 플랜 「하지 않음」).
- 임시 폴더 `D:/PDS/_tmp/mov-n2-hyperframes/`(결과 MP4 2개·프레임)는 Master 확인 뒤 지운다. `~/.cache/hyperframes`(302MB)와 npx 캐시(97MB)는 HyperFrames 스킬이 계속 쓰므로 그대로 둔다.

비용: 0(유료 호출·빌드·배포 없음).
