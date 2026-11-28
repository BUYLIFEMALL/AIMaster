# AIF-SERVER-IMAGE-DERIVATION-READ — AIF 게시용 JPEG 서버 파생안 비교(읽기 분석)

- 담당: CC-ANALYSIS-01 (Claude-subanalsys, Sub PC) · 배정: Master msg_8609b01b3f3a · 2026-11-28
- 범위: 저장소 코드·시험·문서 읽기만 했습니다. 코드·스키마 변경, 운영 조회·실행, 외부 복제, 빌드는 하지 않았습니다. 비용: 없습니다.

## 1. 지금 흐름(브라우저 변환)

| 단계 | 내용 | 근거 |
|---|---|---|
| 원본 | 생성 결과는 비공개 `aif-history` 서명 주소(1시간 만료)에 있습니다. 새 자산 버킷 `aif-assets` 생성 결과는 PNG·JPEG·WebP, 최대 20MB(`GENERATED_MAX_BYTES`)입니다 | `src/lib/historyImage.ts:18`, `src/lib/assets/paths.ts:17` |
| 변환 | 브라우저 `toFeedJpeg`가 원본을 받아(만료 주소는 새 주소로 재시도) `<canvas>`에서 피드 비율 4:5~1.91:1로 가운데를 자르고, 긴 변 1440으로 줄인 뒤 JPEG 품질 0.9로 만듭니다. Threads는 `original`(자르지 않음, 가로 1440)입니다 | `src/components/InstagramPublishPanel.tsx:35,51-81`, `src/lib/instagram/feedImage.ts:13` |
| 호출처 | 4곳: Instagram 게시, 일과 예약, Threads 게시, Threads 일일 예약 | `InstagramPublishPanel.tsx:136`, `RoutineSchedulePanel.tsx:60`, `ThreadsPublishPanel.tsx:58`, `DailyThreadsSchedule.tsx:81` |
| 올리기 | `/api/instagram/upload`가 `insta-post-images/{uid}/influencer-insta/…/NN.jpg` 서명 업로드 주소를 1~10개 만들고, 브라우저가 직접 올립니다. 서버는 크기·형식을 다시 검사하지 않습니다 | `src/app/api/instagram/upload/route.ts` |
| 게시 | `/api/instagram/publish`는 경로 규칙만 검사(`validInstaPaths`: 본인 폴더, `.jpg`, 1~10장)하고 게시 뒤 임시 사진을 지웁니다(성공 시 첫 장은 썸네일로 남김). `maxDuration = 300` | `src/app/api/instagram/publish/route.ts`, `src/lib/instagram/posting.ts:20-27` |

## 2. 재사용할 수 있는 서버 구현 후보

| 후보 | 하는 일 | 서버 파생에 쓸 수 있는 정도 |
|---|---|---|
| **AIF `src/lib/historyThumb.ts`**(이미 운영 코드) | 동적 `import("sharp")`, `limitInputPixels: 50_000_000`, `.rotate().resize(inside).jpeg(75)`, 4초 시간 제한, 실패 시 `null` | **가장 가깝습니다.** 같은 프로그램·같은 원본에서 이미 `sharp`를 씁니다. 크기·품질과 `feedCrop` 자르기(`extract`)만 바꾸면 됩니다. 다만 실패 시 조용히 `null`을 돌려주므로, 게시용으로 쓰려면 실패를 오류로 드러내야 합니다 |
| AIF `src/lib/video/videoFrame.ts` | 같은 방식, 1080×1920 `cover`, JPEG 88 | 형식 참고만 됩니다(자르기 기준이 다름) |
| `insta_auto_poster/src/lib/posts/instagramJpeg.ts` `toInstagramJpeg` | JPEG는 그대로 두고, 그 밖의 형식은 `.rotate().flatten(흰 배경).jpeg(92)` | 투명 PNG → 흰 배경 처리와 시험(`tests/cardnews/photoSearch.test.mjs:81`)을 참고할 수 있습니다. **크기 조정·자르기가 없고, JPEG는 20MB여도 그대로 통과**하므로 그대로 쓰면 안 됩니다 |
| `photo-remake-studio/src/lib/remake/imageProcessing.ts` `prepareResult` | `limitInputPixels`, 형식·페이지 수 검사(`pages !== 1` 거절), `flatten` + `lanczos3` 축소 + `mozjpeg` | **검증 규칙의 본보기**로 가장 좋습니다(형식 3종·애니메이션 거절·흰 배경). 시험 18개 |
| `thumbnail-master/src/lib/images.ts` `toJpeg` | `flatten` + `jpeg(90, mozjpeg)` 후 비공개 저장, 서명 주소만 반환 | 「큰 이미지를 JSON에 싣지 않는다」 원칙의 근거입니다(`docs/ERROR_LESSONS.md:1810`) |
| 원스톱 `shorts-onestop-studio` | 서버 이미지 변환은 없습니다. 영상 장면을 브라우저 `<canvas>`에서 JPEG 0.72로 뽑습니다(`src/lib/reelsMedia.ts:74-84`) | 해당 없음 |
| 상세페이지 `shop-detail-page` | `sharp`는 의존성에만 있고 `src/` 안에 가져다 쓰는 곳이 없습니다 | 해당 없음 |

