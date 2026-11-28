"use client";

// 「💻 내 PC 엔진」 — 무료음악 자동화의 내 PC 엔진 화면(free-music-studio/src/app/(dashboard)/engine, components/engine/*)을 참고해
// 그림 사이트가 쓸 수 있는 부분만 옮겼다(2026-11-24 주인님 「무료음악 자동화 어떻게 구현했나 참고해」).

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { isLegacyFamily, wantsAllFamilies } from "@/lib/studio/modelFamilies";

import type { ModelState, ModelVariant } from "@/lib/studio/presets";
import { SPEC_NOTICE_8GB } from "@/lib/studio/notices";
import { loadLatestEngine, newerThan, type LatestEngine } from "@/lib/studio/engineDownload";
import { createModelReader } from "@/lib/studio/modelReader";
import { AUTO_CHECK_TRIES, deleteSequential, noteSummary, readAtGeneration, recoverListed, shouldAutoCheck, type DeleteNote } from "@/lib/studio/engineActions";
import { folderError, folderLabel, moveBusy, moveHold, moveLine, parseOutput, parseRoot, rootSummary, shownPath, type OutputInfo } from "@/lib/studio/folderView";
import { engineCards, gb, parsePc, recommended, storageGroups, variantOptions, variantVerdict, type PcInfo } from "@/lib/studio/engineView";
import { ModelStorageTable, PcCheckView, PcProtectionNotice, SectionHead, SpeedTable, StorageView } from "./EnginePanels";
import { isKind, messageOf, useEngine } from "./useEngine";

const card = "rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-5";
const button = "rounded-xl bg-[var(--accent)] px-4 py-2.5 text-sm font-bold text-black disabled:opacity-40";
const ghost = "rounded-xl border border-[var(--line)] px-3 py-1.5 text-xs disabled:opacity-40";
const setupCard = `${card} border-[var(--accent)]/30 bg-gradient-to-b from-[var(--accent)]/5 to-[var(--surface)]`;

/** 엔진 0.8.7부터 오는 폴더 옮기기 진행 칸(0.8.6에는 없음) */
type EngineModels = ModelState & { moving?: { done?: number; total?: number } | null; moveFailed?: boolean; folderShown?: string };

function reportedModelFolder(version: string, models: EngineModels | null): string {
  if (!/^\d+\.\d+\.\d+$/.test(version) || newerThan("0.9.1", version) || !models || models.reason || models.moving || models.moveFailed) return "";
  const move = parseRoot(models)?.move;
  if (move && move.state !== "idle") return "";
  return shownPath(models.folderShown);
}
/** 이 모델 상태에서 폴더 쓰기를 막아야 하는가 — 그림 폴더 옮기는 중·루트 옮기기 진행·모르는 상태·확인 필요 */
const lockedBy = (m: EngineModels | null) => {
  const mv = parseRoot(m)?.move;
  return !!m?.moving || moveBusy(mv) || moveHold(mv);
};
/** 이동이 실제로 끝나 정상인가 — 옮기는 중 아님·지난 그림 폴더 옮기기 실패 표시 없음·루트 이동 idle(또는 루트 기능 없음) */
const moveClean = (m: EngineModels | null) => {
  if (!m || lockedBy(m) || m.moveFailed) return false;
  const st = parseRoot(m)?.move.state;
  return !st || st === "idle";
};
type Msg = { ok: boolean; text: string; place?: "top" | "folder"; src?: "move" };
/** 자동 진행 확인이 띄운 이동 실패·보류 안내(src move, ok false)만 지운다 — 다른 오류·성공·삭제·폴더 변경 안내는 그대로 */
const dropMoveNotice = (x: Msg | null) => (x && x.src === "move" && !x.ok ? null : x);
/** 고른 폴더는 **고르기 시작한 때의** 연결 세대·잠금 진입 횟수와 묶는다(그 뒤 재연결·잠금이 있었으면 쓰지 않음) */
type Ticket = { gen: number; epoch: number };
type Pick = { pickId: string; name: string; drive: string; shown?: string } & Ticket;
/**
 * 최신 잠금 보관 — 그리기와 무관한 값이라 상태로 두지 않고 함수로만 다룬다(Master msg_955fd70a5e4e).
 * begin(): 모델 읽기를 시작할 때 순번을 받는다. apply(순번, 잠금): 더 늦게 시작한 읽기가 이미 적었으면 무시(늦게 온 옛 응답이 새 잠금을 덮지 않음).
 * epoch(): 잠금에 들어간 횟수 — 잠금이 한 번이라도 적히면 늘어나, 그 전에 시작한 선택·확인은 상태가 돌아와도 무효.
 * claim(순번): 화면 상태(엔진 정보·연결·모델·저장 폴더·오류)를 쓰기 직전 — 더 늦게 시작한 읽기가 이미 썼으면 false(오래된 읽기는 화면을 덮지 않음).
 * current(순번): 지금도 가장 새로 쓴 읽기인가(오류 한 줄처럼 차지하지 않고 쓰는 곳에서 확인).
 */
function createLatch() {
  let locked = false;
  let epoch = 0;
  let seq = 0;
  let applied = 0;
  return {
    begin: () => ++seq,
    apply: (n: number, x: boolean) => {
      if (n < applied) return false;
      applied = n;
      if (x) epoch++;
      locked = x;
      return true;
    },
    claim: (n: number) => {
      if (n < applied) return false;
      applied = n;
      return true;
    },
    current: (n: number) => n >= applied,
    get: () => locked,
    epoch: () => epoch,
  };
}
const LATE_PICK = "고르는 동안 엔진 상태나 연결이 바뀌어 고른 폴더를 쓰지 않았습니다. 상태를 확인한 뒤 폴더를 다시 골라 주세요.";
const STALE_PICK = "상태가 바뀌어 고른 폴더를 보내지 않았습니다. 상태를 확인한 뒤 폴더를 다시 골라 주세요.";


