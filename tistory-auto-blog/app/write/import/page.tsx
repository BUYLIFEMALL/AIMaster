'use client'

// 2026-11-24 (CC-BLOG-01, DRAFT-IMPORT A안): 다른 AIMaster 프로그램(예: AI 인플루언서)이 이 화면을 새 창으로 열고
// 글을 넘겨준다. 정해진 사이트에서 이 창을 연 창의 메시지만 받고, 회원이 보고 「원고로 저장」을 눌러야 원고가 생긴다.
// 권한 확인은 app/write/layout.tsx(requireProgramAccess)가 맡는다. 같은 화면이 ai-auto-blog에도 있다.
import { useEffect, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { getBlogBasePath } from '@/blog/utils/basePath'
import {
  DRAFT_IMPORT_SENDERS,
  IMPORT_BODY_MAX,
  IMPORT_BODY_MIN,
  IMPORT_TITLE_MAX,
  isAllowedSender,
  readImportDraft,
  readyMessage,
} from '@/blog/utils/draftImport'
// 2026-11-25: 보내온 글은 회원이 손대기 전에 한 번만 넣고, 회원이 입력·수정한 내용은 늦은·반복 메시지가 덮지 않는다.
// 잘못된 글은 「받았습니다」로 바꾸지 않고(30초 미수신 안내 유지), 받기 오류는 직접 입력을 시작하면 지운다(저장 오류와 따로).
import { initialGate, initialView, onIncoming, onMemberEdit, shouldAnnounce, viewAfter, viewAfterEdit, viewAfterTimeout } from '@/blog/utils/importDraftGate'

const FROM_LABEL: Record<string, string> = { 'ai-influencer-studio': 'AI 인플루언서' }
const WAIT_MS = 30_000

export default function ImportDraftPage() {
  const router = useRouter()
  const [view, setView] = useState(initialView)
  const [title, setTitle] = useState('')
  const [body, setBody] = useState('')
  const [from, setFrom] = useState('')
  const [error, setError] = useState('') // 저장 API 오류만
  const [saving, setSaving] = useState(false)
  const gateRef = useRef(initialGate())
  const markEdited = () => {
    gateRef.current = onMemberEdit(gateRef.current)
    setView((v) => viewAfterEdit(v))
  }
  const phase = view.phase

  useEffect(() => {
    if (!window.opener) {
      setView({ phase: 'no-opener', importError: '' })
      return
    }
    const onMessage = (event: MessageEvent) => {
      if (!isAllowedSender(event.origin) || event.source !== window.opener) return
      const draft = readImportDraft(event.data)
      if (!draft) return
      const next = onIncoming(gateRef.current, draft)
      gateRef.current = next.state
      const action = next.action
      if (action.kind === 'fill') {
        setTitle(action.draft.title)
        setBody(action.draft.body)
        setFrom(action.draft.from)
      }
      setView((v) => viewAfter(v, action))
    }
    window.addEventListener('message', onMessage)
    // 보내는 창이 늦게 준비될 수 있어 받을 때까지 1초마다 「준비됨」을 다시 알린다(정해진 사이트에만).
    // 이미 글을 넣었거나 회원이 직접 입력을 시작했으면 더 알리지 않는다.
    const announce = () => {
      if (!shouldAnnounce(gateRef.current) || !window.opener) return
      for (const origin of DRAFT_IMPORT_SENDERS) window.opener.postMessage(readyMessage(), origin)
    }
    announce()
    const timer = window.setInterval(announce, 1000)
    const stop = window.setTimeout(() => {
      window.clearInterval(timer)
      setView((v) => viewAfterTimeout(v))
    }, WAIT_MS)
    return () => {
      window.removeEventListener('message', onMessage)
      window.clearInterval(timer)
      window.clearTimeout(stop)
    }
  }, [])

  async function saveDraft() {
    setError('')
    setSaving(true)
    try {
      const res = await fetch('/api/posts/import', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ title, body, from }),
      })
      const data = (await res.json().catch(() => ({}))) as { ok?: boolean; id?: number; error?: string }
      if (!res.ok || !data.ok || !data.id) throw new Error(data.error || '원고를 저장하지 못했습니다.')
      router.push(`${getBlogBasePath()}/posts/${data.id}`)
    } catch (e) {
      setError(e instanceof Error ? e.message : '원고를 저장하지 못했습니다.')
      setSaving(false)
    }
  }

  const bodyLength = body.trim().length
  const canSave = !saving && title.trim().length > 0 && title.trim().length <= IMPORT_TITLE_MAX && bodyLength >= IMPORT_BODY_MIN && bodyLength <= IMPORT_BODY_MAX
  const notice =
    phase === 'waiting' ? '보내는 프로그램에서 글을 받는 중입니다…'
    : phase === 'received' ? `${FROM_LABEL[from] || '다른 프로그램'}에서 보낸 글을 받았습니다. 내용을 확인하고 필요하면 고친 뒤 「원고로 저장」을 눌러 주세요.`
    : phase === 'kept' ? '보내는 프로그램의 글이 도착했지만, 이미 직접 입력한 내용을 지키기 위해 바꾸지 않았습니다. 그대로 확인하고 「원고로 저장」을 눌러 주세요.'
    : phase === 'no-opener' ? '보내는 프로그램 없이 열린 화면입니다. 아래에 제목과 본문을 직접 붙여 넣어 원고로 저장할 수 있습니다.'
    : '글을 받지 못했습니다. 보내는 프로그램에서 다시 눌러 보내거나, 아래에 제목과 본문을 직접 붙여 넣어 주세요.'

  return (
    <main className="mx-auto w-full max-w-3xl space-y-5 p-4 md:p-8">
      <div>
        <h1 className="text-xl font-extrabold text-slate-900">📥 다른 프로그램에서 받은 글</h1>
        <p className="mt-1 text-sm text-slate-600" role="status">{notice}</p>
      </div>
      <div className="space-y-1.5">
        <label htmlFor="import-title" className="text-xs font-bold text-slate-700">제목 ({title.trim().length}/{IMPORT_TITLE_MAX}자)</label>
        <input id="import-title" value={title} maxLength={IMPORT_TITLE_MAX} onChange={(e) => { markEdited(); setTitle(e.target.value) }} className="w-full rounded-xl border border-slate-300 bg-white p-2.5 text-sm font-semibold text-slate-800 focus:border-blue-600 focus:outline-none" />
      </div>
      <div className="space-y-1.5">
        <label htmlFor="import-body" className="text-xs font-bold text-slate-700">본문 ({bodyLength.toLocaleString('ko-KR')}/{IMPORT_BODY_MAX.toLocaleString('ko-KR')}자, {IMPORT_BODY_MIN}자 이상)</label>
        <textarea id="import-body" rows={16} value={body} maxLength={IMPORT_BODY_MAX} onChange={(e) => { markEdited(); setBody(e.target.value) }} className="w-full rounded-xl border border-slate-300 bg-white p-2.5 text-sm text-slate-800 focus:border-blue-600 focus:outline-none" />
      </div>
      {view.importError ? <p className="rounded-xl bg-amber-50 px-3 py-2 text-sm text-amber-800" role="status">보내온 글을 그대로 쓸 수 없습니다: {view.importError} 보내는 프로그램에서 다시 보내거나 아래에 직접 입력해 주세요.</p> : null}
      {error ? <p className="rounded-xl bg-red-50 px-3 py-2 text-sm text-red-800" role="alert">{error}</p> : null}
      <div className="flex flex-wrap items-center gap-3">
        <button type="button" onClick={() => void saveDraft()} disabled={!canSave} className="rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-bold text-white disabled:cursor-not-allowed disabled:bg-slate-300">
          {saving ? '저장 중…' : '원고로 저장'}
        </button>
        <p className="text-xs text-slate-500">저장하면 내 게시글 보관함에 원고가 생깁니다(AI 요금 없음). 이미지·발행은 원고 화면에서 이어서 진행합니다.</p>
      </div>
    </main>
  )
}