## 3. 20MB·최대 10장 처리 영향(서버 파생 시)

- **내려받기·디코드 양**: 최악은 20MB × 10장 = 200MB를 함수 한 번이 Storage에서 읽는 경우입니다. 4K 원본 한 장을 풀면 RGBA 기준 약 64MB(4096×4096×4)입니다. 한 장씩 차례로 처리하면 동시에 쓰는 메모리는 한두 장 분량에서 멈춥니다. `Promise.all`로 동시에 풀면 수백 MB가 됩니다. **Vercel 함수 메모리 설정과 실측은 확인하지 못했습니다**(`docs/PLAN_20261123_ORIGINAL_LARGE.md:69`의 「남은 확인: Vercel 운영 환경의 메모리·sharp」와 같은 미확인 지점).
- **시간**: 게시 경로 `maxDuration = 300` 안에서 변환, Instagram 컨테이너 생성과 대기를 모두 해야 합니다. 변환을 게시 경로에 넣지 않고 `upload` 단계(서버가 원본 경로를 받아 파생본을 저장)로 옮기면, 게시 경로의 시간 예산과 섞이지 않습니다.
- **예약 게시**: 예약(`/api/instagram/posts` → `dispatchDuePosts`)은 이미 JPEG 경로를 저장해 두는 구조입니다. 그래서 파생은 **예약 저장 시점**에 끝내야 합니다. 예약 실행 시점에 하면 원본 삭제나 보존 기간 만료와 부딪힐 수 있습니다.
- **좋아지는 점**: 브라우저가 20MB 원본을 10장 받아 캔버스로 푸는 부담(휴대폰 메모리, 1시간 주소 만료로 인한 실패)이 사라집니다. 회원이 보내는 바이트도 원본 대신 서버 안에서만 오갑니다.

## 4. 이미지 규칙과 검증 가능한 범위

| 규칙 | 지금(브라우저) | 서버 파생 시 |
|---|---|---|
| 비율 4:5~1.91:1 가운데 자르기 | `feedCrop` 순수 함수, 시험 있음(`tests/feedImage.test.mjs`) | 같은 함수를 `sharp().extract()`에 그대로 쓸 수 있습니다(서버·브라우저 공용으로 이미 작성됨) |
| 긴 변 1440, JPEG 0.9 | 컴포넌트 상수, 숫자 시험 없음 | 서버 함수 단위 시험으로 크기·형식을 실제 바이트로 검증할 수 있습니다(`historyThumb.test.mjs:111` 방식) |
| 투명 PNG | 캔버스 기본 동작에 맡김(검증 없음) | `flatten(#fff)`로 명시하고 시험할 수 있습니다(`photoSearch.test.mjs:81` 방식) |
| EXIF 회전 | 브라우저 `Image` 기본 동작 | `.rotate()`로 명시합니다 |
| 형식·애니메이션·픽셀 상한 | 없음(업로드 라우트도 재검사 안 함) | `limitInputPixels`, `metadata().format`, `pages === 1` 검사를 넣을 수 있습니다(`photo-remake` 방식) |
| 올린 파일이 실제 JPEG인지 | 서버 미검사(경로 `.jpg`만 확인) | 서버가 직접 만들므로 자동으로 보장됩니다 |
| 검증할 수 없는 것 | — | Instagram이 받아 주는지, 화질에 대한 체감 판단, 운영 함수 안의 `sharp` 동작은 로컬 시험으로 확인할 수 없습니다 |

