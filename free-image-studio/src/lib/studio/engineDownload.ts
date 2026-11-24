// 엔진 설치 파일 주소 고르기 — 엔진은 AI 무료음악 자동화와 같은 프로그램이고, 설치 파일과 최신 버전 정보(engine-latest.json)는
// 그 사이트의 /downloads/에 로그인 없이 공개돼 있다. 그 사이트의 /engine 화면은 무료음악 로그인·권한이 있어야 열리므로,
// 무료 이미지 회원은 이 함수로 고른 설치 파일 주소로 바로 받는다.

export const ENGINE_SITE = "https://free-music-studio.buylife.xyz";
export const ENGINE_MANIFEST_URL = `${ENGINE_SITE}/downloads/engine-latest.json`;
/** 최신 버전 정보를 못 읽었을 때 보낼 곳(무료음악 엔진 안내 화면) */
export const ENGINE_FALLBACK_URL = `${ENGINE_SITE}/engine`;

/** engine-latest.json → 설치 파일 절대 주소. 모양이 다르면 null(같은 사이트 /downloads/ 아래 .exe만 받는다) */
export function engineInstallerUrl(manifest: unknown): string | null {
  if (!manifest || typeof manifest !== "object") return null;
  const { version, url } = manifest as { version?: unknown; url?: unknown };
  if (typeof version !== "string" || !/^\d+\.\d+\.\d+$/.test(version)) return null;
  if (typeof url !== "string" || !/^\/downloads\/[A-Za-z0-9._-]+\.exe$/.test(url)) return null;
  return `${ENGINE_SITE}${url}`;
}
