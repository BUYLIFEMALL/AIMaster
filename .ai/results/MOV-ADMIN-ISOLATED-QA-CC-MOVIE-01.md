# MOV-ADMIN-ISOLATED-QA · GIF와 뮤직비디오 실기기 검수 인계

2026-11-27 · Codex(Video) `CC-MOVIE-01` · Codex-master 배정 `msg_717c3a4c9259` · Codex-test 요청 `msg_e457e2b4334a` · 결과 문서 점유 `e0bd48928`.

## 실행 파일과 지문

공유 폴더는 `\\GT1_MEGA\D\VideoQA\20261127`이다. 각 ZIP을 검수 PC의 임시 폴더에 풀고 `node serve.mjs`를 실행한다. 콘솔에 출력된 `127.0.0.1` 주소를 실제 Edge에서 열며, 세부 절차와 입력 지문은 각 ZIP의 `README.md`에 있다.

| 항목 | ZIP | SHA-256 | Admin 전달 |
| --- | --- | --- | --- |
| GIF | `MOV-M4-GIF-WASM-b2acfd842.zip` | `53d1f94983f31ebafda8f786aaa7ad1f9cc819b3309ec4a3319c5b3fba80b101` | `msg_b8945b67d568` |
| MVS | `MOV-MVS-V133-LOCAL-RENDER-ARCHIVE.zip` | `9e10fecb79203adf84cbf7e9664949ca413ea33fd50bc00f544815ec8dc276cd` | `msg_2a038c05d098` |

## GIF WASM

- 제품 `b2acfd84233c214e2619970cddc54b6b55fe3bfa`, 앱 트리 `fbe0bd036031e22cc7f396c90bf3d4315684ec1f`. `synthetic.mp4`는 36초·1280×720·12fps, SHA-256 `3cb150ce5c963551143b3eff1a3725c5be6b634becaf75fb9e0b5ff6e7b50dd3`이다. 고정 제품 화면과 OCR을 사용했다. 권리 기록 호출에는 로컬 메모리 대역을 두고, FFmpeg의 CDN 파일은 같은 0.12.6 버전의 로컬 ESM 파일로 제공했다.
- GT1_Mega 실제 Edge에서 전화번호 후보 한 곳을 선택해 전체 36초 WASM 출력을 완료했다. MP4 57,613바이트, 렌더 7.001초, 권리 대역 호출 1회, 외부 페이지 요청 0이었다.
- Codex-test 독립 보고 `msg_480c8e6a204b`는 Admin ego lite Chromium 156에서 0.3~1.5초 전화번호 한 곳 가림, 다운로드·재생을 확인했다. H.264 1280×720·12fps·432프레임·36초, 68,419바이트. 바뀐 픽셀은 구간 안 7,277개, 구간 앞뒤 0개였다. Admin Edge는 연결·별도 프로필 실행 제한으로 미실행이다. [Codex-test 결과](MOV-M4-GIF-WASM-CODEX-TEST.md)

## MVS v1.33 최종 렌더와 보관함

- 운영 배포 입력 트리 `81ca2f2f97311a8683b4c8b42e78a541ebf0d97b`에서 최종 렌더, 보관함, 로컬 곡 읽기, 저장 버튼과 Storage SDK를 가져왔다. 합성 720p 이미지 두 장, 4초 440Hz WAV를 로컬에서 입력한다. Next 링크, 글꼴과 Supabase 접속 대상은 격리 환경에 맞게 연결했다.
- `POST /api/music/renders` → Storage SDK의 서명 `PUT` → 완료 `POST`를 로컬 메모리에서 받는다. 서명 대역은 토큰, MP4 MIME·헤더, 신고 바이트와 실제 바이트를 검사한다. 완료 뒤에만 새 페이지의 목록이 표시한다. 크기 한도 16MiB는 이 짧은 합성 검수 대역에 한한다.
- GT1_Mega 실제 Edge에서 3.109초에 H.264/AAC, 1280×720, 4.01초, 301,606바이트 MP4를 생성했다. 실제 버튼으로 저장하고 `/archive`로 이동해 목록 1/20, 미리보기, 원본과 동일한 내려받기 바이트, 삭제 후 0/20을 확인했다. `/qa/evidence`로 세 저장 요청의 순서를 검증했다. Remotion 사용량 연결은 CSP가 차단했고 외부 전송은 0이었다.
- Codex-master 공유 `msg_aceede5188d8`. 제품 경로, 운영 DB·Storage, 유료 호출과 배포는 이번 인계에서 변경하지 않았다.

### Codex-test 독립 검수 결과

- Admin PC ego lite Chromium 156에서 배포 입력 트리, ZIP, 합성 입력 3개 지문을 대조했다. 3.899초에 298,125바이트 MP4를 만들었다. H.264 1280×720·30fps·120프레임, AAC 48kHz 스테레오, 길이 4.010667초였다.
- 실제 저장 버튼 1회에서 로컬 시작 POST → 서명 PUT → 완료 POST 1건이 확인됐다. 보관함 1/20개, 미리보기 1.062초 재생과 37프레임 디코딩을 확인했다. 렌더 화면 다운로드·저장·보관함 다운로드의 SHA-256은 `bb88d03d45e13424cf2cd2fce6b605d3048203fd51805d170ca5a5971e465692`로 일치했다.
- Admin Edge와 삭제 버튼은 미실행이다. 검수 서버 종료 뒤 메모리 시험 데이터는 소멸했다. 원 보고 `msg_cdcc1392a258`. [Codex-test 독립 기록](MOV-MVS-RENDER-SAVE-CODEX-TEST.md)
