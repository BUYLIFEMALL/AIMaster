# 엔진 PR-C 설계 (읽기 전용) — 무료 이미지에서 PC 사양 검사·그림 모델 지우기·모델 폴더 옮기기

> 작성: 2026-11-24 [역할: ecommerce-image] `claude-win-sdp` · 배정 IMG-20261124-ENGINE-PRC(소스·격리 시험 CC-ECOM-01, 설치판·공개 CC-MUSIC-01)
> 근거: 주인님 결정 C(「아냐 무료 이미지 쪽에서 직접 처리해」), Master msg_21b6ca9c3eff(읽기 설계만 먼저)
> 상태: **설계 — 소스 편집 0, Master 지시 뒤 편집**

## 1. 지금 엔진(0.8.6)에서 확인한 사실 (`free-music-studio/engine/src`)

- 그림 사이트 범위 분기(`gateway.mjs` 161~168행)는 `imageSiteAllows`를 통과한 주소 중 `/image-art/*`·`/image-models*`·`/queue*`만 처리하고, 그 밖은 404. `GET /system`은 이 분기에서 처리하지 않는다.
- `imageSiteAllows`(`security.mjs` 18행)는 **기존 이미지 자동화 출처 `IMAGE_SITE`(ai-image-studio)에도 같이 쓰인다**(174~175행). 여기를 넓히면 ai-image-studio 권한도 함께 넓어진다 → 건드리지 않는다.
- `GET /system`(`systemReport`, main.mjs 102행)은 음악 엔진 중심(ACE-Step 점검, 음악 엔진 목록·라이선스, 저장 경로)이라 그림 사이트에 그대로 열 대상이 아니다. 그림용 PC 정보는 `imageSystem()`(main.mjs, `inspectSystem` 60초 캐시)에 있다: `platform·arch·os·cpu·cores·ramGb·gpu·gpuVendor·vramGb·driver·freeGb` 등.
- `DELETE /image-models/<id>`(gateway.mjs 668행): 이미 **두 대기열(기존·범위) 어느 쪽이든 그림 작업이 대기·진행 중이면 409**로 막는다. 없는 판이면 404.
- `POST /image-models/folder`(659행): 사이트가 보낸 **임의 경로 문자열**과 `mode(move|fresh)`로 `moveImageModels`를 부른다(뒤에서 옮기고 GET 응답의 `moving`으로 진행 표시). 진행 중 그림 작업 보호는 이 경로에 없다.

## 2. 설계

### 2-1. 권한 — 새 출처 전용 함수, 기존 함수 불변
- `security.mjs`에 `scopedImageAllows(method, pathname)` 추가: 지금 `imageSiteAllows` 전부 + 아래 세 가지. 범위 분기(161~168행)만 이 함수를 쓴다.
  - `GET /image-system`
  - `DELETE /image-models/<id>`(id 규칙 = `DEFAULT`와 같은 글자, 점만으로 된 이름 거절)
  - `POST /image-models/pick-folder`, `POST /image-models/folder`
- `imageSiteAllows`·`IMAGE_SITE`·음악 출처 판정은 한 글자도 바꾸지 않는다. 범위 분기에서 `GET /system`·`/library/*`·`/storage*`는 계속 403.

### 2-2. PC 사양 검사 — 골라 낸 칸만
- 새 경로 `GET /image-system`(범위 분기에서만): `imageSystem()` 결과에서 **`os·arch·cpu·cores·ramGb·gpu·gpuVendor·vramGb·driver·freeGb`** 와 그림 판단(`imageArt.state()`의 `build`·`recommendedId`·`reason`)만 새 객체로 복사해 돌려준다. **경로·폴더 이름·사용자 이름·음악 엔진 정보는 넣지 않는다**(허용 목록 방식, 새 칸이 생겨도 자동으로 나가지 않음).

### 2-3. 그림 모델 지우기
- 기존 핸들러 재사용(409 보호 그대로). 웹은 2단 확인(「정말 지우기」) 뒤 1회 호출, 재시도 없음. 기본 판을 지우면 엔진 추천 판으로 돌아간다는 안내(엔진 동작 확인 후 문구 확정).

