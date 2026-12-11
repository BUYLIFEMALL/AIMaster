// 2026-12-10 (tistory IMPROVEMENTS 130): 확장 ping 응답을 화면 상태 하나로 정리한다. 설정 화면과 사이드바 배지가 함께 쓴다.
// 기존 신호는 ping 하나뿐이다(web-bridge.js → { ok, version }). 응답이 없을 때는 미설치·꺼짐·이 주소에서 브리지가 안 붙음을
// 서로 구분할 수 없고, ping에는 토큰(계정 연동) 정보가 없으므로 「미설치」나 「계정 미연동」으로 단정하지 않는다.
export type ExtensionPing = { ok?: boolean; version?: unknown } | null | undefined

export type ExtensionState =
  | 'no-response' // 응답 확인 안 됨
  | 'unknown-version' // 응답 있음 · 버전을 비교할 수 없음(빈 값·알 수 없는 형식)
  | 'latest' // 응답 있음 · 웹 기준과 같은 판
  | 'newer' // 응답 있음 · 웹 기준보다 새 판
  | 'update' // 응답 있음 · 웹 기준보다 낮은 판

export type ExtensionStatus = { state: ExtensionState; installed: string | null }

// "v2.04" · "2.04" · "v2.4.0" 같은 형식만 숫자 배열로 읽는다. 그 밖의 형식은 null(비교하지 않음).
export function parseExtensionVersion(value: unknown): number[] | null {
  if (typeof value !== 'string') return null
  const match = /^v?(\d+)\.(\d+)(?:\.(\d+))?$/i.exec(value.trim())
  if (!match) return null
  return [Number(match[1]), Number(match[2]), Number(match[3] ?? 0)]
}

// a < b → 음수, 같음 → 0, a > b → 양수. 비교할 수 없으면 null.
export function compareExtensionVersions(a: unknown, b: unknown): number | null {
  const left = parseExtensionVersion(a)
  const right = parseExtensionVersion(b)
  if (!left || !right) return null
  for (let i = 0; i < 3; i += 1) if (left[i] !== right[i]) return left[i] - right[i]
  return 0
}

export function extensionStatus(ping: ExtensionPing, webVersion: string): ExtensionStatus {
  if (!ping || ping.ok !== true) return { state: 'no-response', installed: null }
  const installed = typeof ping.version === 'string' && ping.version.trim() ? ping.version.trim() : null
  const order = compareExtensionVersions(installed, webVersion)
  if (installed === null || order === null) return { state: 'unknown-version', installed }
  if (order < 0) return { state: 'update', installed }
  return { state: order === 0 ? 'latest' : 'newer', installed }
}
