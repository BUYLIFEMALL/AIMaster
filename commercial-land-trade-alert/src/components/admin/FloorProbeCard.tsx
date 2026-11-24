"use client";

import { useEffect, useState } from "react";
import { summarize, type ProbeResult } from "@/lib/trades/floorProbeSummary";

type Row = { jibun?: string; umd_nm?: string; area_m2?: number; result?: string; floor?: string | null; floors?: string[] | null; why?: string };

const RAN_KEY = "floorProbeRanDate";
const today = () => new Date().toLocaleDateString("sv-SE", { timeZone: "Asia/Seoul" });

// 층 진단 1회 실행 + 결과 요약 카드. 결과는 화면에만 두고 저장하지 않는다.
// 연결이 끊겨도 자동으로 다시 부르지 않는다(서버에서 끝까지 돌았을 수 있음 — 결과 불확실하면 재실행 금지).
export function FloorProbeCard() {
  const [n, setN] = useState(30);
  const [running, setRunning] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const [result, setResult] = useState<ProbeResult | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!running) return;
    const started = Date.now();
    const t = setInterval(() => setElapsed(Math.round((Date.now() - started) / 1000)), 1000);
    return () => clearInterval(t);
  }, [running]);

  async function run() {
    let ranToday = false;
    try { ranToday = localStorage.getItem(RAN_KEY) === today(); } catch { /* 저장소를 못 쓰면 확인 없이 진행 */ }
    if (ranToday && !window.confirm("오늘 이미 한 번 돌렸어요. 공공데이터 호출 한도가 걸릴 수 있어요. 그래도 다시 돌릴까요?")) return;
    setRunning(true);
    setElapsed(0);
    setResult(null);
    setError("");
    try { localStorage.setItem(RAN_KEY, today()); } catch { /* 무시 */ }
    try {
      const res = await fetch(`/api/admin/floor-probe?n=${n}`, { cache: "no-store" });
      const body = await res.json().catch(() => ({}));
      if (res.status === 401 || res.status === 403) setError("관리자 계정으로 로그인해 주세요.");
      else if (!res.ok) setError(body?.error ? `진단 실패: ${body.error}` : `진단 실패(코드 ${res.status})`);
      else setResult(body as ProbeResult);
    } catch {
      setError("결과를 받지 못했어요. 진단은 서버에서 끝까지 돌았을 수 있으니 바로 다시 누르지 마세요.");
    } finally {
      setRunning(false);
    }
  }

  const s = result ? summarize(result) : null;
  const rows = (result?.rows ?? []) as Row[];

  return (
    <section className="rounded-2xl border border-[#1E293B] bg-[#121824] p-4 md:p-6">
      <div className="flex flex-wrap items-center gap-3">
        <label className="text-sm text-gray-300">
          표본
          <select value={n} onChange={(e) => setN(Number(e.target.value))} disabled={running} className="ml-2 rounded-lg border border-[#1E293B] bg-[#0B0F17] px-2 py-1.5 text-white">
            {[10, 30, 50].map((v) => <option key={v} value={v}>{v}건</option>)}
          </select>
        </label>
        <button type="button" onClick={run} disabled={running} className="min-h-[40px] rounded-xl bg-amber-500 px-4 text-sm font-bold text-black disabled:opacity-50">
          {running ? "진단 중…" : "진단 1회 실행"}
        </button>
        {running && <span className="text-sm text-amber-400">{elapsed}초 지남 · 최대 4분 걸려요. 이 화면을 벗어나면 결과를 못 봐요.</span>}
      </div>

      {error && <p role="alert" className="mt-4 rounded-xl border border-rose-500/40 bg-rose-500/10 p-3 text-sm text-rose-300">{error}</p>}

      {s && (
        <div className="mt-5 space-y-4">
          <div className="flex flex-wrap items-baseline gap-x-4 gap-y-1">
            <p className="text-lg font-bold">맞춤률 <span className="text-amber-400">{s.rateText}</span></p>
            <p className="text-xs text-mx-muted">{s.meta}</p>
          </div>
          <p className="text-sm text-gray-300">{s.stop}</p>
          {s.nextStep && <p className="rounded-xl border border-emerald-500/40 bg-emerald-500/10 p-3 text-sm text-emerald-300">맞춤률 50% 이상 — 다음 단계(지번 캐시·하루 상한) 플랜 대상이에요.</p>}
          <dl className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {s.cells.map((c) => (
              <div key={c.key} className="rounded-xl border border-[#1E293B] bg-[#0E1420] p-3">
                <dt className="text-xs text-mx-muted">{c.label}</dt>
                <dd className="mt-1 text-xl font-bold">{c.value}</dd>
              </div>
            ))}
          </dl>
          {rows.length > 0 && (
            <details className="rounded-xl border border-[#1E293B] bg-[#0E1420] p-3">
              <summary className="cursor-pointer text-sm font-bold">거래별 결과 {rows.length}건</summary>
              <div className="mt-3 overflow-x-auto">
                <table className="mx-table w-full text-sm">
                  <thead><tr><th>동</th><th>지번</th><th>면적(㎡)</th><th>결과</th><th>층 / 사유</th></tr></thead>
                  <tbody>
                    {rows.map((r, i) => (
                      <tr key={i}>
                        <td>{r.umd_nm ?? ""}</td>
                        <td>{r.jibun ?? ""}</td>
                        <td>{r.area_m2 ?? ""}</td>
                        <td>{r.result ?? ""}</td>
                        <td>{r.floor ?? (r.floors?.length ? r.floors.join(", ") : r.why ?? "")}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </details>
          )}
        </div>
      )}
    </section>
  );
}
