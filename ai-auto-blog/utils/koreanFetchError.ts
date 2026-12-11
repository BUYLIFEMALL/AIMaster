// 2026-12-09 (Claude-blog, SUBM-71 R2 후보 2): 화면의 fetch·응답 읽기 실패가 영어 원문
// (Unexpected token … is not valid JSON, Unexpected end of JSON input, Failed to fetch)으로 회원에게 보이지 않게
// 한국어 안내로 바꾼다. 서버가 보낸 오류 문장(data.error)·상태 코드·서버 동작은 그대로 둔다.

export const NETWORK_ERROR_MESSAGE = '서버에 연결하지 못했습니다. 인터넷 연결을 확인한 뒤 다시 시도해 주세요.'

export function responseReadMessage(status: number): string {
  if (status === 502 || status === 503 || status === 504) {
    return `서버 응답이 늦거나 끊겨 결과를 받지 못했습니다(코드 ${status}). 잠시 뒤 다시 시도해 주세요.`
  }
  return `서버 응답을 읽지 못했습니다(코드 ${status}). 잠시 뒤 다시 시도해 주세요.`
}

// 응답 본문이 JSON이 아니거나 비어 있을 때 던진다. status로 상태 코드를 그대로 전한다.
export class ResponseReadError extends Error {
  readonly status: number
  constructor(status: number) {
    super(responseReadMessage(status))
    this.name = 'ResponseReadError'
    this.status = status
  }
}

// res.json() 대신 쓴다. 성공·실패 응답 모두 JSON이면 지금과 같은 값을 돌려준다.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export async function readJsonResponse<T = any>(res: Response): Promise<T> {
  const text = await res.text()
  try {
    return JSON.parse(text) as T
  } catch {
    throw new ResponseReadError(res.status)
  }
}

// 브라우저가 연결 실패 때 내는 TypeError 문구(Chrome·Edge·Firefox·Safari, 본문을 읽다 끊긴 Chrome의 'network error' 포함)
const NETWORK_FAILURE = /failed to fetch|network ?error|network request failed|load failed|fetch failed/i

export function isNetworkFailure(err: unknown): boolean {
  return err instanceof TypeError && NETWORK_FAILURE.test(err.message)
}

// 다시 누르면 비용이 드는 요청(AI 글 생성 등)에서 결과를 받지 못했을 때 — 서버에서는 이미 끝났을 수 있으니
// 다시 시도하라고 하지 않고 먼저 확인하게 한다. 응답 읽기·연결 실패가 아니면 null.
export function unknownOutcomeMessage(err: unknown, checkWhere: string): string | null {
  if (err instanceof ResponseReadError) {
    return `서버 응답을 받지 못했습니다(코드 ${err.status}). 요청은 서버에서 이미 처리됐을 수 있으니, 다시 시도하기 전에 ${checkWhere}에서 먼저 확인해 주세요.`
  }
  if (isNetworkFailure(err)) {
    return `서버와의 연결이 끊겨 결과를 받지 못했습니다. 요청은 서버에서 이미 처리됐을 수 있으니, 인터넷 연결을 확인한 뒤 다시 시도하기 전에 ${checkWhere}에서 먼저 확인해 주세요.`
  }
  return null
}

// catch에서 받은 오류를 회원에게 보여 줄 한국어 문장으로 바꾼다.
// - 응답 읽기 실패 → 상태 코드가 든 한국어 안내
// - 연결 실패(TypeError) → 연결 확인 안내
// - 한국어가 든 문장(서버 data.error 등) → 그대로
// - 그 밖의 영어 문장 → fallback(원문은 console에 남긴다)
export function toKoreanErrorMessage(err: unknown, fallback: string): string {
  if (err instanceof ResponseReadError) return err.message
  const message =
    err && typeof err === 'object' && 'message' in err && typeof (err as { message?: unknown }).message === 'string'
      ? (err as { message: string }).message
      : ''
  if (isNetworkFailure(err)) return NETWORK_ERROR_MESSAGE
  if (message && /[가-힣]/.test(message)) return message
  // 원문이 화면에서 사라지므로 원인 확인용으로 콘솔에 남긴다
  console.warn('[toKoreanErrorMessage]', err)
  return fallback
}
