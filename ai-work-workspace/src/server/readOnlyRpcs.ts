// 2026-11-20(WS-LECTURE-PREVIEW-ONLY): DB에 한 줄도 쓰지 않아야 하는 명령 목록 — 실행기(runtime.ts)와 진입점(app/api/rpc/[name]/route.ts)이 함께 쓴다.
// 실행기: 회원 준비(`ensureMember` — 회원·설정 생성, 이름 읽기, 이메일 맞춤)를 하지 않고 회원 레코드가 있는지만 읽는다(없으면 403).
// 진입점: 인증·권한·계정 확인은 다른 명령과 같고, 회원 AI 키 조회·모델 목록 예열·정시 작업 추적·응답 뒤 afterRpc를 하지 않는다.
// 2026-11-21(WS-LECTURE-CONFIRM-LOCAL): 확정 저장 commitLectureImport도 같은 목록 — 회원 준비·외부 호출·후처리 없이 가져오기 결과(표·행·설정의 표 id)만 쓴다.
// 목록 이름의 「읽기 전용」은 「회원 준비·후처리 쓰기가 없다」는 뜻이다(미리보기는 DB 쓰기 0, 확정은 가져오기 결과만).
// 2026-11-21(WS-LECTURE-DASHBOARD-LOCAL A2, Mac P2-2): 업무 현황판의 강의 달력 상태 조회 workInboxDashboardLectureStatus도 같은 목록 — DB 쓰기 0.
// 달력을 붙이는 workInboxDashboardLecture(쓰기)는 이 목록에 넣지 않는다(평소 명령 경로).
export const READ_ONLY_MEMBER_RPCS: ReadonlySet<string> = new Set(['previewLectureImport', 'commitLectureImport', 'workInboxDashboardLectureStatus']);
export const isReadOnlyMemberRpc = (name: string) => READ_ONLY_MEMBER_RPCS.has(name);
