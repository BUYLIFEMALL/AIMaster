import Link from "next/link";
import { requireProgramAccess } from "@/lib/access";
import { createClient } from "@/lib/supabase/server";
import { checkInboxQuery, INBOX_CONFIRM_NOTE, videoDisplay } from "@/lib/productVideo";
import { readProjectVideo } from "@/lib/productVideoStore";
import { AttachVideoButton } from "./AttachVideoButton";

export const dynamic = "force-dynamic";
export const fetchCache = "force-no-store";

// MOV-20261119-01 받는 화면(계약 A6 3-1): AI 쇼츠 원스톱 업로드 기록의 「🛍 상품 화면에 붙이기」 링크가 여는 확인 카드.
// 이 화면은 읽기만 한다(저장 0) — 저장은 카드의 「붙이기」 버튼이 부르는 서버 동작에서만, 처음부터 다시 검사한 뒤.
// 로그인이 풀려 있으면 requireProgramAccess → requireUser가 /login?redirect=<경로+쿼리>로 보내고 다시 이 카드로 돌아온다.
const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);

export default async function VideoInboxPage({ searchParams: searchParamsPromise }: { searchParams: Promise<{ item?: string | string[]; video?: string | string[] }> }) {
  const searchParams = await searchParamsPromise;
  const user = await requireProgramAccess();
  const q = checkInboxQuery(one(searchParams.item), one(searchParams.video));
  const ids = "error" in q ? null : q;
  const found = ids ? await readProjectVideo(await createClient(), user.id, ids.item, ids.video) : (q as { error: string });

  return (
    <div className="max-w-xl mx-auto px-4 sm:px-6 py-8 md:py-10">
      <Link href="/products" className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-500 hover:text-blue-600 transition-colors mb-6">
        <span>←</span>
        <span>상품 목록으로 돌아가기</span>
      </Link>

      <div className="text-center mb-6">
        <div className="inline-flex items-center justify-center h-14 w-14 rounded-2xl bg-blue-50 text-blue-600 text-3xl mb-3">🎬</div>
        <h1 className="text-2xl font-black text-slate-900 tracking-tight mb-2">쇼츠를 상품에 붙이기</h1>
        <p className="text-xs sm:text-sm text-slate-500 leading-relaxed">AI 쇼츠 원스톱에서 유튜브에 올린 쇼츠를 이 상품 화면에 기록으로 남깁니다.</p>
      </div>

      {"error" in found || !ids ? (
        <div className="rounded-2xl border border-rose-200 bg-rose-50 p-5 text-sm text-rose-700">
          <p className="font-bold">{"error" in found ? found.error : ""}</p>
          <p className="mt-2 text-xs text-rose-600">AI 쇼츠 원스톱에 같은 계정으로 로그인해 업로드 기록의 링크를 다시 눌러 주세요.</p>
        </div>
      ) : (
        <InboxCard item={ids.item} video={ids.video} found={found} />
      )}
    </div>
  );
}

function InboxCard({ item, video, found }: { item: string; video: string; found: Exclude<Awaited<ReturnType<typeof readProjectVideo>>, { error: string }> }) {
  const v = found.input;
  const shown = videoDisplay({ video_id: v.videoId, privacy: v.privacy, publish_at: v.publishAt });
  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm space-y-4">
      <p className="text-base font-black text-slate-900 leading-snug">
        이 영상을 「<span className="text-blue-600 break-all">{found.productLabel}</span>」에 붙일까요?
      </p>
      <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1.5 text-xs">
        <dt className="font-bold text-slate-500">영상 제목</dt>
        <dd className="text-slate-800 break-all">{v.title || "(제목 없음)"}</dd>
        <dt className="font-bold text-slate-500">공개 범위</dt>
        <dd className="text-slate-800">{shown.note}</dd>
        <dt className="font-bold text-slate-500">영상 번호</dt>
        <dd className="text-slate-800 font-mono">{v.videoId}</dd>
      </dl>
      <p className="rounded-lg bg-amber-50 px-3 py-2 text-[11px] font-semibold text-amber-800">{INBOX_CONFIRM_NOTE}</p>
      <AttachVideoButton item={item} video={video} />
    </div>
  );
}
