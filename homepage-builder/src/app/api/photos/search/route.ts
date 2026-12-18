import { NextResponse } from "next/server";
import { checkProgramAccessApi } from "@/lib/access";
import { getUserKey } from "@/lib/keys";

export const dynamic = "force-dynamic";
export const fetchCache = "force-no-store";
type Hit = { thumb: string; full: string; credit: string };

/** 회원 본인 Unsplash·Pexels·Pixabay 키로 무료 사진을 찾는다(키 없으면 등록 안내). */
export async function GET(req: Request) {
  const a = await checkProgramAccessApi();
  if (!a.allowed) return NextResponse.json({ error: a.error }, { status: a.status });
  const sp = new URL(req.url).searchParams;
  const provider = sp.get("provider") === "pexels" ? "pexels" : sp.get("provider") === "pixabay" ? "pixabay" : "unsplash";
  const q = (sp.get("q") ?? "").trim().slice(0, 80);
  if (!q) return NextResponse.json({ error: "찾을 낱말을 적어 주세요." }, { status: 400 });
  const key = await getUserKey(a.user.id, provider);
  if (!key) return NextResponse.json({ error: `${provider} 키가 없습니다. 「API키등록·플랫폼연동」에서 본인 키를 등록해 주세요.`, needKey: provider }, { status: 400 });
  const e = encodeURIComponent(q);
  try {
    let hits: Hit[] = [];
    if (provider === "unsplash") {
      const d = await get(`https://api.unsplash.com/search/photos?query=${e}&per_page=18`, { Authorization: `Client-ID ${key}` }) as { results?: { urls?: { small?: string; regular?: string }; user?: { name?: string } }[] };
      hits = (d.results ?? []).filter((r) => r.urls?.regular).map((r) => ({ thumb: r.urls!.small ?? r.urls!.regular!, full: r.urls!.regular!, credit: `Unsplash · ${r.user?.name ?? ""}` }));
    } else if (provider === "pexels") {
      const d = await get(`https://api.pexels.com/v1/search?query=${e}&per_page=18`, { Authorization: key }) as { photos?: { src?: { medium?: string; large2x?: string }; photographer?: string }[] };
      hits = (d.photos ?? []).filter((p) => p.src?.large2x).map((p) => ({ thumb: p.src!.medium ?? p.src!.large2x!, full: p.src!.large2x!, credit: `Pexels · ${p.photographer ?? ""}` }));
    } else {
      const d = await get(`https://pixabay.com/api/?key=${encodeURIComponent(key)}&q=${e}&image_type=photo&per_page=18&safesearch=true`) as { hits?: { webformatURL?: string; largeImageURL?: string; user?: string }[] };
      hits = (d.hits ?? []).filter((h) => h.largeImageURL).map((h) => ({ thumb: h.webformatURL ?? h.largeImageURL!, full: h.largeImageURL!, credit: `Pixabay · ${h.user ?? ""}` }));
    }
    return NextResponse.json({ provider, hits });
  } catch (err) {
    const m = (err as Error).message;
    return NextResponse.json({ error: m === "invalid-key" ? "사진 키가 올바르지 않습니다. 본인 키를 확인해 주세요." : m === "rate" ? "사진 검색 한도에 걸렸습니다. 잠시 뒤 다시 시도해 주세요." : "사진을 찾지 못했습니다." }, { status: 502 });
  }
}

async function get(url: string, headers: Record<string, string> = {}) {
  const r = await fetch(url, { headers, cache: "no-store", signal: AbortSignal.timeout(10_000) });
  if (r.status === 401 || r.status === 403) throw new Error("invalid-key");
  if (r.status === 429) throw new Error("rate");
  if (!r.ok) throw new Error(`http-${r.status}`);
  return r.json();
}
