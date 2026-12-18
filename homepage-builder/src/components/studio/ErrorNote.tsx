"use client";
import type { ApiError } from "@/lib/client/api";

/** 오류 문구 + 키 등록·저장공간 늘리기 바로가기. */
export function ErrorNote({ error }: { error: ApiError | Error | null }) {
  if (!error) return null;
  const e = error as ApiError;
  return (
    <p role="alert" className="hb-error">
      {e.message}
      {e.needKey && <> <a href="/settings">API키등록·플랫폼연동 열기 →</a></>}
      {e.needStorage && <> <a href={e.needStorage} target="_blank" rel="noreferrer">저장공간 늘리기 →</a></>}
    </p>
  );
}
