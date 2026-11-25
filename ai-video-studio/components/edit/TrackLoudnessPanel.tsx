"use client";
// AVS 「영상 합치기」 트랙별 소리 크기 맞추기(선택) — 2026-11-25 MOV-M2-2-TRACK-UI(Master msg_d621a37e7e46)
// 회원이 「트랙 소리 재기」를 누를 때만 브라우저 안에서 잰다(자동 측정·자동 볼륨 변경 0). 고른 트랙만 「선택한 트랙 적용」으로 바꾼다.
import { useEffect, useRef, useState, type Dispatch, type SetStateAction } from "react";
import { Loader2, Volume2 } from "lucide-react";
import { createTrackMeasureRunner } from "@/lib/edit/trackDecode";
import { applyOutcome, holdText, isApplicable, lufsText, mixNoteText, pct, prepareApply, TRACK_KINDS, TRACK_LABEL, trackSignature, type ApplyRequest, type MeasuredTracks } from "@/lib/edit/trackLoudnessUi";
import type { TrackKind } from "@/lib/edit/trackLoudness";
import type { EditProject } from "@/lib/edit/timeline";

export function TrackLoudnessPanel({ project, setProject, disabled, generation, getGeneration }: {
  /** 최신 세대를 동기로 읽는 함수(EditStudio 세대 ref) — 적용 updater가 실행 순간에 확인. 없으면 렌더 때 값 */
  getGeneration?: () => number;
  project: EditProject;
  setProject: Dispatch<SetStateAction<EditProject>>;
  disabled: boolean;
  /** 불러오기(복구)·새로 만들기 때 EditStudio가 올리는 세대 번호 */
  generation: number;
}) {
  const runner = useRef<ReturnType<typeof createTrackMeasureRunner> | null>(null);
  if (!runner.current) runner.current = createTrackMeasureRunner();
  const [measured, setMeasured] = useState<MeasuredTracks | null>(null);
  const [measuring, setMeasuring] = useState(false);
  const [picked, setPicked] = useState<TrackKind[]>([]);
  const [message, setMessage] = useState("");
  const sig = trackSignature(project);
  const latest = useRef({ sig, gen: generation });
  latest.current = { sig, gen: generation };

  const drop = (why: string) => {
    runner.current?.cancel();
    setMeasuring(false); setMeasured(null); setPicked([]);
    if (why) setMessage(why);
  };

  // 언마운트: 진행 중 측정 취소
  useEffect(() => () => runner.current?.cancel(), []);
  // 탭 이탈: 측정 멈춤·제안 버림
  useEffect(() => {
    const onVis = () => { if (document.visibilityState === "hidden") drop("탭을 벗어나 측정을 멈추고 제안을 지웠습니다. 다시 재 주세요."); };
    document.addEventListener("visibilitychange", onVis);
    return () => document.removeEventListener("visibilitychange", onVis);
  }, []);
  // 불러오기·새로 만들기(세대 변경)
  const firstGen = useRef(generation);
  useEffect(() => {
    if (generation === firstGen.current) return;
    firstGen.current = generation;
    drop("");
    setMessage("");
  }, [generation]);
  // 편집이 바뀌면 오래된 제안·진행 중 측정을 버림
  const prevSig = useRef(sig);
  useEffect(() => {
    if (prevSig.current === sig) return;
    prevSig.current = sig;
    if (measured || measuring) drop("편집이 바뀌어 이전 제안을 지웠습니다. 다시 재 주세요.");
  }, [sig]); // eslint-disable-line react-hooks/exhaustive-deps

  async function measure() {
    const start = { sig, gen: generation };
    setMeasured(null); setPicked([]); setMessage(""); setMeasuring(true);
    const out = await runner.current!.run(project);
    if (!out) return; // 더 새 요청이 있거나 취소됨 — 그쪽이 상태를 정리
    setMeasuring(false);
    if (latest.current.sig !== start.sig || latest.current.gen !== start.gen) {
      setMessage("재는 동안 편집이 바뀌어 결과를 버렸습니다. 다시 재 주세요.");
      return;
    }
    setMeasured({ sig: start.sig, gen: start.gen, results: out.results });
  }

  function apply() {
    // 같은 작업 안 중복 클릭: 앞 요청 결과를 기다리는 동안 들어온 적용은 무시(첫 요청의 대기 정보·결과 유지, Master msg_0e4bc57f01ec)
    if (pending.current) return;
    const readGen = getGeneration ?? (() => latest.current.gen);
    const req = prepareApply(project, measured, readGen(), picked, readGen);
    if ("stale" in req) {
      setMessage(req.stale === "none" ? "적용할 트랙을 골라 주세요." : "편집이 바뀌어 적용하지 않았습니다. 다시 재 주세요.");
      if (req.stale !== "none") { setMeasured(null); setPicked([]); }
      return;
    }
    // 실제 적용은 순수 updater가 React 실행 순간 cur가 클릭 때 객체이고 최신 세대가 같을 때만 미리 만든 next를 넣음.
    // 성공 안내는 렌더 뒤 effect에서 지금 프로젝트가 이 요청의 next 객체일 때만(updater 안 부작용 없음).
    pending.current = req;
    setProject(req.updater);
    setApplyTick((t) => t + 1);
    setMeasured(null); setPicked([]);
  }
  const pending = useRef<ApplyRequest | null>(null);
  const [applyTick, setApplyTick] = useState(0);
  useEffect(() => {
    const req = pending.current;
    if (!req) return;
    pending.current = null;
    const changed = applyOutcome(req, project);
    setMessage(changed.length ? `${changed.map((k) => TRACK_LABEL[k]).join(" · ")} 볼륨을 바꿨습니다.` : "편집이 바뀌어 적용하지 않았습니다(볼륨 변경 0). 다시 재 주세요.");
  }, [applyTick]); // eslint-disable-line react-hooks/exhaustive-deps

  const toggle = (k: TrackKind, on: boolean) => setPicked((cur) => (on ? [...cur.filter((x) => x !== k), k] : cur.filter((x) => x !== k)));
  const btn = "inline-flex items-center gap-2 rounded-xl border px-3 py-2 text-sm disabled:opacity-40";

  return (
    <section className="space-y-4 rounded-2xl border border-zinc-800 bg-zinc-900/40 p-4 md:p-5" aria-labelledby="track-loudness-title">
      <div className="space-y-1">
        <h2 id="track-loudness-title" className="flex items-center gap-2 text-sm font-bold text-zinc-200">
          <Volume2 className="h-4 w-4 text-sky-300" aria-hidden="true" /> 트랙별 소리 크기 맞추기 (선택)
        </h2>
        <p className="text-[11px] text-zinc-500">원음·내레이션·배경음악을 트랙마다 따로 재서 목표(-14 LUFS)에 맞는 볼륨을 제안합니다. 내 PC 안에서만 재고, 누르기 전에는 아무것도 바꾸지 않습니다.</p>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <button type="button" disabled={disabled || measuring} onClick={() => void measure()} className={`${btn} border-sky-500/40 text-sky-100 hover:bg-sky-500/10`}>
          {measuring ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : <Volume2 className="h-4 w-4" aria-hidden="true" />} 트랙 소리 재기
        </button>
        {measuring && (
          <button type="button" onClick={() => drop("측정을 멈췄습니다.")} className={`${btn} border-zinc-700 text-zinc-200 hover:border-zinc-500`}>취소</button>
        )}
      </div>
      <p role="status" aria-live="polite" className="min-h-[1rem] text-[11px] text-zinc-400">{measuring ? "트랙 소리를 재는 중입니다…" : message}</p>

      {measured && <TrackProposalList measured={measured} picked={picked} disabled={disabled} onToggle={toggle} onApply={apply} />}
    </section>
  );
}

