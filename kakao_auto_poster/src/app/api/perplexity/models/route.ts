import { NextResponse, type NextRequest } from 'next/server'
import { MEMBER_MISMATCH_MESSAGE, expectedMemberBlocked } from '@/lib/expectedMember'
import { checkProgramAccessApi } from '@/lib/access'
import { resolveApiKey } from '@/lib/apiKeys'
import { createClient } from '@/lib/supabase/server'
import { PerplexityRequestError, perplexityHttpStatus } from '@/lib/perplexityErrors'

export const dynamic = 'force-dynamic'
export const fetchCache = 'force-no-store'

const NO_STORE = { 'Cache-Control': 'private, no-store' }

/**
 * 회원 본인 Perplexity 키로 Orchestrator 모델 목록을 조회한다.
 * 공식 문서: 목록은 「그 사용 등급이 부를 수 있는 모델」이며, 조직·프로젝트의 API 접근 설정이 실제 호출을 막을 수 있어 호출 보장은 아니다.
 * 회원 키·응답은 저장·공유하지 않는다(서버 캐시 없음). 거절은 원문 없이 분류하고 원인을 단정하지 않는다.
 */
export async function GET(request: NextRequest) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: '로그인이 필요합니다.' }, { status: 401, headers: NO_STORE })
  if (expectedMemberBlocked(request, user.id, true)) {
    return NextResponse.json({ error: MEMBER_MISMATCH_MESSAGE, code: 'member_mismatch' }, { status: 409, headers: NO_STORE })
  }

  const access = await checkProgramAccessApi()
  if (!access.allowed) {
    return NextResponse.json({ error: access.error }, { status: access.status, headers: NO_STORE })
  }
  // 키를 찾기 전에 화면이 확인한 회원과 서버 인증 회원을 일치시킨다.
  if (access.user.id !== user.id) {
    return NextResponse.json({ error: MEMBER_MISMATCH_MESSAGE, code: 'member_mismatch' }, { status: 409, headers: NO_STORE })
  }
  const key = await resolveApiKey(supabase, user.id, 'perplexity')
  if (!key) {
    return NextResponse.json({ error: 'Perplexity API 키를 먼저 등록해 주세요.', code: 'no_key' }, { status: 400, headers: NO_STORE })
  }
  try {
    const response = await fetch('https://api.perplexity.ai/orchestrator/v1/models', {
      method: 'GET',
      headers: { Authorization: `Bearer ${key}` },
      cache: 'no-store',
      signal: AbortSignal.timeout(60_000),
    })
    if (!response.ok) {
      const failure = new PerplexityRequestError(response.status, await response.text().catch(() => ''), 'orchestrator')
      console.warn('[perplexity] 모델 목록 확인 실패', response.status, failure.code)
      return NextResponse.json({ error: failure.message, code: failure.code }, { status: perplexityHttpStatus(failure.code), headers: NO_STORE })
    }
    const data = (await response.json()) as { data?: { id?: unknown }[] }
    const models = (Array.isArray(data?.data) ? data.data : [])
      .map((m) => m?.id)
      .filter((id): id is string => typeof id === 'string')
      .slice(0, 300)
    return NextResponse.json({ models }, { headers: NO_STORE })
  } catch {
    return NextResponse.json({ error: 'Perplexity 모델 목록을 확인하지 못했습니다. 잠시 뒤 다시 시도해 주세요.', code: 'upstream' }, { status: 502, headers: NO_STORE })
  }
}
