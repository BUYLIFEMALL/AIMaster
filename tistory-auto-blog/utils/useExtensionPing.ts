'use client'

// 2026-12-10 (IMPROVEMENTS 130 r2, 검수 QA-TISTORY-130-20261210): 설정 화면과 사이드바 배지가 함께 쓰는 확장 ping 훅.
// - 조회마다 번호를 매기고 「가장 최근 조회」의 결과만 상태에 넣는다. 먼저 보낸 조회의 늦은 응답·시간 초과는 버린다.
// - 처음 그릴 때와 탭으로 돌아올 때(visibilitychange → visible) 같은 규칙으로 다시 묻는다.
// - 화면이 사라지면 번호를 올려 남은 조회 결과를 버린다.
import { useCallback, useEffect, useRef, useState } from 'react'
import { askExtension } from './extensionBridge'
import type { ExtensionPing } from './extensionStatus'

export const EXTENSION_PING_TIMEOUT_MS = 1500

export function useExtensionPing() {
  const [ping, setPing] = useState<ExtensionPing>(null)
  const [checking, setChecking] = useState(true)
  const latest = useRef(0)

  const check = useCallback(async () => {
    const id = ++latest.current
    setChecking(true)
    const result = await askExtension<{ ok?: boolean; version?: unknown }>('ping', EXTENSION_PING_TIMEOUT_MS)
    if (id !== latest.current) return
    setPing(result)
    setChecking(false)
  }, [])

  useEffect(() => {
    const onVisible = () => { if (document.visibilityState === 'visible') void check() }
    const timer = window.setTimeout(() => { void check() }, 0)
    document.addEventListener('visibilitychange', onVisible)
    return () => {
      window.clearTimeout(timer)
      document.removeEventListener('visibilitychange', onVisible)
      latest.current += 1
    }
  }, [check])

  return { ping, checking, check }
}
