// 2026-11-21: OpenAI 요청 실패를 회원에게 보일 때는 상태 코드별 고정 한국어 안내만 — 응답 본문(영어 원문, 키 오류면 가려진 키 일부·조직 정보가
// 섞일 수 있음)은 화면으로 보내지 않는다(부동산 오류 원문 노출 점검 .ai/results/RE-ERROR-TEXT-EXPOSURE-AUDIT-CC-REALTY-01.md 2순위).
// 다른 파일을 불러오지 않는 순수 함수(시험에서 그대로 실행).

/** 회원에게 보일 안내 */
export function openAiFailureMessage(status: number): string {
  if (status === 401 || status === 403) return "OpenAI API 키가 맞지 않거나 권한이 없어요. 설정에서 본인 키를 다시 저장해 주세요.";
  if (status === 429) return "OpenAI 사용 한도에 걸렸어요(요청이 몰렸거나 크레딧 부족). 잠시 뒤 다시 시도하거나 OpenAI 결제·한도를 확인해 주세요.";
  if (status === 400 || status === 404) return "AI 분석 요청을 OpenAI가 받지 않았어요. 설정의 분석 모델을 다른 것으로 바꿔 다시 시도해 주세요.";
  if (status >= 500) return "OpenAI 서버가 잠시 응답하지 않아요. 잠시 뒤 다시 시도해 주세요.";
  return `AI 분석 요청이 실패했어요(상태 ${Number.isFinite(status) ? status : "알 수 없음"}). 잠시 뒤 다시 시도해 주세요.`;
}

/** 서버 로그용 요약 — 응답 JSON의 error.type·error.code만(메시지 원문·키 조각은 남기지 않음) */
export function openAiFailureLogSummary(status: number, bodyText: string): string {
  let type = "";
  let code = "";
  try {
    const j = JSON.parse(bodyText) as { error?: { type?: unknown; code?: unknown } };
    type = typeof j?.error?.type === "string" ? j.error.type.slice(0, 60) : "";
    code = typeof j?.error?.code === "string" ? j.error.code.slice(0, 60) : "";
  } catch {
    /* JSON이 아니면 상태만 */
  }
  return `status=${status}${type ? ` type=${type}` : ""}${code ? ` code=${code}` : ""}`;
}
