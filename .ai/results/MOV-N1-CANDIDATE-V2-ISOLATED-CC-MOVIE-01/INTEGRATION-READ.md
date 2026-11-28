# MOV-N1-CANDIDATE-V2-ISOLATED 다음 단계 — 제품 7경로 통합 기준·충돌 읽기 검토 (CC-MOVIE-01, 2026-11-29)

- 지시: Master `msg_9abf670d7c0e`. R3 `4ddebcd9b`가 수락됐다. 고정 패치 SHA-256은 `01bcac4744657b4e9f0cced1d722629556f96247f630f9d7afece89e2c9f0cbb`이고, Windows 독립 검수는 20/20이다.
- 이번 일은 읽기 검토뿐이다. 공용 제품 수정·실제 녹화·프로필·설치·ZIP·빌드·배포는 0이다.
- 기준: 공유 HEAD `08f27ed5c`. `video-to-gif/extension`의 마지막 커밋은 `ed5f8ef2b`(v1.35, 2026-11-20)다.

## 1. 지금 상태 대조

| 항목 | 결과 |
|---|---|
| 고정 패치와 HEAD | `n1-extension-v2.patch` SHA-256 = `01bcac47…0cbb`(Master 고정값과 같음). 현재 HEAD `08f27ed5c`에 `git apply --check` **통과** |
| 7경로 HEAD 상태 | `manifest.json`·`background.js`만 있음(v1.35 그대로). `popup.html`·`popup.js`·`offscreen.html`·`offscreen.js`·`recordPlan.js` 5개는 새 파일이다 → 기존 파일과 겹쳐 쓰는 충돌 없음 |
| `video-to-gif` 미커밋 | 추적 파일 0. 추적되지 않은 것만 있음: `extension/N1-QA/`, `extension/.n1-gt1-qa-9005…/`(둘 다 Codex-Test 시험 사본) |
| 기존 진행 중 작업(WIP) | **미배포 대기 1건**: M4 개인정보 가림 후보(MOV-M4-GIF-PRIVACY-INTEGRATE, 2026-11-27). 파일은 `components/EraseStudio.tsx`·`lib/privacyOcr*.ts`·`privacyScan.ts`·`eraseRegion*.ts`·`package*.json`·`public/ocr/tesseract-7.0.0/*`·`tsconfig.json`이고, 이미 커밋됨. **확장 7경로와 겹치는 파일 없음**. 그 밖의 대기 줄은 v1.35에 실렸다고 확인된 것뿐 |
| 점유(FILE_OWNERSHIP) | 확장 경로를 적은 줄은 지난 릴리스 줄(MOV-GIF-V135-RELEASE: `extension/manifest.json`, 11-20 배포로 끝남)뿐이고, 담당자는 CC-MOVIE-01 본인이다. 다른 세션의 확장 점유는 없다. M4 줄의 파일은 위와 같아 겹치지 않는다. ACTIVE_WORK에 `video-to-gif` 줄 없음 |
| 0번 저작권 고지 | `node scripts/apply-source-notice.mjs --check video-to-gif` → 고칠 곳 0. `extension/NOTICE`는 그대로이고 ZIP에 함께 들어간다 |

## 2. 기존 확장(v1.35)과의 호환 비교

| 항목 | v1.35 | v2 후보 | 판단 |
|---|---|---|---|
| 이름 | 「AIMaster 내 PC 고속 변환」 | 같음 | 본 프로그램명 규칙 유지 |
| 확장 ID(고정 `key`) | `efgimakonmphcdojhiegemjmpbokpcgk` | 같은 `key` | 렌더러(Native Messaging) 허용 ID 그대로. 실기 때 같은 ID로 로드되고 복구됨 |
| 고속 변환 경로 | `background.js` 59줄 중계 | 59줄 글자 그대로, 녹화 분기만 아래에 추가 | 정적 시험상 권한 없음·허용 두 상태에서 `ext-hello` + 명령 7개 그대로. **실기 회귀는 미충족** |
| 필수 권한 | `nativeMessaging` | `nativeMessaging` 그대로 | 업데이트 때 새 설치 경고가 없다(선택 권한은 사용자가 누를 때만 묻는다) |
| 추가 | — | `action`(팝업), `optional_permissions`: `tabCapture`(경고 「모든 웹사이트의 데이터 읽기·변경」, 버튼 클릭 때만)·`offscreen`(경고 없음)·`activeTab`(경고 없음) | 기존 회원이 녹화를 쓰지 않으면 권한은 v1.35와 같다 |
| 웹 화면의 버전 알림 | `version.json` `extension` 최신과 비교, `minExtension` 없음 | 버전을 올리면 「새 판 있음」 안내만 나온다 | 중계 동작이 같아 `minExtension`을 올릴 필요는 없다(옛 확장도 고속 변환은 계속 됨) |
| ZIP 포함 파일 | `extension/`에서 점으로 시작하지 않는 항목 전부(`build-local-renderer.mjs` 40줄) | 새 5개 파일도 자동 포함 | **`N1-QA/`(폴더)가 남아 있으면 `readFileSync`가 EISDIR로 빌드를 멈춘다.** `.n1-gt1-qa-*`는 점으로 시작해 빠진다 |
| 버전 표기 | `lib/version.ts` v1.35 → 빌드 때 manifest 자동 맞춤 | 통합 배포 때 v1.36 | `lib/version.ts`·DB `version`·`extension_version`·`extension_download_url` 함께(핵심 원칙 10) |

