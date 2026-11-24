// 공용 기준 코드 draft-import (2026-11-24, CC-BLOG-01, 주인님 승인 A안): 다른 AIMaster 프로그램이 만든 블로그 글을
// 블로그 자동화로 넘겨받는 약속. 보내는 프로그램이 받는 화면(/write/import)을 새 창으로 열고 window.postMessage로 글을 넘긴다.
// 받는 화면은 정해진 보내는 사이트·자기를 연 창의 메시지만 받고, 회원이 보고 「원고로 저장」을 눌러야 원고가 생긴다.
// 교차 출처 API를 열지 않으며 AI 호출이 없다.
// 기준: ai-auto-blog/utils/draftImport.ts → 사본(같은 내용): tistory-auto-blog/utils/draftImport.ts
// (보내는 쪽 AI 인플루언서도 같은 파일을 사본으로 쓴다 — SNS 담당). 사본은 직접 고치지 않고
// 기준을 고친 뒤 `node scripts/check-shared-modules.mjs --sync --module draft-import`.
// 실행 시점 import 없음(화면·서버·시험 공용).

export const DRAFT_IMPORT_SOURCE = 'aimaster-blog-import'

/** 글을 보낼 수 있는 사이트(정확히 일치하는 주소만). 새 보내는 프로그램은 여기에 추가한다. */
export const DRAFT_IMPORT_SENDERS = ['https://ai-influencer.buylife.xyz'] as const

export const IMPORT_TITLE_MAX = 200
export const IMPORT_BODY_MIN = 100
export const IMPORT_BODY_MAX = 50_000

export type ImportDraft = { title: string; body: string; from: string }

export function isAllowedSender(origin: unknown): boolean {
  return typeof origin === 'string' && (DRAFT_IMPORT_SENDERS as readonly string[]).includes(origin)
}

/** 받는 화면이 준비됐다고 자기를 연 창에 알리는 메시지. */
export function readyMessage() {
  return { source: DRAFT_IMPORT_SOURCE, type: 'ready' as const }
}

/** 보내는 프로그램이 글을 넘기는 메시지. from은 보내는 프로그램 이름표(영문 소문자·숫자·-, 60자). */
export function draftMessage(title: string, body: string, from: string) {
  return { source: DRAFT_IMPORT_SOURCE, type: 'draft' as const, title, body, from }
}

/**
 * 넘겨받은 글 검사. 약속한 메시지가 아니면 null(무시), 길이가 맞지 않으면 오류 문구, 맞으면 다듬은 글.
 * 화면과 서버가 같은 규칙으로 두 번 확인한다.
 */
export function readImportDraft(raw: unknown): ImportDraft | { error: string } | null {
  if (!raw || typeof raw !== 'object') return null
  const msg = raw as Record<string, unknown>
  if (msg.source !== DRAFT_IMPORT_SOURCE || msg.type !== 'draft') return null
  const title = typeof msg.title === 'string' ? msg.title.trim() : ''
  const body = typeof msg.body === 'string' ? msg.body.trim() : ''
  if (!title || title.length > IMPORT_TITLE_MAX) return { error: `제목은 1~${IMPORT_TITLE_MAX}자로 넣어 주세요.` }
  if (body.length < IMPORT_BODY_MIN || body.length > IMPORT_BODY_MAX) {
    return { error: `본문은 ${IMPORT_BODY_MIN}~${IMPORT_BODY_MAX.toLocaleString('ko-KR')}자로 넣어 주세요.` }
  }
  const from = typeof msg.from === 'string' && /^[a-z0-9-]{1,60}$/.test(msg.from) ? msg.from : ''
  return { title, body, from }
}
