// 스튜디오 결과 → 「🧽 무료 지우기」 화면으로 넘기는 주소(/erase?src=) — 받을지 판정(순수 함수, 시험 대상)
// 같은 프로그램 안이라 창끼리 메시지(nukki-handoff) 대신 주소로 넘긴다. 우리 Supabase 저장소의 https 주소만 받는다.

const STORAGE_PATH = "/storage/v1/object/";

function allowed(raw: string, supabaseUrl: string | undefined): boolean {
  if (!raw || !supabaseUrl) return false;
  try {
    const u = new URL(raw), base = new URL(supabaseUrl);
    return u.protocol === "https:" && u.host === base.host && u.pathname.startsWith(STORAGE_PATH);
  } catch {
    return false;
  }
}

/** 지우기 화면 주소 뒤 `?…`에서 받을 사진 주소를 꺼낸다(받을 수 없으면 null) */
export function eraseSrcFrom(search: string, supabaseUrl: string | undefined): string | null {
  const src = new URLSearchParams(search).get("src") ?? "";
  return allowed(src, supabaseUrl) ? src : null;
}

/** 결과 카드의 「🧽 무료 지우기로」 링크(받을 수 없는 주소면 null — 단추를 숨김) */
export function eraseLinkFor(url: string, supabaseUrl: string | undefined): string | null {
  return allowed(url, supabaseUrl) ? `/erase?src=${encodeURIComponent(url)}` : null;
}
