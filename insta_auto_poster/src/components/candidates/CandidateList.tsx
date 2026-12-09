import Link from "next/link";
import { deleteCandidateAction } from "@/lib/actions/candidates";
import { DeleteButton } from "@/components/posts/DeleteButton";
import { IS_STANDALONE } from "@/lib/deployment";
import type { Database, InstaSourceType } from "@/types/database.types";

type Candidate = Database["public"]["Tables"]["insta_candidates"]["Row"];

const SOURCE_LABELS: Record<InstaSourceType, string> = {
  http: "HTTP",
  rss: "RSS",
  perplexity: "Perplexity",
};

interface CandidateListProps {
  candidates: Candidate[];
}

export function CandidateList({ candidates }: CandidateListProps) {
  if (candidates.length === 0) {
    return (
      <div className="rounded-xl border border-dashed border-[#384a6b] bg-[#131822] p-6 text-center text-sm text-slate-300">
        아직 수집된 게시글 주제가 없습니다. 위에서 방식을 선택해 첫 주제를 만들어보세요.
      </div>
    );
  }

  return (
    <ul className="space-y-3">
      {candidates.map((c) => {
        // 캡션/해시태그/키워드는 URL에 싣지 않고 candidateId로만 전달한다. 후보 캡션은
        // 900~1400자 이상일 수 있어(콘텐츠 분량 보강 이후) 전부 쿼리 파라미터에 넣으면
        // URL이 수천 자까지 길어져, "게시글 생성하기" 클릭 시 그 URL로 보내는 Server Action
        // 요청이 브라우저/네트워크 단에서 조용히 실패하는 문제가 있었다(2026-08-13 확인).
        // posts/new 페이지가 candidateId로 DB에서 직접 캡션/해시태그/키워드를 다시 조회한다.
        const writeParams = new URLSearchParams({ topic: c.title, candidateId: c.id });
        return (
          <li key={c.id} className="rounded-xl border border-[#2b3850] bg-[#131822] p-4 shadow-sm">
            <div className="mb-1.5 flex flex-wrap items-start justify-between gap-3">
              <h3 className="text-sm font-bold text-white">{c.title}</h3>
              <div className="flex shrink-0 flex-wrap items-center gap-2">
                <Link
                  href={`/posts/new?${writeParams.toString()}`}
                  className="inline-flex min-h-9 items-center rounded-lg border border-sky-400/35 bg-sky-500/15 px-2.5 py-1 text-xs font-semibold text-sky-300 transition-colors hover:bg-sky-500/25"
                >
                  이 주제로 글쓰기
                </Link>
                {!IS_STANDALONE && (
                  <Link
                    href={`/cardnews/plan?candidate=${encodeURIComponent(c.id)}`}
                    className="inline-flex min-h-9 items-center rounded-lg border border-purple-400/35 bg-purple-500/15 px-2.5 py-1 text-xs font-semibold text-purple-200 transition-colors hover:bg-purple-500/25"
                    title="이 글의 사실을 담은 카드뉴스를 새로 만듭니다(본문은 참고 자료로만 쓰고 문장은 AI가 새로 씁니다)"
                  >
                    🎨 카드뉴스 만들기
                  </Link>
                )}
                <form action={deleteCandidateAction}>
                  <input type="hidden" name="id" value={c.id} />
                  <DeleteButton className="min-h-9 border border-rose-500/35 bg-rose-500/15 text-rose-300 hover:bg-rose-500/25" />
                </form>
              </div>
            </div>
            <p className="whitespace-pre-wrap text-sm leading-relaxed text-slate-200">{c.caption}</p>
            {c.hashtags && c.hashtags.length > 0 && (
              <div className="mt-2.5 flex flex-wrap gap-1.5">
                {c.hashtags.map((h) => (
                  <span key={h} className="rounded-full border border-[#334155] bg-[#1e293b] px-2.5 py-0.5 text-xs text-slate-200">
                    #{h}
                  </span>
                ))}
              </div>
            )}
            <p className="mt-2.5 text-xs text-slate-400">
              {SOURCE_LABELS[c.source_type]} · {c.source_input} · {new Date(c.created_at).toLocaleString("ko-KR", { timeZone: "Asia/Seoul" })}
            </p>
          </li>
        );
      })}
    </ul>
  );
}
