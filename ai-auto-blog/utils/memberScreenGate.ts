// 2026-11-26 (CC-BLOG-01, Master msg_0250056eceab): 열려 있는 화면의 「주인 회원」을 추적한다.
// - first: 처음 로그인 확인 / keep: 같은 회원(토큰 갱신 등) — 화면·초안 유지
// - switch: 실제로 다른 회원 / logout: 사용자 없음 — 화면 초기화
// 비동기 작업은 시작할 때 ticket()을 받아 두고, 끝났을 때 isCurrent(ticket)가 참일 때만 화면에 반영한다
// (늦게 끝난 이전 회원 응답이 새 회원 화면에 들어가지 않게). 실행 시점 import 없음.

export type MemberAuthDecision = 'first' | 'keep' | 'switch' | 'logout'
export interface MemberTicket { gen: number; owner: string }

export function createMemberScreenGate() {
  let owner: string | null = null
  let generation = 0
  return {
    owner: () => owner,
    onAuthChange(_event: string, userId: string | null | undefined): MemberAuthDecision {
      const id = typeof userId === 'string' && userId ? userId : null
      if (!id) {
        if (owner === null) return 'keep'
        owner = null
        generation += 1
        return 'logout'
      }
      if (owner === null) {
        owner = id
        generation += 1
        return 'first'
      }
      if (owner === id) return 'keep'
      owner = id
      generation += 1
      return 'switch'
    },
    ticket(): MemberTicket | null {
      return owner ? { gen: generation, owner } : null
    },
    isCurrent(t: MemberTicket | null | undefined): boolean {
      return !!t && t.gen === generation && t.owner === owner
    },
  }
}

export type MemberScreenGate = ReturnType<typeof createMemberScreenGate>
