// 엔진 설치 파일 주소 고르기 — 엔진은 AI 무료음악 자동화와 같은 프로그램이고, 설치 파일과 최신 버전 정보(engine-latest.json)는
// 그 사이트의 /downloads/에 로그인 없이 공개돼 있다. 그 사이트의 /engine 화면은 무료음악 로그인·권한이 있어야 열리므로,
// 무료 이미지 회원은 이 함수로 고른 설치 파일 주소로 바로 받는다.

export const ENGINE_SITE = "https://free-music-studio.buylife.xyz";
export const ENGINE_MANIFEST_URL = `${ENGINE_SITE}/downloads/engine-latest.json`;
/** 최신 버전 정보를 못 읽었을 때 보낼 곳(무료음악 엔진 안내 화면) */
export const ENGINE_FALLBACK_URL = `${ENGINE_SITE}/engine`;

/** 화면에 보일 최신 엔진 정보 */
export type LatestEngine = { version: string; sizeMb: number | null; sha256: string | null; releasedAt: string | null };

/** engine-latest.json → 화면에 보일 최신 정보(설치 파일 주소가 올바를 때만). 모양이 다르면 null */
export function parseLatest(manifest: unknown): LatestEngine | null {
  if (!engineInstallerUrl(manifest)) return null;
  const m = manifest as { version: string; sizeMb?: unknown; sha256?: unknown; releasedAt?: unknown };
  return {
    version: m.version,
    sizeMb: typeof m.sizeMb === "number" && m.sizeMb > 0 ? m.sizeMb : null,
    sha256: typeof m.sha256 === "string" && /^[0-9a-f]{64}$/.test(m.sha256) ? m.sha256 : null,
    releasedAt: typeof m.releasedAt === "string" && /^\d{4}-\d{2}-\d{2}$/.test(m.releasedAt) ? m.releasedAt : null,
  };
}

/** 이 사이트의 /api/engine-latest에서 최신 정보를 읽는다(화면은 fetch를 직접 쓰지 않는다). 못 읽으면 null */
export async function loadLatestEngine(): Promise<LatestEngine | null> {
  try {
    const res = await fetch("/api/engine-latest", { cache: "no-store" });
    if (!res.ok) return null;
    const j = (await res.json()) as { latest?: unknown };
    return j && typeof j === "object" && j.latest && typeof j.latest === "object" ? (j.latest as LatestEngine) : null;
  } catch {
    return null;
  }
}

/** a가 b보다 새 버전인가(0.8.6 > 0.8.5) — 출처: free-music-studio/src/components/engine/useLatestEngine.ts newerThan */
export function newerThan(a: string, b: string): boolean {
  const pa = a.split(".").map(Number), pb = b.split(".").map(Number);
  for (let i = 0; i < 3; i++) if ((pa[i] || 0) !== (pb[i] || 0)) return (pa[i] || 0) > (pb[i] || 0);
  return false;
}

/** engine-latest.json → 설치 파일 절대 주소. 모양이 다르면 null(같은 사이트 /downloads/ 아래 .exe만 받는다) */
export function engineInstallerUrl(manifest: unknown): string | null {
  if (!manifest || typeof manifest !== "object") return null;
  const { version, url } = manifest as { version?: unknown; url?: unknown };
  if (typeof version !== "string" || !/^\d+\.\d+\.\d+$/.test(version)) return null;
  if (typeof url !== "string" || !/^\/downloads\/[A-Za-z0-9._-]+\.exe$/.test(url)) return null;
  return `${ENGINE_SITE}${url}`;
}
