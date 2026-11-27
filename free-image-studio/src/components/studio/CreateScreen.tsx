"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { BATCH_MAX, COPIES_MAX, adoptDraft, buildPlan, clearDraft, confirmUncertain, discardUncertain, draftStatus, loadCompose, parseEntries, saveCompose, saveDraft, setLineCopies, submitRemaining, type DraftStatus, type RunResult } from "@/lib/studio/batch";
import { PRESETS, SIZE_CHOICES, familyVariants, findPreset, findSize, resolveVariantId, type ModelState, type PresetId } from "@/lib/studio/presets";
import { gb } from "@/lib/studio/engineView";
import { ART_STYLES, findArtStyle } from "@/lib/studio/artStyles";
import { createTextCell } from "@/lib/convert/client";
import { ConvertPanel } from "./ConvertPanel";
import { countRows } from "@/lib/studio/countView";
import { COMPARE_COUNT_MAX, INSTALLED_ONLY_FEATURE, UNSUPPORTED_MESSAGE as UNSUPPORTED_NOTE, buildComparePlan, commonSizeIds, compareRows, compareSummary, liveSelection, sameCompareTargets, supportsInstalledOnly } from "@/lib/studio/compare";
import { convertTargetFor } from "@/lib/convert/protocol";
import { SHORT_PROMPT_WORDS, effectiveSizeId, familyButtons, familyKind, familyListed, familySizeIds, wantsAllFamilies, wordCount } from "@/lib/studio/modelFamilies";
import { PromptGenerator } from "./PromptGenerator";
import { LedgerNotice } from "./LedgerNotice";
import { useDismiss } from "./useDismiss";
import { messageOf, useEngine, useHydrated } from "./useEngine";

const card = "rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-5";
const button = "rounded-xl bg-[var(--accent)] px-4 py-3 text-sm font-bold text-black disabled:opacity-40";
const ghost = "rounded-xl border border-[var(--line)] px-4 py-2.5 text-sm disabled:opacity-40";
const chip = (on: boolean) => `rounded-xl border px-3 py-2.5 text-sm ${on ? "border-[var(--accent)] bg-[var(--accent)]/15 font-bold" : "border-[var(--line)]"}`;

/** "auto" 또는 그림 모델 가족 id(예전 두 가족 + 엔진 0.9.2가 알려 준 새 계열) */
type FamilyChoice = string;

const NOTHING_LEFT: DraftStatus = { remaining: 0, otherScope: 0, legacy: 0, uncertain: 0 };

/**
 * 만들기 화면. 브라우저에 붙은 뒤에, **회원마다 따로**(key) 만든다.
 * 그래서 적던 내용·변환 설정·확인 창이 그 회원의 것으로만 시작하고, 회원이 바뀌면 통째로 새로 만들어진다 —
 * 앞 회원이 적던 글이 다음 회원 화면에 보이거나 다음 회원 칸에 저장되지 않는다.
 */
export function CreateScreen({ memberId }: { memberId: string }) {
  const hydrated = useHydrated();
  if (!hydrated) return <p className="mx-auto max-w-3xl text-sm text-[var(--muted)]">화면을 준비하는 중입니다…</p>;
  return <CreateBody key={memberId} memberId={memberId} />;
}

