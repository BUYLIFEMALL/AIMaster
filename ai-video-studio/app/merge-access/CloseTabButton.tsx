"use client";

// 새 탭 닫기 — 브라우저가 막으면(직접 연 탭 등) 안내만 바꾸고 화면의 고정 안내는 그대로 둔다.
import { useState } from "react";

export function CloseTabButton() {
  const [blocked, setBlocked] = useState(false);

  function handleClose() {
    window.close();
    // 닫히지 않은 경우에만 다음 줄이 화면에 반영된다
    window.setTimeout(() => setBlocked(true), 300);
  }

  return (
    <div className="flex-1">
      <button
        type="button"
        onClick={handleClose}
        className="w-full rounded-lg border border-slate-600 px-4 py-2.5 text-sm font-semibold text-slate-200 hover:bg-slate-800"
      >
        원래 화면으로 돌아가기
      </button>
      {blocked && (
        <p role="status" className="mt-1.5 text-xs text-slate-400">
          이 탭은 자동으로 닫히지 않습니다. 브라우저 탭 목록에서 원래 AI 인플루언서 탭을 눌러 돌아가 주세요.
        </p>
      )}
    </div>
  );
}
