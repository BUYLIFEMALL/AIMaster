> [역할: blog] **검토 완료 받은 신청의 반복 수락 로컬 완료(2026-10-30)** — `4ee7dc674`: 확장 별도 동의→현재 본인 관리 탭 유지→웹 주기·KST 시간대/기존 공용 예약커서→검토 완료 신청1건 재확인·수락·결과 기록→다음 주기. 일반 소통과 동시 선점 차단·신청 공용 일일상한·최대8시간/확인960회/수락120회, 불확정/기한초과 OFF·예약보존·읽기 증명 후 명시적 대기 복구. 응답 유실 후 배정 조회/중단과 설정 변경 후 ready 대상 재검토도 보완. 새 신청 수집/승인·AI 생성·다른 관리 페이지 이동은 자동화하지 않음. 단위303/신규 격리DB9·243SQL/정리DB11/타입 통과, 실제 DOM/Edge/Naver 미검수. 후속16묶음 미배포·SQL9 미적용(신규 `20261030150000_bnc_accept_schedule.sql`, 새 표0/컬럼5). 웹+확장 전용·새 권한/창0·운영/ZIP v1.03 보존·유료AI/실RSS/검색API/운영업무SQL/원격빌드/배포/푸시0. **남은 구현: 자동 RSS 감시·동의/예산 기반 AI 자동 초안 준비**. 그룹3~9 실제/운영 검수는 미완료 유지. [근거](https://www.buylife.xyz/admin/dev-docs/requests): `blog-neighbor-care/docs/evidence/accept-schedule-20261030.json`.

> **2026-11-18 총괄 정합성 대조:** 현재 카테고리 진행·담당·미배포 개선·재개 조건은 [총괄 개발플랜](MASTER_DEVELOPMENT_PLAN_20261116.md)의 카테고리/개선사항/담당 상태 표를 함께 확인한다. 본문 날짜별 기록은 당시 이력이다. 이번 대조는 운영 DB 재분류나 모든 기능 실검증이 아니다.


> [역할: blog] **새글 자료 준비·검토 초안 승인·대상 글 순회 로컬 완료(2026-10-30)** — `ed1c6bd86`: 제공 RSS/XML 미리보기·대상 선택/권한·전문 확인→최초 수명 보존 저장→기존 AI 문장 화면 전달(자동 호출 없음), 표시한 문장 그대로 검토 승인·회원 실행 설정, 기존 Edge 창의 전용 새 탭에서 승인된 공감/댓글/대댓글만 주기 순회. 실행 전 대상 설정 재확인·정독·한도·결과 기록을 재사용하며 불확정/탭·계정 변경 시 중단. 선택적 blog.naver.com 접근 권한은 회원 클릭으로만 요청, 새 창/PC 프로그램 없음. 단위299/새 격리DB9·141SQL/정리DB11/타입 통과. **자동 RSS 감시·동의/예산 기반 AI 자동 준비·받은 신청 수락의 주기 편입은 아직 미구현**, 실제 DOM/Edge/Naver/AI 품질·운영 검수도 남음. 후속15묶음 미배포/SQL8 미적용(신규 `20261030143000_bnc_post_targets.sql`, 2표), 운영/공개ZIP v1.03 보존. 유료AI·실RSS·검색API·운영업무SQL·원격빌드·배포·푸시0. 상세 근거: `blog-neighbor-care/docs/evidence/post-targets-20261030.json`.

> [역할: blog] **받은 신청 수락·결과 재확인 로컬 완료(2026-10-30)** — `c9cb569c2`: 수락 전용 기기별 읽기/실행 동의→현재 페이지 신청 ID·작성자 미리보기/재확인 저장→웹 초안·검토완료→같은 계정/신청 재확인→1회 수락→명시적 서로이웃 상태/웹 기록. 보낸 신청 상태와 별도이며 신청 문구는 수집하지 않음. 신청 공용 일일상한·불확정 중단/DB 재실행 차단·읽기만으로 결과 정리(자동 실행은 다시 켜지 않음). 단위286/신규격리DB9·188SQL/정리11/타입 통과. 실제 Naver/Edge/DOM profile 검수는 잔여. 후속14묶음 미배포/SQL7 미적용·운영/ZIP v1.03 유지·비용0. 다음 대상 글 순회·새글/AI초안 연결 구현.


> [역할: blog] **현재 탭 반복 연결 로컬 완료(2026-10-30)** — `7afd15d6a`: 확장 별도 동의/알람→웹 주기·KST시간대/예약커서→정독 뒤 선점→기존1회등록/결과→다음시각 대기. 불확정/기한초과는 cursor paused·실행OFF, 탭/계정 변경·재시작은 자동재개 없음. 현재 탭의 기존 검토완료 작업만 대상이며 다른 글 자동탐색/이동·AI자동생성은 미구현. 단위280/새격리DB7·142SQL/정리11/타입 통과·실제 Edge/Naver 미검수. 알람 권한만 추가, PC/네이버 상시 권한 없음. 후속13묶음 미배포/SQL6 미적용·운영/ZIP v1.03 유지·비용0. 다음 받은 이웃 신청 수락 구현, 대상순회·새글/AI초안 연결, 실제/운영 검수.


> [역할: blog] **정독 시간 제어 로컬 완료(2026-10-30)** — `20c3eced4`: 공감·댓글·대댓글은 전문 완전성 표시와 본문 해시/문자 수를 확인하고 `max(30,ceil(문자수/500)*5)`초 대기. 본문 전송 없이 같은 글/계정/탭/화면을1초 간격 확인하고 탭·URL 변경 이벤트도 감지, 변경/응답 불확실 시 중단. 서버 reading 단계/시간/nonce/해시가 맞기 전에는 한도 예약·등록 허가 없음. 실제 사람의 이해도 검증은 아님. 단위274/확장 격리DB9·140SQL/읽기DB9·163SQL/정리DB11/타입 통과. 기존 미적용 extension SQL 보완(누적5개 유지), 후속12묶음 미배포·운영/ZIP v1.03 불변·비용0. 다음은 웹 예약커서/확장 주기 실행 연결과 받은 이웃 신청 수락 구현, 이후 실제 Edge/AI/Naver·운영 검수.


> [역할: blog] **구현 우선 — 읽기 연결·AI 문장 생성 로컬 완료(2026-10-30)**: `b056ca71a`로 발신 신청 관계/원댓글 메타데이터/답방 글의 확장 미리보기→명시확인→같은 frame 재확인→저장을 연결했다. `ab26e4627`로 분석과 별도 플랫폼·모델 선택, 회원 본인 키, 허용 본문 전문/기존 내 글 재사용→신청·댓글·대댓글 생성→인용/사실/유사문구 검사→회원 수정·확인→미승인 초안 저장을 구현했다. 단위272/메시지격리DB8/읽기격리DB9·163SQL/정리DB11/타입 통과. 실네이버·실AI 검수 아님. 신규SQL5개 미적용/후속11묶음 미배포·운영/ZIP v1.03 유지·비용0. 남은 구현은 최소30초·분량비례 정독 제어와 웹 예약커서→확장 주기 연결이며, 실제 DOM profile·허용수단·회원/Edge·유료AI·반복/복구·운영만료 검수는 별도다. PC 설치 프로그램은 사용하지 않는다.


> [역할: blog] **사용자 확정: 웹 프로그램 + 확장 프로그램만 사용** — `f20ada675`로 PC 설치/Native Messaging 설계를 폐기하고 관련 실행파일·권한·stdio 코드를 제거했다. 웹의 기기별 동의→HTTPS 단계별1회허가→확장 현재탭 확인/입력/등록→웹 결과 기록으로 전환. 단위259/신규격리DB8·정리11/타입 통과. 실제 네이버 DOM profile·회원/Edge 검수·확장 주기 실행은 잔여. 후속9묶음 미배포/SQL3 미적용·운영/공개ZIP v1.03 불변·비용0.

> [역할: blog] **6/7·8번 Edge 실행 연결 코드 로컬 완료** — `96a18514c`(+`a0f4dbd56`): 비공개 host→Native Messaging→현재 탭/단일 frame→확인/입력·클릭/결과 기록, 팝업 동의·상태·중단/매뉴얼. 단위260/타입 통과, 가상 DOM/stdio 검수이며 실제 Edge 확장 연결 성공 아님. 운영자 host 설치/등록·실 네이버 DOM profile 작성/검수·원댓글/수락 상태 읽기 연결은 남음. 후속9묶음 미배포/SQL2 미적용·공개v1.03 ZIP/운영 불변·비용0.

> [역할: blog] **7번 답방·대댓글 로컬 구현/검수 완료** — `ccf22b76c`: 대상 수신·조회→초안 저장/불러오기/수정→검토 완료, 원댓글 고정 실행/효과 기록·중복/공용한도/만료 정리. 단위241/격리DB39/타입 통과. 실제 네이버 reader/등록 adapter는 미구현·7번 전체 완료 아님. 후속8건 미배포/SQL2개 미적용·운영v1.03 유지·비용0. 다음6/7 브라우저 adapter·8상주host 연결.

> [역할: blog] **기능 구현 우선 / 6번 발신 신청 상태 관리 로컬 완료** — `620ca322a`: 대기·수락·해제/5분 만료·7일 취소 검토 안내, 회원 DB조회 API·비공개 관계확인 연결부·UI/매뉴얼. 단위234/격리DB20·타입 통과. 실제 adapter/실신청·수락 검수 남음. 후속7건 미배포/SQL1미적용. 다음7번 답방·대댓글 구현. 비용0.

> [역할: blog] **후속: 반복 설정 저장·후보 동의 초기화 로컬 완료 / 실제 실행 미완료** (2026-10-28T14:28:35.542Z) — 8번 반복 주기·KST시간대 저장/재조회·예상시각(실제실행아님), 동시수정revision검사·RLS/API입력검증 구현. 5번 후보주소/제목/본문수정시이전권한/AI동의/선택초기화. 단위180·격리DB10(137SQL,네트워크none)·타입/로컬빌드통과. 운영SQL은누적3개미적용·웹/ZIP묶음미배포, 실제예약/반복실행기와6/7번실행기는미완료. 기존Edge21169596 새탭만사용하여최신확장재로드/본인이웃우선배치실확인, /neighbors로그인정상·0명반영/기존43명expired확인. 팝업버튼native대상상실로실제새읽기683b74de만직접요청; 활성요청91fa9442는해결. 새수신/최종저장미완료·AI/검색/원격빌드0·전체읽기/소통OFF유지.


> [역할: blog] **독립 작업 진행: 8번 중단관리·9번 문장정리·1/4번 안내 개선 — 로컬완료/미배포** (2026-10-28T13:12:36.994Z)
> 사용자 “할수있는것은하고안되는것만요청/9번까지계속” 후속: 1번실읽기대기와분리해 ①8번작업조회·취소API/설정UI/가이드, draft·ready·claimed중단/claimed예약반환·armed는uncertain+회원OFF·성공/불확실중복방지유지·늦은성공보고수용 ②9번소통문장30일정리(신규bnc_work_cleanup,회원설정→작업잠금/바쁜회원건너뜀·100회원×500작업상한,문장/승인/관찰/허가만정리·claimed반환·armed불확실/예약유지·최초기한/타회원미만료유지) ③1번웹확인기한표시/열린상태만료시반영차단·확장본인이웃관리시동의/읽기상단배치 ④4번AI거절/형식/저장실패안내구분(본문/키비노출·동일불확정요청재호출차단) 구현. 단위174/174,격리PostgreSQL17.11 DB8/8(잠긴회원건너뜀·다른회원정리·다음회정리 실제동시성포함)(2가상회원,네트워크none·호스트포트0)·타입/로컬Next빌드통과. 신규migration20261028123000/20261028124500은미적용: 다음승인묶음때두RPC/index먼저적용후웹배포해야함. 운영메타읽기확인:소통작업0·신규이웃run0·기존43명expired·새RPC없음·전체읽기/소통OFF. 버전v1.02유지/웹·ZIP미배포/푸시없음·이번실AI/검색/원격빌드0. 확장3파일기존설치소스·보조폴더동기화, 최종다시로드는Edge활성거절로미완료(이전cd292d2b1다시로드와구분). 요청91fa9442:현재Edge창한번클릭맨앞으로. 실제43명최종저장·다중/빈목록·실AI성공·후보전체흐름·실신청수락/공감댓글답방답글·예약반복·운영Cron/배포는미완료.


> [역할: blog] **만료된 수신완료 캐시 수정·기존 확장 다시로드 / 새수신 미확인** — 2026-10-28 후속: 사용자 재클릭 후 운영메타조회에도 신규run없음, 마지막a3a9b562는expired43명. 원인추가확인: 팝업의세션캐시ready를재검증하지않고계속수신완료로보여새읽기를비활성화. background.status에서본인팝업·동일기기·비실행상태일때만서버status재조회, expired는명확한기한만료안내/새읽기활성화, 웹confirmed도최신반영, 조회실패는확인필요로표시. 자동start/confirm/재전송없음. NP14~16포함단위168/168·tsc·ZIP9파일원본일치. 기존설치출처소스와보조복사폴더2파일/로컬ZIP동기화, 실제Edge21169596 기존창 확장관리에서정확한dnhdiinhfknkonedobhgbfjimojdhnij 다시로드성공. 브라우저재시작으로session캐시없어현재팝업은연결buylifemall/전체이웃읽기표시(이전완료표시없음)실확인. 네이버자기목록43명탭열림, 네이티브팝업상호작용시닫힘이남아직접읽기요청683b74de유지. ef87b251미사용·동일회원/기기1페이지43명허가유효. 최종저장0·전체읽기/소통OFF, v1.02유지·웹배포대기/푸시없음·AI/검색/원격빌드0.


> [역할: blog] **로그인 확인 완료 · 이전43명 확인기한 경과 · 새읽기 대기** — 2026-10-28 19:04KST: 사용자 로그인 완료 후 기존 Edge에서 /neighbors 실제 조회 성공, 연결계정 buylifemall·기존43명 미리보기 확인. 그러나 기존a3a9b562는09:55:59Z 확인기한 경과로 expired(43/43,1/1), 최종저장0. 이전 “재읽기불필요” 안내 정정. 기록/43명은보존하며기한·상태를임의복구하지않음. 기존허가1198a9b1철회, 정확한동일회원/계정/기기1페이지43명 새1회허가ef87b251(11/11테스트만료까지시작,실행15분). 에이전트 nativeUI로팝업스크롤시팝업이닫히는현상으로 직접읽기요청683b74de: 가져온범위·이전결과확인→동의체크→전체이웃목록읽기1회. 신규수신즉시로그인된웹에서확인·반영할것. 캐시ready표시가서버기한지남을자동갱신하지않는추가개선도남음. 로그인요청45d265f2는해결, 실제최종저장/재조회와다중페이지·빈목록은미완료. 소스변경/배포/푸시/AI/검색0, 전체읽기/자동소통OFF유지.


> [역할: blog] **진행 표시 수정·실제43명 수신 완료 / 저장 대기** — 2026-10-28 18:44KST: 실제 설치 Edge 확장 재로드 후 본인 이웃 1페이지43명 수신 성공. import a3a9b562-a89f-47ed-b3e6-89abc9202f19 ready/captured43/total43/lastPage1, 최종확인·저장 전. 기존 d8ccebaa는0명·만료 확인 후취소/569011fa철회, 신규허가1198a9b1 사용(1페이지43명,11/11테스트만료까지시작,실행15분). 이전코드는 windows.focused=false만으로중단; 동일창 본인팝업 document.hasFocus/visibility 검증을 보완. 실제 포커스 원인 단정 금지. 진행단계/수신페이지·인원/임시수신과저장완료 구분/고정상태카드/중단사유/재개시결과확인 추가. 단위165·격리DB28·tsc통과, ZIP9파일 원본일치. 현재 설치출처는 Edge관리 UI상 D:/Antigravity/AIMaster/blog-neighbor-care/extension (이전복사폴더도5파일동기화). 프로그램 /neighbors 조회는 로그인필요 응답: 회원재로그인 요청, 받은43명 보존·재읽기금지. 전체읽기/소통OFF, 버전v1.02유지, 웹ZIP미배포대기·푸시/원격빌드/AI/검색0.


**최신 이웃소통 시작승인 보완:** 2026-10-28 18:09KST 실제읽기재거절 원인은관리자발급허가의15분시작기한만료. 현재14일테스트구독REST권한정상/확장연결정상, 신규요청0·디렉터리0. IDB26을기존제약위반으로재현(red,기존25통과)후 승인시작기간과실행TTL분리: 신규migration20261028090356 운영적용, 승인최대14일·시작한run15분·nonce60초·정확회원/계정/기기·1회·범위/철회검사유지. 격리DB28/28통과·컨테이너종료. 기존1일이용기간/15분시작승인기록은과거, 기존migration재실행금지. 새승인569011fa(11/11 17:28:55KST까지,1페이지43명)는테스트구독만료에묶음. RLS/서비스INSERT불가/invoker/전체읽기OFF/자동소통OFF 유지. 실수신/반영미완료, 사용자직접읽기요청549344b3 유지. 웹/확장소스/버전/ZIP/원격빌드변경없음·AI/검색0. [근거](../blog-neighbor-care/docs/evidence/import-activation-window-20261028.json).


**최신 이웃소통 1번 진행:** 2026-10-28: 1번 기존 이웃 가져오기 우선. 계정·기기별 최대15분/1회/페이지·인원 범위 허가 SQL `20261028042655_bnc_member_import_permit.sql` 운영 적용. 격리DB25/단위152 통과. 전체읽기OFF·자동소통OFF, 허가발급/실제가져오기/반영0. 실제 Edge 본인목록43명 재확인. 전경HWND0·캡처실패·툴바클릭 미전달로 설치확장 팝업 실검수 대기(9ad39d88). 로그인/재설치 요청 아님. API/웹/확장 v1.02 유지·Vercel빌드0·AI/검색0. 기존 c4315e9f4/eac6b05f8/bc647bfcf 미배포 유지. 다음은 기존 Edge 팝업 열림 확인→정확한 회원/계정/기기에 1페이지43명 단기허가 발급→읽기→회원확인·반영→허가철회·DB검수. 실제 다중페이지/빈목록은 미검수 유지. [검수 근거](../blog-neighbor-care/docs/evidence/neighbor-import-permit-20261028.json).

**이웃 소통 최신 운영 사실:** 2026-10-28 실행: 사용자승인af760869로 신규분석/이웃7표·RPC2 운영적용, RLS/권한/읽기OFF/소통OFF 8조건통과. 릴리스소스19611d680(v1.02/manifest·package1.2.0)·단위144/HTTP39/로컬빌드통과. 승인프로덕션빌드1회는ERROR(dpl_3PjavjY6nbGy1EzemAnF3JTKDUgj, Basic8.749초): 내가추가한supabase제외패턴이src/lib/supabase까지누락. d4092f4cc로루트한정수정, 실제Vercel dry-run 필수3파일포함·업로드86파일만복사한격리소스빌드/타입통과. **운영/DB등록/설치본v1.01유지, v1.02미배포**, 설치폴더미교체·실제43명전송0. 추가빌드1회승인dca86631-b547-428a-8eaf-74f279c15883 대기(이전1회소진). 기존읽기허용근거3e257d73별도유지. AI/검색0, 운영신규SQL1회·원격실패빌드1회·실제청구미확정.

**최신 활동·관계 기록(로컬 완료·미배포):** 2026-10-27 소스 `17e8e2b35`(v1.01 미배포): 후보 검색 응답의 확인 글 수·최근30일 범위 내 최소 글 수와 서버 관계 기록을 분리 표시. 회원+연결 본인 블로그 계정으로 관계를 조회하고 5분 경과/잘못된/중복 기록은 미확인. `/neighbors`·`/api/neighbors`에 연결계정별 저장 관계 50개 커서 조회·현재 불러온 범위 필터·계정 전환 응답 격리 추가. 별도 AI 프로필 생성 불필요. 단위122(신규22)/격리DB18/HTTP35·타입/빌드 통과. 기존 Edge 창 새 탭에서 합성4상태 전환 확인, 최초 화면 시각 확인·후속 캡처 실패. **네이버 전체 이웃 가져오기·타인본문 자동확보·실제 관계 신규 관찰·종합평가·소통/반복은 미완료**. 운영 새기능 실회원/PostgREST·실제AI는 미검수. 명칭/UI/기존 분석SQL과 묶음배포 대기, 자동소통OFF. 무료Next빌드2/기능번들2·배포/실제검색/AI/운영DB변경0.

**최신 후보 본문(내부 준비):** 2026-10-27 후보 본문 읽기 내부 모듈 준비(소스 `2eb2e10ea`, 미배포). 허용 근거·회원/계정/기기·글주소·최대5분 만료를 묶고 읽기 전후 권한/신원/탭 변경을 거절합니다. 기존 가시본문 파서를 재사용하며 본문6,000자 초과·복수본문은 잘라 쓰지 않고 거절합니다. 기본 허용 어댑터는 항상 거절하며 실제 신뢰된 허용 어댑터·확장/UI/API 연결은 아직 없습니다. 회원 확인용 메모리 미리보기만 반환, 권리/외부AI동의는 false. 단위100(신규7)/타입검사 통과. **실제 타인본문 자동확보·관계 관찰은 미완료**, 기존 본인글 확장 제한/runtime=false 유지. v1.01·묶음배포 대기. 추가 빌드/배포/실제검색/AI/운영DB 변경0.

**최신 후보본문 입력:** 2026-10-27 회원제공 후보본문 파일입력 로컬완료(소스 `b323fda03`, 미배포): 글별UTF-8 TXT/MD·일괄JSON→본문미리보기→확인후입력/원자적합치기·충돌거절→권한/AI동의재확인. 파일선택시네트워크/저장/AI없음. 단위93(파일11)/HTTP32·타입/Next빌드 통과, ReactDOM파일→확인→반영검수. Edge화면접근성만확인·캡처실패/실브라우저파일선택은미검수. **타인본문자동수집은허용근거미확인으로미구현·운영차단유지**. 운영SQL/실회원/실제AI/배포·관계/소통/반복은남음. v1.01·묶음배포대기·비용0. [상세](../blog-neighbor-care/docs/IMPROVEMENT_HANDOFF_20261027_CANDIDATE_BODY_FILES.md).

**최신 후보검색:** 2026-10-27 후보 검색 요약 연결 로컬 완료(소스 `3deb42409`, 미배포): 확인한 프로필 키워드→회원 본인 NAVER API HUB 키/사용량 동의→1회 최대20개 요약검색→본인/중복/날짜/주소 사전선별→주소·제목만 후보 입력. 본문/권리확인은 빈칸·미확인 유지, AI점수/관계확인 아님. 단위82/로컬HTTP31·타입/빌드/키조회사본 동일성 통과. 실제 검색API/AI/운영SQL·권한/배포 변경0. 본문 자동확보·관계·실제소통·반복·새UI 실회원/실제AI·운영반영은 남음. [상세](../blog-neighbor-care/docs/IMPROVEMENT_HANDOFF_20261027_CANDIDATE_SEARCH.md). 아래 UI단계의 검색미완료는 당시 기록.

**최신 이웃 소통 UI:** 2026-10-27 사용자선택 3번 **릴레이 데스크 — 네이버 그린 변형** 및 플랫폼→모델 선택 반영. 프로필/확인본·후보 본문제공/평가/선택·매뉴얼·설정·기존reader메뉴 로컬구현. 단위74/실제격리DB14/로컬HTTP29·타입/Next빌드·ZIP 통과. **운영SQL·새UI실회원/실제AI·배포 미완료**, 후보검색/자동수집·실제소통/반복은후속. v1.01유지·명칭수정과묶음배포대기, 추가AI/Vercel0. [상세](../blog-neighbor-care/docs/IMPROVEMENT_HANDOFF_20261027_RELAY_UI.md). 아래 서버 단계의 정식UI미완료는 당시 기록.

**이웃 소통 서버 후속:** 2026-10-27 프로필·후보 평가 서버 로컬 구현 완료(미배포): 회원 본인 키·별도 AI 전송 동의·출처 인용 검사·회원 프로필 수정본·후보 잠정 주제점수/선택·원본 수명 상속·중복 호출 방지·대기 취소. 단위70/실제 격리DB14/로컬 HTTP25·타입/빌드·공용사본9곳 통과. 운영 신규2표/RPC·실제 AI·정식 UI는 미적용/미검수. v1.01 유지, 명칭70f146a6c와 묶음 배포 대기. 다음 배포 전 신규SQL 필수(Cron 정리 연계). AI/Vercel 비용0·네이버 외부동작0. [상세](../blog-neighbor-care/docs/IMPROVEMENT_HANDOFF_20261027_PROFILE_CANDIDATES.md).

> **신규개발·병합·연계 공통 레퍼런스(2026-10-25 주인님 지정):** [블로그 전체·타 카테고리 연계 공통 인수인계](analysis-blog-consolidation-20261020/HANDOFF.md)·[최신 기능/사용자 업무 분석](analysis-blog-consolidation-20261020/REPORT.md#blog-efficiency-20261025). 기존 결과/회원 권한·원고 수명·중복입력/재생성·파일왕복을 대조하는 참고 사례이며 실제 변경 승인과 구분합니다.

> **📛 명칭 정정(2026-10-23 주인님 지시):** 이 문서의 이름은 「프로그램 비교표」입니다(구 「프로그램 역량 지도」). 파일 경로는 링크 보존을 위해 그대로입니다.

> 2026-10-16 주인님 지시: "각각의 프로그램의 기능과 차별점, 장점, 단점 등을 문서화해서 지침으로 … 나중에 장점과 기능을 합쳐서 더 나은 프로그램을 만들 때 참고", "새 프로그램을 만들 때도 기존 프로그램의 기능이나 장점을 취해서 … 단점을 보강하고 장점만 합쳐 더 나은 확장형 프로그램을 만들 수 있게".
> **핵심 지침: `CLAUDE.md` 핵심 원칙 23 / `AGENTS.md` 핵심 원칙 22.** 새 프로그램을 기획하거나 기존 프로그램을 크게 고치기 전에 이 문서를 먼저 읽는다.
> 내용 기준: 2026-10-16 메인 사이트 설명(`programs.description`)·핵심 특징·사용 순서(`programs.detail_sections`, 82개 확정본)와 각 프로그램 폴더의 코드·문서 분석. 단점은 실제 한계(필요 계정·키, 처리 위치, 플랫폼 제약, 아직 없는 기능)만 적었다.

## 2026-10-19 최신 83개 분석·점진 모듈화와 아이디어 원장

기존 82개 상세 카드는 당시 기능 설명으로 보존합니다. 최신 공개 DB 메타 83개·현재14개 카테고리와 프로그램별 개선 과제는 [표/검색 HTML](analysis-20261019/REPORT.html), [근거 보고서](analysis-20261019/REPORT.md), [엑셀 8시트](analysis-20261019/AIMaster_분석_개발제안_20261019.xlsx)를 우선 확인합니다. 분석 이후 새 변경은 대상 프로그램 최신 인수인계와 재대조합니다.

당분간 기존 프로그램 개선·안정화에 집중하고 좋은 기능을 점진적으로 레퍼런스 모듈로 정리합니다. [모듈 운영안](analysis-20261019/REFERENCE_MODULE_PROPOSAL.md) · [주인님/CLI 아이디어 표](PROGRAM_IDEA_BACKLOG.md). 아이디어는 안정적 자동화·현재 프로그램 적용성·사용자 편의로 검토합니다. 전체 재작성/일괄 이관 지시가 아닙니다.

## ★ 개발 목록 요약 표 (프로그램 목록 — 완료 시 반드시 갱신)

> 2026-10-16 DB(`programs`) 기준 82개. 순서는 §4 카드와 같다(분야별). 「한 줄 용도」는 메인 사이트 카드 요약(`short_desc`), 각 카드의 「활용 용도」는 상세 페이지 추천 활용 대상(`detail_sections.audiences`)에서 옮겼다.
> 프로그램을 새로 만들거나 바꾸면 이 표의 줄(이름·버전·상태·한 줄 용도)과 §4 카드를 같은 커밋에서 고친다(`CLAUDE.md` 원칙 23 「완료 시 목록 확인·반영」). 추가·확장·병합 기획은 이 표에서 대상을 고르고 §4 카드를 나란히 비교한다. 병합·폐지된 프로그램 줄은 지우지 않고 상태 칸에 「병합됨 → slug(날짜)」로 적는다.

| # | 프로그램 | slug | 분야 | 버전 | 상태 | 한 줄 용도 |
|---|---|---|---|---|---|---|
| 1 | 구글폼 CRM 자동화 | `crm-google-form` | CRM | v1.17 | 운영 | 구글폼 신청이 들어오면 신청자에게 자동 접수 확인을 보내고 운영자에게 알려 주는 CRM |
| 2 | 카카오톡 뉴스레터 자동화 | `kakao-auto-posting` | CRM | v1.32 | 운영 | 관심 주제의 최신 뉴스·정책·트렌드를 AI가 정리해 카카오톡 채널로 보내는 뉴스레터 도구 |
| 3 | AI 할 일·성과 관리 | `ai-task-planner` | 업무자동화 | v1.14 | 운영 | 날짜별 할 일과 실제 집중 시간을 기록하고 성과 차트·AI 분석으로 돌아보는 관리 도구 |
| 4 | AI 종합 성격 진단 자동화 | `personality-suite` | 성격·운세 | v1.30 | 운영 | 16가지 성격·마음 상태 검사를 한곳에서 하고 변화 비교와 AI 종합 프로필을 받는 진단 도구 |
| 5 | AI 문서번역 자동화 | `document-translator` | 업무자동화 | v1.24 | 운영 | 문서를 10개 언어로 번역하고 원문과 비교하며 문맥·용어·문체를 검수하는 번역 도구 |
| 6 | AI 엑셀·텍스트 합치기 자동화 | `file-merge` | 업무자동화 | v1.09 | 운영 | 엑셀·CSV·텍스트 파일을 머리글 기준으로 합치고 나누는 브라우저 도구, 원본 서식 유지 |
| 7 | 성격코드(MBTI) 측정기 | `personality-code` | 성격·운세 | v1.23 | 운영 | 20문항 빠른 검사와 60문항 정식 검사로 16가지 성격유형을 알아보고 공유하는 테스트 |
| 8 | 캐릭코드(MBTI) 측정기 | `mbti-character` | 성격·운세 | v1.26 | 운영 | 20문항 성격유형 검사로 나와 꼭 닮은 오리지널 캐릭터를 찾아 공유하는 테스트 |
| 9 | AIMaster 타로점 | `tarot-reading` | 성격·운세 | v1.29 | 운영 | 질문을 떠올리고 카드를 뽑으면 AI가 카드 그림을 그리고 해석해 주는 AI 타로 리딩 |
| 10 | eBook Studio | `ebook-studio` | 업무자동화 | v1.17 | 운영 | 흩어진 문서·웹페이지·자막을 AI로 정리해 HTML·EPUB·PDF 전자책으로 만드는 출판 스튜디오 |
| 11 | 네이버 카페 포스팅 자동화 | `naver-cafe-poster` | 네이버 | v1.30 | 운영 | 내 네이버 계정으로 활동 중인 카페에 AI가 쓴 글을 예약·자동 등록하는 카페 포스팅 도구 |
| 12 | 네이버 블로그 자동화(App) | `naver-blog-auto-poster` | 네이버 | v1.12 | 비활성 | 내 PC에서 AI가 쓴 블로그 글을 내 네이버 계정 글쓰기 화면에 채워 넣는 데스크톱 앱 |
| 13 | 네이버 블로그 자동화(Web) | `naver-blog-auto-poster-web` | 네이버 | v1.13 | 비활성 | 설치 없이 크롬 사이드패널에서 AI 블로그 글을 네이버 글쓰기 화면에 채우는 확장 |
| 14 | 네이버 블로그 SEO 스튜디오 | `naver-blog-seo-studio` | 블로그 | v2.26 | 운영 | 검색 전략과 페르소나로 네이버 블로그 초안을 만들고 기존 글·URL을 SEO로 다시 쓰는 스튜디오 |
| 15 | 마크다운 문서 자동화 | `markdown-studio` | 업무자동화 | v1.22 | 운영 | 마크다운 문서를 폴더로 관리하며 편집·미리보기·변환하고 내 Google Drive와 동기화하는 작업실 |
| 16 | AI 글쓰기 에디터 자동화 | `ai-writing-editor` | 업무자동화 | v1.13 | 운영 | 주제만 적으면 AI가 초안을 쓰고 문장을 드래그해 바로 고치는 범용 서식 글쓰기 에디터 + 🎚️ 문체 바꾸기(페르소나, 2026-10-21 병합 B) |
| 17 | Website Scraper | `website-scraper` | 데이터수집|기획 | v1.15 | 병합됨 → `web-crawler-saas` 「🔎 한 페이지 분석」(2026-10-21), 숨김·백업 | 웹사이트 주소로 본문·표·이미지를 모으고 AI로 반복 목록을 표로 정리하는 스크래퍼(병합 전 기능) |
| 18 | 시네마틱 스토리보드 자동화 | `cinematic-storyboard-studio` | 디자인 | v1.20 | 운영 | 이미지 한 장으로 영화 같은 9컷 스토리보드와 영상 AI용 프롬프트를 만드는 도구 |
| 19 | 페르소나 문체 자동화 | `persona-style-studio` | 데이터수집|기획 | v1.10 | 병합됨 → ai-writing-editor(2026-10-21) | 슬라이더와 캐릭터 페르소나로 내 글의 문체를 원하는 느낌으로 다시 써 주는 글쓰기 도구 |
| 20 | AI 랜딩페이지 기획 자동화 | `landing-architect` | 디자인 | v1.16 | 운영 | 주제·타겟·목표만 넣으면 랜딩페이지 기획안과 바로 보는 HTML 프로토타입을 만드는 도구 |
| 21 | UI Canvas 자동화 | `ui-canvas` | 디자인 | v1.15 | 운영 | UI를 드래그로 설계하고 스크린샷 복원·컴포넌트 갤러리·React 코드 내보내기까지 하는 캔버스(2026-10-21 병합 D) |
| 22 | 웹 크롤링 자동화 | `web-crawler-saas` | 데이터수집 | v1.14 | 운영 | 주소와 모을 항목만 알려 주면 AI가 사이트 구조를 찾아 데이터를 엑셀로 정리하는 크롤러 |
| 23 | AI Prompt 자동화 | `ai-prompt-studio` | AI 프롬프트 | v1.11 | 운영 | 거친 아이디어를 ChatGPT·Claude·Gemini에 바로 쓰는 완성형 프롬프트로 설계하는 스튜디오 |
| 24 | AI 프롬프트 템플릿 자동화 | `prompt-template-studio` | 데이터수집|기획 | v1.07 | 병합됨 → `ai-prompt-studio`(2026-10-21) | 자주 쓰는 프롬프트를 변수 템플릿으로 보관하고 AI로 채워 바로 실행하는 프롬프트 보관함 |
| 25 | AI 슬라이드 자동화 | `ai-slide-builder` | 업무자동화 | v1.13 | 운영 | 회의록·기획서 문서로 IR 피치덱·사업계획서 슬라이드를 구성해 PPTX로 내려받는 도구 |
| 26 | AI 웹 UI 제작 자동화 | `ai-web-ui` | 데이터수집|기획 | v1.07 | 병합됨 → `ui-canvas`(2026-10-21) | UI 컴포넌트를 직접 써 보고 TSX 코드를 복사하며 AI로 새 컴포넌트까지 만드는 스튜디오 |
| 27 | 대량 메일발송 자동화(Step Mail) | `stepmail` | 마케팅(홍보) | v1.30 | 운영 | 고객 엑셀과 내 메일 계정 여러 개로 AI가 쓴 이메일을 차수별로 예약 발송하는 도구 |
| 28 | 키워드·경쟁사 분석 자동화 | `competitor-analysis` | 마케팅(홍보) | v1.14 | 운영 | 키워드를 연관·롱테일로 넓히고 검색 상위 경쟁사와 콘텐츠 기회까지 리포트로 정리해 주는 도구 |
| 29 | 롱테일 키워드분석 자동화 | `longtail-keyword-expander` | 마케팅(홍보) | v1.11 | 병합됨 → `competitor-analysis`(2026-10-23) | 키워드 하나에서 연관·롱테일 키워드를 넓히고 블로그 담당자용 작업 지시문까지 만드는 도구 |
| 30 | 예약(취소)방지 리마인드 자동화 | `booking-reminder` | 마케팅(홍보) | v1.29 | 운영 | 예약일시 기준으로 문자·카카오·이메일 리마인드를 자동 발송해 노쇼를 줄이는 도구 |
| 31 | 뮤직 플레이어 자동화 | `music-player` | 음악 | v1.10 | 운영 | 내 음악 파일을 끌어다 놓고 시각화·이퀄라이저로 즐기는 브라우저 뮤직 플레이어 |
| 32 | AI 리버스 프롬프트 자동화 | `reverse-prompt` | AI 프롬프트 | v1.15 | 운영(2026-10-21 이미지 스타일 분석기와 서로 연결·30일 정리) | 이미지·영상·음악 파일 하나로 다른 생성 AI에 넣을 프롬프트를 거꾸로 만들어 주는 도구 |
| 33 | 무한루프 영상자동화 | `infinite-loop-video` | 영상 | v1.11 | 운영 | 영상에서 가장 자연스럽게 이어지는 구간을 찾아 끝없이 반복되는 MP4·WebM·GIF로 만드는 도구 |
| 34 | 부동산 실거래 투자분석 자동화 | `real-estate-sales` | 부동산 | v1.61 | 운영 | 서울 관심 지역의 새 실거래가를 알려 주고 AI가 투자 매력도를 분석하는 부동산 도구 |
| 35 | AI 블로그 키워드 자동화 | `blog-keyword` | 블로그 | v1.13 | 운영 | 키워드 하나로 자동완성·상위 블로그·경쟁력·오늘의 이슈·글감까지 한 화면에서 분석하는 도구 |
| 36 | 티스토리 포스팅 자동화 | `tistory-auto-blog` | 블로그 | v1.98 | 운영 | AI로 티스토리 원문·이미지를 만들고 크롬 확장이 서식까지 글쓰기 화면에 입력하는 도구 |
| 37 | 블로그 포스팅 자동화 | `ai-auto-blog` | 블로그 | v1.87 | 운영 | 실시간 이슈로 블로그 글·이미지를 AI로 만들고 크롬 확장으로 네이버에 입력하는 도구 |
| 38 | 네이버 블로그 에이전트 | `naver-blog-agent` | 블로그 | v2.28 | 운영 | 5단계 AI 에이전트가 네이버 블로그 글·이미지를 만들고 크롬 확장이 스마트에디터에 입력(랭킹 글감·홈판형·간격 예약·쇼핑 링크) |
| 39 | 네이버 블로그 올인원 자동화 | `naver-blog-allinone` | 블로그 | v1.60 | 운영 | 사진을 AI가 보고 쓰는 맛집·여행 글부터 주제·키워드 조사, 서식 원고까지 하는 블로그 올인원 |
| 40 | AI 블로그 작업실 자동화 | `blog-workroom` | 블로그 | v1.16 | 운영 | 내 블로그 문체 분석부터 키워드·근거 자료·초안·검수·이미지까지 돕는 네이버 블로그 작업실 |
| 41 | AI 블로그 콘텐츠 제작 자동화 | `blog-content-maker` | 블로그 | v1.14 | 운영 | 주제·기존 원고로 글과 이미지를 만들고 수정 이력·발행 전 점검·네이버 입력까지 돕는 제작 도구 |
| 42 | Threads AI 기획 자동화 | `threads-easy-planner` | 쓰레드 | v1.52 | 운영 | 초보자도 버튼 하나로 Threads 글의 첫 문장 훅부터 본문·댓글 CTA·후속 아이디어까지 기획 |
| 43 | Threads 포스팅 자동화 | `auto-threads-posting` | 쓰레드 | v1.37 | 운영 | 글감 수집부터 AI 초안, 이미지 첨부, 즉시·예약 게시까지 하는 기본형 Threads 포스팅 도구 |
| 44 | Threads 댓글자동화 | `threads-comment-reply` | 쓰레드 | v1.29 | 운영 | 내 쓰레드 게시물 댓글에 AI가 링크 포함 답글 초안을 만들고 검토 후 게시하는 도구 |
| 45 | Threads 쇼핑제휴 자동화 | `threads-affiliate-poster` | 쓰레드 | v1.89 | 운영 | 쿠팡파트너스·알리 등 제휴 링크를 붙인 쓰레드 홍보 글을 AI로 만들어 발행하는 도구 |
| 46 | Threads 콘텐츠 운영 자동화 | `threads-content-ops` | 쓰레드 | v2.25 | 운영 | 떡상 글감 수집·AI 초안·쇼핑제휴 상품·발행 이력까지 여러 Threads 계정을 운영하는 도구 |
| 47 | AI 유튜브 떡상 분석 자동화 | `youtube-viral-studio` | 유튜브 | v1.31 | 운영 | 떡상 쇼츠·황금 채널·급상승 영상 발굴과 내 채널·키워드 진단을 한 곳에서 하는 유튜브 분석 도구 + 협업 크리에이터 찾기(공개 연락처 표·CSV, v1.25) (4대 화면 3시안 사전 제시 완료) |
| 48 | YOUTUBE 플레이리스트 자동화 | `playlist-channel-studio` | 유튜브 | v1.44 | 운영 | 장르만 고르면 제목·Suno 프롬프트·가사·썸네일을 만들고, 음악에 반응하는 1080p 플레이리스트 영상까지 완성하는 도구(2026-10-20 yt-playlist-studio 병합) |
| 49 | AI 썸네일·SEO 자동화 | `thumbnail-master` | 유튜브 | v2.02 | 운영 | 대본으로 제목·설명·태그 SEO 전략 3가지를 만들고, 타겟별 A/B 문구가 들어간 유튜브 썸네일까지 완성하는 도구(2026-10-20 seo-thumbnail-pro 병합) |
| 50 | YOUTUBE CHANNEL CONSULTANT | `youtube-channel-consultant` | 유튜브 | v1.11 | **병합됨 → youtube-viral-studio(2026-10-20), 노출 중지** | 유튜브 채널·키워드를 분석해 성장 전략과 공략할 소형 고효율 채널을 찾는 컨설턴트 |
| 51 | 쇼츠 떡상 분석·대본 자동화 | `shorts-viral-studio` | 유튜브 | v2.0 | 운영 | 떡상한 유튜브 쇼츠를 찾아 공식을 분석하고 새 소재·대본·제작 프롬프트까지 만드는 도구(24번 유튜브 쇼츠 크리에이터 레드 & 화이트 스튜디오 스타일 적용) |
| 52 | YOUTUBE Shots(이미지 스토리) 자동화 | `auto-shorts-posting` | 유튜브 | v1.52 | 운영 | 주제 수집부터 6장면 이미지·Suno 음악·영상 제작, 쇼츠·릴스 업로드까지 하는 이미지 스토리 도구 |
| 53 | 유튜브 댓글자동화 | `youtube-auto-reply` | 유튜브 | v1.33 | 운영 | 내 유튜브 채널 댓글에 AI가 링크 포함 답글 초안을 만들고 검토 후 게시하는 도구 |
| 54 | AI 유튜브 썸네일 프로 | `seo-thumbnail-pro` | 유튜브 | v1.12 | **병합됨 → thumbnail-master(2026-10-20), 노출 중지** | 대본으로 A/B/C 제목·설명·태그·고정 댓글 전략과 16:9 썸네일까지 한 번에 만드는 유튜브 도구 |
| 55 | Suno 음악기획 자동화 | `suno-music-studio` | 음악 | v1.13 | **병합됨 → music-automation(2026-10-21), 노출 중지** | 음악 스타일·가사·앨범을 AI와 설계해 Suno에 바로 넣을 자료로 정리하는 음악 기획 도구 |
| 56 | AI 마스터링 스튜디오 | `ai-mastering-studio` | 음악 | v1.18 | 운영 | WAV 음원을 브라우저에서 마스터링하고 원하는 소리를 적으면 AI가 설정값을 제안하는 도구 |
| 57 | 뮤직비디오 자동화 | `music-video-studio` | 음악 | v1.32 | 운영 | 주제·장르로 가사와 스토리보드를 만들고 장면 이미지·AI 영상(Gemini Omni Flash)까지 만드는 뮤직비디오 도구 |
| 58 | 음악(SUNO)자동화 | `music-automation` | 음악 | v1.65 | 운영(2026-10-21 Suno 음악기획 병합) | 프리셋 461개로 곡·앨범을 정밀 기획하고 Suno V6로 실제 음악까지 만들어 보관하는 음악 자동화 |
| 59 | LP 턴테이블 자동화 | `vinyl-lp-studio` | 음악 | v1.16 | 운영 | 나만의 LP·CD 앨범 아트를 만들고 돌아가는 턴테이블 MP4·GIF 영상으로 완성하는 도구 |
| 60 | Youtube Playlist 자동화 | `yt-playlist-studio` | 음악 | v1.15 | **병합됨 → playlist-channel-studio(2026-10-20), 노출 중지** | 음악에 반응하는 스펙트럼·파티클·AI 배경으로 1080p 유튜브 플레이리스트 영상을 만드는 도구 |
| 61 | AI Audio분석 자동화 | `ai-audio-analyzer` | 음악 | v1.16 | 운영 | 음성·음악 파일로 회의록·화자 분석, Suno 역설계 프롬프트, 음향 진단을 만드는 오디오 분석실 |
| 62 | AI 이미지 스튜디오 | `ai-image-studio` | 이미지 | v1.34 | 운영 | 한국어 아이디어를 프롬프트로 다듬어 여러 AI 엔진으로 이미지를 1~10장 만드는 스튜디오 |
| 63 | AI 인물사진 자동화 | `portrait-photo` | 이미지 | v1.45 | 운영 | 사진 한 장으로 증명사진·프로필·SNS·화보 인물 사진을 만드는 AI 인물사진 스튜디오 |
| 64 | AI 바나나 캔버스 자동화 | `banana-canvas` | 이미지 | v1.51 | 운영(2026-10-21 포토 리메이크·올인원 그래픽 병합, FREE 해제) | 사진을 Nano Banana로 복원·합성·배경 제거하고 123종 템플릿 그래픽도 만드는 이미지 도구함 |
| 65 | 이미지 스타일 분석기 | `style-dna-analyzer` | 이미지 | v1.39 | 운영 | 이미지 한 장의 카메라·조명·색감·화풍을 분석해 같은 느낌의 마스터 프롬프트로 바꾸는 도구 |
| 66 | AI 4컷 만화 자동화 | `four-cut-comics` | 이미지 | v1.37 | 운영 | 주제만 적으면 대본·캐릭터·컷 그림·말풍선까지 만드는 3·4·6컷 인스타툰 제작기 |
| 67 | 이미지 변환 스튜디오 | `image-convert-studio` | 이미지 | v1.27 | 운영 | 이미지를 WebP·PNG·JPEG·AVIF로 일괄 변환·확대하고 콜라주로 합치는 브라우저 도구 |
| 68 | AI 패션스타일 자동화 | `fashion-style` | 이미지 | v1.14 | 운영 | 내 사진에 AI가 추천한 코디를 입혀 보고 메이크업·헤어까지 완성하는 가상 피팅 스튜디오 |
| 69 | 감성 글귀 이미지 | `emotion-writer` | 이미지 | v1.29 | 운영 | AI 감성 글귀와 배경 사진을 합성해 카톡·SNS 공유용 카드 이미지를 만드는 스튜디오 |
| 70 | AI 올인원 그래픽 자동화 | `allinone-graphic` | 이미지 | v1.11 | 병합됨 → `banana-canvas`(2026-10-21) | 19개 직군 123종 템플릿으로 상업용 이미지를 만들고 브러시로 부분 수정·확장하는 그래픽 도구 |
| 71 | AI 포토 리메이크 자동화 | `photo-remake-studio` | 이미지 | v1.13 | 병합됨 → `banana-canvas`(2026-10-21) | 오래된 사진을 복원·컬러화·확대하고 사물을 자연스럽게 합성하는 포토 리메이크 스튜디오 |
| 72 | 상품소싱 자동화 | `trending-product-finder` | 이커머스 | v1.40 | 운영 | 네이버 쇼핑·검색 데이터로 관심은 오르고 경쟁은 적은 소싱 상품을 찾아 주는 도구(쿠팡·스마트스토어 상품소싱기 확장 포함) |
| 73 | AI 영상렌더 스튜디오 | `video-to-gif` | 영상 | v1.35 | 운영 | 동영상을 0.1초 정밀 자르기·WASM & 내 PC 가속 듀얼 엔진으로 8MB 이하 고품질 GIF 및 최적화 규격으로 초고속 렌더링하는 도구 |
| 74 | AI 상세페이지 자동화 | `shop-detail-page` | 이커머스 | v1.50 | 운영 | 상품 사진·사양서 분석으로 15섹션·쿠팡 12단·스마트스토어 9단 상세페이지 이미지와 HTML을 만드는 도구 (2026-10-21 12단·자동생성기 v1 병합) |
| 75 | 상세페이지 자동생성기 v1 | `auto-detail-page` | 이커머스 | v1.22 | 병합됨 → `shop-detail-page`(2026-10-21) · **폐지(2026-10-29)**: 저장소 폴더 삭제(백업 `AIMaster_backup/retired-programs/detail-page-12p-20261029`, 태그 `retired/detail-page-12p-20261029`), 상세페이지의 12단 가져오기도 삭제(v1.40) | 제품 이미지와 정보로 쿠팡·스마트스토어용 HTML 상세페이지를 AI가 완성하는 도구 |
| 76 | AI 12단 상세페이지 자동화 | `detail-page-12p` | 이커머스 | v1.12 | 병합됨 → `shop-detail-page`(2026-10-21) | 상품명만으로 스펙을 채우고 쿠팡 12단·스마트스토어 9단 860px 통이미지 상세페이지를 만드는 도구 |
| 77 | INSTA 포스팅 자동화 | `auto-instagram-posting` | 인스타 | v1.74 | 운영 | 주제 수집부터 피드 글·글자 깨짐 없는 카드뉴스 제작, 인스타 예약·즉시 게시까지 한 곳에서 하는 도구(2026-10-20 카드뉴스 스튜디오 병합) |
| 78 | AI 인플루언서 자동화 | `ai-influencer-studio` | 인스타 | v1.28 | 운영 | 가상 인플루언서의 하루 화보와 인스타 캡션 3종을 같은 얼굴로 만드는 인플루언서 스튜디오 |
| 79 | INSTA 댓글·DM 자동화 | `instagram-comment-reply` | 인스타 | v1.37 | 운영 | 인스타 게시물 댓글과 DM 문의에 AI가 답변 초안을 만들어 검토 후 게시·발송하는 도구(2026-10-20 instagram-dm-reply 병합) |
| 80 | INSTA DM답변 자동화 | `instagram-dm-reply` | 인스타 | v1.17 | **병합됨 → instagram-comment-reply(2026-10-20), 노출 중지** | 인스타 DM 문의를 AI가 읽고 답장 초안을 만들어 검토 후 또는 자동으로 보내는 도구 |
| 81 | AI 웹툰 자동화 | `ai-webtoon-studio` | 인스타 | v1.33 | 운영 | 시놉시스로 캐릭터 시트·컷 콘티·세로 스크롤 원고까지 웹툰 한 편을 완성하는 스튜디오 |
| 82 | INSTA Cardnews 자동화 | `cardnews-studio` | 인스타 | v1.32 | **병합됨 → auto-instagram-posting(2026-10-20), 노출 중지** | 주제만 넣으면 인스타 카드뉴스를 기획·디자인해 PNG와 피드 캡션까지 완성하는 스튜디오 |
| 83 | AI 쇼츠 원스톱 제작 자동화 | `shorts-onestop-studio` | 유튜브 | v1.61 | 공개(new) | 주제 한 줄로 쇼츠 대본·배경·목소리·자막을 입혀 세로 MP4까지 완성하는 원스톱 제작 도구입니다. |
| 84 | AI 문서 챗봇 자동화 | `ai-doc-chatbot` | 업무자동화 | v1.10 | 공개(new) | 내 문서에서 근거를 찾고 최신 정보는 웹까지 검색해 출처와 함께 답하는 나만의 AI 문서 챗봇 |
| 85 | AI 가사영상 자동화 | `lyric-video-studio` | 음악 | v1.19 | 공개(new) | 음악과 가사만 넣으면 가사가 흐르는 유튜브·쇼츠 영상을 브라우저에서 바로 MP4로 만드는 도구 |
| 86 | AI 댓글·DM 통합 받은편지함 | `comment-inbox` | 마케팅(홍보) | v1.10 | 운영(2026-10-21 신규) | 인스타 댓글·DM·쓰레드·유튜브 댓글의 검토 대기 항목을 한곳에 급한 순으로 모아 고쳐서 바로 승인·게시 |
| 87 | AI 음악 스튜디오 | `ai-music-studio` | 음악 | v1.18 | 공개(new, 2026-10-23 신규) | Lyria·ElevenLabs·Suno·MiniMax·Stable Audio 등 여러 음악 AI로 노래·배경음악을 만들고 최대 3개 모델을 나란히 비교 |
| 88 | AI 영상 스튜디오 | `ai-video-studio` | 영상 | v1.38 | 공개(new, 2026-10-23 신규) | Gemini Omni Flash·Kling·Seedance 등 여러 영상 AI를 본인 키로 골라 영상을 만들고 갤러리에 30일 보관 · 영상 연동 레퍼런스 |
| 89 | AI 업무 워크스페이스 자동화 | `ai-work-workspace` | 업무자동화 | v1.57 | 공개(2026-10-24 신규, 일반 등급 이상) | 회의록·업무 위키·프로젝트 보드를 블록 문서와 데이터베이스(표·보드·캘린더·타임라인 등 12가지 보기)로 한곳에 정리하는 노션형 워크스페이스 |
| 91 | 셀러 라벨·QR·서류 자동화 | `seller-label-docs` | 이커머스 | v1.06 | 공개(new, 2026-10-25 신규) | A4 라벨 인쇄(엑셀 대량·바코드·식품 표시)·QR·파일명 일괄 변경·PDF 정리·문서 서명을 내 PC 브라우저 안에서만 처리하는 판매자 도구함 |
| 92 | AI 쇼핑몰 주문·매출 리포트 자동화 | `shop-order-report` | 이커머스 | v1.08 | 공개(new, 2026-10-25 신규) | 마켓 주문 엑셀로 주문 현황·매출·순이익·재고 소진·리뷰 개선점을 정리(개인정보 열 버림, 주문은 회원 PC에만 보관) |
| 93 | AI 스마트스토어 상품 자동등록기 | `smartstore-register` | 이커머스 | v1.29 | 공개(new, 2026-10-26 신규 · 「바로 등록」 실제 등록 성공 2026-10-27) | 상세페이지 자동화로 만든 상품을 크롬 확장이 스마트스토어 상품 등록 화면에 칸마다 대신 채우는 등록 도우미(EC-W8) |
| 90 | 부동산 실시간 매물 알림 | `realty-listing-alert` | 부동산 | v1.48 | 공개(2026-10-26 정식 공개, VIP 자동 부여) | 관심 단지의 네이버 부동산 새 매물·가격 변동을 회원 PC 크롬 확장이 회원 본인 계정으로 찾아 본인 텔레그램·카톡·메일로 알림 + 통계·추이 대시보드(서버는 매물 미보관) |
| 94 | 상가·건물·토지 매물 알림 | `commercial-land-trade-alert` | 부동산 | v1.37 | 공개(2026-10-31, VIP 자동 부여) | 상가·건물·토지 실거래와 새 매물·가격 변동을 내 PC가 찾아 텔레그램/이메일/카카오톡으로 알려 주는 알림 자동화 |
| 97 | AI 중개사무소 고객관리 자동화 | `realty-client-desk` | 부동산 | v1.11 | 운영(2026-11-03 공개, NEW) | 공인중개사무소의 매수·임대 관심고객을 접수 링크·직접 입력으로 개인정보 동의 기록과 함께 모으는 고객 명부(2~4단계: 매물 매칭·광고 문자·일정·AI 초안) |
| 95 | AI 쿠팡 운영 자동화 | `coupang-ops` | 이커머스 | v1.20 | 공개(2026-10-31 공개 전환) | 쿠팡 공식 WING Open API로 상품 등록·옵션 관리·품절 점검·주문·송장·출고중지를 처리 |
| 96 | AI 무료음악 자동화 | `free-music-studio` | 음악 | v1.78 | 운영(Windows 공용 엔진 0.9.3, 2026-12-03 공개·Admin 덮어 설치 검수 대기, Mac x64 설치·실행 검수/생성 미지원) | 웹에서 가사·스타일 정리(AI 작사: 회원 Claude 키), 노래는 회원 PC 엔진(ACE-Step 1.5, MIT)이 키·요금 없이 생성. 장점: 생성 비용 0·음원이 서버에 안 남음. 단점: 음질 SUNO보다 낮음(주인님 판정), Intel 맥 생성 미지원·Apple Silicon 미검수. Mac DMG 0.7.5 설치·실행·연결 확인(2026-11-08), 환경 준비 후 공개 재검토. 같은 파일시스템 그림 모델 이동 개선 코드 완료·Windows 검수/설치본 반영 대기(2026-11-08) |
| 97 | AI 워드프레스·구글블로그 자동화 | `wp-blogger-auto` | 블로그 | v1.05 | 운영(공개 2026-11-11, 관리자 실물 재검수 완료) | 주제로 구글 검색용 원고(제목·요약 설명·주소 이름·태그)와 실사 이미지를 회원 본인 Claude·Gemini 키로 만들고, 워드프레스(응용 비밀번호)·구글 블로그(회원 본인 구글 앱)에 **공식 API로** 초안·바로·예약 발행. 장점: 확장 없이 서버 발행·예약은 블로그가 실행(PC 꺼도 됨)·이중 발행 방지·결과 기록·공용 연결/안전 요청(safe-fetch) 재사용. 단점: 원고 분량이 목표의 약 80%(보완 예정), OpenAI·Gemini 원고 모델 미지원, 실제 블로그 발행 실물 검수 전 |
| 98 | AI 11번가 상품 자동등록기 | `elevenst-register` | 이커머스 | v1.10 | 비공개·v1.07운영/실등록시험완료기록 | 상세페이지 상품을 11번가 공식 Seller API로 등록. 실제 전송·전시중지·중복방지 완료 기록, 관리자 잠금화면 확인은 잔여. 시험 상품은 주인님 직접 삭제 예정 |
| 99 | AI 블로그 이웃 소통 자동화 | `blog-neighbor-care` | 블로그 | v1.22 | 운영(C-3 진행 중) | 이웃 새 글 감시·AI 댓글 초안 검토·공감·받은 서로이웃 신청 수락을 회원 본인 계정·확장으로 자동 운영 |
| 100 | 네이버 카페 회원 모집 자동화 | `naver-cafe-recruit` | 네이버 | v1.04 | 비공개(실물 초대 1건 성공, 표시 수정 미배포) | 승인한 사람에게만 하루 상한 안에서 카페 초대를 보내고 활동 회원 명단·초대링크로 모집을 돕는 도구 |
| 101 | AI 쇼핑몰 빌더 | `mall-builder` | 이커머스 | v1.16 | 운영(샘플몰 `aimaster-b2b`, 손님 화면·분양 안내 공개 2026-11-13) | 코드 하나로 B2B 입점몰·분양몰·독립몰을 여는 쇼핑몰 빌더 — 공급사 입점·등급 할인·견적/외상·세금계산서·분양(본사 상품을 내 이름 몰에서 판매) |
| 102 | AI 무료 이미지 자동화 | `free-image-studio` | 이미지 | v1.15 | 운영(2026-11-24 첫 배포, Admin PC 실물 시험 대기) | 회원 PC 엔진(무료 음악과 공용, 0.8.6+)이 그래픽카드로 그림을 그림 — 용도 4·비율 3·한 묶음 24장, 결과는 회원 PC에만, 한글→영문 변환은 선택·회원 본인 키 |
| 103 | AI G마켓·옥션 상품 자동등록기 | `esm-register` | 이커머스 | v1.03 | 운영(트랙 1 크롬 확장 입력, 트랙 2 ESM Trading API는 승인 회신 대기) | 상세페이지 상품을 ESM+(G마켓·옥션) 등록 화면에 확장으로 채움(「입력만」), 썸네일 등록·매뉴얼 포함 |
| 104 | 영상 편집 사전 | `class-video-order` | AI Class | v1.02 | 운영(FREE·AI Class 전용, 2026-12-17 dpl_HN7bh3) | 내 영상의 시간마다 넣을 효과를 407가지 사전에서 골라, AI 편집 도구에 그대로 줄 요청문으로 만들어 줌 |

## 0. 이 문서를 쓰는 방법
1. **새 프로그램 기획 전**: §3 분야 묶음에서 비슷한 프로그램을 찾고, §4 카드의 장점·단점을 읽는다. 「기존 A의 장점 + B의 장점 − A·B의 단점」으로 기획안을 쓰고, 보고할 때 어떤 프로그램에서 무엇을 가져왔는지 밝힌다.
2. **구현할 때**: §2 재사용 부품에서 이미 검증된 코드를 먼저 가져다 쓴다(새로 만들지 않는다). 가져온 출처는 새 프로그램 `AGENTS.md`에 적는다.
3. **기존 프로그램을 개선할 때**: 그 프로그램 카드의 단점을 같은 분야의 다른 프로그램이 이미 해결했는지 먼저 본다.
4. **문서 갱신**: 프로그램을 새로 만들거나 기능·단점이 바뀌면 이 문서의 해당 카드를 같은 작업에서 고친다(설명 문구의 원본은 DB, 이 문서는 개발 참고용 요약). 새 프로그램은 카드를 추가하고 §3 묶음에도 넣는다. **개발을 완료하면 맨 앞 「개발 목록 요약 표」의 해당 줄(버전·상태·한 줄 용도)과 카드의 기능·장점·단점·활용 용도를 함께 갱신한다.**
5. 권리: 외부 원본을 참고해 만든 프로그램은 원본 코드가 아니라 우리 저장소 코드만 재사용한다(원칙 21).

## 1. 공통 기반(모든 신규 프로그램이 이미 쓰는 것 — 다시 만들지 않는다)
| 부품 | 기준 위치 | 비고 |
|---|---|---|
| 로그인·권한 판정(정지→관리자→핸드폰→FREE→구독→등급+기간) | `photo-remake-studio/src/lib/{access,programAccess,auth}.ts` | createAdminClient로 판정(원칙 6) |
| 회원 본인 API 키 저장·조회·삭제·마스킹 | `blog-workroom/src/lib/apiKeys.ts` + `src/app/api/keys` | 공용 `user_api_keys`, 폴백 없음 |
| 흰색 표준 좌측 메뉴 + 767px ☰ | `blog-workroom/src/components/layout/Sidebar.tsx` + `globals.css` | 원칙 19 |
| 연동 매뉴얼 팝업 버튼 | `*/src/components/workspace/GuideLinkButton.tsx` | `platform_guides` 게시글 |
| `.buylife.xyz` SSO 쿠키·proxy | `*/src/lib/supabase/cookieDomain.ts`, `*/src/proxy.ts` | 원칙 11 |
| 카탈로그 썸네일 생성 | `scripts/generate-program-thumbnail.mjs` | PLATFORM_PATTERNS §13 |
| 공용 DB 연결값 3종 Vercel 등록 | `blog-workroom/scripts/configure-platform.mjs` | 새 Vercel 프로젝트는 `vercel.json` framework 지정 |

## 2. 재사용 부품 목록 (기능 단위)
| 기능 | 이미 구현된 곳(가져올 위치) | 메모 |
|---|---|---|
| OpenAI/Gemini 공용 JSON 생성 + Gemini 이미지 생성 | `blog-workroom/src/lib/ai.ts` | 공급사 선택·오류 안내·JSON 재시도 |
| 모델 목록(실재 확인된 ID) | `ai-auto-blog/utils/ai/contentModels.ts`, `blog-workroom/src/lib/models.ts` | 모델 ID 추측 금지 |
| 네이버 검색(블로그·뉴스·웹)·데이터랩·검색광고·자동완성 | `blog-keyword/src/lib/kw/naver.ts`(+ `blog-workroom/src/lib/naver.ts` 웹문서 확장) | API HUB → 구방식 폴백 |
| 키워드 검색량·문서수·등급(실측 기준) | `blog-workroom/src/lib/metrics.ts`, `logic.ts` `keywordGrade` | 연관어는 짧은 단어로 재조회(`shortRelated`) |
| 검색어 급상승 판정(데이터랩 미집계일 처리) | `blog-workroom/src/lib/logic.ts` `surge`, `actions/trend.ts` | |
| 네이버 블로그 RSS·본문 수집 | `blog-workroom/src/lib/blog.ts`, `blogParse.ts` | 공개 글만, 고정 호스트 |
| 근거 구절 검증·원문 유사 차단·검수 인용 확인 | `blog-workroom/src/lib/logic.ts` (`quoteInText`, `copiesSource`, `asReplacement`) | AI 결과 사실성 보강 |
| 단계 저장·이어하기 작업 구조(긴 AI 작업) | `blog-workroom/src/lib/actions/*` + `/api/run/[action]` | 단계마다 DB 저장 |
| 크롬 확장으로 네이버 스마트에디터 입력 | `naver-blog-agent/extension`, `ai-auto-blog/extension`, `naver-blog-seo-studio`, `blog-content-maker` | 봇 탐지 회피 원칙 PLATFORM_PATTERNS §20, 확장 배포 규칙 원칙 10 |
| 크롬 확장으로 티스토리 입력(서식 보존) | `tistory-auto-blog/extension` | |
| 데스크톱 앱(Electron+Playwright) 사람처럼 입력 | `naver-blog-auto-poster_app/src/lib/humanInput.js` | |
| Meta(Threads/Instagram) 회원별 앱 OAuth | `threads-comment-reply`(기준), `threads-affiliate-poster`, `insta_auto_poster` | 공용 앱 금지(원칙 4) |
| Google OAuth(유튜브) 회원별 앱 | `youtube-auto-reply` | |
| 댓글 답글 초안 → 승인 → 게시 + 텔레그램 승인 (인스타는 DM 답장 포함) | `instagram-comment-reply`(댓글·DM, 텔레그램 봇 2개), `threads-comment-reply`, `youtube-auto-reply` | 게시물별 20개 제한 패턴 |
| 이메일 여러 계정 순환 발송·예약 | `stepmail/lib/dispatch.ts`, `schedule.ts` | 네이버 SMTP는 순차 발송 |
| 문자·알림톡·친구톡(SOLAPI) 발송 | `booking-reminder`, `crm-google-form`, `kakao_auto_poster` | |
| 구글폼 웹훅 수신 | `crm-google-form` | |
| 엑셀·CSV 읽기/쓰기·원본 서식 유지 | `file-merge/src/lib/files/{sheetio,table,styled}.ts` | ExcelJS 100만 칸 한도 |
| 텍스트 인코딩 자동 판별(CP949/UTF-8)·문장 경계 나누기 | `file-merge/src/lib/files/text.ts` | |
| 브라우저 영상 처리(ffmpeg.wasm) | `video-to-gif`, `infinite-loop-video` | 서버 전송 없음 |
| 브라우저 MP4 렌더링(WebCodecs+mp4-muxer) | `playlist-channel-studio`(`src/lib/render/`, 2026-10-20 yt-playlist-studio에서 이동), `vinyl-lp-studio`, 공용 `browser-mp4-encoder` 사본: `shots`·`lyric-video-studio` | |
| 브라우저 무료 음성 합성(Supertone supertonic-3, 키·서버 없음) | 공용 `browser-free-tts` 기준 `shorts-onestop-studio/src/lib/freeTts/`(2026-10-24 v1.42, 사본 아직 없음 — 다음 후보 ai-video-studio·auto-shorts-posting·music-video-studio·shots) | 같은 출처 `/ort/` 계산 파일 + COOP/COEP 필요 |
| 브라우저 오디오 처리(Web Audio) | `ai-mastering-studio`, `music-player` | |
| PPTX 생성 | `ai-slide-builder`(pptxgenjs) | |
| DOCX·EPUB·PDF·HTML 내보내기 | `document-translator`(DOCX), `ebook-studio`(EPUB·PDF·HTML), `markdown-studio`(PDF·DOCX·ZIP) | |
| 화면 캡처 PNG | `ui-canvas`(html2canvas) | |
| ZIP 묶음 저장 | `jszip` 사용 10여 곳(예: `four-cut-comics`, `cardnews-studio`) | |
| 문서 RAG(조각 나누기·pgvector 검색·출처) | `ai-doc-chatbot/src/lib/chat/core.ts`, DB 함수 `dcb_match_chunks`, Upstage 문서 읽기·임베딩 `src/lib/chat/upstage.ts` | 2026-10-19 실호출 검수(TXT·PDF·문서 질문). 라우터에 문서 내용 전달로 불필요한 웹 검색 생략, 관련도 기준 0.4 |
| 웹 검색(Tavily MCP→REST 대체) | `ai-doc-chatbot/src/lib/chat/tavily.ts` | 회원 본인 Tavily 키. 뉴스·기간 조건(`topic`·`time_range`)과 발행일 지원(v1.02) |
| AI 답변 마크다운 표시(한국어 물결표 안전) | `ai-doc-chatbot/src/components/chat/Markdown.tsx` | `react-markdown`+`remark-gfm` `singleTilde: false`, 원본 HTML 미표시 |
| 캐릭터 일관성(참고 이미지로 같은 얼굴) | `four-cut-comics`, `ai-webtoon-studio`, `ai-influencer-studio` | |
| 말풍선 자동 배치·끌기 | `four-cut-comics` | |
| 이미지 위 한글 글자 합성 | `cardnews-studio`, `emotion-writer`, `playlist-channel-studio` | |
| 사진 복원·확대(구도 유지 지시) | `photo-remake-studio/src/lib/remake/prompts.ts` | |
| 비공개 임시 업로드(1시간 삭제) | `reverse-prompt`, `banana-canvas` | |
| 서버 보관함(회원별 JSON 저장) | `blog-workroom/src/lib/store.ts`(범용 kind 테이블) | 새 프로그램은 이 구조가 가장 간단 |
| 유튜브 지표(VPH·구독자 대비 배수) | `youtube-viral-studio`, `shorts-viral-studio` | |
| 나노바나나 등급별 모델 목록(공용 기준 코드 `gemini-image-models`) | 기준 `ai-image-studio/lib/providers/nanoBananaModels.ts` → 사본 7곳 | 새 이미지 기능은 이 목록을 사본으로 쓴다. 프로그램별 차이는 호출하는 쪽에서 덮어써 보완 |
| Gemini 이미지 생성 호출(공용 기준 코드 `gemini-image-client`) | 기준 `ai-image-studio/lib/providers/geminiImage.ts` → 사본 30곳(`docs/SHARED_FEATURE_MAP.md` §3) | 새 이미지 기능은 이 기준 파일을 사본으로 가져다 쓰고, 프롬프트·모델·화질·온도만 프로그램에서 정한다 |
| YouTube 읽기 호출·오류 안내·할당량(공용 기준 코드 `youtube-data-client`) | 기준 `youtube-viral-studio/src/lib/youtube/youtubeData.ts`(2026-10-20 병합 C로 이동) → 사본, `shorts-viral-studio`, `ai-auto-blog`, `tistory-auto-blog`, `naver-blog-agent`, `threads-content-ops`, `trending-product-finder` | 새 유튜브 기능은 이 기준 파일을 사본으로 가져다 쓴다(`docs/SHARED_FEATURE_MAP.md` §1) |
| 황금·공략 채널 찾기 엔진(공용 기준 코드 `youtube-golden-engine`) | 기준 `youtube-viral-studio/src/lib/youtube/goldenEngine.ts`(2026-10-20 병합 C로 이동, 사본 없음) | 새 유튜브 프로그램은 이 기준 파일을 사본으로 가져다 쓴다(`docs/SHARED_MODULES.md`) |
| SerpApi 구글 결과 분석 | `competitor-analysis`, `longtail-keyword-expander` | |

## 3. 분야 묶음 — 겹치는 프로그램과 장점 합치기 아이디어
| 분야 | 프로그램(차별점) | 합치면 좋은 확장형 아이디어 |
|---|---|---|
| 네이버 블로그 글쓰기 | blog-workroom(내 문체·근거 승인·검수) · naver-blog-agent(5단계 에이전트·확인 게이트) · naver-blog-seo-studio(검색 전략·기존 글 재작성) · naver-blog-allinone(사진 보고 쓰기) · ai-auto-blog(실시간 이슈) · blog-content-maker(기존 원고 다듬기·발행 전 점검) · tistory-auto-blog(티스토리) · naver-blog-auto-poster App/Web | 「내 문체 분석 + 근거 승인 + 사진 보고 쓰기 + 검색 전략 + 6영역 검수 + 확장 입력(네이버·티스토리)」을 하나로 — 단점(키 많음·확장 덮어쓰기)은 공용 확장 하나로 줄이기 |
| 키워드·검색 분석 | blog-keyword(한 화면 다각도) · longtail-keyword-expander(계층 확장·작업 지시문) · competitor-analysis(구글 경쟁사) · trending-product-finder(쇼핑 소싱) · blog-workroom 키워드·트렌드 | 네이버(검색광고 실측) + 구글(SerpApi) + 데이터랩 급상승을 한 리포트로, 결과를 글쓰기 도구로 바로 넘기기 |
| Threads | auto-threads-posting(기본 예약) · threads-content-ops(여러 계정) · threads-affiliate-poster(제휴 링크) · threads-easy-planner(초보 기획) · threads-comment-reply(댓글) | 여러 계정 운영 + 초보자 원클릭 기획 + 제휴 링크 + 댓글 답글을 한 운영판으로 |
| Instagram | auto-instagram-posting(피드·카드뉴스 디자인·게시 — 2026-10-20 cardnews-studio 병합) · ai-influencer-studio(가상 인물 화보) · instagram-comment-reply(댓글·DM 응대 — 2026-10-20 instagram-dm-reply 병합) | 카드뉴스 디자인 편집 + 예약 게시 + 댓글·DM 응대를 하나로 |
| 유튜브 | youtube-viral-studio(YOUTUBE 트렌드 분석 — 떡상 발굴 + 채널·키워드 진단, 2026-10-20 youtube-channel-consultant 병합) · shorts-viral-studio(공식 분석→대본) · thumbnail-master(AI 썸네일·SEO 자동화 — A/B 썸네일 + SEO 전략, 2026-10-20 seo-thumbnail-pro 병합) · (병합됨: seo-thumbnail-pro 메타데이터 전략+썸네일) · youtube-auto-reply(댓글) · auto-shorts-posting(이미지 스토리 쇼츠) · playlist-channel-studio · yt-playlist-studio | 발굴 → 공식 분석 → 대본 → 썸네일·메타데이터 → 업로드 → 댓글까지 이어지는 채널 운영 파이프라인 |
| 음악 | ai-music-studio(여러 음악 AI 생성·비교, 음악 모델 레퍼런스, 2026-10-23) · free-music-studio(내 PC 무료 생성, 2026-11-03) · music-automation(정밀 기획 + Suno V6 실제 생성, 2026-10-21 suno-music-studio 병합) · playlist-channel-studio(채널 소재) · yt-playlist-studio(영상 렌더) · vinyl-lp-studio(턴테이블 영상) · lyric-video-studio(가사 영상) · music-video-studio(MV) · ai-mastering-studio · ai-audio-analyzer(역설계) · music-player | 정밀 기획(Suno 스튜디오) + 실제 생성(음악 자동화) + 마스터링 + 플레이리스트 영상 렌더를 한 흐름으로 |
| 이미지 생성·편집 | ai-image-studio(여러 엔진) · banana-canvas(편집 도구함) · allinone-graphic(123종 템플릿·인페인팅) · photo-remake-studio(복원·합성) · portrait-photo(인물 규격) · fashion-style(가상 피팅) · style-dna-analyzer · reverse-prompt · image-convert-studio · emotion-writer | 템플릿 시작 + 여러 엔진 선택 + 부분 수정 + 변환·규격 저장을 하나의 이미지 작업실로 |
| 만화·영상 기획 | four-cut-comics(짧은 인스타툰) · ai-webtoon-studio(장편 웹툰) · cinematic-storyboard-studio(9컷 콘티) · music-video-studio · infinite-loop-video · video-to-gif | 캐릭터 일관성 엔진을 공용화해 4컷↔웹툰↔콘티를 같은 캐릭터로 |
| 상세페이지 | shop-detail-page(사진·사양서 분석 → 15섹션·쿠팡 12단·스토어 9단 이미지 + HTML 내보내기, 2026-10-21 detail-page-12p·auto-detail-page 병합) | 사진 분석 + 스펙 자동 채우기 + 이미지형·HTML형 동시 출력 |
| 고객 응대·CRM | stepmail(스텝 메일) · booking-reminder(예약 리마인드) · crm-google-form(신청 접수) · kakao-auto-posting(뉴스레터) | 한 고객 명부로 메일·문자·알림톡·카톡 채널 발송을 통합 |
| 문서·기획 도구 | ai-doc-chatbot · ai-writing-editor · persona-style-studio · markdown-studio · document-translator · ebook-studio · ai-slide-builder · landing-architect · ui-canvas · ai-web-ui · file-merge · web-crawler-saas · website-scraper | 수집(스크래퍼) → 정리(에디터·번역) → 출판(전자책·슬라이드·랜딩)으로 이어지는 문서 파이프라인 |
| 프롬프트 | ai-prompt-studio(설계) · prompt-template-studio(보관·실행) · reverse-prompt · style-dna-analyzer | 설계한 프롬프트를 템플릿 보관함에 바로 저장·실행 |
| 성격·재미 | personality-suite(16종·종합) · personality-code · mbti-character · tarot-reading | 무료 유입용(코드·캐릭코드·타로) → 종합 진단으로 이어지는 흐름 |
| 생활·업무 | ai-task-planner · real-estate-sales · ai-work-workspace(문서·업무 DB 워크스페이스) | ai-task-planner 할 일·하루 성과 → ai-work-workspace 「받은 업무」(✅ v1.11, 공용 표 `work_inbox`) · 워크스페이스 페이지 할 일 → 플래너 「받은 할 일」(✅ v1.12, `target_slug`) |

## 4. 프로그램 카드 (82개)
각 카드: 차별점(한 줄) · 기능 · 장점(핵심 특징) · 사용 순서 · 단점·한계 · 필요한 키·계정과 주의. 코드 위치는 폴더 기준.

### CRM

#### 구글폼 CRM 자동화 (`crm-google-form`)
- 주소·폴더: https://crm-google-form.buylife.xyz · `crm-google-form/` · v1.17 (스마트 매트릭스 라이트 변형)
- **화면(v1.09)**: 대시보드(접수 지표·발송 계정 3종 상태·최근 접수) · 접수 내역 검색·상태/폼 필터·원본 응답 펼치기 · 채널별 필요한 연결 표가 있는 그림 매뉴얼
- **차별점**: 구글폼에 신청이 들어오면 신청자에게 접수 확인을 자동으로 보내고, 운영자에게 바로 알려 주는 신청 접수 CRM 자동화입니다.
- **기능**: 신청서·설문지·참가 신청·상품 문의 같은 내 구글폼을 구글 시트와 Apps Script 웹훅으로 연결하면, 새 응답이 실시간으로 대시보드에 쌓입니다. / 신청자에게는 이메일·문자(SMS)·카카오 알림톡·친구톡 중 원하는 채널로 접수 확인이 자동 발송되고, 운영자 본인 텔레그램으로는 신청 요약이 전달됩니다. / 접수 며칠 뒤 안내나 만족도 조사를 보내는 팔로우업 규칙을 여러 개 등록하면, 매일 조건에 맞는 접수건에 자동으로 보냅니다.
- **장점**: 구글폼 실시간 연결(새 응답이 대시보드에 바로 쌓입니다) · 자동 접수 확인(신청자에게 메일·문자·알림톡을 보냅니다) · 운영자 알림(텔레그램으로 신청 요약을 받습니다) · 팔로우업 규칙(며칠 뒤 안내·만족도 조사를 보냅니다)
- **최근 추가 (지도 보완 2026-10-23 3차)**: 접수 후 팔로우업 발송 실행 방식 선택(기본 Vercel / 본인 cron-job.org)·발송 전 선점(중복 방지)·이용 권한 확인(v1.10) · 실패 시 상태 되돌리기·일시정지 안전 처리(v1.11~v1.14) · 텔레그램 알림 공용 사본 — 근거 `crm-google-form/AGENTS.md`
- **사용 순서**: 1 폼 연결 → 2 발송 계정 연결 → 3 메시지 설정 → 4 팔로우업
- **활용 용도**: 구글폼으로 신청을 받는 분(즉시 응답으로 신뢰·수동 연락 불필요) · 신청을 바로 알아야 하는 운영자(빠른 후속 대응·신청 누락 방지) · 후속 연락이 필요한 강의·행사(참석률·전환 향상·고객 관리 자동화)
- **단점·한계**: 구글 시트·Apps Script 연결을 직접 해야 함 · SOLAPI 준비 필요
- **키·계정·주의**: 회원 본인의 구글폼·이메일 계정과 문자·카카오 발송 계정(SOLAPI)을 연결해 사용합니다. 발송 요금은 본인 계정에 청구되고, 수신 동의를 받은 신청자에게만 보내야 합니다.

#### 카카오톡 뉴스레터 자동화 (`kakao-auto-posting`)
- **2026-10-20 v1.28~v1.29**: 텔레그램 연동 확인이 메시지를 못 찾던 문제 수정(`allowed_updates`), 메인 사이트 공지 띠.
- 주소·폴더: https://kakao-auto-posting.buylife.xyz · `kakao_auto_poster/` · v1.32
- **차별점**: 관심 주제와 키워드만 등록하면 최신 뉴스·정책·트렌드를 AI가 정리해 카카오톡으로 보내 주는 뉴스레터 자동화입니다.
- **기능**: 주제(키워드 최대 10개)를 등록하고 [지금 생성]을 누르면 Perplexity가 최근 1~2주의 뉴스·정책·트렌드를 찾고, AI가 제목·카카오톡용 짧은 요약(300자 이내)·웹 리포트 본문으로 정리합니다. / SOLAPI를 거쳐 내 카카오톡 채널(친구톡·브랜드메시지)로 보내고, 리포트는 웹 화면에서 보며 카카오톡 공유로 원하는 채팅방에도 보낼 수 있습니다. / 카카오 오픈채팅방에는 공식 자동 게시 기능이 없어, 공식 API가 지원하는 카카오톡 채널 발송과 공유 방식만 씁니다.
- **장점**: 최신 정보 수집(주제의 최근 1~2주 뉴스·정책·트렌드를 찾습니다) · 카톡용 요약(300자 요약과 웹 리포트를 만듭니다) · 채널 발송(내 카카오톡 채널로 보냅니다) · 카톡 공유(리포트를 원하는 채팅방에 공유합니다)
- **사용 순서**: 1 키·채널 연결 → 2 주제 등록 → 3 지금 생성 → 4 발송·공유
- **활용 용도**: 카카오톡 채널을 운영하는 분(꾸준한 소식 발행·구독자 관계 유지) · 정보 큐레이션 사업자(읽기 쉬운 요약·정리 시간 단축) · 지인·고객에게 공유하는 분(자연스러운 확산·공유 간편)
- **단점·한계**: 오픈채팅방 자동 게시 불가(공식 API 없음) · 채널 친구에게만 발송
- **키·계정·주의**: 회원 본인의 Perplexity·OpenAI 키와 카카오톡 채널·SOLAPI 계정을 사용합니다. 발송 요금은 본인 계정에 청구되고, 채널 친구에게만 보낼 수 있습니다.

### Tools

#### AI 할 일·성과 관리 (`ai-task-planner`)
- 주소·폴더: https://ai-task-planner.buylife.xyz · `ai-task-planner/` · v1.14 (2026-11-15 v1.14 받은 할 일 분류 고르기·모두 추가·메뉴 개수 배지 · 2026-10-25 워크스페이스에서 보낸 할 일 「📥 받은 할 일」로 받기 · 할 일·오늘 성과를 AI 업무 워크스페이스 「📨 받은 업무」로 보내기 · 2026-10-19 차트 눈금·계정 위치 회귀 수정)
- **차별점**: 날짜별 할 일과 실제 집중 시간을 함께 기록하고, 성과 차트와 AI 분석으로 돌아보는 할 일·성과 관리 프로그램입니다.
- **기능**: 할 일에 분류·우선순위·예상 시간을 정해 등록하고, 완료·취소·휴지통 복원을 씁니다. 집중·짧은 휴식·긴 휴식 타이머는 일시정지·재개가 되고, 할 일을 끝내면 타이머도 함께 멈춥니다. / 선택한 날짜·분류·검색 범위에 맞춰 완료율, 집중 시간, 예상 대비 실제 시간, 시간대 차트와 노트가 한 화면에서 갱신됩니다. / 선택한 범위의 성과를 AI가 분석해 주고, 전체 기록은 JSON으로 백업·복원하며 CSV로 내보냅니다. 기록은 내 계정에 저장되어 다른 기기에서도 이어집니다.
- **장점**: 날짜별 할 일(분류·우선순위·예상 시간을 정해 등록합니다) · 집중·휴식 타이머(일시정지·재개되는 타이머로 실제 시간을 기록합니다) · 성과 차트(완료율·집중 시간·예상 대비 실제를 차트로 봅니다) · AI 성과 분석(선택한 범위의 성과를 AI가 분석합니다)
- **사용 순서**: 1 할 일 계획 → 2 집중 실행 → 3 성과 확인 → 4 백업
- **활용 용도**: 하루 계획을 지키고 싶은 직장인(계획 대비 실제 시간 확인·미룬 일 한눈에 파악) · 집중 시간을 관리하는 수험생·프리랜서(타이머 기록 자동 누적·과목·업무별 시간 집계) · 주간 회고를 하는 1인 사업자(숫자로 보는 주간 성과·AI가 짚는 개선 포인트)
- **단점·한계**: AI 분석은 본인 키 필요 · 팀 공유·알림 기능 없음 · 받은 할 일은 하나씩 추가(분류는 기본 분류)
- **키·계정·주의**: 할 일·타이머·차트는 키 없이 쓰고, AI 성과 분석만 회원 본인의 Gemini API 키를 사용합니다.

#### AI 종합 성격 진단 자동화 (`personality-suite`)
- 주소·폴더: https://personality-suite.buylife.xyz · `personality-suite/` · v1.30
- **차별점**: 상황별 16유형부터 성격 5요인·애착·에니어그램·마음 상태 점검까지 16종 검사를 한곳에서 하고, 결과를 모아 나만의 종합 프로필로 만드는 성격 진단 프로그램입니다.
- **기능**: 일·연애·갈등·학습·여행 같은 상황별 16유형 검사 10종과 성격 5요인·행동 스타일·애착·에니어그램·기질 검사, 스트레스·마음 상태 자기점검을 한 문항씩 풀면 점수·강점·주의할 점·활용 팁이 바로 나옵니다. / 같은 검사를 다시 하면 지난 결과와 비교해 주고, 종합 프로필에서는 검사별 반영 비중을 골라 시기별 변화 그래프와 2주 실천 계획을 받습니다. / 결과마다 AI 심층 분석(강점·성장 조언·잘 맞는 환경·관계 팁)을 받고, PNG 이미지나 PDF로 저장합니다.
- **장점**: 16종 검사(상황별 16유형 10종과 성격 5요인·애착·에니어그램 등을 한곳에서 합니다) · 지난 결과와 비교(같은 검사를 다시 하면 이전 결과와의 변화를 보여 줍니다) · 종합 프로필(검사별 반영 비중을 골라 시기별 변화와 2주 실천 계획을 받습니다) · AI 심층 분석(강점·성장 조언·잘 맞는 환경·관계 팁을 정리합니다)
- **최근 추가 (지도 보완 2026-10-23 2차)**: 결과에서 타로점 3장 리딩·캐릭코드 캐릭터·성격코드 유형 해설로 이어 보기(v1.24·v1.26·v1.27) · 공유 PNG 테마 통일·결과 막대 「균형 구간」(v1.23) · 숫자키를 빠르게 눌러도 응답이 빠지지 않음(v1.25) — 근거 `personality-suite/AGENTS.md`
- **사용 순서**: 1 검사 고르기 → 2 한 문항씩 답하기 → 3 AI 분석(선택) → 4 종합 프로필
- **활용 용도**: 나를 깊이 알고 싶은 분(흩어진 검사 결과를 한 장으로·AI 심층 분석으로 강점·주의점 정리) · 마음 상태 변화를 기록하는 분(시기별 변화 추적·스트레스·기분 흐름 점검) · 상담·코칭·교육 담당자(상담 전 사전 파악 자료·검사별 결과를 한 번에 공유)
- **단점·한계**: 의학적 진단이 아님 · AI 해석은 본인 키 필요
- **키·계정·주의**: 검사와 기본 해석은 키 없이 쓰고, AI 분석만 회원 본인의 Gemini API 키를 사용합니다. 결과는 본인만 볼 수 있으며, 의학적 진단이 아닌 자기 이해용 참고 자료입니다.

#### AI 문서번역 자동화 (`document-translator`)
- 주소·폴더: https://document-translator.buylife.xyz · `document-translator/` · v1.24
- **차별점**: TXT·PDF·Word 문서를 10개 언어로 번역하고, 원문과 나란히 비교하며 검수하는 번역 작업 공간입니다.
- **기능**: 직접 입력하거나 TXT·텍스트 PDF·DOCX를 가져와 한국어·영어·일본어·중국어 간체·스페인어·프랑스어·독일어·러시아어·베트남어·인도네시아어로 번역합니다. / AI가 문맥·전문 용어·문체를 참고용으로 평가하고, 문단별로 고친 뒤 다시 검수합니다. 역번역, 숫자·URL 대조, 개인 용어집도 쓸 수 있습니다. / 결과는 TXT·Markdown·서식 있는 DOCX로 내려받고, 용어집은 CSV·TXT로, 프로젝트는 JSON 백업이나 내 보관함으로 저장합니다.
- **장점**: 10개 언어 번역(한국어·영어·일본어·중국어 등 10개 언어 사이를 번역합니다) · AI 검수 평가(문맥·전문 용어·문체를 참고용으로 평가하고 다시 검수합니다) · 개인 용어집(자주 쓰는 용어를 등록해 번역에 일관되게 반영합니다) · 서식 있는 내보내기(TXT·Markdown·DOCX로 받고 프로젝트를 보관합니다)
- **최근 추가 (지도 보완 2026-10-23 3차)**: 포커스 스튜디오 소프트 크림 디자인 리뉴얼·사용 가이드북(v1.20) · 좌측 메뉴 로그아웃 아이콘(v1.21, `342c3e232`) — 기능 변화는 없음(단점 그대로). 근거 `document-translator/AGENTS.md`
- **사용 순서**: 1 문서 넣기 → 2 언어 선택·번역 → 3 비교·수정 → 4 검수·저장
- **활용 용도**: 해외 고객과 문서를 주고받는 실무자(원문 대조로 오역 확인·서식 유지한 채 내보내기) · 전문 용어가 많은 분야 담당자(용어 일관성 유지·검수 시간 단축) · 번역 품질을 확인해야 하는 분(번역 품질 점수 확인·어색한 문장 바로 수정)
- **단점·한계**: 스캔 PDF·HWP·PPTX·XLSX 미지원 · 원문 2만 자·파일 5MB 제한
- **키·계정·주의**: 회원 본인의 Gemini API 키를 사용합니다. 파일당 5MB·텍스트 PDF 50쪽·원문 2만 자까지이며 스캔 PDF·HWP는 지원하지 않고, AI 평가는 정확성을 보증하지 않습니다.

#### AI 문서 챗봇 자동화 (`ai-doc-chatbot`)
- **현재 운영 v1.08(2026-10-25)**: G1~G4/키 용도·직링크/줄바꿈/로그아웃303 배포 Ready·DB버전 일치.108개 검사·본인 실제 TXT/PDF 답변/출처/본문/재열기/680px·운영 Edge Naver 회원 확인. 새 공급자 실호출은 본인 키 등록 후·G5/NVIDIA 별도 결정. [릴리스 증거](../ai-doc-chatbot/docs/IMPROVEMENT_HANDOFF_20261025_G4.md#최종-운영-배포--2026-10-25). 이하 미배포/대기는 각 당시 기록입니다.
- **실제 두 문서 검수 완료(2026-10-25, 운영 미배포)**: 2026-10-25 실제 문서 검수 완료: Gmail 본인 소유 TXT/PDF 두 개만 선택·웹 검색 끔·문서 질문1회 성공. 행사일2023/2024년·확인코드·환불5일/7일 원문 보존, 저장 출처ID는 선택한2개뿐(기존5개 제외). 출처 조각·실제 저장 본문 미리보기·대화 재열기·680px 표/본문 표시 확인, 창1519×1392 복구. 검수 방과 주인님 업로드2개는 본인 계정에30일 정책대로 남겨 검토 가능. 추가 텍스트1/질문 임베딩1·재시도0, 이번 코드/빌드/배포 변경0. 기존 소스108개 검사 결과 유지, v1.07 미배포 대기. 새 공급자 실호출은 키 등록 후, G-5/NVIDIA 별도 결정. [최종 증거](../ai-doc-chatbot/docs/IMPROVEMENT_HANDOFF_20261025_G4.md). 아래는 각 당시 기록입니다.
- **업로드 후 검수(2026-10-25, 미배포)**: 2026-10-25 후속: 주인님 TXT/PDF 업로드 완료. Gmail 본인 소유 두 문서가 ready·각1조각·추출 경고 없음이며 날짜/확인코드 원문 보존 확인. Edge Naver 시험 회원의 목록0은 계정 격리와 일치. Gmail→Naver 자료/키 복사 없이, 업로드 계정으로 Edge 검수창 로그인 대기. 실제 RAG 질문은 아직0회. 실제 680×1000 엣지 창에서 초기 문서 목록/모바일 메뉴/채팅 입력 표시 확인 후1440×1399 복구. 로그아웃 POST가307로 로그인까지 이어져405가 나는 오류를 `47fc981ab`의303으로 수정, 실제 HTTP303와 Edge 로그인 페이지 정상 표시·108개 시험/타입/로컬 빌드1회 통과. 테마 수정 없음·v1.07 미배포 대기. 아래 미완료 문구는 당시 기록.
- **실제 검수 후속(2026-10-25, 미배포)**: 2026-10-25 실제 검수 후속: 일반 시험 회원 본인 Upstage로 번역·요약·커스텀 봇 답변 총3회 성공. 방 재열기·봇 변경 후 과거 이름/지침/revision 보존 확인. 생성된 두 줄이 화면에서 합쳐지는 오류를 `780cef254`(문단 줄바꿈 유지)로 수정하고 저장 답변으로 재검수. 108개 시험·타입·로컬 빌드1회 통과. 시험 봇1·방2·메시지6은 화면에서 삭제 후 DB 잔여0 확인. 임베딩0·PDF파싱0·웹검색0·수동배포0. 실제 API 청구액은 콘솔 미확인, 기존 총1,000원 상한 유지. 파일 선택창 입력 지원 제약으로 TXT/PDF 업로드와 문서 근거 답변, 좁은 화면은 미검수. 문서 챗봇v1.07 미배포 대기, 기존 묶음 배포 계획 유지. [인수인계](../ai-doc-chatbot/docs/IMPROVEMENT_HANDOFF_20261025_G4.md). 아래 미검수 표기는 각 당시 기록입니다.
- **G-4 미배포(2026-10-25)**: 여러 문서/분류/저장 본문 미리보기/PDF 경고 `952417454`, 108개 시험·타입·로컬 빌드·운영 범위/RLS·일반 회원 무료 조작 검수 통과·시험 자료 정리0건. 실제 AI/업로드·파싱/방·당시 설정/좁은 화면 미검수. v1.07 유지. [최신 인수인계](../ai-doc-chatbot/docs/IMPROVEMENT_HANDOFF_20261025_G4.md). 아래 G-3 등은 당시 기록.
- **미배포 후속(2026-10-25)**: G-3 역할/입력/문서·웹 근거 분리·과거 날짜 보존·기본 번역/요약 자동 검색 생략 `d7dd0d367`, 93개 시험·타입·로컬 빌드 통과. G-2 일반 회원 봇 CRUD/재열기/선택/삭제된 봇·키 미등록 안내 실검수, 시험 봇 정리. 실제 AI·방 저장/당시 답변・좁은 화면 미검수. v1.07 유지, 디자인 agy 담당. [최신 인수인계](../ai-doc-chatbot/docs/IMPROVEMENT_HANDOFF_20261025_G3.md). 아래는 당시 기록입니다.
- **미배포 대기(2026-10-24)**: G-1 공용 공급자 + G-2 회원별 봇 관리·채팅방 선택·당시 답변 설정. G-2 83개 시험/타입/로컬 빌드·운영 DB RLS 검사 통과, 일반 회원 Edge/실제 AI 검수 대기. 운영 v1.07 유지. [현재 인수인계](../ai-doc-chatbot/docs/IMPROVEMENT_HANDOFF_20261024_G2.md). 아래 운영 소개의 오래된 한계는 앱 최신 문서와 대조합니다.
- 주소·폴더: https://ai-doc-chatbot.buylife.xyz · `ai-doc-chatbot/` · v1.10 (2026-10-25 묶음 배포)
- **차별점**: 내가 올린 문서에서 근거를 찾고, 최신 정보가 필요하면 웹까지 검색해 출처와 함께 답하는 ChatGPT형 문서 챗봇입니다.
- **기능**: PDF·DOCX·PPTX·XLSX·HWP·이미지·TXT 업로드(최대 30개·4MB, 원본 미보관) → 800자 조각·Upstage 임베딩 저장 → 질문 시 관련 조각 검색 + 웹 검색 필요 여부를 라우터 모델이 판단해 Tavily 검색 → Solar 답변 스트리밍, 채팅방별 저장
- **장점**: 내 문서 근거 우선(없는 내용은 찾지 못했다고 답함) · 필요할 때만 웹 검색 · 📄문서/🌐웹 출처 표시 · 30일 자동 삭제로 저장 부담 적음
- **사용 순서**: 1 본인 키 등록 → 2 내 문서 올리기 → 3 AI 채팅으로 질문 → 4 출처 확인·이어 묻기
- **활용 용도**: 사내 자료를 자주 찾는 직장인(문서 출처 표시) · 강의 자료로 공부하는 수강생(자료 근거 설명) · 최신 정보까지 봐야 하는 분(웹 링크 출처)
- **단점·한계**: 파일당 4MB·문서 30개 · 100쪽 넘는 PDF 미지원 · 벡터 검색만(키워드 혼합 없음) · 실제 호출 검수 전
- **키·계정·주의**: 회원 본인의 Upstage 키(필수)와 Tavily 키(선택)를 사용합니다. 답변은 참고용입니다.

#### AI 엑셀·텍스트 합치기 자동화 (`file-merge`)
- 주소·폴더: https://file-merge.buylife.xyz · `file-merge/` · v1.09 (스마트 매트릭스 라이트 변형, 배포 대기)
- **화면(v1.07)**: 대시보드(특징 지표 4종 + 도구 고르기 카드 4개) · 도구별 STEP 히어로 · 그림 매뉴얼 — **라이트 토큰 기준값**(다른 프로그램 라이트 테마에 재사용)
- **차별점**: 여러 엑셀·CSV·텍스트 파일을 머리글 기준으로 합치고 원하는 기준으로 나누는, 내 브라우저 안에서만 처리하는 파일 도구입니다.
- **기능**: 엑셀(.xlsx·.xls·.xlsm)과 CSV를 머리글 이름 기준으로 한 표에 이어 붙입니다. 열 순서가 달라도 같은 열끼리 맞추고, 남길 열·순서 선택, 같은 행 제거, 원본 파일·시트 표시 열 추가를 지원합니다. / 엑셀은 시트별·특정 열 값별·N행씩 나눠 ZIP으로 저장하고, 원본 서식 유지를 켜면 합치기·나누기 결과에 글꼴·색·테두리·열 너비가 그대로 남습니다. / 텍스트는 순서·구분자를 정해 합치고, 긴 글은 글자 수·조각 수·문장 수 기준으로 문단 경계를 지켜 나눕니다. 한글(ANSI)·UTF-8 인코딩도 자동으로 알아봅니다.
- **장점**: 머리글 기준 합치기(열 순서가 달라도 같은 열끼리 맞춰 합칩니다) · 3가지 나누기(시트별·열 값별·N행씩 나눠 ZIP으로 받습니다) · 원본 서식 유지(글꼴·색·테두리·열 너비를 결과에 남깁니다) · 브라우저 처리(파일이 서버로 가지 않고 키도 필요 없습니다)
- **사용 순서**: 1 파일 올리기 → 2 시트·머리글 선택 → 3 열·옵션 정리 → 4 저장
- **활용 용도**: 엑셀 취합이 잦은 사무직(수작업 복사 실수 방지·원본 서식 그대로 유지) · 큰 파일을 나눠 보내야 하는 분(담당자별 파일 분리·업로드 용량 제한 대응) · 개인정보 파일을 다루는 담당자(고객 명단도 안심·설치 없이 바로 사용)
- **단점·한계**: AI 기능 없음 · 서식 유지는 결과 100만 칸까지 · .xls·CSV는 서식 없음
- **키·계정·주의**: API 키가 필요 없습니다. 파일은 서버로 올라가지 않고 브라우저 안에서만 처리되며, 매우 큰 파일은 컴퓨터 메모리에 따라 느려질 수 있습니다.

#### 성격코드(MBTI) 측정기 (`personality-code`)
- 주소·폴더: https://personality-code.buylife.xyz · `mbti/` · v1.23
- **차별점**: 16가지 성격유형 중 나는 어떤 유형인지 빠르게 알아보고, 결과 카드로 친구와 공유하는 무료 성격유형 테스트입니다.
- **기능**: 20문항 빠른 검사와 60문항 정식 검사 중 골라 답하면, 외향-내향·감각-직관·사고-감정·판단-인식 4가지 지표로 16가지 유형 중 하나가 나옵니다. / 결과 페이지를 카카오톡이나 인스타그램에 공유하면 유형별 카드 이미지가 미리보기로 나타나 친구들과 결과를 주고받기 좋습니다.
- **장점**: 20문항 빠른 검사(짧게 내 유형을 알아봅니다) · 60문항 정식 검사(더 자세한 검사로 정확도를 높입니다) · 4가지 지표(외향·감각·사고·판단 지표로 유형을 봅니다) · 결과 카드 공유(카톡·인스타에 결과 카드를 공유합니다)
- **최근 추가 (지도 보완 2026-10-23 3차)**: 공통 이용 권한 판정·로그인(v1.05) · `personality-code.buylife.xyz` 공용 로그인(`.buylife.xyz` 쿠키) · 디자인 리뉴얼(v1.20) · 결과에서 캐릭코드·타로점으로 「이어서 보기」, AI 종합 성격 진단 16유형 결과에서 들어오기(v1.21) — 근거 `mbti/AGENTS.md`
- **사용 순서**: 1 로그인 → 2 검사 고르기 → 3 답하고 결과 보기 → 4 공유
- **활용 용도**: 내 성격유형이 궁금한 분(부담 없는 빠른 검사·4가지 지표별 결과) · 정확한 결과를 원하는 분(더 정밀한 판별·지표별 비율 확인) · 친구·동료와 나누고 싶은 분(대화 소재·팀 분위기 파악)
- **단점·한계**: 결과를 서버에 저장하지 않음 · 2026-10-16 v1.03부터 로그인·권한 판정(FREE 배지면 가입 회원 누구나)
- **키·계정·주의**: API 키가 필요 없습니다. 응답은 내 브라우저 안에서 계산되고 서버에 저장되지 않으며, 재미와 자기 이해를 위한 검사로 전문 심리 진단이 아닙니다.

#### 캐릭코드(MBTI) 측정기 (`mbti-character`)
- 주소·폴더: https://mbti-character.buylife.xyz · `mbti-character/` · v1.26
- **차별점**: 성격유형 결과를 코드 대신, 나와 꼭 닮은 오리지널 캐릭터로 보여 주는 캐릭터 매칭 성격 테스트입니다.
- **기능**: 20문항에 답하면 외향-내향·감각-직관·사고-감정·판단-인식 4가지 지표로 16가지 유형 중 하나가 나옵니다. / 이 서비스를 위해 새로 만든 오리지널 캐릭터로 결과를 매칭해, 내 성격을 캐릭터 이야기로 쉽게 이해할 수 있습니다. / 결과 페이지를 카카오톡이나 인스타그램에 공유하면 캐릭터별 카드 이미지가 미리보기로 나타납니다.
- **장점**: 오리지널 캐릭터(결과를 새로 만든 캐릭터로 보여 줍니다) · 20문항 검사(짧은 문항으로 유형을 찾습니다) · 4가지 지표(외향·감각·사고·판단으로 유형을 정합니다) · 캐릭터 카드 공유(카톡·인스타에 캐릭터 카드를 공유합니다)
- **최근 추가 (지도 보완 2026-10-23 3차)**: 도메인 통일(SSO, v1.08) · 이미지 모델 최신화·공용 기준 코드·시간 초과 자동 재시도 중단(v1.09~v1.14) · 미드나잇 퍼플 테마(v1.22) · 결과 → 타로점 연결, 다른 프로그램에서 들어오면 그림 자동 생성 안 함(회원 키 과금 안전, v1.21·v1.23) — 근거 `mbti-character/AGENTS.md`
- **사용 순서**: 1 로그인 → 2 답하기 → 3 캐릭터 보기 → 4 공유
- **활용 용도**: 재미있게 성격유형을 알고 싶은 분(딱딱하지 않은 결과·캐릭터로 기억) · SNS에 공유하기 좋아하는 분(공유하고 싶은 결과·친구와 비교) · 모임·수업 분위기를 띄울 분(아이스브레이킹·자연스러운 대화)
- **단점·한계**: 20문항 한 종류 · 결과 저장 없음
- **키·계정·주의**: AIMaster에 가입한 회원이면 누구나 무료로 쓰고 API 키가 필요 없습니다. 재미와 자기 이해를 위한 검사로 전문 심리 진단이 아닙니다.

#### AIMaster 타로점 (`tarot-reading`)
- 주소·폴더: https://tarot-reading.buylife.xyz · `tarot/` · v1.29
- **차별점**: 질문을 떠올리고 카드를 뽑으면, AI가 카드 그림을 매번 새로 그리고 종합 해석까지 해 주는 AI 타로 리딩입니다.
- **기능**: 78장 타로 덱에서 원카드, 3카드(과거·현재·미래, 궁합), 5카드 심층분석, 켈틱 크로스, 한 해 운세, 예·아니오 등 12종 스프레드 중 하나를 골라 카드를 뽑습니다. / 뽑힌 카드마다 12종 화풍 중 고른 스타일로 일러스트를 새로 그립니다. 특정 상업 타로 덱의 그림을 쓰지 않고 카드 이름과 정·역방향만으로 만듭니다. / 카드 전체를 하나로 엮은 종합 해석을 받고, 리딩 결과는 내 타로 보관함에 자동 저장됩니다.
- **장점**: 12종 스프레드(원카드부터 켈틱 크로스·한 해 운세까지 고릅니다) · 매번 새 일러스트(12종 화풍으로 카드 그림을 새로 그립니다) · 종합 해석(카드 전체를 엮어 해석합니다) · 타로 보관함(리딩 결과가 자동으로 저장됩니다)
- **최근 추가 (지도 보완 2026-10-23 2차)**: 전 화면 다크 테마 통일(v1.20~v1.24) · 성격 진단·캐릭코드 결과에서 질문을 미리 채워 넘어오기(v1.21·v1.23, 공용 링크 코드 `personality-program-links`) · 해석 모델 허용 목록 검사·없는 모델 자동 변환(v1.26~v1.27) — 근거 `tarot/AGENTS.md`
- **사용 순서**: 1 질문 떠올리기 → 2 스프레드 고르기 → 3 카드 뽑기 → 4 그림·해석
- **활용 용도**: 고민을 정리하고 싶은 분(생각 정리 계기·가볍게 즐기기) · 다양한 점을 보고 싶은 분(질문별 맞는 배열·매번 새로운 그림) · 기록을 남기고 싶은 분(지난 점 다시 보기·변화 비교)
- **단점·한계**: 그림(Gemini)과 해석(OpenAI) 키가 따로 필요 · 재미용
- **키·계정·주의**: AIMaster 가입 회원은 무료로 쓰며, 일러스트는 본인 Gemini 키, 해석은 본인 OpenAI 키를 사용합니다. 재미로 보는 리딩이며 중요한 결정의 근거가 아닙니다.

#### eBook Studio (`ebook-studio`)
- 주소·폴더: https://ebook-studio.buylife.xyz · `ebook-studio/` · v1.17
- **차별점**: 흩어진 글과 자료를 AI로 정리해 한 권의 전자책으로 만들고, HTML·EPUB·PDF로 내보내는 출판 스튜디오입니다.
- **기능**: TXT·MD·DOCX 파일(내 기기 안에서 읽어 서버로 보내지 않음), 웹 주소 최대 12개, 직접 붙여 넣은 글로 자료를 모으고, 목차는 파일 순서·소제목 단위로 나누거나 AI 제안을 받습니다. / 상세 정리·핵심 요약·원문 그대로 3가지 정리 수준 중에서 고르며, 없는 내용을 지어내지 않고 원문의 맥락을 살립니다. / 표지 프롬프트 4종·디자인 프리셋 10종·21종 테마·5종 한글 서체로 꾸미고, 장마다 고치거나 다시 생성한 뒤 검색·목차·다크모드가 든 HTML, 웹 배포용 ZIP, EPUB, 인쇄용 PDF로 내보냅니다.
- **장점**: 여러 자료 모으기(파일·웹 주소·붙여 넣은 글을 모읍니다) · 3가지 정리 수준(상세·요약·원문 그대로 중 고릅니다) · 21종 테마(표지·테마·한글 서체로 책을 꾸밉니다) · HTML·EPUB·PDF(전자책 여러 형식으로 내보냅니다)
- **사용 순서**: 1 자료 모으기 → 2 목차 정하기 → 3 정리·디자인 → 4 내보내기
- **활용 용도**: 전자책을 내고 싶은 전문가(자료가 바로 책으로·HTML·EPUB·PDF 출간) · 강의 자료를 책으로 만들 강사(강의 재활용 수익화·읽기 좋은 구성) · 디자인까지 갖추고 싶은 분(디자인 외주 불필요·브랜드에 맞는 테마)
- **단점·한계**: 웹 주소는 12개까지 · 스캔 문서 미지원
- **키·계정·주의**: 회원 본인의 Gemini API 키로 동작하며 키는 내보낸 파일에 포함되지 않습니다. 다른 사람의 글을 출판할 때는 권리를 확인하세요.

### 네이버

#### 네이버 카페 포스팅 자동화 (`naver-cafe-poster`)
- 주소·폴더: https://naver-cafe-poster.buylife.xyz · `naver-cafe-poster/` · v1.30
- **차별점**: 내가 활동하는 네이버 카페 게시판에 AI가 쓴 글을 예약·자동으로 올려 주는 카페 포스팅 자동화입니다.
- **기능**: URL·RSS·Perplexity 검색으로 게시글 주제를 모으고, 주제를 고르면 AI가 카페 글 초안을 써서 게시글 후보로 쌓아 둡니다. / 새로 수집해 바로 올리거나 게시글 후보에서 골라 예약 발행을 등록하고, 초안은 검수한 뒤 직접 올릴 수도 있습니다. 연결이 만료되면 게시가 멈추고 이유를 알려 줍니다. / 네이버가 카페·게시판 목록을 주지 않아, 글을 올릴 카페 club_id와 게시판 menu_id를 설정 화면에서 직접 등록합니다. 찾는 방법은 연동 매뉴얼에서 단계별로 안내합니다.
- **장점**: 내 카페에 게시(내가 활동하는 카페 게시판에 글을 올립니다) · 글감 수집·초안(URL·RSS·Perplexity로 글감을 모아 AI 초안을 만듭니다) · 예약 자동화(게시글 후보를 골라 예약 발행을 등록합니다) · 본인 네이버 앱(회원이 만든 네이버 앱으로 본인 계정을 연결합니다)
- **최근 추가 (지도 보완 2026-10-23 2차)**: 정기 실행 방식을 회원이 선택(기본 AIMaster Vercel / 본인 cron-job.org, v1.21) · 실행 직전 이용 권한 확인으로 기간 끝난 회원 자동 게시 차단(v1.22) · 네이버 로그인 연결을 공용 연동 표에도 저장(v1.24) · 일시정지 안전 처리·실패 시 상태 되돌리기(v1.23·v1.25·v1.27) — 근거 `naver-cafe-poster/AGENTS.md`
- **사용 순서**: 1 네이버 연결 → 2 카페·게시판 등록 → 3 글감·초안 → 4 예약·게시
- **활용 용도**: 카페 활동으로 홍보하는 사업자(카페 홍보 꾸준히 유지·본인 계정·본인 네이버 앱) · 게시 시간을 놓치기 쉬운 분(게시 누락 방지·시간대별 분산 게시) · 카페 글감이 부족한 운영자(소재 고갈 해소·초안 작성 시간 단축)
- **단점·한계**: club_id·menu_id를 직접 찾아 등록해야 함 · 카페 규칙·도배 제한은 회원 책임
- **키·계정·주의**: 회원 본인이 만든 네이버 앱(네이버 로그인·카페 API)으로 본인 계정을 연결하고, AI 키(OpenAI·Gemini·Perplexity)도 본인 것을 씁니다. 카페 운영 규칙과 도배 제한은 직접 지켜야 합니다.

#### 네이버 블로그 자동화(App) (`naver-blog-auto-poster`) — 비공개
- 주소·폴더: https://naver-blog-auto-poster.buylife.xyz · `naver-blog-auto-poster_app/` · v1.12
- **차별점**: 내 PC에 설치해, AI가 쓴 블로그 글을 내 네이버 계정 글쓰기 화면에 대신 채워 넣어 주는 Windows 데스크톱 앱입니다.
- **기능**: 앱에서 내 네이버 계정에 로그인하면, AI가 주제에 맞춰 쓴 제목·본문·이미지를 네이버 블로그 글쓰기 화면에 사람처럼 입력합니다. / 웹 화면에서 기기 연동 토큰을 발급해 앱과 연결하고, 설치 파일과 사용 방법도 같은 화면에서 받습니다. / 발행 버튼은 언제나 내가 직접 확인하고 눌러야 합니다.
- **장점**: PC 데스크톱 앱(내 PC에 설치해 사용합니다) · 글 자동 채우기(제목·본문·이미지를 글쓰기 화면에 입력합니다) · 기기 연동 토큰(웹에서 발급한 토큰으로 앱을 연결합니다) · 직접 발행(발행 버튼은 항상 내가 누릅니다)
- **사용 순서**: 1 앱 받기 → 2 토큰 연결 → 3 네이버 로그인 → 4 입력·발행
- **활용 용도**: PC 한 대로 블로그를 운영하는 분(내 PC·내 계정에서 동작·브라우저 확장 불필요) · 여러 기기를 쓰는 블로거(사이트에서 쓰고 앱으로 입력·연동 간편) · 발행 전 직접 확인할 분(발행 실수 방지·계정 안전 운영)
- **단점·한계**: Windows 설치형(맥 미지원) · 비공개 상태
- **키·계정·주의**: 회원 본인의 AI API 키와 본인 네이버 계정을 사용합니다. 설치 없이 브라우저에서 쓰려면 「네이버 블로그 자동화(Web)」 크롬 확장을 따로 이용하세요.

#### 네이버 블로그 자동화(Web) (`naver-blog-auto-poster-web`) — 비공개
- 주소·폴더: https://naver-blog-auto-poster-web.buylife.xyz · `naver-blog-auto-poster_web/` · v1.13
- **차별점**: 프로그램 설치 없이 크롬 사이드패널에서 바로 쓰는 네이버 블로그 자동 입력 확장입니다.
- **기능**: 내 네이버 계정에 로그인된 크롬에서, AI가 주제에 맞춰 쓴 제목·본문·이미지를 네이버 블로그 글쓰기 화면에 채워 넣고 태그·카테고리도 입력합니다. / 웹 화면에서 확장 ZIP을 내려받아 설치하고, 기기 연동 토큰으로 내 계정과 연결합니다. 단계별 설치 안내가 함께 들어 있습니다. / 발행 버튼은 언제나 내가 직접 확인하고 눌러야 합니다.
- **장점**: 설치 없는 확장(크롬 사이드패널에서 바로 씁니다) · 글 자동 채우기(제목·본문·이미지를 글쓰기 화면에 입력합니다) · 태그·카테고리(2단계로 태그와 카테고리도 넣습니다) · 직접 발행(발행 버튼은 항상 내가 누릅니다)
- **사용 순서**: 1 확장 받기 → 2 토큰 연결 → 3 글쓰기 화면 → 4 입력·발행
- **활용 용도**: 프로그램 설치가 싫은 블로거(앱 설치 불필요·어느 PC에서나 사용) · 태그·카테고리까지 맞출 분(입력 누락 방지·정리된 블로그 운영) · 발행은 직접 하고 싶은 분(최종 점검 후 발행·계정 안전 운영)
- **단점·한계**: 확장 덮어쓰기 필요 · 비공개 상태
- **키·계정·주의**: 회원 본인의 AI API 키를 사용합니다. 확장은 새 버전이 나오면 다시 받아 덮어써야 하며, PC 설치형을 원하면 「네이버 블로그 자동화(App)」를 이용하세요.

#### 네이버 블로그 SEO 스튜디오 (`naver-blog-seo-studio`)
- 주소·폴더: https://naver-blog-seo-studio.buylife.xyz · `naver-blog-seo-studio/` · v2.26
- **v2.19(2026-10-24)**: 예약 포스팅 — 확장 「예약 포스팅 시작」으로 날짜·시각(10분 단위)을 넣어 네이버 예약까지 하고 예약 목록에서 결과를 확인·기록(입력만·바로 발행·예약 세 방식).
- **v2.18(2026-10-24)**: 검수 반영 때 소제목 보호·붙여넣기 칸 배치·유튜브 제목. **v2.17(2026-10-24)**: 도톨이 v1.3 기능 참고(코드·지시문 미사용) — 내 문체 반영 세기 3단계, 글 전개 구조 8가지(풀어 가는 순서만), AI 검수 8영역(검색 의도·답변 명료성 추가)과 지적별·한 번에 반영 후 다시 검수 전후 비교(작업실 「제안 반영」 이관·개선, 바꾸기 전 글은 수정 이력), 「자료부터 집필」에 텍스트 PDF·유튜브(회원 Gemini가 영상 정리)·원문 붙여넣기(직접 확인 아님 표시).
- **v1.74(2026-10-20)**: 외부 앱 「SEO 최적화 도우미 6.5.4」 분석 기능 흡수 — 내 실제 경험 메모·경험 떠올리기 질문(AI는 질문만), 자연스러운 문체·FAQ 옵션, AI 없는 「발행 전 점검」(제목·키워드·분량·긴 문단·[확인 필요]·상투 표현)·많이 쓴 단어·모바일 미리보기. 홈판 스토리·인사이트 엣지 전략 거부 버그 수정. 재사용 부품 후보: `lib/seoQuality.ts`(순수 함수).
- **차별점**: 검색 노출 전략(C-Rank·ALCON·AEO·홈판)과 글쓰기 페르소나를 골라 네이버 블로그 초안을 만들고, 이미 쓴 글도 SEO 관점으로 다시 써 주는 웹 스튜디오입니다.
- **기능**: 주제·키워드·전략과 정보형·후기형·초보자 안내형 같은 페르소나를 고르면 제목을 추천받고 소제목 4개의 완성형 초안을 만듭니다. 확인되지 않은 사실은 [확인 필요]로 남깁니다. / 이미 쓴 글은 바로 최적화하거나, 붙여 넣은 글·공개 블로그 주소를 분석해 핵심 주제·키워드·보완점을 뽑고 원문을 베끼지 않는 새 초안으로 다시 씁니다. / 대표 이미지 1장과 본문 핵심 문장 이미지 2~3장을 만들고 크롬 확장으로 네이버 편집기에 입력하며, 생성 기록은 30일간 검색·복제할 수 있습니다.
- **장점**: 검색 전략 선택(C-Rank·ALCON·AEO·홈판 전략에 맞춰 씁니다) · 글쓰기 페르소나(정보형·후기형·초보자 안내형을 고릅니다) · 기존 글 재작성(글·블로그 주소를 분석해 베끼지 않고 새로 씁니다) · [확인 필요] 표시(확인되지 않은 사실은 지어내지 않고 표시합니다)
- **사용 순서**: 1 주제·전략 → 2 초안 만들기 → 3 이미지 → 4 네이버 입력
- **활용 용도**: 검색 상위 노출을 노리는 블로거(전략적 글 구조·키워드 배치 자동) · 예전 글을 살리고 싶은 분(묵은 글 재활용·노출 회복 시도) · 사실 확인이 중요한 분(잘못된 정보 방지·내 말투 유지)
- **단점·한계**: 생성 기록 30일 보관 · 네이버 화면 변경 시 확장 입력 영향 · 점검은 네이버 공식 점수 아님 · GPT-5 계열 모델 생성 400(미수정)
- **키·계정·주의**: 회원 본인의 OpenAI·Gemini 키를 사용합니다. 최종 발행은 회원이 직접 하며 검색 노출을 보장하지 않습니다.

### 데이터수집|기획

#### 마크다운 문서 자동화 (`markdown-studio`)
- 주소·폴더: https://markdown-studio.buylife.xyz · `markdown-studio/` · v1.22
- **차별점**: 마크다운 문서를 쓰면서 바로 완성된 모습으로 확인하고, 폴더로 정리해 여러 형식으로 내보내는 문서 작업실입니다.
- **기능**: 제목·목록·체크리스트·표·코드·링크·이미지 서식을 버튼과 단축키로 넣고, 오른쪽 미리보기로 결과를 보며 씁니다. 휴대폰에서는 편집·미리보기 탭으로 나뉩니다. / 문서와 폴더를 만들어 정리하고, 수정 이력 30개와 휴지통으로 실수를 되돌립니다. 자동 저장되며 저장에 실패하면 원고를 내려받을 수 있습니다. / .md·.txt 파일이나 폴더를 가져오고, 마크다운·HTML·PDF·Word(.docx)·폴더 구조를 유지한 ZIP으로 내보냅니다. 전체 백업과 복원도 됩니다.
- **장점**: 버튼·단축키 서식(제목·목록·표·코드·링크를 버튼과 단축키로 넣고 바로 미리 봅니다) · 폴더·이력 관리(폴더로 정리하고 수정 이력 30개와 휴지통으로 되돌립니다) · 여러 형식 내보내기(HTML·PDF·Word·폴더 구조 ZIP으로 내보냅니다) · 내 Drive 동기화(본인 Google 앱으로 내 Drive 전용 폴더와 주고받습니다)
- **사용 순서**: 1 문서 만들기 → 2 편집·미리보기 → 3 정리·되돌리기 → 4 내보내기·동기화
- **활용 용도**: 마크다운으로 기록하는 개발자·기획자(문법 몰라도 서식 적용·작성과 미리보기 동시 확인) · 문서가 많은 팀 실무자(문서 버전 되돌리기·Drive 백업으로 분실 방지) · 여러 형식으로 배포하는 분(형식별 재작업 없음·블로그·보고서에 바로 활용)
- **편의(v1.12~v1.18)**: 휴지통 비우기·항목별 영구 삭제·30일 경과 안내·탐색기 꼬리표 색 점·Drive 동기화에 고정 정보·복사 알림·예상 읽기 시간·단축키 안내 창(눌러서 서식 적용)·따라오는 목차·템플릿 미리보기·문서 고정·색깔 꼬리표(이름 붙이기·색으로 걸러 보기·백업에 포함)·최근 문서 더 보기·이름 검색·라이트/다크/자동 테마(로그인 화면 포함)·창을 닫을 때 즉시 저장
- **단점·한계**: 문서가 브라우저 저장소(IndexedDB) 기준이라 기기 간 동기화는 Drive 연결이 필요 · AI 기능 없음
- **키·계정·주의**: AI 키는 필요 없습니다. Google Drive 동기화는 회원 본인이 만든 Google Cloud 앱(OAuth Client ID)과 본인 Google 계정을 연결해 내 Drive 전용 폴더로만 주고받습니다.

#### AI 글쓰기 에디터 자동화 (`ai-writing-editor`)
- 주소·폴더: https://ai-writing-editor.buylife.xyz · `ai-writing-editor/` · v1.13
- 2026-10-21 v1.12: 「📁 내 템플릿 불러오기」 — AI Prompt 자동화 보관함(`ai_prompt_templates`)의 템플릿을 변수만 채워 요청 칸에 넣음(재사용 부품: 회원 템플릿 읽기 전용 API 패턴).
- 2026-10-21 병합 B: 페르소나 문체 자동화의 슬라이더 5·프리셋 8·페르소나 10·나만의 페르소나를 「🎚️ 문체 바꾸기」 패널로 흡수(선택 부분/글 전체, 미리보기 후 적용). 부품: `src/lib/persona/*`, `components/editor/StylePanel.tsx`.
- **차별점**: 블로그·이메일·보고서·자기소개서 등 어떤 글이든 AI 초안을 받고, 문장을 드래그해 그 자리에서 고치는 범용 AI 글쓰기 에디터입니다.
- **기능**: 형식 9종·톤·분량을 고르면 초안을 쓰고, 필요하면 인터넷 검색 결과와 출처를 반영합니다. 이미 쓴 글을 붙여 넣거나 파일로 불러와도 됩니다. / 문장을 드래그해 다시쓰기·짧게·자세하게·전문적으로·친근하게 고치거나 원하는 방향을 직접 지시하고, 표·이미지·글자 색·형광펜·정렬 같은 서식도 편집합니다. / [글 분석]으로 문법·표현·구조·명확성 제안을 분류별로 받아 하나씩 또는 한 번에 적용하고, 되돌리기 50단계·자동 저장(문서 30개)·.md·.txt 내보내기를 지원합니다.
- **장점**: 형식 9종 초안(블로그·이메일·보고서·자기소개서 등 9가지 형식으로 초안을 씁니다) · 드래그 문장 수정(문장을 드래그해 다시쓰기·짧게·전문적으로 고칩니다) · 글 전체 분석(문법·표현·구조·명확성 제안을 한 번에 적용합니다) · 서식 에디터(표·이미지·글자 색·형광펜·정렬까지 편집합니다)
- **사용 순서**: 1 형식·주제 정하기 → 2 초안 받기 → 3 드래그로 고치기 → 4 분석·저장
- **활용 용도**: 글쓰기가 막막한 직장인·학생(빈 화면에서 시작하지 않음·형식에 맞는 구성 자동) · 문장을 다듬는 시간이 아까운 분(문장 단위 빠른 교정·전체 흐름은 그대로 유지) · 완성도를 점검하고 싶은 작가(약한 부분 바로 발견·편집까지 한 화면에서)
- **단점·한계**: AI는 Gemini 하나 · 문서 30개까지 자동 저장
- **키·계정·주의**: AI 기능은 회원 본인의 Google Gemini API 키로 동작합니다. 사실·출처는 공개하기 전에 직접 확인하세요.

#### Website Scraper (`website-scraper`)
- **병합됨 → `web-crawler-saas`(웹 크롤링 자동화 「🔎 한 페이지 분석」, 2026-10-21)**: 카탈로그 숨김, 옛 주소는 안내·API 410(v1.13). 아래 카드는 병합 전 기록.
- 주소·폴더: https://website-scraper.buylife.xyz · `ghost-scraper/` · v1.15 (2026-11-12 배포 기록 — 이동 안내 화면 + API 410 전용. 운영 DB 확인 2026-11-16 WS-20261116-10 `c5bb52b99`: version v1.15 · `is_active=false` · 카테고리 백업 비공개. 실제 라이브 화면은 미확인)
- **차별점**: 웹사이트 주소만 넣으면 본문·표·이미지를 수집하고, AI로 원하는 목록을 표로 정리해 주는 웹 스크래퍼입니다.
- **기능**: 주소를 넣으면 제목·소제목(H1~H3)·본문·표·링크·이미지·메타데이터를 7가지 탭으로 나눠 보여 줍니다. / 실제 웹페이지 화면에서 원하는 영역을 마우스로 눌러 그 부분의 텍스트와 HTML만 정확하게 가져올 수 있습니다. / Gemini AI가 블로그 글 목록·상품 리스트·게시판 목록 같은 반복 구조를 순번·제목·링크·썸네일 표로 바꿔 주고, 표는 CSV로, 이미지는 ZIP으로 내려받습니다.
- **장점**: 7가지 데이터 탭(제목·소제목·본문·표·링크·이미지·메타데이터로 나눠 보여 줍니다) · 영역 직접 선택(화면에서 원하는 부분을 눌러 그 영역만 가져옵니다) · 반복 목록 표로(AI가 글·상품·게시판 목록을 순번·제목·링크 표로 정리합니다) · CSV·ZIP 저장(표는 CSV로, 이미지는 ZIP으로 한 번에 받습니다)
- **사용 순서**: 1 주소 입력 → 2 탭별 확인 → 3 AI 목록 정리 → 4 내려받기
- **활용 용도**: 웹 자료를 모으는 마케터·연구자(복사·붙여넣기 반복 없음·자료 종류별 정리) · 목록형 정보를 표로 만들 분(상품·게시글 목록 표 변환·필요한 영역만 정확히) · 자료를 파일로 보관하는 분(엑셀 분석 바로 시작·이미지 일괄 저장)
- **화면(v1.12)**: 히어로·수집 KPI 4종 · 다크 7탭(글목록·링크·AI 결과 검색) · 그림 매뉴얼(`/guide`) · 내부 주소 차단·미리보기 격리(`safeFetch`, sandbox) — 외부 페이지를 대신 가져오는 다른 프로그램에 재사용할 부품
- **단점·한계**: 로그인·수집 차단 사이트는 못 가져옴 · 자바스크립트로 그리는 사이트는 일부만 · 수집 이력 1건 · 키가 브라우저에 저장되는 구조
- **키·계정·주의**: AI 분석은 회원 본인의 Google Gemini API 키를 사용합니다. 로그인이 필요하거나 수집을 막아 둔 사이트는 가져오지 못할 수 있으니, 수집한 자료의 이용 권리는 직접 확인하세요.

#### 시네마틱 스토리보드 자동화 (`cinematic-storyboard-studio`)
- 주소·폴더: https://cinematic-storyboard-studio.buylife.xyz · `cinematic-storyboard-studio/` · v1.20
- **차별점**: 레퍼런스 이미지 한 장으로 영화 같은 9컷 스토리보드와 영상 AI에 넣을 프롬프트를 만드는 도구입니다.
- **기능**: 이미지를 올리면 AI가 구도·조명·피사체를 분석해 테마와 4단계 감정선, 키프레임 9컷을 설계하고, 9컷이 한 장에 담긴 마스터 콘택트 시트를 그려 줍니다. / 3×3 경계를 슬라이더로 맞춰 컷별 JPG를 ZIP으로 받습니다. / 영상 길이(5·8·10·15초)와 대사 언어를 고르면 Runway·Kling·Luma·Veo·Sora 같은 영상 AI용 마스터 프롬프트·장면별 프롬프트·JSON을 만들고, 프로젝트는 최대 30개 저장됩니다.
- **장점**: 이미지 분석(구도·조명·피사체로 테마와 감정선을 설계합니다) · 9컷 콘택트 시트(9컷이 한 장에 담긴 스토리보드를 그립니다) · 컷별 분리(3×3 경계를 맞춰 컷별 JPG로 받습니다) · 영상 AI 프롬프트(Runway·Kling·Veo·Sora용 프롬프트를 만듭니다)
- **사용 순서**: 1 이미지 올리기 → 2 스토리보드 → 3 컷 나누기 → 4 프롬프트
- **활용 용도**: 영상 기획자·감독(콘티 작업 시간 단축·장면 연결 미리 점검) · 영상 생성 AI를 쓰는 크리에이터(컷별 프롬프트 자동·일관된 화면 톤 유지) · 광고·뮤비 시안을 만드는 분(클라이언트 시안 제작·컷 단위 수정 용이)
- **단점·한계**: 실제 영상 생성은 외부 영상 AI에서 · 9컷 고정 구성
- **키·계정·주의**: 회원 본인의 Google Gemini API 키로 동작합니다. 실제 영상은 회원이 쓰는 영상 AI 서비스에서 만들며, 화면은 한국어와 English를 지원합니다.

#### 페르소나 문체 자동화 (`persona-style-studio`)
- **병합됨 → `ai-writing-editor`(2026-10-21, v1.09 안내·숨김)**
- 주소·폴더: https://persona-style-studio.buylife.xyz · `persona-style-studio/` · v1.10 · FREE
- **차별점**: 이미 쓴 글을 넣고 슬라이더와 캐릭터 페르소나로 문체만 원하는 느낌으로 바꿔 다시 써 주는 문체 변환 도구입니다.
- **기능**: 창의성·명확성·감정 깊이·길이·전문성 5개 슬라이더나 8종 프리셋으로 문체의 맛을 조절하면, AI가 그 설정대로 글을 다시 씁니다. / 기사단장·해커·탐정·편집장 같은 기본 페르소나 10명 중에서 고르거나, 이름과 역할만 넣어 AI가 말투·성격을 채운 나만의 페르소나를 만듭니다. / 만든 페르소나와 초안은 내 계정에 저장되어 다시 쓸 수 있고, 화면은 한국어와 English를 지원합니다.
- **장점**: 5개 문체 슬라이더(창의성·명확성·감정·길이·전문성을 조절합니다) · 페르소나 10명(기사단장·해커·탐정 같은 캐릭터 말투로 바꿉니다) · 나만의 페르소나(이름과 역할만 넣으면 AI가 상세 설정을 만듭니다) · 계정 저장(페르소나와 초안을 계정에 저장합니다)
- **사용 순서**: 1 글 넣기 → 2 문체 조절 → 3 페르소나 선택 → 4 다시 쓰기·저장
- **활용 용도**: 글 분위기를 바꾸고 싶은 작가·마케터(원하는 톤으로 미세 조정·같은 글 여러 버전) · 캐릭터 말투가 필요한 SNS 운영자(계정 캐릭터 일관성·재미있는 콘텐츠 연출) · 자기만의 문체를 반복 쓰는 분(브랜드 보이스 유지·매번 설정할 필요 없음)
- **단점·한계**: 문체만 바꾸고 사실 확인은 하지 않음 · Gemini 하나
- **키·계정·주의**: 회원 본인의 Google Gemini API 키로 동작합니다. 바뀐 글의 사실관계는 원문과 같은지 직접 확인하세요.

#### AI 랜딩페이지 기획 자동화 (`landing-architect`)
- 주소·폴더: https://landing-architect.buylife.xyz · `landing-architect/` · v1.16
- **2026-10-21 v1.13**: UI Canvas로 보낼 때 회원 본인 Unsplash·Pexels·Pixabay 키가 있으면 키워드에 맞는 실제 사진을 넣음.
- **2026-10-21 v1.12**: UI Canvas로 보낼 때 서브 페이지(각각 별도 프로젝트)와 이미지 에셋(임시 사진)도 함께 배치.
- **2026-10-21 v1.11**: 기획안을 [🧩 UI Canvas로 보내 다듬기]로 UI Canvas 새 프로젝트에 배치(AI 없이, 회원 본인 공용 표 행). 재사용 부품: 다른 프로그램 → UI Canvas 프로젝트 만들기 패턴 `landing-architect/src/app/api/canvas-export/route.ts`.
- **차별점**: 주제·타겟·목표 세 가지만 넣으면 랜딩페이지 기획안부터 바로 열어 보는 HTML 프로토타입까지 만들어 주는 기획 도구입니다.
- **기능**: AI가 페이지 구조(6개 섹션)·콘텐츠 전략·디자인 시스템·이미지 구성을 담은 기획안을 만들고, 20가지 주제 프리셋과 5가지 레이아웃 중에서 고르며 섹션별로 고치거나 다시 만듭니다. / 기획안으로 단일 HTML 프로토타입을 만들어 바로 미리 보고, 이미지는 LoremFlickr·Unsplash·Pexels·Pixabay 중에서 골라 채웁니다. / 프로젝트를 저장해 다시 열어 고칠 수 있고, 완성본은 HTML로 내보냅니다.
- **장점**: 6섹션 기획안(구조·콘텐츠 전략·디자인 시스템을 담은 기획안을 만듭니다) · 프리셋·레이아웃(20가지 주제 프리셋과 5가지 레이아웃을 고릅니다) · HTML 프로토타입(바로 열어 보는 단일 HTML을 만듭니다) · 이미지 채우기(무료 이미지 사이트에서 골라 채웁니다)
- **사용 순서**: 1 주제·타겟·목표 → 2 기획안 확인 → 3 HTML 생성 → 4 저장·내보내기
- **활용 용도**: 새 상품·서비스를 알리는 창업자(기획서 작성 시간 단축·설득 구조 자동 설계) · 결과물을 바로 보고 싶은 기획자(개발 전 화면 검증·팀과 빠른 공유) · 디자인 시안이 필요한 마케터(외주 전 방향 정리·여러 안 비교)
- **단점·한계**: HTML 한 파일 프로토타입이라 실제 운영 사이트 기능(폼 전송 등)은 없음
- **키·계정·주의**: AI 기능은 회원 본인의 Google Gemini API 키로 동작하고, Unsplash·Pexels·Pixabay 이미지는 본인 키를 등록했을 때 씁니다. 실제 서비스 페이지로 쓰기 전 문구와 이미지 권리를 확인하세요.

#### UI Canvas 자동화 (`ui-canvas`)
- 주소·폴더: https://ui-canvas.buylife.xyz · `ui-canvas/` · v1.15
- **2026-10-21 v1.13**: 저장한 AI 컴포넌트를 캔버스에 놓으면 코드 내보내기 때 그 자리에 import된다.
- **2026-10-21 v1.12**: 코드 내보내기 「반응형(flex)」 선택 추가 — 휴대폰은 세로로 쌓이고 넓은 화면은 캔버스 크기.
- **2026-10-21 병합 D**: 「🧩 컴포넌트 갤러리」(12종 컴포넌트·10종 데모·TSX 코드·AI 컴포넌트 생성) + 편집기 [</> 코드]로 캔버스 → React + Tailwind TSX 내보내기 + AI 컴포넌트를 프로젝트에 보관(재사용 부품: `src/lib/canvas/codegen.ts`, Tailwind 화면 격리 `app/(workspace)/gallery/gallery.css`).
- **차별점**: UI 화면을 드래그로 설계하고, 스크린샷에서 화면 구조를 복원해 주는 웹 디자인 캔버스입니다.
- **기능**: 버튼·입력·탭·차트 등 24종 컴포넌트를 캔버스에 끌어다 놓고, 속성·프리셋·레이어·그룹으로 화면을 구성합니다. / UI 스크린샷을 올리면 AI가 컴포넌트 구조와 디자인 명세를 만들어 주어, 참고 화면을 빠르게 다시 그릴 수 있습니다. / 완성한 화면은 PNG 이미지와 컴포넌트·명세 JSON으로 내보내고, 프로젝트는 계정별로 자동 저장됩니다.
- **장점**: 드래그 설계(24종 컴포넌트를 끌어다 놓고 속성·레이어·그룹으로 화면을 만듭니다) · 스크린샷 복원(UI 캡처를 올리면 AI가 컴포넌트 구조와 명세를 만들어 줍니다) · PNG·JSON 내보내기(완성 화면을 이미지와 명세 JSON으로 내보냅니다) · 계정별 자동 저장(프로젝트가 계정에 자동 저장되어 이어서 작업합니다)
- **사용 순서**: 1 새 프로젝트 → 2 컴포넌트 배치 → 3 AI 복원(선택) → 4 내보내기
- **활용 용도**: 화면을 설계하는 기획자(디자인 툴 없이 와이어프레임·팀 공유 PNG 저장) · 기존 화면을 개선하는 분(경쟁사 화면 분석·리뉴얼 시안 시작점) · 개발과 연결하는 실무자(개발 자료로 재사용·작업 분실 방지)
- **단점·한계**: AI 복원 결과는 참고용 구조라 세부 디자인은 직접 보정 필요 · 코드(HTML/React) 내보내기는 없음
- **키·계정·주의**: AI 기능은 회원 본인의 Google Gemini API 키로 동작합니다. 키가 없어도 편집·저장·내보내기는 모두 쓸 수 있습니다.

#### 웹 크롤링 자동화 (`web-crawler-saas`)
- **2026-10-21 v1.09**: 「🔎 한 페이지 분석」(옛 Website Scraper 병합 — 7탭 해부·화면 영역 선택·반복 목록 AI 표(서버에서 본인 키, 4개 공급자)·CSV·이미지 ZIP), 30일 자동 삭제 첫 배포.
- 주소·폴더: https://web-crawler-saas.buylife.xyz · `web-crawler/` (웹앱 `web-crawler/webapp`) · v1.10 · 디자인 스마트 매트릭스(다크) · 📖 `/guide` · 휴대폰 ☰ · 생성 데이터 30일 자동 삭제
- **차별점**: 주소와 모으고 싶은 항목만 알려 주면, AI가 사이트 구조를 스스로 파악해 데이터를 엑셀로 정리해 주는 웹 크롤링 프로그램입니다.
- **기능**: 상품명·가격·평점 같은 원하는 항목을 적으면 AI가 페이지 구조를 살펴 그 항목이 있는 위치를 자동으로 찾아냅니다. / 같은 사이트는 이전에 파악한 구조를 재사용해 빠르고 비용이 적게 들고, 수집이 끝나면 결과를 엑셀 파일로 바로 내려받습니다. / robots.txt에서 막은 곳은 수집하지 않고, 자동 접근 차단(CAPTCHA·방화벽)이 감지되면 멈춘 뒤 계속할지 회원이 직접 정하게 합니다.
- **장점**: 항목 위치 자동 탐색(원하는 항목이 있는 곳을 AI가 찾습니다) · 구조 재사용(같은 사이트는 파악한 구조를 다시 씁니다) · 규칙 준수(robots.txt를 지키고 차단 시 멈춰 묻습니다) · 엑셀 정리(결과를 엑셀 파일로 받습니다)
- **사용 순서**: 1 주소·항목 입력 → 2 구조 분석 → 3 수집 → 4 엑셀 받기
- **활용 용도**: 코딩 없이 데이터를 모을 분(크롤러 개발 불필요·엑셀로 바로 정리) · 같은 사이트를 반복 수집하는 실무자(정기 수집 간편화·설정 반복 없음) · 수집 규칙을 지켜야 하는 기업(무리한 수집 방지·안정적 운영)
- **단점·한계**: 사이트 약관·차단 정책에 따라 수집 불가 · 동적 사이트는 정확도가 떨어질 수 있음 · 도메인 구조 캐시가 회원 공용(최상위 규칙 검토 필요, `web-crawler/IMPROVEMENTS.md` #8)
- **키·계정·주의**: OpenAI·Anthropic·Gemini·Perplexity 중 회원 본인의 AI 키로 구조를 분석합니다. 수집한 데이터의 이용 권리와 사이트 약관은 직접 확인하세요.

#### AI Prompt 자동화 (`ai-prompt-studio`)
- **현재 운영 v1.10(2026-10-25)**: 챗봇과 공용인 G1 공급자/키 안내 함께 배포 Ready·DB버전 일치. 운영 Edge Naver 회원·키 모달·공급자/모델 준비 화면 확인, 새 공급자 실호출은 키 등록 뒤. 설계/자동 채우기는 기존 Gemini. [인수인계](../ai-prompt-studio/docs/IMPROVEMENT_HANDOFF_20261024_G1.md#2026-10-25-운영-v110-배포-완료).
- 주소·폴더: https://ai-prompt.buylife.xyz · `ai-prompt-studio/` · v1.11 · FREE
- **2026-10-21 v1.08**: 결과를 템플릿으로 저장할 때 AI가 바뀌는 부분을 찾아 {{변수}}로 바꾸자고 제안(골라서 적용, 본문은 그대로).
- **2026-10-21 병합 C**: 「📁 내 템플릿 보관함」 추가 — 설계한 프롬프트를 템플릿으로 저장, 카테고리·검색·`{{변수}}` 자동 인식·AI 변수 채우기·바로 실행·.md 받기·백업 파일, 회원 계정(DB)에 저장돼 기기를 바꿔도 유지됩니다.
- **차별점**: 거친 아이디어 한 줄을 ChatGPT·Claude·Gemini에 바로 붙여 넣는 완성형 프롬프트로 설계해 주는 프롬프트 엔지니어링 스튜디오입니다.
- **기능**: 빠른 만들기에서는 역질문으로 필요한 내용 끌어내기, 페르소나 자동 부여, 비판적 개선을 원클릭으로 적용합니다. / RTSC 마스터, 비즈니스 프레임워크(CO-STAR·RTF·RICE·PREP·SWOT·PAS), 바로 실행형 아키텍트, XML 구조화, 단계별 논리 추론 등 5가지 전문 모드를 고릅니다. / 목표·역할(추천 5가지)·작업문·출력 형식·제약 조건을 단계마다 AI가 제안하고, 결과가 아쉬우면 추가 요구와 어조를 반영해 다시 씁니다.
- **장점**: 빠른 만들기(역질문·페르소나·비판적 개선을 원클릭 적용합니다) · 5가지 전문 모드(RTSC·비즈니스 프레임워크·XML 등을 고릅니다) · 단계별 제안(목표·역할·출력 형식을 AI가 제안합니다) · 다시 쓰기(추가 요구와 어조를 반영해 고칩니다)
- **사용 순서**: 1 아이디어 입력 → 2 모드 선택 → 3 단계별 설계 → 4 완성·저장(내 템플릿으로 저장해 변수만 바꿔 재실행)
- **활용 용도**: AI 답변 품질을 높이고 싶은 분(원하는 답을 한 번에·프롬프트 학습 부담 감소) · 업무용 프롬프트를 다듬는 실무자(업무별 맞춤 설계·결과 품질 안정) · 기존 프롬프트를 개선할 분(애매한 지시 개선·재사용 가능한 문장)
- **단점·한계**: 실행은 템플릿 보관함에서 Gemini로만(다른 AI는 복사해서 사용) · 팀 공유 없음
- **키·계정·주의**: 회원 본인의 Google Gemini API 키로 동작합니다. 만든 프롬프트는 각 AI 서비스에 직접 붙여 넣어 사용합니다.

#### AI 프롬프트 템플릿 자동화 (`prompt-template-studio`)
- **병합됨 → `ai-prompt-studio`(2026-10-21, 병합 C)**: 기능은 AI Prompt 「📁 내 템플릿 보관함」으로 옮겼고, 이 주소는 안내·「AI Prompt로 옮기기」만 남김(카탈로그 숨김). 아래는 병합 전 기록입니다.
- 주소·폴더: https://prompt-template.buylife.xyz · `prompt-template-studio/` · v1.07
- **차별점**: 자주 쓰는 프롬프트를 템플릿으로 보관하고, 바뀌는 부분만 변수로 채워 바로 실행하는 나만의 프롬프트 보관함입니다.
- **기능**: Writing·Coding·Business·Marketing·Personal 같은 카테고리(직접 추가 가능)로 정리하고 실시간으로 검색합니다. / 본문에 {{변수명}}처럼 적으면 변수를 자동으로 찾아 태그로 보여 주고, 새 템플릿을 만들 때는 AI가 제목·설명·본문과 변수 배치를 제안합니다. / 실행할 때 변수 입력칸을 AI가 상황에 맞는 예시로 채워 주고, 바로 실행해 마크다운 결과를 만들어 원클릭 복사나 .md 파일로 받습니다. 보관함은 백업·동기화할 수 있습니다.
- **장점**: 카테고리 보관함(템플릿을 분류하고 바로 검색합니다) · {{변수}} 자동 인식(바뀌는 부분을 변수로 표시합니다) · AI 자동 채우기(변수 칸을 예시로 채워 바로 실행합니다) · 백업·동기화(보관함을 백업합니다)
- **사용 순서**: 1 템플릿 만들기 → 2 변수 지정 → 3 실행 → 4 결과 저장
- **활용 용도**: 자주 쓰는 프롬프트가 많은 분(찾는 시간 절약·팀 공유 기반) · 반복 작업을 템플릿화할 분(빈칸만 바꿔 재사용·작업 표준화) · 자료를 잃기 싫은 분(기기 바꿔도 유지·분실 걱정 없음)
- **단점·한계**: 실행 모델이 Gemini 하나 · 팀 공유 없음
- **키·계정·주의**: 회원 본인의 Google Gemini API 키로 동작합니다.

#### AI 슬라이드 자동화 (`ai-slide-builder`)
- 주소·폴더: https://ai-slide-builder.buylife.xyz · `ai-slide-builder/` · v1.13
- **차별점**: 회의록·기획서 같은 실무 문서를 올리면 전문 프레젠테이션을 자동으로 구성해 PPTX로 내려받는 슬라이드 도구입니다.
- **기능**: PDF·DOCX·XLSX·TXT 문서를 올리면 내용을 읽어 슬라이드별 핵심 지표와 전략을 자동으로 정리합니다. / 22개 전문 슬라이드 형식과 3가지 기획 프레임워크(표준·확장판·경영진 보고 형식)로 IR 피치덱·사업계획서·경영진 보고서를 만들고, 슬라이드를 카드로 하나씩 고칩니다. / 16:9 슬라이드쇼로 미리 보고, 브라우저에서 바로 16:9 와이드 PPTX 파일로 내려받아 파워포인트에서 이어서 편집합니다.
- **장점**: 문서로 자동 구성(PDF·DOCX·XLSX·TXT를 읽어 슬라이드를 짭니다) · 22개 슬라이드 형식(지표·전략·비교 등 전문 형식을 씁니다) · 3가지 프레임워크(표준·확장판·경영진 보고 형식을 고릅니다) · PPTX 내려받기(16:9 와이드 PPTX로 받습니다)
- **사용 순서**: 1 문서 올리기 → 2 프레임워크 → 3 카드 편집 → 4 미리보기·저장
- **활용 용도**: 투자 유치를 준비하는 창업자(피치덱 초안 빠르게·파워포인트로 바로 수정) · 사업계획서를 쓰는 실무자(검증된 구성·논리 흐름 정리) · 발표 자료가 급한 분(자료 제작 시간 단축·깔끔한 레이아웃)
- **단점·한계**: PPTX 디자인은 정해진 형식 위주 · 이미지 생성 없음
- **키·계정·주의**: 모든 기능은 회원 본인의 Google Gemini API 키로 동작합니다. 수치와 사실은 원본 문서와 맞는지 확인한 뒤 발표에 쓰세요.

#### AI 웹 UI 제작 자동화 (`ai-web-ui`)
- **병합됨 → `ui-canvas`(2026-10-21, 병합 D)**: 기능은 UI Canvas 「🧩 컴포넌트 갤러리」로 옮겼고, 이 주소는 이전 안내만 남김(카탈로그 숨김). 아래는 병합 전 기록입니다.
- 주소·폴더: https://ai-web-ui.buylife.xyz · `react-ui-showcase/` · v1.07
- **차별점**: React·Tailwind UI 컴포넌트를 직접 눌러 보고 코드를 복사하며, 한 줄 요청으로 AI가 새 컴포넌트까지 만들어 주는 프론트엔드 스튜디오입니다.
- **기능**: 버튼·입력·모달·탭·선택·체크·토글·슬라이더·알림·툴팁 등 12가지 필수 컴포넌트의 변형·크기·상태(활성·비활성·로딩)를 한눈에 비교하고 직접 눌러 봅니다. / 뉴스레터 폼 검사, 쇼핑 상세 탭 전환, 미디어 플레이어 볼륨, 비동기 로더 등 10가지 실제 같은 인터랙션 데모를 체험합니다. / 외부 라이브러리 없이 단일 파일로 쓰는 TSX 코드를 구문 강조 화면에서 원클릭으로 복사하고, 「어두운 테마의 매출 통계 카드」처럼 요청하면 AI가 새 TSX 코드를 만들어 줍니다.
- **장점**: 12가지 컴포넌트(변형·크기·상태를 비교하고 눌러 봅니다) · 10가지 데모(실제 같은 인터랙션을 체험합니다) · TSX 코드 복사(단일 파일 코드를 원클릭 복사합니다) · AI 컴포넌트 생성(한 줄 요청으로 새 컴포넌트를 만듭니다)
- **사용 순서**: 1 컴포넌트 둘러보기 → 2 데모 체험 → 3 코드 복사 → 4 AI 생성
- **활용 용도**: 웹 화면을 만드는 개발자(바로 쓰는 코드·개발 시간 단축) · UI를 비교해 보는 기획자(눈으로 보고 결정·팀 의견 통일) · 새 컴포넌트가 필요한 분(맞춤 UI 생성·반복 작업 감소)
- **단점·한계**: React·Tailwind 코드 위주 · 생성 코드는 직접 검증 필요
- **키·계정·주의**: AI 생성 기능은 회원 본인의 Gemini API 키로 동작합니다. 만든 코드는 내 프로젝트에 넣기 전에 동작을 확인하세요.

### 마케팅(홍보)

#### 대량 메일발송 자동화(Step Mail) (`stepmail`)
- 주소·폴더: https://stepmail.buylife.xyz · `stepmail/` · v1.30
- **차별점**: 잠재고객 목록에 AI가 쓴 이메일을 원하는 시간·수량으로 차수별 예약 발송하는 스텝 메일 자동화입니다.
- **기능**: 엑셀로 고객 목록을 올리면 이메일 기준으로 등록·갱신되고, 몇 차까지 보냈는지 자동으로 기록합니다. 구매 완료·수신거부 고객은 발송에서 빠집니다. / 구글·네이버·다음 등 내 메일 계정을 여러 개 등록해 테스트 발송으로 확인하고, 발송할 때 계정을 번갈아 씁니다. / 주제·키워드·추천 링크를 넣으면 AI가 제목·본문 초안과 어울리는 이미지를 만들고, 검토·수정한 초안을 몇 차 대상에게 하루 몇 통씩·몇 시에·한 번/매일/매주 보낼지 예약합니다.
- **장점**: 엑셀 고객 관리(목록을 올리면 이메일 기준으로 등록·갱신하고 차수를 기록합니다) · 여러 메일 계정(내 메일 계정을 번갈아 써서 보냅니다) · AI 메일 초안(주제·링크로 제목·본문과 이미지를 만듭니다) · 차수별 예약(몇 차 대상에게 하루 몇 통·몇 시에 보낼지 예약합니다)
- **최근 추가 (지도 보완 2026-10-23 3차)**: 이미지 호출·모델 목록을 공용 기준 코드로·시간 초과 자동 재시도 중단(이중 과금 방지)(v1.12~v1.16) · 디자인 리뉴얼·가이드북(v1.20) · 캠페인 예약 발송 실행 방식 선택(기본 Vercel / 본인 cron-job.org)·중복 발송 방지·이용 권한 확인(v1.21~v1.22) · 일시정지 안전 처리(v1.23·v1.25) · 좁은 칸 버튼 줄바꿈 수정·📱 문자(SMS·LMS) 차수 발송(v1.27) · 💬 카카오 브랜드 메시지 선택지(본인 카카오 채널 등록 시, v1.28) — 근거 `stepmail/AGENTS.md`
- **사용 순서**: 1 고객 올리기 → 2 메일 계정 등록 → 3 초안 작성 → 4 캠페인 예약
- **활용 용도**: 고객에게 순차 메일을 보내는 사업자(육성 메일 자동화·발송 일정 관리) · 발송량이 많은 마케터(계정당 발송 한도 분산·본인 메일 계정 사용) · 메일 문구가 어려운 분(작성 시간 단축·차수별 문구 구성)
- **2026-10-23 v1.27**: 📱 문자(SMS·LMS) 차수 발송 — 캠페인 채널 이메일·문자·둘 다, 회원 본인 SOLAPI, 「(광고)」·수신거부 자동, 엑셀 전화번호 열.
- **단점·한계**: 메일 서비스 하루 발송 한도에 묶임 · 수신 동의 관리는 회원 책임 · 카카오 알림톡·브랜드 메시지 미지원(문자만)
- **키·계정·주의**: 회원 본인의 메일 계정(앱 비밀번호)과 AI API 키를 사용합니다. 수신 동의한 사람에게만 보내야 하며, 메일 서비스의 하루 발송 한도를 따릅니다.

#### 키워드·경쟁사 분석 자동화 (`competitor-analysis`)
- 주소·폴더: https://competitor-analysis.buylife.xyz · `competitor-analysis/` · v1.14 · FREE (스마트 매트릭스 스타일)
- **2026-10-23 마케팅 병합 A(v1.08)**: 롱테일 키워드분석을 「🌱 키워드 확장」(1단계)으로 합침 — 씨드 키워드 → 연관 키워드·관련도 점수 → 롱테일 확장 → 블로그 작업 지시문·CSV·텔레그램 알림(롱테일 때 연결한 봇 이어 씀). 메뉴 흐름 1 키워드 확장 → 2 경쟁사 분석 → 3 분석 결과. 같은 날 회원별 회사 조사 표(`competitor_company_profiles`)·30일 자동 삭제(경쟁사 매시 07분·롱테일 매시 09분) 운영 적용. 분석 `docs/analysis-marketing-consolidation-20261023/REPORT.md`.
- **화면(v1.07)**: 대시보드(지표·키 4종 상태·최근 분석) · 키워드/결과 목록 검색·필터·표/카드 · 결과 상세 유형별 표 + 리포트 복사 · 내 경쟁사 노출 횟수 표 · 그림 매뉴얼(`/guide`)
- **차별점**: 키워드 하나로 구글 검색 상위의 경쟁사를 찾아내고, 그들의 강점과 내가 공략할 콘텐츠 기회를 리포트로 정리하는 경쟁사 분석 도구입니다.
- **기능**: 구글 검색 결과를 자연 검색·광고·사람들이 묻는 질문(PAA)·지역 결과로 나눠 보여 줍니다. 광고는 돈을 써서 경쟁하는 곳, 질문은 아직 다뤄지지 않은 콘텐츠 기회입니다. / 검색에 나온 사이트마다 어떤 회사인지 AI가 조사해 정리하고, 같은 사이트는 저장된 정보를 재사용해 비용을 아끼며, 내 경쟁사로 표시해 계속 지켜봅니다. / AI가 경쟁사의 강점·차별점(USP)·내가 쓸 콘텐츠 아이디어를 담은 리포트를 만들고, 보기 좋은 HTML 리포트로 바꿔 줍니다.
- **장점**: 검색 결과 4분류(자연 검색·광고·질문·지역 결과로 나눕니다) · 회사 자동 조사(등장한 사이트가 어떤 회사인지 정리합니다) · 내 경쟁사 관리(경쟁사로 표시해 계속 지켜봅니다) · 전략 리포트(강점·USP·콘텐츠 아이디어를 HTML 리포트로 만듭니다)
- **사용 순서**: 1 키 등록 → 2 키워드 입력 → 3 결과·회사 보기 → 4 리포트
- **활용 용도**: 경쟁사를 파악해야 하는 마케터(경쟁 구도 한눈에·조사 시간 단축) · 보고서가 필요한 기획자(회의 자료 바로 활용·빈틈 시장 발견) · 경쟁사를 꾸준히 지켜볼 분(지속 모니터링·대응 전략 수립)
- **단점·한계**: SerpApi 유료 키 필요 · 경쟁사 분석의 질문·지역 결과는 구글만 · 키워드 확장은 OpenAI만(경쟁사 분석도 OpenAI 필수라 키 추가 없음)
- **키·계정·주의**: 회원 본인의 SerpApi 키와 AI 키(OpenAI·Perplexity 등)를 사용합니다. 검색 결과는 조회 시점·지역에 따라 달라집니다.

#### 롱테일 키워드분석 자동화 (`longtail-keyword-expander`)
- **병합됨 → `competitor-analysis`(2026-10-23)**: 기능 전체가 키워드·경쟁사 분석 자동화 「🌱 키워드 확장」으로 들어감. 옛 주소는 이동 안내 화면(v1.11), 카탈로그 숨김, 같은 표를 새 앱이 읽음. 아래 카드는 병합 전 기록.
- 주소·폴더: https://longtail-keyword-expander.buylife.xyz · `longtail-keyword-expander/` · v1.11 (스마트 매트릭스 스타일 — v1.06 운영 검수 완료)
- **차별점**: 키워드 하나에서 연관 키워드와 롱테일 키워드를 단계적으로 넓히고, 이번에 쓸 글을 작업 지시문으로 정리해 주는 키워드 기획 도구입니다.
- **기능**: 키워드를 넣고 네이버 또는 구글을 고르면 검색 결과를 분석합니다. 네이버는 자연검색·연관검색어·뉴스·쇼핑·동영상·인플루언서를, 구글은 자연검색·사람들이 묻는 질문·연관검색어를 봅니다. / AI가 연관 키워드를 고르고 관련도 점수를 매긴 뒤, 그 아래로 롱테일 키워드를 다시 확장합니다. 키워드마다 따로 저장되어 섞이지 않습니다. / 전체를 종합해 블로그 담당자에게 바로 전달할 「이번에 무엇을 써야 하는지」 작업 지시문을 만들어 줍니다.
- **장점**: 네이버·구글 분석(검색 결과의 연관검색어·질문·뉴스·쇼핑을 봅니다) · 계층 확장(연관 키워드 아래로 롱테일 키워드를 넓힙니다) · 관련도 점수(키워드마다 관련도를 매겨 우선순위를 정합니다) · 작업 지시문(블로그 담당자에게 줄 작성 지시문을 만듭니다)
- **사용 순서**: 1 키 등록 → 2 키워드·검색 엔진 → 3 확장 보기 → 4 지시문 받기
- **화면(v1.06)**: 대시보드(지표 4종·키 연결 상태·최근 결과) · 검색·필터·표/카드 전환 목록 · 결과 상세의 관련도 막대 매트릭스와 「지시문 복사」「롱테일 전체 복사」·CSV 내려받기(v1.07) · 그림 매뉴얼(`/guide`) — 재사용 부품: `PageHero`·`KpiCard`·`SeedMatrix`/`RunMatrix`·`CopyButton`
- **활용 용도**: 롱테일 키워드를 찾는 블로거(경쟁 낮은 키워드 발굴·글감 대량 확보) · 주제 연관성을 따지는 SEO 담당자(엉뚱한 키워드 제외·주제 집중 전략) · 작성자에게 일을 맡기는 팀장(업무 지시 간편화·외주 품질 관리)
- **단점·한계**: SerpApi 유료 키 필요 · OpenAI 하나만 지원
- **키·계정·주의**: 회원 본인의 SerpApi 키와 OpenAI 키를 사용합니다. 검색 결과는 조회 시점에 따라 달라지고, 상위 노출을 보장하지 않습니다.

#### 예약(취소)방지 리마인드 자동화 (`booking-reminder`)
- 주소·폴더: https://booking-reminder.buylife.xyz · `booking-reminder/` · v1.29
- **차별점**: 예약일시를 기준으로 안내·확인·리뷰 요청 메시지를 자동으로 보내 노쇼를 줄이는 예약 리마인드 자동화입니다.
- **기능**: 병원·미용실·학원·스튜디오처럼 예약으로 운영되는 곳에서 고객명·연락처·예약일시를 하나씩 등록하거나, 엑셀 파일로 한 번에 올립니다(미리보기로 확인 후 등록, 지난 예약·중복 예약은 건너뜁니다). / 「하루 전 안내 → 당일 확인 → 방문 후 리뷰 요청」처럼 예약 몇 시간 전·후에 보낼지 규칙을 여러 개 만들면, 15분마다 조건에 맞는 예약을 찾아 자동으로 보냅니다. 자동 실행은 기본 방식 또는 회원 본인 cron-job.org 중에서 고르고, 일시정지·재개할 수 있습니다. / 이메일·문자(SMS)·카카오 알림톡·친구톡 중 원하는 채널로 보내고, 원하면 운영자 본인 텔레그램으로도 예약 알림을 받습니다.
- **장점**: 예약 기준 규칙(몇 시간 전·후에 보낼지 규칙을 여러 개 만듭니다) · 엑셀 일괄 등록(예약 최대 500건을 미리보기 후 한 번에 올립니다) · 15분마다 자동(조건에 맞는 예약을 찾아 자동 발송하고, 같은 리마인드는 한 번만 보냅니다) · 4가지 채널(이메일·문자·알림톡·친구톡으로 보냅니다) · 텔레그램 알림(운영자에게도 예약 알림을 보냅니다)
- **사용 순서**: 1 발송 계정 연결 → 2 예약 등록(직접 입력·엑셀) → 3 규칙 만들기 → 4 자동 발송
- **활용 용도**: 노쇼가 고민인 매장·병원(예약 부도 감소·수동 연락 불필요) · 고객 연락 채널이 다양한 곳(고객별 채널 대응·도달률 향상) · 발송 결과를 챙기는 운영자(발송 누락 즉시 확인·운영 상황 파악)
- **2026-10-20 v1.21~v1.25**: ⏰ 자동 발송 실행 방식 회원 선택(기본 / 본인 cron-job.org, 일시정지·재개), 발송 전 선점으로 중복 발송 방지, 이용 권한 확인 추가.
- **2026-10-23 v1.28**: 📥 예약 엑셀 일괄 등록(미리보기→등록, 지난·중복 예약 건너뜀) + 예약 시각 한국 시간 저장(서버 UTC 9시간 어긋남 수정).
- **단점·한계**: SOLAPI 계정·발신번호 준비 필요 · 외부 예약 시스템(네이버 예약 등) 연동 없음(엑셀 일괄 등록은 가능) · 등록한 예약 일괄 삭제 미구현
- **키·계정·주의**: 회원 본인의 이메일 계정과 문자·카카오 발송 계정(SOLAPI)을 연결해 사용합니다. 발송 요금은 본인 SOLAPI 계정에 청구되며, 고객의 수신 동의를 받아야 합니다.

### 멀티미디어

#### 뮤직 플레이어 자동화 (`music-player`)
- 주소·폴더: https://music-player.buylife.xyz · `music-player/` · v1.10 · FREE
- **차별점**: 내 컴퓨터의 음악 파일을 끌어다 놓고, 화려한 시각화와 이퀄라이저로 즐기는 브라우저 뮤직 플레이어입니다.
- **기능**: mp3·m4a·wav·flac·ogg 같은 음악 파일이나 폴더를 끌어다 놓으면 바로 재생되고, 곡 태그와 앨범 커버도 보여 줍니다. / 검색·정렬·셔플·반복·재생 속도 조절로 재생목록을 다룹니다. / 5가지 음악 시각화와 8밴드 이퀄라이저를 쓰고, 마음에 드는 설정은 내 프리셋으로 저장합니다. 재생목록과 설정은 다시 접속해도 그대로 복원됩니다.
- **장점**: 끌어다 놓아 재생(음악 파일이나 폴더를 끌어다 놓으면 바로 재생됩니다) · 시각화 5종(음악에 맞춰 움직이는 5가지 시각화를 고릅니다) · 8밴드 이퀄라이저(소리를 조절하고 내 프리셋으로 저장합니다) · 자동 복원(재생목록과 설정이 다시 접속해도 그대로 남습니다)
- **사용 순서**: 1 음악 넣기 → 2 목록 정리 → 3 시각화·EQ → 4 프리셋 저장
- **활용 용도**: 내 음악 파일을 즐기는 분(앱 설치·가입 절차 없음·파일이 서버로 올라가지 않음) · 분위기 있는 화면이 필요한 분(음악에 반응하는 화면 연출·공간에 맞는 소리 조절) · 직접 만든 곡을 들어 보는 창작자(믹스 결과 빠른 확인·다시 열어도 이어 듣기)
- **단점·한계**: AI·클라우드 기능 없음 · 기기마다 음악을 다시 불러와야 함
- **키·계정·주의**: API 키가 필요 없습니다. 음악 파일은 서버로 올라가지 않고 이 브라우저에만 보관되므로, 다른 기기에서는 다시 불러와야 합니다.

#### AI 리버스 프롬프트 자동화 (`reverse-prompt`)
- **2026-10-21 v1.11**: 이미지 결과 「🎨 스타일 정밀 분석으로 보내기」 ↔ 이미지 스타일 분석기(v1.25) 「🔁 다른 도구 문법으로 바꾸기」 양방향 연결(두 프로그램 독립 유지 — 넓은 변환 vs 깊은 스타일 분석, 이미지 카테고리 분석 §7 A안), 30일 자동 삭제 cron.
- 주소·폴더: https://reverse-prompt.buylife.xyz · `reverse-prompt/` · v1.15
- **차별점**: 마음에 드는 이미지·영상·음악 파일 하나로, 다른 생성 AI에 넣을 프롬프트를 거꾸로 만들어 주는 리버스 프롬프트 도구입니다.
- **기능**: 파일을 올리면 AI가 조명·구도·카메라 움직임·악기 구성 등을 전문가 관점으로 분해합니다. / Midjourney·DALL·E·Flux·Sora·Veo·Runway·Kling·Suno·Udio 같은 대상 도구에 맞춘 영어 프롬프트와 구조화된 JSON을 만들고, 길이·언어·추가 지시를 고를 수 있습니다. / 결과 문구를 고치거나 명령어를 재조합하고 같은 파일을 다시 분석하며, 분석 기록은 최대 100건 저장해 JSON·Markdown으로 내보냅니다.
- **장점**: 전문가식 분해(조명·구도·카메라 움직임·악기 구성을 나눠 분석합니다) · 도구별 맞춤 프롬프트(Midjourney·Sora·Veo·Suno 등 대상 도구에 맞춰 만듭니다) · 구조화 JSON(프롬프트와 함께 구조화된 JSON을 제공합니다) · 1시간 내 삭제(올린 파일은 비공개 임시 저장소에서 1시간 안에 지웁니다)
- **사용 순서**: 1 파일 올리기 → 2 대상 도구 선택 → 3 분석 결과 보기 → 4 다듬기·저장
- **활용 용도**: 마음에 드는 작품을 재현하고 싶은 분(레퍼런스를 프롬프트로·세 가지 매체 모두 지원) · 여러 생성 AI를 쓰는 크리에이터(도구별 문법 자동 맞춤·자동화에 JSON 활용) · 업로드 파일이 걱정되는 분(자료 보관 걱정 감소·가볍게 분석만)
- **단점·한계**: 결과 품질이 원본 파일 품질에 좌우 · 영상·오디오는 길이 제한
- **키·계정·주의**: 회원 본인의 Google Gemini API 키로 동작합니다. 올린 파일은 비공개 임시 저장소에서 1시간 안에 삭제되며, 권리가 있는 파일만 사용하세요.

#### 무한루프 영상자동화 (`infinite-loop-video`)
- 주소·폴더: https://infinite-loop-video.buylife.xyz · `infinite-loop-video/` · v1.11 · 디자인 크리에이티브 아틀리에(네온 루프 시네마 다크) · 📖 `/guide` 시각화
- **차별점**: 영상에서 시작과 끝이 가장 닮은 구간을 찾아, 끊김 없이 반복되는 무한루프 영상으로 만들어 주는 도구입니다.
- **기능**: 영상을 올리면 프레임을 비교해 이음새가 가장 자연스러운 구간을 자동으로 찾아 줍니다(스마트 루프). / 크로스페이드로 이음새를 감추거나, 전체를 1초 겹치거나(강제 오버랩), 앞뒤로 왕복(바운스)시키는 방식도 고를 수 있습니다. / 시작·종료 지점을 0.01초 단위로 다듬고 반복 횟수를 1~200회로 정해 MP4·WebM(소리 유지)·GIF로 저장합니다.
- **장점**: 스마트 루프(시작과 끝이 가장 닮은 구간을 자동으로 찾습니다) · 이음 방식 선택(크로스페이드·강제 오버랩·바운스를 고릅니다) · 0.01초 다듬기(시작·종료 지점을 세밀하게 맞춥니다) · 브라우저 처리(영상이 서버로 가지 않고 키도 필요 없습니다)
- **사용 순서**: 1 영상 올리기 → 2 구간 찾기 → 3 방식·횟수 → 4 저장
- **활용 용도**: 끊김 없는 반복 영상이 필요한 분(배경·대기 화면 제작·어색한 끊김 제거) · 세밀하게 다듬는 편집자(프레임 단위 완성도·편집 툴 없이 가능) · 여러 형식으로 쓰는 마케터(웹·SNS 형식 동시 대응·파일이 서버로 가지 않음)
- **단점·한계**: 긴 영상은 처리 시간이 김 · 루프 품질이 원본 움직임에 좌우
- **키·계정·주의**: API 키가 필요 없습니다. 모든 처리는 내 브라우저 안에서만 이뤄져 영상이 서버로 전송되지 않으며, 긴 영상은 처리 시간이 길어질 수 있습니다.

#### 영상 편집 사전 (`class-video-order`)
- 주소·폴더: https://class-video-order.buylife.xyz · `class-video-order/` · v1.02 · FREE · AI Class 공개 카탈로그(/class) 등록, 레퍼런스 카탈로그 미등록
- **차별점**: 편집 지식 없이도 효과 이름과 예시 영상을 보고 골라, AI 편집 도구(Claude·Codex 등)에 넘길 요청문을 만듭니다.
- **기능**: 내 MP4·SRT를 브라우저에서 열어 시간 위치를 잡습니다(서버로 올리지 않음). / 효과 사전 407가지(예시 영상 95개·무음)에서 효과를 골라 시간마다 추가합니다. / 자막 견본 6종과 효과 추천을 제공합니다. / AI 도구용 편집 요청문 복사와 로컬 JSON 저장·불러오기(형식 insert-order/1)를 지원합니다.
- **장점**: 업로드 없음(파일은 내 PC에만) · 예시 영상으로 효과를 바로 확인 · AI 편집 도구에 전달할 요청문 · 로그인 회원 누구나 무료
- **사용 순서**: 1 영상·자막 열기 → 2 시간 위치 고르기 → 3 사전에서 효과 추가 → 4 사전 복사·저장
- **단점·한계**: 편집은 직접 하지 않음(요청문만 만듦) · AI 호출 기능 없음 · 견본은 무음
- **키·계정·주의**: API 키가 필요 없습니다. 원본(edu.aiacademykim.co.kr/insert)은 BUYLIFE 소유로 이식했습니다. 0번 규칙 고지 3파일은 포함돼 있습니다.

### 부동산

#### 부동산 실시간 매물 알림 (`realty-listing-alert`, 2026-10-25 이름 변경 — 옛 이름 AI 부동산 매물 알림 자동화)
- 주소·폴더: https://realty-listing-alert.buylife.xyz · `realty-listing-alert/` · v1.48(2026-11-17 — 감시 화면 지역 겹침 안내·확장 계정 기록 격리(계정 전환 시 이전 기록 노출 차단, 옛 기록 PC 안 격리 보존). 그 전 v1.45 2026-11-16 — 카톡 보내기 실패 알리기·단지 이름 고치기 기록. 그 전 v1.44 2026-11-13 — 지역 감시와 겹치는 단지는 단지 감시 조건으로 읽기) (스마트 매트릭스 라이트·네이버 그린, 2026-10-24 신규, 2026-10-26 정식 공개·VIP 자동 부여)
- **차별점**: 공공 실거래가(`real-estate-sales`)가 아니라 **지금 올라온 네이버 매물(호가)**을 다룬다. 수집은 100% 회원 PC 크롬 확장이 회원 본인 계정으로 하고 우리 서버는 네이버에 요청하지 않으며 매물을 저장하지 않는다(주인님 결정).
- **기능(v1.08)**: 표준 로그인·권한, 대시보드 원클릭 다운로드 센터·「내 설정」(🖥 내 PC 수집 상태 포함), 확장 바로 연결, 매뉴얼, 🎯 감시 대상(최대 10, 3중 상한, 실거래 프로그램에서 단지 이름 넘겨받기), ⏰ 예약(1~24시간, 자정 넘김 시간대), 📨 본인 텔레그램 봇(「API키등록·플랫폼연동」에도 같은 카드) + 기존 부동산 봇 가져오기. **확장 수집 엔진**: 배경 탭에서 페이지가 불러온 목록 응답만 읽기 → 조건 거르기 → 지난 결과와 비교(신규·가격 내림/오름·사라짐, 같은 매물 1번) → 엑셀/CSV 직접 생성 → 텔레그램 요약+파일, 차단·확인 화면이면 그날 멈춤, 서버에는 숫자 상태만. **쉬운 시작(v1.04)**: 대시보드 🚀 시작하기 5단계 자동 판정, 네이버 단지 화면 위 「➕ 매물 알림에 추가」 버튼. **지역 감시(v1.05)**: 시·도→시·군·구→읍·면·동 버튼으로 동을 고르면 회원 PC가 그 동의 매물 많은 단지 상위 3·5·10곳을 읽음(국토교통부 법정동 = 네이버 지역 번호). **안전 상한(v1.06)**: 한 회차 20곳(넘으면 돌아가며)·하루 300페이지·예약 시각 ±10%, 예약 화면 예상 수집량, 네이버 이용 제한 안내. **카톡·이메일 받기(v1.08)**: 카톡은 「카카오 자동화」에서 연결한 공용 카카오 계정으로 요약, 이메일은 회원 본인 Resend 키로 요약 + 엑셀 — 둘 다 확장이 회원 PC에서 직접 보냄. **중개사 번호(v1.10·v1.14)**: 사무실 번호·휴대폰을 회차당 20건씩 읽어 회원 PC에 기억(실물 확인). **수집 결과 화면(v1.12~)**: 확장에 물어 표를 그림(서버 미보관). **통계·추이 대시보드(v1.15)**: 회차마다 단지·거래별 요약(매물 수·평균/중간/최저/최고·㎡당·면적대·중개사 순위·변동 건수)을 회원 PC에 90일 쌓아 요약 카드·추이 그래프(매물 수/평균가)·단지 비교표(평당가·전세가율)로 보여 줌(`extension/lib/stats.js` + `app/results/StatsDashboard.tsx`). **변동 기록(v1.16)**: 새 매물·가격 내림/오름·사라짐을 기간(이번 회차·7·30·90일)·단지별로 모아 보기 + 날짜별 건수 막대, 요약 카드 누르면 이동(확장 `eventLog` 90일). **메일(v1.16)**: 제목에 건수(「신규 2 · 가격 내림 1 · 매물 50건」), HTML 본문(단지별 카드·변동 표·네이버 링크·이스케이프). **결과 표**: 300건 → 「500건 더 보기」「모두 보기」(확장 전달 한도 5000줄). **v1.17**: 카카오 바로 연결(회원 본인 카카오 앱 키 저장 → 「카카오 연결하기」 → `/api/kakao/callback`이 공용 연결 계정에 저장, 카카오 자동화와 함께 씀), 가격 변동 칸(오름 파란 ▲·내림 빨간 ▼·그대로 ➖), 통계·변동 기록 1년 보관(중개사 번호 포함, 관리자 지정)·기간 1/3/6개월·1년, 이메일 안내 상자·Resend 가입 버튼, 매뉴얼 「카카오톡으로 알림 받기」 6단계. **실거래가 비교(v1.19)**: 국토부 아파트 매매 실거래가(전국)로 매매 매물마다 「실거래 대비 ▲8% 높음/▼ 낮음」(같은 단지·±3㎡ 최근 6개월 ㎡당 중간값), 확장이 단지 법정동 코드를 읽고 서버(`/api/extension/trades`)는 단지 이름·시군구만 받아 공공 데이터 요약만 돌려줌(회원 본인 공공데이터 키 → 없으면 운영자 공용 키). **v1.20~v1.21**: 설정 화면 각 연동 칸 밑에 「📖 ○○ 연동 방법」(어느 화면 어느 값인지 한 줄씩). **🤖 AI 시세 요약(v1.22)**: 회원 본인 Gemini·OpenAI 키(공용 `user_api_keys`)로 확장이 회원 PC에서 하루 1번(그날 첫 수집) 단지별 통계 숫자만 보내 이번 주 흐름 한두 줄(200자)을 만들어 텔레그램·메일 맨 위와 수집 결과 화면에 붙임(카톡 제외, 중개사 번호·매물 목록은 안 보냄, Gemini Flash-Lite·OpenAI nano→mini 자동 선택, `extension/lib/aiSummary.js`), 받는 방법·API키등록 화면 「🤖 AI 시세 요약」 카드(켜기·쓸 AI·키 저장). **v1.23**: AI 3가지(OpenAI·Claude·Gemini, Claude 키는 공용 `anthropic`) + 설정 화면에서 AI별 모델 고르기(블로그 SEO 스튜디오와 같은 목록, `lib/aiModels.ts`, DB `ai_models`), 「받는 방법」은 사용 위주(📬 받는 곳 카드: 상태·켜기·테스트 발송), 연동·키 등록은 「API키등록·플랫폼연동」 한곳(연동 방법 상자 1줄씩 각 카드 위), 순서 텔레그램→이메일→카카오톡(카카오는 어려워 맨 뒤·매뉴얼 「(선택)」), 「무엇을 보낼까요?」 카드 삭제(기본값 유지). **v1.24**: AI 엔진 선택 카드를 「쓰레드 콘텐츠 운영」 방식으로(엔진 줄마다 [엔진 카드 | 키 상태 | 세부 실행 모델 | 저장·수정 | API 만들기], 모델 목록은 threads-content-ops `ENGINES`), 엔진 고르기는 API키등록 한곳. **v1.25~v1.26**: 「API키등록·플랫폼연동」을 네 구역 같은 표(① 크롬 확장 ② 알림 받을 곳 ③ AI 엔진 ④ 공공데이터, 컴포넌트 `app/settings/SetupTable.tsx` — 상태 배지·연결 정보·수정 펼침·끊기/삭제 확인·발급 링크), AI 엔진은 두 줄(이름·등록완료·프로그램 안에서 하는 일·발급 / 키 끝 4자리·모델·수정·삭제), 고른 엔진 주황 표시, 가로 스크롤 없음. **v1.27**: 확장 줄 버튼 한 줄, 텔레그램 동작 뒤 설정 화면 갱신, AI 요약 금액 한국어 표기, 공공데이터 신청 링크 15126469(아파트 매매 실거래가)로 수정·403 안내. **v1.28**: 🔥 급매 표시(같은 단지·면적 중간값보다 10%↓), 오늘 수집 사용량 n/300페이지, 「목표가 알림」 안내. **v1.29**: 결과 표 정렬·거르기·층 표기, 여러 번 내린 매물, 팝업 계정 강조, AI 요약 글 정리, 실거래 이름 맞추기 보강·진단. **v1.30**: 카톡 글·버튼이 변동 단지와 그 단지 매물 목록으로, 실거래 저장분 규칙, 팝업 기록 정리
- **장점**: 서버 비용·데이터 보관 부담 없음, 회원이 손으로 볼 때와 같은 흐름(페이지가 불러온 응답 읽기, 추가 요청 0).
- **사용 순서(예정)**: 1 확장 설치·연결 → 2 텔레그램 봇 연결 → 3 감시 대상 추가(최대 10) → 4 예약 켜기(10분~24시간)
- **활용 용도**: 내 집 마련 실수요자 · 여러 단지를 비교하는 투자자 · 관심 단지를 챙기는 1인 중개 실무자
- **단점·한계**: 회원 PC·크롬이 켜져 있어야 수집 · 네이버 화면 구조 변경에 취약(수집 규칙 파일로 대응 예정) · 비공식 주소 사용
- 문서: [`realty-listing-alert/AGENTS.md`](../realty-listing-alert/AGENTS.md) · 인수인계 [`HANDOFF_20261024_REALTY_LISTING_ALERT.md`](analysis-naver-realty-collector-20261024/HANDOFF_20261024_REALTY_LISTING_ALERT.md)

#### 상가·건물·토지 매물 알림 (`commercial-land-trade-alert`, 2026-10-31 신규)
- 주소·폴더: https://commercial-land-trade-alert.buylife.xyz · `commercial-land-trade-alert/` · v1.37 (2026-10-31 공개, v1.36 표·글자색 복원과 확장 없음 안내·일부만 읽은 회차 통계 표시(2026-11-23), v1.31 공장·창고 실거래 추가(2026-11-04, 회원이 켤 때만), AI 엔진 3가지, 시세 대비·후보 점수·층·면적별 비교, 추정 수익률, 회원 키 AI 요약, 통계·추이 대시보드, 주간 리포트)
- **차별점**: 아파트가 아닌 상가·건물·토지. 회원은 지역·조건만 고르고 서버가 국토부 자료를 지역당 하루 1회 수집.
- **가져온 것**: `real-estate-sales`의 지역 목록·로그인·메뉴·지역 찾기·봇 연결·429 재시도. **보강**: 고유 번호 없는 자료의 순번 키, 취소 갱신, 지분 제외, 토지 호출 한도 세기, 지역별 수집 상태 표시.
- **단점·한계**: 토지·일반 건물 지번 가림으로 공시지가 불가, 임대료·호가 없음, 12개월 비교가 차는 데 시간 필요.
- 문서: [`AGENTS.md`](../commercial-land-trade-alert/AGENTS.md)

#### AI 중개사무소 고객관리 자동화 (`realty-client-desk`, 2026-11-03 신규)
- 주소·폴더: https://realty-client-desk.buylife.xyz · `realty-client-desk/` · v1.10 (운영 — 2026-11-03 공개, 부동산 시리즈 라이트 디자인)
- **2단계(v1.03, 2026-11-03)**: 내 매물(광고 명시 항목 칸 포함) → 고객 조건(거래·종류·동 이름·예산 5% 여유·면적)과 맞춰 후보 → 중개사가 고른 고객에게만 회원 본인 SOLAPI로 광고 문자. 문자 맨 앞 「(광고)사무소 이름 전화번호」·맨 끝 「무료수신거부 링크(고객마다, 080 번호 선택)」 자동, 밤 9시~아침 8시 막음, 광고 미동의·수신거부·동의 2년 지난 고객은 고를 수 없음, 같은 매물 한 번만(먼저 기록 넣고 보냄). 로그인 없는 수신거부 화면이 보낸 곳·날짜·결과를 바로 알림(시행령 별표 6·제62조의2·제62조의3 원문 대조).
- **3단계(v1.04, 2026-11-03)**: 일정(임장·계약·중도금·잔금·만기) → 정한 날 아침 8시 회원 본인 핸드폰으로 한 통 문자(회원 SOLAPI), 실행 방식 회원 선택(AIMaster 기본 Vercel / 내 cron-job.org — 공용 `member-scheduler`), 매일 아침 1년 보관 정리(관리자·시험 계정 제외). 대시보드 7일 안 일정.
- **4단계(v1.05, 2026-11-03)**: 매물마다 공인중개사법 광고 명시 항목 빠짐 점검(사무소 등록번호·성명, 총 층수·사용승인일·방향·방/욕실·입주일·주차·관리비) + 회원 본인 Claude 키로 광고 글·안내 문자 초안(주어진 값만, 과장 표현 경고, 저장 안 함, 문자 칸에 바로 넣기).
- **D5(v1.06, 2026-11-03)**: 중개보수 상한 계산기(시행규칙 제20조 별표 1·2 요율·한도, 월세 ×100/×70, 부가세 켜고 끄기), 매물 화면에서 값 채워 열기. 화면에서만 계산.
- **차별점**: 부동산 3개 프로그램이 「물건」을 보는 데 비해 이 프로그램은 중개사무소의 「고객」을 관리. 고객이 로그인 없이 접수 링크로 조건·동의를 남기고, 수기 입력도 동의 확인이 있어야 저장(동의 일시·방법·문구 판 기록).
- **가져온 것**: `commercial-land-trade-alert` 뼈대(로그인·권한·사이드바·`mx-*`), 확장 연결 토큰의 「해시만 저장」 방식. **보강**: 접수 링크당 하루 50건·숨은 칸으로 봇 거르기, 서버가 거절해도 적은 내용이 지워지지 않게 브라우저 검사.
- **단점·한계**: 지역 맞춤은 동 이름 글자 포함 여부만 봄(좌표·인접 동 없음). AI 초안·광고 항목 점검은 4단계(플랜 `realty-client-desk/docs/PLAN_20261103_CLIENT_DESK.md`). 법령 안내는 참고용.
- 문서: [`AGENTS.md`](../realty-client-desk/AGENTS.md) · 동의 문구 [`CONSENT_DRAFT_20261103.md`](../realty-client-desk/docs/CONSENT_DRAFT_20261103.md)

#### 부동산 실거래 투자분석 자동화 (`real-estate-sales`)
- 주소·폴더: https://real-estate-sales.buylife.xyz · `real_estate_sales/` · v1.61 (스마트 매트릭스 다크 슬레이트, 운영) · 주소 리포트 위험 점검(전세가율 구간·등기부 PDF 권리 점검, v1.50) · 상가·건물·토지 리포트·위치 지도(v1.52) · 유형 5가지: 아파트·빌라·오피스텔·단독/다가구(v1.46)·분양권(v1.48, 국토부 분양권 전매 — 서울도 국토부로)
- **화면(v1.11)**: 대시보드 지표·연결 상태 · 실거래 목록 검색·자치구·정렬(공시가 대비 포함)·표/카드 · 상세 공시가 대비·㎡당 거래가·매력도 막대 · 숫자 읽는 법이 있는 그림 매뉴얼
- **차별점**: 전국 관심 시·군·구에 새 실거래(매매·전세·월세, 아파트·빌라·오피스텔)가 신고되면 알려 주고, AI가 투자 매력도를 분석하며, 현장 사진으로 위치·주소·지번·공시지가까지 모으는 임장 노트가 있는 부동산 실거래 분석 프로그램입니다.
- **2026-11-02 바뀐 점(RQ-0 문서 바로잡기)**: v1.31 전국 256곳·빌라·오피스텔, v1.33 전월세, v1.34~v1.37 임장 노트(사진 위치·행정동·도로명주소·지번·공시지가·용도지역), 목록 쪽 나눔·CSV, 매물 알림 바로가기. 아래 「기능」 문단은 v1.18 당시 설명이다. 상세: [기능 비교표](REAL_ESTATE_FEATURE_MATRIX.md).
- **기능**: 서울 열린데이터광장·공공데이터포털·국토교통부 VWorld의 공공 데이터로 신고가 끝난 실거래가를 모으고, 관심 자치구를 지정해 두면 새 거래를 알려 줍니다. / 거래마다 AI가 저평가 지수·상승 예측률·투자 매력도 점수를 분석하고, 같은 자치구의 시장 분위기도 함께 정리합니다. / 버튼 하나로 수집·분석·텔레그램 알림을 한 번에 받거나, 예약 조회를 켜 정해진 주기로 자동 확인합니다.
- **장점**: 공공 실거래 데이터(서울 열린데이터·공공데이터포털·VWorld의 신고 완료 거래를 모읍니다) · AI 투자 분석(저평가 지수·상승 예측률·투자 매력도 점수를 매깁니다) · 자치구 분위기(같은 자치구의 시장 분위기를 함께 정리합니다) · 예약 조회·알림(정해진 주기로 확인해 텔레그램으로 알려 줍니다)
- **사용 순서**: 1 관심 지역 지정 → 2 키·알림 연결 → 3 수집·분석 → 4 예약 켜기
- **활용 용도**: 서울 아파트 실거주·투자 관심층(신고가·급매 빠른 확인·매일 찾아볼 필요 없음) · 투자 판단 근거가 필요한 분(숫자 기반 판단·지역별 흐름 비교) · 중개·컨설팅 실무자(고객 상담 자료 준비·지역 시세 꾸준히 파악)
- **단점·한계**: 지역·회차당 새 거래 20건 상한 · 신고된 과거 거래라 실시간 호가가 아님(호가는 `realty-listing-alert`) · 연립 매매(RHTrade) 403 해소 대기 · 텔레그램 봇 준비 필요
- **키·계정·주의**: 회원 본인의 AI API 키와 텔레그램 봇을 사용합니다(공공 데이터 조회는 별도 키 불필요). 판매 중인 매물 호가가 아닌 신고된 과거 거래이며, 계약 시점보다 늦게 반영되고 투자 결과를 보장하지 않습니다.

### 블로그

#### AI 블로그 이웃 소통 자동화 (`blog-neighbor-care`) — v1.20 운영(2026-11-13 시계 보정 배포) · C-3 자동 수락·답방 공감은 맥미니 실물 확인 뒤
- 2026-11-13: 미리보기 409 원인 = 회원 PC 시계와 DB 시계 직접 비교 → 확장이 서버 시각(`serverNow`)으로 보정(`extension/server-clock.mjs`), 409에 `code`. 진단 `blog-neighbor-care/docs/DIAG_20261113_PREVIEW409_CLOCK.md`. 아래 v1.03 시절 기록은 이력.
- **현재 운영 v1.14(2026-11-04)**: 댓글 0개 글 댓글 작업 멈춤 수정(빈 목록은 입력 상자가 보일 때만 인정), 확인 실패 원인별 팝업 문구, 확장 문구 「브라우저」. 제목의 v1.03은 옛 기록.

- **4번 실진단/수정(10-29):** ae2승인1회소진·d8520aec provider/output_json uncertain. 원문형태/원래실패동일원인미확정. Anthropic output_config/schema누락보강c34015232·단위225/분석DB14/타입통과·미배포. 실성공/품질/저장검수는새668992b9대기,추가호출0. [근거](../blog-neighbor-care/docs/evidence/profile-json-fix-20261029.json).

- **주기 호출부(10-29) 로컬 완료:** 4ebbb2f92·매회권한/기기/ready/revision검사→서명ticket→기존cursor, 제한형루프/중복/중단/불확정재시도차단. 단위222/격리19·242SQL/타입 통과. 상주host기동/브라우저adapter/실반복 미완료. 3번새수신0·4번신규승인ae2dc89a 대기/진단준비48ca8c161, 운영v1.03/43명·liveOFF유지. [근거](../blog-neighbor-care/docs/evidence/schedule-worker-20261029.json).

- **읽기 수단 재확인(10-29) 완료:** 검색요약·작성자허용RSS 피드 범위 공식확인, 본인글/43명 실검수와 반복감시 구분. 포괄자료제공요청3e257d73 철회, 회원제공 권한확인자료 경로 우선. RSS파서/실수신·관계반복감시·외부쓰기 허용/실검수는 미완료. [보고서](analysis-naver-blog-neighbor-20261024/READ_METHOD_RECHECK_20261029.md).

- **복구 후속(10-29):** 7b6e4556e·결과 확인 후 대기 복구 UI/API·매뉴얼, 미해결작업/오래된동의·결과위조 차단/자동OFF유지/응답유실 재시도없음. 단위216/격리18·219SQL/타입 통과. SQL1개(표1/RPC2)미적용. 실제호출자/브라우저·시각·실반복 남음. [근거](../blog-neighbor-care/docs/evidence/schedule-recovery-20261029.json).

- **반복 후속(10-29):** 6a307bbfc·지속cursor/서버실행연결, 동시시작1개·KST/주기·기기·revision 확인·불확정paused/회원OFF·완료시각기준 다음주기. 단위213/격리DB13·149SQL/타입 통과. 신규표1/RPC1 운영미적용·실제주기호출자/adapter/명시적재개/실반복 미완료. [근거](../blog-neighbor-care/docs/evidence/schedule-cursor-20261029.json).

- **후속(10-29):** 1a62398ea·인증후정리결과최소로그/로그오류격리·208검수/타입통과·미배포. 1회읽기시작허가80ad914d는기존시험구독만료11/11 17:28까지,실행15분/nonce60초/본인43명범위유지. 재수신/실Cron미검증. [근거](../blog-neighbor-care/docs/evidence/cleanup-observability-20261029.json).

- **v1.03 반영완료(10-29):** a93fc9ecd·98파일·Basic빌드1회/Ready·공식/보조웹·ZIP·DB버전일치/실회원43명검수. 메뉴표준·진단·정리5종·중단/반복설정 반영. 실제소통/반복실행은 미완료. 이후8ffa45a9f는재가져오기명시동의/confirmed확인 보완,206검수/설치경로재로드·공개ZIP미반영·클릭fe166de3대기. [근거](../blog-neighbor-care/docs/evidence/v103-release-20261029.json).

- **좌측메뉴 표준 보정(10-29, 미배포):** `75c57b1a1` · 240px/4번호흐름/유틸리티/검증이메일·로그아웃/767px ☰·메뉴스크롤. Edge1000/390·낮은430 검수, 단위203/HTTP44/타입·빌드통과. [근거](../blog-neighbor-care/docs/evidence/sidebar-standard-20261029.json). 운영v1.02 유지·이전95파일배포사본갱신필수.

- **공식 썸네일 등록(2026-10-29):** 지침(`docs/PLATFORM_PATTERNS.md` §13)에 따라 16:9 실사(포토리얼) 썸네일 생성 및 `scripts/upload-program-thumbnail.mjs`로 Supabase Storage `program-images/catalog/blog-neighbor-care-thumbnail.jpg` 업로드·DB `programs.thumbnail_url` 갱신 완료. 6분할 확대 점검(`thumbnail-zoom-tiles.mjs`) 결과 모니터 화면 가짜 글자·오타·로고 0건 검증 완료. 로컬 복사(`blog-neighbor-care/public/blog-neighbor-care-thumbnail.jpg`).

- **최신 후속:** 검수된운영SQL4개순차적용·4invoker/2표권한·게이트OFF/43명유지·빈정리0건확인,운영SQL대기0. 이미완료된구형조작요청3건정리. ZIP버전고정오류수정538c0d414·Next로컬빌드/HTTP39/ZIP9원본검수통과. 현재대기7그룹·조건부1보류,웹/ZIP묶음미배포·v1.02유지. 실재가져오기/AI·후보/실worker·브라우저·수락/답방/대댓글/반복·Cron실삭제남음. [근거](../blog-neighbor-care/docs/evidence/operating-easy-wins-20261029.json).

- **2026-10-28 독립 작업:** 8번 작업 조회·중단(API/설정 화면), 9번 소통 문장 30일 정리, 1번 확인 기한·이웃 읽기 우선 배치, 4번 안전한 AI 실패 사유 안내를 구현했습니다. 단위174·격리DB8·타입/로컬 빌드 통과. 신규 SQL2개 미적용·미배포, 실제43명 최종 저장/실행기/예약·반복/운영 Cron 검수는 남음. 기존 확장 최신 수정의 재로드는 Edge 활성화 요청91fa9442 이후 확인합니다.

- **원인점검(2026-10-28):** 모델GET200/DB권한정상, 원래AI실패원인미확정. bc647bfcf 오류분류/진단도구152검수·미배포. 로컬진단1회/USD0.05 df361204 승인대기, 추가생성0.

- **실제AI 후속(2026-10-28):** 프로필1회 승인실행은 uncertain/결과없음·추가0·실청구미확정. 실제원인/품질 미해결. 안전진단eac6b05f8(단위150/타입)·만료정리c4315e9f4 미배포.

- **순차 실검수(2026-10-28):** 실회원 자료1건 선택·플랫폼/모델 전환 확인. 프로필 실제AI1회는 비용/외부전송bc3a34c2 승인 대기, 후보AI도 미검수. 실제43명전송은허용근거3e257d73별도.

- **미배포 대기(2026-10-28):** 3종 자료 정리 독립 실행·부분실패503/재실행·타회원 자료/설정 보존, 단위148·격리DB3 통과. 운영 Cron 실제삭제 및 소통작업 생성문장 수명은 잔여.

- **2026-10-28 실제 확장 후속:** v1.02 재로드·공식명/기존 ID/연결 buylifemall 검수 완료. 회원 조회/기존 자료 유지도 완료, 실제43명 전송/AI/소통/반복은 잔여. 읽기 근거3e257d73 확인 전 OFF.

- **실회원 UI 후속:** 2026-10-28 실회원 UI 후속: 기존Edge1838288 AIMaster대시보드의회원이메일일치확인, 결과화면의새탭링크로v1.02프로그램열기. 연결/받은글새로고침에서buylifemall기기·기존자료1건유지, 새이웃화면에서본인계정·가져온목록0명·서버관계기록빈결과조회통과(실제네이버이웃0명뜻아님). 회원인증→실서버/PostgREST조회검수완료. 실제확장재로드/네이버43명전송미완료. 도구전경전환미지원·키보드window_not_focused·내부주소링크이동불가로기존요청e43fff5f를설치분류의확장관리탭열기로갱신, 로그인재요청없음. 기존Edge새탭주소에edge://extensions/만직접열면다시로드/표시명·버전·연결유지확인재개. 새배포/AI/검색0, 읽기/소통OFF유지.

- **최신 v1.02 운영반영:** 2026-10-28 v1.02운영 반영: 사용자승인dca86631 추가배포1회 READY(dpl_9AoWhXoq7SZTEJykyR6UQgjzSFve, Basic 19.385초), 공식/보조별칭연결. 웹/API·DB등록·package/manifest1.2.0·운영ZIP v1.02일치, 운영HTTP13·ZIP9파일소스일치통과. 기존설치폴더를7파일백업후9파일v1.02로갱신, 토큰저장소/확장ID변경없음. 기존Edge1838288에서릴레이데스크v1.02·회원로그인필요표시확인, e43fff5f 회원로그인/전경대기(실회원UI·실제확장재로드미검수). 신규SQL재적용없음·읽기/소통OFF·실제네이버43명전송0. 유료AI/검색0. 이번추가빌드1회성공19.385초, 앞선실패포함누적2회·실제청구미확정.

- **묶음 반영 준비/승인 대기:** 2026-10-28 묶음 반영 준비 `4f02687f1`: 운영 선행11표/RPC2·v1.01 Ready를 읽기 확인, 신규 분석/이웃7표·RPC2 미적용 확인. 기존2개 migration을 단일 트랜잭션으로 합성·사전/사후8조건·복구안 준비, 격리PG6개 통과. 기존 Edge1838288 새탭에서 검토HTML 확인·영구보존. 운영 적용/배포는 미실행·읽기/자동소통OFF, 현재v1.01 유지(v1.02는실제배포예정). 승인 요청 af760869-6699-44c8-bc5c-1cd396f34d11: 운영7표/RPC2+Vercel팀buylife 빌드1회, Basic/Standard1~3분 USD0.007~0.042 예상·실제설정/사용량별상이. 기존 읽기허용근거3e257d73 별도 유지. 이번 유료AI/검색/배포/업무DB변경0(관리자 요청/결과 메타 기록은 별도).

- **가져오기 후속 품질 검수:** 2026-10-28 후속 `f7b9c3ed1`(v1.01 미배포): 로딩/오류/미렌더링을 0명으로 받던 문제와 다음 페이지 허가 직후 기기 변경에도 이동하던 문제를 재현 후 수정. 단위144·격리DB18·HTTP39·타입·ZIP9파일 일치 통과. 실제 확장 컨트롤러→직렬화 DOM→API→격리 PostgreSQL로 3페이지125명·확인후반영·50개 커서·0명재가져오기/기존유지·RSS/로딩거절·2페이지탭변경/일부50명 반영차단·취소 검수. 기존 Edge1838288 새탭에서 합성 실제DOM 3페이지/0명/로딩/RSS 4상태 포그라운드 검수·4장 영구보존. **실제 설치 확장의 네이버43명 전송·실제Naver 다중페이지/0명·운영 PostgREST는 미검수**, 읽기근거/정책false·신규SQL/묶음배포 대기. 설치본/운영DB/배포/실AI변경0, 이번 추가Next빌드0·번들2.

- **기존이웃 가져오기 최신(로컬준비·미배포)**: 2026-10-28 기존 이웃 가져오기 공통 경로·저장/회원확인·대상설정 로컬준비(소스 `a6255e602`+`c70575200`, v1.01 미배포). 활성창/탭 페이지별 읽기·nonce/회원합산100페이지·부분/중복/변경 차단·임시목록→명시반영·일반/서로이웃 구분·새글/답방 개별·전체 대상설정, 재가져오기 때 기존설정 유지/누락 자동삭제 금지. 단위142/신규격리DB14/HTTP39·타입/Next빌드·ZIP9파일 통과. 실제 로그인된 Edge 관리 UI에서43행(서로이웃17/이웃26)·상위/목록프레임 확인 후 추출기 보정. 같은 UI의 합성자료 조회→확인·반영→대상설정은 실제 Edge에서 검수. **설치 확장의 실제 네이버 추출/전송·다중페이지·운영 반영은 미완료**. 신규5표/RPC 운영 미적용·읽기 정책false·자동소통OFF, 기존 분석SQL/명칭/UI와 묶음배포 대기. 무료Next3/기능번들1·배포/실AI/실검색/운영DB변경0. 로그인 요청2건 해결·새 미해결 요청0. [인계](../blog-neighbor-care/docs/IMPROVEMENT_HANDOFF_20261028_NEIGHBOR_IMPORT.md).

- **활동·관계 최신(미배포)**: 2026-10-27 소스 `17e8e2b35`(v1.01 미배포): 후보 검색 응답의 확인 글 수·최근30일 범위 내 최소 글 수와 서버 관계 기록을 분리 표시. 회원+연결 본인 블로그 계정으로 관계를 조회하고 5분 경과/잘못된/중복 기록은 미확인. `/neighbors`·`/api/neighbors`에 연결계정별 저장 관계 50개 커서 조회·현재 불러온 범위 필터·계정 전환 응답 격리 추가. 별도 AI 프로필 생성 불필요. 단위122(신규22)/격리DB18/HTTP35·타입/빌드 통과. 기존 Edge 창 새 탭에서 합성4상태 전환 확인, 최초 화면 시각 확인·후속 캡처 실패. **네이버 전체 이웃 가져오기·타인본문 자동확보·실제 관계 신규 관찰·종합평가·소통/반복은 미완료**. 운영 새기능 실회원/PostgREST·실제AI는 미검수. 명칭/UI/기존 분석SQL과 묶음배포 대기, 자동소통OFF. 무료Next빌드2/기능번들2·배포/실제검색/AI/운영DB변경0.

- **본문파일 최신(미배포)**: TXT/MD/JSON 미리보기/명시반영·원자적중복합치기·권한해제 로컬93/HTTP32검수. 소스b323fda03. 타인본문자동수집은미구현/운영차단.

- **후보검색 최신(미배포)**: HUB 검색요약→주소/제목만 후보입력 로컬구현·82/HTTP31통과. 본문자동확보/관계/소통은미완료. 소스3deb42409.

- **최신 UI(미배포)**: 사용자3번 릴레이데스크/네이버그린 채택, 플랫폼→모델·프로필확인·후보본문평가/선택·매뉴얼/설정 로컬74/DB14/HTTP29검수. [인계](../blog-neighbor-care/docs/IMPROVEMENT_HANDOFF_20261027_RELAY_UI.md). 운영SQL·실회원새UI/실제AI·자동검색/실제소통은남음.

- 최신 단일글 흐름: 2026-10-27 13:21 본인 글1건 읽기 연결 전체 흐름 실검수 완료: 실제Edge에서 reader의연결·받은글새로고침→제목클릭→받은본문열림메시지·원문224427408654주소·만료2026-11-26 12:53:19 KST 확인. 표시본문과운영저장본문은공백정규화MD5 6cd039bf07e7b9cf740b92de52d6ec0e 일치, 저장3,727자·자료1건유지. 회원연결→미리보기3,738자→사용자확인후전달→completed/소유자일치/원래720시간→웹재열기까지통과. 원문본문을공유문서에복사하지않음. 이완료는해당계정/해당단일글1건검수이며다른회원분리/정지·핸드폰·모바일·구형에디터·반복자동읽기·AI/자동소통·Cron실행/만료삭제실물까지완료한것은아님. 다음주력은기존플랜의프로필/후보처리. 명칭70f146a6c는소스/설치폴더/로컬ZIP만반영·작은수정묶음배포대기유지, 추가배포/AI/네이버게시0. 프로그램재조회요청f506cdbd완료.


- 실제 읽기/전달 검수: 2026-10-27 12:57 본인 글1건 전달 성공: 글224427408654 요청completed·material참조true·받은자료정확히1건, 제목 「AI수익화, 지금 시작하는 5가지 방법」 일치. 서버정리후본문3,727자(미리보기3,738자, 제로폭/제어문자제거정책 적용). 회원소유자=request소유자true, 원본생성2026-10-27T03:53:19.258128Z→만료2026-11-26T03:53:19.258128Z 정확히720시간 확인. 팝업「전달 완료. 프로그램의 받은 글 목록에서 확인할 수 있습니다」대조. 아직프로그램의받은글재열기UI검수는남음.


- 명칭 통일 미배포 대기: 2026-10-27 명칭 실제 수정(70f146a6c): 공식 프로그램명 「AI 블로그 이웃 소통 자동화」와 extension manifest.name/default_title·팝업 title/상단 프로그램명·웹 reader 상단명을 통일. 기능명은 내부 제목/버튼으로 유지. 로컬 ZIP2종 8271bytes·원본7파일/버전 일치 및 타입검사 통과. D:/Antigravity/Extensions/blog-neighbor-care-v1.01 설치폴더의 manifest/popup도 갱신. 버전v1.01유지·운영 다운로드/웹은 미배포 대기, Edge 실제 재로드/새표시명은 확인 전.


- 설치·연결 최신: 2026-10-27 11:59 Edge에서 읽기 확장 v1.01 설치·켜짐을 확인하고 reader 새로고침 후 회원 연결 1회 성공. 웹 연결완료 메시지, 운영 활성기기1개, 시험회원 buylifemall@naver.com 일치(true만 기록), 공용 naver_blog/browser_read 소유자·블로그 일치 확인. 설치요청811eb0aa 완료. 읽기요청/본문자료0건이며 실제 추출·전달은 아직 미검수. 읽기팝업/실제전달은다음단계.


- 최신: 2026-10-27 운영 반영 완료: reader4표/RLS·서비스전용RPC·naver_blog카탈로그, 기본3등급 coming프로그램 등록, Vercel배포1회 Ready(v1.01), 도메인/서버환경4개·일일Cron활성. 운영HTTP/ZIP원본7파일·DB/확장/ZIP버전검수통과. 실제회원SSO/확장설치·본문전달·Cron첫실행은미검수, 자동소통OFF.
- 운영: https://blog-neighbor-care.buylife.xyz/reader · 보조: https://blog-neighbor-care.vercel.app/reader · 아래미등록기록은이전상태.
- **읽기확장(10-27)**: [회원/기기연결·본인글1개확인후전달/원래수명/ZIP](../blog-neighbor-care/docs/IMPROVEMENT_HANDOFF_20261027_READER_EXTENSION.md), 단위54/SQL16/HTTP23·타입/빌드/ZIP검수통과. 추가reader4표/카탈로그·프로그램등록/배포·설치미검수. v1.01은첫릴리스예정값.
- **GUI읽기(10-27 01:08):** 본인블로그·글목록/본문표시·전체이웃피드·관계관리의서로이웃/일반이웃구분을Edge실제페이지에서확인. [근거](../blog-neighbor-care/docs/evidence/readcheck-20261027.json). 확장자동추출/본문AI/운영연결/쓰기허용완료아님.
- **자료미리보기(2026-10-27)**: [회원제공검색요약 사전선별/본문정리](../blog-neighbor-care/docs/IMPROVEMENT_HANDOFF_20261027_MATERIAL_PREVIEW.md), 단위31/HTTP12·타입/빌드통과·미배포. 네이버수집/계정검증/본문AI/관계판정/저장아님.
- **1번서버/DB(2026-10-26)**: [신규폴더소스·로컬48검수](../blog-neighbor-care/docs/IMPROVEMENT_HANDOFF_20261026_SERVER_DATABASE.md),6표/RLS·서비스전용RPC·공용인증/권한. 운영SQL 적용·6표RLS/서비스RPC/runtime=false 검수완료·미배포. 실제SSO/플랫폼·UI/확장/AI·30일삭제는미완료.
- **모의검수(2026-10-26)**: [후보 사전필터/상태모델32개 통과](analysis-naver-blog-neighbor-20261024/SIMULATION_VERIFICATION_20261026.md), 가상100건에서댓글30예약·70제한. 단일프로세스모델로실제DB/RLS/확장/네이버는미검수, 운영앱 구현/출시와구분.
- **0-B 확인(2026-10-26)**: [시험회원 기존 공용키로 HUB 검색200·3개](analysis-naver-blog-neighbor-20261024/PREVALIDATION_20261026_0B_SEARCH_ACCOUNT_ACCESS.md). 구경로401·024, 이관/자료범위 확인. 신규 프로그램 구현·본문/관계·신청/공감/댓글 검수·배포는 미완료.
- **방향 확정(D1~D9)**: 본인 블로그와 맞는 후보 선별 → 서로이웃 신청 → 수락 확인 → 새 글 공감·본문 분석·맞춤 댓글 → 결과 기록. 신규 독립 기본 프로그램이며 기존 앱에 병합하지 않습니다.
- **2026-10-26 현재**: 플랜 검토 후 주인님 진행 지시로 [0-A 상세 명세](analysis-naver-blog-neighbor-20261024/SPEC_20261026_BLOG_NEIGHBOR_CARE_0A.md)·[검수표](analysis-naver-blog-neighbor-20261024/TEST_MATRIX_20261026_BLOG_NEIGHBOR_CARE_0A.md) 작성. 구현/운영 등록/실동작 검수/배포는 미완료입니다. 공식 검색 API와 자동 소통 허용 근거 미확인 범위를 구분했습니다.
- **사용자·연계 기준**: 본인 공용키/연결 정보, 회원 전체 기기 합산 상한20/100/30, 이웃당 댓글·후속답글 합계 하루1개. 성공불명 자동 재등록 없이 확인 대기. 생성자료30일·예약 복구·비용 예산 명세 포함. 다른 세션의 워크스페이스·플래너/이미지 원고복귀 연계는 이번 범위 제외.

#### AI 블로그 키워드 자동화 (`blog-keyword`)
- 주소·폴더: https://blog-keyword.buylife.xyz · `blog-keyword/` · v1.13 (스마트 매트릭스 스타일)
- **v1.09(2026-10-24)**: 벤치마킹 「새 글만 분석」 수정. **v1.08(2026-10-24)**: 블로그 병합 묶음 C(작업실 → 키워드) — 키워드 등급 탐색(주제·검색어 직접 입력, 실측 월 검색량·문서 수로 골드·실버 등 5단계, 수치 조회 전 주제 판정 6시간 재사용), 급상승 검증(최신 뉴스·웹 → 자료 속 새 용어 → 데이터랩 14일 판정), 블로그 벤치마킹(최근 7일 활동 블로그 우선, 관심 블로그는 새 글만 분석). Next.js 16.4.2 보안 업데이트.
- **차별점**: 키워드 하나만 넣으면 자동완성부터 상위 블로그 공략법, 오늘의 이슈, 글감까지 한 화면에서 이어 분석하는 블로그 키워드 올인원 도구입니다.
- **기능**: 네이버·구글 자동완성 롱테일 키워드, AI 연관검색어와 사람들이 묻는 질문, 콘텐츠 빈틈을 보여 주고, 네이버 상위 블로그 10개의 구조를 분석해 1위 공략법을 제안합니다. / 기회 점수·경쟁 난이도와 함께 실측 블로그 문서 수·월간 검색수·12개월 검색 추이로 키워드 경쟁력을 확인합니다. / 오늘 기준 정책·이슈 전략 키워드 10개, 4가지 관점의 글감 40개, 최신 뉴스 기반 글 기회와 뜨는 키워드를 보고, 결과마다 제목·썸네일 문구·공략 전략을 받아 기록 100건 저장·Markdown·CSV로 내보냅니다.
- **장점**: 자동완성·연관어(네이버·구글 자동완성과 AI 연관검색어·질문을 한 번에 봅니다) · 상위 10개 공략법(네이버 상위 블로그 구조를 분석해 1위 공략법을 제안합니다) · 실측 경쟁력(문서 수·월간 검색수·12개월 추이로 경쟁력을 확인합니다) · 오늘의 이슈 글감(전략 키워드 10개와 4가지 관점 글감 40개를 받습니다)
- **사용 순서**: 1 키 등록 → 2 키워드 입력 → 3 분석 보기 → 4 저장·내보내기
- **화면(v1.05)**: 대시보드 지표 4종(기록·즐겨찾기·최근 분석·키 연결) · 기록 검색·분석 종류 칩 · 그림 매뉴얼(캐릭터·4단계) — 일반 CSS 프로그램의 스마트 매트릭스 이식 예시
- **활용 용도**: 글감을 찾는 블로거(검색량 있는 주제 선택·오늘 쓸 글감 바로 확보) · 상위 노출을 노리는 마케터(이길 수 있는 키워드 선별·상위 글 구조 참고) · 키워드 조사 시간이 아까운 분(도구 전환 없이 분석·조사 결과 바로 글쓰기)
- **단점·한계**: 점수는 AI 추정치 · 월간 검색수는 검색광고 키가 있을 때만
- **키·계정·주의**: 회원 본인의 Gemini API 키와 네이버 검색 API 키를 사용합니다(월간 검색수는 네이버 검색광고 API 키가 있을 때). 분석 점수는 AI 추정이며 상위 노출을 보장하지 않습니다.

#### 티스토리 포스팅 자동화 (`tistory-auto-blog`)
- 주소·폴더: https://tistory-auto-blog.buylife.xyz · `tistory-auto-blog/` · v1.98
- **차별점**: AI로 티스토리용 원문과 이미지를 만들고, 크롬 확장이 티스토리 글쓰기 화면에 서식까지 옮겨 입력해 주는 프로그램입니다.
- **기능**: 게시글 주제를 모으거나 직접 넣으면, SEO를 고려한 원문·이미지·태그를 AI가 만들어 내 보관함에 저장합니다. 글은 본인만 볼 수 있고 30일이 지나면 자동 삭제됩니다. / 티스토리 Open API가 종료되어, 전용 크롬 확장이 제목·본문·이미지·카테고리·태그를 사람이 치듯 입력합니다. 소제목·목록·인용·표 서식도 최대한 그대로 옮깁니다. / 태그까지 실제로 등록된 경우에만 완료로 처리해, 중간에 빠진 항목이 있으면 바로 알 수 있습니다.
- **장점**: SEO 원문·이미지(주제로 티스토리용 원문·이미지·태그를 만듭니다) · 서식 그대로 입력(소제목·목록·인용·표를 티스토리 화면에 옮깁니다) · 태그까지 확인(태그가 실제 등록돼야 완료로 처리합니다) · 30일 보관(글은 본인만 보고 30일 뒤 자동 삭제됩니다)
- **사용 순서**: 1 주제 수집 → 2 AI 글쓰기 → 3 게시글 관리 → 4 티스토리 입력
- **활용 용도**: 티스토리 수익 블로거(검색 노출용 구조 자동·이미지까지 한 번에) · 서식 옮기기가 번거로운 분(복사 후 서식 깨짐 없음·태그 입력까지 확인) · 여러 글을 미리 써 두는 분(글 재고 관리·발행 일정 유연)
- **단점·한계**: 티스토리 화면 변경 시 확장 입력이 깨질 수 있음 · 글은 30일 뒤 자동 삭제
- **키·계정·주의**: 회원 본인의 AI API 키와 본인 확장 연동 토큰을 사용합니다. 최종 발행 버튼은 항상 회원이 직접 누르며, 확장은 새 버전이 나오면 다시 받아 덮어써야 합니다.

#### 블로그 포스팅 자동화 (`ai-auto-blog`, 옛 이름 BLOG(원문)생성 자동화)
- 주소·폴더: https://ai-auto-blog-one.vercel.app · `ai-auto-blog/` · v1.86
- **차별점**: 요즘 뜨는 이슈로 블로그 글과 이미지를 AI가 만들고, 네이버 블로그 입력까지 도와주는 원문 생성 프로그램입니다.
- **기능**: 실시간 핫이슈를 모아 글감을 고르면, AI가 검색에 유리하게 구성한 본문·해시태그와 고화질 실사 이미지를 만들어 줍니다. / 만든 글은 게시글 관리에서 보고 고칠 수 있고, 네이버 블로그 카테고리를 불러와 글마다 지정할 수 있습니다. / 전용 크롬 확장을 설치하면 [네이버로 보내기]로 제목·본문·이미지를 네이버 글쓰기 화면에 사람이 치듯 순서대로 입력합니다.
- **장점**: 실시간 이슈 글감(요즘 뜨는 이슈를 모아 글감으로 고릅니다) · 원문·이미지 생성(검색에 맞춘 본문·해시태그와 실사 이미지를 만듭니다) · 게시글 관리(만든 글을 보관함에서 고치고 네이버 카테고리를 지정합니다) · 확장으로 입력(크롬 확장이 네이버 글쓰기 화면에 순서대로 입력합니다)
- **사용 순서**: 1 주제 수집 → 2 AI 글쓰기 → 3 게시글 관리 → 4 네이버로 보내기
- **활용 용도**: 이슈형 네이버 블로거(검색 수요 높은 주제·빠른 이슈 대응) · 네이버 입력이 번거로운 분(복사·서식 작업 감소·발행은 직접 확인 후) · 여러 글을 관리하는 운영자(글 재고 정리·재사용·수정 용이)
- **단점·한계**: 네이버 화면 변경 시 확장 입력이 깨질 수 있음 · 확장은 새 버전마다 직접 덮어쓰기
- **키·계정·주의**: 회원 본인의 AI API 키와 본인 확장 연동 토큰을 사용합니다. 마지막 발행 버튼은 회원이 직접 누르며, 확장은 새 버전이 나오면 다시 받아 덮어쓰기 해야 합니다.

#### 네이버 블로그 에이전트 (`naver-blog-agent`)
- 주소·폴더: https://naver-blog-agent.buylife.xyz · `naver-blog-agent/` · v2.28
- **차별점**: 5단계 AI 에이전트가 네이버 블로그 글을 기획·작성·윤문하고, 크롬 확장이 스마트에디터에 이미지까지 입력해 주는 블로그 에이전트입니다.
- **기능**: 기획 → 작성 → 윤문으로 이어지는 에이전트가 글을 완성하고, 대표 이미지를 포함해 1~5장의 이미지를 만들어 컷별로 다시 만들거나 교체합니다. / 서식과 이미지가 반영된 화면에서 글을 확인·수정하고 [최종원고 수정 및 확인 완료]를 체크해야 다음 단계로 넘어가, 확인하지 않은 글이 나가지 않습니다. / 확장이 네이버 스마트에디터에 제목·본문·이미지를 사람이 치듯 입력하고 카테고리·태그·공개 설정을 맞춥니다. 준비 모드를 고르면 발행 직전까지만 입력해 두고 직접 발행합니다. / (v1.95) 네이버 연예·스포츠·경제 랭킹 상위 기사로 글감을 만들고, 「홈판형 이슈글」 구성(질문형 도입·소제목 4개·클릭형 제목)을 고를 수 있으며, 보관함에서 여러 글을 시작 시각 + 간격으로 예약 발행하고, 쇼핑 커넥트 링크를 넣으면 대가성 문구가 자동으로 붙습니다. (v1.97) 선택한 글감 내용을 사실 근거로 넘기고 검수에서 자료에 없는 문장을 표시하며, 원고별 단건 예약과 랭킹 상태 표시를 지원합니다. / 간편 모드(v2.19): 주제 하나만 적으면 핵심·보조 키워드와 화자를 추천받아 원고·이미지까지 한 번에 만듭니다. 간편 모드는 BLOG(FREE) 권한 회원에게도 열려 있으며(v2.20), 그 회원은 간편 원고만 만들고 확인·입력합니다. 포스팅 방식은 발행 전까지·실제 포스팅·예약 포스팅 세 가지를 원고마다 한 줄에서 고릅니다(v2.21).
- **장점**: 5단계 에이전트(기획·작성·윤문으로 글을 완성합니다) · 이미지 1~5장(대표 포함 이미지를 컷별로 만들고 교체합니다) · 최종원고 확인(확인 체크를 해야 다음 단계로 넘어갑니다) · 준비 모드 입력(확장이 발행 직전까지만 입력해 둘 수 있습니다)
- **사용 순서**: 1 주제 입력 → 2 에이전트 작성 → 3 확인·수정 → 4 네이버 입력
- **활용 용도**: 블로그 글 전 과정을 맡기고 싶은 분(단계별 품질 관리·이미지 1~5장 포함) · 최종 확인 후 올리는 블로거(발행 전 점검·실수 줄이기) · 스마트에디터 입력이 번거로운 분(복사·서식 작업 감소·발행은 직접)
- **단점·한계**: 네이버 화면 변경·보안 정책에 따라 입력이 막힐 수 있음 · 확장 덮어쓰기 필요 · 랭킹 글감은 네이버 비공식 주소라 바뀌면 멈출 수 있음 · 쇼핑 커넥트 링크 자동 수집 없음(직접 붙여넣기)
- **키·계정·주의**: 회원 본인의 AI API 키와 본인 확장 연동 토큰을 사용합니다. 네이버 화면 변화나 보안 정책으로 입력이 막힐 수 있어 발행 성공을 보장하지 않습니다.

#### 네이버 블로그 올인원 자동화 (`naver-blog-allinone`)
- 주소·폴더: https://naver-blog-allinone.buylife.xyz · `naver-blog-allinone/` · v1.60
- **차별점**: 스마트폰으로 찍은 맛집·카페·여행 사진을 AI가 직접 보고 글을 쓰고, 주제 발굴·키워드 조사·서식 원고까지 잇는 네이버 블로그 올인원 프로그램입니다.
- **기능**: 경험·전문성·권위·신뢰(E-E-A-T)를 기준으로 5가지 방향의 주제를 발굴하고, 최신 뉴스와 자동완성 키워드로 경쟁 키워드를 비교합니다. / 올린 사진을 바탕으로 홈판 노출용 감성 스토리나 정보형 SEO 글 중 원하는 모드로 원고를 씁니다. / 네이버 스마트에디터 ONE에 맞는 서식 HTML과 티스토리·워드프레스용 마크다운을 함께 만들고, 전용 크롬 확장으로 글쓰기 화면에 제목과 본문을 입력합니다.
- **장점**: 사진 보고 글쓰기(맛집·카페·여행 사진을 AI가 보고 씁니다) · E-E-A-T 주제 발굴(경험·전문성 기준 5가지 방향을 제안합니다) · 뉴스·키워드 조사(최신 뉴스와 자동완성으로 경쟁 키워드를 비교합니다) · 서식 원고(스마트에디터 서식과 티스토리·워드프레스용 마크다운을 만듭니다)
- **사용 순서**: 1 주제 발굴 → 2 사진·키워드 → 3 원고 작성 → 4 네이버 입력
- **활용 용도**: 맛집·여행 블로거(사진만으로 후기 작성·현장감 있는 글) · 주제 발굴이 어려운 블로거(신뢰받는 글 주제·조사 도구 통합) · 서식까지 맞춘 원고가 필요한 분(편집 시간 단축·읽기 좋은 구성)
- **단점·한계**: Gemini 하나 · 키가 브라우저에 저장되는 구조
- **키·계정·주의**: 모든 기능은 회원 본인의 Google Gemini API 키로 동작하고 키는 내 브라우저에만 저장됩니다. 최종 발행은 회원이 직접 합니다.

#### AI 블로그 작업실 자동화 (`blog-workroom`)
- 주소·폴더: https://blog-workroom.buylife.xyz · `blog-workroom/` · v1.14
- **차별점**: 내 블로그 문체에 맞춰 키워드 발굴부터 초안·검수·이미지까지 한 흐름으로 돕는 네이버 블로그 작업실입니다.
- **기능**: 블로그 주소로 최신 글을 모아 어조·문장·구성·독자를 분석하고, 승인한 스타일과 주제로 검색어 후보를 찾아 월간 검색량·블로그 문서수로 골드·실버 등급을 매겨 보관합니다. / 최신 뉴스·웹 자료에서 새 용어를 찾아 검색 급상승 여부를 확인하고, 같은 주제 블로그의 최근 글 주제와 제목 방식도 분석합니다. / 고른 검색어의 상위 글 5개에서 근거가 확인된 정보만 정리해 직접 승인하면, 그 자료로 제목·구성을 만들고 구간별로 초안을 씁니다. / 문체·작성 원칙·사실·경험 표현·유사 표현·과장 표현을 검수해 최종본을 복사·TXT로 저장하고, 문단에 맞춘 대표·본문 이미지도 만듭니다.
- **장점**: 내 문체 분석(최근 글 5~30개로 어조·문장·구성·독자를 분석해 승인한 스타일로 씁니다) · 골드키워드 검증(AI 후보를 월간 검색량·블로그 문서수로 검증해 등급을 매깁니다) · 근거 확인된 자료만(상위 글 5개에서 근거 구절이 확인된 정보만 남기고 직접 승인합니다) · 6영역 최종 검수(문체·사실·경험·유사·과장 표현을 점검하고 필수 수정이 남으면 저장을 막습니다)
- **사용 순서**: 1 내 블로그 스타일 → 2 키워드·트렌드 찾기 → 3 자료 승인·초안 → 4 검수·이미지
- **활용 용도**: 내 문체를 지키고 싶은 블로거(AI 티 덜 나는 글·블로그 정체성 유지) · 키워드를 근거로 고르는 분(실측 데이터로 선택·노출 가능성 판단) · 정확한 정보가 중요한 분(잘못된 정보 방지·발행 전 품질 점검)
- **단점·한계**: 네이버 검색·검색광고 키가 모두 있어야 키워드·자료 단계를 쓸 수 있음 · 상위 글은 검색 API 정확도순이라 실제 순위와 다를 수 있음 · 유사 이미지 찾기·사용량 통계 없음
- **키·계정·주의**: 회원 본인의 OpenAI 또는 Gemini API 키와 네이버 검색·검색광고 API 키를 사용합니다(이미지는 Gemini 키). 자동 발행은 하지 않으며 검색 순위를 보장하지 않습니다.

#### AI 블로그 콘텐츠 제작 자동화 (`blog-content-maker`)
- 주소·폴더: https://blog-content-maker.buylife.xyz · `blog-content-maker/` · v1.12
- **연결 호환(2026-10-16)**: 새·기존 Supabase 키 변수 이름을 모두 지원. 새 이름 우선·빈 값이면 기존 이름 사용, 안정화 전 기존 변수·키 유지. [공통 지침](SUPABASE_API_KEY_COMPATIBILITY.md).
- **카탈로그(2026-10-16)**: 기존 등록 갱신, 전용 실사 16:9 썸네일·53자 요약·500자/6단락 소개·특징 4개·순서 4단계 반영. 운영 Chrome 17개 검사·모바일 400px 검수 완료. [등록·검수 기록](../blog-content-maker/docs/CATALOG_REGISTRATION.md).
- **실제 검수(2026-10-16)**: `blog-content-maker/extension`을 기본 Chrome에 직접 로드. 운영 API→본인 네이버 편집기의 제목·본문 끝·이모지·태그·이미지 2장·AI 표시·중복 방지와 기존 글 보존 확인, 최종 발행 없음. [검수 기록](../blog-content-maker/docs/VERIFICATION.md).
- **차별점**: 새 주제든 이미 쓴 원고든, 블로그 글과 이미지를 완성하고 발행 전 점검까지 마친 뒤 네이버로 옮기는 콘텐츠 제작 도구입니다.
- **기능**: 주제와 키워드로 제목 10개를 추천받고 정보 정리형·검색 의도형·질문 답변형 등 5가지 방식으로 원고를 쓰며, 기존 글이나 문서 파일은 의미와 사실을 보존해 새 수정본으로 다듬습니다. / 제목·문단·반복 단어·FAQ·태그·이미지·출처를 점검하고 AI 검토 의견을 받아, 원문과 수정 이력을 남긴 채 직접 고칩니다. / 본문 이미지와 제품 합성, 영상용 첫·끝 장면 이미지를 준비하고, ALT 설명과 위치를 조절해 파일로 받거나 전용 크롬 확장으로 빈 네이버 편집기에 입력합니다.
- **장점**: 원문·수정 이력 보존(기존 글·TXT·MD·HTML과 수정본 비교) · 발행 전 점검·AI 검토(문단·단어·FAQ·태그·출처와 실제 경험 확인) · 글에 맞춘 이미지 준비(제품 사진 합성·첫/끝 장면 이미지·설명·삽입 위치) · 파일 저장·네이버 입력(이미지 ZIP·HTML·Markdown 또는 빈 편집기에 입력 후 직접 발행)
- **사용 순서**: 1 키 등록·글감 선택 → 2 원고 작성·수정 → 3 점검·이미지 준비 → 4 내보내기·직접 발행
- **활용 용도**: 원고를 여러 번 고치는 블로거(수정 실수 걱정 없음·버전 비교) · 발행 전 점검이 필요한 분(실수 없는 발행·품질 일정 유지) · 글과 이미지를 함께 준비할 분(작업 흐름 한곳에·입력 시간 단축)
- **단점·한계**: 점검 점수는 네이버 공식이 아님 · 네이버 입력은 확장 필요 · 확장의 표 전달은 행별 텍스트(서식 표 생성 아님)
- **키·계정·주의**: 회원 본인의 Gemini 또는 OpenAI 키를 쓰고, 이미지는 본인 Gemini 키가 필요합니다. 점검 결과는 네이버 공식 점수가 아니며 최종 발행은 회원이 직접 합니다.

### 쓰레드

#### Threads AI 기획 자동화 (`threads-easy-planner`)
- **2026-10-23 v1.49**: 주인님 지시로 **운영에서는 이미지 기능을 숨김**(AIMaster 운영은 다른 Threads 프로그램에 이미지 생성이 있음) — 이미지는 수강생 배포판(ALLA AI)에서만. 보관함 DB 저장은 운영에서도 사용.
- **2026-10-23 v1.48**: 글과 함께 이미지 자동 생성(나노바나나=Gemini 키·GPT Image=OpenAI 키, 4:5/1:1·1~2장, 다운로드·다시 만들기·프롬프트 고치기, 보관함에 글+이미지 30일 저장) — 이미지 생성은 Threads 콘텐츠 운영 방식 이식, 호출은 공용 `gemini-image-client`·`gemini-image-models` 사본. 같은 날 수강생 배포판(독립 모드·`KIT/`) 추가. 운영 DB에 보관함 표가 없던 문제도 해결(그전엔 브라우저에만 저장).
- 주소·폴더: https://threads-easy-planner.buylife.xyz · `threads-easy-planner/` · v1.52
- **차별점**: 복잡한 설정 없이 버튼 하나로 Threads 글 한 편을 기획해 주는, 초보자용 AI 쓰레드 기획 도구입니다.
- **기능**: 주제를 넣거나 [오늘 뭐 쓰지?]로 업종·타깃별 추천 주제 10개를 받고, 가전·살림 주부형·자취생형·워킹맘형 같은 상황별 페르소나 버튼을 누르면 생생한 1인칭 글이 바로 나옵니다. / 피드를 멈추게 하는 첫 문장 훅(자책·부정 명령·썰·논쟁·반전), 4단계 공감 본문, 첫 댓글 CTA, 이어 쓸 후속 아이디어 5개까지 한 번에 완성합니다. / 「더 자극적으로」「더 자연스럽게」 같은 7종 원클릭 다시 쓰기로 문장을 빠르게 바꿔 보고, 휴대폰에서도 같은 흐름으로 씁니다.
- **장점**: 페르소나 원클릭(주부형·자취생형·워킹맘형 버튼으로 1인칭 글을 바로 만듭니다) · 5가지 첫 문장 훅(자책·부정 명령·썰·논쟁·반전 훅으로 시선을 잡습니다) · 글 한 편 세트(공감 본문·첫 댓글 CTA·후속 아이디어 5개까지 만듭니다) · 7종 다시 쓰기(「더 자극적으로」 같은 버튼으로 문장을 바꿉니다)
- **사용 순서**: 1 주제 정하기 → 2 페르소나 선택 → 3 글 확인 → 4 다시 쓰기·복사
- **활용 용도**: Threads를 처음 시작하는 분(첫 글 진입 장벽 해소·계정 콘셉트 바로 정리) · 첫 문장 반응이 약한 분(스크롤을 멈추는 첫 줄·같은 내용 다른 버전) · 댓글로 대화를 이어 가고 싶은 분(댓글 참여 유도·다음 글 소재 미리 확보)
- **단점·한계**: 게시 기능이 없음(기획까지, 이미지는 다운로드해 첨부) · 계정 연동 없음
- **키·계정·주의**: 회원 본인의 AI API 키(OpenAI·Gemini·Claude 중 하나)를 사용하며 모델은 고급 설정에서 고릅니다. 게시는 직접 하며, 이 도구는 글 기획까지 돕습니다.

#### Threads 포스팅 자동화 (`auto-threads-posting`)
- **2026-10-23 v1.32**: 글 첨부 무료 사진 「🔤 영어로」 사전(194단어, 공용 `photo-keywords` 기준)·영어 결과 0장이면 「한국어로 다시 찾기」.
- **2026-10-23 v1.29~v1.30**: 글 첨부 이미지에 📷 무료 사진(Pixabay·Pexels, 회원 본인 키 — 공용 키 항목 재사용, 설정 연결 확인), 공용 기준 코드 `free-photo-search` 사본. 글 이미지 30일 정리(어떤 글에도 쓰이지 않는 파일 + 게시 완료 30일 지난 글의 사진, 글 기록은 유지, 하루 1회), 무료 사진 「🔤 영어로」.
- **2026-10-19 v1.19~v1.21**: 예약 실행 방식 회원 선택(기본 / 본인 cron-job.org, 전체 일시정지·재개), 예약 글 중복 발행 방지·24시간 지난 예약은 실패 처리, 다른 Threads 프로그램에서 연결한 계정 함께 사용.
- 주소·폴더: https://auto-threads-posting.buylife.xyz · `threads/` · v1.37 · FREE (예약 게시 자동 실행 5분 간격)
- **차별점**: 글감 수집부터 AI 초안, 즉시·예약 게시까지 Threads 운영의 기본 흐름을 한곳에서 하는 포스팅 자동화입니다.
- **기능**: 카테고리를 정해 글감을 수집하면 AI가 게시글 주제와 초안을 만들어 분류해 두고, 수집 없이 바로 글을 쓸 수도 있습니다. / 이미지 파일 업로드·이미지 주소·무료 사진(Pixabay·Pexels) 검색으로 최대 20장까지 붙여 캐러셀 게시글을 만들고, 즉시 게시·날짜·시간 예약 게시·임시저장 중에서 고릅니다. 예약은 5분 간격으로 자동 실행되며, 실행 방식은 기본 또는 회원 본인 cron-job.org 중에서 고릅니다. / 대시보드에서 임시저장·예약·게시 완료·실패 현황과 다가오는 예약을 한눈에 보고, 실패하면 오류 원인이 함께 기록됩니다. 쓰이지 않는 글 이미지는 30일 뒤 자동으로 정리됩니다.
- **장점**: 카테고리 글감 수집(카테고리별로 글감을 모아 AI 초안을 만듭니다) · 이미지·캐러셀(파일·주소·무료 사진으로 최대 20장을 붙입니다) · 즉시·예약 게시(바로 올리거나 날짜·시간을 예약하고, 같은 글은 한 번만 올라갑니다) · 상태 대시보드(예약·완료·실패 현황과 오류 원인을 봅니다)
- **사용 순서**: 1 계정 연결 → 2 글감 수집 → 3 글 작성·이미지 붙이기 → 4 즉시·예약 게시
- **활용 용도**: Threads를 꾸준히 운영할 분(매일 게시 유지·기본 기능에 집중) · 이미지 게시물이 필요한 분(시선 끄는 게시물·추가 도구 불필요) · 게시 현황을 보고 싶은 운영자(실패 게시 바로 확인·운영 현황 한눈에)
- **단점·한계**: 500자 넘는 글을 댓글(타래)로 이어 주는 기능 미구현 · 여러 계정 운영 기능 없음 · 무료 사진은 JPEG·PNG만 가져옴
- **키·계정·주의**: 회원 본인의 Meta 앱과 Threads 계정을 연결하고, AI 키(OpenAI·Gemini·Perplexity)도 본인 것을 씁니다. 무료 사진은 회원 본인 Pixabay·Pexels 키로 찾습니다. 운영자 계정이나 키로 대신 게시하지 않습니다.

#### Threads 댓글자동화 (`threads-comment-reply`)
- **2026-10-20 v1.14~v1.15**: 텔레그램 연동 확인이 메시지를 못 찾던 문제 수정(`allowed_updates`), 메인 사이트 공지 띠.
- **2026-10-21 v1.16~v1.24**: 대시보드 검토 대기 목록(글 앞부분·게시물 묶음 바로가기)·「📊 최근 7일 응대」 그래프(막대를 누르면 그날 답한 목록), 동시 승인에도 한 번만 게시되는 이중 게시 방지, 통합 받은편지함 연결.
- **2026-10-23 v1.26~v1.27**: 자동 댓글 수집 실행 방식 회원 선택(기본 5분 / 본인 cron-job.org) — 그전엔 예약 모니터링을 켜도 실제로 돌지 않던 문제 해결, 모니터링 시작 시각 한국 시간 저장.
- 주소·폴더: https://threads-comment-reply.buylife.xyz · `threads-comment-reply/` · v1.29 (쓰레드 모노 다크)
- **화면(v1.10)**: 계정 대시보드 · 쓰레드 답글 모양 검토 화면 · 사이드바 대기 수 배지 · 휴대폰 ☰ · 그림 매뉴얼
- **차별점**: 내 쓰레드 게시물에 달린 댓글마다 AI가 자연스러운 답글 초안을 만들고, 내가 확인한 뒤 올리는 댓글 관리 도구입니다.
- **기능**: 댓글마다 서로 다른 답글을 쓰고 알리고 싶은 링크도 넣습니다. 게시물별 최근 댓글 20개까지만 가져와 무리하게 몰아서 처리하지 않으며, 모니터링을 켜면 5분 간격으로 새 댓글을 자동으로 모읍니다(실행 방식은 기본 또는 회원 본인 cron-job.org). / 답글은 [답변승인]을 눌러야 올라가고, 텔레그램 알림에서 바로 승인할 수도 있습니다. 웹·텔레그램·자동 게시가 겹쳐도 한 댓글에는 한 번만 게시됩니다. / 자동 게시는 기본으로 꺼져 있고, 위험 안내에 동의해야 켤 수 있으며 켜도 댓글마다 새로 만든 답글만 게시합니다. 대시보드에서 검토 대기 댓글과 최근 7일 응대 건수를 봅니다.
- **장점**: 댓글마다 다른 답글(댓글에 맞춘 답글과 링크를 씁니다) · 승인 후 게시([답변승인]을 눌러야 올라가고, 중복 게시를 막습니다) · 텔레그램 승인(알림에서 바로 승인합니다) · 자동 댓글 수집(모니터링을 켜면 5분마다 새 댓글을 모읍니다) · 7일 응대 그래프(날짜별 응대 건수와 그날 답한 목록을 봅니다)
- **사용 순서**: 1 계정·키 연결 → 2 댓글 가져오기(직접·자동 모니터링) → 3 답글 검토 → 4 승인·게시
- **활용 용도**: 댓글 응대가 밀리는 Threads 운영자(빠른 대화 응대·참여도 유지) · 제휴 링크를 안내하는 분(댓글 전환 유도·문의 응대 간편화) · 검토 후 게시를 원하는 분(계정 안전 운영·휴대폰 승인)
- **단점·한계**: 게시물별 최근 댓글 20개까지만 · Meta 앱 준비 필요
- **키·계정·주의**: 회원 본인의 Meta 앱과 쓰레드 계정, 본인 AI 키(OpenAI·Gemini·Claude)를 사용합니다. 과도한 답글은 쓰레드 이용 제한을 받을 수 있습니다.

#### Threads 쇼핑제휴 자동화 (`threads-affiliate-poster`)
- 주소·폴더: https://threads-affiliate-poster.buylife.xyz · `threads-affiliate-poster/` · v1.88
- **2026-10-22 v1.81**: AI 상세페이지 자동화에서 상세페이지 섹션 이미지 1장 가져오기(비공개 저장소 위치만 받아 본인 폴더 확인 후 공개 저장소로 복사, 본문 초안 상품명·특징) — 배포 대기.
- **차별점**: 상품 검색이나 URL만으로 쇼핑 제휴 링크가 들어간 쓰레드 홍보 글을 만들어 발행하는 쇼핑제휴 자동화입니다.
- **기능**: 쿠팡파트너스와 알리익스프레스는 상품 검색이나 상품 URL만 넣으면 제휴 링크가 자동으로 만들어지고, 네이버 브랜드커넥트는 직접 발급한 링크를 등록해 씁니다. / AI가 제목 10자·본문 450자 이내의 쓰레드 글에 제휴 링크를 자연스럽게 넣어 주고, 상세페이지 자동화 결과를 참고해 더 풍부한 글을 만들 수도 있습니다. / 이미지도 함께 만들고, 즉시 게시하거나 원하는 시간에 예약 게시합니다.
- **장점**: 제휴 링크 자동(쿠팡파트너스·알리 링크를 자동으로 만듭니다) · 홍보 글 작성(링크를 자연스럽게 넣은 쓰레드 글을 씁니다) · 상세 정보 활용(상세페이지 결과를 참고해 글을 풍부하게 합니다) · 즉시·예약 게시(이미지와 함께 바로 또는 예약 게시합니다)
- **사용 순서**: 1 계정·키 연결 → 2 상품 찾기 → 3 글 만들기 → 4 게시
- **활용 용도**: 쿠팡파트너스·알리 제휴 마케터(링크 작업 자동화·수익형 게시 꾸준히) · 상품 글쓰기가 막히는 분(상품 특징 정리·광고 티 덜 나는 글) · 게시 시간을 나누는 운영자(노출 시간 최적화·운영 부담 감소)
- **단점·한계**: 제휴 키(쿠팡·알리) 준비 필요 · 브랜드커넥트는 링크 직접 등록
- **키·계정·주의**: 회원 본인의 Meta 앱·쓰레드 계정과 쿠팡파트너스·알리익스프레스 키, 본인 AI 키를 사용합니다. 제휴 글에는 광고·제휴 사실을 밝혀야 합니다.

#### Threads 콘텐츠 운영 자동화 (`threads-content-ops`)
- **2026-10-23 v2.18~v2.19**: 보관함 초안 수정 중 무료 사진 추가·빼기, 미디어 저장소를 전용 공개 버킷 `threads-content-ops-media`로(옛 `ai-image-generations` 비공개 전환 대응).
- **2026-10-23 v2.17**: 작성 탭 글 첨부 미디어에 📷 무료 사진(Pixabay·Pexels, 회원 본인 키, 🔤 영어로·한국어로 다시 찾기), 공용 `free-photo-search`·`photo-keywords` 사본.
- 주소·폴더: https://threads-content-ops.buylife.xyz · `threads-content-ops/` · v2.25
- **v2.15 (2026-10-23)**: 「Threads AI 기획」(`threads-easy-planner`)의 사진·영상 보고 글쓰기(사진 최대 5장·영상 5컷, OpenAI·Claude·Gemini, 「보이는 것만 쓰기」 안내)와 요일·시간대 추천 주제를 「콘텐츠 생성」에 합침. 기획 앱은 기획만 필요한 회원용으로 **독립 유지**(주인님 결정). 근거 `docs/analysis-threads-consolidation-20261023/REPORT.md`
- **차별점**: 여러 Threads 계정을 웹에서 운영하며, 떡상 글감 수집부터 AI 초안·쇼핑제휴 상품·검토·발행 이력까지 계정별로 관리하는 운영 도구입니다.
- **기능**: 떡상한 콘텐츠를 수집해 글감을 모으고, 계정 콘셉트(페르소나 카드)로 주제·시점·말투·타깃 독자를 불러와 AI 초안을 만듭니다. 직접 겪은 경험이나 참고 글도 함께 반영합니다. / 쇼핑제휴 상품은 쿠팡 API 키가 없어도 쿠팡파트너스 링크 생성 결과를 붙여 넣으면 상품명과 사진을 채워 등록할 수 있습니다. / 계정마다 상품과 콘텐츠 보관함, 검토·발행 이력을 따로 관리하고, 발행은 회원이 직접 설정하고 확인한 경우에만 이뤄집니다.
- **장점**: 떡상 글감 수집(반응 좋은 콘텐츠를 모아 글감으로 씁니다) · 계정 콘셉트(페르소나 카드로 말투·타깃을 불러옵니다) · 쇼핑제휴 상품(쿠팡 키 없이도 상품을 등록합니다) · 계정별 이력(여러 계정의 검토·발행 이력을 따로 관리합니다)
- **최근 추가 (지도 보완 2026-10-23 2차)**: 사용 매뉴얼(/guide)·모바일 메뉴(v1.96) · 이미지 호출·유튜브 조회를 공용 기준 코드로(v1.99~v2.01) · 예약 발행 실행 방식 선택(기본 Vercel / 본인 cron-job.org, v2.07~v2.08)·실패 시 상태 되돌리기(v2.10·v2.12·v2.14) · 날짜·예약 시각 한국 시간 표시(v2.06·v2.09) · 다른 Threads 프로그램 연결 계정 자동 가져오기(v2.11) — 근거 `threads-content-ops/AGENTS.md`
- **사용 순서**: 1 계정 연결 → 2 글감 수집 → 3 콘텐츠 생성 → 4 검토·발행
- **활용 용도**: 여러 Threads 계정을 운영하는 분(계정 혼선 방지·계정별 성과 확인) · 반응 좋은 글감이 필요한 분(검증된 소재 활용·초안 작성 시간 단축) · 콘텐츠와 쇼핑제휴를 함께하는 분(수익화 연결·운영 도구 통합)
- **단점·한계**: 기능이 많아 처음 설정이 복잡(다른 Threads 프로그램에서 연결한 계정은 자동으로 가져옴, v2.11) · Meta 앱 준비 필요
- **키·계정·주의**: 회원 본인의 Meta 앱과 Threads 계정, 본인 AI 키를 사용하고 쿠팡·알리익스프레스 키는 선택입니다. 제휴 글에는 광고·제휴 사실을 밝혀야 합니다.

### 유튜브

#### YOUTUBE 트렌드 분석 (`youtube-viral-studio`) — 옛 이름 YOUTUBE VIRAL FINDER
- **2026-10-20 v1.20~v1.21 병합 C(YOUTUBE CHANNEL CONSULTANT 흡수)**: 채널 분석(`/channel-analysis`, 인기 점수·업로드 주기 차트)·키워드 분석(`/keyword-analysis`, 점유율·게시 시기)·AI 리포트(경쟁 전략·성장 과정·채널 진단, `/api/ai/analyze`)·JSON/CSV 내보내기가 들어옴. 진단 코드는 `src/lib/consultant/youtube/`(이름 겹침 분리). 메뉴 「🔥 트렌드 발굴 / 📊 채널·키워드 진단」, 공략 채널은 「황금·공략 채널 발굴」 하나, 이름 「YOUTUBE 트렌드 분석」, 공지 띠. 공용 기준 코드 2개의 **기준**이 이 폴더로 이동. 권한·요금 그대로, 회원 본인 키. 옛 주소 https://youtube-channel-consultant.buylife.xyz 는 이동·API 전달.
- **현재 사용 순서**: 1 키 등록 → 2 트렌드 발굴(떡상 쇼츠·급상승·황금·공략 채널·원본 찾기) → 3 채널·키워드 진단 → 4 즐겨찾기·CSV·AI 리포트
- **단점·한계(합친 뒤)**: YouTube API 일일 할당량 · 채널·키워드 분석 결과는 저장 안 함(내보내기·즐겨찾기로 보관) · AI 리포트는 별도 AI 키
- 주소·폴더: https://youtube-viral-studio.buylife.xyz · `youtube-viral-studio/` · v1.24 (유튜브 다크 콘솔 — 스튜디오 변형) · 황금 채널 계산은 공용 기준 코드 `youtube-golden-engine` 사본(2026-10-17, `docs/SHARED_MODULES.md`)
- **화면(v1.13)**: 대시보드(기능 바로가기·키 상태·무료 한도·즐겨찾기 수, API 호출 없음) · 휴대폰 ☰ 메뉴 · 매뉴얼에 등급 기준표
- **차별점**: 조회수가 터진 유튜브 영상과 채널을 찾아 벤치마킹하도록 돕는 떡상 영상 발굴 도구입니다.
- **기능**: 키워드로 쇼츠를 찾으며 소형 채널만 걸러 내고, 구독자 대비 조회수 배수·시간당 조회수(VPH)·떡상 점수로 정렬해 지금 터지는 영상을 봅니다. / 구독자 1만 명 이하인데 평균 조회수가 높은 황금 채널을 발굴하고, 한국 실시간 급상승 영상을 시간당 조회수 순으로 확인합니다. / 쇼츠 주소로 같은 채널의 원본 풀영상을 찾아 주고, 영상 카드에서 AI로 대본의 후킹·유지력을 분석합니다. 마음에 드는 영상·채널은 즐겨찾기에 저장해 CSV로 내려받습니다.
- **장점**: 떡상 쇼츠 발굴(소형 채널에서 구독자 대비 조회수가 터진 쇼츠를 찾아 줍니다) · 황금 채널 찾기(구독자는 적은데 평균 조회수가 높은 채널을 발굴합니다) · 실시간 급상승 순위(한국 급상승 영상을 시간당 조회수(VPH) 순으로 봅니다) · 원본 풀영상 찾기(쇼츠 주소로 같은 채널의 원본 롱폼을 찾아 줍니다)
- **사용 순서**: 1 YouTube 키 등록 → 2 키워드 검색 → 3 지표로 정렬 → 4 저장·분석
- **활용 용도**: 쇼츠 소재를 찾는 유튜버(검증된 소재 발굴·트렌드 빠른 포착) · 작은 채널로 시작하는 분(현실적인 벤치마크 대상·니치 주제 발견) · 급상승 흐름을 보는 기획자(이슈 원본 추적·기획 회의 자료 확보)
- **단점·한계**: YouTube API 일일 할당량에 묶임 · AI 대본 분석은 별도 AI 키 필요
- **키·계정·주의**: 회원 본인의 YouTube Data API 키(구글 클라우드 무료 발급)를 사용하고, AI 분석은 본인 OpenAI 또는 Gemini 키가 있을 때 씁니다.

#### YOUTUBE 플레이리스트 자동화 (`playlist-channel-studio`)
- **2026-10-21 v1.17**: 영상 만들기에 곡별 가사 층(.srt/.lrc 곡마다·같은 이름 자동 짝, 지금 줄+다음 줄, 색/노래방 채움) + 세로 9:16 MP4(배경 잘라 맞춤). 가사 읽기는 공용 `lyric-timing` 사본(기준 lyric-video-studio). — 옛 이름 플레이리스트 채널 제작 자동화
- **2026-10-20 v1.15~v1.16 병합 E(Youtube Playlist 자동화 흡수)**: 「영상 만들기」(`/video`) — 음악·배경 넣기(곡 파일·배경 이미지/영상·AI 배경 `/api/generate-bg`)·편집(스펙트럼 10·파티클·필터·오버레이)·브라우저 1080p MP4 내보내기(`src/lib/render/`, 라이브러리 mp4-muxer·gifenc·gifuct-js)·챕터 타임스탬프. 메뉴 ① 새 플레이리스트 → ② 영상 만들기 → ③ 내 프로젝트, 이름 「YOUTUBE 플레이리스트 자동화」, 공지 띠. 주소 https://playlist-maker.buylife.xyz, 옛 주소 https://youtube-playlist.buylife.xyz 는 `/video`로 이동·API 전달. 권한 143명 동일.
- **2026-10-21 v1.18~v1.21**: MP4 스펙트럼·저음 효과를 실제 소리로(미리보기와 같은 결과), 음악(SUNO) 자동화 곡 여러 개·시간 가사 가져오기·커버 배경, MP4에 GIF 스티커.
- **2026-10-21 v1.22~v1.26**: 유튜브 바로 올리기(비공개·예약 공개, 곡별 챕터 설명)·배경 그림 또는 「AI 썸네일·SEO 자동화」 그림을 썸네일로 지정, 올릴 채널 고르기, 곡 끌어서 순서 바꾸기.
- **2026-10-23 v1.27**: AI 음악 스튜디오에서 보낸 곡 가져오기(최대 20곡, Lyria 시간 가사 연결).
- **현재 사용 순서**: 1 장르·제목 → 2 Suno 프롬프트·가사·썸네일 → 3 Suno·AI 음악 스튜디오에서 곡 만들기(외부) → 4 영상 만들기·MP4·유튜브 업로드
- **2026-11-13 v1.39~v1.41**: 유튜브 올리기 기록 저장(회원 채널에 실제로 있는지 확인 뒤 저장, 「📋 내가 올린 영상」) · 「📨 업무 워크스페이스로」 보내기(받은 업무 → 콘텐츠 캘린더) · 30일 자동 정리(프로젝트·썸네일·올리기 기록, 관리자·시험 계정 제외).
- 주소·폴더: https://playlist-maker.buylife.xyz · `playlist-channel-studio/` · v1.44
- **차별점**: 장르만 고르면 유튜브 플레이리스트 채널 영상 한 편에 필요한 제목·음악 프롬프트·가사·설명·썸네일을 만들고, 완성곡으로 MP4 영상을 만들어 유튜브에 올리는 데까지 한곳에서 하는 도구입니다.
- **기능**: 제목 10개 중에서 고르면 그 제목에 맞춘 Suno 5.0 스타일 프롬프트 3종과 곡별 가사를 씁니다. 5개 언어와 이중 언어, 1~20곡, 곡 구조 15종, 연주곡 모드를 고를 수 있습니다. 유튜브 설명글, 해시태그 5개, 검색 키워드 15개도 함께 만들고, 7가지 스타일의 썸네일 배경에 14종 글꼴로 제목 글자를 얹어 저장합니다. / 「영상 만들기」에서 곡 파일이나 음악(SUNO) 자동화·AI 음악 스튜디오의 완성곡을 가져와 순서를 정하고, 배경(이미지·영상·AI 배경·앨범 커버)·실제 소리에 반응하는 스펙트럼·곡별 가사·GIF 스티커를 얹어 브라우저에서 1080p 가로 또는 세로 9:16 MP4로 만듭니다. / 만든 MP4를 회원 본인 유튜브 채널에 비공개·예약 공개로 바로 올리고, 곡별 챕터 설명과 썸네일 지정까지 처리합니다. 프로젝트는 내 계정에 최대 30개 저장됩니다.
- **장점**: 제목 10개 추천(장르에 맞는 플레이리스트 제목을 제안합니다) · Suno 프롬프트·가사(스타일 프롬프트 3종과 곡별 가사를 씁니다) · 업로드 문구·글자 썸네일(설명글·해시태그·키워드와 제목 글자 썸네일을 만듭니다) · 브라우저 MP4(실제 소리 스펙트럼·곡별 가사를 넣어 가로·세로 영상을 만듭니다) · 유튜브 바로 올리기(챕터 설명과 썸네일을 함께 지정합니다)
- **사용 순서**: 1 장르·제목 고르기 → 2 가사·문구·썸네일 → 3 곡 가져와 영상 만들기 → 4 MP4 내보내기·유튜브 업로드
- **활용 용도**: 플레이리스트 채널 운영자(채널 운영 반복 작업 단축·검색되는 제목 후보) · Suno로 곡을 채우는 분(분위기 통일된 곡 제작·가사 작성 부담 감소) · 썸네일까지 혼자 만드는 분(디자인 툴 없이 완성·채널 톤 통일)
- **단점·한계**: 음악은 직접 만들지 않음(외부 Suno·AI 음악 스튜디오 곡을 가져옴) · MP4는 브라우저에서 만들어 PC 성능과 지원 브라우저(크롬 계열)에 따라 시간이 달라짐 · 썸네일 글자 위치는 고정 레이아웃 위주 · 화면 언어는 한국어만
- **키·계정·주의**: 회원 본인의 Gemini·OpenAI·Claude API 키로 동작합니다. 실제 음악 생성은 회원 본인의 Suno 계정에서 진행하고, 유튜브 업로드는 회원 본인 Google 앱과 본인 채널로만 합니다.

#### AI 썸네일·SEO 자동화 (`thumbnail-master`) — 옛 이름 AI 썸네일 마스터 자동화
- **2026-10-20 v1.08~v1.09 병합 D(AI 유튜브 썸네일 프로 흡수)**: 「SEO 전략」(`/seo`, 서버 API `/api/seo/strategy`) — 대본·txt/md → 호기심·가치·스토리 3전략별 제목·SEO 설명·해시태그·스튜디오 태그(500자)·고정 댓글·연출안(항목별 복사) + 공통 메타데이터, 「이 전략으로 썸네일 만들기」로 프로젝트 생성 연결. 키는 서버에서만(프로의 키 원문 브라우저 전달 방식 폐기), 이름 「AI 썸네일·SEO 자동화」. 프로 역분석은 미이식. 공지 띠는 Tailwind 없어 미적용. 옛 주소 https://seo-thumbnail-pro.buylife.xyz 는 `/seo`로 이동, 프로 전용 회원 5명 권한 부여.
- **현재 사용 순서**: 1 키 등록 → 2 SEO 전략 → 3 주제·피사체·타겟·A/B 문구 → 4 썸네일 생성·수정·다운로드
- 주소·폴더: https://thumbnail-master.buylife.xyz · `thumbnail-master/` · v1.20
- **차별점**: 영상 주제와 시청 타겟만 정하면, 서로 다른 전략의 문구가 들어간 유튜브 썸네일 A/B 2종을 한 번에 만들어 주는 도구입니다.
- **기능**: 주제(또는 대본 파일), 시청 타겟(10대~시니어), 등장 피사체를 정하면 AI가 직관형 A안과 호기심형 B안의 메인·서브 문구와 이미지 구성을 제안합니다. / 확정하면 문구가 들어간 16:9 썸네일 2종을 동시에 만들고, 테두리(단색·네온·손그림)·채널명 브랜딩·글자 없는 배경·1K·2K 해상도를 고를 수 있습니다. / 지시문으로 수정을 요청하거나 이전 버전으로 되돌리고, 프로젝트를 최대 30개 저장해 JPG로 내려받습니다.
- **장점**: 타겟별 문구(10대~시니어 시청 타겟에 맞춘 메인·서브 문구를 제안합니다) · A/B 2종 동시 생성(직관형과 호기심형 썸네일을 한 번에 만듭니다) · 테두리·브랜딩(단색·네온·손그림 테두리와 채널명을 넣습니다) · 수정·되돌리기(지시문으로 고치고 이전 버전으로 돌아갑니다)
- **사용 순서**: 1 주제·타겟 입력 → 2 A/B 전략 확인 → 3 썸네일 생성 → 4 수정·저장
- **활용 용도**: 클릭률을 높이고 싶은 유튜버(A/B 테스트 바로 시작·타겟별 후킹 문구) · 채널 브랜딩을 유지하는 분(채널 일관성·반복 디자인 작업 감소) · 썸네일을 여러 번 고치는 분(실패 걱정 없는 수정·버전 비교)
- **단점·한계**: 이미지 속 글자 맞춤법을 AI가 틀릴 수 있음 · 16:9 위주
- **키·계정·주의**: 회원 본인의 Google Gemini API 키로 동작합니다. 이미지 안 글자는 AI가 그리므로 맞춤법과 모양을 확인한 뒤 사용하세요.

#### YOUTUBE CHANNEL CONSULTANT (`youtube-channel-consultant`)
- **병합됨 → `youtube-viral-studio`(YOUTUBE 트렌드 분석, 2026-10-20)**: 모든 기능이 합친 앱으로 이동, 카탈로그 노출 중지, 옛 주소는 이동·API 전달(v1.11). 아래 카드는 병합 전 기록. 분석 `docs/analysis-youtube-consolidation-20261020/REPORT.md`.
- 주소·폴더: https://youtube-channel-consultant.buylife.xyz · `youtube-channel-consultant/` · v1.11 (유튜브 다크 콘솔 — 스튜디오 변형) · 공략 채널 계산은 공용 기준 코드 `youtube-golden-engine`의 **기준**(2026-10-17, `docs/SHARED_MODULES.md`)
- **화면(v1.07)**: 유튜브 다크 통일(VIRAL FINDER·댓글자동화와 같은 디자인) · 숫자 읽는 법이 있는 그림 매뉴얼 신설
- **차별점**: 유튜브 채널과 키워드를 분석해 성장 인사이트와 공략할 채널을 찾아 주는 채널 컨설턴트입니다.
- **기능**: 채널 이름·@핸들·주소를 넣으면 구독자·총 조회수·업로드 주기를 보여 주고, 최근 영상 50·100·200개의 인기 점수와 쇼츠·일반 영상 비율을 차트와 목록으로 진단합니다. / 키워드를 넣으면 검색된 영상의 조회수·좋아요·댓글, 채널 점유율, 게시 시기를 분석하고, 구독자는 적은데 평균 조회수가 높은 소형 고효율 채널을 찾아 줍니다. / AI가 경쟁 전략·채널 성장 과정·채널 진단과 영상 요약을 정리하고, 결과는 JSON·CSV로 내보낼 수 있습니다.
- **장점**: 채널 정밀 진단(구독자·조회수·업로드 주기와 최근 영상 인기 점수를 차트로 봅니다) · 키워드 시장 분석(검색 영상의 조회·반응·채널 점유율·게시 시기를 분석합니다) · 공략 채널 발굴(구독자 대비 평균 조회수가 높은 소형 채널을 찾습니다) · AI 컨설팅(경쟁 전략·성장 과정·채널 진단을 AI가 정리합니다)
- **사용 순서**: 1 키 등록 → 2 채널 분석 → 3 키워드 분석 → 4 AI 리포트
- **활용 용도**: 채널 성장이 정체된 유튜버(문제 원인 파악·실행할 개선안) · 새 주제로 채널을 여는 분(주제 선정 실패 줄이기·수요 있는 키워드) · 벤치마킹 대상을 찾는 분(현실적 목표 설정·성공 패턴 참고)
- **단점·한계**: YouTube API 할당량 한계 · 분석 결과를 서버에 저장하지 않음
- **키·계정·주의**: 회원 본인의 YouTube Data API 키가 필수이고, AI 분석용 Gemini·OpenAI·Claude 키는 선택입니다. 분석 결과는 서버에 저장하지 않습니다.

#### 쇼츠 떡상 분석·대본 자동화 (`shorts-viral-studio`)
- 주소·폴더: https://shorts-viral-studio.buylife.xyz · `shorts-viral-studio/` · v2.0
- **차별점**: 떡상한 유튜브 쇼츠를 찾아 왜 터졌는지 분석하고, 그 공식으로 새 소재·대본·제작 프롬프트까지 한 흐름으로 만드는 쇼츠 제작 도구입니다.
- **기능**: 조회수÷구독자, 채널 평균 대비, 조회 속도로 떡상 등급을 계산해 작은 채널에서 터진 쇼츠를 찾아 줍니다. / Gemini는 영상을 직접 보고(GPT·Claude는 지표와 댓글로 추정) 훅·전개·연출 공식을 분석하고, 그 공식으로 새 소재 6개를 제안합니다. / 씬당 한 문장 원칙의 대본과 Midjourney·AI 영상·Suno용 프롬프트를 만들고, 프로젝트는 30일간 저장되어 .md 파일로 내보냅니다.
- **장점**: 떡상 등급 계산(조회수÷구독자·채널 평균 대비·조회 속도로 등급을 매깁니다) · 영상 직접 분석(Gemini가 영상을 보고 훅·전개·연출 공식을 찾습니다) · 새 소재 6개(찾은 공식으로 새 소재를 제안합니다) · 대본·제작 프롬프트(씬별 대본과 이미지·영상·BGM 프롬프트를 만듭니다)
- **사용 순서**: 1 쇼츠 검색 → 2 공식 분석 → 3 소재 고르기 → 4 대본·프롬프트
- **활용 용도**: 떡상 공식을 알고 싶은 쇼츠 제작자(성공 요인 분석·감이 아닌 근거) · 다음 소재가 필요한 분(검증된 패턴 응용·소재 고갈 해소) · 바로 제작에 들어갈 분(기획부터 제작까지·작업 단계 단축)
- **단점·한계**: GPT·Claude는 영상을 직접 보지 못하고 추정 분석 · 프로젝트 30일 보관
- **키·계정·주의**: 회원 본인의 YouTube Data API 키와 AI 키(GPT·Claude·Gemini 중 하나 이상)를 사용합니다. 분석은 참고용이며 조회수를 보장하지 않습니다.

#### YOUTUBE Shots(이미지 스토리) 자동화 (`auto-shorts-posting`)
- **2026-10-21 v1.24~v1.26**: 「브라우저에서 만들기(무료, 기본)」 — 본인 OpenAI 음성(`gpt-4o-mini-tts`)+장면 이미지(느린 확대)+노란 자막+배경음악을 브라우저에서 MP4로 합성(공용 `browser-mp4-encoder`), 저장소 `shots-videos`에 저장·30일 자동 삭제, JSON2Video는 「② 고급 합성」 선택으로.
- **2026-10-21 v1.27~v1.28**: 배경음악 파일 확실히 보관(임시 주소 저장 안 함)·브라우저 만들기 음성 보관·재사용(다시 만들 때 OpenAI 0회·시간 절반), 유튜브 올리기 공개 범위(비공개 기본)·예약 공개.
- 주소·폴더: https://shots.buylife.xyz · `shots/` · v1.52
- **2026-10-22 v1.32 장면 AI 영상**: 장면 이미지를 첫 화면으로 5~10초 AI 영상(기본 Gemini, 선택 Replicate·fal, 단가 표시, 다음 장면과 이어 붙이기), 「브라우저에서 만들기」에 영상 장면 반영. 공용 기준 코드 `ai-video-*`(기준 ai-image-studio) 사본.
- **차별점**: 주제 수집부터 장면 이미지·배경음악·영상 제작, 쇼츠·릴스 업로드까지 한 흐름으로 만드는 이미지 스토리 쇼츠 자동화입니다.
- **기능**: 뉴스 URL·RSS·실시간 트렌드 검색으로 쇼츠 주제를 모으면, AI가 스토리와 6장면의 대사·이미지 프롬프트를 만들어 줍니다. / 장면별 이미지는 나노바나나로, 배경음악은 Suno로 만들고, 단계마다 결과를 검토하고 고치며 진행합니다. / 완성된 소재를 내레이션·자막과 합쳐 최종 영상으로 만든 뒤 유튜브 쇼츠와 인스타그램 릴스에 올립니다.
- **장점**: 쇼츠 주제 수집(뉴스·RSS·트렌드로 주제를 모읍니다) · 6장면 스토리(장면별 대사와 이미지 프롬프트를 만듭니다) · 이미지·음악(나노바나나 이미지와 Suno 배경음악을 만듭니다) · 쇼츠·릴스 업로드(완성 영상을 유튜브·인스타에 올립니다)
- **사용 순서**: 1 주제 수집 → 2 대본 → 3 이미지·음악 → 4 영상·업로드
- **활용 용도**: 얼굴 없이 쇼츠를 만드는 분(촬영·편집 없이 제작·음악까지 자동) · 쇼츠와 릴스를 같이 하는 분(채널 동시 운영·업로드 반복 감소) · 소재가 필요한 채널 운영자(소재 고갈 해소·제작 흐름 자동화)
- **단점·한계**: 키·계정이 많이 필요(AI·Suno·유튜브·인스타 — 영상 합성 키는 v1.24부터 선택) · 6장면 고정 · 브라우저 만들기는 크롬·엣지에서 탭 유지 필요 · Suno 배경음악 주소가 임시라 며칠 뒤 만료(만료되면 음악 없이 만듦)
- **키·계정·주의**: AI·Suno 키와 유튜브·인스타그램 연동 계정은 모두 회원 본인 것을 사용합니다. JSON2Video 고급 합성은 선택, 완성 영상은 30일 보관 후 자동 삭제.

#### 유튜브 댓글자동화 (`youtube-auto-reply`)
- **2026-10-23 v1.30**: 모니터링 시작 시각을 한국 시간으로 읽도록 수정(예전엔 9시간 늦게 저장돼 그 사이 댓글을 건너뜀), 7일 그래프 글자 한 단계 크게, 30일 정리 회원별 기록.
- **2026-10-21~22 v1.21~v1.29**: 대시보드 검토 대기 목록에 영상 썸네일·영상 묶음 바로가기, 이중 게시 방지(처리 중 선점), 통합 받은편지함 링크(대시보드·텔레그램 알림), 「📊 최근 7일 응대」 그래프와 날짜별 답한 목록.
- **2026-10-20 v1.12~v1.18**: 예약 모니터링 실행 방식 회원 선택(AIMaster 기본 또는 내 cron-job.org)·일시정지/재개, 공용 YouTube 연결 저장(다른 YouTube 프로그램 권한 함께 받기 선택).
- **2026-10-20 v1.19~v1.20**: 텔레그램 연동 확인이 메시지를 못 찾던 문제 수정(`allowed_updates`), 메인 사이트 공지 띠.
- 주소·폴더: https://youtube-auto-reply.buylife.xyz · `youtube-auto-reply/` · v1.33 (유튜브 다크 콘솔 — 스튜디오 댓글 콘솔 변형)
- **화면(v1.09)**: 채널 대시보드(지표·연결 상태·대기 댓글) · 유튜브 댓글 모양 검토 화면(아바타·들여쓴 답글 초안) · 사이드바 대기 수 배지 · 그림 매뉴얼
- **차별점**: 내 유튜브 채널의 모든 영상 댓글에 AI가 자연스러운 답글 초안을 만들고, 내가 확인한 뒤 올리는 댓글 관리 도구입니다.
- **기능**: 댓글마다 서로 다른 답글을 쓰고 알리고 싶은 링크도 넣습니다. 기본은 채널의 모든 영상에 적용되고, 원하지 않는 영상만 따로 끌 수 있습니다. / 답글은 [답변승인]을 눌러야 올라가고 텔레그램 알림에서 바로 승인할 수도 있으며, 영상별 최근 댓글 20개까지만 가져와 몰아서 처리하지 않습니다. 웹·텔레그램·통합 받은편지함에서 동시에 승인해도 한 번만 게시됩니다. / 대시보드에서 검토 대기 댓글을 영상 썸네일과 함께 보고 눌러서 그 영상 묶음으로 바로 가며, 최근 7일 응대 그래프의 막대를 누르면 그날 답한 댓글과 답글을 봅니다. / 예약 모니터링은 AIMaster 기본 실행이나 회원 본인 cron-job.org 중 고르고 일시정지·재개할 수 있습니다. 답글을 쓰는 AI는 OpenAI·Claude·Gemini 중에서 고르며, 고른 모델의 키 하나만 등록하면 됩니다.
- **장점**: 채널 전체 적용(모든 영상에 적용하고 원하는 영상만 끕니다) · 댓글 맞춤 답글(댓글마다 다른 답글과 링크를 씁니다) · 승인 후 게시(직접 승인해야 올라가고 중복 게시를 막습니다) · 응대 현황 한눈에(7일 그래프와 날짜별 답한 목록을 봅니다)
- **사용 순서**: 1 계정 연결 → 2 AI 키 등록 → 3 답글 검토 → 4 승인·게시
- **활용 용도**: 댓글이 많은 유튜버(시청자 소통 유지·답글 시간 단축) · 링크로 안내하는 채널(댓글 전환 유도·반복 질문 응대) · 답글 품질을 챙기는 분(부적절 답글 방지·원하는 AI로 작성)
- **단점·한계**: YouTube API 일일 할당량에 묶임 · Google Cloud 앱 준비 필요 · 내 cron-job.org 방식은 cron-job.org 하루 호출 한도의 영향을 받음
- **키·계정·주의**: 회원 본인의 Google Cloud 앱(OAuth)과 유튜브 계정, 본인 AI 키를 사용합니다. 하루 유튜브 API 할당량 안에서 동작합니다.

#### AI 유튜브 썸네일 프로 (`seo-thumbnail-pro`)
- **병합됨 → `thumbnail-master`(AI 썸네일·SEO 자동화, 2026-10-20)**: SEO 전략이 합친 앱 `/seo`로 이동, 카탈로그 노출 중지, 옛 화면은 이동·키 API(`/api/user/key`)는 410(v1.12). 아래 카드는 병합 전 기록.
- 주소·폴더: https://seo-thumbnail-pro.buylife.xyz · `seo-thumbnail-pro/` · v1.12
- **차별점**: 유튜브 대본이나 아이디어로 제목·설명·태그·고정 댓글까지 담긴 SEO 전략 3가지와 16:9 썸네일을 함께 만드는 업로드 준비 도구입니다.
- **기능**: 대본·아이디어를 넣거나 txt·md 파일을 올리면 호기심 유발형·가치/혜택형·스토리/감성형 3가지 전략이 나오고, 전략마다 영상 제목·SEO 설명·해시태그·스튜디오 태그(500자)·고정 댓글 질문을 정리합니다. / 이미 올린 영상의 메타데이터를 넣어 역분석하고 개선안을 받을 수도 있습니다. / 썸네일 문구·비주얼 키워드·장르·분위기 10종·피사체 정보(참고 이미지 포함)를 정하면 16:9 고화질 썸네일을 만들고, 대화하듯 수정 요청을 보내 다듬습니다.
- **장점**: A/B/C 3가지 전략(호기심·가치·스토리형 전략을 세웁니다) · 업로드 메타데이터(제목·설명·해시태그·태그 500자를 만듭니다) · 고정 댓글 질문(시청자 참여를 끌어낼 질문을 제안합니다) · 16:9 썸네일(전략에 맞는 고화질 썸네일을 만듭니다)
- **사용 순서**: 1 대본 넣기 → 2 전략 고르기 → 3 썸네일 만들기 → 4 대화로 수정
- **활용 용도**: 업로드 준비가 긴 유튜버(업로드 준비 한 번에·검색 최적화 메타데이터) · 제목을 테스트하는 분(클릭률 실험·전략별 방향 선택) · 댓글 참여를 늘리고 싶은 분(댓글 활성화·알고리즘 신호 강화)
- **단점·한계**: 키가 브라우저에 저장 · 썸네일 한 번에 한 장
- **키·계정·주의**: 회원 본인의 Gemini API 키를 사용하고 키는 내 브라우저에만 저장됩니다. 전략은 참고용이며 조회수를 보장하지 않습니다.

#### AI 쇼츠 원스톱 제작 자동화 (`shorts-onestop-studio`)
- 주소·폴더: https://shorts-onestop-studio.buylife.xyz · shorts-onestop-studio/ · v2.0 (2026-10-30 24. 유튜브 쇼츠 크리에이터 레드 & 화이트 스튜디오 스타일 확정 적용 및 유튜브/쇼츠 카테고리 공식 표준 레퍼런스 템플릿 지정 완료)
- **2026-10-29 디자인 UI 리뉴얼 4대 화면 3시안 공식 쇼케이스 구축**: 1안 24. 유튜브 쇼츠 크리에이터 레드 & 화이트 스튜디오(추천안, 밝고 선명한 화이트 베이스 + 유튜브 레드 #FF0000 + 우측 9:16 유튜브 쇼츠 폰 뷰파인더 목업) / 2안 25. 헐리우드 다크 사이버 NLE 콘솔(자산화) / 3안 26. 크리에이터 페이퍼 에디토리얼 미니멀(자산화). 12개 뷰 단일 비교 쇼케이스(http://localhost:3800/showcase.html) 및 1440px 고화질 원본 라이트박스 팝업 확대, D:\Antigravity\Design\24_쇼츠_팩토리_옐로우_차콜_스타일 100% 영구 보존 완료.
- **2026-10-22 v1.23 AI 동영상 장면**: 장면 사진을 첫 화면으로 5초 AI 영상(다음 장면 사진을 끝 화면으로 이어 붙이기). 기본 Gemini Omni Flash(회원 Gemini 키, 결제 연결 필요), 선택 Replicate(Seedance 1 Lite·Kling v2.1)·fal(Seedance 1.5 Pro·Kling O3), 모델 선택·버튼에 장면당 예상 단가. 제출→15초마다 확인(새로고침 뒤에도), 만드는 중 장면 잠금, 영상 30일 자동 삭제. AIMaster 최초의 「움직이는 AI 장면」 생성.
- **2026-10-24 v1.42 무료 음성(내 브라우저)**: 음성 모델에 「무료 음성(내 브라우저) · Supertone」 추가 — API 키·운영자 비용 없이 회원 브라우저가 Supertone `supertonic-3`(OpenRAIL-M, 상업 이용 가능)로 목소리 10개(여성·남성 각 5)를 만듦. 처음 한 번 약 400MB 내려받기(진행률·와이파이 안내), 두 번째부터 약 2초 시작, 여러 줄 계산으로 재생보다 빠름. 자막 시각은 문장별 길이로 계산(받아쓰기 요금 없음), 처음 고를 때 사용 조건 확인, 유튜브 설명란에 합성음 표기 한 줄 자동, 「다음 영상부터 이 음성으로 시작」. 기본값은 그대로 OpenAI. 공용 기준 코드 `browser-free-tts`.
- **2026-11-13 v1.52·v1.53 상품 사진 쇼츠(메이커 후속 1단계)**: 구성 「상품 홍보(15초 6비트)」(v1.44)에 회원이 올린 상품 사진을 배경으로 — 사진 권리(내 사진·공급사 허락)를 골라야 올릴 수 있고(최대 6장), 잘라내거나 AI로 다시 그리지 않고 원본 그대로 보인다(흐림 배경 위 전체 표시, 4%만 천천히 확대). 상품 장면은 스톡 모두 채우기·AI 이미지로 덮이지 않고 AI 영상은 기본 잠금(켜면 「모양·색·글자가 바뀔 수 있음」 경고). 다른 프로그램이 넘기는 값: 상품명·장점·혜택·보낸 곳 + 상품ID·옵션·상품 주소·확정 설명·사진 권리·판번호(주소 `#` 뒤, `src/lib/productShorts.ts`). 상품명(+옵션)은 마무리 부제에 원문 고정, 상품 주소는 유튜브 설명란에. 기준 코드: `applyProduct`·`readProductExtra`·`drawProduct`. 남은 것: 자료함 사진 원본 참조 받기(2단계)·보내는 쪽 버튼(이커머스).
- **차별점**: 주제 한 줄에서 완성 MP4까지 한 프로그램에서 끝내는 정보 카드형 쇼츠 제작 도구. 영상 합성을 회원 브라우저에서 해 합성 비용이 없다(계획).
- **기능**: (완료) 권한·본인 AI 키 등록(연결 확인은 요금 없는 모델 목록 조회)·사용할 AI/모델 선택, 분야 14종 → AI 주제 8개 추천(당해 연도), 주제 문구로 구성·카드 수 자동 설정, AI 대본(톤 5×구성 5, 카드 3~8장, 참고 자료 txt·md, 분야별 내 지침), 내 대본 한 줄=한 장면, 대본 편집·보관함 저장, 다크/라이트 화면, 장면 편집(1080×1920 캔버스 미리보기·테마 8·레이아웃 6·글꼴 5·세이프에어리어), 배경(AI 장면 설명→Pixabay·Pexels 스톡 검색/모두 채우기·AI 이미지 화풍 7·같은 인물, 비공개 버킷+서명 주소, Pixabay 임시 주소 자동 갱신), 음성(본인 OpenAI·Gemini TTS, 장면 길이=실제 목소리 길이)·자막 4스타일·배경음악 업로드+자동 볼륨, 소리 있는 미리보기, 브라우저 MP4(1080×1920·30fps, 목소리·자막·배경음악 포함, 서버 비용 없음), 업로드 문구(제목 후보 5·설명·해시태그·검색 태그), 발행 계획(채널 단계 6·분야별 추천 시간대·지난 시각 자동 미루기·일정 고치기/빼기)·대본→배경→음성→MP4 일괄 제작, 목표 길이 30·45·60초, 스톡 내용 맞춤 선택, MP4 영상 길이의 약 0.5배 시간. (2026-10-16 v1.09 정식 공개, VIP 자동 부여). (지난 계획) SEO·발행 계획·일괄 제작. (최초 계획) 주제 추천·AI 대본(톤 5×형식 5, 카드 3~8장)·스톡/AI 이미지 배경·화풍·캐릭터 일관성·음성 길이 맞춤·단어 자막·BGM·브라우저 MP4·SEO·발행 계획·일괄 제작.
- **장점**: 원스톱(대본~MP4~유튜브 업로드) · 서버 렌더 비용 없음 · 본인 키 한 곳 등록 · 유튜브는 다른 유튜브 프로그램에서 한 번 연결한 채널 그대로(v1.19, 브라우저→유튜브 직접 업로드·예약 공개)
- **사용 순서**: 1 주제·대본 → 2 디자인·배경 → 3 장면 편집 → 4 음성·자막·영상
- **활용 용도**: 얼굴 없이 정보 쇼츠를 하는 분(소재 고민 시간 단축·바로 쓰는 원고) · 기사·메모를 쇼츠로 바꾸는 분(자료 기반 대본·화면 글자 정리) · 채널 말투가 정해진 운영자(일관된 채널 톤·규칙 한 번 저장)
- **단점·한계**: 브라우저 렌더라 크롬·엣지 권장, 렌더·업로드 중 탭 유지 필요 · 상품 사진은 회원이 직접 올려야 함(다른 프로그램에서 사진 자동 넘기기는 아직 없음) · 상품 사진 순서·장면 지정 불가(올린 순서대로) · 유튜브 연결 화면이 없어 처음엔 다른 유튜브 프로그램에서 연결 필요 · 일괄 제작 결과는 아직 자동 업로드 안 됨 · Groq·Cloudflare 등 무료 공급자는 키 종류 추가(DB 제약 변경 승인) 필요
- **키·계정·주의**: 회원 본인의 AI·스톡·음성 키만 사용, 운영자 키 폴백 없음. 참고 원본은 외부 상용 프로그램 — 기능만 참고(원칙 21).

### 음악

#### Suno 음악기획 자동화 (`suno-music-studio`) — **병합됨 → music-automation(2026-10-21)**
- **2026-10-21 음악 병합 M1**: 기획 엔진·화면 전부를 음악(SUNO)자동화 「정밀 기획 스튜디오」(`/studio`)로 옮김(보관함·내 Style은 서버 저장, 「Suno로 생성」 추가). 이 주소는 이동 안내 + 브라우저에 남은 기획 JSON 내려받기만 남김, 옛 API 410, 카탈로그 노출 중지, 메인 `/programs/suno-music-studio` → `/programs/music-automation`. 분석: `docs/analysis-music-consolidation-20261021/REPORT.md`.
- 주소·폴더: https://suno-music-studio.buylife.xyz · `suno-music-studio/` · v1.13
- **차별점**: 음악 스타일·가사·앨범을 AI와 함께 설계해, Suno에 바로 붙여 넣을 자료로 정리해 주는 음악 기획 도구입니다.
- **기능**: 461개 프리셋, 200개 댄스 조합, 243개 스타일 그룹, 13개 시대, 태그 조합으로 곡의 방향을 잡고, 세부 보컬·랩 캐스팅·고음 억제까지 조절해 마음에 드는 설정은 「내 Style」로 저장합니다. / 제목·Style·가사를 원하는 부분만 골라 생성하고, 가사 커서 위치에 구간을 끼워 넣습니다. 직접 쓴 원고는 다시 생성해도 보존됩니다. / 3~12곡 앨범을 기획해 곡 순서와 가사를 차례로 완성하고, 작업은 회원별로 보관하며 TXT·JSON으로 백업합니다.
- **장점**: 방대한 프리셋(461개 프리셋·200개 댄스 조합·243개 스타일 그룹으로 방향을 잡습니다) · 부분 생성(제목·Style·가사를 원하는 부분만 만들고 끼워 넣습니다) · 앨범 기획(3~12곡 앨범의 순서와 가사를 차례로 완성합니다) · 내 Style 저장(마음에 드는 설정을 저장해 다시 씁니다)
- **사용 순서**: 1 스타일 고르기 → 2 보컬·편곡 → 3 가사 생성 → 4 Suno로 옮기기
- **활용 용도**: Suno로 곡을 만드는 크리에이터(스타일 문구 고민 시간 단축·가사·구성까지 한 번에 준비) · 앨범 단위로 기획하는 분(트랙 간 분위기 통일·앨범 콘셉트 문서화) · 나만의 사운드를 반복해 쓰는 분(검증된 스타일 재사용·가사·스타일 일부만 수정)
- **단점·한계**: 실제 음악 생성은 하지 않음(Suno에 직접 붙여넣기) · 옵션이 많아 초보자에게 복잡
- **키·계정·주의**: 회원 본인의 Gemini·OpenAI·Claude 중 하나의 API 키를 사용합니다. 실제 음악 생성은 회원 본인의 Suno 계정에서 직접 진행합니다.

#### AI 마스터링 스튜디오 (`ai-mastering-studio`)
- **2026-10-31 v1.15**: AI 제안 모델 15개로 확대(Gemini 3.8·4 Argon, GPT-6 계열, Claude Opus 5.5·Fable 5.1 추가), 플랫폼별 묶음, 기본값 Gemini 3.8 Flash.
- 주소·폴더: https://ai-mastering-studio.buylife.xyz · `ai-mastering-studio/` · v1.18
- **차별점**: WAV 음원을 브라우저 안에서 마스터링하고, 원하는 소리를 글로 적으면 AI가 설정값을 제안해 주는 마스터링 도구입니다.
- **기능**: EQ(저·중·고), 아날로그 새추레이션, 컴프레서, 스테레오 이미저, 룩어헤드 리미터로 이어지는 마스터링 체인을 처리하고, 스트리밍·클럽·팟캐스트·시네마틱 등 12가지 사운드 프로필을 한 번에 적용합니다. / 「따뜻하고 묵직하게」처럼 원하는 소리를 적으면 AI 엔지니어가 설정값과 짧은 설명을 제안합니다. / 입력과 결과의 파형·피크·평균 레벨을 비교하고, 여러 곡을 일괄 처리해 WAV 또는 ZIP으로 저장합니다.
- **장점**: 마스터링 체인(EQ·새추레이션·컴프레서·스테레오 이미저·리미터를 순서대로 처리합니다) · 사운드 프로필 12종(스트리밍·클럽·팟캐스트·시네마틱 프로필을 한 번에 적용합니다) · 글로 설정 제안(원하는 소리를 적으면 AI가 설정값과 이유를 제안합니다) · 브라우저 처리(오디오가 서버로 가지 않고 내 브라우저에서만 처리됩니다)
- **사용 순서**: 1 WAV 올리기 → 2 프로필·조정 → 3 파형 비교 → 4 저장
- **활용 용도**: 홈레코딩 음악가(마스터링 비용 절약·파일이 서버로 가지 않음) · 음향 용어가 어려운 크리에이터('따뜻하게' 같은 말로 조정·전문 지식 없이 시작) · 장르별 사운드를 맞추는 프로듀서(장르별 기준 프리셋·여러 곡 톤 통일)
- **단점·한계**: WAV만 지원 · 브라우저 처리라 긴 곡·여러 곡은 기기 성능에 좌우
- **키·계정·주의**: 오디오 파일은 서버로 전송하지 않습니다. 프리셋과 수동 조정은 키 없이 쓰고, AI 제안만 회원 본인의 Gemini·OpenAI·Claude 키 중 하나를 사용합니다.

#### 뮤직비디오 자동화 (`music-video-studio`)
- 주소·폴더: https://music-video-studio.buylife.xyz · `music-video-studio/` · v1.32
- **2026-10-23 v1.15~v1.16**: **「🎬 최종 뮤직비디오 만들기」** — 장면 영상(없으면 장면 이미지를 천천히 확대) + 이 뮤직비디오의 곡 + 장면별 가사 자막을 **회원 PC 브라우저에서 MP4 한 편으로 렌더**(무료, 곡 길이를 장면 수로 나눔, 짧은 영상은 반복). 공용 `video-edit-*` 사본(기준 AI 영상 스튜디오). v1.16 장면 이미지 생성 500(sharp libvips 누락) 수정.
- **2026-10-23 v1.12**: Google Veo 3.1 Preview(Gemini API) 2026-10-22 종료 → 장면 영상을 **Gemini Omni Flash**(초당 약 $0.10, 16:9·9:16, 글만/이미지/루프)로 교체, 공용 `ai-video-providers` 사본 사용. 아래 「Veo」 표현은 이 모델로 읽는다.
- **차별점**: 주제와 장르로 노래 가사를 쓰고, 장면별 이미지와 AI 영상 클립을 만들고, 곡과 가사 자막을 얹어 완성 뮤직비디오 한 편까지 내 PC에서 무료로 렌더하는 뮤직비디오 자동화입니다.
- **기능**: 주제와 장르(K-Pop·발라드·힙합 등 10종)를 정하면 AI가 노래 제목·Suno 스타일·가사를 쓰고, 가사를 1~8개 장면으로 나눠 촬영 묘사가 담긴 스토리보드를 만듭니다. / 화풍(시네마틱·애니메이션·유화 등)과 참고 이미지를 정하면 장면마다 키프레임 이미지를 만들고, 그 이미지로 4·6·8초 Veo 영상 클립을 만듭니다. 심리스 루프와 16:9·9:16 비율을 지원합니다. / 장면 이미지와 영상은 ZIP으로 한 번에 저장합니다.
- **장점**: 가사·스토리보드 자동(주제·장르로 제목·Suno 스타일·가사와 1~8장면 스토리보드를 만듭니다) · 장면 키프레임(화풍과 참고 이미지로 장면마다 키프레임 이미지를 그립니다) · Veo 영상 클립(키프레임으로 4·6·8초 영상과 심리스 루프를 만듭니다) · 예상 비용 안내(영상을 만들기 전에 본인 계정 예상 비용을 먼저 보여 줍니다)
- **사용 순서**: 1 음악·가사 → 2 스토리보드 → 3 장면 이미지 → 4 영상·저장
- **활용 용도**: 뮤직비디오가 필요한 인디 음악가(촬영 없이 뮤비 기획·곡 분위기에 맞는 장면) · AI 영상에 도전하는 크리에이터(이미지에서 영상까지·장면 단위 제작) · 제작 비용을 관리하는 분(API 비용 미리 확인·필요한 장면만 생성)
- **단점·한계**: 영상(Gemini Omni Flash) 비용이 본인 계정에 청구(길이 비례, 초당 약 $0.10) · 결과를 서버에 저장하지 않아 바로 내려받아야 함
- **키·계정·주의**: 모든 AI 호출은 회원 본인의 Gemini API 키로 이뤄집니다. 영상은 길이만큼 본인 계정에 요금이 청구되므로, 만들기 전에 예상 비용을 먼저 안내합니다.

#### 음악(SUNO)자동화 (`music-automation`)
- **2026-10-21 v1.17~v1.19 병합 M1(Suno 음악기획 흡수)**: 「🎚️ 정밀 기획 스튜디오」(`/studio`) — 프리셋 461·댄스 200·보컬/랩 캐스팅·부분 생성·앨범 3~12곡·음악 탐색(웹 검색 출처)·AI 3사 선택, 보관함·내 Style 서버 저장(30일 삭제). 곡 편집기 「Suno로 생성」으로 기획 그대로 생성. sunoapi.org 최신화: 기본 V6(+Wild·Mini 선택), 결과 다양성, 연장은 새 가사 구간, MR taskId, 웹훅 15초 대응(잠금+waitUntil). 문서 `music/docs/SUNOAPI_REFERENCE.md`. **Suno 실제 생성 시험은 시험 계정 키 등록 대기.**
- 주소·폴더: https://music-automation.buylife.xyz · `music/` · v1.65 (2026-11-23 Next.js 15.5.29)
- **차별점**: 곡 설명만 적으면 AI가 곡을 기획하고, Suno로 실제 음악 파일까지 만들어 보관해 주는 음악 생성 자동화입니다.
- **기능**: 주제·분위기, 보컬 성별(선택), 언어를 넣으면 AI가 장르 스타일과 제외할 스타일, 「한글 제목(English Title)」 형식의 제목과 설명을 기획합니다. / 보컬 버전과 연주곡 버전을 골라 생성하면 보컬은 AI가 가사 전체를 쓰고, 연주곡은 배경음악 프롬프트를 만들어 Suno에 요청합니다. 완성되면 음악과 커버 이미지가 내 보관함에 저장됩니다. / 보컬 곡의 가사를 직접 고친 뒤 [수정해서 재생성]을 누르면 스타일·제목은 그대로 두고 새 가사로 다시 만들며, 이전 결과도 남습니다.
- **장점**: 곡 기획(주제·분위기로 장르 스타일·제목·설명을 기획합니다) · 보컬·연주곡(보컬은 가사를 쓰고 연주곡은 배경음악 프롬프트를 만듭니다) · 실제 음악 생성(Suno로 음악과 커버 이미지를 만들어 보관합니다) · 가사 수정 재생성(가사를 고쳐 같은 스타일로 다시 만듭니다)
- **최근 추가 (지도 보완 2026-10-23)**: Suno V6 기본 · 악기별 Stem 분리·보컬/반주 추가·타임스탬프 가사(v1.23~) · 기존 곡 30일 자동 삭제 cron(v1.21) · 가사 영상·플레이리스트 영상 연결 — 근거 `music/AGENTS.md`
- **사용 순서**: 1 곡 설명 입력 → 2 기획 확인 → 3 버전 선택·생성 → 4 보관함
- **활용 용도**: 음악 지식 없이 곡이 필요한 분(작곡 몰라도 완성곡·보컬·연주곡 선택) · 영상 배경음악이 필요한 유튜버(저작권 고민 감소·영상 분위기 맞춤) · 가사를 다듬고 싶은 창작자(부분 수정 재생성·버전별 보관)
- **단점·한계**: sunoapi.org 키·크레딧이 필요 · 메뉴가 많아 처음엔 정밀/빠른 기획 중 고르기 어려울 수 있음 · 곡(트랙·음원)도 만든 지 30일 뒤 자동 삭제(v1.21, 2026-10-28까지 유예) — 오래 둘 곡은 내려받아 보관
- **키·계정·주의**: 회원 본인의 AI API 키와 Suno API 키를 사용합니다. 곡 생성 비용은 본인 Suno 계정에 청구되고, 만든 음악의 이용 조건은 Suno 정책을 따릅니다.

#### LP 턴테이블 자동화 (`vinyl-lp-studio`)
- 주소·폴더: https://lp-turntable.buylife.xyz · `vinyl-lp-studio/` · v1.16
- **차별점**: 나만의 LP·CD 앨범 아트를 만들고, 실제처럼 돌아가는 턴테이블 영상으로 완성하는 음악 비주얼 도구입니다.
- **기능**: 앨범 제목·아티스트·장르를 넣으면 AI가 어울리는 아트 스타일을 추천하고 정사각형 앨범 아트워크를 만들며, 가지고 있는 커버 이미지를 올려 써도 됩니다. / 앨범 아트는 바이닐 LP의 홈과 광택, CD의 무지개빛 반사처럼 실제 디스크 질감으로 자동 변환되고, 회전 속도(RPM)를 정합니다. / 완성한 턴테이블은 브라우저 안에서 60fps MP4와 무한 반복 GIF로 바로 내보내고, 작업 기록은 히스토리에서 다시 봅니다.
- **장점**: 앨범 아트 생성(제목·장르로 정사각형 앨범 아트를 만듭니다) · 디스크 질감(LP 홈·광택과 CD 반사로 바꿉니다) · RPM 조절(회전 속도를 정합니다) · 60fps MP4·GIF(돌아가는 턴테이블을 영상으로 내보냅니다)
- **사용 순서**: 1 정보 입력 → 2 아트워크 → 3 턴테이블 → 4 내보내기
- **활용 용도**: 음원을 발매하는 음악가(음원 홍보 영상·앨범 아트까지 해결) · 플레이리스트·로파이 채널 운영자(분위기 있는 배경·반복 사용 가능) · 질감까지 신경 쓰는 분(아날로그 감성 연출·세밀한 설정)
- **단점·한계**: 영상 변환이 기기 성능에 좌우 · 정사각형 아트 위주
- **키·계정·주의**: 이미지 생성에는 회원 본인의 Gemini API 키를 사용합니다. 영상 변환은 내 브라우저에서 처리되어 기기 성능에 따라 시간이 다릅니다.

#### AI 가사영상 자동화 (`lyric-video-studio`)
- 주소·폴더: https://lyric-video-studio.buylife.xyz · `lyric-video-studio/` · v1.19 (v1.02 줄 끝 시각·파일로 바로 저장 30분, v1.03 파형 끌기·프리셋 실제 미리보기·화면 안 확인 상자, v1.04 유튜브 바로 올리기, v1.05 음악(SUNO) 곡 가져오기·Suno 시간 가사 자동, v1.06 Suno 작업 다시 열면 음악 자동 복원 / 2026-10-21 새 프로그램, 외부 앱 Lyricbi 분석 후 새로 설계 — `docs/analysis-lyricbi-20261021/REPORT.md`)
- **차별점**: 음악과 가사만으로 「지금 부르는 줄」이 강조되며 흐르는 가사 영상을 설치·API 키 없이 브라우저에서 만드는 유일한 프로그램. 시간 없는 가사는 스페이스바 탭 싱크로 맞춘다.
- **기능**: 음악(SUNO) 자동화 곡 가져오기(음악·커버·제목 + 본인 Suno 키로 단어별 시각 → 줄 시간표 자동, 음악 곡 카드 「가사 영상 만들기 →」로 바로 진입) / 음악·커버·제목, 가사 `.srt`·`.lrc`·붙여넣기(형식 오류에 너그러움) / 탭 싱크(손 반응 보정·줄별 ±0.1초·`.srt` 받기) / 가로 6·세로 4 프리셋, 현재 줄 강조 7종(노래방 채움·형광펜·밑줄 긋기 등), 서체 6종, 스펙트럼 3종 / 1080p MP4(공용 `browser-mp4-encoder` 사본) / 보관함(가사 시간표·디자인만, 30일 삭제)
- **장점**: 설치·키 불필요(파일 서버 전송 없음) · 미리보기와 결과가 같은 그리기 함수 · 20초 1080p 약 6초 생성(실측) · 세로 쇼츠 지원
- **사용 순서**: 1 음악·가사 넣기 → 2 가사 싱크 → 3 디자인 → 4 MP4 내보내기
- **활용 용도**: AI로 곡을 만드는 분(Suno 곡을 가사 영상으로) · 자작곡·커버곡 업로더(자막 프로그램 없이 탭으로 시간) · 음악 채널 운영자(같은 톤 프리셋)
- **단점·한계**: 음악·커버는 저장 안 됨(다시 선택) · 12분 이하(파일로 바로 저장 30분) · 휴대폰·사파리 인코딩 미지원 가능 · 노래방 발음·LP는 2차 · Suno 시간 가사는 Suno 정렬 결과라 일부 줄 보정 필요할 수 있음
- **키·계정·주의**: 기본 기능은 API 키가 필요 없습니다. Suno 곡의 시간 가사는 회원 본인 Suno 키(음악(SUNO) 자동화에서 등록)로 곡마다 1번 조회합니다.

#### Youtube Playlist 자동화 (`yt-playlist-studio`)
- **병합됨 → `playlist-channel-studio`(YOUTUBE 플레이리스트 자동화, 2026-10-20)**: 영상 기능 전체가 합친 앱 `/video`로 이동, 카탈로그(음악 분야) 노출 중지, 옛 주소는 이동·API 전달(v1.15). 아래 카드는 병합 전 기록.
- 주소·폴더: https://youtube-playlist.buylife.xyz · `yt-playlist-studio/` · v1.15
- **차별점**: 음악에 맞춰 움직이는 스펙트럼과 감성 효과로, 유튜브 플레이리스트 영상을 브라우저에서 직접 렌더링하는 도구입니다.
- **기능**: 비트에 반응하는 10종 오디오 스펙트럼(막대·원형·파형·링 등)에 14종 파티클(비·눈·하트·음표 등), 8종 컬러 필터, 10종 오버레이(VHS·글리치·빛 번짐)를 얹습니다. / 「비 오는 날 카페 로파이」 같은 프리셋으로 16:9 배경을 AI로 만들고, 채널 로고·스티커도 올립니다. / 여러 곡의 누적 시간을 계산해 유튜브 설명란용 챕터 타임스탬프를 원클릭으로 복사하고, GPU 가속으로 1080p MP4를 빠르게 렌더링해 디스크에 바로 저장합니다.
- **장점**: 스펙트럼 10종(음악에 반응하는 시각화를 고릅니다) · 파티클·필터(파티클 14종·필터 8종·오버레이 10종을 얹습니다) · 챕터 타임스탬프(곡별 시작 시간을 원클릭 복사합니다) · 1080p 렌더링(GPU 가속으로 MP4를 빠르게 만듭니다)
- **사용 순서**: 1 음악 넣기 → 2 배경·효과 → 3 편집 → 4 렌더링
- **활용 용도**: 플레이리스트 영상을 올리는 유튜버(편집 툴 없이 영상화·음악에 맞춘 화면) · 긴 영상을 정리하는 분(시청 편의 향상·설명란 작성 단축) · 채널 분위기를 꾸밀 분(채널 정체성·여러 스타일 선택)
- **단점·한계**: 긴 렌더링은 브라우저를 켜 둬야 함 · 음악 저작권은 회원 책임
- **키·계정·주의**: AI 배경 생성에만 회원 본인의 Gemini API 키를 씁니다. 음악 파일의 저작권은 직접 확인하세요.

#### AI 영상 스튜디오 (`ai-video-studio`)
- 주소·폴더: https://ai-video-studio.buylife.xyz · `ai-video-studio/` · v1.38 (2026-10-23 신규, 영상 연동 레퍼런스 — 공용 `ai-video-*` 기준)
- **v1.27**: **「✂️ 긴 영상 → 쇼츠」**(V1) — 내 영상(10분 이하)에서 브라우저가 소리만 뽑아 회원 본인 OpenAI 키로 받아쓰기(소리 파일 즉시 삭제) → 본인 AI 키로 쇼츠 구간 1~3개(15~45초 보정·점수·이유) → 시작/끝 문장 고치기·긴 무음 줄이기 → 영상 합치기로 넘겨 9:16 장면·문장 자막 MP4 + SRT. 영상은 서버에 올리지 않음.
- **v1.25**: 맥 크롬에서 「영상 만들기」가 멈추던 문제 해결 — 맥은 렌더·형식 확인 동안 메모리 쪽 2D 캔버스(GPU 캔버스가 원인, 맥미니 시험으로 확정). 영상 넣기 형식 확인의 6초 제한도 실제로 끝나게.
- **v1.16**: 데스크톱 모델 카드 미리보기를 왼쪽 작은 썸네일로(카드 높이 약 350px → 98px), 휴대폰은 그대로.
- **v1.14**: **영상 프롬프트 게시판** — 장면 예시 24개(6개 분류)·검색, 「이 설명으로 만들기」로 생성 화면에 설명·화풍·카메라를 채움(DB 변경 없음).
- **v1.13**: 모델 카드 **예시 영상**(같은 장면 「한옥 마당 첫눈」으로 9개 모델 4초 미리보기, 고르거나 마우스를 올리면 재생). Replicate Kling v2.1은 업체 서비스 종료로 예시 없음.
- **v1.12**: 다듬기가 사람 없는 설명에 인물을 넣지 않게 지시문 보강(v1.11 운영에서 발견한 문제 수정).
- **v1.11**: 갤러리 **「이 설정으로 다시 만들기」**(처음 설명·화풍·카메라·다듬은 설명·모델·옵션을 생성 화면에 채움, 사진은 다시 넣기) · 다듬기 **3안 중 고르기** · 갤러리 **모델별 거르기**.
- **v1.10**: 1단계 **「✨ AI로 설명 다듬기」**(회원 본인 Gemini 키, `gemini-3.5-flash-lite`, 자동 재시도 없음, 1회 1원 미만) — 짧은 한국어 설명을 장면·동작·빛·카메라가 담긴 영어 설명으로 바꾸고 무엇을 보강했는지 한국어 한 줄로 알려 줌, 고쳐 쓰기·켜고 끄기 가능. 만드는 중 4분이 넘으면 업체 콘솔(사용량·작업 상태) 링크 안내.
- **v1.05**: 영상 합치기에 **내레이션**(회원 본인 OpenAI·Gemini·ElevenLabs 음성) + **말하는 속도에 맞춘 자동 자막** + **편집 저장·불러오기**(`avs_edits`, 30일) + **완성본 갤러리 저장**(「편집본」) + 끌어서 순서·자르기 막대·자막 크기. 갤러리 영상은 R1 시험 생략으로 넣기가 빨라짐.
- **v1.04**: 「🎞️ 영상 합치기」 — 갤러리 클립·내 PC 영상 + 배경음악(AI 음악 스튜디오 내 곡 연결) + 장면별 한글 자막 → Remotion 미리보기 → **회원 PC 브라우저에서 MP4 렌더**(서버 비용 0, 9:16·16:9·1:1, 720p/1080p). 크롬 하드웨어 인코딩 영상 멈춤(R1)은 넣을 때 자동 감지·소프트웨어 재인코딩. 재사용 부품 후보: `lib/edit/timeline.ts`·`components/edit/{Composition,probe}.tsx`(2-다 공용화 예정).
- **v1.02**: fal 최신 모델 5종(Kling 3.0·Seedance 2.0·Veo 3.1·MiniMax H3·Wan 3.0, 모델별 입력 칸 규칙) + 해상도 선택·해상도별 비용. Seedance 2.0은 실사 인물 사진을 업체가 거절.
- **차별점**: 이미지 스튜디오처럼 「플랫폼 → 모델 → 옵션」으로 여러 영상 AI를 고르는 영상 전용 작업실. 다른 영상 프로그램이 이 프로그램의 연동 코드를 사본으로 쓴다.
- **기능**: 영상 설명 + 화풍 6·카메라 움직임 5 프리셋 → Gemini Omni Flash(글만·사진)·fal(Seedance 1.5 Pro·Kling O3)·Replicate(Seedance 1 Lite·Kling v2.1), 길이·16:9/9:16·시작/끝 장면 사진(루프), 예상 비용 확인 단계 → 작업 등록·자동 확인 → 비공개 갤러리(재생·MP4 내려받기·30일 자동 삭제).
- **장점**: 회원 본인 키 · 창을 닫아도 서버가 결과 저장 · 만들기 전 비용 확인 · 재시도 없음(이중 과금 방지)
- **단점·한계**: 720p 고정, fal 오디오 끔, 글만 생성은 Gemini만, 합치기 결과는 「갤러리에 저장」을 눌러야 보관(50MB까지)·내 PC 파일은 저장 안 함(불러올 때 다시 넣기)·휴대폰은 미리보기만
- **사용 순서**: 1 키 연결 → 2 영상 설명·프리셋 → 3 모델·옵션 → 4 갤러리 → (선택) 5 영상 합치기(클립·음악·자막 → MP4)
- **키·계정·주의**: Gemini·fal·Replicate 회원 본인 키. 비용은 본인 계정(초당 $0.036~0.14).

#### AI 음악 스튜디오 (`ai-music-studio`)
- 주소·폴더: https://ai-music-studio.buylife.xyz · `ai-music-studio/` · v1.18 (2026-11-23 Next.js 15.5.29) (2026-10-23 신규 — v1.06 Lyria 3.5 분위기 이미지·WAV 받기, v1.05 별 표시·메모·정렬·모델 카드 접기·마스터링/Suno 고급 링크, v1.04 Suno V6 Wild 추가 — v1.02 가사영상·플레이리스트로 보내기(`?ams=`)·AI 가사 분량 맞춤, v1.03 웹훅으로 화면 닫아도 완성·ElevenLabs 작곡 계획·실측 기록, **음악 모델 연동의 레퍼런스 프로그램** — 이미지의 ai-image-studio와 같은 역할)
- **차별점**: Suno 하나에 묶이지 않고 공식 API 음악 모델(Google Lyria·ElevenLabs·fal·Replicate)과 Suno를 한 화면에서 골라, 같은 설명으로 최대 3개 모델을 나란히 들어 비교합니다.
- **기능**: 모델 카드 11개(보컬 여부·길이·대략 비용·상업 조건 표시)에서 골라 보컬곡·연주곡을 만듭니다. / AI 가사 쓰기(본인 Gemini 또는 OpenAI)로 [Verse]·[Chorus] 가사를 받아 고칩니다. / 모델 비교로 2~3개 모델 동시 생성, 결과는 비공개 보관함에 30일 보관·서명 주소 재생·영문 파일명 내려받기.
- **장점**: 여러 음악 AI 한곳에 · 나란히 비교 · 만들기 전 예상 비용 · 웹훅 없이 상태 조회 방식(콜백 위조 걱정 없음)
- **사용 순서**: 1 키 연결 → 2 곡 설명·가사 → 3 모델 고르고 만들기(또는 비교) → 4 보관함
- **활용 용도**: 영상 배경음악이 필요한 크리에이터(연주곡 길이 지정·모델별 비용 비교) · AI로 노래를 만드는 분(같은 가사로 여러 모델) · 음악 AI를 비교해 고르려는 분(모델 카드 한눈에)
- **단점·한계**: 비용은 공개 가격 기반 대략값 · ElevenLabs 작곡 계획·Lyria 실시간·Mureka·Suno 연장 등 고급 기능 없음(Suno 고급은 음악(SUNO)자동화) · 보내기는 가사영상·플레이리스트 2곳만
- **재사용 부품**: 공급자 어댑터 `lib/providers/adapters/{gemini,elevenlabs,fal,replicate,suno}.ts`(다른 프로그램 배경음악 생성 공용화 후보), Suno는 `music/lib/ai/suno.ts` 공용 사본(`suno-api-client`)
- **키·계정·주의**: 회원 본인 Gemini·ElevenLabs·sunoapi.org·fal·Replicate 키(가사 쓰기 선택 OpenAI). 비용은 본인 계정 청구.

#### AI Audio분석 자동화 (`ai-audio-analyzer`)
- **2026-10-31 v1.14**: Gemini 분석 모델을 `gemini-3.8-flash`로, Suno 프롬프트를 v6 기준으로 교체. 단점: 보컬 없는 합성음에서 가사·보컬을 지어내는 문제 미해결.
- 주소·폴더: https://audio.buylife.xyz · `ai-audio-analyzer/` · v1.16 · FREE (2026-10-21 v1.11: 모든 API 이용 권한 확인, 브라우저 → Gemini 파일 저장소 직접 업로드로 100MB까지)
- **차별점**: 음성·음악 파일 하나로 회의록과 화자 분석, Suno 역설계 프롬프트, 음향 진단까지 만들어 주는 AI 오디오 분석실입니다.
- **기능**: 파일을 올리면 AI가 음성 대화인지 음악인지 스스로 판별해 알맞은 분석을 합니다. / 음성은 화자별 역할·화법·발언 점유율을 차트로 보여 주고, 실행 과제·주요 질문·의결 사항이 담긴 회의록·인터뷰 보고서를 마크다운으로 만들어 복사합니다. / 음악은 장르·악기·분위기·템포를 분석해 Suno v5용 역설계 프롬프트를 뽑고, 고음 컷오프로 업스케일 음원인지 진단하며 파트별 믹싱 질감과 코드 진행을 설명합니다.
- **장점**: 음성·음악 자동 판별(파일 종류를 판별해 맞는 분석을 합니다) · 화자 분석(역할·화법·발언 점유율을 차트로 봅니다) · 회의록 보고서(실행 과제·질문·의결 사항을 정리합니다) · 음악 역설계(Suno 프롬프트와 음질·믹싱 진단을 만듭니다)
- **사용 순서**: 1 파일 올리기 → 2 자동 분석 → 3 결과 보기 → 4 복사·활용
- **활용 용도**: 회의록이 필요한 직장인(받아쓰기 불필요·화자별 발언 정리) · 음악을 역설계할 창작자(참고곡 분위기 재현·스타일 문구 확보) · 음질을 점검할 분(녹음 품질 점검·파일 종류 자동 처리)
- **단점·한계**: 100MB 넘는 파일은 못 올림 · 분석은 AI 해석이라 정확도 확인 필요 · 자동 판별 모드는 Gemini를 두 번 부름
- **키·계정·주의**: 회원 본인의 Google Gemini API 키로 동작합니다. 회의 녹음은 참석자의 동의를 받은 파일만 사용하세요.

### 이미지

#### AI 이미지 스튜디오 (`ai-image-studio`)
- 주소·폴더: https://ai-image-studio.buylife.xyz · `ai-image-studio/` · v1.34
- **차별점**: 한국어 아이디어 한 줄을 고품질 프롬프트로 바꾸고, 여러 AI 이미지 엔진으로 1~10장을 연속 생성하는 이미지 스튜디오입니다.
- **기능**: 1단계에서 짧은 아이디어를 구도·조명·스타일·렌즈·제외할 요소가 담긴 영문 프롬프트로 다듬어 줍니다. / 2단계에서 GPT Image, Gemini 나노바나나, FLUX 2.0, Seedream, Ideogram(글자 표현), Recraft(SVG 벡터), Z-Image 같은 엔진을 고르면, 그 모델이 지원하는 비율·해상도·화질·시드 옵션만 화면에 나타납니다. / 만든 이미지는 내 갤러리에 자동으로 보관되고 히스토리에서 언제든 다시 볼 수 있습니다.
- **장점**: 한국어 → 프롬프트(짧은 아이디어를 구도·조명·렌즈까지 담은 영문 프롬프트로 다듬습니다) · 여러 이미지 엔진(GPT Image·나노바나나·FLUX·Seedream·Ideogram·Recraft 등을 골라 씁니다) · 모델 맞춤 옵션(선택한 모델이 지원하는 비율·해상도·화질·시드만 보여 줍니다) · 갤러리 자동 보관(만든 이미지는 갤러리와 히스토리에 남아 다시 볼 수 있습니다)
- **최근 추가 (지도 보완 2026-10-23 2차)**: 이미지 호출·모델 목록을 공용 기준 코드로(v1.13~v1.15) · 시간 초과 자동 재시도 중단으로 이중 과금 방지(v1.17) · 상황별 영문 프롬프트 160개(v1.20)·회원별 커스텀 화풍(v1.21) · 저장소 비공개·서명 주소(v1.23) · 「바나나 캔버스로 보내 편집」(v1.24) · Ideogram·Recraft 11개 모델 연결(v1.25) · 갤러리 「형식 바꾸기」·변환 스튜디오에서 다시 저장(v1.27~v1.29) — 근거 `ai-image-studio/AGENTS.md`
- **사용 순서**: 1 아이디어 입력 → 2 프롬프트 다듬기 → 3 엔진·옵션 선택 → 4 생성·보관
- **활용 용도**: 프롬프트 작성이 어려운 분(영어 프롬프트 몰라도 가능·의도에 맞는 묘사 보강) · 여러 AI 결과를 비교하는 디자이너(엔진별 결과 한 번에 비교·모델 맞춤 옵션 자동) · SNS·블로그 이미지가 자주 필요한 분(작업물 자동 정리·재사용으로 시간 절약)
- **단점·한계**: 엔진마다 키(OpenAI·Gemini·Replicate)가 따로 필요 · 생성 비용이 엔진별로 달라 사용자가 비교해야 함
- **키·계정·주의**: 회원 본인의 API 키를 사용합니다(엔진에 따라 OpenAI·Gemini·Replicate 키). 이미지 생성 비용은 각 공급사 요금이 본인 계정에 적용됩니다.

#### AI 인물사진 자동화 (`portrait-photo`)
- 주소·폴더: https://portrait-photo.buylife.xyz · `portrait-photo/` · v1.45 (지도 카드 기준 v1.29 이후 아래 「최근 추가」 참고 · 2026-10-19 깨진 사진 안내·꺼진 버튼 이유 · v1.28 파일 이름 날짜 현지 날짜로 · v1.27 생성 전 사진 품질 점검·머리 위치 선 · v1.26 브라우저 안 얼굴 인식으로 머리 위치 자동 측정 — AI 비용 없음 · v1.25 일괄 저장 통일·머리 검사 강조·프로필 세트(1:1·4:5·원형, 미리보기)·증명사진 여유 구도·비즈니스 표정 분리 · v1.23 규격 저장 기본값을 머리 기준 추천 영역으로 · v1.22 디자인 리뉴얼 — 포토 스튜디오 그래파이트 변형: 사진 색 판단용 중립 회색 작업 화면, 단계 칩, 비주얼 매뉴얼)
- **차별점**: 사진 한 장으로 증명사진·비즈니스 프로필·SNS·시네마틱 인물 사진을 만드는 AI 인물사진 스튜디오입니다.
- **기능**: 촬영 목적을 고르면 비율·조명·배경·복장·포즈·필름 룩이 한 번에 맞춰지고, 항목을 직접 조합하거나 입꼬리·어깨·잔머리·눈높이를 다듬을 수 있습니다. / 한 번에 2~4장의 후보를 만들어 확대 비교로 고르고, 같은 설정으로 여러 장을 일괄 생성해 ZIP으로 저장합니다. / 한국·미국·영국·일본 등 공식 안내 기준 규격 21종으로 저장하고, 순백 배경 정리와 머리 비율 검사를 지원합니다. 공식 서류 통과를 보장하지는 않습니다.
- **장점**: 목적별 프리셋(증명·비즈니스·SNS·시네마틱 목적에 맞게 조명·배경·복장이 맞춰집니다) · 후보 2~4장 비교(여러 장을 동시에 만들어 확대 비교로 고릅니다) · 규격 21종 저장(한국·미국·영국·일본 등 공식 안내 기준 크기로 저장합니다) · 브라우저 보관(사진은 서버에 남기지 않고 내 브라우저에 보관합니다)
- **최근 추가 (지도 보완 2026-10-23)**: 서버 보관함 매일 정리·보관 30일 상한(v1.31) · 형식 바꾸기·바나나 편집으로 넘기기 · 「변환됨 · 형식」 표시(v1.41) — 근거 `portrait-photo/AGENTS.md`
- **사용 순서**: 1 사진 올리기 → 2 목적·옵션 선택 → 3 후보 생성 → 4 규격 저장
- **활용 용도**: 증명·여권 사진이 급한 분(사진관 방문 없이 준비·규격 크기 자동 맞춤) · 프로필 사진을 바꾸고 싶은 직장인(용도에 맞는 분위기·마음에 드는 컷 선택) · SNS 화보 컷이 필요한 크리에이터(촬영 없이 콘셉트 컷·결과물 바로 재사용)
- **단점·한계**: 공식 서류용 통과를 보장하지 못함 · 브라우저 최근 20장 외에는 서버 보관함에 직접 저장해야 다른 기기에서 보임(보관함은 30일 뒤 정리, v1.31)
- **키·계정·주의**: 회원 본인의 Gemini API 키를 사용합니다. 사진은 서버에 저장하지 않고 브라우저에 보관하며(원하면 비공개 보관함 저장), 본인 또는 동의받은 사진만 사용하세요.

#### AI 바나나 캔버스 자동화 (`banana-canvas`)
- **2026-11-13 v1.46·v1.47 메이커 P1**: `/batch` 「🛍 상품 대표사진 합성」 — 상품코드 작업표(엑셀 붙여넣기·CSV)나 파일 이름(`코드_main`·`코드_sub1`)으로 짝지어 상품마다 메인+서브 0~3장을 1000×1000 한 장으로 합성(서브 9곳 위치·15~50%·정사각 채우기), 한 개씩 실행·중단·실패만 다시, `코드_main.jpg` ZIP + 결과표 CSV/JSON. AI 0·서버 업로드 0. 상세페이지에서 보낸 상품은 결과를 그 상품 대표사진 칸으로 반환(공용 `product-photo-handoff`). 재사용: `src/lib/batch/productJobs.ts`·`composite.ts`·`runQueue.ts`. 운영 실물 확인(파일 21상품·ZIP·중단·390px). 인수인계 `banana-canvas/docs/IMPROVEMENT_HANDOFF_20261113_MAKER_FEATURE.md`.
- 주소·폴더: https://banana-canvas.buylife.xyz · `banana-canvas/` · v1.51 (지도 카드 기준 v1.13 이후 아래 「최근 추가」 참고 · 2026-10-21 AI 올인원 그래픽 병합: 📐 템플릿 그래픽 123종·메모 자동 입력·해상도 1K/2K/4K, 빠른 작업 비율 확장·부분 수정 지시 · v1.12 AI 포토 리메이크 병합: 옛 사진 복원·합성 소스별 지시·배경 선택·원본 비교 슬라이더, FREE 배지 해제 · 2026-10-19 업로드 대기 해제·꺼진 버튼 색 통일 · v1.09 부분 삭제 편집기 자동 스크롤 · v1.08 바나나 팝 차콜 리뉴얼)
- **차별점**: 사진 한 장으로 복원·스타일 변환·합성·배경 제거부터 앨범·만화까지 해 보는, Nano Banana 이미지 편집 도구 모음입니다.
- **기능**: 이미지 생성(카테고리 11종·비율 5종·프롬프트 제안)과 편집(복원·컬러화·채색·2배/4배 확대, 스타일 20종)을 한곳에서 합니다. / 소스 최대 5장을 얼굴을 고정한 채 합성하고, 배경 제거(투명 PNG)·브러시 부분 삭제·증명사진·평면도 3D 같은 빠른 작업도 지원합니다. / 인생 앨범, 만화 패널 3가지 스타일, 8컷 연속 스토리, 이미지 레시피 같은 스페셜 기능이 있고, 결과는 기록 30건에 남아 이어서 편집할 수 있습니다.
- **장점**: 생성·편집(복원·컬러화·채색·확대와 스타일 20종 변환을 합니다) · 최대 5장 합성(얼굴을 고정한 채 여러 소스를 합성합니다) · 빠른 작업(배경 제거·부분 삭제·증명사진·평면도 3D를 지원합니다) · 스페셜 기능(인생 앨범·만화 패널·8컷 스토리를 만듭니다)
- **최근 추가 (v1.42, 2026-10-26)**: 무료 이미지 도구 — 상세페이지 「✂ 누끼」 결과를 「↩ 상세페이지에 넣기」로 그 섹션 새 버전에 바로 저장, 얼굴 가리기 「숫자가 많은 자리만」(송장·전화번호, 글자 읽기 모델), 주문 리포트·라벨·서류의 「🙈 사진 속 개인정보 가리기」 바로가기로 연결.
- **최근 추가 (v1.41, 2026-10-26)**: 무료 이미지 도구에 글자 자리 가리기(송장·전화번호 등, 글자를 읽지는 않음)·「사진 일괄 손질로 보내기」(브라우저 임시 보관)·상세페이지 「✂ 누끼」에서 그림 받기.
- **최근 추가 (v1.40, 2026-10-26)**: 「🧰 무료 이미지 도구」(`/tools`) — 키 없이 브라우저에서 배경 지우기(지우기·되살리기 붓, 투명/색 배경), 얼굴 자동 가리기(모자이크·흐림·검게, 손 네모), 사진 2~16조각 나누기(선 끌기·ZIP). 경량 모델이라 섬세한 경계는 AI 작업 카드 권장.
- **최근 추가 (v1.39, 2026-10-26)**: 「🖼 사진 일괄 손질」(`/batch`) — 상품 사진 여러 장(최대 50)의 세로 높이를 맞추고(기본 860px) 문자·로고 워터마크(9곳 위치)·테두리를 넣고 촬영 정보·위치 정보를 지워 ZIP으로 받습니다. 브라우저에서만 처리(서버 전송·AI·키 없음).
- **최근 추가 (v1.34, 2026-10-24)**: 「🧽 무료 지우기(내 PC)」 — 여러 장(최대 50) 칠하기·「문구 찾기」(글자 위치 자동)·지우기·같은 비율 복사·일괄·ZIP을 회원 브라우저에서(LaMa·PP-OCRv4, 키·비용·서버 업로드 없음, WebGPU 우선). 공용 기준 코드 `browser-free-erase`의 기준 프로그램. 기존 「부분 삭제」는 Gemini 「AI로 다시 그리기」로 유지
- **최근 추가 (지도 보완 2026-10-23)**: 결과 30일 자동 삭제(v1.14) · 「📌 내 작업 레시피」·「이 컷만 다시」(v1.18) · 전후 비교 끌기 · 스토리보드·이미지 변환·인물사진과 주고받기(넘김 기록) — 근거 `banana-canvas/AGENTS.md`
- **사용 순서**: 1 작업 고르기 → 2 사진·지시 넣기 → 3 결과 확인 → 4 저장
- **활용 용도**: 사진 편집을 자주 하는 1인 셀러(포토샵 없이 기본 편집·상품 사진 빠른 정리) · 여러 사진을 합성하는 디자이너(모델·상품·배경 합성·연출 컷 시안 제작) · 오래된 사진을 살리고 싶은 분(추억 사진 복원·다양한 스타일 변환)
- **단점·한계**: Gemini 이미지 모델에 의존 · 업로드 파일 1시간 뒤 삭제라 원본 재업로드 필요 · 결과 기록은 30건 개수 제한 + 만든 지 30일 자동 삭제(v1.14 cron)
- **키·계정·주의**: 회원 본인의 Google Gemini API 키로 동작합니다. 올린 이미지는 비공개 임시 저장소에서 1시간 안에 삭제되며, 본인 또는 동의받은 사진만 사용하세요.

#### 이미지 스타일 분석기 (`style-dna-analyzer`)
- 주소·폴더: https://style-dna-analyzer.buylife.xyz · `style-dna-analyzer/` · v1.38
- **차별점**: 이미지 한 장의 카메라·조명·색감·화풍을 분석해, 어떤 생성 AI에서도 같은 느낌을 내는 마스터 프롬프트로 바꿔 주는 도구입니다.
- **기능**: 이미지를 올리면 AI가 카메라(앵글·샷·렌즈·심도), 조명(시간대·방향·대비), 실제 픽셀로 계산한 색상 팔레트, 스타일 핵심 요소를 분석해 영어·한국어 프롬프트를 만듭니다. / [스타일 복제]는 원본의 구도와 화풍을 그대로 재현하고, [스타일 변형]은 강도(0~100%)와 추가 지침에 맞춰 새롭게 재해석합니다. / 프롬프트를 바로 다듬고, 원하는 피사체로 실제 이미지를 만들어 원본과의 색감 일치율(%)을 비교합니다. 분석 결과는 보관함에 자동 저장됩니다.
- **장점**: 스타일 정밀 분석(카메라·조명·색 팔레트·스타일 요소를 분석합니다) · 복제·변형 모드(원본 그대로 재현하거나 강도를 정해 재해석합니다) · 영어·한국어 프롬프트(어떤 생성 AI에도 쓰는 마스터 프롬프트를 만듭니다) · 색감 일치율 비교(실제로 만들어 원본과의 색감 일치율을 봅니다)
- **최근 추가 (지도 보완 2026-10-23)**: 원본↔생성 비교 끌기(v1.27~) · 점검 지점 저장·가로/세로 분할(v1.31) · 이전 기록과 비교·추세 그래프(v1.33~v1.34) · 다크 테마 대비 보정 — 근거 `style-dna-analyzer/AGENTS.md`(「분석은 한 장씩」 단점은 그대로 — 일괄 분석 기록 없음)
- **사용 순서**: 1 이미지 올리기 → 2 분석 보기 → 3 모드 선택 → 4 생성·보관
- **활용 용도**: 레퍼런스 느낌을 재현하고 싶은 디자이너(감으로 쓰던 프롬프트 정밀화·같은 톤 시리즈 제작) · 영어 프롬프트가 부담되는 분(뜻을 이해하며 수정·그대로 또는 응용) · 결과물 일치도를 확인하는 실무자(브랜드 톤 유지 점검·수정 방향 명확화)
- **단점·한계**: 이미지 생성 비교는 이미지 모델용 키가 따로 필요 · 분석은 한 장씩
- **키·계정·주의**: 회원 본인의 Gemini·OpenAI·Claude API 키로 분석하고, 이미지 생성은 이미지 모델을 쓸 수 있는 본인 키가 필요합니다.

#### AI 4컷 만화 자동화 (`four-cut-comics`)
- 주소·폴더: https://four-cut-comics.buylife.xyz · `four-cut-comics/` · v1.36 (지도 카드 기준 v1.19 이후 아래 「최근 추가」 참고 · 2026-10-20 인스타 바로 게시·예약 게시·내 작품 여러 회차 한 번에 예약) · 디자인 크리에이티브 아틀리에 코믹 파스텔 변형(v1.12), 비주얼 매뉴얼
- **차별점**: 주제만 적으면 대본·캐릭터·컷 그림·한글 말풍선까지 만들어 주는 3·4·6컷 인스타툰 제작기입니다.
- **기능**: AI가 대본과 등장인물을 만들고, 인물별 캐릭터 그림을 모든 컷에 참고해 같은 인물이 같은 모습으로 나오게 그립니다. 컷 비율·그림 스타일 8종·장르 11종·단편/연재를 고릅니다. / 대본의 장면·대사를 고치고 캐릭터나 컷 단위로 다시 그리며, 한글 대사는 컷의 빈 곳에 말풍선으로 자동 배치됩니다. 말풍선은 끌어서 옮기고 크기·꼬리·색을 바꿉니다. / 인스타그램 게시 문구와 해시태그를 만들고, 같은 인물로 다음 화를 이어 만들어 한 장 이미지나 컷별 ZIP으로 저장합니다.
- **장점**: 대본·캐릭터 자동(주제 하나로 대본과 등장인물을 만듭니다) · 같은 얼굴 유지(캐릭터 그림을 참고해 모든 컷에서 같은 모습으로 그립니다) · 한글 말풍선(대사를 컷의 빈 곳에 자동 배치하고 끌어서 옮깁니다) · 연재·게시 문구(다음 화를 이어 만들고 인스타 문구를 함께 만듭니다)
- **최근 추가 (지도 보완 2026-10-23)**: 서버 보관함 매일 정리 cron(v1.25) · 「🔁 형식 바꾸기」(v1.26) · 「🎬 스토리보드로」 넘기기 · 최근 7일 게시 그래프 — 근거 `four-cut-comics/AGENTS.md`
- **인스타 게시(v1.15~v1.17, 2026-10-20)**: INSTA로 넘기기(바둑판·카드뉴스 4장) + **회원 본인 인스타 계정에 바로 게시·예약 게시**(바둑판 1장 또는 컷별 캐러셀, 비율 밖이면 흰 여백, 올라갈 장 미리보기, 최근 30일 게시 기록·예약 취소, 예약 실행은 Vercel 기본 또는 내 cron-job.org). **v1.19 「내 작품」에서 여러 회차 한 번에 예약**(이 브라우저·서버 보관함 작품, 매일·3일·매주·2주 간격) + 예약 대기 요약.
- **사용 순서**: 1 주제·형식 → 2 대본 확인 → 3 그리기 → 4 저장·연재·인스타 게시
- **활용 용도**: 인스타툰을 시작하고 싶은 분(그림 실력 없이 연재·한글 말풍선 바로 완성) · 브랜드 이야기를 전하는 소상공인(캐릭터로 친근한 홍보·시리즈 콘텐츠 구성) · 꾸준히 연재하는 크리에이터(연재 일정 유지·캡션 작성 시간 절약)
- **단점·한계**: 서버 보관함(「내 작품」)은 30일 뒤 정리되므로 오래 둘 작품은 내려받기 · 긴 연재는 웹툰 도구가 더 적합 · 회차 묶음 예약은 브라우저에서 그림을 변환해 올리므로 창을 닫으면 멈춤
- **키·계정·주의**: 회원 본인의 Google Gemini API 키로 동작합니다. 만든 이미지는 내 브라우저 보관함에 남고, 원하면 서버 보관함 「내 작품」(30일 보관)에 저장합니다.

#### 이미지 변환 스튜디오 (`image-convert-studio`)
- 주소·폴더: https://image-convert-studio.buylife.xyz · `image-convert-studio/` · v1.27
- **차별점**: 여러 장의 이미지를 한 번에 형식 변환·크기 조절하고 콜라주로 합치는, 브라우저에서 바로 쓰는 이미지 도구입니다.
- **기능**: 이미지를 최대 300장 올려 WebP·PNG·JPEG·AVIF로 한꺼번에 변환하고, 최대 너비·높이를 정해 크기를 제한한 뒤 결과를 ZIP으로 받습니다. / 0.5배~4배로 확대·축소하고, 선명도 보정을 켜면 확대해도 또렷함을 유지합니다. / 여러 장을 격자·가로·세로 레이아웃의 한 장 콜라주로 합쳐 저장합니다. 화면은 한국어와 English를 지원합니다.
- **장점**: 300장 일괄 변환(WebP·PNG·JPEG·AVIF로 한꺼번에 바꿉니다) · 확대·축소(0.5~4배로 크기를 바꾸고 선명도를 보정합니다) · 콜라주(격자·가로·세로 배치로 한 장에 합칩니다) · 브라우저 처리(이미지가 서버로 가지 않고 키도 필요 없습니다)
- **최근 추가 (지도 보완 2026-10-23)**: SNS·게시처 규격 프리셋 · 회전·반전·비율 자르기(v1.12) · 전후 비교 창 · 인물사진·바나나·4컷 보관함에 「다시 저장」(v1.22~, 다른 프로그램에서 넘겨받기) — 근거 `image-convert-studio/AGENTS.md`
- **사용 순서**: 1 이미지 올리기 → 2 형식·크기 → 3 변환 → 4 저장
- **활용 용도**: 웹사이트 속도를 챙기는 운영자(페이지 로딩 개선·일괄 처리로 시간 절약) · 상품 이미지를 규격에 맞추는 셀러(마켓 업로드 오류 감소·화질 유지한 크기 조정) · 여러 사진을 한 장으로 보여 줄 분(후기·비교 이미지 제작·파일이 서버로 가지 않음)
- **단점·한계**: AI 기능 없음 · 대량 처리 시 브라우저 메모리 사용이 큼
- **키·계정·주의**: API 키가 필요 없습니다. 모든 처리는 내 브라우저 안에서만 이뤄져 이미지가 서버로 전송되지 않으며, 사진이 많거나 크면 처리 시간이 길어질 수 있습니다.

#### AI 패션스타일 자동화 (`fashion-style`)
- 주소·폴더: https://fashion-style.buylife.xyz · `fashion-style/` · v1.14
- **차별점**: 내 사진에 AI 스타일리스트가 추천한 코디를 직접 입혀 보고, 메이크업·헤어까지 완성하는 가상 피팅 스튜디오입니다.
- **기능**: 인물 사진을 올리고 면접·데이트·공항 패션 같은 상황을 적으면 의상과 액세서리를 추천하고 아이템 이미지를 만들어 내 옷장에 담아 줍니다. / 아이템을 사진 위로 끌어다 놓거나 눌러서 입혀 보고, 겹쳐 입기·갈아입기, 배경 유지 또는 상황에 맞게 변환을 고릅니다. 되돌리기와 원본 비교로 결과를 확인합니다. / AI 뷰티 스튜디오가 얼굴과 스타일을 분석해 메이크업·헤어스타일을 제안하고 적용해 주며, 결과는 PNG·JPEG로 저장합니다.
- **장점**: 상황별 코디 추천(면접·데이트·공항 같은 상황에 맞는 의상·액세서리를 추천합니다) · 끌어다 입혀 보기(아이템을 사진에 놓아 겹쳐 입기·갈아입기를 합니다) · 메이크업·헤어(얼굴과 스타일에 맞는 메이크업·헤어를 적용합니다) · 브라우저 보관(사진과 옷장은 서버에 남기지 않습니다)
- **사용 순서**: 1 사진 올리기 → 2 코디 추천 → 3 가상 피팅 → 4 뷰티·저장
- **활용 용도**: 옷 고르기가 고민인 분(사기 전 미리 입어 보기·자리별 맞춤 코디) · 메이크업·헤어까지 맞춰 볼 분(전체 스타일 한 번에·새 스타일 부담 없이 시도) · 패션 상품을 파는 셀러(착용 컷 시안 제작·브라우저에 결과 보관)
- **단점·한계**: 옷장·결과가 브라우저에만 저장 · 실제 상품 구매 연결 없음
- **키·계정·주의**: 회원 본인의 Gemini API 키로 동작합니다. 사진과 옷장은 서버에 저장하지 않고 이 브라우저에만 보관되며, 본인 또는 동의받은 사진만 사용하세요.

#### 감성 글귀 이미지 (`emotion-writer`)
- **2026-10-23 v1.26**: 사진 검색칸 옆 「🔤 영어로」(공용 사전으로 검색어·글귀를 영어 단어로 바꿈, AI 없음), 영어 결과가 없으면 「한국어로 다시 찾기」.
- **2026-10-22 v1.24~v1.25**: 「📦 전체 6가지 ZIP」, 배경 어둡기 추천·크기별 글자 대비 ⚠, ZIP 전 확인(그대로·어둡기 올리기·글자 자리 바꾸기), 바나나 캔버스·이미지 스튜디오로 배경 만들기 연결.
- **2026-10-22 v1.17~v1.23**: 「인스타에 올리기」(1:1 완성 이미지를 INSTA 새 글로), 「📐 다른 크기로 받기」 6종(AI 재호출 없음), Pixabay 검색 결과 0장 버그 수정, 검색칸 기본값을 안내 문구로.
- 주소·폴더: https://emotion-writer.buylife.xyz · `emotion-writer/` · v1.27
- **차별점**: 마음을 울리는 감성 글귀를 배경 사진 위에 얹어, 카톡·밴드·SNS에 바로 나누는 카드 이미지를 만드는 스튜디오입니다.
- **기능**: 명언·좋은 글, 건강·행복 기원, 카톡·밴드 공유 문구 중 주제를 고르면 AI가 글귀 5개를 만들고, 직접 쓴 문구를 그대로 써도 됩니다. / 배경은 나노바나나로 만들거나 Pixabay·Pexels 사진 중에서 고르며(「🔤 영어로」로 한글 검색어를 영어로 바꿔 찾기), 9:16·1:1·3:4 비율을 지원합니다. 바나나 캔버스·이미지 스튜디오로 글귀 분위기의 배경 만들기를 넘길 수도 있습니다. / 한글 글꼴·글자 색·배치·줄 수·배경 어둡기를 조절해 합성하고, 글자 대비가 모자라면 어둡기 추천값을 알려 줍니다. PNG·JPG 저장과 함께 인스타 1:1·4:5·스토리 9:16·3:4·유튜브 썸네일·가로 공유 6가지 크기를 AI 재호출 없이 따로 받거나 ZIP 하나로 받고, 1:1 이미지는 INSTA 포스팅 새 글로 바로 넘깁니다.
- **장점**: 주제별 글귀 5개(명언·기원·공유 문구를 AI가 만듭니다) · 배경 선택(AI 배경이나 무료 사진을 고릅니다) · 읽기 쉬운 합성(글꼴·색·배치와 어둡기 추천으로 대비를 맞춥니다) · 6가지 크기 한 번에(채널별 크기를 다시 그려 ZIP으로 받습니다)
- **사용 순서**: 1 주제 고르기 → 2 글귀 만들기 → 3 배경 고르기 → 4 완성·저장
- **활용 용도**: 감성 글귀를 나누는 SNS 운영자(매일 올릴 콘텐츠·채널별 크기 한 번에) · 인사·안부를 보내는 분(정성 있는 인사 카드·여러 비율 저장) · 한글 디자인을 살리고 싶은 분(예쁜 한글 타이포·디자인 툴 불필요)
- **단점·한계**: 사진 사이트 키(Pixabay·Pexels)가 따로 필요 · 인스타 바로 넘기기는 1:1에서만 · 넘긴 뒤 게시하지 않은 이미지는 INSTA 첨부 저장소에 남음 · 글자 대비 계산은 그림자를 넣지 않은 보수적 기준
- **키·계정·주의**: 회원 본인의 Gemini API 키를 사용하고, 사진 사이트(Pixabay·Pexels)도 본인 키를 등록합니다. 사진 사이트 이미지는 각 사이트 이용 조건을 따릅니다.

#### AI 올인원 그래픽 자동화 (`allinone-graphic`)
- **병합됨 → `banana-canvas`(2026-10-21)**: 템플릿 123종·칸 자동 입력·화풍/언어/해상도·참고 이미지·브러시 부분 수정·비율 확장은 바나나 캔버스 v1.13 「📐 템플릿 그래픽」·「빠른 작업」으로 옮김(템플릿 데이터 기준 `banana-canvas/src/lib/bnc/graphicTemplates.ts`). 이 앱(v1.09)은 이동 안내만 남고 카탈로그에서 숨김. 아래는 병합 전 기록.
- 주소·폴더: https://graphic.buylife.xyz · `allinone-graphic/` · v1.10
- **차별점**: 키워드나 기획서 한 장으로 상업용 이미지를 만들고, 브러시로 원하는 부분만 고치거나 화면을 넓히는 올인원 그래픽 스튜디오입니다.
- **기능**: 개발·커머스·마케팅·창작·인테리어 등 19개 직군의 123종 템플릿(상품 누끼컷·배너·썸네일·인포그래픽·청첩장 등)에서 골라 시작합니다. / 회의록·기획서(.txt·.md·.json·.pdf)를 올리면 AI가 분석해 입력 항목을 자동으로 채우고, 1K·2K·4K 해상도와 실사·3D·수채화·픽셀아트 등 11가지 화풍, 이미지 속 한글·영문 글자를 지원합니다. / 캔버스 브러시로 칠한 영역을 교체·추가·제거하고, 1:1 이미지를 16:9나 9:16으로 자연스럽게 확장합니다.
- **장점**: 123종 템플릿(19개 직군 템플릿에서 시작합니다) · 기획서 자동 입력(문서를 올리면 입력 항목을 채웁니다) · 최대 4K(1K·2K·4K와 11가지 화풍을 고릅니다) · 부분 수정·확장(브러시로 고치고 화면 비율을 넓힙니다)
- **사용 순서**: 1 템플릿 고르기 → 2 내용 입력 → 3 렌더링 → 4 수정·저장
- **활용 용도**: 다양한 그래픽이 필요한 소상공인(업종 맞춤 디자인·외주 비용 절약) · 기획서로 작업하는 마케터(기획→시안 단축·최대 4K 고화질) · 부분만 고치고 싶은 디자이너(원하는 곳만 수정·구도 확장)
- **단점·한계**: 템플릿이 많아 고르기 어려울 수 있음 · Gemini 이미지에 의존
- **키·계정·주의**: 회원 본인의 Google Gemini API 키로 동작합니다. 이미지 속 글자와 상표는 사용 전에 직접 확인하세요.

#### AI 포토 리메이크 자동화 (`photo-remake-studio`)
- **병합됨 → `banana-canvas`(2026-10-21)**: 복원·컬러화·확대·사물 합성·비교 슬라이더는 바나나 캔버스 v1.12로 옮김. 이 앱(v1.11)은 이동 안내와 브라우저 보관함 내려받기만 남고 카탈로그에서 숨김. 아래는 병합 전 기록.
- 주소·폴더: https://photo-remake-studio.buylife.xyz · `photo-remake-studio/` · v1.12
- **차별점**: 오래된 사진을 원래 구도 그대로 복원·컬러화하고, 인물 사진에 사물을 자연스럽게 합성하는 AI 포토 리메이크 스튜디오입니다.
- **기능**: 사진 복원은 긁힘·찢어짐·빛바램을 고치고 흑백 사진에 색을 입히며, 얼굴·나이·구도를 보존한 채 실제 2배·4배(긴 변 최대 8192px)로 확대합니다. / 사물 합성은 기본 사진에 사물을 최대 5장까지 넣고 사물별 착용·사용 방식을 지시합니다. AI가 합성 지시를 제안하고, 배경 유지 또는 변경을 고릅니다. / 원본과 결과를 비교 슬라이더로 보고 실제 픽셀 크기를 확인한 뒤 JPEG·PNG로 저장하며, 최근 20개는 내 브라우저 보관함에 남습니다.
- **장점**: 원래 구도 복원(긁힘·빛바램을 고치고 구도를 지킵니다) · 흑백 컬러화(흑백 사진에 자연스러운 색을 입힙니다) · 실제 2·4배 확대(긴 변 최대 8192px까지 키웁니다) · 사물 합성(최대 5개 사물을 착용·사용하게 합성합니다)
- **사용 순서**: 1 사진 올리기 → 2 작업 선택 → 3 지시·생성 → 4 비교·저장
- **활용 용도**: 오래된 가족사진을 살릴 분(추억 사진 되살리기·구도 변형 없음) · 작은 사진을 키워야 하는 분(인쇄 품질 확보·흐림 없는 확대) · 사진에 사물을 더할 분(연출 컷 제작·어색함 없는 합성)
- **단점·한계**: 결과가 브라우저(최근 20개)에만 남음 · Gemini 이미지 비용 발생
- **키·계정·주의**: 회원 본인의 Gemini API 키를 사용합니다. 원본 사진은 서버에 보관하지 않으며, 본인 사진이나 동의받은 사진만 사용하세요.

### 이커머스

#### 상품소싱 자동화 (`trending-product-finder`)
- **2026-10-26 v1.28(EC-W7)**: 관세청 과세환율(공용 참고 표, 키 등록 뒤 자동) · 💱 외화 원가(달러·위안·엔·유로) 입력 · 관세를 (원가+운송비)에, 부가세를 (과세가격+관세)에 붙이도록 계산 순서 바로잡음(영수증에 과세가격·관세·부가세 줄) · `/fees` 수입 관세율 참고표(12품목군, 공식 미확인 ⚠ + 관세법령정보포털 바로가기) · 관심 목록별 「기회 점수 ○점 이상만 알림」.
- **2026-10-25 E9(v1.28에 배포)**: 「🛒 쇼핑몰 흐름」 띠(소싱→상세페이지→주문 리포트→셀러 라벨, `?flow=shop`으로 들어왔을 때만)·상세페이지 링크에 흐름 표시. 공용 `shop-flow-bar` 사본.
- **2026-10-25 v1.27(E1)**: 마진 계산기 「판매할 마켓」 — ESM 공식 카테고리 요율 자동(✅)·쿠팡 참고(⚠)·11번가·스마트스토어 대표값(⚠), 배송 방식(선결제 3.3%)·판매자 할인·추가 수수료·포장비·월 고정비 → 정산 영수증·손익분기·목표 마진 판매가·5개 마켓 비교, 일괄 마진 마켓 선택, `/fees`·계산기가 공용 `market-fees` 사본 한 곳을 읽음.
- **2026-10-22 v1.23**: 소싱 결과·⭐ 관심 상품에 「📄 상세페이지」 — AI 상세페이지 자동화 새 상품 화면을 상품명·원본 링크를 채워 새 창으로 엶(도매가·사진은 넘기지 않음). 마진 계산기에서는 추천판매가를 상세페이지 「정상가」로 함께 넘길 수 있음(선택).
- **2026-10-21 v1.22**: 구형 `gemini-2.0-flash` 2곳 → `gemini-3.5-flash`, 키 머리글 전송.
- **2026-10-20 v1.15~v1.19**: 매일 리포트·소싱 알림·가격 알림 실행 방식 회원 선택(AIMaster 기본 또는 내 cron-job.org)·일시정지/재개, 하루 1번·중복 발송 방지, 실행 상태 줄(관심 목록·상품 알림 개수).
- **2026-10-17 v1.09~v1.14**: 리포트 페이지 나눔·키워드별 기회점수 추이 그래프, DB 조회 장애와 「자료 없음」 구분 안내, 생성 자료 30일 자동 삭제(관심 상품은 유지).
- 주소·폴더: https://trending-product-finder.buylife.xyz · `trending-product-finder/` · v1.38 (스마트 매트릭스 다크, 쿠팡 상품소싱기: 판매량순 순위·리뷰 거르기·키워드 자동 검색·매일 예약·거부 징후 일시정지 / **스마트스토어 상품소싱기**(v1.34): 같은 확장에서 마켓 「네이버 쇼핑」 — 랭킹순 1페이지의 구매 수·리뷰 수·가격비교 판매처 수로 거르기, `/naver-reviews`, 같은 저장 표에 `market` 칸, 매일 예약은 마켓별(v1.35). 한계: 가격비교로 묶인 상품은 네이버가 구매 수를 주지 않음)
- **화면(v1.08)**: 대시보드 기회 키워드 TOP 5·연결 상태 · 리포트 키워드 매트릭스 표(기회점수 순·🌏 소싱 바로가기) · 숫자 읽는 법이 있는 그림 매뉴얼
- **차별점**: 관심도는 오르는데 경쟁은 적은 상품을 네이버 데이터로 찾아 소싱 기회를 추천하는 상품 발굴 도구입니다.
- **기능**: 아는 키워드가 있으면 카테고리와 키워드(최대 10개)를 등록하세요. 네이버 쇼핑인사이트 관심도 추이로 기회 점수 순위를 매기고, AI가 유망한 이유를 설명해 줍니다. 리포트는 페이지로 넘겨 보고 키워드별 기회점수 추이를 작은 그래프로 확인합니다. / 무엇을 팔지 정하지 못했다면 카테고리와 대표 키워드 하나만 넣으세요. 연관 키워드의 월간 검색수·경쟁 정도로 후보 상품군을 추천하고, 마음에 드는 후보는 눌러서 관심 목록에 바로 추가합니다. / 도매매·11번가 상품 검색과 YouTube 영상 반응으로 소싱처와 트렌드 신호를 함께 확인하고, 마진 계산기로 판매가를 정한 뒤 「📄 상세페이지」로 AI 상세페이지 자동화에 상품명·원본 링크(선택 시 정상가)를 넘깁니다. / 매일 리포트·소싱 알림·가격 알림은 AIMaster 기본 실행이나 회원 본인 cron-job.org 중 고르고 일시정지·재개합니다.
- **장점**: 기회 점수 순위(쇼핑인사이트 관심도 추이로 유망 키워드에 기회 점수를 매깁니다) · 카테고리로 후보 추천(대표 키워드 하나로 연관 키워드·검색수·경쟁 정도를 모아 추천합니다) · 점수 추이 확인(키워드별 기회점수 변화를 그래프로 봅니다) · 상세페이지로 연결(고른 상품을 상세페이지 제작 화면으로 바로 넘깁니다)
- **사용 순서**: 1 키 등록 → 2 관심 키워드 등록 → 3 리포트 생성 → 4 후보 검토·상세페이지
- **활용 용도**: 무엇을 팔지 고민하는 초보 셀러(감이 아닌 데이터로 선택·레드오션 회피) · 카테고리를 넓히려는 셀러(신규 카테고리 탐색·판단 근거 확인) · 소싱처를 빨리 찾아야 하는 분(소싱 시간 단축·상세페이지 제작까지 빠른 연결)
- **단점·한계**: 필요한 키가 많음(네이버 HUB·검색광고·AI, 선택 키 여럿) · 경쟁도 반영은 검색광고 값 위주 · 리포트·추이 자료는 만든 날부터 30일만 보관 · 상세페이지로는 도매가·사진을 넘기지 않음(사진은 직접 올림)
- **키·계정·주의**: 회원 본인의 네이버 API HUB·검색광고 API 키와 OpenAI 또는 Gemini 키를 사용합니다. 도매매·11번가·YouTube 키는 그 기능을 쓸 때만 필요합니다.

#### AI 영상렌더 스튜디오 (`video-to-gif`)
- **2026-10-24 v1.25**: 이커머스 전용 탈피 ➔ 전문 영상 렌더링 스튜디오로 명칭 및 아이덴티티 전면 개편, 표준 7대 컴포넌트 기반 연동 & 사용 매뉴얼(/guide) 리뉴얼 탑재.
- **2026-10-24 v1.20~v1.24**: 「⚡ 내 PC 고속 변환」 로컬 렌더러(호스트 1.30, 네이티브 FFmpeg 3~4배 가속), 영상 정규화(normalize), 용량 압축(compress), 무한 루프(loop), 오디오 마스터링(audio) 명령 탑재.
- **2026-10-23 v1.15~v1.18**: 변환 속도 개선(한 번에 만들기·넘친 만큼 건너뛰기, 10초 시험 영상 약 4.4배 빠름), 진행률 바로잡기, 영상 파일만 받기·끌어 놓기, 매뉴얼·실패 안내 정리.
- **2026-10-22 v1.12~v1.14**: 대기 목록 영상 첫 장면 썸네일, 끌어서 고르는 구간 막대·장면 미리보기·구간 반복 재생, 완료된 GIF를 「🛍 상세페이지로」 보내 AI 상세페이지 섹션에 넣기.
- **2026-10-22 v1.11**: 구간 자르기(시작·끝 초), 완료된 GIF 전체 ZIP(공용 `store-zip`), 변환 엔진 불러오기 실패 복구.
- 주소·폴더: https://video-to-gif.buylife.xyz/dashboard · `video-to-gif/` · v1.35 · FREE
- **차별점**: 무설치 브라우저 WASM 엔진부터 3배 빠른 내 PC 하드웨어 가속까지 지원하는 차세대 영상 변환 & 스마트 렌더링 스튜디오입니다.
- **기능**: MP4·MOV·MKV·AVI·WebM 영상을 한 번에 최대 20개(파일당 200MB)까지 고르거나 끌어 놓고, 프레임 수(40·50fps)와 가로 크기(160~860px)를 고릅니다. / 파일마다 첫 장면 썸네일을 보며 시작·끝 초를 입력하거나 막대 손잡이를 끌어 구간을 고르고, 장면 미리보기와 구간 반복 재생으로 확인합니다. / 용량 제한(8MiB)을 넘으면 10단계 지능형 사다리가 넘친 비율만큼 크기와 FPS를 자동으로 낮춰 화질을 최대로 보존합니다. / 완성된 GIF는 하나씩 또는 전체 ZIP으로 받고, 「🛍 상세페이지로」를 누르면 AI 상세페이지 자동화의 원하는 섹션에 바로 넣습니다. 모든 연산은 사용자 기기 메모리에서만 이루어져 100% 프라이버시가 보장됩니다.
- **장점**: 20개 일괄 변환(영상 최대 20개를 한 번에 변환합니다) · 구간 고르기(막대를 끌고 미리보기로 원하는 장면만 자릅니다) · 8MB 자동 맞춤(넘친 만큼 줄여 빠르게 다시 만듭니다) · 브라우저 및 내 PC 처리(영상이 서버로 가지 않고 키도 필요 없습니다)
- **사용 순서**: 1 동영상 파일 등록 → 2 타임라인 정밀 설정 → 3 초고속 렌더링 가동 → 4 결과물 다운로드 & 연계
- **활용 용도**: 영상 콘텐츠 에디터(유튜브·숏츠·SNS 모션·웹 임베드용 고화질 GIF) · 상세페이지를 만드는 셀러(구매 전환 높이는 움짤·섹션에 바로 넣기) · 영상이 많은 디자이너(반복 작업 감소·화질·용량 균형) · 용량 제한이 까다로운 분(업로드 실패 방지·파일이 서버로 가지 않음)
- **단점·한계**: 브라우저 처리라 큰 영상은 느리고 기기 성능에 따라 시간이 달라짐 · 결과를 서버에 저장하지 않음 · 아주 복잡한 영상은 가장 작은 단계에서도 8MiB를 넘으면 실패(구간·가로폭·fps를 줄여 다시 시도) · 브라우저가 못 읽는 코덱은 썸네일·길이 표시가 빠짐
- **키·계정·주의**: API 키가 필요 없습니다. 변환은 내 브라우저 안에서만 이뤄져 영상이 서버로 올라가지 않고, 처음 한 번 변환 엔진(약 25~30MB)을 내려받으며 속도는 기기 성능에 따라 다릅니다.

#### AI 11번가 상품 자동등록기 (`elevenst-register`, 2026-11-11 새 프로그램)
- **2026-11-13 v1.06**: 대표 이미지 = 상세페이지 합성 대표사진(`main_image_url`) 우선, 없으면 원본 사진. 로그인 정책 2건.
- 주소·폴더: https://elevenst-register.buylife.xyz · `elevenst-register/` · v1.03 비공개(뼈대 + 「API키등록·플랫폼연동」 키 저장·읽기만 연결 시험, 11번가가 해외 IP를 막아 서울 지역에서 Fixie 없이 직접 연결)
- 기능(예정): 11번가 키·고정 IP 연결 시험, 상세페이지 상품 → 카테고리·가격·배송 → 검사 → 등록 → 바로 전시중지, 등록 기록.
- 장점: 공식 Seller API(화면 조작 없음), 쿠팡 운영의 이미지 짧은 주소·`sending` 먼저 기록·재시도 0 구조 재사용, 상품소싱기 11번가 키 재사용.
- 단점: 「임시저장」 없음, 회원이 11번가 「API 관리」에 IP 직접 등록, 하루 등록 500개 한도, 키 1년 만료.
- 활용: 스마트스토어·쿠팡과 같은 상세페이지 상품을 11번가에도 올리는 판매자.
- 문서: [`elevenst-register/AGENTS.md`](../elevenst-register/AGENTS.md) · 명세 [`elevenst-register/docs/API_SPEC_NOTES.md`](../elevenst-register/docs/API_SPEC_NOTES.md)

#### AI 쿠팡 운영 자동화 (`coupang-ops`)
- 주소·폴더: https://coupang-ops.buylife.xyz · `coupang-ops/` · v1.20 (2026-10-31: 연동 화면 표 구조, 메일 Resend·카카오 나에게 보내기, 회원 본인 고정 IP 필수, 발주서·송장 파일, 복사 등록, 회수 송장, 출고지·반품지 관리, 키 만료 알림) (쿠팡 셀러 콘솔 스타일)
- 기능: 회원 본인 WING 키 등록·연결 시험, 상세페이지 상품 → 쿠팡 저장, 이미지 규격 실측, 반려 사유·삭제 후 재전송, 내 상품·옵션 가격/재고/판매 상태, 품절 예방, 발주서·송장·출고중지·오늘 할 일, 고객 문의·AI 답변 초안(회원 본인 Claude 키), 반품 입고 확인·승인, 교환 처리, 오래 멈춘 배송, 매출·정산(실제 수수료·순이익), 상품 수정, 일괄 가격·재고, 즉시할인·다운로드 쿠폰, 아침 요약 알림, 연속 등록·AI 추천.
- 장점: 공식 API라 확장·브라우저 조작 없음, 쓰기는 직전 값 재확인·2단 확인·재시도 없음, 버튼을 눌렀을 때만 조회해 호출 수 보호.
- 단점: 쿠팡 허용 IP 때문에 모든 호출이 운영자 Fixie(월 호출 한도)를 거침, 주문·재고·승인 요청 쓰기는 실제 시험 전.
- 활용: 쿠팡 판매자의 등록·재고·주문 일상 업무. `shop-detail-page` 상품을 재사용.
- 문서: [`coupang-ops/AGENTS.md`](../coupang-ops/AGENTS.md)

#### AI 스마트스토어 상품 자동등록기 (`smartstore-register`, 2026-10-27 이름 변경 — 옛 이름 「스마트스토어 상품등록 자동화」)
- **2026-11-13 v1.27**: 대표 이미지 = 상세페이지 합성 대표사진(`main_image_url`) 우선(화면·확장 작업 모두). 로그인 정책 2건·저장공간 위젯. 확장 실제 채우기는 미확인.
- **2026-10-27 v1.06**: **「바로 등록」 첫 실제 성공(14:03, 판매자센터 「상품저장이 완료되었습니다」 주인님 화면 확인)**. 그 전까지 막던 원인을 차례로 해결: 숫자 서식 칸이 화면만 바뀌고 내부 값이 비던 문제(AngularJS 모델에 직접 넣고 모델 값으로 확인, 운영 모드라 `injector`로 `$rootScope`), 저장 결과를 확인 없이 성공 처리하던 문제(주소 변화·완료 문구=성공, 새 오류 문구=실패, 불분명하면 `ng-invalid` 칸 이름 기록), 고시 「A/S 책임자 또는 소비자 상담 관련 전화번호」(라벨 글자로 찾기), 「어린이제품인증」(기본값에서 회원이 「인증대상 아님」 선택), 「상품속성 미입력 확인」 창(「다음에 할래요」), 새 창 대신 기존 판매자센터 탭을 닫고 같은 자리에 새 탭.
- **2026-10-27 v1.05**: 실제 시험 세 방식 모두 통과 — 「입력만」 18칸, 「임시저장까지」 임시저장 완료, 「바로 등록」 등록 완료(전시중지). 시험 중 찾은 보정 6건(배송 selectize 칸은 화면 목록에서 정확히 같은 보기 고르기, PC 임시저장 버튼은 `progress-button` 속성, 에디터 「등록」 뒤 닫힘 대기 45초·재클릭, 첫 화면 15초에 상품 등록 주소로 재이동·실패 시 실제 화면 기록, 전시 상태 라디오 실제 이름 `vm.singleChannelProductMap[channelServiceType].channelProductDisplayStatusType`, 기본값 저장 직후 표시) + **같은 상품 「바로 등록」 중복 막기**(「등록 완료」 기록이 있으면 「한 번 더 등록합니다」 체크가 있어야 보냄).
- **2026-10-27 v1.04**: 배송 칸 자동 입력 — 템플릿 이름이 있으면 「배송비 템플릿」 목록 창에서 「선택」, 없으면 택배사·배송비 종류·기본 배송비·무료 조건 금액 직접 입력(기본값 화면 칸 4개 추가). 예전 코드가 노리던 `vm.savedTemplate['DELIVERY']`는 고르는 칸이 아니라 「템플릿 추가」 체크 상자였음을 저장본으로 확인. 확장이 `X-Ext-Version`을 보내고 서버는 새 동작이 든 작업을 v1.04 미만 확장에 넘기지 않음. **실제 「입력만」 시험: 18칸 전부 자동 입력, 멈춘 칸 0**(택배사·배송비는 selectize라 화면 목록을 열어 정확히 같은 보기를 누르도록 보정 — 이 보정은 미배포 대기).
- **2026-10-27 v1.03**: 실제 「입력만」 시험 6회로 보정 — 접힌 섹션 먼저 펼치기, 「이전 작성 내용」 확인 창 처리, 스마트 에디터 팝업 창 찾기(팝업 허용 1회 안내), 에디터 사진은 파일 칸 click() 가로채기(MAIN)로 넣기, 판매자센터 창을 맨 앞 새 창으로, 상태 창 오른쪽 위 버전 알약·「연결됨」 표시·한국 시간. **6회째 결과: 배송 템플릿(원래 수동)만 남고 카테고리~판매자 코드·대표 이미지·상세설명 섹션 사진 12장까지 자동 입력 성공**.
- **2026-10-26 v1.02(EC-W8 2단계)**: 크롬 확장 v1.02 — 「확장 연결」 화면(ZIP 받기·설치 확인·버튼 한 번 연결, 토큰은 해시로만 저장), 30초마다 작업 받기(서버가 한 번만 넘김), 판매자센터 「상품 등록」 탭에서 카테고리·상품명·판매가·즉시할인·재고·대표 이미지·상세설명(스마트에디터 ONE에 섹션 이미지 순서대로)·고시·A/S·판매자 코드 입력, 칸 하나라도 실패하면 저장 버튼 안 누름, 결과·멈춘 칸 보고. 배송 템플릿 고르기·추가 이미지·옵션은 아직 수동.
- 주소·폴더: https://smartstore-register.buylife.xyz · `smartstore-register/` · v1.13 (스토어 등록 워크벤치 스타일, 2026-10-26 신규, EC-W8 1·2단계)
- **차별점**: 네이버가 남의 스토어 API 키 대리 운영을 허용하지 않아, 서버 API가 아니라 **회원 본인 크롬 확장이 판매자센터 화면 칸을 이름(`ng-model`)으로 찾아 채우는** 방식. 상세페이지 자동화 상품을 그대로 불러옴(같은 DB, 본인만).
- **기능(v1.01)**: 상세페이지 자동화 상품을 불러와 스마트스토어 「상품 등록」 칸에 넣을 값(15칸 안팎, `ng-model` 기준)을 미리 보여 주고 빠진 필수값을 경고, 스토어 기본값(원산지·A/S·고시·배송 템플릿) 1회 저장, 등록 방식(입력만·임시저장까지·바로 등록=기본 전시중지)으로 작업 만들기(진행 중 작업 있으면 거절), 등록 기록 30일 정리. 크롬 확장은 2단계.
- **재사용 부품**: 칸 값 만들기 `src/lib/smartstore/fields.ts`(쿠팡용 프로그램에 복사 예정) · 비공개 버킷 서명 주소 `src/lib/data.ts` · 뼈대는 `shop-order-report`
- **장점**: 다시 입력 없음, 기본값 「입력만」, 중복 작업 막기, 판매자 관리 코드 `AIM-…`, 시험 6개
- **단점**: 확장 미완성(2단계), 판매자센터 화면이 바뀌면 확장 수정 필요, Claude 크롬 확장이 판매자센터를 못 열어 화면 검수는 주인님 캡처·저장본 필요
- 문서: [`smartstore-register/AGENTS.md`](../smartstore-register/AGENTS.md) · 플랜 [`PLAN_20261026_EC_W8_SMARTSTORE_EXTENSION.md`](../trending-product-finder/docs/PLAN_20261026_EC_W8_SMARTSTORE_EXTENSION.md) · 화면 분석 [`EC_W8_SMARTSTORE_FORM_ANALYSIS_20261026.md`](../trending-product-finder/docs/EC_W8_SMARTSTORE_FORM_ANALYSIS_20261026.md)

#### AI 쇼핑몰 주문·매출 리포트 자동화 (`shop-order-report`)
- **2026-10-25 v1.03(E9)**: 「🏷 발송 전 주문 N건 라벨 만들기」 — 셀러 라벨로 바로 보내기(주소 안 표, 서버·개인정보 없음, 최대 300줄)·라벨용 엑셀 받기, 「🛒 쇼핑몰 흐름」 띠. 공용 `shop-flow`·`shop-flow-bar` 기준.
- 주소·폴더: https://shop-order-report.buylife.xyz · `shop-order-report/` · v1.08 (셀러 워크벤치 스타일, 2026-10-25 신규, 쇼핑몰 묶음 E7·E8)
- **차별점**: 판매 「후」 실적 — 상품소싱 키워드 리포트와 달리 실제 주문 파일로 매출·순이익을 낸다. 저장 방식 A(주인님 결정): 주문은 회원 PC 브라우저(IndexedDB)에만, 서버 데이터 표 없음, 개인정보 열은 읽지 않음.
- **기능(v1.02)**: 📥 마켓(스마트스토어·쿠팡·11번가·G마켓·옥션) 자동 인식·열 맞추기 기억·중복 제거·예시 파일 · 📦 상태 6종 · 💰 일·주·월·상품·마켓 매출·정산(없으면 수수료 추정·표시)·원가·택배·광고비 → 순이익, 엑셀·인쇄 · 📉 재고 소진(7·14·30일) · ⭐ 리뷰 별점·자주 나온 말·불만(무료) + 선택 AI 요약(본인 Gemini, `gemini-3.5-flash-lite`) · ⚙ 설정 파일 내보내기/가져오기
- **재사용 부품**: 공용 `market-fees`(`src/lib/marketFees.ts`, 기준) · 마켓 열 별칭·개인정보 열 판정 `src/lib/orders/markets.ts` · 상태 사전·금액·날짜 읽기·중복 합치기 `src/lib/orders/parse.ts` · 집계 `src/lib/report/aggregate.ts` · 재고 예측·리뷰 분석 · IndexedDB 보관 `src/lib/browser/store.ts`
- **장점**: 개인정보·주문이 서버에 안 감, 운영 비용 0, 몇 달 치 추이, 시험 16개
- **사용 순서**: 1 주문 파일 받기 → 2 올리기·열 확인 → 3 원가 넣기 → 4 리포트 보기
- **활용 용도**: 여러 마켓 셀러 · 재고를 직접 관리하는 1인 판매자 · 리뷰로 상품을 고치려는 판매자
- **단점·한계**: 실제 마켓 파일로 열 이름 검증 전(예시·추측) · 다른 기기와 자동 공유 안 됨 · 암호 엑셀 불가 · 수수료 추정은 대표값(⚠)
- 문서: [`shop-order-report/AGENTS.md`](../shop-order-report/AGENTS.md) · 플랜 [`PLAN_20261025_SHOP_ORDER_REPORT.md`](../shop-order-report/docs/PLAN_20261025_SHOP_ORDER_REPORT.md)

#### 셀러 라벨·QR·서류 자동화 (`seller-label-docs`)
- **2026-10-25 v1.03(E9)**: 주문 리포트가 넘긴 발송 전 주문 표를 자동으로 채우고 칸 글자(상품명·옵션·수량·주문번호)를 맞춤, 「🛒 쇼핑몰 흐름」 띠. 공용 `shop-flow` 사본.
- 주소·폴더: https://seller-label-docs.buylife.xyz · `seller-label-docs/` · v1.06 (셀러 워크벤치 스타일 라이트, 2026-10-25 신규, 쇼핑몰 묶음 E6)
- **차별점**: 판매 「후 단계」 서류 작업 전용 — 파일을 서버로 보내지 않고 키·계정 없이 브라우저에서만 처리(운영 비용 0).
- **기능(v1.02)**: 🏷 A4 라벨(규격 16종 가운데 정렬 추정값+직접 입력, `{열 이름}` 엑셀·붙여넣기 채우기, Code128·EAN-13(검증 숫자)·QR·데이터매트릭스, 식품 한글표시사항 틀, 시작 칸·장수·위치 보정 mm, 실제 크기 인쇄) · 🔳 꾸민 QR(대비 판정·로고·PNG/JPG/SVG) · 🗂 파일명 「공통 이름+순번」 ZIP · 📄 사진→PDF(EXIF 회전), 여러 PDF 페이지 카드(순서·돌리기·빼기·범위·n쪽 나누기) · ✍ 서명(손글씨·서명 사진 투명화·이름 손글씨 글꼴, 끌어서 위치, 모든 쪽 같은 자리, 법적 전자서명 아님 고정 안내)
- **재사용 부품**: 라벨 칸 좌표 `src/lib/label/layout.ts`, 바코드 검증 `barcode.ts`, PDF 조작 `src/lib/pdf/ops.ts`(`buildFromPages`·`stampPng`), QR 대비 `src/lib/qr/contrast.ts`, 표 읽기 `src/lib/sheet.ts`(EUC-KR CSV 자동)
- **장점**: 개인정보 서류도 서버에 남지 않음, 도구 5개가 한곳, 시험 24개
- **사용 순서**: 1 도구 고르기 → 2 파일 넣기 → 3 미리보기·조정 → 4 인쇄·저장
- **활용 용도**: 직접 출고하는 소규모 셀러 · 식품 소분 판매자 · 입점·견적 서류를 자주 내는 사업자
- **단점·한계**: 라벨 여백은 제조사 공식값 아님(직접 입력·보정으로 대응, 실물 인쇄 확인 대기) · 암호 PDF·HEIC 불가 · 설정은 브라우저 저장(기기 간 공유 안 됨)
- 문서: [`seller-label-docs/AGENTS.md`](../seller-label-docs/AGENTS.md) · 플랜 [`PLAN_20261025_SELLER_LABEL_DOCS.md`](../seller-label-docs/docs/PLAN_20261025_SELLER_LABEL_DOCS.md)

#### AI 상세페이지 자동화 (`shop-detail-page`)
- **2026-11-13 v1.44 메이커 P2**: 상품 목록 「🛍 대표사진 일괄 만들기」 — 상품을 골라 바나나 합성 창으로 보내고 결과를 상품별 **대표사진 칸 `main_image_url`**(이력 10장, 원본 `source_image_url` 보존)에 저장, 「원본으로」 되돌리기. 본인 상품·묵은 작업 거절. 11번가·스마트스토어 등록기가 합성 대표사진을 우선 사용. 운영 실물 확인(반환 저장·11번가 첫 이미지).
- **2026-10-26 v1.37 E3**: HTML 상세페이지 블록 편집(↑↓·🗑·그 자리 글 고치기·처음대로, 브라우저에서만)·🚚 배송·교환·환불 안내 카드(브라우저에만 기억, 860px PNG 받기, HTML 끝에 표 블록 넣기)·「📋 HTML 코드 복사」「📝 글만 복사」·✍️ 상품 문구 말투 5종(상품명 후보 3·한 줄 소개·본문·SNS 2, 회원 본인 Gemini 글 1회, 근거 없는 판매량·후기·한정 문구 서버에서 제거). DB 변경 없음.
- **2026-10-22 v1.25**: 생성 이미지 위 문구 고치기(브라우저 편집기, 영역 지정 → 주변 색 덮기 → 새 문구, 새 버전으로 저장, AI 0회). 배포 대기.
- **2026-10-22 v1.24**: 섹션 순서 「↑」「↓」 바꾸기(상품별 저장, 긴 이미지·섹션 ZIP·HTML이 같은 순서). DB 칸 `section_sequence`, 배포 대기.
- **2026-10-22 v1.23**: AI 12단에서 「📝 사진 없이 상품명으로 먼저 채우기」 이관(입력칸만, 이미지 생성은 대표이미지 필요, 할인·프로모션 문구 제외). 배포 대기.
- **2026-10-22 v1.21**: 긴 PNG를 저장 후 서명 주소로 내려받기(응답 4.5MB 한도 회피), 섹션별 860px ZIP(`01_섹션이름.jpg`). 배포 대기.
- **2026-10-22 v1.19~v1.20 SNS 연결**: 완성 섹션 카드에서 「🧵 쓰레드 홍보글」·「📸 인스타 홍보글」로 이미지 1장과 상품명·특징 초안을 쓰레드 쇼핑제휴·INSTA 새 글 화면에 넘김(저장 위치만 넘기고 받는 쪽이 본인 폴더 확인 후 복사). v1.20 배포 대기.
- **2026-10-22 v1.18~v1.19**: 섹션 이력 원자적 추가(DB 함수 `shop_append_section_image`, 같은 섹션 동시 생성에도 이력 보존) · 대기 섹션 개별 「✨ 생성」(단가 표시) · 할인가가 없으면 특가·한정 같은 혜택 문구 금지 · 사용 안내 3규격·현재 단가 기준 · 상품소싱에서 넘어온 상품명·원본 정보 미리 채움.
- **2026-10-21 v1.15~v1.17 이커머스 병합(E0~E2)**: 저장소 비공개(`/api/image` 서명 주소)·30일 자동 정리(9월 이전 자료 2026-11-21까지 유예), 12단에서 쿠팡 12단·스마트스토어 9단 규격·사양서 PDF 분석·모바일 미리보기·12단 JSON 가져오기, 자동생성기 v1에서 HTML 상세페이지 내보내기(쿠팡·스마트스토어·프리미엄, 스크립트·지어낸 후기 없음). 보고서 `docs/analysis-ecommerce-consolidation-20261021/REPORT.md`.
- 주소·폴더: https://shop-detail-page.buylife.xyz · `shop-detail-page/` · v1.50(이커머스 한 흐름: 검토 완료·🛒 마켓 등록 영역·등록 결과 표시, 2026-10-27)
- **차별점**: 상품 사진 한 장으로 상세페이지 섹션 이미지 15장을 만들고, 긴 상세페이지 한 장으로 합쳐 주는 상세페이지 이미지 생성기입니다.
- **기능**: 상품 사진(과 설명)을 올리면 Gemini가 상품명·카테고리·핵심 특징·스펙·사용법·타겟 고객·디자인 톤을 분석해 입력칸을 채우고, 확인·수정한 뒤 저장합니다. / 헤더·핵심 특징·스펙·사용법·비포애프터·라이프스타일·인증·FAQ·리뷰·배송·CTA 등 15개 섹션을 원본 사진을 바탕으로 한 장씩 만들고, 마음에 들지 않는 섹션만 다시 만듭니다. / 완성된 섹션을 순서대로 세로로 이어 붙인 긴 상세페이지 PNG 한 장으로 내려받습니다.
- **장점**: 사진으로 상품 분석(사진에서 상품명·특징·스펙·디자인 톤을 채웁니다) · 15개 섹션 이미지(헤더부터 FAQ·배송·CTA까지 15장을 만듭니다) · 섹션별 다시 만들기(마음에 들지 않는 섹션만 다시 만듭니다) · 한 장 PNG(섹션을 이어 붙인 긴 상세페이지로 받습니다)
- **사용 순서**: 1 사진 올리기 → 2 분석 확인 → 3 섹션 생성 → 4 합쳐 받기
- **활용 용도**: 상세페이지를 직접 만드는 셀러(디자인 외주 비용 절약·한 장 PNG로 바로 업로드) · 상품 분석이 어려운 초보 셀러(소구점 자동 정리·기획 시간 단축) · 일부만 고치고 싶은 분(부분 수정 간편·완성도 높이기)
- **단점·한계**: 규격은 15섹션·쿠팡 12단·스마트스토어 9단 3종(섹션 직접 추가는 회원 템플릿으로) · 생성 이미지 속 문구 확인 필요 · 섹션 이미지는 장당 약 140원(2K)
- **키·계정·주의**: 회원 본인의 Gemini API 키를 사용합니다. 인증·리뷰·효능 같은 내용은 실제 사실과 맞는지 꼭 확인한 뒤 판매에 쓰세요.

#### 상세페이지 자동생성기 v1 (`auto-detail-page`)
- **병합됨 → `shop-detail-page`(2026-10-21, v1.21)**: HTML 상세페이지는 15p 「🧾 HTML 상세페이지로 내보내기」로. 이 앱은 이동 안내만(주소 유지, 생성 API 410).
- **2026-10-22 v1.21 운영 적용**: 첫 화면은 AI 상세페이지 자동화로 가는 이동 안내, `/guide`·`/settings`·`/preview`는 첫 화면으로, 생성·이미지·내보내기 API는 410 + 이동 주소. 카탈로그에서 숨김(저장된 상세페이지 0건이라 옮길 자료 없음).
- **2026-10-19 v1.20**: 병합 전 「이커머스 셀러 스튜디오」 디자인 리뉴얼(좌측 메뉴 신설·4단계 안내·`/guide` 비주얼 가이드북). v1.08~v1.13은 이미지 모델 최신 교체와 공용 이미지 기준 코드 사본(시간 초과 자동 재시도 중단·Google 사용량 확인 안내).
- 주소·폴더: https://auto-detail-page.buylife.xyz · `auto-detail-page/` · v1.22
- **차별점**: (병합 전) 제품 이미지와 정보만 넣으면 쿠팡·스마트스토어에 바로 올릴 HTML 상세페이지를 AI가 완성해 주는 상세페이지 생성기였습니다. 지금은 같은 기능을 AI 상세페이지 자동화(15p) 안에서 씁니다.
- **기능**: 지금은 접속하면 AI 상세페이지 자동화(15p)의 「🧾 HTML 상세페이지로 내보내기」로 안내만 합니다. / (병합 전 기능) 쿠팡·스마트스토어·프리미엄 3가지 템플릿에 제품 이미지·설명·셀링포인트·스펙을 넣으면 Claude가 HTML 상세페이지를 만들고, 사진이 부족하면 나노바나나(Gemini)·FLUX·GPT Image로 이미지를 추가했으며, HTML이나 긴 이미지(PNG)로 내려받았습니다.
- **장점**: 옛 주소 유지(북마크·외부 링크로 들어와도 새 위치로 안내합니다) · 기능 일원화(HTML 상세페이지를 15p 한 프로그램에서 만듭니다)
- **사용 순서**: 1 옛 주소 접속 → 2 이동 안내 확인 → 3 AI 상세페이지 자동화(15p)로 이동 → 4 「🧾 HTML 상세페이지로 내보내기」 사용
- **활용 용도**: 예전 주소를 저장해 둔 회원(새 위치 바로 찾기) · HTML 상세페이지가 필요한 셀러(15p에서 이어서 사용)
- **단점·한계**: 이 앱 자체로는 생성 기능이 없음(이동 안내만) · 옛 화면 코드(`ProductForm` 등)는 되돌리기용으로만 남아 있음 · 좌측 메뉴 계정 위치 정리는 미배포 대기
- **키·계정·주의**: 이 앱은 더 이상 API 키를 쓰지 않습니다. 15p에서 상세페이지를 만들 때는 회원 본인의 AI 키를 사용하고, 상품 정보·인증·효능 표현은 실제와 맞는지 꼭 확인하세요.

#### AI 12단 상세페이지 자동화 (`detail-page-12p`)
- **병합됨 → `shop-detail-page`(2026-10-21, v1.10)**: 12단·9단 규격·사양서 분석·모바일 미리보기는 15p로. 이 앱은 이동 안내 + 브라우저에 남은 12단 자료 JSON 백업만(주소 유지, 생성 API 410).
- 주소·폴더: https://detail-12p.buylife.xyz · `detail-page-12p/` · v1.12 — **2026-10-29 폐지**(폴더 삭제·백업·태그, 구독 0·사용 기록 0). Vercel 프로젝트·도메인은 지우지 않고 백업으로 유지(주인님 2026-10-29 「삭제가 아니라 백업이야」)
- **차별점**: 상품명 하나로 스펙을 자동으로 채우고, 쿠팡 12단·스마트스토어 9단 규격의 860px 통이미지 상세페이지를 완성하는 스튜디오입니다.
- **기능**: 상품명을 넣으면 핵심 사양 4종·타겟 고객·할인율·후킹 카피 3개가 자동으로 채워지고, PDF·TXT·MD 사양서나 제품 사진을 분석시켜 정확도를 높일 수 있습니다. / 쿠팡 로켓배송형 12단(이벤트 배너·공감 카피·핵심 사양·기능·라이프스타일·비교·디테일·사용법·추천 대상·구성품·FAQ)과 스마트스토어 감성 후기형 9단 중에서 고릅니다. / 표준·초고해상도 렌더링으로 장면 이미지를 만들고, 스마트폰 화면 미리보기로 확인한 뒤 860px 세로 통이미지 한 장으로 내려받습니다.
- **장점**: 상품명 자동 채우기(사양·타겟·할인율·후킹 카피를 채웁니다) · 12단·9단 규격(쿠팡 12단·스마트스토어 9단 중 고릅니다) · 사양서 분석(PDF·TXT·MD나 사진으로 정확도를 높입니다) · 860px 통이미지(모바일 미리보기 후 한 장으로 받습니다)
- **사용 순서**: 1 제품 정보 → 2 규격 선택 → 3 장면 생성 → 4 내려받기
- **활용 용도**: 쿠팡 로켓·스마트스토어 셀러(마켓 규격 그대로·바로 업로드) · 상품 정보 정리가 귀찮은 분(입력 시간 단축·빠진 정보 보완) · 사양서가 있는 제조·수입사(정확한 스펙 반영·문서 재활용)
- **단점·한계**: 자동 채운 스펙·할인율이 틀릴 수 있어 확인 필요 · 860px 통이미지 한 형식
- **키·계정·주의**: 회원 본인의 Google Gemini API 키로 동작합니다. 자동으로 채운 스펙·할인율은 실제 상품 정보와 맞는지 꼭 확인하세요.

### 인스타

#### INSTA 포스팅 자동화 (`auto-instagram-posting`)
- **2026-10-23 v1.67~v1.68**: 자동 채우기가 장 제목을 영어로 먼저 검색(🔤, 결과 0장이면 「한국어로 다시 찾기」), 피드 첨부 PNG·WEBP를 JPEG로 저장, 글 양식에 「✕ 슬라이드 N 빼기」(잘못 넣은 장만 빼고 다시 채움).
- **2026-10-23 v1.63~v1.64**: 카드뉴스 배경을 AI 대신 📷 무료 사진(Pixabay·Pexels, 회원 본인 키 — 공용 키 항목 재사용)에서 골라 쓰기. v1.65~v1.66: 「전체 무료 사진 자동 채우기」(장마다 서로 다른 사진)·출처 배지·설정 연결 확인, 피드 새 글 직접 첨부에도 무료 사진, 공용 기준 코드 `free-photo-search`(사본 감성 글귀).
- **2026-10-22 v1.49~v1.61 떡상 리메이크 강화**: 릴스 파일 올리기(브라우저에서 장면 4장·소리 최대 3분), 🔍 인기 게시물 수집(@계정·#해시태그, 공식 API 또는 회원 본인 Apify 토큰), 상위 3개 묶어 분석, ★ 경쟁 계정 즐겨찾기.
- **2026-10-22 v1.54~v1.61**: 수집한 릴스 「🎬 영상까지 분석」(Gemini, 분석 뒤 파일 삭제)·「🎙 말소리까지 분석」(OpenAI 받아쓰기), 문구 베끼기 방지(연속 6어절 겹침 검사·「⚠ 겹침 n」 표시), 받아쓴 대사를 AI 쇼츠 원스톱으로 넘기기.
- **2026-10-22 v1.43~v1.48·v1.62**: 대시보드 「📊 최근 7일 게시」(피드·카드뉴스·인플루언서·웹툰·네컷 함께, 막대 누르면 그날 목록·썸네일), 상세페이지 섹션 이미지·감성 글귀 이미지 받기(v1.47·v1.53), 새 글 화면 글씨 가독성(v1.62).
- **2026-10-20 v1.35~v1.38 카드뉴스 스튜디오 병합**: 4~10장 카드의 문구·배경·글꼴 편집(글자 없는 배경 + 한글 따로 얹기), PNG·캡션, 즉시·예약 게시가 INSTA 안 `/cardnews/*`로. 「게시글 관리」에서 피드·카드뉴스 기록을 함께 보고 예약 취소. FREE 유지, 회원 본인 계정·키. 남은 일: 예약 실행 방식 설정이 INSTA·카드뉴스 둘로 나뉨.
- 주소·폴더: https://auto-instagram-posting.buylife.xyz · `insta_auto_poster/` · v1.74 · FREE · 디자인 「플로우 위저드 스타일 (인스타 바이럴 변형)」(다크 `#0d0f17` + 로즈/핑크)
- **2026-10-20 v1.39~v1.42**: 예약 실행 방식 설정을 INSTA·카드뉴스 한 곳으로 통합(v1.39), 로그인 화면도 같은 다크 테마(v1.40·v1.41), 메인 사이트 공지 띠(v1.42).
- **차별점**: 주제 수집·경쟁 계정 인기글 분석부터 피드 글·글자 깨짐 없는 카드뉴스(4~10장) 디자인, 내 인스타 계정 예약·즉시 게시까지 한 프로그램에서 끝내는 인스타 포스팅 자동화입니다.
- **기능**: URL·RSS·Perplexity 트렌드로 주제를 모으고 AI가 인스타 말투 캡션·해시태그를 씁니다. / 떡상 리메이크에서 다른 계정·해시태그의 인기 게시물을 수집하거나 릴스 파일을 올려 장면·말소리·영상까지 분석하고, 원문을 베끼지 않은 새 문구로 카드뉴스를 만듭니다. / 한 장 피드는 나노바나나(Gemini) 이미지·내 이미지·무료 사진(Pixabay·Pexels)으로, 카드뉴스는 「카드뉴스 스튜디오」(기획 → 문구 → 디자인 → 배경 → 저장·게시)에서 글자 없는 배경(AI 또는 무료 사진 자동 채우기) 위에 한글을 얹어 PNG와 캡션까지 만듭니다. / 피드·카드뉴스의 예약·게시 기록을 「게시글 관리」 한 화면에서 보고, 대시보드 7일 그래프로 게시 현황을 확인합니다.
- **장점**: 3가지 주제 수집 + 인기 게시물 수집(@계정·#해시태그) · 릴스 장면·말소리·영상 분석 · 문구 베끼기 방지(겹친 구절 표시) · 글자 깨짐 없는 카드뉴스(장별 문구·배경·글꼴·배치 직접 편집) · AI 비용 없는 무료 사진 배경 · 피드·카드뉴스 기록 통합과 7일 게시 그래프 · 예약 실행 방식 한 곳 설정(Vercel 또는 내 cron-job.org)
- **사용 순서**: 1 계정·키 연결 → 2 주제 수집 또는 인기 게시물 수집·떡상 분석 → 3 피드 글 또는 카드뉴스 만들기 → 4 즉시·예약 게시
- **활용 용도**: 인스타 운영이 버거운 소상공인(꾸준한 게시 유지·캡션 고민 시간 절약) · 정보형 카드뉴스 계정 운영자(소재 고갈 해소·경쟁 계정 인기글 리메이크) · 게시 시간을 정해 두는 브랜드 담당자(시간대 최적화·휴일에도 게시 유지)
- **단점·한계**: Meta 앱·인스타 전문 계정 준비가 필요해 시작이 어려움 · 동영상(릴스) 게시는 없음(릴스는 분석만) · Instagram 로그인 방식 연결과 해시태그 수집은 회원 본인 Apify 토큰(유료 크레딧)이 필요 · 한글 해시태그는 결과가 적을 수 있음 · 영상까지 분석은 Gemini, 말소리 받아쓰기는 OpenAI 키 필요 · 배포판(독립 모드)에는 카드뉴스 메뉴 없음
- **키·계정·주의**: 회원 본인의 Meta 앱과 인스타그램 계정을 연결하고, Gemini·OpenAI·Claude·Perplexity 키와 선택 항목(Apify·Pixabay·Pexels)도 본인 것을 등록합니다. 운영자 계정이나 키로 대신 게시하지 않으며, 수집한 다른 계정 게시물은 분석용으로만 잠깐 받고 저장하지 않습니다.

#### AI 인플루언서 자동화 (`ai-influencer-studio`)
- **미배포(2026-11-23, v1.28 묶음)**: 이미지 플랫폼 선택(Gemini·OpenAI 직접·Replicate·fal, 모두 회원 본인 키), GPT 사진 없이 첫 인물, 생성 원본 40MB까지 그대로 저장(생성 전 용량 확인), 히스토리 사진 바로 보정, API키·플랫폼별 모델 전용 페이지, 인스타·쓰레드·워드프레스·구글 블로그·유튜브 연결 상태, 작업 갤러리(다시 만든 캡션 보존), 페르소나·공간·프롬프트 보관함, 쓰레드·유튜브 쇼츠·인스타 릴스 바로 올리기(사진으로 MP4), 쓰레드·인스타·유튜브 화면 안 연결, 상황별 프롬프트 템플릿·AI 프롬프트, OpenAI·Claude·Gemini 글 모델 선택, 플랫폼별 글 한 번에, 페르소나별 갤러리·인스타 기록, 사진 → AI 영상(실제 게시·AI 호출·영상 생성은 확인 전). 모의 시험만 했고 실제 호출·화면은 확인 전.
- 주소·폴더: https://ai-influencer.buylife.xyz · `ai-influencer-studio/` · v1.28 · 디자인 크리에이티브 아틀리에(핑크 화보 스튜디오 다크) · 📖 화면 안 매뉴얼
- **차별점**: 같은 얼굴의 가상 인플루언서로 하루 일과 화보와 인스타그램 캡션을 한 번에 만드는 AI 인플루언서 스튜디오입니다.
- **기능**: 30종 피부 텍스처를 조합해 외형을 꾸미고, 인물·장소 레퍼런스 이미지를 넣어 모든 컷에서 같은 모습이 유지되게 합니다. / 20대 K-인플루언서의 하루를 5개 타임라인으로 AI가 기획하고, 표정·포즈·앵글을 정해 컷마다 화보를 만듭니다. / 광고·공동구매 제품을 합성한 PPL 컷을 만들고 어색한 부분은 2중 보정으로 다듬으며, 분위기가 다른 캡션 3종과 해시태그를 함께 생성합니다.
- **장점**: 같은 얼굴 유지(레퍼런스로 모든 컷에서 같은 인물을 유지합니다) · 하루 일과 기획(5개 타임라인으로 하루를 기획합니다) · PPL 컷(광고·공동구매 제품을 합성한 컷을 만듭니다) · 캡션 3종(분위기가 다른 캡션과 해시태그를 만듭니다)
- **인스타 자동 포스팅(v1.14·v1.15, 2026-10-20)**: 결과 화보(+이전 기록 사진, 최대 10장 캐러셀)를 회원 본인 인스타 계정(INSTA에서 한 번 연결한 공용 값)으로 바로 게시하거나 예약 게시, 최근 30일 게시 기록·예약 취소·일시정지. 예약 실행은 AIMaster 기본(Vercel 5분) 또는 내 cron-job.org(1분).
- **사용 순서**: 1 외형 꾸미기 → 2 일과·앵글 → 3 표정·연출 → 4 화보·캡션 → 5 인스타 게시·예약
- **활용 용도**: 가상 인플루언서를 키우는 분(얼굴 일관성 유지·촬영 없이 콘텐츠) · PPL 콘텐츠를 만드는 마케터(협찬형 콘텐츠 시안·상품 노출 연출) · 캡션까지 맡기고 싶은 분(글 고민 시간 절약·말투별 선택)
- **단점·한계**: Gemini 이미지 결과에 따라 같은 얼굴 유지가 흔들릴 수 있음 · 게시 기록·예약 목록은 결과 화면 패널 안에만 있음(작업 히스토리는 브라우저 저장)
- **키·계정·주의**: 회원 본인의 Gemini API 키를 사용합니다. 가상 인물임을 밝히고, 실존 인물·브랜드 권리를 침해하지 않게 사용하세요.

#### INSTA 댓글·DM 자동화 (`instagram-comment-reply`)
- **2026-10-23 v1.36 댓글 자동 수집 실제 동작**: 설정 「예약 모니터링」이 켜져 있어도 예약 호출이 없어 돌지 않던 문제 해결 — 실행 방식 회원 선택(AIMaster 기본 Vercel 5분 / 내 cron-job.org), 실행 상태 줄. 시작 시각 9시간 밀림·중지 화면 반영·AI 답글 지시문(유튜브용 → 인스타그램용) 버그 3개 수정.
- **2026-10-21~22 v1.26~v1.35**: 댓글 검토 게시물 썸네일·대시보드 검토 대기 DM(24시간 남은 시간 배지·급한 순·대화 바로가기), 처리 중 선점으로 이중 게시 방지, 통합 받은편지함 링크(대시보드·텔레그램 알림), 「📊 최근 7일 응대」 그래프(막대 누르면 그날 답한 목록).
- **2026-10-20 v1.18~v1.23 DM답변 자동화 병합**: 인스타 연결 한 번(「DM 답변도 사용」 켬 → 메시지 권한까지)으로 댓글과 DM을 함께. DM 화면은 `/dm/*`(DM 홈·검토/발송·이력·답변 설정·매뉴얼), 대시보드에 댓글·DM 대기 수와 연결 상태, 기록 화면 댓글/DM 탭. 텔레그램은 댓글 봇·DM 봇을 따로 연결(봇 하나에 웹훅 하나). FREE·권한 그대로, 회원 본인 계정·키. 남은 일: 같은 텔레그램 연동 코드를 쓰는 다른 프로그램에 `allowed_updates` 수정 전파 검토.
- **2026-10-20 v1.24**: DM 설정 값 정리(키·인스타 연결은 「API키등록·플랫폼연동」 한 곳, DM 웹훅 확인 토큰 변경 안내), `/guide` 댓글·DM 통합 초보자 매뉴얼(`/dm/guide` 이동), INSTA 포스팅과 같은 「플로우 위저드 스타일 (인스타 바이럴 변형)」 다크 템플릿, 공지 띠. v1.21~v1.22 텔레그램 연동 확인 수정(`allowed_updates`)·실패 진단 표시.
- 주소·폴더: https://instagram-comment-reply.buylife.xyz · `instagram-comment-reply/` · v1.37 · 옛 주소 https://instagram-dm-reply.buylife.xyz 는 DM 화면으로 이동·API 전달
- **화면**: 대시보드(댓글·DM 대기 수·연결 상태 7줄·검토 대기 댓글/DM 목록·7일 응대 그래프) · 💬 댓글 자동답글 ①게시물 관리 ②댓글 검토/게시(게시물 썸네일 묶음) ③답글·DM 이력(탭) · 💌 DM 답변 ①DM 홈(24시간 기한 임박) ②DM 검토/발송(말풍선) ③DM 답변 설정 · API키등록·플랫폼연동(예약 실행 방식·실행 상태) · 통합 매뉴얼 · 휴대폰 ☰
- **차별점**: 인스타 계정 연결 한 번(「DM 답변도 사용」)으로 게시물 댓글과 DM 문의를 한 곳에서 응대하는 AI 답변 초안 도구입니다.
- **기능**: 댓글마다 서로 다른 답글과 링크를 쓰고, 게시물별 최근 댓글 20개까지만 다룹니다(예약 모니터링이 Vercel 5분 또는 내 cron-job.org로 주기 확인). / DM은 Meta 웹훅으로 즉시 받아 답장 초안을 만들고, 대화 첫 답장 전에 자동 응답 안내 메시지를 보냅니다(24시간 안에만 답장 가능). / 댓글·DM 모두 [답변승인]을 눌러야 게시·발송되며, 텔레그램 댓글 봇·DM 봇 버튼이나 통합 받은편지함으로도 승인합니다. 자동 게시·발송은 위험 안내 동의 후에만. / 대시보드에서 급한 DM(남은 시간 순)·검토 대기 댓글을 바로 열고, 최근 7일 응대 수를 그래프로 봅니다.
- **장점**: 연결 한 번에 댓글·DM · 댓글마다 다른 답글 · DM 즉시 답장 초안 · 웹·텔레그램·통합 받은편지함 승인 후 게시·발송(처리 중 선점으로 이중 게시 방지) · 댓글 자동 수집 실행 방식 회원 선택 · 7일 응대 그래프
- **사용 순서**: 1 Meta 앱 만들기 → 2 키 등록 → 3 인스타 연결(「DM 답변도 사용」) → 4 예약 모니터링 켜기·실행 방식 선택 → 5 댓글 답글 검토·게시 → 6 DM 웹훅 등록·봇 켜기·답장 검토
- **활용 용도**: 댓글·DM 문의가 많은 셀러(문의 누락 방지·빠른 첫 응답) · 댓글에서 DM으로 상담 넘기는 분(끊김 없는 상담·구매 링크 안내) · 휴대폰으로 승인하고 싶은 분(이동 중에도 승인·실수 없는 답변)
- **단점·한계**: 인스타 전문 계정 전용 · 게시물별 최근 댓글 20개까지만 · DM은 24시간 이내 메시지만 답장 · Meta 앱에 메시지 권한·웹훅 등록이 따로 필요 · 텔레그램은 봇 2개 필요 · 썸네일·DM 배지·그날 목록 등 대시보드 표시는 실제 대기 건으로는 아직 미확인
- **키·계정·주의**: 회원 본인의 Meta 앱과 인스타그램 비즈니스·크리에이터 계정, 본인 AI 키(내 cron-job.org를 쓰면 그 키도 본인 것)를 사용합니다. 개인 계정은 쓸 수 없고, 과도한 답글은 인스타그램 제한을 받을 수 있습니다.

#### AI 댓글·DM 통합 받은편지함 (`comment-inbox`)
- 주소·폴더: https://comment-inbox.buylife.xyz · `comment-inbox/` · v1.10(2026-10-21 신규)
- **화면**: 받은편지함(전체·인스타 DM·인스타 댓글·쓰레드·유튜브 필터, 플랫폼별 건수) · 사용 매뉴얼 · 원래 프로그램 바로가기
- **차별점**: 세 댓글 프로그램(`instagram-comment-reply`·`threads-comment-reply`·`youtube-auto-reply`)을 따로 열지 않고 급한 순서(DM 남은 답장 시간 → 오래된 댓글)로 한 번에 응대.
- **기능**: 검토 대기 항목 모아 보기, AI 초안 고쳐 바로 승인·게시(원래 프로그램과 같은 게시 코드 사본), 건너뛰기, 원래 프로그램 검토 화면 묶음으로 이동.
- **장점**: 창 전환 없음 · 급한 순 · 원래 프로그램·텔레그램과 상태 공유(이중 게시 없음) · 별도 키 등록 없음 · 권한 두 겹(원래 프로그램 권한이 없으면 안 보임)
- **사용 순서**: 1 원래 프로그램에서 계정·키 연결 → 2 받은편지함 열기 → 3 초안 고치기 → 4 승인·게시
- **활용 용도**: 여러 SNS를 혼자 운영하는 분 · DM 문의를 놓치기 싫은 셀러 · 휴대폰으로 틈틈이 응대하는 분
- **단점·한계**: 새 댓글 수집·AI 초안은 원래 프로그램이 해야 나타남 · 플랫폼당 100건 · 실제 공개 게시 실검수 전(2026-10-21)
- **재사용 부품**: 게시 묶음 공용 사본 17개(플랫폼별 `post`·`memberAccount`·`client`·`token`), `lib/inbox/load.ts`(권한 두 겹 + 급한 순 정렬)

#### INSTA DM답변 자동화 (`instagram-dm-reply`)
- **병합됨 → `instagram-comment-reply`(2026-10-20)**: DM 기능 전체가 INSTA 댓글·DM 자동화 안 `/dm/*`로 들어감. 카탈로그 노출 중지, 옛 주소는 화면 이동·API 전달(v1.17). 아래 카드는 병합 전 기록으로 남김. 분석 `docs/analysis-insta-consolidation-20261020/REPORT.md`.
- 주소·폴더: https://instagram-dm-reply.buylife.xyz · `instagram-dm-reply/` · v1.17 (인스타 라이트 DM 화면, 배포 대기)
- **화면(v1.13)**: 24시간 기한 임박 대화를 보여 주는 대시보드 · 인스타 DM 말풍선 검토 화면 · 휴대폰 ☰ · 그림 매뉴얼
- **차별점**: 인스타그램으로 들어온 DM 문의를 AI가 읽고, 상황에 맞는 답장을 대신 준비해 주는 DM 응대 자동화입니다.
- **기능**: DM 내용에 맞춰 자연스러운 답장 초안을 쓰고, 내가 검토한 뒤 보내는 방식이 기본입니다. / 설정에서 켜면 완전 자동 응답으로 바꿀 수 있고, 대화를 시작할 때 「자동 응답으로 안내 중」이라는 고지 메시지를 함께 보내 메타 정책을 지킵니다. / 상대가 마지막으로 보낸 메시지 기준 24시간 안에만 답장할 수 있어, 오래된 문의는 직접 응대해야 합니다.
- **장점**: DM 답장 초안(문의 내용에 맞춘 답장을 씁니다) · 검토 후 발송(기본은 내가 확인한 뒤 보냅니다) · 자동 응답 선택(설정에서 완전 자동 응답을 켤 수 있습니다) · 정책 고지(자동 응답 안내 메시지를 함께 보냅니다)
- **사용 순서**: 1 계정·키 연결 → 2 DM 확인 → 3 답장 검토 → 4 발송
- **활용 용도**: DM 문의가 많은 쇼핑몰(문의 누락 방지·빠른 첫 응답) · 답장을 꼼꼼히 보는 운영자(상황별 응답 방식·실수 없는 답장) · 영업시간 밖 문의가 많은 분(고객 대기 시간 감소·정책 고지 포함)
- **단점·한계**: 24시간 이내 메시지만 답장 · 인스타 전문 계정 전용
- **키·계정·주의**: 회원 본인의 Meta 앱과 인스타그램 비즈니스·크리에이터 계정, 본인 AI 키를 사용합니다. 개인 계정에서는 쓸 수 없습니다.

#### AI 웹툰 자동화 (`ai-webtoon-studio`)
- 주소·폴더: https://ai-webtoon-automation.buylife.xyz · `ai-webtoon-studio/` · v1.33
- **차별점**: 시놉시스 하나로 캐릭터 시트·컷 콘티·세로 스크롤 원고까지, 여러 화로 이어지는 웹툰 한 편을 만드는 AI 웹툰 스튜디오입니다.
- **기능**: 작품 제목과 시놉시스를 넣으면 AI가 아이디어를 넓히고, 현대 한국 웹툰·로맨스 순정·느와르 흑백·수채화 동화·한국 수묵화 등 11종 화풍과 말풍선·레이아웃을 고릅니다. / 등장인물 1~3명의 외형을 적거나 사진을 올리면 캐릭터 모델 시트를 만들어, 모든 컷에서 같은 인물이 같은 모습으로 나오게 합니다. / 화와 컷 수를 정하면 컷마다 연출·지문·대사·구도가 담긴 콘티가 나뉘고, 표지와 컷을 그린 뒤 세로로 넘겨 보며 긴 JPG 한 장이나 컷별 ZIP으로 저장합니다.
- **장점**: 시놉시스 확장(제목과 줄거리로 아이디어를 넓힙니다) · 캐릭터 모델 시트(등장인물을 시트로 만들어 모습을 유지합니다) · 화·컷 콘티(컷마다 연출·대사·구도를 나눕니다) · 세로 스크롤 원고(웹툰처럼 넘겨 보고 긴 JPG로 저장합니다)
- **최근 추가 (지도 보완 2026-10-23)**: 회원 Gemini 키를 브라우저에 두지 않음(v1.27) · 캐릭터 시트를 컷 그림에 첨부 · 최근 7일 게시 그래프·실패한 회차만 다시 예약 — 근거 `ai-webtoon-studio/AGENTS.md`
- **인스타 게시(v1.15·v1.16, 2026-10-20)**: 컷 하나를 인스타 한 장(4:5 흰 판에 컷 전체 + 대사 말풍선)으로 만들어 회원 본인 인스타 계정에 캐러셀로 바로 게시하거나 예약 게시(최대 10장, INSTA에서 한 번 연결한 공용 값). 올라갈 장 미리보기, 최근 30일 게시 기록·예약 취소·일시정지, 예약 실행은 Vercel 기본 또는 내 cron-job.org. **v1.17 연재용 회차 묶음 예약**(저장한 회차 JSON 여러 개 → 매일·3일·매주·2주 간격으로 한 번에), 대시보드 맨 위 예약 대기 요약.
- **사용 순서**: 1 기획 → 2 캐릭터 시트 → 3 콘티 → 4 제작·저장 → 5 인스타 게시
- **활용 용도**: 웹툰 작가 지망생(기획부터 원고까지·그림 부담 감소) · 캐릭터 일관성이 중요한 분(회차별 캐릭터 통일·설정 자료 보관) · 브랜드 웹툰을 만드는 마케터(홍보용 스토리 콘텐츠·제작 기간 단축)
- **단점·한계**: 프로젝트는 JSON 파일 백업 방식(서버 보관 없음) · 회차 묶음 예약은 브라우저에서 그려 올리므로 회차가 많으면 시간이 걸리고 창을 닫으면 멈춤
- **키·계정·주의**: 회원 본인의 Gemini API 키를 사용합니다(v1.27부터 키를 브라우저에 두지 않고 서버가 회원 키로 호출). 프로젝트는 JSON 파일로 백업·복원합니다.

#### INSTA Cardnews 자동화 (`cardnews-studio`)
- **병합됨 → `auto-instagram-posting`(2026-10-20)**: 카드뉴스 스튜디오 전체가 INSTA 포스팅 자동화 안 `/cardnews/*`로 들어감. 카탈로그 노출 중지, 옛 주소는 INSTA로 이동·API 전달(v1.32). 아래 카드는 병합 전 기록으로 남김. 분석 `docs/analysis-insta-consolidation-20261020/REPORT.md`.
- 주소·폴더: https://cardnews-studio.buylife.xyz · `cardnews-studio/` · v1.32 (2026-10-19 인스타그램 바로 게시 — INSTA 포스팅 자동화 연결값 재사용 · v1.17 데이터형 카드 레이아웃: 번호 목록·A vs B·큰 숫자 · v1.16 🔥 떡상 리메이크: 레퍼런스 분석·7대 관점 TOP 3·4~10장 정보 누락 없는 문구 · v1.15 크리에이티브 아틀리에 리뉴얼)
- **차별점**: 주제만 넣으면 인스타그램 카드뉴스의 문구·배경·글자 디자인까지 직접 다듬어 PNG로 완성하는 카드뉴스 디자인 스튜디오입니다.
- **기능**: 분야와 핵심 주제(AI 추천 가능), 어조(일반·진지·국뽕·유머·넉살), 페이지 수(4·6·8·10장), 비율(4:5·1:1)을 정하면 AI가 페이지별 제목·보조 문구·카드 아이콘을 씁니다. / 화풍(실사·디지털 아트·3D·수채화)·구성·테마 컬러에 맞춰 배경 이미지를 만들고, 글꼴·배치·그림자·외곽선·형광펜 효과를 실시간 미리보기로 조절합니다. / 완성한 카드는 PNG나 ZIP으로 저장하고, 후킹 카피·본문 요약·CTA·해시태그가 담긴 피드 캡션도 만듭니다. 프로젝트는 보관함에 자동 저장됩니다.
- **장점**: 페이지 문구 자동(페이지별 제목·보조 문구·아이콘을 씁니다) · 배경 이미지(화풍·테마 컬러에 맞춰 배경을 만듭니다) · 글자 디자인(글꼴·배치·그림자·형광펜을 실시간으로 조절합니다) · 피드 캡션(후킹 카피·요약·CTA·해시태그를 만듭니다)
- **사용 순서**: 1 기획 → 2 문구 → 3 디자인 → 4 저장
- **활용 용도**: 정보형 인스타 계정 운영자(기획·디자인 한 번에·PNG로 바로 업로드) · 디자인 툴이 낯선 마케터(툴 학습 불필요·깔끔한 결과물) · 캡션까지 필요한 분(게시 시간 단축·해시태그 고민 감소)
- **단점·한계**: 게시 기능 없음 · 배경 이미지는 Gemini 키 필요
- **키·계정·주의**: 회원 본인의 Gemini·OpenAI·Claude 키를 사용합니다(배경 이미지는 Gemini 키). 게시는 회원이 직접 합니다.

#### AI 업무 워크스페이스 자동화 (`ai-work-workspace`)
- 주소·폴더: https://ai-work-workspace.buylife.xyz · `ai-work-workspace/` · v1.51 (2026-11-15 v1.51 업무 비서 바깥 MCP 호출 — 회원이 연결한 MCP 서버 도구 사용·회원당 1분 30번·하루 500번·쓰기/삭제 도구 항상 확인 · 2026-11-15 v1.50 공개 폼 — 로그인 없이 응답·개인정보 동의·한도·관리자 내리기 · 2026-11-15 v1.49 토큰 주소 권한 판정 공통화 · 2026-11-15 v1.48 볼타 처음 설정 「지금 할 일」 · 2026-11-15 v1.47 자동화 실행 기록 보강·오늘 쓴 횟수·볼타 인증서 만료 알림·발급 결과 30초 자동 확인 · 2026-11-15 v1.46 받은 업무 표 보낸 프로그램 한국어 이름·공개 페이지 빈틈 2개·알림 한국어 어순 · 2026-11-15 v1.45 표에서 여러 행 골라 할 일 플래너로 보내기·대기 중 같은 항목 건너뛰기 · 2026-11-15 v1.44 Gemini 키 회원도 구글 검색(검색어·출처)·키 화면에서 검색 키 6종 등록 · v1.43 AI 비서 웹 검색 도구 고르기(네이버·카카오·Tavily·Perplexity·SerpAPI·내장) · v1.42 받은 업무 → 세금계산서 초안·원하는 표에 넣기 · v1.41 수정발행 입력·PDF 내려받기 보완 · v1.40 볼타 수정발행 5가지·발급 PDF · 2026-11-14 v1.39 왼쪽 메뉴 버전 표시 근본 수정 · v1.38 큰 파일 4~50MB Storage 저장·공개 페이지 1단계(보기 전용·신고·관리자 내리기) · 2026-10-24 신규 · v1.19 페이지 「⋯」 → 할 일 플래너로 보내기 · v1.18 📨 받은 업무(다른 프로그램 결과를 공용 표 `public.work_inbox`로 받아 페이지·표 행으로, 안내 `docs/WORK_INBOX.md`) · v1.15~v1.17 화면 전체 한국어화(약 2,000종)·회의록 정지 시 문장 손실 수정·짧은 녹취 「요약 만들기」·3D 버튼·매뉴얼(화면 구성·회의록·마이크 연결) · v1.14 Gemini 기본 최신 Flash-Lite·OpenAI 목록 채팅 모델만 · v1.12 AI 회의록(브라우저 실시간 받아쓰기 + 회원 키 AI 요약) · v1.11 태블릿 메뉴 접기 · v1.05 AI 비서: 회원 본인 OpenAI·Claude 키로 AI 질문·글쓰기·AI 블록·자동 채우기 · v1.06 Gemini 키 연결·AI 채팅 기록 30일 자동 삭제 · v1.07 로그인 공식 표준 2탭 · v1.10 스마트 프로 인디고 워크스페이스 스타일 리뉴얼(디자인 역할), 1단계 — 오픈소스 litpage(MIT, © 씨그로) 이식)
- **차별점**: 블록 문서와 업무 데이터베이스를 한 화면에서 쓰는 노션형 워크스페이스. 회원마다 워크스페이스가 분리되고, 원본 편집기·데이터베이스 기능과 보안 시험(522개)을 그대로 유지합니다.
- **기능**: 블록 편집기 41종(`/` 메뉴·마크다운 단축키·끌어 옮기기), 데이터베이스 보기 12종(표·보드·목록·갤러리·캘린더·타임라인·차트·대시보드·피드·폼·지도·페이지)·수식·관계·집계·템플릿, 한국어 부분 검색(pg_trgm), 버전 기록, 휴지통(30일), 불러오기(Markdown·CSV·HTML·Word·PDF)·내보내기, 파일 첨부(4MB).
- **장점**: 완성도 높은 편집기·DB 기능 · 회원별 격리(전용 스키마 `aww` + 워크스페이스 단위 권한) · 별도 서버 비용 없음 · 한국어 화면·서울 시간대
- **사용 순서**: 1 워크스페이스 만들기 → 2 페이지·블록 작성 → 3 데이터베이스로 업무 정리 → 4 검색·기록·내보내기
- **활용 용도**: 회의록·위키를 정리하는 팀장 · 프로젝트 일정을 챙기는 1인 사업자 · 흩어진 메모를 모으려는 직장인
- **단점·한계**: 초대/공유·공개 페이지·자동화·맞춤 에이전트·API·음성 파일 받아쓰기(U6-B)는 아직 닫혀 있음 · 실시간 받아쓰기는 크롬·엣지·사파리만(AI 비서는 v1.05부터 열림) · AI 웹 검색은 Gemini에서 아직 안 됨 · 실시간 동시 편집 없음(새로고침 때 반영) · 동기 DB 다리라 한 함수 인스턴스 안 동시 요청은 줄을 섬 · 템플릿 예시 내용 일부 영어
- **2026-11-13 기준 추가(v1.30~v1.35)**: 📊 업무 현황판 · 영수증·세금계산서(증빙 사진·PDF 읽기, 홈택스 일괄발급 엑셀, **볼타 바로 발급** — 회원 본인 볼타 키 test_/live_, 이중 발급 방지) · 에이전트 웹 검색(회원 키 내장 검색) · 자동화 웹훅·알림을 내 메일/카카오톡으로 · **MCP 서버**(`/api/mcp`, 외부 AI 도구가 개인 토큰으로 내 워크스페이스 사용). 지금 닫힌 것: 공개 링크·사이트, 바깥 MCP 연결, 공개 REST API(승인됨·구현 예정). **재사용 후보**: 볼타 발급(`src/server/bolta*.ts`) · 「나에게 알림」 메일/카톡 발송(`src/server/externalNotify.ts`) · 토큰 주소의 이용 권한 확인 틀(`src/app/api/mcp/route.ts`).
- **재사용 부품**: SQLite 동기 코드를 Postgres로 옮기는 동기 DB 다리(`src/litpage/server/pg/bridge.ts`·`pgworker.mjs`) + SQL 변환기(`pg/translate.ts`), Vault 비밀번호로 전용 DB 계정 접속, **Gemini 글 생성 어댑터**(Anthropic 형식 요청 → Gemini 스트림, 도구 호출·생각 서명·웹 페이지 읽기, `src/litpage/server/ai/providers/gemini.ts`·`geminiTranslate.ts`·회원 키별 모델 목록 `geminiModels.ts`) — 공용 기준 코드 후보
- **키·계정·주의**: 문서·데이터베이스는 키 없이 씁니다. AI 비서는 회원 본인 Claude·OpenAI·Gemini 키 중 하나(공용 `user_api_keys`, 자동은 Claude→OpenAI→Gemini, 모델을 고르면 그 회사 키)만 쓰며 운영 환경변수 키는 읽지 않습니다. 이용은 일반 등급 이상 + 사용기간 또는 구독입니다.

#### AI 쇼핑몰 빌더 (`mall-builder`, 2026-11-12 운영 이전)
- 주소·폴더: https://mall-builder.buylife.xyz · `mall-builder/` · v1.06 · 샘플몰 `/s/aimaster-b2b` · 분양 안내 `/resale`(공개)
- **차별점**: 마켓에 「올리는」 도구(스마트스토어·11번가·쿠팡 등록기)와 달리 **자기 쇼핑몰 자체를 여는** 프로그램. 코드 하나로 세 몰(① 공급사가 입점하는 B2B 입점몰 ② 본사 상품을 분양자가 자기 이름 몰에서 파는 분양몰 ③ 몰 하나만 도는 독립몰)을 몰 설정으로 나눔.
- **기능**: 상품·옵션·재고·엑셀 일괄 등록, 등급가·카테고리 등급 할인·수량 할인·거래처 특가·최저 판매가 보호, 장바구니·주문(무통장·카드·외상)·부분 취소·정기 주문·견적, 쿠폰·포인트, 세금계산서(볼타)·거래명세서, 문자·메일 알림, 폐쇄몰·사업자 승인, 직원 권한, 리셀러, **공급사 입점(상품 승인·옵션 추가 공급가·공급사별 배송비·분배 발송·정산)**, **분양(신청·승인·이용 기간, 본사 상품 담기·판매가, 주문 전달·발송 연동, 마진 장부·출금)**, AI 도우미(상품 설명·견적 보조·문의 답변·첫 화면 초안 — 몰 대표 본인 키, OpenAI·Claude·Gemini).
- **재사용 컴포넌트**: 운영 관문(메인 로그인 공유 + 이용 권한 + 공개 경로) `src/lib/platform.ts`·`platform-gate.ts` · 화면 안 확인 상자 `src/app/inline-confirm.tsx` · 누르는 동안 잠기는 단추 `src/app/pending-button.tsx` · 가격 엔진 `src/lib/pricing.ts` · 배송비 계산 `src/lib/shipping.ts` · 상품 엑셀 `src/lib/productExcel.ts` · 운영 DB 묶음 로컬 전체 실행 검사 `scripts/check-prod-bundle-local.mjs` · 제공자 3종 구조화 응답 `src/lib/ai-client.ts`
- **장점**: 몰 데이터 보호가 DB 보안 규칙·함수에 있어 화면 실수가 새지 않음, 기능 폭이 넓음, 세 몰이 코어 공유, 자동 시험 256개 + DB 시나리오.
- **단점**: 손님 화면 디자인은 기본 모양(agy 작업 중), 관리자 메뉴가 많음(24개), 마이그레이션 71개, 분양몰 실제 흐름 검수 진행 중, 결제는 예제·테스트 키(운영 전환 전).
- **활용 용도**: 도매·B2B 거래처 주문몰, 공급사를 모아 파는 입점몰, 수강생·지인에게 분양하는 판매 채널, 프로셀 같은 임대몰 대체.
- 문서: [`mall-builder/AGENTS.md`](../mall-builder/AGENTS.md)(§8 향후 개선 방향) · [세 몰 플랜](../mall-builder/docs/PLAN_20261111_THREE_MALLS.md) · [분양몰 설계](../mall-builder/docs/PLAN_20261113_T2_RESALE_MALL.md) · [3몰 인수인계](mall/HANDOFF_THREE_MALLS.md)

## 5. 갱신 기록
- 2026-11-13 `mall-builder`(AI 쇼핑몰 빌더) v1.06 — 목록 표 101번·카드 추가(운영 이전·공급사 옵션/배송비·분양몰·손님 화면 공개) — Claude Code(윈도우, 역할 mall-builder).
- 2026-10-16 최초 작성(82개, Claude Code 보조 계정). 원본 데이터: DB programs(description·detail_sections), 단점은 코드·문서 분석.
- 2026-10-16 맨 앞 「개발 목록 요약 표」(82개) 신설, 카드에 「활용 용도」 추가(DB `detail_sections.audiences`), 카드 버전을 DB 현재 값으로 갱신(74개) — Claude Code 메인 계정. Codex DB 변수 호환 전환 배포 완료 후 반영.
- 2026-10-19 `ai-doc-chatbot` v1.01 신규 — 목록 표 84번·카드·분야 묶음(문서·기획 도구)·재사용 부품 2개(문서 RAG, Tavily 웹 검색) 추가 — Claude Code(윈도우).
- 2026-10-16 `shorts-onestop-studio`(AI 쇼츠 원스톱 제작 자동화) v1.01 P1 등록 — 목록 표 83번·유튜브 카드 추가(개발 중) — Claude Code 메인 계정.
- 2026-10-16 `shorts-onestop-studio` v1.02 — 주제·대본 기능과 디자인 개편 반영(목록 표 버전·카드 기능).
- 2026-10-16 `shorts-onestop-studio` v1.05 — 음성·자막·배경음악 반영(목록 표 버전·한 줄 용도·카드 기능).
- 2026-10-16 `shorts-onestop-studio` v1.11 — 복합어 스톡 점수·MP4 자막 옵션·목표 길이 재요청 반영.
- 2026-11-13 `shorts-onestop-studio` v1.52·v1.53 — 상품 사진 쇼츠(메이커 후속 1단계) 카드 반영: 기능·넘기기 필드·단점.
- 2026-10-16 `vinyl-lp-studio` v1.05 — MP4 배경 음악(소리 트랙) 추가(목록 표 버전).
- 2026-10-16 `yt-playlist-studio` v1.05 — MP4 무음 버그 수정(목록 표 버전).
- 2026-10-16 `shorts-onestop-studio` v1.10 — 목표 길이·스톡 맞춤·주제 추가·MP4 5배 빠르게 반영.
- 2026-10-16 `shorts-onestop-studio` v1.09 — 정식 공개(목록 표 상태 공개(new)·카드 제목 개발 중 표시 제거).
- 2026-10-16 `shorts-onestop-studio` v1.08 — 발행 계획 개선·일괄 제작 MP4까지 확장 반영. 재사용 부품 후보: `src/lib/pipeline.ts`(훅 없는 배경·음성·미디어 준비).
- 2026-10-16 `shorts-onestop-studio` v1.07 — 업로드 문구·발행 계획·일괄 대본 반영(목록 표 버전·카드 기능).
- 2026-10-16 `shorts-onestop-studio` v1.06 — 브라우저 MP4 반영(목록 표 버전·한 줄 용도·카드 기능). 재사용 부품 후보: `src/lib/render/export.ts`(캔버스+오디오 믹스 MP4).

- 2026-10-21 `shorts-onestop-studio` v1.19 — 유튜브에 바로 올리기(엔진 공유 1번, Shots 업로드 코드 공용화 `youtube-upload-client`), 카드 장점·단점·버전 갱신(이전 카드의 「P1만 공개」 오기도 정정) — Claude Code(윈도우).
- 2026-10-22 `shorts-onestop-studio` v1.23 — AI 동영상 장면(기본 Gemini Omni Flash, 선택 fal·Replicate, 단가 표시) 반영: 목록 표 버전·카드 — Claude Code(윈도우).
- 2026-10-22 `shorts-onestop-studio` v1.24 — AI 이미지·음성·영상 30일 자동 삭제(배경음악 제외)·지워진 파일 안내: 목록 표 버전 — Claude Code(윈도우).
- 2026-10-22 `shorts-onestop-studio` v1.25 — AI 영상 길이 선택(장면에 맞춤·5·8·10초)·전체 영상 합계 금액: 목록 표 버전 — Claude Code(윈도우).
- 2026-10-22 `shop-detail-page` v1.19·`trending-product-finder` v1.23 — 섹션 이력 원자적 추가·사용 안내 3규격·소싱 → 상세페이지 연결: 목록 표 버전·카드·단점 정정 — Claude Code(맥미니).
- 2026-10-22 `threads-affiliate-poster` v1.81 · `shop-detail-page` v1.19(추가) — 상세페이지 섹션 카드 「🧵 쓰레드 홍보글」 → 쓰레드 새 글에 이미지·초안: 목록 표 버전·카드 — Claude Code(맥미니). 재사용 부품 후보: `threads-affiliate-poster/src/lib/shopDetailImport.ts`(비공개 버킷 → 공개 버킷 본인 폴더 복사).
- 2026-10-22 `auto-instagram-posting` v1.53 · `shop-detail-page` v1.20 — 상세페이지 「📸 인스타 홍보글」 → INSTA 새 글에 이미지·캡션 초안: 목록 표 버전·카드 — Claude Code(맥미니). 재사용 부품: 「다른 프로그램 비공개 이미지 → 내 공개 버킷 본인 폴더 복사」(`insta_auto_poster/src/lib/shopDetailImport.ts`·`threads-affiliate-poster/src/lib/shopDetailImport.ts`, 2곳 — 3곳째부터 공용 기준 코드 후보).
- 2026-10-22 `shorts-onestop-studio` v1.26 — 본인 목소리 복제(ElevenLabs, 회원 키·동의 확인)로 내레이션: 목록 표 버전 — Claude Code(윈도우). 재사용 부품 후보: `src/app/api/voice/elevenlabs/route.ts`(목소리 목록·복제).
- 2026-10-22 `shorts-onestop-studio` v1.27 — 단어 단위 자막(ElevenLabs 글자 시각·Whisper 낱말 시각, 자막 글자는 대본 그대로): 목록 표 버전 — Claude Code(윈도우). 재사용 부품 후보: `src/lib/voice.ts` 시각 맞추기 함수.
- 2026-10-22 `shots` v1.32 — 장면 AI 영상(공용 `ai-video-*` 사본): 목록 표 버전(v1.28 표기 → v1.32)·카드 — Claude Code(윈도우). 재사용 부품: `ai-image-studio/lib/video/`(AI 영상 호출 기준).
- 2026-10-24 `shorts-onestop-studio` v1.42 — 카드에 무료 음성(내 브라우저) 줄, 재사용 부품에 `browser-free-tts` — Claude Code(윈도우) `music`.
- 2026-10-24 `ai-work-workspace` v1.06~v1.10 — 목록 표 버전·카드(Gemini·30일 삭제·로그인 표준·디자인 리뉴얼, 재사용 부품 Gemini 어댑터, 단점 갱신) — Claude Code(윈도우) `workspace`.
- 2026-10-24 `ai-work-workspace` v1.01 신규 — 목록 표 89번·카드·분야 묶음(생활·업무) 추가, 새 카테고리 「업무자동화」 — Claude Code(윈도우).

> 2026-11-01 `trending-product-finder` v1.30: 쿠팡 리뷰 거르기 크롬 확장 추가(회원이 검색한 화면만 읽음, 회원 책임). 팝업 실물 시험 전.

> **2026-11-13 [역할: review] 메이커 비교 후속:** [바나나v1.45·변환v1.27·소싱v1.37·상세v1.43 등 현재9개 소스 대조](analysis-ecommerce-bundle-20261024/MAKER_AIMASTER_CURRENT_20261113.md), [확장 플랜/검수 기준](analysis-ecommerce-bundle-20261024/MAKER_UPDATE_REVIEW_20261113.md). 변환·누끼·공용로고·콜라주는 이미 있으나 상품코드별 main/sub 작업표·결과N개·원래상품 반환은 보강 후보. 제품 기능/버전 변경은 없고 추천·미승인이다. 과거 「이커머스 확장 없음·상품명 생성 없음·등록 카테고리 추천 없음」 전제를 그대로 쓰지 않는다. 외부 자료의 기능과 우리 구현·운영 실검수 기록은 구분했다.
- 2026-12-17 `class-video-order`(영상 편집 사전) v1.02 — 목록 표 104번·멀티미디어 카드 추가(AI Class 전용, 이름 변경·내부 효과 사전) — Claude Code(윈도우, Claude-analysis).