function CreateBody({ memberId }: { memberId: string }) {
  const engine = useEngine(memberId);
  // 적던 내용(줄·줄마다 장수·용도·비율)은 화면을 만들 때 이 회원 것을 한 번 읽는다.
  const [initial] = useState(() => loadCompose(window.localStorage, memberId));
  const [presetId, setPresetId] = useState<PresetId>(() => (initial && findPreset(initial.presetId) ? (initial.presetId as PresetId) : "photo"));
  const [sizeId, setSizeId] = useState<(typeof SIZE_CHOICES)[number]["id"]>(() => (initial ? findSize(initial.sizeId) : null)?.id ?? "wide");
  // 화풍 — 빈 값이면 용도의 기본 화풍(무료음악 음악앨범의 화풍 9종과 같은 목록)
  const [styleId, setStyleId] = useState<string>(() => (initial?.styleId && findArtStyle(initial.styleId) ? initial.styleId : ""));
  const [text, setTextState] = useState(() => initial?.text ?? "");
  // 설명 칸의 글을 고치는 길은 setText 하나다. 「지금 이 순간의 글」(textCell)과 화면의 글을 함께 바꾼다 —
  // 늦게 도착한 변환 응답이 그 순간의 글에 반영되도록(기다리는 동안 고친 것을 덮지 않게).
  const [textCell] = useState(() => createTextCell(initial?.text ?? ""));
  const setText = useCallback((next: string | ((current: string) => string)) => setTextState(textCell.set(next)), [textCell]);
  const [family, setFamily] = useState<FamilyChoice>("auto");
  const [seedText, setSeedText] = useState("");
  // 모델(가족)마다 회원이 고른 세부 구성 — 없으면 자동(엔진 추천). 모델을 바꿔도 각자 고른 것을 기억한다(2026-11-28)
  const [variantPicks, setVariantPicks] = useState<Record<string, string>>({});
  // 여러 모델 비교 생성(2026-11-28 주인님) — 켜면 프롬프트 한 줄을 고른 모델마다 정한 장수만큼. 모델별 장수(0 = 안 고름)
  const [compareOn, setCompareOn] = useState(false);
  const [comparePicks, setComparePicks] = useState<Record<string, number>>({});
  const [models, setModels] = useState<ModelState | null>(null);
  // 엔진 기능 표시(비교 생성은 INSTALLED_ONLY_FEATURE가 있을 때만 맡긴다)
  const [features, setFeatures] = useState<string[]>([]);
  // 맡기다 만 묶음의 상태 — 이어 맡길 수 있는 장 / 연결이 바뀐 장 / 예전 형식이라 맡겼는지 알 수 없는 장.
  // 브라우저에 보관한 묶음과 접수 기록에서 그때그때 읽는다. leftTick은 「다시 읽으라」는 표시일 뿐이다.
  const [leftTick, setLeftTick] = useState(0);
  const pending = useMemo<DraftStatus>(() => (leftTick >= 0 && engine ? draftStatus(engine, window.localStorage) : NOTHING_LEFT), [engine, leftTick]);
  const [dropAsk, setDropAsk] = useState(false);
  const [adoptAsk, setAdoptAsk] = useState(false);
  // 확인 창: Esc로 닫고, 닫히면 연 버튼으로 초점이 돌아간다.
  const dropOpener = useDismiss(dropAsk, () => setDropAsk(false));
  const adoptOpener = useDismiss(adoptAsk, () => setAdoptAsk(false));
  const left = pending.remaining;
  const stuck = pending.otherScope + pending.legacy;
  const [running, setRunning] = useState(false);
  const [progress, setProgress] = useState<[number, number] | null>(null);
  const [result, setResult] = useState<RunResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const stop = useRef(false);

  // 고른 새 계열이 엔진 목록에서 사라지면(옛 엔진으로 되돌림 등) 자동으로 돌아간다 — 고른 값은 그대로 두고 계산으로만
  const familyOn: FamilyChoice = family !== "auto" && !familyListed(models, family) ? "auto" : family;
  const preset = findPreset(presetId)!;
  const familyIdForSize = familyOn === "auto" ? preset.family : familyOn;
  const allowedSizes = useMemo(() => familySizeIds(models, familyIdForSize), [models, familyIdForSize]);
  const cmpRows = useMemo(() => compareRows(models), [models]);
  const cmpSel = useMemo(() => liveSelection(cmpRows, comparePicks), [cmpRows, comparePicks]);
  // 비교 생성: 고른 모델들이 함께 그릴 수 있는 비율만 / 단일: 고른 모델이 그릴 수 있는 비율만 — 회원이 고른 비율(저장 값)은 덮지 않고 이번에만
  const cmpSizes = compareOn ? commonSizeIds(cmpRows, cmpSel.map((c) => c.family)) : null;
  const sizeLimit = compareOn ? cmpSizes : allowedSizes;
  const effSizeId = effectiveSizeId(sizeId, sizeLimit && sizeLimit.length ? sizeLimit : null);
  const size = findSize(effSizeId)!;
  const familyId = familyIdForSize;
  const variants = useMemo(() => familyVariants(models, familyId), [models, familyId]);
  const resolved = useMemo(() => resolveVariantId(models, familyId, variantPicks[familyId]), [models, familyId, variantPicks]);
  const variantId = resolved.id;
  const autoVariant = useMemo(() => resolveVariantId(models, familyId, null).id, [models, familyId]);
  const pickVariant = (id: string | null) =>
    setVariantPicks((p) => {
      const n = { ...p };
      if (id) n[familyId] = id;
      else delete n[familyId];
      return n;
    });
  const fixedSeed = seedText.trim() === "" ? null : Number(seedText);
  // 장수는 줄마다 정한다(줄 끝 「x2」, 표시가 없으면 1장). 아래 줄 목록의 버튼이 그 표시를 고쳐 준다.
  const entries = useMemo(() => parseEntries(text), [text]);
  const plan = useMemo(
    () =>
      compareOn
        ? buildComparePlan({ text, preset, styleId, width: size.width, height: size.height, models, picks: comparePicks, variantPicks, fixedSeed, supported: features.includes(INSTALLED_ONLY_FEATURE) })
        : buildPlan({ text, preset, styleId, width: size.width, height: size.height, variantId, fixedSeed }),
    [compareOn, text, preset, styleId, size, variantId, fixedSeed, models, comparePicks, variantPicks, features],
  );

  const readLeft = useCallback(() => setLeftTick((n) => n + 1), []);

  // 적는 대로 이 회원 칸에 보관한다(이 화면은 이 회원의 것으로만 만들어졌다).
  useEffect(() => {
    saveCompose(window.localStorage, memberId, { text, presetId, sizeId, styleId });
  }, [memberId, text, presetId, sizeId, styleId]);

  useEffect(() => {
    if (!engine) return;
    let gone = false;
    // 엔진 기능 표시를 한 번 읽는다 — 새 계열까지 물을지(image-families)와 비교 생성을 맡길 수 있는지(image-installed-only)에 함께 쓴다
    void (async () => {
      const s = await engine.getStatus().catch(() => null);
      const list = Array.isArray(s?.features) ? s.features.filter((f): f is string => typeof f === "string") : [];
      if (!gone) setFeatures(list);
      return engine.getImageModels({ all: wantsAllFamilies(list) });
    })()
      .then((m) => !gone && setModels(m as ModelState))
      .catch(() => !gone && setModels(null)); // 못 읽으면 구성 이름을 보내지 않고 엔진이 정하게 한다
    return () => {
      gone = true;
    };
  }, [engine]);

  const run = async (fresh: boolean) => {
    if (!engine || running) return;
    setError(null);
    setResult(null);
    stop.current = false;
    setRunning(true);
    try {
      if (fresh) {
        if (plan.errors.length || !plan.items.length) return;
        if (compareOn) {
          // 시작 직전에 엔진 목록·기능을 다시 읽는다 — 그사이 지웠거나 바뀐 모델이 있으면 한 장도 맡기지 않는다
          const fm = (await engine.getImageModels({ all: wantsAllFamilies(features) })) as ModelState;
          const ok = await supportsInstalledOnly(engine);
          const again = buildComparePlan({ text, preset, styleId, width: size.width, height: size.height, models: fm, picks: comparePicks, variantPicks, fixedSeed, supported: ok });
          if (again.errors.length || !sameCompareTargets(plan.items, again.items)) {
            setModels(fm);
            setError(again.errors[0]?.message ?? "엔진의 모델 목록이 바뀌어 맡기지 않았습니다(0장). 선택을 다시 확인한 뒤 일괄 시작을 눌러 주세요.");
            return;
          }
        }
        saveDraft(window.localStorage, memberId, plan.items);
      }
      const out = await submitRemaining(engine, window.localStorage, { onProgress: (d, t) => setProgress([d, t]), shouldStop: () => stop.current });
      setResult(out);
      if (fresh && !out.stopped) setText("");
    } catch (e) {
      setError(messageOf(e, "맡기지 못했습니다."));
    } finally {
      setRunning(false);
      setProgress(null);
      readLeft();
    }
  };
  const discardLeft = () => {
    clearDraft(window.localStorage, memberId);
    readLeft();
    setResult(null);
  };

  const lineErrors = plan.errors.filter((e) => e.line > 0);
  const topErrors = plan.errors.filter((e) => e.line === 0 && text.trim() !== "");
  // 사용자가 확인한 경우에만: 지금 연결에서 맡길 수 없던 남은 장을 새 묶음(새 접수 번호)으로 옮겨 맡긴다.
  const adopt = () => {
    if (!engine) return;
    setAdoptAsk(false);
    setError(null);
    try {
      adoptDraft(engine, window.localStorage, true);
      readLeft();
      void run(false);
    } catch (e) {
      setError(messageOf(e, "남은 장을 옮기지 못했습니다."));
    }
  };

  // 받았는지 모르는 장을 엔진에 물어본다(같은 연결일 때만, 같은 접수 번호를 찾았을 때만 접수됨으로 적는다).
  const askUncertain = async () => {
    if (!engine || running) return;
    setError(null);
    setRunning(true);
    try {
      const r = await confirmUncertain(engine, window.localStorage);
      setError(r.reason === "otherScope" ? "엔진 연결이 바뀌어 이 그림들은 확인할 수 없습니다. 엔진 창에서 직접 확인해 주세요." : r.recovered ? `${r.recovered}장은 엔진이 받은 것을 확인했습니다. 작업 기록에서 볼 수 있습니다.` : "엔진 목록에서 찾지 못했습니다. 받지 않았을 수도 있고, 이미 그린 뒤 목록에서 지워졌을 수도 있습니다.");
    } catch (e) {
      setError(messageOf(e, "확인하지 못했습니다."));
    } finally {
      setRunning(false);
      readLeft();
    }
  };

  // 사용자가 확인한 경우에만: 엔진이 받았는지 알 수 없는 장을 묶음에서 지운다.
  const dropUncertain = () => {
    if (!engine) return;
    setDropAsk(false);
    try {
      discardUncertain(engine, window.localStorage, true);
    } catch (e) {
      setError(messageOf(e, "지우지 못했습니다."));
    }
    readLeft();
  };

  const canStart = !!engine && !running && left === 0 && stuck === 0 && pending.uncertain === 0 && plan.items.length > 0;

  return (
    <div className="mx-auto max-w-6xl space-y-5">
      <header>
        <h1 className="text-xl font-bold">🎨 이미지 생성</h1>
        <p className="mt-1 text-sm text-[var(--muted)]">Step 1에서 프롬프트를 만들고, Step 2에서 그림 모델·용도·비율을 고르면 내 PC가 차례로 그립니다. 한 번에 {BATCH_MAX}장까지 맡길 수 있습니다(서버·AI 이미지 비용 없음).</p>
      </header>

      <LedgerNotice key={memberId} engine={engine} onChange={readLeft} />

      {pending.uncertain > 0 && (
        <section className={`${card} border-amber-500/60`}>
          <p className="text-sm">
            맡기던 도중 끊겨, 엔진이 받았는지 알 수 없는 그림이 <b>{pending.uncertain}장</b> 있습니다. 이 그림은 자동으로 다시 맡기지 않습니다. 엔진 창에서 그려졌는지 확인한 뒤 아래에서 지워 주세요.
          </p>
          {dropAsk ? (
            <div role="alertdialog" aria-labelledby="drop-title" aria-describedby="drop-desc" className="mt-3 rounded-xl border border-amber-500/40 p-3">
              <h2 id="drop-title" className="text-sm font-bold">
                이 {pending.uncertain}장을 맡길 목록에서 지울까요?
              </h2>
              <p id="drop-desc" className="mt-1 text-sm text-[var(--muted)]">
                엔진이 이미 그렸다면 그 그림은 엔진 창에 남아 있습니다. 필요하면 지운 뒤 설명을 다시 적어 맡겨 주세요(이미 그려졌다면 같은 그림이 한 번 더 나옵니다).
              </p>
              <div className="mt-3 flex flex-wrap gap-2">
                <button type="button" onClick={dropUncertain} className={button}>
                  목록에서 지우기
                </button>
                <button type="button" autoFocus onClick={() => setDropAsk(false)} className={ghost}>
                  그만두기
                </button>
              </div>
            </div>
          ) : (
            <div className="mt-3 flex flex-wrap gap-2">
              <button type="button" onClick={() => void askUncertain()} disabled={running} className={button}>
                엔진에 확인
              </button>
              <button type="button" ref={dropOpener} onClick={() => setDropAsk(true)} disabled={running} className={ghost}>
                이 {pending.uncertain}장 정리하기…
              </button>
            </div>
          )}
        </section>
      )}

      {stuck > 0 && (
        <section className={`${card} border-amber-500/60`}>
          <p className="text-sm">
            {pending.legacy > 0
              ? `예전 방식으로 보관된 그림 ${pending.legacy}장이 있습니다. 이 가운데 어느 그림이 이미 엔진에 맡겨졌는지 알 수 없어 자동으로 이어 맡기지 않습니다.`
              : `앞서 맡기다 만 그림 ${pending.otherScope}장이 있는데, 그 뒤 엔진 연결이 바뀌었습니다. 연결이 달라진 채로는 이어 맡기지 않습니다.`}
          </p>
          {adoptAsk ? (
            <div role="alertdialog" aria-labelledby="adopt-title" aria-describedby="adopt-desc" className="mt-3 rounded-xl border border-amber-500/40 p-3">
              <h2 id="adopt-title" className="text-sm font-bold">
                {pending.legacy > 0 ? "같은 그림이 두 번 나올 수 있습니다" : "지금 연결에서 새로 맡길까요?"}
              </h2>
              <p id="adopt-desc" className="mt-1 text-sm text-[var(--muted)]">
                {pending.legacy > 0 ? "이미 엔진이 그린 그림이 섞여 있다면, 새로 맡기면 그 그림을 한 번 더 그립니다." : "아직 엔진에 보내지 않은 장만 지금 연결에서 새로 맡깁니다. 앞 연결에서 이미 맡긴 그림은 엔진 창에서 볼 수 있습니다."}
              </p>
              <div className="mt-3 flex flex-wrap gap-2">
                <button type="button" onClick={adopt} className={button}>
                  새로 맡기기
                </button>
                <button type="button" autoFocus onClick={() => setAdoptAsk(false)} className={ghost}>
                  그만두기
                </button>
              </div>
            </div>
          ) : (
            <div className="mt-3 flex flex-wrap gap-2">
              <button type="button" ref={adoptOpener} onClick={() => setAdoptAsk(true)} disabled={running} className={ghost}>
                남은 {stuck}장 새로 맡기기…
              </button>
              <button type="button" onClick={discardLeft} disabled={running} className={ghost}>
                남은 장 버리기
              </button>
            </div>
          )}
        </section>
      )}

      {left > 0 && (
        <section className={`${card} border-[var(--accent)]`}>
          <p className="text-sm">
            앞서 맡기다 만 그림이 <b>{left}장</b> 남아 있습니다. 이어서 맡기거나 버린 뒤에 새 묶음을 시작할 수 있습니다.
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            <button type="button" onClick={() => void run(false)} disabled={running} className={button}>
              남은 {left}장 이어서 맡기기
            </button>
            <button type="button" onClick={discardLeft} disabled={running} className={ghost}>
              남은 장 버리기
            </button>
          </div>
        </section>
      )}

      {/* 프롬프트 생성기·게시판 결과는 설명 칸 맨 아래 한 줄로 들어간다(설명 칸을 고치는 길은 setText 하나) */}
      <PromptGenerator key={memberId} memberId={memberId} disabled={running} onInsert={(line) => setText((t) => (t.trimEnd() ? `${t.trimEnd()}
${line}` : line))} />

      <section aria-labelledby="step2-title" className="space-y-4 rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-5 sm:p-6">
        <div className="flex items-start gap-3">
          <span className="shrink-0 rounded-xl border border-[var(--accent)]/40 bg-[var(--accent)]/12 px-3 py-2 text-sm font-bold text-[var(--accent)]">Step 2</span>
          <div className="min-w-0">
            <h2 id="step2-title" className="text-lg font-extrabold">
              🧩 내 PC 그림 모델 & 세부 옵션 선택 생성
            </h2>
            <p className="mt-1 text-sm text-[var(--muted)]">회원님 PC의 엔진이 그래픽카드로 그립니다. 그림 모델과 용도·화풍·비율을 고르고 최종 프롬프트를 확인한 뒤 일괄 시작을 누르세요.</p>
          </div>
        </div>

        <div className={card}>
          <h3 className="text-sm font-bold">그림 모델 선택 <span className="font-normal text-[var(--muted)]">· 내 PC(무료, 키 불필요)</span></h3>
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <button type="button" aria-pressed={compareOn} disabled={running} onClick={() => setCompareOn((v) => !v)} className={`${chip(compareOn)} min-h-10`}>
              🔀 여러 모델로 비교 생성
            </button>
            <span className="text-xs text-[var(--muted)]">같은 프롬프트 한 줄을 고른 모델마다 정한 장수만큼 그립니다(합계 최대 {BATCH_MAX}장).</span>
          </div>
          {compareOn && !features.includes(INSTALLED_ONLY_FEATURE) && (
            <p role="alert" className="mt-3 rounded-xl border border-amber-500/40 p-3 text-sm text-amber-200">{UNSUPPORTED_NOTE}</p>
          )}
          {compareOn && (
            <ul className="mt-3 space-y-2" aria-label="비교할 모델과 장수">
              {cmpRows.length === 0 && <li className="text-sm text-[var(--muted)]">엔진에서 모델 목록을 읽으면 여기에 모델이 나옵니다.</li>}
              {cmpRows.map((r) => {
                const n = comparePicks[r.family] ?? 0;
                const on = r.usable && n > 0;
                const setN = (v: number) => setComparePicks((p) => ({ ...p, [r.family]: Math.max(0, Math.min(COMPARE_COUNT_MAX, v)) }));
                return (
                  <li key={r.family} className={`flex flex-wrap items-center justify-between gap-2 rounded-xl border px-3 py-2 text-sm ${on ? "border-[var(--accent)]" : "border-[var(--line)]"} ${r.usable ? "" : "opacity-50"}`}>
                    <label className="flex min-w-0 flex-1 flex-wrap items-center gap-2">
                      <input type="checkbox" className="h-5 w-5 shrink-0" disabled={!r.usable || running} checked={on} onChange={(e) => setN(e.target.checked ? Math.max(1, n) : 0)} />
                      <span className="font-bold">{r.name}</span>
                      <span className="text-xs text-[var(--muted)]">{[r.note, r.sizes ? `${r.sizes.map((z) => `${z.width}×${z.height}`).join("·")}만` : ""].filter(Boolean).join(" · ")}</span>
                    </label>
                    <span role="group" aria-label={`${r.name} 장수`} className="flex shrink-0 items-center gap-1">
                      <button type="button" aria-label="한 장 줄이기" disabled={!on || running || n <= 1} onClick={() => setN(n - 1)} className={`${chip(false)} min-h-10 min-w-10 px-0 disabled:opacity-40`}>−</button>
                      <span className="w-12 text-center font-bold">{on ? `${n}장` : "—"}</span>
                      <button type="button" aria-label="한 장 늘리기" disabled={!on || running || n >= COMPARE_COUNT_MAX} onClick={() => setN(n + 1)} className={`${chip(false)} min-h-10 min-w-10 px-0 disabled:opacity-40`}>+</button>
                    </span>
                  </li>
                );
              })}
            </ul>
          )}
          <div className={`mt-3 grid gap-2 sm:grid-cols-3 ${compareOn ? "hidden" : ""}`}>
            {[
              ["auto", "✨ 용도에 맞게(권장)", familyButtons(models).some((b) => b.isNew) ? "고른 용도에 맞는 모델을 자동으로(🆕 새 모델은 직접 고를 때만)" : "고른 용도에 맞는 모델을 자동으로"] as const,
              ...familyButtons(models).map((b) => [b.id, b.label, b.desc] as const),
            ].map(([id, label, desc]) => (
              <button key={id} type="button" aria-pressed={familyOn === id} onClick={() => setFamily(id)} className={`${chip(familyOn === id)} text-left`}>
                <span className="block">{label}</span>
                <span className="mt-1 block text-xs font-normal text-[var(--muted)]">{desc}</span>
              </button>
            ))}
          </div>
          {!compareOn && variants.length > 0 && (
            <div className="mt-4">
              <p className="text-xs font-bold">세부 모델(구성) 선택 <span className="font-normal text-[var(--muted)]">· 같은 모델의 용량·품질 차이 판</span></p>
              <div role="group" aria-label="세부 모델(구성)" className="mt-2 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                <button type="button" aria-pressed={!resolved.manual} onClick={() => pickVariant(null)} className={`${chip(!resolved.manual)} text-left`}>
                  <span className="block">✨ 자동(권장)</span>
                  <span className="mt-1 block text-xs font-normal text-[var(--muted)]">{autoVariant ? `이 PC에 맞는 ${autoVariant.split(":")[1]?.toUpperCase()}을(를) 엔진이 고릅니다` : "엔진이 정합니다"}</span>
                </button>
                {variants.map((v) => {
                  const on = resolved.manual && variantId === v.id;
                  const off = v.status === "unavailable";
                  const badge = off ? "못 씀" : v.status === "slow" ? "느림" : v.tight ? "메모리 빠듯" : "";
                  return (
                    <button key={v.id} type="button" aria-pressed={on} disabled={off} onClick={() => pickVariant(v.id)} title={v.reason ?? ""} className={`${chip(on)} text-left disabled:opacity-40`}>
                      <span className="flex flex-wrap items-center gap-1.5">
                        <b>{v.quant ?? v.id.split(":")[1]}</b>
                        {v.familyRecommended && <span className="rounded bg-[var(--accent)]/20 px-1.5 text-xs font-normal">추천</span>}
                        {badge && <span className="text-xs font-normal text-amber-300">⚠ {badge}</span>}
                      </span>
                      <span className="mt-1 block text-xs font-normal text-[var(--muted)]">
                        {[v.note ?? "", typeof v.recVramGB === "number" ? `권장 그래픽 메모리 ${v.recVramGB}GB` : "", v.installed ? "받아 둠" : `처음 쓸 때 받기 ${gb(v.downloadBytes)}`].filter(Boolean).join(" · ")}
                      </span>
                    </button>
                  );
                })}
              </div>
              <p className="mt-2 text-xs text-[var(--muted)]">받아 두지 않은 구성을 고르면 처음 그릴 때 엔진이 내려받습니다(수 GB, 시간이 걸립니다). 그래픽 메모리가 모자라면 엔진이 한 단계 작은 구성으로 다시 그릴 수 있습니다.</p>
            </div>
          )}
          <p className="mt-2 text-xs text-[var(--muted)]">
            {variantId ? `쓸 구성: ${variantId} (${resolved.manual ? "직접 고름" : "이 PC에 맞는 구성을 엔진이 골랐습니다"})` : "구성은 엔진이 정합니다."}
          </p>
        </div>

        <details className={card}>
          <summary className="cursor-pointer text-sm font-bold">⚙ 세부 옵션(시드)</summary>
          <div className="mt-3 space-y-4 text-sm">
            <div>
              <label htmlFor="seed" className="font-bold">
                시드(비워 두면 그림마다 무작위)
              </label>
              <input id="seed" inputMode="numeric" value={seedText} onChange={(e) => setSeedText(e.target.value.replace(/\D/g, "").slice(0, 10))} className="mt-2 block w-40 rounded-xl border border-[var(--line)] bg-transparent px-3 py-2" />
              <p className="mt-1 text-xs text-[var(--muted)]">같은 시드·같은 설명·같은 구성이면 같은 그림이 나옵니다.</p>
            </div>
          </div>
        </details>

      <section className={card}>
        <h2 className="text-sm font-bold">1. 용도</h2>
        <div className="mt-3 grid grid-cols-2 gap-2 md:grid-cols-4">
          {PRESETS.map((p) => (
            <button key={p.id} type="button" aria-pressed={p.id === presetId} onClick={() => setPresetId(p.id)} className={`${chip(p.id === presetId)} text-left`}>
              <span className="block text-lg">{p.emoji}</span>
              <span className="block">{p.label}</span>
              <span className="mt-1 block text-xs font-normal text-[var(--muted)]">{p.hint}</span>
            </button>
          ))}
        </div>
      </section>

      <section className={card}>
        <h2 className="text-sm font-bold">
          2. 화풍 <span className="font-normal text-[var(--muted)]">· 고르지 않으면 용도에 맞는 기본 화풍({findArtStyle(preset.style)?.label})</span>
        </h2>
        <div className="mt-3 flex flex-wrap gap-2">
          <button type="button" aria-pressed={styleId === ""} onClick={() => setStyleId("")} disabled={running} className={chip(styleId === "")}>
            용도 기본
          </button>
          {ART_STYLES.map((s) => (
            <button key={s.id} type="button" aria-pressed={s.id === styleId} onClick={() => setStyleId(s.id)} disabled={running} className={chip(s.id === styleId)}>
              {s.label}
            </button>
          ))}
        </div>
      </section>

      <section className={card}>
        <h2 className="text-sm font-bold">3. 비율</h2>
        <div className="mt-3 flex flex-wrap gap-2">
          {SIZE_CHOICES.map((s) => (
            <button key={s.id} type="button" aria-pressed={s.id === size.id} disabled={!!sizeLimit && sizeLimit.length > 0 && !sizeLimit.includes(s.id)} onClick={() => setSizeId(s.id)} className={`${chip(s.id === size.id)} disabled:opacity-40`}>
              {s.label} <span className="text-xs text-[var(--muted)]">{s.width}×{s.height}</span>
            </button>
          ))}
        </div>
        {!compareOn && allowedSizes && (
          <p className="mt-2 text-xs text-amber-200">
            고른 모델은 {SIZE_CHOICES.filter((c) => allowedSizes.includes(c.id)).map((c) => c.label).join(" · ")}만 그립니다.{effSizeId !== sizeId && " 이번에는 이 비율로 그리고, 고르신 비율은 다른 모델을 고르면 다시 쓰입니다."}
          </p>
        )}
      </section>


      <section className={card}>
        <label htmlFor="lines" className="text-sm font-bold">
          4. 최종 프롬프트 — 한 줄에 그림 하나(영문)
        </label>
        <textarea
          id="lines"
          value={text}
          onChange={(e) => setText(e.target.value)}
          rows={8}
          disabled={running}
          placeholder={`${preset.example}\n(한 줄 더 적으면 그림이 하나 더 만들어집니다)`}
          className="mt-3 w-full rounded-xl border border-[var(--line)] bg-transparent p-3 text-sm leading-relaxed"
        />
        <p className="mt-2 text-xs text-[var(--muted)]">내 PC 그림 모델은 영어만 읽습니다. 고른 화풍과 용도에 맞는 표현(화풍·구도·글자 없음 등)은 자동으로 덧붙습니다.</p>
        {familyKind(models, familyIdForSize) === "unet-ckpt" && plan.items.some((it) => wordCount(it.prompt) > SHORT_PROMPT_WORDS) && (
          <p className="mt-2 text-xs text-amber-200">
            ⚠ 고른 모델은 설명 앞부분(약 {SHORT_PROMPT_WORDS}단어)만 읽습니다. 화풍·용도 문구가 뒤에 붙으므로 핵심을 앞에 짧게 적어 주세요(그대로 보내도 됩니다).
          </p>
        )}
        <ConvertPanel key={memberId} memberId={memberId} target={familyKind(models, familyIdForSize) === "unet-ckpt" ? "tags" : convertTargetFor(familyOn === "auto" ? null : familyOn)} text={text} getText={textCell.get} onText={setText} disabled={running} />
        <p className="mt-2 text-xs text-[var(--muted)]">
          {compareOn
            ? "비교 생성 중입니다. 프롬프트는 한 줄만 쓰고, 장수는 위 「그림 모델 선택」에서 모델마다 정합니다."
            : `한 줄에 그림 하나입니다. 같은 프롬프트로 더 그리려면 아래에서 장수를 고르세요(최대 ${COPIES_MAX}장).`}
        </p>
        {!compareOn && entries.length > 0 && (
          <div className="mt-3 rounded-xl border border-[var(--line)] p-3">
            <p className="text-sm font-bold">🖼 생성 장수</p>
            <ol className="mt-2 space-y-2" aria-label="줄마다 그릴 장수">
              {countRows(entries).map((r) => {
                const i = r.index;
                return (
                  <li key={i} className="flex flex-wrap items-center justify-between gap-2 text-sm">
                    <span className="font-bold">{r.label}</span>
                    <span role="group" aria-label={`${i + 1}번째 줄 장수`} className="flex shrink-0 gap-1.5">
                      {Array.from({ length: COPIES_MAX }, (_, k) => k + 1).map((n) => (
                        <button key={n} type="button" disabled={running} aria-pressed={r.copies === n} onClick={() => setText((t) => setLineCopies(t, i, n))} className={`${chip(r.copies === n)} min-h-10 min-w-14 px-3 py-2 text-sm`}>
                          {n}장
                        </button>
                      ))}
                    </span>
                    {r.bad && <span className="w-full text-xs text-red-300">이 줄의 장수 표시가 올바르지 않습니다. 1장 또는 {COPIES_MAX}장을 눌러 주세요.</span>}
                  </li>
                );
              })}
            </ol>
          </div>
        )}
        <p className={`mt-3 text-right text-sm font-bold ${plan.total > BATCH_MAX ? "text-red-300" : ""}`} aria-live="polite">
          {/* 2026-11-28 주인님 「아래 표시를 「선택 합계 N장 / 최대 24장」으로」 — 단일·비교 모두 같은 문구, 아래 일괄 시작과 같은 계획의 숫자 */}
          <span className="text-base text-[var(--accent)]">{compareSummary(plan.total)}</span>
        </p>
        {(topErrors.length > 0 || lineErrors.length > 0) && (
          <ul role="alert" className="mt-3 space-y-1 rounded-xl border border-red-500/40 bg-red-500/10 p-3 text-sm text-red-200">
            {topErrors.map((e) => (
              <li key={e.message}>{e.message}</li>
            ))}
            {lineErrors.map((e) => (
              <li key={e.line}>
                {e.line}번째 줄: {e.message}
              </li>
            ))}
            {/[가-힣]/.test(text) && <li className="text-amber-200">💡 한글 줄은 위 「한글로 적고 영문으로 바꾸기」의 「✨ 최적화」로 한 번에 그림 모델용 영문으로 바꿀 수 있습니다.</li>}
          </ul>
        )}
      </section>

      {error && (
        <p role="alert" className="rounded-xl border border-red-500/40 bg-red-500/10 p-3 text-sm text-red-200">
          {error}
        </p>
      )}

      {running ? (
        <div className={card}>
          <p className="text-sm">엔진에 맡기는 중입니다{progress ? ` (${progress[0]} / ${progress[1]})` : "…"}</p>
          <button type="button" onClick={() => (stop.current = true)} className={`${ghost} mt-3`}>
            그만 맡기기
          </button>
        </div>
      ) : (
        <button type="button" onClick={() => void run(true)} disabled={!canStart} className={`${button} w-full text-base`}>
          {plan.items.length > 0 ? `▶ ${plan.items.length}장 일괄 시작` : "▶ 일괄 시작"}
        </button>
      )}

      {result && (
        <section className={card} aria-live="polite">
          <p className="text-sm">
            {result.sent}장을 엔진에 맡겼습니다.{result.stopped ? ` 중간에 멈췄습니다 — ${result.stopped.message}` : " 이제 화면을 닫아도 엔진이 켜져 있으면 계속 그립니다."}
            {result.remaining > 0 && ` 남은 ${result.remaining}장은 위에서 이어서 맡길 수 있습니다.`}
          </p>
          <Link href="/jobs" className={`${button} mt-3 inline-block`}>
            🖼 작업 결과 갤러리 보기
          </Link>
        </section>
      )}
      </section>
    </div>
  );
}
