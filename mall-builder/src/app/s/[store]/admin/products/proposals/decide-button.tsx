"use client";
// 메이커 M3 R4-1(2026-11-22) 사진 제안 「거절」·「되돌리기」 단추 — 화면 안 확인 상자(inline-confirm)를 거쳐 서버 액션을 보낸다.
// 두 번 누름 방지: 보내는 동안 단추를 막는다(useFormStatus). 결과 문구는 서버 액션이 주소의 ok·error로 돌려준다.
import { useFormStatus } from "react-dom";
import { useInlineConfirm } from "@/app/inline-confirm";

const TEXT = {
  reject: { label: "거절", ask: "이 사진 제안을 거절할까요? 거절한 제안은 다시 적용할 수 없습니다(같은 사진은 새로 제안하면 됩니다).", cls: "border-red-300 text-red-700" },
  revert: { label: "되돌리기", ask: "대표사진을 적용 전 사진으로 되돌릴까요? 나머지 사진은 그대로 둡니다.", cls: "border-gray-300 text-gray-800" },
  withdraw: { label: "철회", ask: "이 사진 제안을 철회할까요? 철회한 제안은 운영사가 적용할 수 없습니다(같은 사진은 새로 보내면 됩니다).", cls: "border-red-300 text-red-700" },
} as const;

function Submit({ kind, productName }: { kind: keyof typeof TEXT; productName: string }) {
  const { pending } = useFormStatus();
  return (
    <button type="submit" disabled={pending} aria-label={`${productName} 사진 제안 ${TEXT[kind].label}`}
      className={`min-h-11 min-w-11 rounded border px-3 text-xs disabled:opacity-50 ${TEXT[kind].cls}`} data-proposal-decide={kind}>
      {pending ? "처리 중…" : TEXT[kind].label}
    </button>
  );
}

export function DecideButton({ kind, action, productName }: { kind: keyof typeof TEXT; action: () => Promise<void>; productName: string }) {
  const c = useInlineConfirm();
  return (
    <form action={action} onSubmit={c.guard(TEXT[kind].ask)} className="flex flex-wrap items-center gap-2">
      <Submit kind={kind} productName={productName} />
      {c.box}
    </form>
  );
}
