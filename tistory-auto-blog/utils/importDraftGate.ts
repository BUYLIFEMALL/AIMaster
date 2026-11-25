// 2026-11-25 (CC-BLOG-01, Master msg_9db9aa827a94): 받는 화면(/write/import)이 보내온 글을 언제 칸에 넣을지 정한다.
// 승인된 보내는 창의 올바른 글은 회원이 손대기 전에 한 번만 넣고, 회원이 입력·수정한 제목/본문은
// 늦게 오거나 다시 온 메시지가 덮지 않는다. 출처·보내는 창 확인과 글 검사는 그대로 draftImport.ts가 먼저 한다.
// 이 파일은 티스토리 전용(공용 기준 draft-import 사본이 아님). 실행 시점 import 없음(시험에서 그대로 읽음).

export type ImportGate = { applied: boolean; edited: boolean }
type Draft = { title: string; body: string; from: string }
export type GateAction =
  | { kind: 'fill'; draft: Draft }
  | { kind: 'error'; error: string }
  | { kind: 'kept' }
  | { kind: 'ignore' }

export function initialGate(): ImportGate {
  return { applied: false, edited: false }
}

/** 회원이 제목·본문을 한 글자라도 바꾸면 그때부터 보내온 글로 덮지 않는다. */
export function onMemberEdit(state: ImportGate): ImportGate {
  return state.edited ? state : { ...state, edited: true }
}

/** 아직 반영한 글이 없고 회원도 손대지 않았을 때만 「준비됨」을 다시 알린다. */
export function shouldAnnounce(state: ImportGate): boolean {
  return !state.applied && !state.edited
}

/**
 * 화면 상태. phase는 위쪽 안내 문장, importError는 「받은 글을 쓸 수 없음」 안내(저장 API 오류와 따로 둔다).
 * 2026-11-25 보완(Master msg_7ca9c6e5cf05): 잘못된 글은 「받았습니다」로 바꾸지 않고 기다리는 중으로 두어 30초 미수신 안내가
 * 그대로 나오게 하고, 회원이 직접 입력을 시작하면 지난 받기 오류를 지운다.
 */
export type ImportPhase = 'waiting' | 'received' | 'kept' | 'no-opener' | 'timeout'
export type ImportView = { phase: ImportPhase; importError: string }

export function initialView(): ImportView {
  return { phase: 'waiting', importError: '' }
}

/** onIncoming이 정한 일을 화면 상태에 반영한다(칸 채우기는 화면이 action.draft로 한다). */
export function viewAfter(view: ImportView, action: GateAction): ImportView {
  if (action.kind === 'fill') return { phase: 'received', importError: '' }
  if (action.kind === 'kept') return { phase: 'kept', importError: '' }
  if (action.kind === 'error') return { ...view, importError: action.error }
  return view
}

/** 회원이 제목·본문을 바꾸면 지난 받기 오류는 더 보이지 않는다. */
export function viewAfterEdit(view: ImportView): ImportView {
  return view.importError ? { ...view, importError: '' } : view
}

/** 30초가 지나도 글을 넣지 못했으면(잘못된 글만 왔어도) 미수신 안내로 바꾼다. */
export function viewAfterTimeout(view: ImportView): ImportView {
  return view.phase === 'waiting' ? { ...view, phase: 'timeout' } : view
}

/**
 * readImportDraft 결과(약속한 메시지가 아니면 null)를 받아 할 일을 정한다.
 * - 이미 한 번 반영했으면 무시(반복·늦은 메시지).
 * - 회원이 먼저 입력했으면 올바른 글이어도 넣지 않고 「지켰다」고만 알린다(한 번만, 뒤 메시지는 무시).
 * - 잘못된 글은 회원이 손대지 않았을 때만 오류를 보이고, 반영한 것으로 치지 않는다(뒤의 올바른 글은 받음).
 */
export function onIncoming(state: ImportGate, result: Draft | { error: string } | null): { state: ImportGate; action: GateAction } {
  if (!result || state.applied) return { state, action: { kind: 'ignore' } }
  if ('error' in result) return state.edited ? { state, action: { kind: 'ignore' } } : { state, action: { kind: 'error', error: result.error } }
  if (state.edited) return { state: { ...state, applied: true }, action: { kind: 'kept' } }
  return { state: { ...state, applied: true }, action: { kind: 'fill', draft: { title: result.title, body: result.body, from: result.from } } }
}
