// 출처: Threads 포스팅(threads/src) 「게시글 주제 수집」 — 2026-12-06 쇼핑제휴 /trends로 이식(Claude-sns, 주인님 지시). 주제·분류 표는 쓰레드 포스팅과 함께 씀.
import Link from "next/link";
import { PROVIDER_LABELS } from "@/lib/apiKeys";
import type { ApiKeyProvider } from "@/types/database.types";

export function MissingApiKeyNotice({ missing }: { missing: ApiKeyProvider[] }) {
  if (missing.length === 0) return null;

  const labels = missing.map((p) => PROVIDER_LABELS[p]).join(", ");

  return (
    <div className="mb-6 rounded-lg border border-amber-300 bg-amber-50 p-4 text-sm text-amber-800">
      <span className="font-medium">{labels}</span> API 키가 등록되어 있지 않습니다. 이 페이지의 AI 생성
      기능을 쓰려면 본인의 API 키를 먼저 등록해야 합니다.{" "}
      <Link href="/settings" className="font-medium underline">
        API 키 설정하러 가기
      </Link>
    </div>
  );
}