## 5. 의존성·권한·비용 미확인 지점

1. **`sharp` 직접 의존 없음**: AIF `package.json`에 `sharp`가 없고, Next 16.4.6의 선택 의존성(`package-lock.json:2081`)으로 들어온 0.35.5를 씁니다. Next 버전을 바꾸면 빠지거나 버전이 달라질 수 있습니다. 게시 경로에 쓰려면 직접 의존성으로 고정해야 합니다(설치·빌드 필요, Master 승인 대상).
2. **운영 함수 안의 libvips 누락 위험**: 다른 5개 프로그램(`cardnews-studio`, `insta_auto_poster`, `music-video-studio`, `ai-doc-chatbot`, `style-dna-analyzer` 사례)은 Windows에서 배포한 뒤 `libvips-cpp.so`를 찾지 못해 500 오류가 난 경험이 있습니다. 그래서 `serverExternalPackages: ["sharp"]`와 `outputFileTracingIncludes`를 넣었습니다(`docs/ERROR_LESSONS.md:2057-2061`). **AIF `next.config.ts`에는 이 설정이 없습니다.** AIF 썸네일은 실패하면 `null`(원본 표시)로 넘어가므로, 지금 운영에서 실제로 만들어지고 있는지 코드만으로는 알 수 없습니다. `docs/IMPROVEMENTS.md:108`에도 「배포 환경의 sharp 동작은 배포 때 확인」으로만 적혀 있습니다. → **운영 썸네일(`thumbUrl`) 생성 여부를 한 번 확인하는 것이 선행 조건입니다**(운영 조회라 이번에 하지 않았습니다).
3. **원본을 서버가 못 읽는 경우**: 히스토리 저장이 실패하면 화면은 생성 결과 주소(`saved.imageUrl || shown`, `InfluencerStudio.tsx:346`)로 넘어갑니다. 이때 서버가 읽을 저장 경로가 없을 수 있으므로, 서버 파생으로 바꿔도 **브라우저 변환을 대체 경로로 남겨야** 합니다. `shown`이 정확히 어떤 형식인지는 이번에 끝까지 확인하지 못했습니다.
4. **권한**: 서버가 `aif-history`·`aif-assets` 원본을 관리자 키로 읽게 됩니다. 경로 소유 검사(`pathBelongsTo` 방식)를 파생 라우트에 넣어야 다른 회원 원본을 지정하는 일을 막을 수 있습니다. 지금 업로드 라우트는 브라우저가 보낸 바이트만 받으므로 이 위험이 없습니다.
5. **정확한 비용**: 유료 AI 호출은 없습니다. 늘어나는 것은 Vercel 함수 실행 시간·메모리와 Storage 내부 내려받기입니다. 요금제와 실제 실행 시간을 측정하지 않았으므로 **금액은 확인하지 못했습니다.**

## 6. 판단(제안)

- 재사용은 **AIF `historyThumb.ts` 방식 + `feedCrop` + `photo-remake`의 검증 규칙 + `toInstagramJpeg`의 흰 배경 시험** 조합이 가장 적은 새 코드로 됩니다.
- 순서 제안: ① 운영에서 `sharp` 동작 확인(썸네일 생성 여부) → ② 없으면 `next.config.ts` libvips 설정과 `sharp` 직접 의존 추가 → ③ 서버 파생은 업로드·예약 저장 단계에서 한 장씩 처리하고, 브라우저 `toFeedJpeg`는 대체 경로로 유지합니다.
- 이번 결과는 코드 읽기 근거만 있습니다. 메모리·시간·비용 실측은 시험 PC 순번(Master 배정) 대상입니다.

