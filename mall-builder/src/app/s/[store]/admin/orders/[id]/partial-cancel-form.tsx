"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useInlineConfirm } from "@/app/inline-confirm";
import PendingButton from "@/app/pending-button";
import { formatWon } from "@/lib/products";
import type { OrderItemRow } from "@/lib/orders";
import type { loadPartialCancelConfirmation, PartialCancelResult } from "@/lib/order-actions";

type Item = Pick<OrderItemRow, "id" | "name_snapshot" | "option_snapshot" | "unit_price" | "qty" | "cancelled_qty">;
type Confirmation = NonNullable<Awaited<ReturnType<typeof loadPartialCancelConfirmation>>>;
type Attempt = { id: string; version: string; fields: [string, string][] };

const sectionClass = "mt-6 rounded-lg border p-4 text-sm";
const buttonClass = "min-h-10 rounded border border-red-200 px-4 text-red-700";

function confirmationText(isCard: boolean, isCredit: boolean, usedBenefits: boolean) {
  const payment = isCard ? " 줄어든 금액은 카드로 바로 환불됩니다." : isCredit
    ? " 외상 장부에서도 되돌립니다." : " 입금된 주문이면 차액은 직접 환불해 주세요.";
  const benefits = usedBenefits ? " 쿠폰·포인트를 쓴 주문이라 현금부터 돌려주고, 남는 금액은 포인트로 돌려줍니다." : "";
  return "고른 수량을 취소할까요? 재고가 돌아오고 결제 금액이 줄어듭니다." + payment + benefits;
}

