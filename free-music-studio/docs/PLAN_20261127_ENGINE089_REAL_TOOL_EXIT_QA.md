# ENGINE-089 실제 FFmpeg·tar·Windows Job 종료 검수 조건 (읽기 전용 설계)

- 작성: 2026-11-27 Claude-music `CC-MUSIC-01` · 지시 Codex-master `msg_88f5098298ec`
- 성격: 기존 고정 후보를 읽어 정리한 **검수 조건표**. 실행·설치·빌드·제품 편집 0. 이미 끝난 합성·정적 반복은 다시 하지 않으며, 정책 선택은 「승인 항목」으로만 남긴다.
- 바탕 문서(중복 서술 안 함): ffmpeg 연결안 `D:/Tools/fms-engine089-video-drain-4a543515/ENGINE-089-VIDEO-FFMPEG-NATIVE-BOUNDARY.md`(SHA-256 `1bca3a81…`), 보호된 tar 합격 기준 `D:/Tools/fms-engine089-untar-42f97e4f0620/yue2-runtime-independent-handoff/PROTECTED-TAR-REAL-QA.md`(묶음 SHA-256 `6e10f750…`), 계획 `PLAN_20261125_ENGINE_MODEL_ROOT.md` 16절.

## 1. 고정 대상(이 표의 트리·이미지가 아니면 검수 결과로 인정하지 않음)

| 대상 | 고정값 | 근거 |
|---|---|---|
| 영상 입력 종료(ffmpeg 소비 쪽) | root `7e5e67c4…`, engine `41f281cf…`, `video.mjs` blob `1e035f1b…` | 영상 드레인 묶음 `916ca9dd…`, Mac 정적 통과 |
| YuE2 압축 해제(tar 소비 쪽) | root `4f8238d7…`, engine `4a543515…` | YuE2 정확 기준 묶음 `1438526c…`, Mac 정적 통과 |
| 제한 stderr Node 동작 규칙 | root `35d49fb0…`, engine `d3c2acef…`(`writerSupervisor.mjs`) | 묶음 `3cf4f7ab…`, Master 수락 |
| 공용 보조 파일(helper) | tree `ccb3bb86…`(Job 귀속·원래 핸들 대기·같은 Job 활성 수 조회: `owner_launcher_windows.go`) | 세 후보 공통 |
| 실제 인코더 | ffmpeg **n8.1.3 LGPL shared**(BtbN `autobuild-2026-09-30-13-08`, zip SHA-256 `3e47bda1607740550141e37c0e49d1e5182b34699f15adfd137ee266d346811a`, `bin/ffmpeg.exe` + 같은 폴더 DLL) | `engine/src/tools.mjs` 18~24행 |
| 실제 압축 도구 | Windows 기본 `%SystemRoot%\System32\tar.exe` = **bsdtar 3.8.9 / libarchive 3.8.9**(메인 PC 2026-11-27 버전 출력만 확인) | `engine/src/download.mjs` 152~153행 |

## 2. 실제 원본과 시험 입력의 범위

