// 2026-11-24 (CC-BLOG-01, DRAFT-IMPORT A안): 다른 프로그램에서 받은 글을 회원이 「원고로 저장」을 눌렀을 때만 원고로 만든다.
// 같은 사이트 화면(app/write/import)에서만 부른다 — 교차 출처 허용(CORS)을 열지 않고, JSON 요청만 받아 폼 위조 요청을 막는다.
// AI 호출·외부 호출 없음. 작성자·본인 소유 규칙은 app/api/auto-post와 같다.
import { NextRequest, NextResponse } from 'next/server'
import { createAdminClient } from '@/blog/utils/supabase/admin'
import { checkProgramAccessApi } from '@/blog/utils/access'
import { mdLiteToHtml, estimateReadingMinutes } from '@/blog/utils/markdown'
import { readImportDraft, DRAFT_IMPORT_SOURCE } from '@/blog/utils/draftImport'
import { IS_STANDALONE } from '@/lib/deployment'

export const dynamic = 'force-dynamic'
export const fetchCache = 'force-no-store'

const NO_STORE = { 'Cache-Control': 'private, no-store' }

export async function POST(request: NextRequest) {
  const access = await checkProgramAccessApi()
  if (!access.allowed) return NextResponse.json({ error: access.error }, { status: access.status, headers: NO_STORE })

  if (!(request.headers.get('content-type') || '').includes('application/json')) {
    return NextResponse.json({ error: 'JSON 요청만 받습니다.' }, { status: 415, headers: NO_STORE })
  }
  const raw = (await request.json().catch(() => null)) as Record<string, unknown> | null
  const draft = readImportDraft(raw ? { ...raw, source: DRAFT_IMPORT_SOURCE, type: 'draft' } : null)
  if (!draft) return NextResponse.json({ error: '받은 글이 비어 있습니다.' }, { status: 400, headers: NO_STORE })
  if ('error' in draft) return NextResponse.json({ error: draft.error }, { status: 400, headers: NO_STORE })

  try {
    const supabase = createAdminClient()
    const userId = access.user.id

    let authorId: number
    const { data: ownAuthor } = await supabase.from('blog_authors').select('id').eq('user_id', userId).maybeSingle()
    if (ownAuthor) {
      authorId = ownAuthor.id
    } else {
      const { data: profile } = IS_STANDALONE
        ? { data: null as { name: string | null; email: string | null } | null }
        : await supabase.from('profiles').select('name, email').eq('id', userId).maybeSingle()
      const displayName = profile?.name || profile?.email?.split('@')[0] || '회원'
      const { data: createdAuthor, error: authorError } = await supabase
        .from('blog_authors')
        .insert({ name: displayName, role: '작성자', user_id: userId })
        .select('id')
        .single()
      if (authorError || !createdAuthor) {
        console.error('[posts/import] author create failed', authorError?.message)
        return NextResponse.json({ error: '작성자 정보를 만들지 못했습니다. 잠시 뒤 다시 시도해 주세요.' }, { status: 500, headers: NO_STORE })
      }
      authorId = createdAuthor.id
    }

    const excerpt = draft.body.replace(/\s+/g, ' ').slice(0, 150)
    const { data: created, error } = await supabase
      .from('blog_posts')
      .insert({
        title: draft.title,
        excerpt,
        content: mdLiteToHtml(draft.body),
        author_id: authorId,
        user_id: userId,
        reading_minutes: estimateReadingMinutes(draft.body),
      })
      .select('id')
      .single()
    if (error || !created) {
      console.error('[posts/import] insert failed', error?.message)
      return NextResponse.json({ error: '원고를 저장하지 못했습니다. 잠시 뒤 다시 시도해 주세요.' }, { status: 500, headers: NO_STORE })
    }
    return NextResponse.json({ ok: true, id: created.id }, { headers: NO_STORE })
  } catch (e) {
    console.error('[posts/import] unexpected', e instanceof Error ? e.message : e)
    return NextResponse.json({ error: '원고를 저장하지 못했습니다. 잠시 뒤 다시 시도해 주세요.' }, { status: 500, headers: NO_STORE })
  }
}
