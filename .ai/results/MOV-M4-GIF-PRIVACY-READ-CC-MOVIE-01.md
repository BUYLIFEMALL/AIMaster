# MOV-M4-GIF-PRIVACY-READ · 영상 속 개인정보 가림 제안

2026-11-27 · Codex(Video) `CC-MOVIE-01` · Master 알림 `msg_71075de726bf` · 점유 `9ea32e807` · GIF 변환 고정 트리 `4e8c457d20a93e83beeca64d6994f88395290561`. [영상 자동화 플랜 M4](../../docs/PLAN_20261125_VIDEO_AUTOMATION_TECH.md#m4-개인정보-자동-찾기--지울-칸-제안-gif-변환-v5-지우기)

## 브라우저 OCR 후보

| 후보 | 공식 자료 대조 | 판단 |
|---|---|---|
| Tesseract.js | Web Worker와 WASM으로 브라우저에서 이미지·Canvas를 처리한다. 한국어와 영어 언어팩을 같이 로드할 수 있고, `blocks` 결과를 명시하면 단어·글자 위치와 신뢰도를 받을 수 있다. worker·WASM·언어팩을 사이트와 같은 출처에 둘 수 있다. 라이브러리 및 확인한 공식 fast 모델은 Apache-2.0이다. [공식 저장소](https://github.com/naptha/tesseract.js) · [API](https://github.com/naptha/tesseract.js/blob/master/docs/api.md) · [자체 호스팅](https://github.com/naptha/tesseract.js/blob/master/docs/local-installation.md) · [공식 언어팩](https://github.com/tesseract-ocr/tessdata_fast) | 첫 Windows Edge·Mac 브라우저 실증 후보. 모델 로딩은 회원이 검색 버튼을 누를 때 시작한다. 전송량·처리 시간·정확도는 미측정이다. |
| PaddleOCR | 공식 웹 배포 사례는 PP-OCRv3 기반이다. 공식 모델표에서 확인한 PP-OCRv4 영어 인식기는 영어·숫자를 지원하며, 한국어·영어·숫자 인식은 `korean_PP-OCRv5_mobile_rec`에 명시돼 있다. v5의 14MB 표기는 인식 모델 저장 크기다. [공식 웹 배포](https://www.paddleocr.ai/v2.9/en/ppocr/infer_deploy/paddle_js.html) · [공식 모델표](https://www.paddleocr.ai/main/en/version3.x/pipeline_usage/OCR.html) · [공식 저장소](https://github.com/PaddlePaddle/PaddleOCR) | 두 번째 비교 후보. 공개 모델의 브라우저 런타임·변환 지문, 검출·인식 구성 전체 전송량, 개별 파일의 배포 조건을 확인한 뒤 비교한다. |

Tesseract.js v7 브라우저 로더는 기기 지원에 따라 WASM 변형을 고른다. 채택 버전의 로더가 실제로 쓰는 파일을 고정하고 전체 첫 다운로드 바이트를 잰다. Paddle 쪽은 공식 ONNX 변환과 ONNX Runtime Web으로 조합할 수 있지만 검출·인식 모델, 문자 사전과 전후 처리를 포함한 브라우저 동작은 미확인이다. [Tesseract.js v7 로더](https://github.com/naptha/tesseract.js/blob/v7.0.0/src/worker-script/browser/getCore.js) · [PaddleOCR ONNX 변환](https://www.paddleocr.ai/v3.1.1/en/version3.x/deployment/obtaining_onnx_models.html) · [ONNX Runtime Web](https://onnxruntime.ai/docs/tutorials/web/)

## 기존 지우기 기능과 연결

1. [EraseStudio](../../video-to-gif/components/EraseStudio.tsx)는 선택 파일을 브라우저에서 읽고 미리보기를 만든다. [eraseRegion](../../video-to-gif/lib/eraseRegion.ts)은 입력 60초·100MB, 영상 픽셀 좌표, 실행 사각형 3개와 모든 사각형에 공유되는 한 시간 범위를 정의한다. 현재 지우기는 사용자가 권리 체크 두 개를 확인한 뒤 `logEraseRun`으로 기록하고 브라우저의 FFmpeg에서 `delogo`를 돌린다.
2. 별도 「개인정보 찾기」 실행에서 파일을 다시 업로드할 필요 없이 같은 Blob의 프레임을 순서대로 읽는다. 최대 30장을 영상 전체에 나눠 배치하고, 30초를 넘으면 간격을 넓힌다. 미리보기와 분리한 디코더를 써서 회원이 보고 있는 위치를 유지한다. 검색 취소·파일 교체·화면 닫기 시 이전 검색을 정리하고 늦게 도착한 결과를 버린다.
3. 텍스트는 브라우저 메모리에서 같은 줄의 글자 위치를 합치고 패턴을 검사하는 데만 쓴다. 제안 목록에는 정보 유형과 발견 시각만 표시하고 원문·프레임을 서버, 로그, 로컬 저장소에 보내지 않는다. 전화·이메일·주민번호 모양·카드번호 모양을 검출 대상으로 하고 날짜·가격·버전과 긴 식별번호가 잘못 검출되는지도 시험한다.
4. OCR 좌표를 원본 픽셀로 되돌린 뒤 `clampRect`로 잘라 표시한다. 비슷한 위치와 이어지는 시각의 제안만 합친다. 사용자가 골라야 실행 사각형에 들어가며 기존 수동 사각형을 보존한다. 빈자리가 부족하면 남는 제안을 표시하고 선택을 받는다. 다른 시각에 찍힌 여러 위치를 현재 공용 시간 범위에 자동으로 합치지 않는다.
5. 기존 `delogo`는 주변 화소로 영역을 메운다. 작은 글자·한 프레임만 노출된 글자·화면 가장자리까지 자동 검출하거나 확실히 가려진다고 표시할 근거는 아직 없다. 검수에서 원본과 출력의 발견 프레임 및 앞뒤 장면을 대조한다. 불투명 덮기가 필요하다고 확인되면 별도 동작으로 결정한다.

## 격리 검수 기준

- 합성 영상으로 전화·이메일·주민번호 모양·카드번호 모양 후보의 위치와 시험 장면당 누락·오탐 수를 기록한다. 30초 이후에도 제안이 나오는지, 짧게 지나가거나 움직이는 글자에서 무엇을 놓치는지 확인한다.
- 375px·1440px에서 제안 위치, 수동 지정 보존, 선택한 영역만 적용, 3칸 초과, 취소·파일 교체, 작업자 오류 뒤 수동 지우기를 검수한다. 모델 첫 로딩의 전송량·지연, 캐시 뒤 프레임당 처리 시간, 전체 소요 시간을 기기와 함께 기록한다.
- 검색 동안 영상·글자 네트워크 전송과 DB 기록 0, 모델 정적 요청만 표시되는지 확인한다. 실제 지우기와 기존 권리 확인·기록은 회원이 기존 버튼을 눌렀을 때만 시작한다.
- 목표 초기 설정 0단계, 사용 시 검색 버튼 1회와 검출 후보 선택, 새 브라우저 권한 0회다.

현재 GIF 변환 기존 시험 54/54(지우기 6건 포함), 0번 규칙 고지 통과. 새 OCR·브라우저 인식률은 미검증이다. 제품 코드·설치·빌드·운영 호출·배포 0회. 제품 착수 범위는 기존 판단 요청 `6a9b6314`와 Master 배정에서 확정한다.