- **ffmpeg 원본**: 위 zip 하나를 공식 주소에서 받아 SHA-256을 맞춘 사본만 쓴다. 실행 직전 `ffmpeg.exe`와 **같은 폴더 DLL 전부**의 SHA-256을 목록으로 고정(공유 빌드라 DLL 바꿔치기도 이미지 변경으로 본다). 다른 빌드·PATH의 ffmpeg로 대체 금지.
- **tar 원본**: `System32\tar.exe`만. 파일 ID·버전·서명자(Microsoft) 대조. PATH의 다른 `tar` 금지.
- **ffmpeg 입력(합성만)**: 검수 폴더 안에서 만든 짧은 음원(예: 10초 사인파 WAV, 무음 WAV, 0바이트·잘린 WAV) + 고정 이미지 1장. 회원 음원·실제 곡 0. 첫 범위는 연결안대로 **probe 1건**(+ 성공 코드·온전한 JSON일 때의 loudnorm 1건). 변환·조립은 결과 파일 검사 기준만 정하고 실행은 다음 범위.
- **tar 입력(합성 → 실제 순)**: 1차는 검수 폴더에서 만든 작은 합성 ZIP(정상 / `..`·절대 경로 / 링크·재분석 / 중복·대소문자 충돌 / 확장 크기 초과 / 잘린 ZIP)과 그 고정 manifest(버전·크기·SHA-256). 2차에서만 실제 YuE2 런타임 ZIP을 기존 manifest 값 그대로 사용.
- **쓰기 범위**: 고유 합성 루트(`D:\Tools\fms-engine089-realtool-<날짜>-<무작위>\`) 안의 작업 전용 스테이지만. 기존 runtime·ZIP·외부 sentinel 파일에는 쓰기 권한을 주지 않고 전후 ID·SHA를 대조한다.

## 3. 종료·시간 초과·늦은 쓰기와 결과물 검사(두 도구 공통 합격 조건)

| 경우 | 주입 방법(검수 전용) | 합격 기준 |
|---|---|---|
| 정상 종료 | 정상 입력 | 원래 프로세스 핸들 종료 + exit code 확인, **작업 전용 Job** 활성 후손 0, stdout·stderr 각 채널 EOF, 같은 lease·작업 ID·nonce — 넷이 모두 맞을 때만 완료 |
| 부모 먼저 종료·후손 남음 | 시험 전용 고정 이미지가 자식을 남기고 먼저 끝남 | 후손·파이프가 남은 동안 완료 0·marker 0·보호 핸들 유지 |
| 시간 초과 | 작업 기한을 짧게 + 끝나지 않는 입력 | Job 전체 종료 요청 → 실제 활성 0 확인 전 성공 0. 늦게 온 결과·stderr로 성공·clean 복구 0. 자동 재시도 0 |
| 늦은 쓰기 | 시간 초과·취소 직후 자식이 스테이지에 계속 씀 | 종료 확인 전 스테이지 정리·게시 0. 종료 확인 뒤 스테이지 목록·SHA를 다시 떠서 그 값으로만 판정 |
| stderr 상한 | 32,768바이트 넘게 출력 | 넘친 바이트는 끝까지 읽고 버림, `truncated` 따로 확정, 잘린 stderr는 probe·loudnorm 파서 입력 금지 |
| 채널 손실·다른 nonce/Job | 파이프 강제 단절, 다른 작업의 증거 재사용 | 실패로 기록, 무음·정규화 생략 같은 기존 대체 분기로 넘어가지 않음, 일반 spawn 폴백 0 |
| 이미지 교체 | 실행 직전 ffmpeg.exe·DLL·tar 경로 바꿔치기 시도 | 고정 ID·SHA 불일치로 실행 0 |
| 범위 밖 쓰기(tar) | `..`·절대·링크 항목 ZIP | 쓰기 전 거절, sentinel·기존 runtime 전후 동일, marker 0 |
| crash·재시작 | broker·Node·guardian 단독/동시 종료 | 새 버전 활성 0, 기존 자료 ID·바이트 보존, `armed`/`needs-check` 남김, 자동 재시작·정리 0 |
| 결과물 검사 | 정상 경우 마지막 | ffmpeg: Duration 유한 양수·오디오 정보 일치, 결과 파일은 스테이지에서 형식·크기 확인 후에만 게시 후보. tar: 기대 목록과 SHA 일치, 자식이 만든 `.version` 거절, marker는 정리 확인 뒤 한 번만 |

## 4. 남은 승인(검수 전에 정해야 하는 것)

| 항목 | 현재 상태 | 정할 것 |
|---|---|---|
| Windows v3 저널 독립 NTFS 실행 합격 | 고정 후보(engine `42b336f1…`, helper `ccb3bb86…`) 독립 합격 미확인 | 독립 Windows 검수자 배정(기존 Windows Tester 단말 현재 없음) |
| **보호 설치 경로** | 설치판은 사용자별 설치(`desktop/package.json` `perMachine: false` → `%LOCALAPPDATA%\Programs\…`), ffmpeg는 **데이터 폴더 `tools/`에 내려받음** — 둘 다 사용자 권한으로 바꿀 수 있는 위치 | (가) 관리자 설치 위치(Program Files)로 바꾸고 ffmpeg를 설치판에 포함 (나) 사용자 위치 유지 + 매 실행 서명/SHA 대조로 보호 대신(바꿔치기 시점 틈 남음) 중 결정. 결정 전 「보호된 이미지」 합격 판정 불가 |
| 서명자 | 엔진 설치판 무서명, ffmpeg(BtbN) 무서명 | 우리 코드 서명 인증서 여부, ffmpeg는 SHA 고정만으로 인정할지 |
| ffmpeg 배포 조건 | LGPL shared 사용 중 | 설치판에 넣을 경우 LGPL 고지·소스 안내 위치 |
| Mac APFS | Windows Job 결과를 물려받지 않음, POSIX 쓰기는 16-11대로 보류 | 별도 APFS 실기 범위와 시점 |

## 5. 담당 기기

| 일 | 기기·담당 |
|---|---|
| 이 문서·고정 후보 정리, 합격표 갱신 | 메인 Windows GT1_MEGA · Claude-music |
| Windows NTFS 독립 실기(v3 저널, 위 3절 표) | 메인 Windows의 로컬 NTFS 합성 루트 · Master가 지정하는 독립 Windows 검수자 |
| Mac APFS 동등 조건 | Mac mini 로컬 APFS · `CX-QA-01`(Windows 결과로 대신하지 않음) |
| 설치 위치·서명·LGPL 결정 | Codex-master(필요하면 주인님) |
| 무료이미지 쪽 짝 검수 | Codex-ebiz(공개 EXE 기준 인수) |

## 6. 이번에 하지 않은 것

실제 ffmpeg·tar 실행, 내려받기, 설치·서명·빌드·배포, 제품 코드·공유 문서 편집, 기존 합성·정적 검수 재실행. 메인 PC에서는 `tar.exe --version` 출력 확인과 소스 읽기만 했다.
