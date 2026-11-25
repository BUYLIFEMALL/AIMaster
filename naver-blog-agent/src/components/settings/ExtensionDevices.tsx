"use client";

// 2026-11-25 (EXT-DEVICE-STATUS 1안 → 보완 msg_d454f6704d03): 설정 화면의 「연결된 확장」 목록.
// 들어올 때 한 번 + 새로고침 버튼으로만 읽는다(주기 조회 없음). 마지막 확인은 그 확장이 서버에 마지막으로 신호를 보낸 시각일 뿐이라
// 상태를 단정하지 않는다. 몇 분 전인지는 서버가 계산한 값만 쓴다(브라우저 시계·미래 시각으로 「방금」이 생기지 않게).
import { useCallback, useEffect, useState } from "react";
import { RefreshCw } from "lucide-react";
import { MAX_DEVICES, type PublicDevice } from "@/lib/extensionDevices";

function agoText(min: number | null) {
  if (min === null) return "";
  if (min < 1) return " 방금";
  if (min < 60) return ` ${min}분 전`;
  const hour = Math.floor(min / 60);
  if (hour < 24) return ` ${hour}시간 전`;
  return ` ${Math.floor(hour / 24)}일 전`;
}

function stateText(d: PublicDevice) {
  if (d.state === "none") return { text: "확인 기록 없음", cls: "bg-neutral-100 text-neutral-600 border-neutral-200" };
  if (d.state === "recent") return { text: `최근 확인${agoText(d.minutesAgo)}`, cls: "bg-emerald-50 text-emerald-700 border-emerald-200" };
  return { text: `오래 전 확인${agoText(d.minutesAgo)}`, cls: "bg-amber-50 text-amber-700 border-amber-200" };
}

type Loaded = { devices: PublicDevice[]; more: boolean; error: "" } | { devices: null; more: false; error: string };

async function fetchDevices(): Promise<Loaded> {
  try {
    const res = await fetch("/api/extension/devices", { cache: "no-store" });
    const body = await res.json().catch(() => ({}));
    if (!res.ok || !Array.isArray(body.devices)) throw new Error(typeof body.error === "string" ? body.error : "연결된 확장을 확인하지 못했습니다.");
    return { devices: body.devices, more: body.more === true, error: "" };
  } catch (e) {
    return { devices: null, more: false, error: e instanceof Error ? e.message : "연결된 확장을 확인하지 못했습니다." };
  }
}

export function ExtensionDevices() {
  const [data, setData] = useState<Loaded | null>(null);
  const [loading, setLoading] = useState(true);

  const apply = useCallback((r: Loaded) => {
    setData(r);
    setLoading(false);
  }, []);

  const load = useCallback(() => {
    setLoading(true);
    void fetchDevices().then(apply);
  }, [apply]);

  useEffect(() => {
    let live = true;
    void fetchDevices().then((r) => { if (live) apply(r); });
    return () => { live = false; };
  }, [apply]);

  const devices = data?.devices ?? null;

  return (
    <div className="rounded-xl border border-neutral-200 p-4 space-y-3">
      <div className="flex items-center justify-between">
        <div className="text-xs font-semibold text-neutral-900">연결된 확장</div>
        <button
          type="button"
          onClick={load}
          disabled={loading}
          className="inline-flex items-center gap-1 text-[11px] font-medium text-neutral-600 hover:text-neutral-900 disabled:opacity-50"
        >
          <RefreshCw className={`w-3 h-3 ${loading ? "animate-spin" : ""}`} />
          새로고침
        </button>
      </div>
      <p className="text-[11px] text-neutral-500">마지막 확인이 최근인 순서로 최대 {MAX_DEVICES}개까지 보여 줍니다.</p>

      {data?.error ? (
        <p className="text-[11px] text-red-600">{data.error}</p>
      ) : devices === null ? (
        <p className="text-[11px] text-neutral-500">확인하는 중입니다…</p>
      ) : devices.length === 0 ? (
        <p className="text-[11px] text-neutral-500">아직 연결된 확장이 없습니다.</p>
      ) : (
        <ul className="space-y-2">
          {devices.map((d) => {
            const s = stateText(d);
            return (
              <li key={d.label} className="flex items-center justify-between gap-2 text-xs">
                <span className="font-medium text-neutral-900">{d.label}</span>
                <span className={`shrink-0 rounded-full border px-2 py-0.5 text-[11px] font-medium ${s.cls}`}>{s.text}</span>
              </li>
            );
          })}
        </ul>
      )}
      {data?.more && (
        <p className="text-[11px] text-amber-700">연결된 확장이 {MAX_DEVICES}개보다 많아 마지막 확인이 오래된 것은 목록에서 빠졌습니다.</p>
      )}

      <p className="text-[11px] leading-relaxed text-neutral-500">
        마지막 확인은 그 브라우저의 확장이 마지막으로 신호를 보낸 시각입니다. 확장이 연결돼 있어도 그 브라우저에서 네이버에 로그인돼 있어야 글이 입력됩니다.
        여러 개가 연결돼 있으면 어느 브라우저가 작업을 가져갈지 알 수 없으니, 쓰지 않는 브라우저는 그 확장 팝업에서 연결을 해제해 주세요.
      </p>
    </div>
  );
}