## 7. 서버 파생안 최소 격리 검증표 (Master msg_ac6e5b5a8767 보강 요청)

전제: 모든 입력은 시험 안에서 `sharp({ create })`나 `randomBytes`로 만든 **합성 이미지**만 씁니다(기존 `tests/historyThumb.test.mjs:18` 방식). 회원 자료, 운영 Storage, 운영 썸네일, 키는 쓰지 않습니다. 대상 함수는 가칭 `deriveFeedJpeg(bytes, shape)`이며, `historyThumb.ts`의 동적 import·`limitInputPixels`·시간 제한 구조에 `feedCrop`(`src/lib/instagram/feedImage.ts:13`)을 `extract()`로 붙인 것으로 가정합니다. 이 표는 검증 설계이고, 코드 작성·시험 실행은 하지 않았습니다.

### 7-1. 단위 검증(로컬 `node --test`, 네트워크·빌드 없음)

| 번호 | 경우 | 합성 입력 | 기대 결과 | 확인 방법 |
|---|---|---|---|---|
| V1 | 비율 안 그대로 | 1080×1350(4:5) PNG | 자르지 않고 1080×1350 JPEG | `metadata()` 크기·`format === "jpeg"` |
| V2 | 세로가 긴 사진 자르기 | 1080×1920(9:16) | `feedCrop`과 같은 가운데 4:5, 긴 변 ≤1440 | 결과 크기를 `feedCrop(1080,1920)` × 축소비와 비교 |
| V3 | 아주 넓은 가로 | 4000×1000 | 1.91:1로 자르고 긴 변 1440 | 비율 오차 < 0.01 |
| V4 | 작은 사진 키우지 않음 | 600×750 | 600×750 그대로(`withoutEnlargement`) | 크기 동일 |
| V5 | Threads `original` | 1080×1920 | 자르지 않고 가로 기준 1440 이하 | 브라우저 `toFeedJpeg(…, "original")` 규칙과 같음 |
| V6 | 투명 PNG | 알파 0인 RGBA PNG | 흰 배경 JPEG(화소 R·G·B > 240) | `raw()` 첫 화소(`insta_auto_poster` `photoSearch.test.mjs:81` 방식) |
| V7 | EXIF 회전 | `withMetadata({ orientation: 6 })` 넣은 800×600 JPEG | 회전 반영 후 600×800 기준으로 자르기 | 결과 가로·세로가 뒤바뀐 것 확인 |
| V8 | 형식 거절 | GIF·애니메이션 WebP(`pages > 1`)·깨진 바이트 | **명시적 오류**(조용한 `null` 아님) | `photo-remake` `prepareResult`의 형식·`pages === 1` 검사 방식 |
| V9 | 픽셀 상한 경계 | 7071×7071(약 5,000만 화소) 통과, 7072×7072 거절 | 상한 초과 시 오류 | 단색 `create`로 만들어 바이트는 작게 유지 |
| V10 | 시간 제한 | 처리 지연을 넣은 가짜 `sharp` 주입 | 제한 시간 뒤 오류로 끝나고 업로드하지 않음 | `historyThumb`의 4초 경쟁(race) 구조를 게시용 값으로 |
| V11 | 캐러셀 순서·한 장씩 | 크기가 다른 10장 | 입력 순서 그대로 `01~10.jpg`, **동시에 처리하는 장 수 1** | 가짜 `sharp`로 동시 실행 수를 세는 시험 |
| V12 | 캐러셀 중 1장 실패 | 10장 중 5번째만 깨진 바이트 | 전체 실패, 이미 만든 4장은 지우기 대상에 올림(부분 게시 금지) | 가짜 Storage `remove` 호출 기록 |
| V13 | 경로 소유 | 다른 회원 `aif-history` 경로 | 거절(원본을 읽지 않음) | `pathBelongsTo`와 같은 규칙, Storage 호출 0회 |
| V14 | 브라우저 대체 | 서버 파생이 `SHARP_UNAVAILABLE`·원본 경로 없음으로 실패 | 화면이 기존 `toFeedJpeg` 흐름으로 넘어감 | 컴포넌트 소스 정적 검사(기존 `publishFreshUrl.test.mjs` 방식) |
| V15 | 결과 크기 상한 | 고주파 잡음 1440×1440 | JPEG 결과 ≤ 정한 상한(예: 8MB, Instagram 한도는 운영 문서 확인 필요) | `bytes.length` |