## 3. 7경로만 통합할 수 있는 기준 (제안)

통합(제품 반영)은 아래 조건을 **모두** 채운 뒤에 한다.

1. **Windows 실기 미충족 항목 PASS**(승인된 ego lite 평소 프로필 또는 Master가 정하는 프로필, 127.0.0.1 합성 페이지):
   - 권한 「거부」 경로
   - 고속 변환 명령 7개 실회귀(`local-renderer/test/host-harness.mjs`, 권한 없음·허용 두 상태)
   - 30초 자동 종료와 CPU 측정
   - `activeTab` 선택 권한의 실제 동작(허용 직후 탭 제목 표시, 제한 화면 막기)
   - 녹화 중 스피커 소리 유지
   - v2 새 동작: 완료 뒤 「새로 녹화」, 결과 문구, duration 보정 파일 재생
2. **고정 패치 그대로 적용**: SHA `01bcac47…0cbb`의 7경로만. 적용 직전 HEAD에서 `git apply --check`를 다시 하고, 다른 경로를 함께 바꾸지 않는다.
3. **시험 사본 정리**: 빌드 전에 `extension/N1-QA/`와 `.n1-gt1-qa-*`를 정리한다(Codex-Test 사본이라 주인 세션이 정리하거나 Master가 지정). 정리하지 않으면 빌드가 실패한다.
4. **릴리스 묶음 결정**: GIF 변환의 다음 배포에는 미배포 M4 개인정보 가림이 함께 실린다. N1과 M4를 한 번에 낼지(빌드 1회), N1만 먼저 낼지 Master가 정한다. 두 묶음은 파일이 겹치지 않는다.
5. **버전과 릴리스 절차**: v1.36 하나로 `lib/version.ts` → 빌드 스크립트가 manifest·ZIP·`version.json`을 맞춘다. DB `programs` 세 칸을 같은 SQL로 갱신하고, `check-extension-release video-to-gif`가 OK여야 한다. 주인님 빌드 승인과 Master 배포 순번이 필요하다.
6. **점유 등록**: 통합 착수 때 7경로와 릴리스 파일을 새 줄로 등록한다(지난 V135 줄은 끝난 것으로 정리).
7. **안 넣는 것**: 1080p·`maxWidth` 제한(따로 판단할 항목, R1 §3), 원스톱 「사이트 화면」으로 넘기기(다음 단계), 사용법 화면(`app/guide`) 문구. 이 셋은 7경로 밖이라 통합 범위가 정해진 뒤 따로 배정한다.

## 4. 충돌 여부 결론

- **파일 충돌 없음**: 새 파일 5개, 기존 파일 2개는 HEAD v1.35와 같은 기준이라 패치가 그대로 적용된다. M4 WIP와 겹치는 파일이 없고, 다른 세션의 점유도 없다.
- **운영상 막힘 1건**: `extension/N1-QA/` 폴더가 빌드를 막는다(위 3번).
- **판단이 필요한 것 2건**: N1·M4를 같은 배포로 낼지, 1080p 제한을 넣을지.

## 5. 다음 가능 단계 (제안 순서)

1. Windows 실기 미충족 항목 시험(위 3-1). 클릭·권한은 주인님, 녹화 파일 검사·기록은 CC-MOVIE-01, 렌더러 회귀는 CX-QA-WIN-01 보조.
2. 시험 사본 정리(N1-QA 등). 주인 세션이 하거나 Master가 지정한다.
3. 통합 배정 뒤: 패치 적용 → `npm test`·tsc → 로컬 빌드로 ZIP 내용 확인 → (주인님 빌드 승인·순번) v1.36 배포 → DB·`check-extension-release`.

비용: 없음. 읽기·문서만 했다.