export function EngineScreen({ memberId }: { memberId: string }) {
  const engine = useEngine(memberId);
  const [latest, setLatest] = useState<LatestEngine | null | undefined>(undefined);
  const [mine, setMine] = useState<string | null | undefined>(undefined);
  const [stage, setStage] = useState("");
  const [paired, setPaired] = useState(false);
  // 엔진 상태를 처음 읽었는가 — 읽기 전에는 「연결하면…」 안내 대신 「확인하는 중」(무료음악처럼 들어가자마자 상태가 보이게)
  const [statusRead, setStatusRead] = useState(false);
  const [models, setModels] = useState<EngineModels | null>(null);
  const [busy, setBusy] = useState("");
  // place: 「top」이면 맨 위 「이 PC 검사 · 그림 모델 고르기」 칸에, 아니면 아래 「그림 모델」 칸에 결과 한 줄을 보인다
  const [msg, setMsg] = useState<Msg | null>(null);
  // 맨 위 「그림 모델 구성」 고르기(무료음악 「ACE-Step 음악 모델 구성」과 같은 방식) · 엔진별 「받은 모델 지우기」 확인
  const [sel, setSel] = useState<string | null>(null);
  // 엔진 0.8.9 모델 루트·그림 저장 폴더(계약 §10) — 고른 폴더는 확인 뒤에만 보냄(선택 번호 목적별 1회, 재시도 0)
  const [output, setOutput] = useState<OutputInfo | null>(null);
  const [rootPick, setRootPick] = useState<Pick | null>(null);
  const [outPick, setOutPick] = useState<Pick | null>(null);
  const [askFamily, setAskFamily] = useState<string | null>(null);
  // 연결된 엔진이 관리 기능을 가졌으면 한 번 자동으로 PC 검사(무료음악처럼 버튼 없이 바로 보이게). 다시 하려면 「다시 검사」
  const [autoTries, setAutoTries] = useState(0);
  // 마지막 「받은 모델 지우기」 결과 — 목록 확인에 실패했으면 「다시 확인」으로 목록만 다시 읽어 그 부분만 정리한다
  const [delNote, setDelNote] = useState<DeleteNote | null>(null);
  // 지우기 결과를 보일 자리 — 맨 위 「사용할 그림 엔진」에서 지웠으면 맨 위, 아래 저장 공간 표에서 지웠으면 표 아래
  const [delWhere, setDelWhere] = useState<"top" | "table">("top");
  // 엔진 0.8.7(PR-C)부터: PC 검사·모델 지우기·폴더 옮기기 — 엔진이 features에 image-manage를 알려 줄 때만 칸을 연다
  const [features, setFeatures] = useState<string[]>([]);
  const [pc, setPc] = useState<PcInfo | null>(null);
  const [askDelete, setAskDelete] = useState<string | null>(null);
  const [picked, setPicked] = useState<Pick | null>(null);
  const [moveMode, setMoveMode] = useState<"move" | "fresh">("move");
  // 폴더 옮기기는 엔진이 뒤에서 한다 — 접수 직후부터 끝·실패·연결 해제·화면 이탈까지 상태만 읽는다(GET만, 다시 보내지 않음)
  const [watchMove, setWatchMove] = useState(false);
  // 진행 보기를 실패로 멈췄는가(엔진이 아직 「옮기는 중」이라고 남겨 둬도 다시 돌지 않게). 「다시 확인」·새 옮기기 때 푼다
  const [pollOff, setPollOff] = useState(false);
  // 그림 모델 상태 읽기 공유기 — 자동 진행 보기와 「다시 확인」이 진행 중 GET 하나를 함께 기다리고,
  // 연결 해제·회원 전환·화면 이탈 때 세대를 바꿔 그 전에 나간 읽기의 늦은 응답을 버린다(lib/studio/modelReader.ts)
  const [reader] = useState(() => createModelReader<EngineModels>());
  // 최신 잠금 상태 — 상태를 읽을 때마다 바로 갱신하고, 확인 실행 함수가 누른 순간 다시 본다(다시 그리기 전 클릭도 막음, Master msg_674ff7f09c93)
  const [lock] = useState(createLatch);
  useEffect(() => () => reader.reset(), [reader, engine]);
  // 연결 코드(2026-11-24 주인님 「시작하기는 불필요한 메뉴」 → 무료음악 내 PC 엔진처럼 연결을 이 화면에)
  const [code, setCode] = useState("");

  useEffect(() => {
    let alive = true;
    void loadLatestEngine().then((l) => {
      if (alive) setLatest(l);
    });
    return () => {
      alive = false;
    };
  }, []);

  // 돌려주는 값: ok = 그림 모델 목록 GET 성공 / failed = 읽지 못함(엔진 꺼짐·연결 필요·오류) / stale = 그사이 연결·세대가 바뀜
  const refresh = useCallback(async (): Promise<"ok" | "failed" | "stale"> => {
    if (!engine) return "failed";
    const g = reader.generation;
    const n = lock.begin();
    try {
      const s = await engine.getStatus();
      if (g !== reader.generation) return "stale"; // 그사이 연결을 끊었거나 화면을 떠났다
      if (!lock.claim(n)) return "stale"; // 더 늦게 시작한 읽기가 이미 화면을 썼다 — 엔진 정보도 덮지 않음
      setMine(s?.version ?? null);
      setStage(typeof (s as { stage?: unknown } | null)?.stage === "string" ? ((s as { stage: string }).stage).slice(0, 80) : "");
      setFeatures(Array.isArray(s?.features) ? s.features.filter((f): f is string => typeof f === "string") : []);
      setStatusRead(true);
      let isPaired = engine.isPaired();
      let m: EngineModels | null = null;
      if (s && isPaired) {
        const r = await reader.read(() => engine.getImageModels({ all: wantsAllFamilies(s.features) }) as Promise<EngineModels>);
        if (r.stale) return "stale"; // 연결 해제 뒤 늦게 온 응답 — 화면을 되돌리지 않는다
        if (r.ok) m = r.value;
        else if (isKind(r.error, "needPair")) isPaired = false;
        else {
          const text = messageOf(r.error, "그림 모델 목록을 읽지 못했습니다.");
          if (text && lock.current(n)) setMsg({ ok: false, text });
        }
      }
      if (g !== reader.generation) return "stale";
      // 모델 판정은 그림 저장 폴더 GET을 기다리기 전에 바로 잠금에 적고 열린 확인창을 닫는다
      if (m) {
        if (!lock.apply(n, lockedBy(m))) return "stale"; // 더 새 읽기가 이미 모델 판정을 적음
        if (lock.get()) {
          setPicked(null);
          setRootPick(null);
          setOutPick(null);
        }
      }
      isPaired = isPaired && engine.isPaired(); // 기다리는 동안 연결이 끊겼으면 끊긴 상태 그대로
      let out: OutputInfo | null = null;
      if (s && isPaired && Array.isArray(s.features) && s.features.includes("image-output")) {
        try {
          out = parseOutput(await engine.getImageOutput());
        } catch {
          out = null; // 못 읽으면 「확인 전」 — 다시 확인으로 다시 읽음(자동 재시도 없음)
        }
        if (g !== reader.generation) return "stale";
      }
      // 저장 폴더 GET을 기다리는 동안 더 새 읽기(진행 보기·다른 다시 확인)가 화면을 썼으면 덮지 않는다
      if (!lock.claim(n)) return "stale";
      setOutput(out);
      setPaired(isPaired);
      setModels(m);
      if (moveClean(m)) setMsg(dropMoveNotice); // 실제로 정상 복구됐으면 지난 이동 보류·실패 안내 정리(최신 순번만 여기까지 옴)
      return m && isPaired ? "ok" : "failed";
    } catch {
      // 화면이 바뀐 뒤의 응답은 버리고, 최신 상태 읽기가 실패하면 이전 경로 표시만 비운다.
      if (g !== reader.generation || !lock.claim(n)) return "stale";
      setModels((current) => current?.folderShown ? { ...current, folderShown: undefined } : current);
      setStatusRead(true); // 엔진이 꺼져 있어도 읽기는 끝남 — 그때부터 연결 안내
      return "failed";
    }
  }, [engine, reader, lock]);
  /** 「다시 확인」 — 실패로 멈춘 진행 보기도 다시 연다 */
  const recheck = () => {
    setPollOff(false);
    // 목록 GET만 다시 한다(지우기 요청은 보내지 않음). 성공하면 지우기 결과의 「목록 확인 실패」만 정리
    void refresh().then((r) => setDelNote((d) => recoverListed(d, r)));
  };

  // 엔진 상태는 화면이 열릴 때 한 번 읽는다(그 뒤는 「다시 확인」). 떠난 화면의 확인은 시작하지 않는다(시작하기 화면과 같은 방식).
  useEffect(() => {
    const t = window.setTimeout(() => void refresh(), 0);
    return () => window.clearTimeout(t);
  }, [refresh]);

  const makeDefault = async (v: ModelVariant, familyName: string, place?: "top" | "folder") => {
    if (!engine || busy) return;
    setBusy(v.id);
    setMsg(null);
    try {
      await engine.setDefaultImageModel(v.id);
      setMsg({ ok: true, text: `${familyName} ${v.quant ?? ""}을(를) 기본 엔진으로 했습니다. 이미지 생성에서 「엔진이 정함」을 고르면 이 엔진으로 그립니다.`, place });
      await refresh();
    } catch (e) {
      const text = messageOf(e, "기본 엔진을 바꾸지 못했습니다.");
      if (text) setMsg({ ok: false, text, place });
    } finally {
      setBusy("");
    }
  };

  const outdated = !!(latest && mine && newerThan(latest.version, mine));
  const online = !!mine;
  const canDraw = online && features.includes("local-art");
  const ready = online && paired && canDraw && !!models && !models.reason;
  const manage = paired && features.includes("image-manage");
  // 엔진 0.9.2 「image-families」 — 새 그림 모델 계열까지 목록에(기본 엔진으로는 정할 수 없음)
  const allFamilies = wantsAllFamilies(features);
  // 0.8.9 기능 — 표시가 없으면 새 화면·새 주소 모두 쓰지 않는다
  const hasRoot = paired && features.includes("model-root");
  const hasOutput = paired && features.includes("image-output");
  const root = hasRoot ? parseRoot(models) : null;

  const pair = async () => {
    if (!engine || busy) return;
    setBusy("pair");
    setMsg(null);
    try {
      await engine.pair(code);
      setCode("");
      setMsg({ ok: true, text: "PC 연결을 마쳤습니다. 이제 이미지 생성 화면에서 그림을 맡길 수 있습니다." });
      await refresh();
    } catch (e) {
      const text = messageOf(e, "연결하지 못했습니다.");
      if (text) setMsg({ ok: false, text });
    } finally {
      setBusy("");
    }
  };
  const disconnect = () => {
    if (!engine) return;
    reader.reset(); // 이미 나간 읽기의 응답이 「연결됨」으로 되돌리지 않게
    engine.disconnect();
    setModels(null);
    setPaired(false);
    setPc(null);
    setPicked(null);
    setWatchMove(false);
    setAutoTries(0);
    setDelNote(null);
    setRootPick(null);
    setOutPick(null);
    setOutput(null);
  };
  const moving = !!models?.moving || moveBusy(root?.move);
  // 모르는 상태·「확인 필요」 → 새 쓰기 보류(폴링 없이 「상태 다시 읽기」 한 번으로 확인, Master msg_2b7ba1cf8004)
  const hold = moveHold(root?.move);
  const locked = moving || hold;
  const modelFolder = mine && paired ? reportedModelFolder(mine, models) : "";

  // 옮기는 중(또는 접수 직후 첫 확인 전)에만 2초마다 그림 모델 상태를 읽는다. 끝·실패·연결 해제·화면 이탈이면 멈춘다.
  useEffect(() => {
    if (!engine || !manage || pollOff || !(watchMove || moving)) return;
    let stopped = false;
    let inFlight = false; // 한 번에 읽기 하나만(느린 응답이 겹치지 않게)
    const t = window.setInterval(() => {
      if (inFlight) return;
      inFlight = true;
      void (async () => {
        const n = lock.begin();
        try {
          const r = await reader.read(() => engine.getImageModels({ all: allFamilies }) as Promise<EngineModels>);
          if (stopped || r.stale) return; // 화면을 떠났거나 연결을 끊었으면 버린다
          if (!r.ok) throw r.error;
          const m = r.value;
          if (!lock.apply(n, lockedBy(m))) return; // 더 새 읽기가 이미 썼다 — 모델·안내·버튼 상태를 덮지 않음
          if (lock.get()) {
            setPicked(null);
            setRootPick(null);
            setOutPick(null);
          }
          setModels(m);
          if (moveClean(m)) setMsg(dropMoveNotice);
          const rm = parseRoot(m)?.move;
          if (!m.moving && !moveBusy(rm)) {
            setWatchMove(false);
            if (rm && rm.state !== "idle") setMsg({ ok: rm.state !== "failed" && !moveHold(rm), text: moveLine(rm) || "폴더 옮기기 상태를 확인했습니다.", place: "folder", src: "move" });
            else setMsg(m.moveFailed ? { ok: false, text: "그림 모델 폴더를 옮기지 못했습니다. 엔진 창을 확인한 뒤 다시 골라 주세요.", src: "move" } : { ok: true, text: "폴더 옮기기를 마쳤습니다.", place: "folder" });
          }
        } catch (e) {
          if (stopped || !lock.current(n)) return; // 더 새 읽기가 이미 쓴 뒤의 옛 실패는 화면에 적지 않음
          // 실패하면 진행 보기를 실제로 끝낸다(엔진이 「옮기는 중」을 남겨 둬도 다시 돌지 않음). 「다시 확인」으로 다시 연다
          setWatchMove(false);
          setPollOff(true);
          if (isKind(e, "needPair")) setPaired(false);
          const text = messageOf(e, "엔진 상태를 읽지 못해 진행 확인을 멈췄습니다. 「다시 확인」을 눌러 주세요.");
          if (text) setMsg({ ok: false, text });
        } finally {
          inFlight = false;
        }
      })();
    }, 2000);
    return () => {
      stopped = true;
      window.clearInterval(t);
    };
  }, [engine, reader, lock, manage, pollOff, watchMove, moving, allFamilies]);

  /** 버튼 하나를 누르는 동안 다른 버튼을 막고, 결과·오류 한 줄을 보인다 */
  const act = async (key: string, fn: () => Promise<string | void>, fail: string, place?: "top" | "folder") => {
    if (!engine || busy) return;
    setBusy(key);
    setMsg(null);
    try {
      const ok = await fn();
      if (ok) setMsg({ ok: true, text: ok, place });
    } catch (e) {
      const text = messageOf(e, fail);
      if (text) setMsg({ ok: false, text, place });
    } finally {
      setBusy("");
    }
  };
  // 연결 해제·엔진/회원 전환(reader 세대 변경) 뒤 늦게 온 응답·오류는 버린다(Master msg_74a71990ee9a)
  const checkPc = () =>
    act("pc", async () => {
      const r = await readAtGeneration(() => reader.generation, () => engine!.getImageSystem());
      if (r.stale) return;
      if (!r.ok) throw r.error;
      setPc(parsePc(r.value));
    }, "PC 정보를 읽지 못했습니다.", "top");
  // 관리 기능이 있는 엔진과 연결되면 들어오자마자 자동 검사(무료음악처럼 누르지 않아도 바로 보이게). 못 받았으면 1.5초 뒤 한 번 더
  useEffect(() => {
    // 다른 작업 중이면 시작하지 않고 횟수도 세지 않는다 — 끝난 뒤 다시 그릴 때 시작
    if (!shouldAutoCheck({ manage, tries: autoTries, hasPc: !!pc, busy: !!busy })) return;
    const t = window.setTimeout(() => {
      setAutoTries((n) => n + 1);
      void checkPc();
    }, autoTries === 0 ? 0 : 1500);
    return () => window.clearTimeout(t);
  });
  // 자동 검사가 남아 있으면 「검사하는 중」으로 보여 준다(버튼 안내는 자동 시도를 다 쓴 뒤에만)
  const autoPending = manage && !pc && autoTries < AUTO_CHECK_TRIES;
  /** 「다시 검사」 — 엔진 상태·그림 모델을 다시 읽고, 관리 기능이 있으면 PC 사양도 다시 읽는다 */
  const recheckAll = () => {
    recheck();
    if (manage) void checkPc();
  };
  /** 「사용할 그림 엔진」의 「받은 모델 지우기」 — 그 엔진에서 받아 둔 구성을 하나씩 지운다(엔진이 다른 판이 쓰는 파일은 남김) */
  const removeFamily = (id: string, name: string, ids: string[]) =>
    hold ? undefined : act(`delf:${id}`, async () => {
      setAskFamily(null);
      setDelNote(null);
      // 하나씩 지우다 실패하면 멈춘다(실패·지운 항목 다시 부르지 않음). 성공·실패와 상관없이 실제 목록을 다시 읽는다
      const all = (models?.families ?? []).flatMap((x) => x.variants ?? []);
      const labels = Object.fromEntries(ids.map((vid) => [vid, all.find((v) => v.id === vid)?.quant ?? vid]));
      // 누를 때의 세대 — 다음 삭제 요청 전에 연결·세대가 바뀌면 남은 삭제를 멈추고, 떠난 화면에는 결과를 적지 않는다
      const g = reader.generation;
      const alive = () => reader.generation === g;
      const run = await deleteSequential(ids, (vid) => engine!.deleteImageModel(vid), alive);
      if (run.stopped || !alive()) return;
      const listed = await refresh();
      if (listed === "stale" || !alive()) return;
      setDelNote({ name, run, labels, reason: run.failed ? messageOf(run.error, "") : null, listed });
    }, "모델을 지우지 못했습니다.", "top");
  /** 고른 폴더를 지금 보내도 되는가 — 같은 연결 세대·연결됨·잠금 아님(누른 순간의 최신 값) */
  /** 고르기를 시작할 때의 연결 세대·잠금 진입 횟수 */
  // 잠금 중에 받은 표는 epoch -1 — 잠금이 풀려도 맞지 않는다(다시 그리기 전 클릭으로 시작한 선택 무효)
  const ticket = (): Ticket => ({ gen: reader.generation, epoch: lock.get() ? -1 : lock.epoch() });
  /** 표가 아직 유효한가 — 같은 세대·그 뒤 잠금 진입 없음·지금 잠금 아님·연결됨(누른 순간의 최신 값) */
  const valid = (t: Ticket) => t.gen === reader.generation && t.epoch === lock.epoch() && !lock.get() && !!engine?.isPaired();
  const usable = (p: Pick) => valid(p);
  /** 폴더 동작의 엔진 오류 문장을 버리고 고정 문구로 바꾼다 */
  const folderCall = <T,>(p: Promise<T>): Promise<T> => p.catch((e: unknown) => { throw folderError(e); });
  /** 루트(그림·음악 함께) 고르기 — 고른 뒤 확인 단계에서만 보낸다. 나뉘어 있을 때 「한 루트로 합치기」도 같은 흐름 */
  const pickRoot = () =>
    act("pickroot", async () => {
      setOutPick(null);
      const t = ticket();
      if (!valid(t)) throw new Error(STALE_PICK); // 선택 창을 열지 않음
      const p = await folderCall(engine!.pickModelRoot());
      if (!p) return "폴더 고르기를 취소했습니다.";
      if (!valid(t)) throw new Error(LATE_PICK); // 늦게 돌아온 선택 — 창을 열지 않고 번호는 버린다
      setRootPick({ ...p, ...t });
    }, "폴더 창을 열지 못했습니다.", "folder");
  const confirmRoot = () =>
    act("root", async () => {
      if (!rootPick) return;
      const id = rootPick.pickId;
      setRootPick(null); // 선택 번호는 한 번만 — 실패해도 같은 번호로 다시 보내지 않고 다시 고르게 한다
      if (!usable(rootPick)) throw new Error(STALE_PICK);
      // 거절·409 대기여도 상태 한 번만 다시 읽어 대기 줄을 보여 준다(자동 재시도 0)
      await folderCall(engine!.setModelRoot(id)).catch(async (e: unknown) => {
        await refresh();
        throw e;
      });
      setPollOff(false);
      setWatchMove(true);
      await refresh();
      return "그림·음악 모델을 새 루트로 옮기기 시작했습니다. 끝날 때까지 그림 맡기기는 잠시 쉬어 주세요. 완성한 그림 파일과 내려받기는 그대로입니다.";
    }, "루트 폴더를 바꾸지 못했습니다.", "folder");
  const pickOutput = () =>
    act("pickout", async () => {
      setRootPick(null);
      const t = ticket();
      if (!valid(t)) throw new Error(STALE_PICK); // 선택 창을 열지 않음
      const p = await folderCall(engine!.pickImageOutput());
      if (!p) return "폴더 고르기를 취소했습니다.";
      if (!valid(t)) throw new Error(LATE_PICK);
      setOutPick({ ...p, ...t });
    }, "폴더 창을 열지 못했습니다.", "folder");
  const confirmOutput = () =>
    act("output", async () => {
      if (!outPick) return;
      const id = outPick.pickId;
      setOutPick(null);
      if (!usable(outPick)) throw new Error(STALE_PICK);
      await folderCall(engine!.setImageOutput(id));
      await refresh();
      return "그림 저장 폴더를 바꿨습니다. 다음 그림부터 엔진이 이 폴더에 바로 저장합니다.";
    }, "그림 저장 폴더를 바꾸지 못했습니다.", "folder");
  const openOutput = () => act("openout", async () => void (await folderCall(engine!.openImageOutput())), "폴더를 열지 못했습니다.", "folder");
  const removeModel = (v: ModelVariant, familyName: string) =>
    hold ? undefined : act(`del:${v.id}`, async () => {
      setAskDelete(null);
      await engine!.deleteImageModel(v.id);
      await refresh();
      return `${familyName} ${v.quant ?? ""} 모델 파일을 지웠습니다. 다른 판이 같이 쓰는 파일은 남겨 둡니다. 다시 그리면 그때 다시 받습니다.`;
    }, "모델을 지우지 못했습니다.");
  const pickFolder = () =>
    act("pick", async () => {
      const t = ticket();
      if (!valid(t)) throw new Error(STALE_PICK); // 선택 창을 열지 않음
      const p = await engine!.pickModelFolder();
      if (!p) return "폴더 고르기를 취소했습니다.";
      if (!valid(t)) throw new Error(LATE_PICK);
      setPicked({ ...p, ...t });
    }, "폴더 창을 열지 못했습니다.");
  const moveFolder = () =>
    act("move", async () => {
      if (!picked) return;
      const p = picked;
      setPicked(null); // 고른 번호는 한 번만
      if (!usable(p)) throw new Error(STALE_PICK);
      await engine!.moveModelFolder(p.pickId, moveMode);
      setPollOff(false);
      setWatchMove(true);
      await refresh();
      return moveMode === "move" ? "그림 모델을 옮기기 시작했습니다. 끝날 때까지 그림 만들기는 잠시 쉬어 주세요." : "새 폴더로 바꿨습니다. 다음에 그릴 때 그 폴더로 모델을 다시 받습니다.";
    }, "그림 모델 폴더를 옮기지 못했습니다.");

  // 폭은 무료음악 /engine 본문(max-w-6xl)과 같게(2026-11-28 주인님 「폭을 같게 맞추어줘 좁아」)
  return (
    <div className="mx-auto max-w-6xl space-y-5">
      <header className={`${setupCard} flex flex-wrap items-center gap-3`}>
        <span aria-hidden="true" className="rounded-xl border border-[var(--accent)]/30 bg-[var(--accent)]/10 p-2 text-lg">🖥️</span>
        <div className="min-w-0 flex-1">
          <h1 className="break-words text-xl font-bold tracking-tight">AIMaster-MyPC-Engine</h1>
          <p className="mt-1 text-xs leading-relaxed text-[var(--muted)]">
            이미지 모델이 회원님 PC에서 실행되고 완성 이미지도 PC에 저장됩니다.
          </p>
        </div>
        <span
          role="status"
          className={`rounded-full border px-3 py-1 text-xs font-bold ${online ? paired && canDraw ? "border-emerald-500/40 bg-emerald-950/40 text-emerald-200" : "border-amber-500/40 bg-amber-950/30 text-amber-200" : "border-[var(--line)] text-[var(--muted)]"}`}
        >
          {!statusRead ? "확인 중…" : !online ? "엔진 꺼짐" : !paired ? "연결 코드 입력 필요" : !canDraw ? "그림 기능 없는 엔진" : `연결됨${pc?.build ? ` · ${pc.build}` : ""}`}
        </span>
      </header>

      <SectionHead title="⚙️ 공통 — 엔진 설치·연결" sub="무료음악에서 설치한 엔진을 무료이미지에서도 연결해 쓸 수 있습니다" />

      {/* 무료음악 「이 PC 검사 · 음악 모델 고르기」를 그림용으로(2026-11-25 주인님 「확인해보고 똑같이 기능 추가해놔」「이부분도 넣어야지」) */}
      <section className={setupCard} aria-labelledby="pc-check-title">
        <h2 id="pc-check-title" className="text-base font-bold">🧪 이 PC 검사 · 그림 모델 고르기</h2>
        {!statusRead ? (
          <p className="mt-2 text-sm text-[var(--muted)]">엔진 상태를 확인하는 중입니다…</p>
        ) : !online || !paired ? (
          <p className="mt-2 text-sm text-[var(--muted)]">엔진을 켜고 아래 「내 PC 엔진 연결」에서 연결하면, 이 PC 검사 결과와 그림 모델 구성이 여기에 바로 보입니다.</p>
        ) : (
          <div className="mt-3 space-y-4 text-sm">
            {manage ? (
              pc ? (
                <PcCheckView pc={pc} models={models} />
              ) : (
                <p className="text-sm text-[var(--muted)]">{busy === "pc" || autoPending ? "이 PC를 검사하는 중입니다…" : "자동 검사를 마치지 못했습니다. 아래 「다시 검사」를 눌러 주세요."}</p>
              )
            ) : (
              <p className="rounded-xl border border-[var(--line)] p-3 text-xs text-[var(--muted)]">
                PC 사양 검사(운영체제·CPU·메모리·그래픽카드·여유 공간 점검)는 엔진 0.8.8부터 이 화면에 보입니다. 지금 엔진은 v{mine}입니다. 새 엔진이 나오면 아래 「원클릭 다운로드 센터」에 표시됩니다. 그림 모델 구성 고르기는 지금도 쓸 수 있습니다.
              </p>
            )}

            {models && !models.reason && (() => {
              const opts = variantOptions(models, pc);
              if (!opts.length) return null;
              const cur = opts.find((o) => o.id === sel) ?? opts.find((o) => o.isDefault) ?? opts.find((o) => o.isRecommended) ?? opts[0];
              const vd = variantVerdict(cur.variant, cur.family);
              const box = { ok: "border-emerald-500/40 bg-emerald-950/10 text-emerald-200", check: "border-amber-500/50 bg-amber-950/10 text-amber-200", no: "border-red-500/40 bg-red-500/10 text-red-200" }[vd.tone];
              return (
                <div className="space-y-3">
                  <label htmlFor="image-variant" className="block text-xs font-bold">
                    🎛 그림 모델 구성 <span className="font-normal text-[var(--muted)]">(이미지 생성에서 「엔진이 정함」을 고르면 지금 쓰는 구성으로 그립니다)</span>
                  </label>
                  <select id="image-variant" value={cur.id} onChange={(e) => setSel(e.target.value)} className="w-full rounded-xl border border-[var(--line)] bg-[var(--surface)] px-3 py-2.5 text-sm">
                    {opts.map((o) => (
                      <option key={o.id} value={o.id}>
                        {o.label}
                      </option>
                    ))}
                  </select>
                  <div role="status" className={`rounded-xl border p-3 ${box}`}>
                    <p className="font-bold">{vd.title}</p>
                    <p className="mt-1 text-xs text-[var(--ink)]">{vd.detail}</p>
                    <p className="mt-1 text-[11px] text-[var(--muted)]">필요 저장 공간: {vd.need}</p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {cur.isDefault ? (
                      <button type="button" disabled className={button}>
                        ✨ 지금 쓰는 구성
                      </button>
                    ) : (
                      <button type="button" disabled={!!busy || cur.variant.status === "unavailable"} onClick={() => void makeDefault(cur.variant, cur.family, "top")} className={button}>
                        {busy === cur.id ? "바꾸는 중…" : "이 구성으로 쓰기"}
                      </button>
                    )}
                    <button type="button" disabled={!!busy} onClick={recheckAll} className={ghost}>
                      🔄 다시 검사
                    </button>
                  </div>
                </div>
              );
            })()}

            {models && !models.reason && (
              <div>
                <p className="font-bold">🧩 사용할 그림 엔진</p>
                {(["commercial", "personal", "unknown"] as const).map((use) => {
                  const list = engineCards(models).filter((c) => c.use === use);
                  if (!list.length) return null;
                  return (
                    <div key={use} className="mt-2">
                      <p className={`text-xs font-bold ${use === "commercial" ? "text-emerald-300" : "text-amber-300"}`}>
                        {use === "commercial" ? "💼 상업용 — 수익 영상·판매·상품 사진에도 쓸 수 있음" : use === "personal" ? "🏠 개인용 — 개인 감상·비수익만" : "❔ 사용 조건 확인 전"}
                      </p>
                      <ul className="mt-2 space-y-2">
                        {list.map((c) => (
                          <li key={c.id} className="rounded-xl border border-[var(--line)] p-3 text-xs">
                            <div className="flex flex-wrap items-center gap-2">
                              <b className="text-sm">{c.name}</b>
                              <span className="rounded-md border border-emerald-400/50 px-1.5 py-0.5 text-[11px] text-emerald-300">{c.badge}</span>
                              <span className="ml-auto text-[11px] text-[var(--muted)]">
                                {c.isDefault ? "" : c.usableCount ? `이미지 생성에서 고를 수 있음 · ${c.installedIds.length ? `받아 둠 ${c.installedIds.length}개` : "처음 그릴 때 받음"}` : "이 PC에서는 어려움"}
                              </span>
                              {c.isDefault && <span className="ml-auto rounded-full border border-[var(--accent)] px-2 py-0.5 text-[11px] text-[var(--accent)]">기본</span>}
                            </div>
                            {c.desc && <p className="mt-1 text-[var(--muted)]">{c.desc}</p>}
                            {manage && c.installedIds.length > 0 && (askFamily === c.id ? (
                              <span role="group" aria-label={`${c.name} 받은 모델 지우기 확인`} className="mt-2 flex gap-1">
                                <button type="button" disabled={!!busy} onClick={() => {
                                  setDelWhere("top");
                                  void removeFamily(c.id, c.name, c.installedIds);
                                }} className={`${ghost} border-red-500/60 text-red-200`}>
                                  {busy === `delf:${c.id}` ? "지우는 중…" : `정말 지우기(${c.installedIds.length}개)`}
                                </button>
                                <button type="button" autoFocus onClick={() => setAskFamily(null)} className={ghost}>
                                  그만두기
                                </button>
                              </span>
                            ) : (
                              <button type="button" disabled={!!busy} onClick={() => setAskFamily(c.id)} className={`${ghost} mt-2 border-red-500/50 text-red-200`}>
                                🗑 받은 모델 지우기
                              </button>
                            ))}
                          </li>
                        ))}
                      </ul>
                    </div>
                  );
                })}
                <p className="mt-2 text-[11px] leading-relaxed text-[var(--muted)]">
                  두 그림 엔진 모두 상업용으로 쓸 수 있습니다(Apache-2.0). 그림 모델은 구성마다 수 GB라, 안 쓰는 엔진은 「받은 모델 지우기」로 공간을 돌려받으세요{manage ? "" : "(지우기는 엔진 0.8.8부터)"}.
                </p>
              </div>
            )}
            {msg && msg.place === "top" && (
              <p role={msg.ok ? "status" : "alert"} className={`rounded-xl border p-3 text-sm ${msg.ok ? "border-[var(--accent)]/40" : "border-red-500/40 bg-red-500/10 text-red-200"}`}>
                {msg.text}
              </p>
            )}
          </div>
        )}
        {/* 지우기 결과는 연결 상태와 상관없이 이 칸 아래에(엔진이 꺼져 목록을 못 읽은 경우에도 보이게) */}
        {delNote && delWhere === "top" && (() => {
          const sum = noteSummary(delNote);
          return (
            <div role={sum.ok ? "status" : "alert"} className={`mt-3 rounded-xl border p-3 text-sm ${sum.ok ? "border-[var(--accent)]/40" : "border-red-500/40 bg-red-500/10 text-red-200"}`}>
              <p>{sum.text}</p>
              {delNote.listed === "failed" && (
                <button type="button" onClick={recheck} className={`${ghost} mt-2`}>
                  🔄 다시 확인
                </button>
              )}
            </div>
          );
        })()}
      </section>


      <section className={setupCard} aria-labelledby="engine-connection-title">
        <h2 id="engine-connection-title" className="text-base font-bold">🔗 내 PC 엔진 연결</h2>
        {!statusRead ? (
          <p className="mt-2 text-sm text-[var(--muted)]">엔진 상태를 확인하는 중입니다…</p>
        ) : !online ? (
          <p className="mt-2 text-sm text-[var(--muted)]">
            엔진이 꺼져 있거나 브라우저가 연결을 막고 있습니다. 엔진을 켠 뒤 「다시 확인」을 눌러 주세요. 브라우저가 「로컬 네트워크 접근」을 물으면 허용해 주세요(주소창 왼쪽 사이트 설정에서도 바꿀 수 있습니다).
          </p>
        ) : (
          <div className="mt-2 grid gap-1 text-xs sm:grid-cols-3">
            <p>
              <span className="text-[var(--muted)]">엔진 버전</span> <b>{mine}</b>
            </p>
            <p>
              <span className="text-[var(--muted)]">그리는 방식</span> <b>{pc?.build || (canDraw ? "그림 기능 있음" : "그림 기능 없음")}</b>
            </p>
            <p>
              <span className="text-[var(--muted)]">상태</span> <b>{stage || "켜짐"}</b>
            </p>
            {!canDraw && <p className="text-amber-200 sm:col-span-3">이 엔진은 그림 기능이 없습니다. 아래 「원클릭 다운로드 센터」에서 최신 엔진을 받아 설치해 주세요.</p>}
          </div>
        )}
        {online && !paired && (
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <input
              id="pair-code"
              aria-label="연결 코드 6자리"
              inputMode="numeric"
              maxLength={6}
              value={code}
              onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))}
              onKeyDown={(e) => {
                if (e.key === "Enter" && code.length === 6) void pair();
              }}
              disabled={!!busy}
              placeholder="연결 코드 6자리"
              className="w-44 rounded-xl border border-[var(--line)] bg-transparent px-3 py-2.5 text-center text-lg tracking-widest"
            />
            <button type="button" onClick={() => void pair()} disabled={!!busy || code.length !== 6} className={button}>
              {busy === "pair" ? "연결 중…" : "PC 연결"}
            </button>
            <p className="w-full text-xs text-[var(--muted)]">엔진 창에 보이는 숫자 6자리를 넣어 주세요. 브라우저마다 한 번만 하면 됩니다.</p>
          </div>
        )}
        <div className="mt-3 flex flex-wrap items-center gap-2">
          {/* 준비가 안 됐을 때는 링크가 아니라 꺼진 버튼으로 둔다(키보드로도 넘어가지 못하게) */}
          {ready ? (
            <Link href="/create" className={`${button} inline-block`}>
              🎨 이미지 생성으로 가기
            </Link>
          ) : (
            <button type="button" disabled aria-describedby="not-ready" className={button}>
              🎨 이미지 생성으로 가기
            </button>
          )}
          {paired && (
            <button type="button" onClick={disconnect} className={ghost}>
              이 브라우저 연결 끊기
            </button>
          )}
          <button type="button" onClick={recheck} className={ghost}>
            다시 확인
          </button>
        </div>
        {!ready && (
          <p id="not-ready" className="mt-2 text-xs text-[var(--muted)]">
            {!statusRead ? "연결 상태를 확인하고 있습니다." : !online || !paired ? "엔진을 켜고 연결하면 이미지 생성으로 갈 수 있습니다." : !canDraw ? "이미지 생성을 지원하는 엔진을 설치해 주세요." : "그림 모델 목록을 확인한 뒤 이미지 생성을 시작할 수 있습니다."}
          </p>
        )}
        {paired && <p className="mt-2 text-xs text-[var(--muted)]">연결을 끊으면 이 브라우저의 연결 정보만 지워집니다. 엔진에 남은 작업은 엔진 창에서 볼 수 있고, 앞서 맡긴 작업은 이 화면에서 더 볼 수 없게 됩니다.</p>}
      </section>

      <section className={setupCard} aria-labelledby="engine-download-title">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 id="engine-download-title" className="text-base font-bold">📥 원클릭 다운로드 센터</h2>
          <span className="flex flex-wrap gap-1.5 text-xs">
            {mine && <span className="rounded-lg border border-[var(--line)] px-2.5 py-1">설치된 엔진 v{mine}</span>}
            {latest && mine && outdated && <span className="rounded-lg bg-amber-400 px-2.5 py-1 font-bold text-black">⬆ 새 버전 v{latest.version} 나옴</span>}
            {latest && mine && !outdated && <span className="rounded-lg bg-[var(--accent)] px-2.5 py-1 font-bold text-black">✓ 최신</span>}
            {latest && !mine && <span className="rounded-lg border border-[var(--line)] px-2.5 py-1">최신 v{latest.version}{latest.releasedAt ? ` · ${latest.releasedAt}` : ""}</span>}
            {latest === undefined && <span>최신 버전 확인 중…</span>}
          </span>
        </div>
        <p className="mt-2 text-xs leading-relaxed text-[var(--muted)]">
          Windows 10·11 64비트용 공용 엔진입니다. 무료음악에서 이미 설치했다면 엔진을 켜고 이 브라우저만 연결하세요.
        </p>
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <a href="/api/engine-download" target="_blank" rel="noreferrer" className={`${button} inline-block`}>
            ⬇ {outdated ? "새 설치 파일 받기" : "설치 파일 받기"} (Windows){latest ? ` · 엔진 ${latest.version}` : ""}{latest?.sizeMb ? ` (${latest.sizeMb}MB)` : ""}
          </a>
          {!online && (
            <a href="freemusic-engine://start" className={`${ghost} inline-block`}>
              ▶ 설치한 엔진 켜기
            </a>
          )}
        </div>
        {!online && <p className="mt-2 text-[11px] text-[var(--muted)]">「설치한 엔진 켜기」는 설치 파일로 설치한 뒤에 쓸 수 있습니다. 브라우저가 「열기」를 물으면 허용해 주세요.</p>}
        {latest?.sha256 && <p className="mt-2 break-all text-[11px] text-[var(--muted)]">파일 확인값(SHA-256): {latest.sha256}</p>}
        <p className="mt-3 rounded-xl border border-[var(--line)] p-3 text-xs">ℹ️ {SPEC_NOTICE_8GB}</p>
      </section>

      <PcProtectionNotice />

      <section className="space-y-3 rounded-2xl border border-rose-500/30 bg-rose-950/10 p-5">
        <h2 className="text-sm font-bold text-rose-200">🛑 「스마트 앱 컨트롤이 … 앱을 차단했습니다」 창이 뜨면</h2>
        <p className="text-xs leading-relaxed">
          Windows 11의 스마트 앱 컨트롤이 앱을 막으면 개별 앱만 허용하는 옵션이 없습니다.
        </p>
        <div className="rounded-xl bg-neutral-800 p-4 text-white">
          <p className="text-sm font-bold">스마트 앱 컨트롤이 안전하지 않을 수 있는 앱을 차단했습니다.</p>
          <p className="mt-1 text-xs text-neutral-300">Windows가 설치 파일 게시자를 확인하지 못했습니다.</p>
          <span aria-hidden="true" className="mt-3 block text-right text-xs font-bold text-rose-200">확인</span>
        </div>
        <ul className="grid gap-3 sm:grid-cols-2">
          <li className="rounded-xl border border-[var(--line)] p-4 text-xs leading-relaxed">
            <b className="block text-sm">공식 설치 파일 확인</b>
            위 다운로드 센터에서 받은 파일인지 확인하세요. 계속 차단되면 AIMaster에 서명된 설치 파일이 있는지 문의하세요.
          </li>
          <li className="rounded-xl border border-[var(--line)] p-4 text-xs leading-relaxed">
            <b className="block text-sm">회사·학교 PC</b>
            기기의 보안 정책과 설치 허용 여부를 PC 관리자에게 확인하세요.
          </li>
        </ul>
        <a href="https://support.microsoft.com/en-gb/windows/security/threat-malware-protection/smart-app-control-frequently-asked-questions" target="_blank" rel="noreferrer" className="inline-block text-xs text-rose-200 underline underline-offset-2">
          Microsoft 스마트 앱 컨트롤 도움말
        </a>
      </section>

      <section className={card}>
        <h2 className="text-base font-bold">🪜 초간단 3단계 설치</h2>
        <ol className="mt-3 grid gap-3 sm:grid-cols-3">
          <li className="rounded-xl border border-[var(--accent)]/20 bg-[var(--accent)]/5 p-3">
            <b className="text-sm">설치 파일 실행</b>
            <p className="mt-1 text-xs leading-relaxed text-[var(--muted)]">받은 Windows 설치 파일을 실행합니다. 엔진이 이미 설치되어 있으면 엔진 창을 켜세요.</p>
          </li>
          <li className="rounded-xl border border-[var(--accent)]/20 bg-[var(--accent)]/5 p-3">
            <b className="text-sm">연결 코드 입력</b>
            <p className="mt-1 text-xs leading-relaxed text-[var(--muted)]">엔진 창에 나온 6자리 코드를 입력하고, 브라우저가 물으면 로컬 네트워크 접근을 허용하세요.</p>
          </li>
          <li className="rounded-xl border border-[var(--accent)]/20 bg-[var(--accent)]/5 p-3">
            <b className="text-sm">이미지 만들기</b>
            <p className="mt-1 text-xs leading-relaxed text-[var(--muted)]">이미지 생성에서 작업을 맡기세요. 첫 생성에는 모델을 받는 시간이 더해지며, 진행은 작업 대기열에서 확인합니다.</p>
          </li>
        </ol>
      </section>

      <SectionHead title="🎨 그림용" sub="그림 저장 폴더 · 그림 모델 · 저장 공간 · 그리는 시간" />

      {/* 그림 저장 폴더 — 무료음악 「노래 저장 폴더」 자리·모양(주인님 「생성되는 이미지와 음악 파일도 각각 저장하는 폴더를 사용자가 설정」, 기본은 루트 아래) */}
      <section className={card} aria-labelledby="output-title">
        <h2 id="output-title" className="text-base font-bold">🖼 그림 저장 폴더</h2>
        {!hasOutput ? (
          <p className="mt-2 text-sm text-[var(--muted)]">
            지금은 「작업 결과 갤러리」에서 「저장」할 때 고른 폴더(또는 내려받기)로 저장됩니다. 엔진 0.8.9부터는 엔진이 다 그린 그림을 여기서 정한 폴더에 바로 저장합니다(엔진 0.8.9의 기본값은 엔진 모델 루트 아래 「Image_Output」이며, 원하는 위치로 바꿀 수 있습니다).
          </p>
        ) : (
          <div className="mt-2 space-y-2 text-sm">
            <p>
              <span className="text-[var(--muted)]">지금 폴더</span> <b data-testid="output-folder">{folderLabel(output)}</b>
              {output && <span className="ml-2 text-xs text-[var(--muted)]">{!output.set ? "(아직 정하지 않음 — 기본 폴더)" : output.underRoot ? "(엔진 모델 루트 아래)" : "(루트 밖 폴더)"}</span>}
              {output && !output.exists && <span className="ml-2 text-xs text-amber-200">⚠ 폴더를 찾지 못했습니다 — 다시 골라 주세요(그림은 엔진에 남습니다)</span>}
            </p>
            <div className="flex flex-wrap gap-2">
              <button type="button" disabled={!!busy || locked} onClick={() => void pickOutput()} className={ghost}>
                {busy === "pickout" ? "PC에서 폴더를 고르는 중…" : "📁 저장 폴더 고르기"}
              </button>
              <button type="button" disabled={!!busy || !output?.set} onClick={() => void openOutput()} className={ghost}>
                📂 폴더 열기
              </button>
            </div>
            {outPick && (
              <div role="group" aria-label="그림 저장 폴더 바꾸기 확인" className="space-y-2 rounded-xl border border-[var(--line)] p-3 text-xs">
                <p>
                  고른 폴더: <b>{folderLabel(outPick)}</b> — 다음 그림부터 이 폴더에 저장합니다. 이미 저장한 그림은 옮기지 않습니다.
                </p>
                <div className="flex gap-2">
                  <button type="button" disabled={!!busy || locked} onClick={() => void confirmOutput()} className={button}>
                    {busy === "output" ? "바꾸는 중…" : "이 폴더로 바꾸기"}
                  </button>
                  <button type="button" autoFocus onClick={() => setOutPick(null)} className={ghost}>
                    그만두기
                  </button>
                </div>
              </div>
            )}
            <p className="text-[11px] text-[var(--muted)]">엔진이 저장하지 못해도 완성 그림은 엔진에 남아 「작업 결과 갤러리」에서 지금처럼 저장·내려받기할 수 있습니다.</p>
          </div>
        )}
      </section>


      <section className={card}>
        <h2 className="text-base font-bold">🎨 그림 모델</h2>
        {!mine ? (
          <p className="mt-3 text-sm text-[var(--muted)]">엔진을 켜면 이 PC에서 쓸 수 있는 그림 모델이 보입니다.</p>
        ) : !paired ? (
          <p className="mt-3 text-sm text-[var(--muted)]">
            위 「내 PC 엔진 연결」에서 엔진과 연결하면 그림 모델 목록이 보입니다.
          </p>
        ) : !models ? (
          <p className="mt-3 text-sm text-[var(--muted)]">그림 모델 목록을 읽는 중입니다…</p>
        ) : models.reason ? (
          <p className="mt-3 text-sm">{models.reason}</p>
        ) : (
          <>
            <p className="mt-2 text-xs text-[var(--muted)]">
              모델은 처음 그릴 때 엔진이 받습니다. 「기본 엔진」은 이미지 생성에서 「엔진이 정함」일 때 쓰는 구성입니다.
            </p>
            <ul className="mt-3 space-y-4">
              {(models.families ?? []).map((f) => (
                <li key={f.id}>
                  <p className="text-sm font-bold">{f.name ?? f.id}</p>
                  <ul className="mt-2 space-y-2">
                    {(f.variants ?? []).map((v) => {
                      // 기본 판이 비어 있으면(「엔진이 정함」) 엔진이 이 PC에 추천한 구성을 기본 엔진으로 표시(주인님 「기본엔진 표시하기 해줘」)
                      const defVid = models.defaultId ?? recommended(models, pc)?.variant.id;
                      const isDefault = defVid === v.id;
                      const auto = isDefault && !models.defaultId;
                      const info = [v.note ?? "", typeof v.recVramGB === "number" ? `권장 그래픽 메모리 ${v.recVramGB}GB` : "", v.installed ? "받아 둠" : `받기 ${gb(v.downloadBytes)}`].filter(Boolean).join(" · ");
                      const warn = v.status === "unavailable" ? "못 씀" : v.status === "slow" ? "느림" : v.status === "available" && v.tight ? "메모리 빠듯" : "";
                      return (
                        // 한 줄로(2026-11-25 주인님 「2줄 안되게 1줄로 표시 처리해」) — 긴 설명은 말줄임, 전체는 마우스를 올리면.
                        // 단 767px 이하는 버튼이 다음 줄로 내려간다(2026-11-27 주인님 「1번 방식」, 375px에서 「지우기…」 9px 넘침)
                        <li key={v.id} className={`flex flex-wrap md:flex-nowrap items-center gap-2 rounded-xl border border-[var(--line)] px-3 py-2 text-xs ${v.status === "unavailable" ? "opacity-50" : ""}`}>
                          <b className="shrink-0">{v.quant ?? v.id}</b>
                          <span className="min-w-0 flex-1 truncate text-[var(--muted)]" title={[info, v.reason ?? ""].filter(Boolean).join(" · ")}>
                            {info}
                          </span>
                          {v.recommended && <span className="shrink-0 whitespace-nowrap rounded bg-[var(--accent)]/20 px-1.5">엔진 추천</span>}
                          {isDefault && <span className="shrink-0 whitespace-nowrap rounded bg-[var(--accent)] px-1.5 text-black" title={auto ? "기본으로 정한 구성이 없어 엔진이 고른 구성입니다" : undefined}>{auto ? "기본 엔진(엔진이 정함)" : "기본 엔진"}</span>}
                          {warn && <span className="shrink-0 whitespace-nowrap text-amber-300" title={v.reason ?? ""}>⚠ {warn}</span>}
                          {(!isDefault || auto) && v.status !== "unavailable" && isLegacyFamily(f.id) && (
                            <button type="button" disabled={!!busy} onClick={() => void makeDefault(v, f.name ?? f.id)} className={`${ghost} shrink-0 whitespace-nowrap`}>
                              {busy === v.id ? "바꾸는 중…" : "기본 엔진으로"}
                            </button>
                          )}
                          {manage && v.installed && (askDelete === v.id ? (
                            <span role="group" aria-label="모델 지우기 확인" className="flex shrink-0 gap-1 whitespace-nowrap">
                              <button type="button" disabled={!!busy} onClick={() => void removeModel(v, f.name ?? f.id)} className={`${ghost} border-red-500/60 text-red-200`}>
                                {busy === `del:${v.id}` ? "지우는 중…" : "정말 지우기"}
                              </button>
                              <button type="button" autoFocus onClick={() => setAskDelete(null)} className={ghost}>
                                그만두기
                              </button>
                            </span>
                          ) : (
                            <button type="button" disabled={!!busy} onClick={() => setAskDelete(v.id)} className={`${ghost} shrink-0 whitespace-nowrap`}>
                              지우기…
                            </button>
                          ))}
                        </li>
                      );
                    })}
                  </ul>
                </li>
              ))}
            </ul>
          </>
        )}
        {msg && msg.place !== "top" && (
          <p role={msg.ok ? "status" : "alert"} className={`mt-3 rounded-xl border p-3 text-sm ${msg.ok ? "border-[var(--accent)]/40" : "border-red-500/40 bg-red-500/10 text-red-200"}`}>
            {msg.text}
          </p>
        )}
      </section>

      <section className={card}>
        <h2 className="text-base font-bold">💾 그림 모델 저장 공간</h2>
        {/* 엔진 모델 루트(0.8.9 model-root) — 기본은 루트 하나 아래 그림·음악 모델·결과, 원하면 각각 다른 폴더(주인님 결정, 계약 §10) */}
        {hasRoot && root && (
          <div className="mt-3 space-y-2 rounded-xl border border-[var(--accent)]/40 p-3 text-sm" data-testid="model-root">
            <p>
              📁 <span className="text-[var(--muted)]">엔진 모델 폴더(루트)</span> <b>{folderLabel(root)}</b>
            </p>
            <ul className="space-y-0.5 text-xs text-[var(--muted)]">
              <li>• {rootSummary(root).models}</li>
              <li>• {rootSummary(root).outputs}</li>
              <li>• 새로 정하는 기본값(엔진 0.8.9): 루트 아래 「Image_Model」·「Music_Model」·「Image_Output」·「Music_Output」 — 지금 쓰는 폴더는 위에 보이는 그대로이며, 모델·결과 폴더는 각각 원하는 위치로 따로 바꿀 수 있습니다</li>
            </ul>
            {moveLine(root.move) && (
              <p role={root.move.state === "failed" ? "alert" : "status"} className={`text-xs ${root.move.state === "failed" ? "text-red-200" : "text-amber-200"}`}>
                {moveLine(root.move)}
              </p>
            )}
            {hold && (
              <button type="button" disabled={!!busy} onClick={() => void refresh()} className={ghost}>
                🔄 상태 다시 읽기
              </button>
            )}
            <div className="flex flex-wrap gap-2">
              <button type="button" disabled={!!busy || locked} onClick={() => void pickRoot()} className={button}>
                {busy === "pickroot" ? "PC에서 폴더를 고르는 중…" : "📁 모델 폴더 바꾸기(그림·음악 함께)"}
              </button>
              {!root.modelsTogether && (
                <button type="button" disabled={!!busy || locked} onClick={() => void pickRoot()} className={ghost}>
                  🧲 한 루트로 합치기
                </button>
              )}
            </div>
            {rootPick && (
              <div role="group" aria-label="엔진 모델 루트 바꾸기 확인" className="space-y-2 rounded-xl border border-[var(--line)] p-3 text-xs">
                <p>
                  고른 폴더: <b>{folderLabel(rootPick)}</b> — 기본 위치를 쓰는 그림·음악 모델을 이 폴더 아래 「Image_Model」·「Music_Model」로 함께 옮깁니다. 따로 정해 둔 모델 폴더·결과 폴더와 이미 저장한 그림·노래 파일은 그대로 둡니다. 복사가 필요하면 모델 크기에 따라 시간이 걸릴 수 있으니, 옮기는 동안 그림·음악 만들기는 쉬어 주세요.
                </p>
                <div className="flex gap-2">
                  <button type="button" disabled={!!busy || locked} onClick={() => void confirmRoot()} className={button}>
                    {busy === "root" ? "시작하는 중…" : "이 폴더로 옮기기"}
                  </button>
                  <button type="button" autoFocus onClick={() => setRootPick(null)} className={ghost}>
                    그만두기
                  </button>
                </div>
              </div>
            )}
          </div>
        )}
        {msg && msg.place === "folder" && (
          <p role={msg.ok ? "status" : "alert"} className={`mt-3 rounded-xl border p-3 text-sm ${msg.ok ? "border-[var(--accent)]/40" : "border-red-500/40 bg-red-500/10 text-red-200"}`}>
            {msg.text}
          </p>
        )}
        <p className="mt-1 text-xs text-[var(--muted)]">사용 중이거나 설치할 수 있는 그림 모델입니다.</p>
        {!paired || !models || models.reason ? (
          <p className="mt-2 text-sm text-[var(--muted)]">엔진을 켜고 연결하면 그림 모델 목록과 크기가 보입니다.</p>
        ) : (
          <div className="mt-3 space-y-3">
            <div className="flex flex-wrap gap-2">
              <button type="button" disabled={!!busy} onClick={recheckAll} className={ghost}>
                🔄 크기 다시 재기
              </button>
            </div>
            <ModelStorageTable
              groups={storageGroups(models)}
              manage={manage}
              busy={busy || (hold ? "hold" : "")}
              askId={askDelete}
              onAsk={setAskDelete}
              onDelete={(gid, gname, vid) => {
                setAskDelete(null);
                setDelWhere("table");
                void removeFamily(gid, gname, [vid]);
              }}
            />
            <p className="text-[11px] text-[var(--muted)]">크기는 엔진이 알려 주는 받을 때 크기(약)입니다. 「사용 중」 구성은 다른 구성을 기본 엔진으로 바꾼 뒤 지울 수 있습니다{manage ? "" : "(지우기·폴더 바꾸기는 엔진 0.8.8부터)"}.</p>
          </div>
        )}
        {/* 표에서 지운 결과·「다시 확인」은 목록 유무(models)와 상관없이 — 목록 GET이 실패해 표가 사라져도 결과와 버튼이 남는다(Master msg_bc4e3fc1fd9a) */}
        {delNote && delWhere === "table" && (() => {
          const sum = noteSummary(delNote);
          return (
            <div role={sum.ok ? "status" : "alert"} data-testid="table-delete-result" className={`mt-3 rounded-xl border p-3 text-sm ${sum.ok ? "border-[var(--accent)]/40" : "border-red-500/40 bg-red-500/10 text-red-200"}`}>
              <p>{sum.text}</p>
              {delNote.listed === "failed" && (
                <button type="button" onClick={recheck} className={`${ghost} mt-2`}>
                  🔄 다시 확인
                </button>
              )}
            </div>
          );
        })()}
        {/* 현재 폴더는 「폴더 옮기기」 묶음 바로 위, 엔진 판과 관계없이 항상 — 긴 모델 표 위에 있어 안 보이던 것(2026-11-28 주인님 「현재의 이미지모델 폴더 위치를 표시해주기로 했잖아」) */}
        <dl className="mt-4 min-w-0 rounded-xl border border-[var(--accent)]/40 p-3">
          <dt className="text-xs text-[var(--muted)]">📂 현재 그림 모델 폴더</dt>
          <dd className="mt-1 text-sm">
            {modelFolder ? (
              <code data-testid="current-image-model-folder" className="font-mono [overflow-wrap:anywhere]">{modelFolder}</code>
            ) : (
              <span className="text-[var(--muted)]">
                {!statusRead
                  ? "엔진 상태 확인 중…"
                  : !online || !paired
                    ? "엔진을 연결하면 확인할 수 있습니다."
                    : locked
                      ? "폴더 상태가 확인되면 표시됩니다."
                      : mine && /^\d+\.\d+\.\d+$/.test(mine) && newerThan("0.9.1", mine)
                        ? `폴더 위치는 엔진 0.9.1부터 표시됩니다. 지금 엔진은 v${mine}입니다 — 위 「원클릭 다운로드 센터」에서 새 엔진을 받아 주세요.`
                        : "현재 폴더 경로를 확인할 수 없습니다."}
              </span>
            )}
          </dd>
        </dl>
        {!manage ? (
          <p className="mt-2 text-sm text-[var(--muted)]">
            모델 폴더 옮기기는 엔진 0.8.8부터 이 화면에서 할 수 있습니다. 새 엔진이 나오면 위 「원클릭 다운로드 센터」에 표시되고, 설치하면 이 칸이 열립니다.
          </p>
        ) : (
          <div className="mt-4 space-y-4 text-sm">
            <StorageView pc={pc} models={models} savesToOutput={hasOutput} />
            <div>
              <p className="font-bold">{hasRoot ? "📁 그림 모델만 다른 폴더로 옮기기" : "📁 그림 모델 폴더 옮기기(다른 드라이브로)"}</p>
              <p className="mt-1 text-xs text-[var(--muted)]">버튼을 누르면 회원님 PC에 폴더 선택 창이 뜹니다. 고른 폴더는 5분 안에 한 번만 쓸 수 있습니다. 그림을 그리는 중에는 옮길 수 없습니다.</p>
              {models?.moving && <p className="mt-2 text-xs">옮기는 중… {typeof models.moving.total === "number" && models.moving.total > 0 ? `${Math.round(((models.moving.done ?? 0) / models.moving.total) * 100)}%` : ""}</p>}
              {models?.moveFailed && <p className="mt-2 text-xs text-amber-200">지난번 폴더 옮기기가 끝나지 못했습니다. 엔진 창을 확인한 뒤 다시 골라 주세요.</p>}
              {!picked ? (
                <button type="button" disabled={!!busy || locked} onClick={() => void pickFolder()} className={`${ghost} mt-2`}>
                  {busy === "pick" ? "PC에서 폴더를 고르는 중…" : "폴더 고르기"}
                </button>
              ) : (
                <div className="mt-2 space-y-2 rounded-xl border border-[var(--line)] p-3 text-xs">
                  <p>
                    고른 폴더: <b>{folderLabel(picked)}</b>
                  </p>
                  {!hasRoot && (
                    <p className="text-amber-200">
                      옮겨질 위치: <b>{folderLabel(picked)} \ ImageModels</b> — 지금 엔진(0.8.8)은 고른 폴더 안에 「ImageModels」 폴더를 만들어 그 안에 둡니다. 원하는 구조가 아니면 「그만두기」를 눌러 주세요.
                    </p>
                  )}
                  <div role="radiogroup" aria-label="옮기는 방법" className="flex flex-wrap gap-2">
                    <button type="button" role="radio" aria-checked={moveMode === "move"} onClick={() => setMoveMode("move")} className={ghost}>받아 둔 모델 옮기기</button>
                    <button type="button" role="radio" aria-checked={moveMode === "fresh"} onClick={() => setMoveMode("fresh")} className={ghost}>새 폴더에서 다시 받기</button>
                  </div>
                  <div className="flex gap-2">
                    <button type="button" disabled={!!busy || locked} onClick={() => void moveFolder()} className={button}>
                      {busy === "move" ? "옮기는 중…" : "이 폴더로 바꾸기"}
                    </button>
                    <button type="button" onClick={() => setPicked(null)} className={ghost}>
                      그만두기
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        )}
      </section>

      <SpeedTable />
    </div>
  );
}
