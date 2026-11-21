// 2026-11-21 (CC-BLOG-01, Master msg_0e912ac14d8f): 글 본문 안 이미지 중 불러와지지 않은 것을 알려 준다.
// 30일 보관 정리로 이미지 파일이 글보다 먼저 지워진 경우 회원에게 안내하기 위한 화면 전용 기능이다(tistory-auto-blog 090b4650b와 같은 방식).
// 본문 HTML·이미지 요소는 바꾸지 않고(재시도·삭제·대체 이미지 없음), 실패한 이미지의 수와 대체 설명(alt)만 알린다.
// 본문은 dangerouslySetInnerHTML로 그려져 React 이벤트를 붙일 수 없으므로, 감싸는 칸에서 error를 캡처 단계로 받는다(error는 위로 전파되지 않음).

import { useEffect, useState } from 'react'

type WatchedImage = { tagName?: string; complete?: boolean; naturalWidth?: number; getAttribute?: (name: string) => string | null }
type WatchedContainer = {
  addEventListener: (type: 'error', listener: (event: { target: unknown }) => void, capture: boolean) => void
  removeEventListener: (type: 'error', listener: (event: { target: unknown }) => void, capture: boolean) => void
  querySelectorAll: (selector: 'img') => ArrayLike<WatchedImage>
}

const isImage = (node: unknown): node is WatchedImage =>
  Boolean(node) && String((node as WatchedImage).tagName ?? '').toUpperCase() === 'IMG'

const hasSource = (img: WatchedImage) => Boolean(img.getAttribute?.('src')?.trim())
const altOf = (img: WatchedImage) => img.getAttribute?.('alt')?.trim() || '설명 없는 이미지'

/**
 * 본문 칸의 이미지 중 불러오지 못한 것들의 대체 설명 목록을 onChange로 알린다(목록 길이 = 실패 개수).
 * 시작할 때 이미 실패한 이미지(감시 전에 끝난 경우)도 포함하며, 시작 직후 현재 목록(빈 목록 포함)을 한 번 알린다.
 * 돌려주는 함수를 부르면 감시를 멈춘다.
 */
export function watchBrokenImages(container: WatchedContainer, onChange: (alts: string[]) => void): () => void {
  const broken = new Map<WatchedImage, string>()
  for (const img of Array.from(container.querySelectorAll('img'))) {
    if (hasSource(img) && img.complete === true && img.naturalWidth === 0) broken.set(img, altOf(img))
  }
  const listener = (event: { target: unknown }) => {
    const target = event.target
    if (!isImage(target) || !hasSource(target) || broken.has(target)) return
    broken.set(target, altOf(target))
    onChange([...broken.values()])
  }
  container.addEventListener('error', listener, true)
  onChange([...broken.values()])
  return () => container.removeEventListener('error', listener, true)
}

export const brokenImageNotice = (count: number) =>
  `본문 이미지 ${count}개를 불러오지 못했습니다. 만든 지 30일이 지난 이미지는 보관 기간이 끝나 자동으로 삭제되므로, 그 때문일 수 있습니다.`

/**
 * 2026-11-22 (CC-BLOG-01, BLOG-AUTO-IMAGE-MISSING-NOTICE-RERENDER-FIX): 글 상세 화면용 훅.
 * 본문 칸을 콜백 ref로 state에 받아, 칸이 새로 생기거나(같은 HTML 재조회로 로딩 화면 뒤 다시 그려짐) HTML이 바뀔 때마다
 * 이전 감시를 멈추고 안내를 비운 뒤 새 칸에 다시 붙인다. 칸이 사라지면 감시를 멈추고 안내도 비운다.
 * html은 바뀔 때만 다시 붙이도록 의존값으로만 쓰며, 본문 HTML·이미지 요소는 건드리지 않는다.
 */
export function useBrokenImageWatch(html: string): { ref: (el: HTMLElement | null) => void; alts: string[] } {
  const [container, setContainer] = useState<HTMLElement | null>(null)
  const [alts, setAlts] = useState<string[]>([])
  useEffect(() => {
    if (!container) return // 칸이 사라질 때 안내는 이전 감시의 정리 단계가 이미 비웠다.
    const stop = watchBrokenImages(container, setAlts)
    return () => {
      stop()
      setAlts(prev => (prev.length ? [] : prev))
    }
  }, [container, html])
  return { ref: setContainer, alts }
}
