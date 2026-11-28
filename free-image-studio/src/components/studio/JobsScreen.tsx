"use client";

import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { EngineError, type EngineJob, type Submission } from "@/lib/engine";
import { dropFromDraft } from "@/lib/studio/batch";
import { PHASE_LABEL, again, buildRows, cancelAll, cancelRow, dismissRow, replace, restart, sendMessage, summarize, type Action, type Row } from "@/lib/studio/jobsView";
import { createSaveStore, hasCrossTabLock, type SavedInfo, type Writer } from "@/lib/studio/saveStore";
import { bulkTargets, groupByBatch, type BatchGroup } from "@/lib/studio/gallery";
import { BANANA_HISTORY_URL, reencodeWebp, sendToBanana } from "@/lib/studio/sendToBanana";
import { LedgerNotice } from "./LedgerNotice";
import { TextOverlayDialog } from "./TextOverlayDialog";
import { parseSaved } from "@/lib/studio/folderView";
import { DONE_LIMIT, elapsedLabel, splitQueue, thumbTargets, timeLabel } from "@/lib/studio/queueView";
import { useDismiss } from "./useDismiss";
import { STATUS_PICKS, bulkDeleteMessage, deleteKind, deletableIds, idsByStatus, keepDeletable, toggleMany, type DeleteKind } from "@/lib/studio/bulkDelete";
import { isKind, messageOf, useEngine } from "./useEngine";
import { readJobs, runListRefresh } from "./useQueueCount";
import { jobModelBadge } from "@/lib/studio/modelBadge";

const noSubscribe = () => () => {};
const card = "rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-4";
const button = "rounded-lg bg-[var(--accent)] px-3 py-2 text-xs font-bold text-black disabled:opacity-40";
const ghost = "rounded-lg border border-[var(--line)] px-3 py-2 text-xs disabled:opacity-40";
const danger = "rounded-lg border border-red-500/60 px-3 py-2 text-xs font-bold text-red-200 disabled:opacity-40";

const ACTION_LABEL: Record<Action, string> = {
  confirm: "엔진에 확인",
  replace: "새로 맡기기",
  resend: "다시 보내기",
  discard: "기록에서 지우기",
  cancel: "취소",
  save: "저장",
  again: "다시 만들기",
  restart: "다시 시작",
  dismiss: "지우기",
};

/**
 * 미리보기 캐시 열쇠 — 회원 | 엔진 연결 범위 | 작업 번호. 지금 연결된 엔진의 완료 작업일 때만 값이 있다(Master msg_647602b44feb).
 * 열쇠가 다르면 같은 접수 번호라도 이전 연결의 그림으로 보고 그리지 않는다.
 */
export const thumbKey = (member: string, scope: string | null, r: Pick<Row, "phase" | "jobId" | "inScope">) =>
  scope && r.phase === "done" && r.jobId && r.inScope ? `${member}|${scope}|${r.jobId}` : null;
/** 늦게 끝난 fetch 응답에서 지금 값(접수 번호별 현재 전체 열쇠)을 읽기 위한 보관 — 그리기와 무관해 상태로 두지 않음 */
function createHolder<T>(init: T) {
  let v = init;
  return { set: (x: T) => void (v = x), get: () => v };
}
type Thumb = { url: string; key: string };
/**
 * 열린 편집이 지금도 유효한가 — 부르는 순간 엔진에서 직접 읽은 연결 범위·접수 소속과 연 순간의 열쇠를 함께 대조한다.
 * 화면이 적어 둔 값(live)만으로 통과하지 않는다: 3초 목록 읽기 전에 연결만 바뀐 경우도 막는다(Master msg_0c856fb8c9b8).
 */
export function editAlive(
  open: { key: string; requestId: string; jobId: string } | null,
  live: string | null,
  member: string,
  eng: { scopeId(): string | null; inCurrentScope(id: string): boolean } | null,
): boolean {
  if (!open || !eng || live !== open.key) return false;
  return eng.inCurrentScope(open.requestId) && thumbKey(member, eng.scopeId(), { phase: "done", jobId: open.jobId, inScope: true }) === open.key;
}

type DirHandle = { name: string; getFileHandle(name: string, opts: { create: boolean }): Promise<{ createWritable(): Promise<{ write(b: Blob): Promise<void>; close(): Promise<void> }> }> };
type PickerWindow = Window & { showDirectoryPicker?: (opts?: { mode?: string }) => Promise<DirHandle> };

