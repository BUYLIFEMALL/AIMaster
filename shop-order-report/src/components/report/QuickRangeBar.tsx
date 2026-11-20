// 리포트 기간 빠른 선택 버튼 줄(2026-11-20). 상태 판정은 lib/report/quickRange 의 순수 함수, 이 컴포넌트는 그리기만.
import { QUICK_RANGES, quickEnabled, type QuickRangeId } from "@/lib/report/quickRange";

export function QuickRangeBar({ span, quick, onPick }: { span: { first: string; last: string }; quick: QuickRangeId | null; onPick: (id: QuickRangeId) => void }) {
  return (
    <div className="flex flex-wrap gap-1.5" role="group" aria-label="기간 빠른 선택">
      {QUICK_RANGES.map((r) => {
        const on = quickEnabled(r.id, span);
        const pressed = on && quick === r.id;
        return (
          <button key={r.id} type="button" disabled={!on} aria-pressed={pressed} title={on ? undefined : "주문 날짜를 읽을 수 없어 전체만 볼 수 있습니다"}
            className={`${pressed ? "slw-primary" : "slw-btn"} disabled:cursor-not-allowed disabled:opacity-40`}
            onClick={() => on && onPick(r.id)}>{r.label}</button>
        );
      })}
      <span className="self-center text-[11px] text-slate-500">{span.last ? `기준 ${span.last}(마지막 주문일)` : "기준 날짜 없음(전체만)"}</span>
    </div>
  );
}