/** 측정 결과 목록(트랙 3줄 + 적용 버튼) — 상태 없이 props만 받는다(정적 렌더 시험·폭 확인에도 사용) */
export function TrackProposalList({ measured, picked, disabled, onToggle, onApply }: {
  measured: MeasuredTracks; picked: TrackKind[]; disabled: boolean;
  onToggle: (k: TrackKind, on: boolean) => void; onApply: () => void;
}) {
  const btn = "inline-flex items-center gap-2 rounded-xl border px-3 py-2 text-sm disabled:opacity-40";
  return (
    <div className="space-y-3">
      <p className="rounded-lg border border-amber-500/30 bg-amber-500/5 px-3 py-2 text-[11px] text-amber-200">트랙 하나씩 잰 값입니다. 최종 영상(섞인 소리)의 소리 크기가 아닙니다.</p>
      <ul className="space-y-2">
        {TRACK_KINDS.map((k) => {
          const r = measured.results[k];
          const can = isApplicable(r);
          const id = `track-apply-${k}`;
          return (
            <li key={k} className="rounded-xl border border-zinc-800 bg-zinc-950/50 p-3">
              <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
                <label htmlFor={id} className={`flex w-full min-w-0 items-center gap-2 text-sm sm:w-auto sm:flex-1 ${can ? "text-zinc-100" : "text-zinc-400"}`}>
                  <input id={id} type="checkbox" disabled={!can || disabled} checked={can && picked.includes(k)} onChange={(e) => onToggle(k, e.target.checked)} />
                  <span className="truncate">{TRACK_LABEL[k]}</span>
                </label>
                <span className="text-xs text-zinc-300">지금 {pct(r.current)}</span>
                <span className="text-xs text-zinc-300">제안 {r.status === "hold" ? "—" : pct(r.proposed)}</span>
                <span className={`rounded-full px-2 py-0.5 text-[11px] ${r.status === "change" ? "bg-sky-500/15 text-sky-200" : r.status === "keep" ? "bg-emerald-500/10 text-emerald-200" : "bg-zinc-800 text-zinc-400"}`}>
                  {r.status === "change" ? "바꿀 수 있음" : r.status === "keep" ? "그대로 좋음" : "보류"}
                </span>
              </div>
              <p className="mt-1 text-[11px] text-zinc-500">
                {r.status === "hold" ? holdText(r.hold)
                  : `볼륨 100%에서 실측 ${lufsText(r.rawLufs)} → 제안 볼륨에서 이 트랙만 약 ${lufsText(r.trackLufsAtProposed)}(계산 추정)${r.limitedBy === "peak" ? " · 피크 상한 때문에 더 키우지 않음" : r.limitedBy === "no-amplify" ? " · 100% 위로는 키우지 않음" : ""}`}
                {mixNoteText(r.mixNotes)}
              </p>
            </li>
          );
        })}
      </ul>
      <button type="button" disabled={disabled || !picked.some((k) => isApplicable(measured.results[k]))} onClick={onApply}
        className={`${btn} border-sky-500/50 bg-sky-500/15 text-sky-100 hover:bg-sky-500/25`}>선택한 트랙 적용</button>
    </div>
  );
}
