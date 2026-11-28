"use client";

// 디자인 빌더 E12 — 템플릿 갤러리 「본사 추천」 칸(격리 후보). 아직 templates/page.tsx에 연결하지 않는다
// 연결은 E8·5차(template-gallery.tsx) 담당과 접합 순서 합의 뒤(Master msg_8e37fd81851c). 그때 page.tsx에서
//   const hq = mergeGalleryCards([], await getPublishedHqRows())  →  <HqRecommended slug=… cards={hq} industries=… />
// 본사 카드가 없으면 아무것도 그리지 않는다(기존 갤러리 화면 그대로). 고르면 편집기가 저장 없이 연다(?template=hq-<key>)
import { useMemo, useState } from "react";
import { filterByIndustry, type GalleryCard } from "@/lib/builder/hq-gallery";

type Props = { slug: string; cards: GalleryCard[]; industries: { id: string; label: string }[]; colors: { id: string; name: string }[] };

export function hqTemplateHref(slug: string, card: Pick<GalleryCard, "id" | "colorPicker" | "defaultColor">, colorId?: string) {
  const color = card.colorPicker ? colorId || card.defaultColor : "";
  return `/s/${slug}/admin/design?template=${encodeURIComponent(card.id)}${color ? `&color=${encodeURIComponent(color)}` : ""}`;
}

export default function HqRecommended({ slug, cards, industries, colors }: Props) {
  const [industry, setIndustry] = useState("");
  const shown = useMemo(() => filterByIndustry(cards.filter((c) => c.hq), industry), [cards, industry]);
  if (!cards.some((c) => c.hq)) return null;
  return (
    <section className="mt-6" aria-labelledby="hq-recommended" data-hq-recommended>
      <div className="flex flex-wrap items-center gap-2">
        <h2 id="hq-recommended" className="text-base font-bold text-gray-900">🏢 본사 추천 템플릿</h2>
        <div role="group" aria-label="업종으로 거르기" className="flex flex-wrap gap-1 text-xs">
          {[{ id: "", label: "전체" }, ...industries].map((i) => (
            <button key={i.id || "all"} type="button" aria-pressed={industry === i.id} onClick={() => setIndustry(i.id)} className={`min-h-9 rounded border px-3 ${industry === i.id ? "bg-gray-900 text-white" : "bg-white"}`}>
              {i.label}
            </button>
          ))}
        </div>
      </div>
      <p className="mt-1 text-xs text-gray-600">본사가 만든 템플릿입니다. 그림·상품은 비어 있으니 열고 나서 내 몰 그림과 상품으로 채워 주세요. <b>저장하기 전에는 유저 화면이 바뀌지 않습니다.</b></p>
      {shown.length === 0 ? (
        <p className="mt-3 rounded border border-dashed p-6 text-center text-sm text-gray-500">이 업종의 본사 추천 템플릿이 없습니다.</p>
      ) : (
        <ul className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {shown.map((c) => (
            <li key={c.id} className="rounded-lg border bg-white p-3" data-hq-card={c.id}>
              <div className="flex items-center gap-2">
                <span className="rounded border border-violet-300 bg-violet-50 px-2 py-0.5 text-xs font-semibold text-violet-900">본사 추천</span>
                <b className="text-sm">{c.name}</b>
              </div>
              {c.description && <p className="mt-1 text-xs text-gray-600">{c.description}</p>}
              <p className="mt-1 text-xs text-gray-500">
                모양: 모서리 {c.shape.radius} · 단추 {c.shape.button} · 사진 {c.shape.image_ratio}{c.shape.mode === "dark" ? " · 어두운 테마" : ""}
                {!c.colorPicker && " · 원본 색 그대로"}
                {c.colorPicker && c.defaultColor && ` · 기본 색 ${colors.find((x) => x.id === c.defaultColor)?.name ?? c.defaultColor}`}
              </p>
              <a href={hqTemplateHref(slug, c)} className="mt-2 inline-flex min-h-10 items-center rounded bg-gray-900 px-3 text-sm text-white">
                내 상품으로 미리보기
              </a>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