### 2-4. 모델 폴더 옮기기 — 사이트가 경로를 정하지 못하게
- 새 경로 `POST /image-models/pick-folder`: 엔진이 **PC에 윈도우 폴더 선택 창**(`folderDialog.mjs` `pickFolder`, 기존 함수)을 띄운다. 사람이 고르면 `{ pickId, path }`를 돌려준다(pickId: 일회용 무작위, 5분 유효, 엔진 메모리에만).
- 범위 분기의 `POST /image-models/folder`는 **`pickId`만 받고** 그 pickId가 가리키는 경로로만 옮긴다(본문의 임의 `path`는 무시). `mode`는 `move|fresh`만.
- 옮기기 전 보호: 두 대기열에 그림 작업이 대기·진행 중이면 409(지우기와 같은 검사), 이미 옮기는 중이면 409.

### 2-5. 0.8.6 호환
- 엔진 0.8.7은 `/status`의 `features`에 `"image-manage"`를 추가한다. 웹은 그 표시가 있을 때만 세 기능 칸을 연다. 없으면(0.8.6 이하) 「엔진 새 버전 설치 뒤 열립니다」 + 설치 센터 링크(지금 화면 그대로). 0.8.6에서 기존 그림 기능은 그대로 동작.

## 3. 수정 경로 (편집 지시 뒤)

| 파일 | 변경 |
|---|---|
| `engine/src/security.mjs` | `scopedImageAllows` 추가(기존 함수 불변) |
| `engine/src/gateway.mjs` | 범위 분기: 허용 판정을 `scopedImageAllows`로, `GET /image-system`·`pick-folder` 처리, folder는 pickId 강제·작업 중 409 |
| `engine/src/main.mjs` | `ctx.imageSystemPublic`(허용 칸만), `features`에 `image-manage`, `VERSION` 0.8.7은 Music 설치판 순번 때 |
| `engine/tests/scopedImage.test.mjs` | 아래 시험 |

## 4. 시험 (격리, 실사용 파일 없음)
- 권한 표: 범위 출처 / `IMAGE_SITE` / 음악 출처 × 새 세 경로 + `GET /system`·`/library` — 범위만 새 경로 허용, `IMAGE_SITE`는 예전과 같은 결과.
- `/image-system` 응답 키가 허용 목록과 정확히 같음(경로·사용자 이름 문자열 없음).
- 지우기: 작업 대기·진행 중 409, 없는 판 404, `..`·`a/b` 거절, 임시 폴더에서 다른 판이 쓰는 파일은 남음.
- 폴더: pickId 없음·만료·다른 값 거절, 본문 `path`만 보내면 거절, 작업 중 409, 임시 폴더 두 개로 옮기기·새로 받기.
- 0.8.6 호환: `features` 없을 때 웹이 칸을 닫는 시험(웹 쪽).

## 5. 이번 회차에 없는 것
설치판 버전 변경·빌드·실사용 파일 삭제/이동·배포.

## 6. Master 수락과 추가 조건 (msg_a7d45217ceed, 2026-11-24)
- 설계 방향 수락. 소스·격리 시험 범위는 `free-music-studio/engine/src/{security,gateway,main}.mjs`, `engine/tests/scopedImage.test.mjs` 네 파일. **AVS P3 두 파일 작업의 공유 작성 순번이 끝날 때까지 대기 — 그 전엔 엔진 파일 읽기만.**
- pickId: 발급 출처와 페어링 범위에 묶어 같은 범위에서 한 번만 사용. 동시 재사용·만료·취소·연결 해제 시험.
- 선택 경로는 사용자 확인에 필요한 만큼만 돌려준다.
- PC 검사 응답은 정해진 형태로 칸을 하나씩 옮겨 담는다(내부 경로·음악 정보 제외).
- 옮기기·지우기 전에 진행 작업과 「옮기는 중」 상태를 검사하고, 남겨야 할 파일 범위는 임시 폴더에서 검증.
- 기존 출처(ai-image-studio·음악)와 0.8.6 기능 유지. 0.8.7 번호·설치판·빌드·배포·실데이터 조작은 이번 소스 범위 밖.
