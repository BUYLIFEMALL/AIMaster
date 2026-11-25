// 영상 합치기 이용권 안내(2026-11-25, Master msg_ee02fd6dbe84 A안, CC-MOVIE-01).
// /edit?asset= 로 들어왔는데 이용권만 없는 회원이 보는 고정 안내. 권한 게이트((dashboard)) 밖이며 로그인만 확인한다.
// 자산 번호·회원 정보·돌아갈 주소를 받지 않고, 자산 API를 부르지 않는다. 다운로드 완료를 단정하지 않는다.
import { requireUser } from "@/lib/access";
import { VIDEO_STUDIO_PRODUCT_URL } from "@/lib/edit/mergeAccessNotice";
import { CloseTabButton } from "./CloseTabButton";

export const dynamic = "force-dynamic";
export const fetchCache = "force-no-store";

export default async function MergeAccessPage() {
  await requireUser();

  return (
    <main className="flex min-h-screen items-center justify-center bg-[#0b0d1b] px-4 py-12 text-slate-100">
      <section data-merge-access className="w-full max-w-lg space-y-5 rounded-2xl border border-sky-500/30 bg-slate-900/80 p-6 shadow-xl">
        <h1 className="text-lg font-bold text-white">🎬 영상 합치기는 AI 영상 스튜디오 이용권이 있어야 쓸 수 있습니다.</h1>
        <p className="text-sm leading-relaxed text-slate-300">
          지금 로그인한 계정에는 AI 영상 스튜디오 이용권이 없어 영상 합치기 화면을 열지 못했습니다.
          이용권은 로그인한 계정 기준으로 확인합니다.
        </p>
        <div className="space-y-2 rounded-xl border border-slate-700 bg-slate-950/60 p-4 text-sm leading-relaxed text-slate-300">
          <p className="font-semibold text-slate-100">영상은 이렇게 이어서 쓸 수 있습니다</p>
          <ol className="list-decimal space-y-1 pl-5">
            <li>원래 AI 인플루언서 탭으로 돌아가 「MP4 내려받기」로 영상 파일을 받아 둡니다(이미 받았다면 그 파일을 쓰면 됩니다).</li>
            <li>이용권을 받은 뒤 AI 영상 스튜디오 「영상 합치기」에서 「영상 넣기」로 받은 파일을 넣습니다.</li>
            <li>배경음악·내레이션을 붙여 완성합니다.</li>
          </ol>
          <p className="text-xs text-slate-400">이용권이 없어도 원래 화면에서 유튜브 쇼츠·인스타 릴스로 바로 올릴 수 있습니다.</p>
        </div>
        <div className="flex flex-col gap-2 sm:flex-row">
          <a
            href={VIDEO_STUDIO_PRODUCT_URL}
            className="flex-1 rounded-lg bg-sky-600 px-4 py-2.5 text-center text-sm font-semibold text-white hover:bg-sky-500"
          >
            이용권 알아보기
          </a>
          <CloseTabButton />
        </div>
      </section>
    </main>
  );
}
