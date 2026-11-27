import { getPublishedDesign } from "@/lib/store";
import { PAGE_BANNER_LABEL, pageBannerFor, readList, type PageBannerKey } from "@/lib/builder/pages";

// 디자인 빌더 E7(2026-11-28) — 카테고리·상세 밖 화면의 맨 위 배너 한 장. 게시본만 읽고, 그림이 없으면 아무것도 그리지 않는다(빈 칸 0)
// 저장: DB 0080 mall_builder_design kind list 문서의 page_banners(새 표·새 종류 없음). 그림은 0073 design_refs가 「쓰는 사진」으로 본다
export default async function PageBanner({ storeId, page, className = "mb-6" }: { storeId: string; page: PageBannerKey; className?: string }) {
  const b = pageBannerFor(readList((await getPublishedDesign(storeId)).list), page);
  if (!b) return null;
  // eslint-disable-next-line @next/next/no-img-element
  const img = <img src={b.image} alt={`${PAGE_BANNER_LABEL[page]} 안내`} loading="lazy" className="block h-auto w-full" />;
  return (
    <div className={`overflow-hidden rounded-2xl border border-slate-200/80 ${className}`} data-page-banner={page}>
      {b.link ? (
        <a href={b.link} {...(b.link.startsWith("https://") ? { target: "_blank", rel: "noopener noreferrer" } : {})}>{img}</a>
      ) : (
        img
      )}
    </div>
  );
}
