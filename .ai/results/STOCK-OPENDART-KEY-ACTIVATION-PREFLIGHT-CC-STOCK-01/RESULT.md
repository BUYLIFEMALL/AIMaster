# STOCK-OPENDART-KEY-ACTIVATION-PREFLIGHT — 운영자 OpenDART 키 서버 등록 사전 점검 (CC-STOCK-01)

- 배정: Master `msg_963c2ab9a76d`. 근거: 주인님 D8 「공개해」·키 발급 기록 `6a1c9674e`, D9 `5a42c12a1`.
- **읽기만 했다.** 키 값을 요청·열람·기록하지 않았다. 키 등록, OpenDART 호출, 공개 상태 변경, 배포는 하지 않았다. 공개 범위(목록·제목·링크, 출처 「금융감독원 전자공시시스템(DART), 공공누리 제1유형(출처표시)」, 본문·첨부 제외)는 `6a1c9674e` 그대로 둔다.

## 1. 확인한 사실

| 항목 | 결과 |
|---|---|
| 기존 OpenDART 변수 이름 | **없음.** `git grep -i "OPENDART\|DART_API\|DART_KEY\|opendart_api_key"`(HEAD, 결과·패치 제외)에 코드·`.env*.example`·Vercel 설정 쓰임 0. 계획 문서에 회원 키용 `user_api_keys.opendart_api_key` 이름 후보만 있음(운영자 키와 별개) |
| 서버 키 등록 선례 | 프로그램마다 자기 Vercel 프로젝트에 둔다. 예: `commercial-land-trade-alert/.vercel/project.json`(projectName `commercial-land-trade-alert`) + `.env.local.example`의 `DATA_GO_KR_SERVICE_KEY=` + 코드 `process.env.DATA_GO_KR_SERVICE_KEY`. 운영 값은 Vercel 「Sensitive」, 주인님이 대시보드에서 직접 교체(HANDOFF 3755, 「값은 안 읽음」) |
| 주식 폴더의 Vercel 연결 | **없음.** `stock-market-dashboard/`에는 `AGENTS.md docs NOTICE package.json public scripts src tests`만 있음(`.vercel`·`vercel.json`·`next.config` 없음). 합성 미리보기(정적 HTML + `node scripts/serve.mjs`)뿐 |
| 계정 유형 | 주인님 명의 2026-11-29 발급. 신청 화면 사용자 구분이 「개인」으로 보였음(캡처) → **개인용으로 추정, 「인증키 관리」에서 확인 필요** |
| 개인용 한도·IP | 하루 20,000건. 신청 화면의 요청 IP·사업자등록증 칸은 「회사정보 입력(기업용 필수)」 아래에만 있음(2026-11-29 신청 화면 직접 확인) → 개인용은 고정 IP 없이 Vercel에서 호출 가능(판단) |
| 공용 공시 수집량 | 공시검색 목록을 하루 몇 번 → 개인용 한도 안(판단) |

## 2. 제안 — 변수 이름과 범위

- 이름: **`OPENDART_API_KEY`** (서버 전용. `NEXT_PUBLIC_` 접두사 금지, 확장·화면·로그로 내보내지 않음 — 확장 규칙 §4-1)
- 프로젝트: 주식 프로그램 전용 Vercel 프로젝트(아직 없음). D9 이름 「AI 주식분석 자동화」, slug `ai-stock-analysis` 기준으로 새로 만든다는 전제. 다른 프로그램 프로젝트(예: `commercial-land-trade-alert`)에는 넣지 않는다.
- 범위: **Production만**, 「Sensitive」. Preview·Development에는 넣지 않는다(합성 시험은 키 없이 동작). 쓰는 곳은 서버 예약 수집(공시검색 목록) 하나.
- 코드 쪽(웹 앱 생길 때): `.env.local.example`에 `OPENDART_API_KEY=` 빈 줄, 키 없으면 「공시 수집 키가 설정되지 않았습니다」로 멈춤(다른 키로 대체 없음), 공개 플래그 `publicDisclosures` 기본 꺼짐 유지.

## 3. 등록 순서 (프로젝트가 생긴 뒤)

1. Master: 주식 웹 앱 뼈대와 Vercel 프로젝트 `ai-stock-analysis`를 만들고 이름을 확정한다.
2. 주인님: Vercel 대시보드 → 그 프로젝트 → Settings → Environment Variables로 간다. Key `OPENDART_API_KEY`, Value는 직접 붙여 넣고, Environment는 Production만, 「Sensitive」를 켜서 저장한다. **값은 채팅·문서·메시지에 쓰지 않는다.**
3. Master: 값은 읽지 않고 이름과 범위만 확인한다(`vercel env ls`). Sensitive 값은 `env pull` 하면 가려져 나오므로 그 값으로 호출 시험을 하지 않는다(ERROR_LESSONS 2026-10-30 선례).
4. 실제 수집과 공개는 별도 배정에서 한다(공개 플래그 켜기는 주인님·Master 판정).

## 4. 걸림돌

1. **등록할 프로젝트가 없다(가장 큼).** 주식 웹 앱(Next.js)과 Vercel 프로젝트가 아직 없다 → §8-8 10번(Next.js 착수 시점, Master 순번)이 먼저 풀려야 한다.
2. 키 종류 확인: 개인용이 맞는지 주인님이 「인증키 관리」에서 확인해야 한다. 개인용 키를 회원 대상 서비스 수집에 써도 되는지는 약관 원문으로 따로 확인하지 않았다(미확인). 쓰면 안 된다면 기업용으로 다시 신청해야 하고, 그때는 고정 송신 IP(Vercel Pro/Enterprise 옵션, 비용 미확인)가 필요하다.
3. 발급 확인 캡처에 키 전체가 보였다(주인님이 대화창에 붙임). 문서·커밋·메시지에는 값 0. 재발급 여부는 주인님 판단.
