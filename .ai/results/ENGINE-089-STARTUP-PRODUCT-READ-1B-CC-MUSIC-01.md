# 공용 엔진 0.8.9 Windows 네이티브 읽기 검수 1B

- 2026-11-26 KST, Codex(Music) `CC-MUSIC-01`, GT1_Mega `D:` 로컬 NTFS, Node v26.13.0 Windows x64.
- 배정 `msg_8bf33e2f8f01`, 수락 `msg_68c4cc9e5aeb`. 기준 `bdcd61cafebc53396532cf6d4b342315c54d41fd`. 시험 커밋 `2440ff25cdf8a5ae07c3b4eafe964e4f0e9f22c0`, 엔진 트리 `836490f41f5f0170c30e1764126d6d2ab9726850`, 시험 blob `4e5591deda03099e80a7feaf447d0b9d76bea470`. 제품 범위에는 [신규 시험 파일](../../free-music-studio/engine/tests/startupReadProductExecutable.test.mjs) 한 개가 추가됐다.
- 고정 보조 파일 `D:/Tools/fms-owner-qa/e125db4f8/fms-owner-windows-amd64.exe`, 소스 `e125db4f83e911b85bd7121e0a0ecbddfaa3e7c2`, 비태그 Windows x64 r6, 프로토콜 1. 4,859,392바이트, SHA-256 `3731e058284844cffca128bc444ea2ba8c1520df20495d5f8f02a38ccc939575`. 원본과 합성 `resources/engine/bin/fms-owner.exe` 사본의 해시 및 파일 정체성을 검수 전후 대조했다.
- `Get-Volume`에서 D: NTFS 정상, 경로 체인의 재분석 지점 0을 확인했다. 시험은 제품의 경로·핀 선택 및 직계 부모 ID 확인을 실행하고, 실제 r6 자식에 `version`과 `readStartupEvidence`만 보냈다. 서버 수신 상태는 시험 입력값으로 지정했다.

## 실행과 결과

```powershell
$env:FMS_STARTUP_READ_PRODUCT_EXE_TEST = 'NTFS:3663679476:10414574138328948'
node --test --test-reporter=spec free-music-studio/engine/tests/startupReadProductExecutable.test.mjs
```

고정본에서 **12/12 통과**, 실패·시간초과·생략 0. 보조 자식 41개 모두 코드 0으로 종료했다. 합성 자료와 설치 모양을 만든 고유 루트 12개는 제거를 확인했다. 자체 자식 프로세스와 루트·복사 실행 파일의 잔류는 모두 0이다.

| 조건 | 실제 읽기 결과 | r6 호출 수 |
| --- | --- | ---: |
| 0.8.8 형태의 유효 설정·음악/이미지 연결 토큰·두 대기열 | 기존 설정, `gen=0`, 부모·데이터·설정 ID 및 전체 자료 바이트 보존 | 5 |
| 기존 데이터 폴더에 설정 없음 | 두 관측 뒤 `settings-absent`, 내용 보존 | 5 |
| 부모 아래 데이터 폴더 부재 | 두 조회 뒤 `data-dir-absent`, 생성 0 | 3 |
| 손상 설정 | `settings-corrupt`, 설정 바이트 보존 | 3 |
| 기존 v1 작업 기록 | `prior-v1`, 기록 ID·바이트 보존 | 4 |
| `armed` 소유 기록 | `owner-armed`, 잠금 ID·바이트 보존 | 4 |
| 같은 볼륨의 다른 부모 ID | `needs-check`, 기존 폴더 보존 | 2 |
| 대상이 합성 정션 | `needs-check`, 정션과 합성 대상 자료 보존 | 2 |
| 기존 데이터 직계 항목 24개·25개 | 24개 관측 완료, 25개에서 `needs-check` | 8 |
| 새 폴더가 없는 부모의 직계 항목 24개·25개 | 24개 부재 관측 완료, 25개에서 `needs-check` | 5 |
| 틀린 실행 파일 해시 | `needs-check`, 버전 조회와 자식 실행 0 | 0 |

기본 실행으로 기존 `startupProductRead`, `bootRecovery`, `startup`을 함께 검증한 결과 73건 통과, 새 NTFS 시험의 명시 실행 조건 미충족으로 1건 생략, 실패 0. 0번 규칙 고지 확인, 보완 0건.

## 남은 검수

고정 제품 읽기 시험을 Windows에서 독립 재실행한다. 이어 실제 포장 단계에서 생성된 핀의 제작 소스 SHA와 보조 파일 SHA-256, `app.asar`에서 인자가 전달되는 경로, 설치 패키지 속 파일을 확인한다. 실제 루프백 선점과 정규 엔진 기동, 0.8.8 덮어쓰기, 회원 연결·두 대기열 전이, 첫 폴더 쓰기 권한, Mac 실기 및 운영 배포는 후속 검수 대상이다. 25개 이상 항목에서 보류되는 동작의 기존 설치 호환성도 제품 검수에서 확인한다.
