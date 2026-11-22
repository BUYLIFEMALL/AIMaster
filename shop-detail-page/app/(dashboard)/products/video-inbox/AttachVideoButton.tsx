"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { attachProductVideoAction, type AttachVideoActionResult } from "@/lib/actions/productVideos";

// 「붙이기」 버튼 — 누를 때만 서버 동작(POST)을 부른다. 화면을 여는 것만으로는 저장하지 않는다(계약 3-1의 2번).
export function AttachVideoButton({ item, video }: { item: string; video: string }) {
  const [pending, start] = useTransition();
  const [result, setResult] = useState<AttachVideoActionResult | null>(null);

  const done = result?.ok === true;
  return (
    <div className="space-y-3">
      <button
        type="button"
        disabled={pending || done}
        onClick={() => start(async () => {
          try {
            setResult(await attachProductVideoAction(item, video));
          } catch {
            setResult({ ok: false, duplicate: false, error: "붙이지 못했습니다. 잠시 뒤 다시 눌러 주세요." });
          }
        })}
        className="btn-3d-blue w-full rounded-xl px-4 py-3 text-sm font-black text-white disabled:opacity-60"
      >
        {pending ? "붙이는 중…" : done ? "붙였습니다" : "🛍 이 상품에 붙이기"}
      </button>
      {result && (
        <p role="status" className={`rounded-lg px-3 py-2 text-xs font-bold ${result.ok ? "bg-emerald-50 text-emerald-700" : "bg-rose-50 text-rose-700"}`}>
          {result.ok ? (result.duplicate ? "이미 붙어 있습니다. 기존 기록은 그대로 둡니다." : "상품 화면에 붙였습니다.") : result.error}
          {result.ok && result.productId && (
            <>
              {" "}
              <Link href={`/products/${result.productId}`} className="underline">상품 화면 보기 →</Link>
            </>
          )}
        </p>
      )}
    </div>
  );
}
