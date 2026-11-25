import Link from "next/link";
import { BookOpen, Play } from "lucide-react";
import { CandidatesScreen } from "@/components/candidates/CandidatesScreen";
import { requireUser } from "@/lib/auth";
import { APP_VERSION } from "@/lib/version";

export default async function CandidatesPage() {
  const user = await requireUser();

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      {/* 🎬 헐리우드 시네마틱 뷰파인더 OSD 배너 */}
      <div className="studio-hero">
        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-5">
          <div className="space-y-2.5">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-rose-950/80 border border-rose-500/50 text-rose-300 text-xs font-bold">
              <span className="w-2 h-2 rounded-full bg-rose-500 animate-rec-pulse" />
              <span>CINEMATIC OSD · REC {APP_VERSION}</span>
            </div>
            <h1 className="text-2xl md:text-3xl font-black text-white tracking-tight flex items-center gap-3">
              <span className="w-9 h-9 rounded-xl bg-gradient-to-b from-rose-500 to-rose-600 flex items-center justify-center shadow-lg shadow-rose-500/50">
                <Play className="w-5 h-5 text-white fill-white ml-0.5" />
              </span>
              <span>유튜브 쇼츠 자동화 스튜디오</span>
            </h1>
            <p className="text-sm text-slate-300 max-w-2xl leading-relaxed">
              헐리우드 시네마틱 감성의 바이럴 토픽 수집부터 9:16 비주얼 스토리보드, Suno AI BGM 작곡, WebCodecs 1080p 브라우저 초고속 렌더링까지 올인원으로 완성합니다.
            </p>
          </div>
          <div className="flex shrink-0 items-center gap-3">
            <Link
              href="/guide"
              className="btn-3d-amber px-4 py-2.5 text-xs font-extrabold"
            >
              <BookOpen className="w-4 h-4" />
              <span>제작 매뉴얼 보기</span>
            </Link>
          </div>
        </div>
      </div>
      <CandidatesScreen key={user.id} userId={user.id} revision={crypto.randomUUID()} />
    </div>
  );
}