/** mode — gallery: 카드 격자(작업 결과 갤러리) / queue: 줄 목록(작업 대기열). 기록·동작·갱신은 같다 */
export function JobsScreen({ memberId, mode = "gallery" }: { memberId: string; mode?: "gallery" | "queue" }) {
  const engine = useEngine(memberId);
  const saves = useMemo(() => (typeof window === "undefined" ? null : createSaveStore(window.localStorage, memberId)), [memberId]);
  const [subs, setSubs] = useState<Submission[]>([]);
  const [jobs, setJobs] = useState<EngineJob[] | null>(null);
  const [listError, setListError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [working, setWorking] = useState<Set<string>>(new Set());
  const [saved, setSaved] = useState<Record<string, SavedInfo>>({});
  const [thumbs, setThumbs] = useState<Record<string, Thumb>>({});
  const [now] = useState(() => createHolder(new Map<string, string | null>()));
  const [dir, setDir] = useState<DirHandle | null>(null);
  const [confirmReplace, setConfirmReplace] = useState<string | null>(null);
  // 일괄 삭제(2026-11-28) — 고른 접수 번호와 확인 창. 목록이 3초마다 바뀌므로 화면에는 지금도 지울 수 있는 것만 센다(sel)
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [confirmBulk, setConfirmBulk] = useState(false);
  // 문구 넣기 창 — 연 순간의 접수 번호·전체 열쇠(회원|연결|작업)만 기억하고, 그리는 줄은 늘 최신 목록에서 찾는다
  const [overlayOpen, setOverlayOpen] = useState<{ requestId: string; key: string } | null>(null);
  // 보기: 묶음별(기본) / 전체 — 플랜 docs/PLAN_20261125_GALLERY_SEND_OVERLAY.md A
  const [view, setView] = useState<"batch" | "all">("batch");
  // 바나나 캔버스로 보낸 뒤 「바나나 기록 열기」 링크를 보여 준다(새 창은 회원이 누를 때만)
  const [bananaSent, setBananaSent] = useState(false);
  // 탭 사이 잠금을 쓸 수 있는 브라우저인가(화면이 뜬 뒤에 본다 — 서버에서 그릴 때는 알 수 없다)
  const crossTab = useSyncExternalStore(
    noSubscribe,
    () => hasCrossTabLock(),
    () => true,
  );
  const cancelButton = useRef<HTMLButtonElement | null>(null);
  const thumbLoading = useRef(new Set<string>());
  const urls = useRef<string[]>([]);

  // fresh(기본): 처음·버튼 처리 뒤 등 명시 갱신 — 새로 읽음(같은 동기 실행에서 막 시작된 읽기만 합류). 3초 주기 갱신(false)은 같은 회원·연결의 진행 중 읽기(메뉴 숫자)에 합류.
  const refresh = useCallback(
    (explicit = true) => {
      if (!engine) return Promise.resolve();
      // 같은 회원의 갱신은 하나씩 — 도는 중 들어온 명시 갱신(취소·처리 뒤)은 끝난 뒤 현재 상태로 한 번 더(runListRefresh)
      return runListRefresh(engine, explicit, async (fresh) => {
        setSubs(engine.submissions());
        if (saves) setSaved(saves.all());
        if (!engine.isPaired()) {
          setJobs(null);
          setListError("엔진과 연결돼 있지 않습니다. 「내 PC 엔진」에서 연결해 주세요.");
          return;
        }
        try {
          // 메뉴 숫자와 같은 읽기 경로(readJobs, 읽기만) — 같은 회원·연결 읽기는 한 번만 나간다(FIS-QUEUE-BADGE)
          const got = await readJobs(engine, { fresh });
          if (got.scope !== engine.scopeId()) return; // 읽는 사이 연결이 바뀜 — 이전 연결 목록은 쓰지 않는다
          setJobs(got.jobs);
          setListError(null);
        } catch (e) {
          const m = messageOf(e, "엔진의 작업 목록을 읽지 못했습니다.");
          if (m) {
            setJobs(null);
            setListError(m);
          }
        }
      });
    },
    [engine, saves],
  );

  // 화면이 보이는 동안만 3초마다 목록을 읽는다. 읽기만 하고, 엔진에 무엇을 보내거나 다시 맡기지 않는다.
  useEffect(() => {
    void refresh();
    const t = window.setInterval(() => {
      if (document.visibilityState === "visible") void refresh(false);
    }, 3000);
    return () => window.clearInterval(t);
  }, [refresh]);

  useEffect(() => {
    const made = urls.current;
    return () => made.forEach((u) => URL.revokeObjectURL(u));
  }, []);

  const rows = useMemo(() => (engine ? buildRows(subs, jobs, { inScope: (id) => engine.inCurrentScope(id), canResend: (id) => engine.canResend(id), busy: (id) => working.has(id) }) : []), [engine, subs, jobs, working]);
  const sum = summarize(rows);
  const groups = useMemo(() => groupByBatch(rows, subs), [rows, subs]);
  const queue = useMemo(() => splitQueue(rows), [rows]);
  const scope = engine?.scopeId() ?? null;
  useEffect(() => now.set(new Map(rows.map((r) => [r.requestId, thumbKey(memberId, scope, r)]))));
  // 열린 문구 넣기 창은 지금 회원·연결과 최신 같은 작업의 열쇠가 연 순간과 같을 때만 보여 준다(바뀌면 닫힘)
  const overlayRow = useMemo(() => {
    if (!overlayOpen) return null;
    const cur = rows.find((x) => x.requestId === overlayOpen.requestId);
    return cur && thumbKey(memberId, scope, cur) === overlayOpen.key ? cur : null;
  }, [overlayOpen, rows, memberId, scope]);
  // 전환되면 이전 창 상태도 비운다(다시 같아져도 저절로 다시 열리지 않음) — 그리기 중 조건부 상태 맞추기(React 권장 방식)
  if (overlayOpen && !overlayRow) setOverlayOpen(null);
  // 지금 살아 있는 편집 열쇠 — 편집창의 늦은 저장 콜백이 쓰기 직전에 다시 본다
  const [liveOverlay] = useState(() => createHolder<string | null>(null));
  useEffect(() => liveOverlay.set(overlayRow && overlayOpen ? overlayOpen.key : null));
  // 화면에 그려도 되는 미리보기 — 지금 회원·연결·작업 열쇠와 같은 캐시만(이전 연결·다른 회원 그림은 표시 0)
  const shownThumbs = useMemo(() => {
    const o: Record<string, string> = {};
    for (const r of rows) {
      const k = thumbKey(memberId, scope, r);
      const e = thumbs[r.requestId];
      if (k && e && e.key === k) o[r.requestId] = e.url;
    }
    return o;
  }, [rows, thumbs, memberId, scope]);

  // 완료된 그림의 미리보기(엔진에서 받아 이 화면에서만 본다 — 서버로 보내지 않는다)
  useEffect(() => {
    if (!engine) return;
    // 갤러리는 지금처럼 완료 그림 전체, 대기열은 화면에 보이는 현재 엔진 소속 완료 그림만 미리 받는다(화면 밖은 요청 0, 기록은 그대로)
    const targets = mode === "queue" ? thumbTargets(queue.done, shownThumbs) : rows;
    for (const r of targets) {
      const key = thumbKey(memberId, scope, r);
      if (!key || shownThumbs[r.requestId] || thumbLoading.current.has(key)) continue;
      thumbLoading.current.add(key);
      const id = r.requestId;
      engine
        .fetchArt(r.jobId!)
        .then((blob) => {
          // 그사이 회원·연결이 바뀌었거나 같은 접수에 새 작업 번호가 생겼으면 늦은 응답 — 표시·캐시에 쓰지 않음
          if (now.get().get(id) !== key) return;
          const url = URL.createObjectURL(blob);
          urls.current.push(url);
          setThumbs((t) => {
            const old = t[id];
            if (old && old.url !== url) URL.revokeObjectURL(old.url); // 같은 접수의 이전 연결 그림 주소 정리
            return { ...t, [id]: { url, key } };
          });
        })
        .catch(() => {})
        .finally(() => thumbLoading.current.delete(key));
    }
  }, [engine, rows, thumbs, mode, queue.done, shownThumbs, memberId, scope, now]);

  const withRow = async (id: string, fn: () => Promise<string | void>) => {
    if (working.has(id)) return;
    setNotice(null);
    setWorking((w) => new Set(w).add(id));
    try {
      const msg = await fn();
      if (msg) setNotice(msg);
    } catch (e) {
      const m = messageOf(e, "처리하지 못했습니다.");
      if (m) setNotice(m);
    } finally {
      setWorking((w) => {
        const n = new Set(w);
        n.delete(id);
        return n;
      });
      void refresh();
    }
  };

  const write: Writer = async (name, blob) => {
    if (dir) {
      const file = await (await dir.getFileHandle(name, { create: true })).createWritable();
      await file.write(blob);
      await file.close();
      return;
    }
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = name;
    a.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 10_000);
  };

  const pickFolder = async () => {
    const pick = (window as PickerWindow).showDirectoryPicker;
    if (!pick) return setNotice("이 브라우저는 폴더에 바로 저장할 수 없어, 저장을 누르면 내려받기로 받습니다. 크롬 계열 브라우저에서는 폴더를 고를 수 있습니다.");
    try {
      setDir(await pick({ mode: "readwrite" }));
    } catch {
      // 고르기를 취소함
    }
  };

  const act = (row: Row, action: Action, force = false) => {
    if (!engine || !saves) return;
    const id = row.requestId;
    if (action === "replace") {
      opener.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
      return setConfirmReplace(id);
    }
    void withRow(id, async () => {
      if (action === "confirm") {
        const r = await engine.confirm(id);
        if (r.state === "accepted") return "엔진이 이 그림을 받은 것을 확인했습니다.";
        return r.reason === "otherScope" ? "엔진 연결이 바뀌어 이 접수는 확인할 수 없습니다." : "엔진 목록에 없습니다. 받지 않았을 수도 있고, 이미 그린 뒤 목록에서 지워졌을 수도 있습니다.";
      }
      if (action === "resend") {
        return sendMessage(await engine.resend(id));
      }
      // 아래 동작은 실행 직전에 지금 연결 범위·지금 목록으로 다시 확인한다(화면에 보이던 줄이 예전 것일 수 있다).
      if (action === "cancel") return void (await cancelRow(engine, id));
      if (action === "again") return sendMessage(await again(engine, id), "새로 맡겨");
      if (action === "restart") return sendMessage(await restart(engine, id), "다시 맡겨");
      if (action === "save" && row.jobId) {
        const jobId = row.jobId;
        const r = await saves.saveOnce(row, () => engine.fetchArt(jobId), write, { force });
        return r.saved ? `저장했습니다: ${r.info.name}` : `이미 저장한 그림입니다: ${r.info.name}`;
      }
      if (action === "dismiss" || action === "discard") return void (await deleteOne(id, action));
    });
  };

  /** 한 장 지우기 — 카드의 「지우기」·「기록에서 지우기」와 일괄 삭제가 같은 길을 쓴다 */
  const deleteOne = async (id: string, kind: DeleteKind): Promise<boolean> => {
    if (!engine || !saves) return false;
    if (kind === "dismiss") {
      try {
        await dismissRow(engine, id);
      } catch (e) {
        if (!isKind(e, "notFound")) throw e; // 엔진에서 이미 사라진 작업이면 기록만 지운다(연결·상태가 바뀐 경우는 멈춘다)
      }
    } else {
      // 기록만 지우기도 실행 직전 지금 상태를 다시 본다(Mac QA msg_037dc7c5dfec 반례): 화면을 그린 뒤 엔진이 받아 지금 목록에
      // 작업이 있으면 기록을 지우지 않는다 — 지우면 엔진은 계속 그리는데 화면 기록만 사라진다. 목록에 없으면(엔진 목록에 없음) 그대로 지운다.
      const sub = engine.submissions().find((s) => s.requestId === id);
      // 화면에 카드가 있었으니 기록은 있어야 한다 — 못 찾으면 읽기가 실패해 빈 목록이 온 것으로 보고 지우지 않는다(Mac QA msg_0e7daa4e87e8)
      if (!sub) throw new EngineError("invalid", "접수 기록을 다시 읽지 못해 지우지 않았습니다. 잠시 뒤 다시 골라 주세요.");
      if (sub.state === "pending") throw new EngineError("invalid", "보내는 중인 접수는 지우지 않았습니다.");
      if (sub.state === "accepted" && sub.jobId && engine.inCurrentScope(id) && (await engine.listJobs()).some((j) => j.id === sub.jobId)) {
        throw new EngineError("invalid", "그사이 엔진이 이 그림을 받아 기록을 지우지 않았습니다. 목록을 확인한 뒤 다시 골라 주세요.");
      }
    }
    // 받았는지 모르는 접수는 사용자가 「기록에서 지우기」를 고른 것이므로 지운다(엔진이 그렸다면 엔진 창에 남는다).
    if (await engine.forget(id, { force: true })) {
      saves.forget(id);
      // 맡기다 만 묶음에서 이 접수 번호의 장을 뺀다(지운 그림이 「이어서 맡기기」로 되살아나지 않게). 내용이 같은 다른 장은 그대로다.
      dropFromDraft(window.localStorage, memberId, id);
      return true;
    }
    return false;
  };

  // 확인 창이 열리면 「그만두기」로 포커스를 옮긴다. Esc로 닫고, 닫히면 창을 연 버튼으로 돌려준다(공용 훅 —
  // 다른 창·메뉴와 겹쳐 열려 있어도 Esc 한 번에 맨 위 하나만 닫힌다). 연 버튼은 줄마다 달라 누르는 순간 기억한다.
  const opener = useDismiss<HTMLElement>(!!confirmReplace, () => setConfirmReplace(null));
  // 문구 넣기 창: Esc로 닫고, 닫히면 그 창을 연 카드의 버튼으로 초점을 돌린다
  const overlayOpener = useDismiss<HTMLElement>(!!overlayRow, () => setOverlayOpen(null));
  useEffect(() => {
    if (confirmReplace) cancelButton.current?.focus();
  }, [confirmReplace]);

  const doReplace = (id: string) => {
    if (!engine || !saves) return;
    setConfirmReplace(null);
    void withRow(id, async () => {
      const r = await replace(engine, id, true);
      saves.forget(id);
      // 옛 접수 번호의 장을 묶음에서 뺀다(새로 맡긴 그림은 새 접수 번호라 묶음과 무관하다).
      dropFromDraft(window.localStorage, memberId, id);
      return sendMessage(r, "새로 맡겨");
    });
  };

  const stopAll = () => {
    if (!engine || !jobs) return;
    void withRow("__all__", async () => {
      const r = await cancelAll(engine);
      return `${r.cancelled}개를 멈췄습니다${r.failed ? ` (${r.failed}개는 멈추지 못했습니다)` : ""}. 다시 그리려면 줄마다 「다시 시작」을 눌러 주세요.`;
    });
  };

  // 일괄 삭제 — 고른 것 가운데 지금도 지울 수 있는 것만(sel). 한 장씩 차례로, 실행 직전 다시 확인해 그사이 진행 중이 된 것은 건너뛴다.
  const sel = useMemo(() => keepDeletable(selected, rows), [selected, rows]);
  const allIds = useMemo(() => deletableIds(rows), [rows]);
  const bulkBusy = working.has("__bulkdel__");
  const bulkCancel = useRef<HTMLButtonElement | null>(null);
  // 확인 창을 여는 버튼은 「선택한 N개 삭제」 하나라 그 버튼에 ref를 붙인다 — 닫히면(Esc 포함) 그 버튼으로 초점이 돌아간다
  const bulkOpener = useDismiss<HTMLButtonElement>(confirmBulk, () => setConfirmBulk(false));
  useEffect(() => {
    if (confirmBulk) bulkCancel.current?.focus();
  }, [confirmBulk]);

  const doBulkDelete = () => {
    if (!engine || !saves) return;
    const targets = rows.filter((r) => sel.has(r.requestId)).map((r) => ({ id: r.requestId, kind: deleteKind(r) }));
    setConfirmBulk(false);
    void withRow("__bulkdel__", async () => {
      let deleted = 0;
      let skipped = 0;
      let failed = 0;
      for (const t of targets) {
        if (!t.kind) {
          skipped++;
          continue;
        }
        try {
          if (await deleteOne(t.id, t.kind)) deleted++;
          else skipped++;
        } catch (e) {
          // 끝난 작업이 아니게 됐거나 연결이 바뀌면 지우지 않는다(건너뜀). 그 밖의 오류만 실패로 센다. 한 장이 실패해도 나머지는 계속한다.
          if (isKind(e, "invalid") || isKind(e, "stale")) skipped++;
          else failed++;
        }
      }
      setSelected(new Set());
      return bulkDeleteMessage({ deleted, skipped, failed });
    });
  };

  const saveGroup = (g: BatchGroup) => {
    if (!engine || !saves) return;
    const targets = bulkTargets(g, saved);
    if (!targets.length) return;
    void withRow(`__bulk__${g.key}`, async () => {
      let ok = 0;
      let skip = 0;
      let fail = 0;
      for (const r of targets) {
        const jobId = r.jobId!;
        try {
          const res = await saves.saveOnce(r, () => engine.fetchArt(jobId), write);
          if (res.saved) ok++;
          else skip++;
        } catch {
          fail++; // 한 장이 실패해도 나머지는 계속 저장한다
        }
      }
      return `「${g.label}」 묶음: ${ok}장 저장${skip ? ` · 이미 저장한 ${skip}장 건너뜀` : ""}${fail ? ` · ${fail}장 저장 실패(그 장의 「저장」을 다시 눌러 주세요)` : ""}`;
    });
  };

  // 완성 그림 1장을 바나나 캔버스로(회원이 누를 때만, 한 번만 보냄 — 응답을 못 받아도 다시 보내지 않음)
  const sendBanana = (r: Row) => {
    if (!engine || !r.jobId) return;
    const jobId = r.jobId;
    setBananaSent(false);
    void withRow(`banana:${r.requestId}`, async () => {
      const res = await sendToBanana(fetch, await engine.fetchArt(jobId), r.title, reencodeWebp);
      if (!res.ok) {
        if (res.unsure) setBananaSent(true); // 저장됐는지 모르면 바나나 기록을 열어 확인하게 링크를 보여 준다
        return res.error;
      }
      setBananaSent(true);
      return `「${r.title}」을(를) 바나나 캔버스 기록에 보냈습니다. 보낸 그림은 바나나 캔버스 서버에 저장되어 회원님 저장공간에 포함됩니다.`;
    });
  };

  const overlayJob = overlayRow?.jobId;
  const overlayLoad = useCallback(() => (engine && overlayJob ? engine.fetchArt(overlayJob) : Promise.reject(new Error("엔진 없음"))), [engine, overlayJob]);

  const activeJobs = (jobs ?? []).filter((j) => j.status === "queued" || j.status === "running").length;
  // 접수 번호 → 맡길 때 고른 구성(모델 배지용, 이 브라우저 접수 기록에서만)
  const variantOf = useMemo(() => new Map(subs.map((s) => [s.requestId, s.task.variantId])), [subs]);

  const renderInfo = (r: Row) => (
    <div className="min-w-0 flex-1">
      <div className="flex flex-wrap items-center gap-2">
        <b className="text-sm">{r.title}</b>
        <span className="rounded-full border border-[var(--line)] px-2 py-0.5 text-xs">{PHASE_LABEL[r.phase]}</span>
        {r.width && r.height && (
          <span className="text-xs text-[var(--muted)]">
            {r.width}×{r.height}
          </span>
        )}
        {saved[r.requestId] && <span className="text-xs text-[var(--accent)]">저장함</span>}
      </div>
      <p className="mt-1 line-clamp-2 break-words text-xs text-[var(--muted)]" title={r.prompt}>
        {r.prompt}
      </p>
      {r.stage && (r.phase === "queued" || r.phase === "running") && <p className="mt-1 text-xs">{r.stage}</p>}
      {/* 대기열 보기는 모델·걸린 시간을 윗줄 배지로 보여 주므로(renderRow) 여기서는 갤러리 보기만 */}
      {mode !== "queue" && r.phase === "done" && r.result?.seconds != null && <p className="mt-1 text-xs text-[var(--muted)]">{r.result.model ? `${r.result.model} · ` : ""}{r.result.seconds}초</p>}
      {/* 엔진 0.8.9 그림 저장 폴더 — 엔진이 바로 저장했으면 이름, 실패면 이유(그림은 엔진에 남아 아래 「저장」으로 받을 수 있음, 계약 §11) */}
      {r.phase === "done" &&
        (() => {
          const sv = parseSaved(r.result);
          if (!sv) return null;
          return sv.kind === "saved" ? (
            <p className="mt-1 break-words text-xs text-[var(--accent)]">💾 저장 폴더에 저장됨{sv.name ? ` · ${sv.name}` : ""}</p>
          ) : (
            <p className="mt-1 break-words text-xs text-amber-200">⚠ 저장 폴더에 저장하지 못했습니다 — {sv.message}. 아래 「저장」으로 받을 수 있습니다.</p>
          );
        })()}
      {r.error && <p className="mt-1 text-xs text-red-300">{r.error}</p>}
      {r.phase === "unknown" && <p className="mt-1 text-xs text-amber-200">엔진이 이 그림을 받았는지 확인하지 못했습니다. 자동으로 다시 맡기지 않습니다.</p>}
      {r.phase === "gone" && !r.error && <p className="mt-1 text-xs text-amber-200">엔진 목록에서 지워졌거나 정리된 작업입니다.</p>}
      <div className="mt-3 flex flex-wrap gap-2">
        {r.actions.map((a) => {
          const resave = a === "save" && !!saved[r.requestId];
          return (
            <button key={a} type="button" onClick={() => act(r, a, resave)} disabled={working.has(r.requestId)} className={a === "save" || a === "confirm" || a === "resend" ? button : ghost}>
              {resave ? "다시 저장" : ACTION_LABEL[a]}
            </button>
          );
        })}
      {!!thumbKey(memberId, scope, r) && (
        <button type="button" onClick={() => sendBanana(r)} disabled={working.has(`banana:${r.requestId}`)} className={ghost} title="이 그림을 바나나 캔버스 기록으로 보내 편집합니다">
          {working.has(`banana:${r.requestId}`) ? "보내는 중…" : "🍌 바나나 캔버스로"}
        </button>
      )}
      {!!thumbKey(memberId, scope, r) && (
        <button
          type="button"
          onClick={(e) => {
            overlayOpener.current = e.currentTarget;
            setOverlayOpen({ requestId: r.requestId, key: thumbKey(memberId, scope, r)! });
          }}
          className={ghost}
          title="이 그림 위에 한글 문구를 넣어 새 파일로 저장합니다(원본은 그대로)"
        >
          ✍️ 문구 넣기
        </button>
      )}
      </div>
    </div>
  );

  const renderCard = (r: Row) => (
    <li key={r.requestId} className={`${card} flex flex-col gap-3 ${sel.has(r.requestId) ? "ring-2 ring-red-400/70" : ""}`}>
      {deleteKind(r) && (
        <label className="flex min-h-10 w-fit cursor-pointer items-center gap-2 pr-2 text-xs">
          <input type="checkbox" checked={sel.has(r.requestId)} disabled={bulkBusy} onChange={() => setSelected((s) => toggleMany(s, [r.requestId]))} aria-label={`${r.title} 삭제 대상으로 선택`} className="h-4 w-4" />
          삭제 선택
        </label>
      )}
      <div className="flex aspect-square w-full items-center justify-center overflow-hidden rounded-xl bg-[var(--line)]">
        {shownThumbs[r.requestId] ? (
          // eslint-disable-next-line @next/next/no-img-element -- 엔진에서 받은 그림(blob 주소)이라 이미지 최적화 대상이 아니다
          <img src={shownThumbs[r.requestId]} alt={`${r.title} 미리보기`} className="h-full w-full object-contain" />
        ) : (
          <span className="text-xs text-[var(--muted)]">{PHASE_LABEL[r.phase]}</span>
        )}
      </div>
      {renderInfo(r)}
    </li>
  );

  // 작업 대기열 한 줄 — 작은 미리보기(누르면 크게) · 넣은 시각 · 걸린 시간 + 갤러리와 같은 설명·버튼
  const renderRow = (r: Row) => {
    const took = r.phase === "done" ? elapsedLabel(r.result?.seconds) : "";
    // 어떤 모델로 그렸나 — 「걸린 시간」 배지 오른쪽(2026-11-28 주인님 캡처). 완료는 엔진이 쓴 모델, 그 전엔 고른 구성
    const mb = jobModelBadge(r.phase, r.result?.model, variantOf.get(r.requestId));
    return (
      <li key={r.requestId} className={`${card} flex flex-col gap-3 sm:flex-row`}>
        <div className="flex h-24 w-24 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-[var(--line)]">
          {shownThumbs[r.requestId] ? (
            <a href={shownThumbs[r.requestId]} target="_blank" rel="noreferrer" title="크게 보기" className="block h-full w-full">
              {/* eslint-disable-next-line @next/next/no-img-element -- 엔진에서 받은 그림(blob 주소) */}
              <img src={shownThumbs[r.requestId]} alt={`${r.title} 미리보기`} className="h-full w-full object-cover" />
            </a>
          ) : (
            <span className="px-1 text-center text-xs text-[var(--muted)]">{PHASE_LABEL[r.phase]}</span>
          )}
        </div>
        <div className="min-w-0 flex-1">
          <p className="flex flex-wrap items-center gap-2 text-xs text-[var(--muted)]">
            <span>넣은 시각 {timeLabel(r.at)}</span>
            {took && <span className="rounded-full border border-[var(--accent)]/50 px-2 py-0.5 font-bold text-[var(--accent)]">⏱ {took}</span>}
            {mb && (
              <span
                data-testid="job-model-badge"
                title={mb.kind === "used" ? "엔진이 이 그림에 쓴 모델" : mb.kind === "picked" ? "맡길 때 고른 모델" : "엔진이 알아서 고릅니다"}
                className={`rounded-full border px-2 py-0.5 font-bold ${mb.kind === "used" ? "border-emerald-400/60 bg-emerald-500/15 text-emerald-200" : mb.kind === "picked" ? "border-sky-400/50 text-sky-200" : "border-[var(--line)] text-[var(--muted)]"}`}
              >
                🎨 {mb.text}
              </span>
            )}
          </p>
          {renderInfo(r)}
        </div>
      </li>
    );
  };

  return (
    <div className="mx-auto max-w-6xl space-y-4">
      <LedgerNotice key={memberId} engine={engine} onChange={() => void refresh()} />
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold">{mode === "queue" ? "📋 작업 대기열" : "🖼 작업 결과 갤러리"}</h1>
          {mode === "queue" && (
            <p className="mt-1 text-sm text-[var(--muted)]">「이미지 생성」에서 맡긴 그림을 내 PC 엔진이 하나씩 차례로 그립니다. 이 창을 닫아도 엔진이 계속 그리고, 다시 들어오면 완성된 그림이 여기와 「작업 결과 갤러리」에 남습니다.</p>
          )}
          <p className="mt-1 text-sm text-[var(--muted)]">
            전체 {sum.total} · 완료 {sum.done} · 진행 {sum.active} · 실패·취소 {sum.failed}
            {sum.needCheck > 0 && ` · 확인 필요 ${sum.needCheck}`}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {mode === "gallery" && (
          <span role="group" aria-label="보기" className="inline-flex overflow-hidden rounded-lg border border-[var(--line)] text-xs">
            {(["batch", "all"] as const).map((v) => (
              <button key={v} type="button" aria-pressed={view === v} onClick={() => setView(v)} className={`px-3 py-2 ${view === v ? "bg-[var(--accent)] font-bold text-black" : ""}`}>
                {v === "batch" ? "🗂 묶음별" : "▦ 전체"}
              </button>
            ))}
          </span>
          )}
          <button type="button" onClick={() => void pickFolder()} className={ghost}>
            📁 {dir ? `저장 폴더: ${dir.name}` : "저장 폴더 고르기"}
          </button>
          <button type="button" onClick={stopAll} disabled={!activeJobs || working.has("__all__")} className={ghost}>
            ⏹ 모두 멈추기
          </button>
        </div>
      </header>

      {sum.total > 0 && (
        <div className="h-2 overflow-hidden rounded-full bg-[var(--line)]" role="progressbar" aria-valuemin={0} aria-valuemax={sum.total} aria-valuenow={sum.done} aria-label="완료한 그림">
          <div className="h-full bg-[var(--accent)]" style={{ width: `${(sum.done / sum.total) * 100}%` }} />
        </div>
      )}

      {listError && (
        <p role="alert" className="rounded-xl border border-amber-500/40 bg-amber-500/10 p-3 text-sm text-amber-100">
          {listError}{" "}
          <Link href="/engine" className="underline">
            내 PC 엔진으로 가기
          </Link>
        </p>
      )}
      {notice && (
        <p aria-live="polite" className="rounded-xl border border-[var(--line)] bg-[var(--surface)] p-3 text-sm">
          {notice}
          {bananaSent && (
            <>
              {" "}
              <a href={BANANA_HISTORY_URL} target="_blank" rel="noreferrer" className="font-bold text-[var(--accent)] underline">
                🍌 바나나 기록 열기
              </a>
            </>
          )}
        </p>
      )}

      {overlayRow && engine && overlayRow.jobId && (
        <TextOverlayDialog
          key={overlayOpen?.key ?? overlayRow.requestId}
          row={overlayRow}
          load={overlayLoad}
          write={write}
          alive={((open) => () => editAlive(open, liveOverlay.get(), memberId, engine))(
            overlayOpen && overlayRow.jobId ? { key: overlayOpen.key, requestId: overlayRow.requestId, jobId: overlayRow.jobId } : null,
          )}
          onClose={() => setOverlayOpen(null)}
          onSaved={(m) => {
            setOverlayOpen(null);
            setBananaSent(false);
            setNotice(m);
          }}
        />
      )}

      {confirmReplace && (
        <section role="alertdialog" aria-modal="false" aria-labelledby="replace-title" aria-describedby="replace-desc" className={`${card} border-amber-500/60`}>
          <h2 id="replace-title" className="text-sm font-bold">
            같은 그림이 두 번 나올 수 있습니다
          </h2>
          <p id="replace-desc" className="mt-2 text-sm text-[var(--muted)]">엔진이 이 그림을 받았는지 확인하지 못했습니다. 이미 받아서 그렸다면, 새로 맡기면 같은 그림을 한 번 더 그립니다. 그래도 새로 맡길까요?</p>
          <div className="mt-3 flex gap-2">
            <button type="button" onClick={() => doReplace(confirmReplace)} className={button}>
              새로 맡기기
            </button>
            <button type="button" ref={cancelButton} onClick={() => setConfirmReplace(null)} className={ghost}>
              그만두기
            </button>
          </div>
        </section>
      )}

      {confirmBulk && (
        <section role="alertdialog" aria-modal="false" aria-labelledby="bulk-title" aria-describedby="bulk-desc" className={`${card} border-red-500/60`}>
          <h2 id="bulk-title" className="text-sm font-bold">
            선택한 {sel.size}개를 지울까요?
          </h2>
          <p id="bulk-desc" className="mt-2 text-sm text-[var(--muted)]">
            끝난 작업은 엔진 목록과 이 브라우저 기록에서, 확인이 필요한 접수는 이 브라우저 기록에서 지웁니다. 지운 기록은 되돌릴 수 없습니다. 이미 저장해 둔 그림 파일은 PC 폴더에 그대로 남습니다.
          </p>
          <div className="mt-3 flex gap-2">
            <button type="button" onClick={doBulkDelete} disabled={!sel.size} className={danger}>
              🗑 {sel.size}개 지우기
            </button>
            <button type="button" ref={bulkCancel} onClick={() => setConfirmBulk(false)} className={ghost}>
              그만두기
            </button>
          </div>
        </section>
      )}

      {mode === "gallery" && rows.length > 0 && (
        <section aria-label="여러 개 지우기" className={`${card} space-y-2`}>
          <div className="flex flex-wrap items-center gap-2">
            <button type="button" onClick={() => setSelected((s) => toggleMany(s, allIds))} disabled={!allIds.length || bulkBusy} aria-pressed={allIds.length > 0 && sel.size === allIds.length} className={ghost}>
              {allIds.length > 0 && sel.size === allIds.length ? "☑ 전체 해제" : `☐ 전체 선택(${allIds.length})`}
            </button>
            {STATUS_PICKS.map((p) => {
              const ids = idsByStatus(rows, p.id);
              return (
                <button key={p.id} type="button" onClick={() => setSelected(new Set(ids))} disabled={!ids.length || bulkBusy} className={ghost}>
                  {p.label}({ids.length})
                </button>
              );
            })}
            <button type="button" onClick={() => setSelected(new Set())} disabled={!sel.size || bulkBusy} className={ghost}>
              선택 해제
            </button>
            <button type="button" ref={bulkOpener} onClick={() => setConfirmBulk(true)} disabled={!sel.size || bulkBusy} className={danger}>
              {bulkBusy ? "지우는 중…" : `🗑 선택한 ${sel.size}개 삭제`}
            </button>
          </div>
          <p className="text-xs text-[var(--muted)]">대기 중·그리는 중인 그림은 「취소」한 뒤에 지울 수 있습니다. 「완료만」 같은 버튼은 그 상태만 새로 고릅니다.</p>
        </section>
      )}

      {mode === "queue" ? (
        <div className="space-y-6">
          <section aria-labelledby="q-active" className="space-y-3">
            <h2 id="q-active" className="text-sm font-bold">
              ⏱ 대기·진행 {queue.active.length}개{activeJobs > 0 && <span className="ml-2 text-xs font-normal text-[var(--muted)]">엔진이 차례로 그리는 중</span>}
            </h2>
            {queue.active.length === 0 ? (
              <p className={`${card} text-center text-sm text-[var(--muted)]`}>
                기다리는 작업이 없습니다.{" "}
                <Link href="/create" className="font-bold text-[var(--accent)] underline">
                  이미지 생성
                </Link>
                에서 맡겨 주세요.
              </p>
            ) : (
              <ul className="space-y-3">{queue.active.map(renderRow)}</ul>
            )}
          </section>
          <section aria-labelledby="q-done" className="space-y-3">
            <h2 id="q-done" className="text-sm font-bold">
              ✅ 끝난 작업 {queue.doneTotal}개<span className="ml-2 text-xs font-normal text-[var(--muted)]">최근 {DONE_LIMIT}개까지 보입니다</span>
            </h2>
            {queue.done.length === 0 ? <p className={`${card} text-sm text-[var(--muted)]`}>아직 끝난 작업이 없습니다.</p> : <ul className="space-y-3">{queue.done.map(renderRow)}</ul>}
          </section>
        </div>
      ) : rows.length === 0 ? (
        <section className={card}>
          <p className="text-sm text-[var(--muted)]">아직 맡긴 그림이 없습니다.</p>
          <Link href="/create" className={`${button} mt-3 inline-block`}>
            🎨 만들러 가기
          </Link>
        </section>
      ) : (
        // 카드 그리드(무료음악 「내 앨범」 방식, 2026-11-24 주인님 결정 B) — 기능·버튼은 예전 줄 목록과 같다.
        // 묶음별 보기(2026-11-25): 맡길 때 적은 묶음 표시로 묶고, 묶음마다 완성 그림을 한꺼번에 저장한다.
        view === "all" ? (
          <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">{rows.map(renderCard)}</ul>
        ) : (
          <div className="space-y-6">
            {groups.map((g) => {
              const n = bulkTargets(g, saved).length;
              return (
                <section key={g.key} aria-label={`${g.label} 묶음`} className="space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--line)] pb-2">
                    <div>
                      <h2 className="text-sm font-bold">🗂 {g.label}</h2>
                      <p className="text-xs text-[var(--muted)]">
                        {new Date(g.at).toLocaleString("ko-KR", { month: "numeric", day: "numeric", hour: "2-digit", minute: "2-digit" })} · 전체 {g.counts.total} · 완료 {g.counts.done} · 진행 {g.counts.active} · 실패·취소 {g.counts.failed}
                        {g.counts.needCheck > 0 && ` · 확인 필요 ${g.counts.needCheck}`}
                      </p>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {(() => {
                        const ids = deletableIds(g.rows);
                        const all = ids.length > 0 && ids.every((id) => sel.has(id));
                        return (
                          <button type="button" onClick={() => setSelected((s) => toggleMany(s, ids))} disabled={!ids.length || bulkBusy} aria-pressed={all} className={ghost}>
                            {all ? "☑ 이 묶음 선택 해제" : `☐ 이 묶음 전체 선택(${ids.length})`}
                          </button>
                        );
                      })()}
                      <button type="button" onClick={() => saveGroup(g)} disabled={!n || working.has(`__bulk__${g.key}`)} className={button}>
                        {working.has(`__bulk__${g.key}`) ? "저장하는 중…" : n ? `✅ 완성 그림 모두 저장(${n}장)` : "저장할 새 그림 없음"}
                      </button>
                    </div>
                  </div>
                  <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">{g.rows.map(renderCard)}</ul>
                </section>
              );
            })}
          </div>
        )
      )}

      {!crossTab && (
        <p className="rounded-xl border border-amber-500/40 bg-amber-500/10 p-3 text-xs text-amber-100">
          이 브라우저는 여러 탭이 동시에 저장하는 것을 막지 못합니다. 이 화면을 탭 두 개에 띄워 같은 그림을 동시에 저장하면 두 번 저장될 수 있으니, 저장은 한 탭에서만 해 주세요.
        </p>
      )}
      <p className="text-xs text-[var(--muted)]">그림과 설명은 회원님 PC와 이 브라우저에만 있습니다. 이 화면의 기록은 이 브라우저에 보관되며, 엔진은 그린 그림 파일을 하루 동안 보관합니다. 필요한 그림은 저장해 두세요.</p>
    </div>
  );
}
