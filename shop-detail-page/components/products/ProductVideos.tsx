import { createClient } from "@/lib/supabase/server";
import { PRODUCT_VIDEOS_NOTE, videoDisplay } from "@/lib/productVideo";
import { listProductVideos } from "@/lib/productVideoStore";

// 상품에 붙은 쇼츠 기록(계약 A6 3-6) — 본인 상품 화면에서만. 붙은 것이 없거나 표가 아직 없는 DB면 아무것도 그리지 않는다.
// 예약 시각 전에는 링크를 숨기고 「공개 예정」 글만. 내보내기(HTML·ZIP·긴 PNG)·복사·마켓 등록에는 쓰지 않는다.
export async function ProductVideos({ productId, userId }: { productId: string; userId: string }) {
  const rows = await listProductVideos(await createClient(), userId, productId);
  if (!rows.length) return null;
  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
      <h2 className="text-sm font-black text-slate-900 mb-1">🎬 붙인 쇼츠 {rows.length}개</h2>
      <p className="text-[11px] text-slate-500 mb-3 leading-relaxed">{PRODUCT_VIDEOS_NOTE}</p>
      <ul className="divide-y divide-slate-100">
        {rows.map((r) => {
          const d = videoDisplay(r);
          return (
            <li key={r.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 py-2 text-xs">
              <span className="min-w-0 flex-1 break-all font-semibold text-slate-800">{r.title || r.video_id}</span>
              <span className="shrink-0 text-slate-500">{d.note}</span>
              {d.url && (
                <a href={d.url} target="_blank" rel="noopener noreferrer" className="shrink-0 font-bold text-blue-600 hover:underline">유튜브 ↗</a>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}
