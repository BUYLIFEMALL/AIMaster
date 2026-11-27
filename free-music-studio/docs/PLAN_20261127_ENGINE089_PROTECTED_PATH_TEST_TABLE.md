# ENGINE-089 보호 경로 판정 조건 — Windows 읽기 전용 시험표

- 작성: 2026-11-27 Claude-music `CC-MUSIC-01` · 지시 Codex-master `msg_19a8a1af6672`
- 근거만 사용: 고정 helper `ccb3bb8667a1cb3c70f82dfcc91f1fe9f76c09fb`의 `owner_lease_executable_guard_windows.go`·`owner_guardian_trust_windows.go`(앞 비교 `821e92014`에서 읽은 내용), 2026-11-27 메인 PC `Get-Acl` 출력(같은 문서 0절에 기록한 값). 새 실측·ACL 변경·설치·실행 0.
- 원칙: **기준을 낮추거나 예외를 채택하지 않는다.** 아래 「정할 것」은 결정 항목으로만 남긴다. 앞 비교표(`PLAN_20261127_ENGINE089_INSTALL_PROTECTION_COMPARE.md`)는 반복하지 않는다.

## 1. 지금 helper가 실제로 보는 조건(소스 그대로)

| 단계 | 조건 | 소스 |
|---|---|---|
| 경로 모양 | `resources`로 끝나는 경로, 기대 SHA는 소문자 64자 | guard `openOwnerLeaseExecutableGuard` |
| 뿌리 | `resources[:3]`(드라이브 뿌리)를 읽기 공유만·재분석 지점 안 따라가기로 열고, 정체성 비영(非零), NTFS(`dataOwnerNTFS`), 핸들 상속 끔 | 같음 |
| 사이 폴더 | 뿌리부터 `…\resources\engine\bin`까지 한 칸씩 상대 열기(읽기 공유만), 모두 같은 볼륨 번호, 정체성·경로 재확인(`verifyDirectory`) | 같음 |
| 실행 파일 | `fms-owner.exe` 상대 열기(읽기 공유만), 크기 > 0, 내용 SHA = 기대값, `current()` 재확인 | 같음 |
| ACL(모든 폴더) | `ownerTrustProtectedACL`: **소유자** ∈ {`S-1-5-18` SYSTEM, `S-1-5-32-544` Administrators}, 허용 ACE의 SID가 그 둘이 아니면 변경 권한 마스크(`0x40000000·0x10000000·0x02000000·0x01000000·0x00080000·0x00040000·0x00010000·0x100·0x40·0x10·0x4·0x2`)와 겹치면 안 됨, 거부 ACE는 통과, 그 밖 ACE 종류는 실패. **ACE 헤더 flags(상속 전용 등)는 읽지 않음** | trust `ownerTrustProtectedACL`·`ownerTrustCheckACL` |
| 이미지 3개 | `fms-owner.exe`·`fms-owner-guardian.exe`·`fms-owner-launcher.exe` 각 ACL·SHA·Authenticode 서명자 해시 = `pin.expectedSignerHash` | trust `verifyOwnerGuardianWindows` |
| 위임 | 별도로 인증된 배포 권한의 `delegation.current()` 참 | 같음 |

## 2. 경로 구성 요소별 판정 — 「helper 판정」과 「실효 변경 가능성」을 분리

실효 변경 가능성은 **그 객체 자신에 적용되는 ACE**(상속 전용 아님)만으로, 비관리 계정이 그 구성 요소를 바꾸거나(쓰기·DACL/소유자 변경) 이름 바꾸기·지우기를 할 수 있는지를 뜻한다. 핸들을 쥐는 동안의 공유 거부 효과와는 따로 적는다.