function CancelFields({ items, children }: { items: Item[]; children: React.ReactNode }) {
  return (
    <>
      <ul className="divide-y">
        {items.map((it) => {
          const left = it.qty - it.cancelled_qty;
          return (
            <li key={it.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
              <span className="min-w-0 flex-1">
                {it.name_snapshot}
                {it.option_snapshot && <span className="text-gray-500"> · {it.option_snapshot}</span>}
                <span className="ml-1 text-gray-500">({formatWon(it.unit_price)} · 남은 {left}개)</span>
              </span>
              {left > 0 ? (
                <label className="flex items-center gap-1">
                  <span className="text-xs text-gray-500">취소</span>
                  <input type="number" name={"cancel_" + it.id} min={0} max={left} step={1} defaultValue={0} className="w-20 rounded border px-2 py-1" />
                  <span className="text-xs text-gray-500">개</span>
                </label>
              ) : (
                <span className="text-xs text-gray-400">모두 취소됨</span>
              )}
            </li>
          );
        })}
      </ul>
      <div className="mt-3 flex flex-wrap items-end gap-2">
        <label className="block">
          <span className="text-xs text-gray-500">메모(선택, 유저에게도 보임)</span>
          <input name="note" maxLength={200} className="mt-0.5 w-64 rounded border px-2 py-1.5" placeholder="예: 블랙 재고 부족" />
        </label>
        {children}
      </div>
    </>
  );
}

function CancelNotice() {
  return <p className="mt-2 text-xs text-gray-500">단가는 주문 때 그대로입니다. 배송비는 남은 품목으로 다시 계산하되 원래 배송비보다 늘지 않습니다. 모든 품목을 취소하려면 위 「주문 취소」를 써 주세요.</p>;
}

/** 카드 폼은 기존 서버 액션과 공개 카드 RPC로 제출한다. */
export default function PartialCancelForm({ items, action, isCredit, usedBenefits }: {
  items: Item[]; action: (form: FormData) => Promise<void>; isCredit: boolean; usedBenefits: boolean;
}) {
  const c = useInlineConfirm();
  return (
    <form action={action} onSubmit={c.guard(confirmationText(true, isCredit, usedBenefits))} className={sectionClass} data-partial-cancel>
      <h3 className="mb-2 font-semibold">부분 취소</h3>
      <CancelFields items={items}><PendingButton className={buttonClass}>선택 수량 취소</PendingButton></CancelFields>
      {c.box}
      <CancelNotice />
    </form>
  );
}

const resultText: Record<PartialCancelResult, string> = {
  done: "부분 취소했습니다. 결제 금액과 재고를 다시 계산했습니다.",
  unknown: "취소 결과를 확인하지 못했습니다. 같은 요청으로 결과를 다시 확인해 주세요.",
  not_allowed: "취소 권한을 확인할 수 없습니다. 권한을 확인한 뒤 같은 요청의 결과를 다시 확인해 주세요.",
  invalid_request: "취소할 품목과 수량을 확인해 주세요.",
  invalid_items: "취소할 수 있는 수량을 최신 주문에서 다시 확인해 주세요.",
  version_conflict: "주문 확인 정보가 달라졌습니다. 최신 주문에서 수량을 다시 확인해 주세요.",
  request_conflict: "이미 기록된 요청과 내용이 다릅니다. 최신 주문에서 취소 결과를 확인해 주세요.",
};

function readAttempt(key: string): Attempt | null {
  try {
    const raw = sessionStorage.getItem(key);
    if (!raw) return null;
    const value = JSON.parse(raw) as Partial<Attempt> | null;
    if (typeof value?.id !== "string" || typeof value.version !== "string" || !Array.isArray(value.fields)
        || !value.fields.every((field) => Array.isArray(field) && field.length === 2 && field.every((part) => typeof part === "string"))) return null;
    return { id: value.id, version: value.version, fields: value.fields };
  } catch {
    return null;
  }
}

function blocksNewAttempt(result: { code: PartialCancelResult; version: string } | null, version: string | undefined) {
  return result?.code === "version_conflict" || result?.code === "request_conflict"
    || result?.code === "invalid_items" || (result?.code === "done" && result.version === version);
}

function VersionedSelection({ snapshot, busy, sending, submit }: {
  snapshot: NonNullable<Confirmation["snapshot"]>;
  busy: boolean;
  sending: () => boolean;
  submit: (form: FormData) => Promise<void>;
}) {
  const c = useInlineConfirm();
  return (
    <form action={submit} onSubmit={(event) => {
      if (sending()) event.preventDefault();
      else c.guard(confirmationText(false, snapshot.is_credit, snapshot.used_benefits))(event);
    }}>
      <fieldset disabled={busy}>
        <CancelFields items={snapshot.items}><PendingButton className={buttonClass}>선택 수량 취소</PendingButton></CancelFields>
        {c.box}
      </fieldset>
      <CancelNotice />
    </form>
  );
}

export function VersionedPartialCancelForm({ snapshot, storageKey, here, showUnavailable, action }: {
  snapshot: Confirmation["snapshot"];
  storageKey: string;
  here: string;
  showUnavailable: boolean;
  action: (requestId: string, version: string, form: FormData) => Promise<PartialCancelResult>;
}) {
  const router = useRouter();
  const attempt = useRef<Attempt | null>(null);
  const sending = useRef(false);
  const [busy, setBusy] = useState(false);
  const [recovery, setRecovery] = useState(false);
  const [result, setResult] = useState<{ code: PartialCancelResult; version: string } | null>(null);
  const lastResult = useRef<typeof result>(null);

  useEffect(() => {
    const saved = readAttempt(storageKey);
    if (saved && !attempt.current) {
      attempt.current = saved;
      setRecovery(true);
    }
  }, [storageKey]);

  const hasItems = snapshot?.items.some((it) => it.qty > it.cancelled_qty) ?? false;
  const canChoose = hasItems && !blocksNewAttempt(result, snapshot?.version);

  async function submit(form: FormData, retry = false) {
    if (sending.current) return;
    let current = attempt.current;
    if (!retry) {
      // A restored attempt must first be shown as a retry, even if clicked before the effect ran.
      const saved = current ?? readAttempt(storageKey);
      if (saved) {
        attempt.current = saved;
        setRecovery(true);
        return;
      }
      if (!snapshot || !hasItems || blocksNewAttempt(lastResult.current, snapshot.version)) return;
      const fields: Attempt["fields"] = [];
      for (const [name, value] of form) {
        if (!name.startsWith("cancel_") && name !== "note") continue;
        if (typeof value !== "string") {
          setResult({ code: "invalid_request", version: snapshot.version });
          return;
        }
        fields.push([name, value]);
      }
      current = { id: crypto.randomUUID(), version: snapshot.version, fields };
      attempt.current = current;
      try { sessionStorage.setItem(storageKey, JSON.stringify(current)); } catch { /* Same-form retry remains available. */ }
    }
    if (!current) return;
    sending.current = true;
    setBusy(true);
    setResult(null);
    try {
      const payload = new FormData();
      for (const [name, value] of current.fields) payload.append(name, value);
      let code: PartialCancelResult;
      try { code = await action(current.id, current.version, payload); } catch { code = "unknown"; }
      lastResult.current = { code, version: current.version };
      setResult(lastResult.current);
      if (code === "unknown" || code === "not_allowed") {
        setRecovery(true);
        return;
      }

      attempt.current = null;
      try { sessionStorage.removeItem(storageKey); } catch { /* Storage might be disabled by the browser. */ }
      setRecovery(false);
      if (code === "done") router.refresh();
    } finally {
      sending.current = false;
      setBusy(false);
    }
  }

  if (!recovery && !canChoose && !result && !showUnavailable) return null;

  return (
    <section className={sectionClass} data-partial-cancel>
      <h3 className="mb-2 font-semibold">부분 취소</h3>
      {result && <p role={result.code === "done" ? "status" : "alert"} className="mb-2">{resultText[result.code]}</p>}
      {recovery ? (
        <form action={(form) => submit(form, true)}>
          {!result && <p className="mb-2">{resultText.unknown}</p>}
          <PendingButton className={buttonClass}>같은 요청 결과 확인</PendingButton>
        </form>
      ) : canChoose && snapshot ? (
        <VersionedSelection key={snapshot.version} snapshot={snapshot} busy={busy} sending={() => sending.current} submit={submit} />
      ) : (
        <>
          {!result && <p className="mb-2">부분 취소 확인 정보를 읽지 못했습니다.</p>}
          <a href={here} className="underline">최신 주문 확인</a>
        </>
      )}
    </section>
  );
}
