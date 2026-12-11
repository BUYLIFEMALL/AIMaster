// 게시글 주제 수집(2026-12-06 쓰레드 포스팅에서 이식) 형식 — 표는 쓰레드 포스팅과 함께 씀(threads_candidates·threads_categories, 회원 본인 행만 RLS).
export type ThreadsSourceType = "http" | "rss" | "perplexity";
export type ThreadsCandidateStatus = "collected" | "used";

export interface ThreadsCandidate {
  id: string;
  user_id: string;
  source_type: ThreadsSourceType;
  source_input: string;
  title: string;
  content: string;
  keywords: string[];
  status: ThreadsCandidateStatus;
  category_id: string | null;
  created_at: string;
  updated_at: string;
}

export interface ThreadsCategory {
  id: string;
  user_id: string;
  name: string;
  color: string | null;
  sort_order: number;
  created_at: string;
}