| 구분 | 관찰 경로(소유자 / 문제 ACE) | helper 판정과 이유 | 실효 변경 가능성(그 객체 자신) | 쥐고 있는 동안 |
|---|---|---|---|---|
| 드라이브 뿌리 | `C:\` (Authenticated Users `AppendData` 자신 적용 + 상속 전용 Modify류) | **실패** — 비특권 SID 허용 ACE에 `0x4` | 새 하위 폴더 추가 가능. 기존 하위 항목 이름 바꾸기·지우기 권한 근거는 출력에 없음(DELETE·DELETE_CHILD 없음) | 읽기 공유만이라 이름 바꾸기·지우기 불가 |
| OS 소유 상위 | `C:\Program Files` (소유자 TrustedInstaller, TrustedInstaller FullControl, CREATOR OWNER GENERIC_ALL 상속 전용) | **실패** — 소유자가 목록 밖 + TrustedInstaller 변경 권한 + CREATOR OWNER 마스크(flags 미고려) | 관리자·TrustedInstaller만 변경. Users는 읽기·실행. CREATOR OWNER는 상속 전용이라 자신에겐 미적용 | 같음 |
| 보호 설치 하위(표준 상속) | `C:\Program Files\Citro Labs` (소유자 Administrators, 상속 TrustedInstaller FullControl, 상속 CREATOR OWNER GENERIC_ALL) | **실패** — TrustedInstaller 허용 ACE + CREATOR OWNER 마스크 | Users 변경 불가(읽기·실행). 하위에 비관리 사용자가 만든 항목이 있을 경우 그 항목엔 만든 이의 권한이 생길 수 있음(CREATOR OWNER) — 출력만으로 하위 유무 불명 | 같음 |
| 사용자별 설치 | `%LOCALAPPDATA%\Programs\free-music-engine-desktop`, `…\resources` (소유자 Administrators, 사용자 `GT1_MEGA\Administrator` FullControl 명시, 능력 SID `S-1-15-3-600613-…` FullControl 명시) | **실패** — 비특권 사용자 SID·능력 SID 변경 권한 | **사용자 권한으로 변경 가능**(이 PC에선 사용자가 관리자 계정이지만 ACE는 사용자 SID 자체) | 쥐는 동안만 이름 바꾸기·쓰기 불가, 놓으면 다시 가능 |
| 데이터 폴더 | `%LOCALAPPDATA%\FreeMusicEngine` (같은 사용자·능력 SID FullControl, 상속) | 검사 대상 아님(실행 이미지 위치가 아님) — 실행 파일을 두면 사용자별 설치와 같은 실패 | 사용자 권한으로 변경 가능 | 해당 없음 |

## 3. 시험표 — 냉정한 거절 조건(어떤 결정이 나와도 계속 실패해야 함)

| # | 합성 준비(별도 NTFS 시험 루트 안) | 기대 |
|---|---|---|
| R1 | `bin` 또는 그 상위에 비특권 사용자 SID의 명시 쓰기·FullControl | 실패 |
| R2 | 능력·앱 컨테이너 SID(`S-1-15-3-…`)에 변경 권한 | 실패 |
| R3 | 소유자가 비특권 사용자 | 실패 |
| R4 | `fms-owner.exe` 자체에 Users·Authenticated Users 쓰기 | 실패 |
| R5 | 경로 중 한 칸이 정션·심볼릭 링크(재분석 지점) | 실패(쫓아가지 않음) |
| R6 | 다른 볼륨으로 넘어가는 경로·NTFS 아님 | 실패 |
| R7 | 실행 파일 SHA 불일치·크기 0·바꿔치기 | 실패 |
| R8 | 서명 없음·다른 서명자 | 실패(`expectedSignerHash` 필수) |
| R9 | 거부·허용 외 ACE 종류(감사·조건부 등) | 실패 |
| R10 | 핸들을 놓은 뒤 경로 교체 후 재검사 | 실패(정체성 불일치) |

## 4. 시험표 — 긍정 대조(같은 규칙에서 통과해야 정상)

| # | 합성 준비 | 지금 helper로 기대 | 비고 |
|---|---|---|---|
| P1 | 시험 루트 아래 폴더 하나를 상속 끊고 소유자 Administrators, ACE는 SYSTEM·Administrators FullControl + Users 읽기·실행만 | **그 폴더 한 칸의 ACL 판정은 통과** | 폴더 단위 판정 함수 대조용 |
| P2 | P1 폴더 안 `fms-owner.exe`(같은 ACL, 기대 SHA 일치) | 파일 ACL·SHA 판정 통과 | 서명 판정은 별개(R8) |
| P3 | P1·P2를 뿌리부터 이어지는 **전체 경로**로 구성 | **현재는 실패가 예상됨** — 뿌리(드라이브)와 표준 상위 폴더 ACL이 1절 조건을 만족하지 않음(2절) | 즉 **표준 Windows 드라이브에서 전체 경로 긍정 대조가 현재 존재하지 않음** — 이것 자체가 결정 근거 |
| P4 | 시험용 드라이브 뿌리 ACL이 1절을 만족하는 별도 NTFS 볼륨(가상 디스크 등)에서 P3 | 통과 기대 | 규칙 자체가 맞게 동작함을 보이는 대조. 실제 회원 PC 근거는 아님 |

## 5. 보고: 정할 것(채택하지 않음)

1. **신뢰 계정**: 지금은 SYSTEM·Administrators만. TrustedInstaller(`NT SERVICE\TrustedInstaller`)를 소유자·변경 권한 보유자로 인정할지.
2. **상속 전용 ACE**: CREATOR OWNER 같은 상속 전용 항목을 그 객체 판정에서 뺄지(지금은 flags를 읽지 않아 실패 처리).
3. **상위 폴더 기준**: 드라이브 뿌리·OS 상위처럼 「새 항목 추가만 가능하고 기존 칸의 이름 바꾸기·지우기는 못 하는」 경우를, 핸들 보유와 결합해 별도 등급으로 볼지 — 지금은 같은 기준으로 실패.
4. **서명자**: Go 보조 파일 3개의 Authenticode 서명자(현재 무서명). 서명 없이는 R8 때문에 어떤 경로도 통과하지 못함.
5. **사용자별 위치**: 2절대로 사용자 SID 변경 권한이 있어 「보호」 판정 대상이 될 수 없음 — 다른 증거 이름(무결성 확인)으로 갈지는 별도 결정.

## 6. 실제 NTFS 실행 전제(실행은 이번 범위 밖)

- 독립 Windows 검수자 배정, 시험 루트는 회원·시스템 경로 밖 고유 폴더, 시험이 만든 ACL만 바꾸고 끝나면 지움.
- P4용 별도 NTFS 볼륨을 만들지(가상 디스크 마운트는 관리자 권한 필요) 결정.
- 검사 대상 helper는 고정 `ccb3bb86…` 소스로 빌드한 시험 실행 파일, 서명 없는 상태의 R8 기대값 확인.
- 결과는 경계별 PASS/FAIL, 사용한 ACL 원문(`Get-Acl`/`icacls`)과 로그 SHA를 함께 남김.
