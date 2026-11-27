# ENGINE-UPDATE-UI-WINDOWS — 엔진 상태 창 두 결함 격리 수정 (CC-MUSIC-01 Claude-music, 2026-11-27)

- 지시: Master `msg_d2c2b3c4b30d`. 고정 소스 격리 사본에서 `desktop/main.cjs`·`status.html` 두 경로만 고친다.
- **승인 범위 밖이라 하지 않은 것**: 공유 소스 수정, 새 설치판 빌드·배포, 0.9.0 gateway 4건 구현. 공유 작업 폴더의 제품 파일 변경은 0건이다.
- 검수: Admin Codex-test. 최종 통합: Master.

## 기준

| 항목 | 값 |
|---|---|
| 기준 커밋(사본을 뜬 HEAD) | `d65abe736` |
| 기준 트리 `HEAD:free-music-studio/desktop` | `650e57c9b4df519b0f51f3cfb60bb72feebedf61` |
| 이 폴더의 마지막 변경 | `43d3b93cc` (공개 0.8.9 설치판의 고정 소스와 같음) |
| 원본 `main.cjs` blob | `ab4008e81948c4a92f45a13b75fc7b25383f2016` (저장소 HEAD와 같음) |
| 원본 `status.html` blob | `40151d7b7bbd9c433af7ea97c471fc4ee05d650b` (저장소 HEAD와 같음) |
| 수정본 `main.cjs` blob | `6381826a2f03c19a8e3e8c92b3d226cad2864e56` |
| 수정본 `status.html` blob | `73de034bacb055495eb14ff1080cbb3e023bb3f2` |

- 사본은 `git -c core.autocrlf=false archive`로 꺼냈다. 수정본의 줄 끝은 LF이고, CR은 0개다.

## 산출물 (`D:\Tools\fms-desktop-update-fix-d65abe736\`)

| 파일 | sha256 |
|---|---|
| `ENGINE-UPDATE-UI-FIX.patch` (`diff -ru base work`) | `beb8f0734a07cd41f0c4fea74e041eb5ea73371613d7c2b7c889675731e55a6f` |
| `test/update-fix.test.cjs` (합성 시험) | `90fff622dbfb1eb451cf752b00c05b0702e7cbb6ac0c62f14a01e950fa435485` |
| `test-work.tap` (수정본 7/7) | `5cc94854f4ac09ff4c7bdea5862bb7204d83f6629043390ea49e86c567262a61` |
| `test-base.tap` (원본 1/7) | `ef09125477895e21b86f470d4abd12d92feccba7505b21730beea949cc86d802` |
| `work/.../main.cjs` | `9e76a55c90c4b216f960e450bec4cbef82c56bc11aad5790bdfa763215e01336` |
| `work/.../status.html` | `0c75ac88babd94d4c7c37324c5442ed4114fac035b621849b7dd6cae98eca482` |

- 전체 목록은 같은 폴더의 `SHA256SUMS`에 있다.

## 고친 내용

1. **받기 주소** (`main.cjs`, `downloadUrl`·`openDownload` 추가)
   - 공개 목록의 상대 경로를 `new URL(raw, SITE)`로 완성한다.
   - 다음 조건을 모두 만족할 때만 `shell.openExternal`로 연다.
     - `https:`이다.
     - 출처가 정확히 `https://free-music-studio.buylife.xyz`이다.
     - 사용자 이름·비밀번호·검색어·`#` 조각이 없다.
     - 경로가 `/downloads/<영문·숫자·._->.exe` 하나다.
   - 실패하면 열지 않고 `shell_.message`에 이유와 「음악 사이트 「내 PC 엔진」 → [설치 파일 받기]」 안내를 넣는다. 실패 이유는 세 가지다: 정보 없음, 주소 불량, 브라우저 열기 실패.
   - 그런 다음 `push()`하고 `false`를 돌려준다. 화면은 기존 `msg` 칸에 그대로 보인다.
   - **공개 목록(상대 경로)·무료이미지 `engineDownload.ts`·엔진·패키지는 건드리지 않았다.**
2. **파괴된 창**
   - `push()`는 `win && !win.isDestroyed()`일 때만 보낸다.
   - `win.on("closed", () => { win = null })`를 추가했다. 다음 열기 때는 새 창을 만든다.
   - 스냅숏 타이머에도 같은 확인을 넣었다.
3. **버전 문구** (`status.html:44`): 「✨ 새 버전 v<span>0.8.9</span> 나왔습니다」로 바꿨다. 「9이」를 「90」으로 읽던 문제 때문이다.

## 합성 시험 (가짜 electron으로 실제 `main.cjs`를 불러옴)

| # | 내용 | 원본 | 수정본 |
|---|---|---|---|
| 1 | 상대 경로를 정식 HTTPS 주소로 완성해 열기 | 실패 | 통과 |
| 2 | 안전 주소 검사: 다른 출처, `//` 출처, `http:`, `.zip`, `../`, 다른 폴더, 하위 폴더, 검색어, `#`, 사용자 정보, `javascript:`, `file:`, 빈 값, 숫자 | 실패(함수 없음) | 통과 |
| 3 | 실패 세 경우: 열지 않고 상태 창에 문구가 나오는지 | 실패 | 통과 |
| 4 | 같은 버전·옛 버전이면 배너 숨김(기존 `newer` 판정 줄과 `hidden = !s.latest` 유지) | 통과 | 통과 |
| 5 | 창이 파괴되고 closed가 온 뒤 `push()`에 예외가 없고, 다음 열기는 새 창 | 실패(「Object has been destroyed」 재현) | 통과 |
| 6 | closed 전에 파괴만 된 순간에도 보내지 않음 | 실패 | 통과 |
| 7 | 버전 문구 | 실패 | 통과 |

- 실행 명령: `FMS_DESKTOP_DIR=<base|work>/free-music-studio/desktop node --test test/update-fix.test.cjs`

## 한계

- 실제 Electron 창, 트레이 클릭, 실제 브라우저 다운로드는 시험하지 않았다. 이 부분은 Codex-test 검수 몫이다.
- 맥에서 본 빈 화면이 이 예외 때문이라는 것은 추정이다.
- 이미 설치된 0.7.x~0.8.9 앱은 새 설치판이 나와야 고쳐진다. 그때까지는 두 사이트의 받기 버튼이 정상 경로다.
