import Link from "next/link";
import { getCategoryRows, getHomeForEdit, getStaffStore, getStoreProducts } from "@/lib/store";
import { getDesignForEdit } from "@/lib/builder/design-store";
import { buildCategoryTree, flattenTree } from "@/lib/categories";
import { readTheme } from "@/lib/theme";
import { readFooter, readHeader, readPopup } from "@/lib/builder/frame";
import { readDetail, readList } from "@/lib/builder/pages";
import { LAYOUTS, applyTemplate, findColor, findLayout } from "@/lib/builder/templates";
import { parseTemplateParam } from "@/lib/builder/hq-gallery";
import { HQ_OPEN_MESSAGE, openHqTemplate, type HqOpenResult } from "@/lib/builder/hq-open";
import { createClient } from "@/lib/supabase/server";
import { designPolicy } from "@/lib/builder/policy";
import { latestStamp } from "@/lib/builder/history";
import { readBusinessInfo } from "@/lib/businessInfo";
import { NoPermission } from "../admin-shell";
import DesignEditor from "./design-editor";

export const dynamic = "force-dynamic";
export const fetchCache = "force-no-store";

// 디자인 빌더 D2 — 끌어 놓는 첫 화면 편집기(Puck). 저장 모양·검사·저장 함수는 기존 첫 화면 편집(F18)과 같다
// 초안 저장은 나만 보이고, 「유저 화면에 게시」를 눌러야 유저에게 보인다
export default async function AdminDesignPage({ params, searchParams }: { params: Promise<{ store: string }>; searchParams: Promise<{ template?: string; color?: string; restored?: string; block?: string }> }) {
  const { store: slug } = await params;
  const { template, color, restored, block } = await searchParams;
  const { store, staff } = await getStaffStore(slug, `/s/${slug}/admin/design`);
  if (!staff) return <NoPermission />;
  const [home, rows, products, design] = await Promise.all([getHomeForEdit(store.id), getCategoryRows(store.id), getStoreProducts(store.id), getDesignForEdit(store.id)]);
  // 테마: 초안이 있으면 초안, 없으면 게시본, 둘 다 없으면 기본(지금 106 스타일)
  const theme = design.theme;
  const initialTheme = readTheme(theme?.draft ?? theme?.published ?? null);
  const policy = designPolicy(store);
  const pick = (k: "header" | "footer" | "popup" | "list" | "detail") => design[k]?.draft ?? design[k]?.published ?? null;
  const initialFrame = { header: readHeader(pick("header")), footer: readFooter(pick("footer")), popup: readPopup(pick("popup")), list: readList(pick("list")), detail: readDetail(pick("detail")) };
  // E12 본사 템플릿(?template=hq-<key>): 직원 확인 뒤 공개 목록을 한 번만 읽어 그 key의 공개판을 「저장 없이」 연다.
  // 못 읽거나(0083 없음·오류) 없거나(철회·공개 전) 틀리면 안내 한 줄만 띄우고 지금 디자인을 그대로 연다. 계좌 표시는 이 몰의 현재 바닥글 값
  const hqParam = parseTemplateParam(template);
  let hq: HqOpenResult | null = null;
  if (hqParam?.kind === "hq") {
    let raw: unknown = null;
    try {
      const { data, error } = await (await createClient()).rpc("mall_builder_hq_templates_published");
      raw = error ? null : data;
    } catch {
      raw = null;
    }
    hq = openHqTemplate(raw, hqParam.key, color, { now: Date.now(), storeName: store.name, storeSlug: store.slug, showBank: initialFrame.footer.show_bank }, LAYOUTS.map((l) => l.id));
  }
  // D5 템플릿 미리보기: 주소에 템플릿이 있으면 그 템플릿으로 「저장 없이」 연다(초안 저장·게시해야 반영). hq- 주소는 위 본사 분기만
  const tpl = hq ? (hq.ok ? hq.design : null) : template ? applyTemplate(template, color, { now: Date.now(), storeName: store.name }) : null;
  const tplName = hq?.ok ? `${hq.name} · 본사 추천 · ${hq.colorName || "기본 색"}` : tpl ? `${findLayout(template!)!.name} · ${(color && findColor(color)?.name) || "기본 색"}` : "";
  const anyPublished = home.published || theme?.published || design.header?.published || design.footer?.published || design.popup?.published || design.list?.published || design.detail?.published;
  const publishedState = anyPublished
    ? JSON.stringify({ blocks: home.published?.blocks ?? [], theme: readTheme(theme?.published ?? null), header: readHeader(design.header?.published ?? null), footer: readFooter(design.footer?.published ?? null), popup: readPopup(design.popup?.published ?? null), list: readList(design.list?.published ?? null), detail: readDetail(design.detail?.published ?? null) })
    : null;
  // 미리보기 틀용 — 유저 메뉴에 보이는 카테고리(최상위)·사업자 정보
  const topCats = buildCategoryTree(rows, false).map((c) => ({ id: c.id, name: c.name }));
  const categories = flattenTree(buildCategoryTree(rows, true)).map((c) => ({ id: c.id, name: `${"　".repeat(c.depth - 1)}${c.name}${c.is_visible ? "" : " (숨김)"}` }));
  const pickable = products.filter((p) => p.status === "on_sale" || p.status === "sold_out").map((p) => ({ id: p.id, name: p.name }));

  return (
    // 편집 칸이 넓어야 하므로 관리 메뉴 없이 화면 전체를 쓴다(맨 위 줄에 돌아가기)
    <div className="flex h-screen flex-col bg-gray-100 px-3 py-2" data-design-page>
      <div className="mb-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-gray-600">
        <Link href={`/s/${store.slug}/admin`} className="font-semibold text-gray-800 hover:underline">
          ← {store.name} 관리 화면
        </Link>
        <span>왼쪽에서 블록을 끌어 놓고, 가운데에서 블록을 눌러 오른쪽에서 고칩니다. <b>초안 저장</b>은 나만 보이고, <b>유저 화면에 게시</b>를 눌러야 유저에게 보입니다.</span>
        <Link href={`/s/${store.slug}`} target="_blank" className="underline">유저 화면 열기 ↗</Link>
        <Link href={`/s/${store.slug}/admin/design/templates`} className="font-semibold text-violet-700 underline">🎨 템플릿 고르기</Link>
        <Link href={`/s/${store.slug}/admin/design/history`} className="underline">🕘 게시 기록</Link>
        <Link href={`/s/${store.slug}/admin/home`} className="underline">간단 편집(예전 화면)</Link>
      </div>
      {restored && !tpl && (
        <p className="mb-2 rounded bg-amber-50 px-3 py-2 text-xs text-amber-800" data-restored>
          예전 게시 판을 <b>초안</b>으로 되돌렸습니다. 유저 화면은 아직 그대로입니다 — 확인하고 <b>유저 화면에 게시</b>를 눌러야 바뀝니다.
        </p>
      )}
      {hq && !hq.ok && (
        <p className="mb-2 rounded bg-amber-50 px-3 py-2 text-xs text-amber-800" data-hq-open-failed={hq.reason}>
          {HQ_OPEN_MESSAGE[hq.reason]}{" "}
          <Link href={`/s/${store.slug}/admin/design/templates`} className="underline">템플릿 고르기로</Link>
        </p>
      )}
      {tpl && (
        <p className="mb-2 rounded bg-violet-50 px-3 py-2 text-xs text-violet-800" data-template-preview>
          템플릿 미리보기 중: <b>{tplName}</b> — 아직 저장되지 않았습니다. 마음에 들면 <b>초안 저장</b>(나만 보임) 또는 <b>유저 화면에 게시</b>를 누르세요. 그대로 나가면 지금 디자인이 유지됩니다.{" "}
          <Link href={`/s/${store.slug}/admin/design`} className="underline">미리보기 취소</Link>
        </p>
      )}
      {policy.notes.map((n) => (
        <p key={n} className="mb-2 rounded bg-amber-50 px-3 py-2 text-xs text-amber-800" data-design-policy>{n}</p>
      ))}
      <DesignEditor
        key={tpl ? `tpl-${template}-${color ?? ""}` : "draft"}
        slug={store.slug}
        storeId={store.id}
        categories={categories}
        products={pickable}
        initial={tpl ? tpl.home : home.draft}
        initialTheme={tpl ? tpl.theme : initialTheme}
        initialFrame={tpl ? { header: tpl.header, footer: tpl.footer, popup: tpl.popup, list: tpl.list, detail: tpl.detail } : initialFrame}
        footerBankLocked={!policy.footerBank}
        previewing={!!tpl}
        storeName={store.name}
        topCategories={topCats}
        businessInfo={readBusinessInfo(store.business_info)}
        publishedState={publishedState}
        draftAt={home.draftAt}
        focusBlock={tpl ? undefined : block}
        baseAt={latestStamp([home.draftAt, ...Object.values(design).map((p) => p?.draftAt)])}
        publishedAt={home.publishedAt}
      />
    </div>
  );
}