### 7-2. 메모리와 전송량은 따로 봅니다

| 구분 | 무엇 | 계산(상한) | 비고 |
|---|---|---|---|
| **작업 메모리(한 장)** | 최대 5,000만 화소 한 장을 풀 때 | RGB 3바이트 = 약 150MB, RGBA 4바이트 = 약 200MB(모두 메모리에 올라갈 때의 상한) | libvips는 띠 단위로 처리하고 JPEG는 축소하며 읽기도 하므로 실제 최댓값은 이보다 낮을 수 있습니다. **`extract`+`resize`+`flatten` 조합의 실제 최댓값은 측정해야 압니다.** 4K(4096×4096) 한 장은 RGBA 약 67MB |
| 작업 메모리(캐러셀) | 10장을 한 장씩 차례로 | 한 장 상한 + 입력 바이트(≤20MB) + 출력 버퍼(≤수 MB) | `Promise.all`로 동시에 하면 최대 10배(약 2GB)가 되므로 V11로 막습니다 |
| **전송량(서버 파생)** | Storage → 함수 내려받기 | 20MB × 10장 = 최대 200MB | 함수 안 내부 전송. 결과 올리기는 1440 JPEG 10장으로 대략 수 MB~10MB대 |
| 전송량(지금 브라우저) | Storage → 회원 기기 → Storage | 같은 200MB를 회원 기기가 받고 수 MB를 올림 | 휴대폰 데이터·메모리 부담은 이쪽이 큽니다 |
| 함수 설정 | `vercel.json`에 메모리 지정 없음, 게시 경로 `maxDuration = 300` | 요금제 기본 메모리 미확인 | 금액·기본값은 Master 쪽 요금제 확인 대상 |

### 7-3. 운영 `sharp`/libvips 검증에 필요한 범위(이번에 하지 않음)

1. **묶음 포함 확인(빌드 1회)**: 배포할 빌드에서 함수 묶음에 `@img/sharp-linux-x64`와 `@img/sharp-libvips-linux-x64`가 들어가는지 확인합니다. Windows 배포 때 빠졌던 사례(`docs/ERROR_LESSONS.md:2057-2061`)가 있으므로, 배포를 어디서 하는지(Windows·Linux 빌드)를 함께 기록합니다. 설정 보강(`serverExternalPackages`, `outputFileTracingIncludes`)과 `sharp` 직접 의존 고정은 **설치·빌드 승인 대상**입니다.
2. **격리 미리보기 배포에서 합성 입력만**: 운영 주소가 아닌 미리보기 배포에서 V2·V6·V9(5,000만 화소 단색) 3건만 실행해 `sharp.versions`, 결과 크기, 함수 최대 메모리(Vercel 실행 기록의 최대 메모리 값), 실행 시간을 기록합니다. 회원 자료·운영 Storage·운영 썸네일은 건드리지 않습니다.
3. **판정 기준**: `sharp`를 불러오지 못하면 V14처럼 브라우저 대체로 넘어가는지, 5,000만 화소 한 장의 최대 메모리가 함수 한도의 절반 이하인지, 10장 순차 처리가 업로드 단계 시간 안에 끝나는지 봅니다.
4. **이번 범위 밖**: 운영 썸네일(`thumbUrl`) 실제 생성 여부 조회, 회원 자료 접근, 키·의존성 설치, 프로그램 코드 작성, 빌드·배포와 그 비용은 모두 하지 않았습니다. 위 1~2는 Master 순번과 비용 승인 뒤 시험 담당이 진행할 항목입니다.
