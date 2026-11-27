"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { CONVERT_PROVIDER_LABEL, costHint, findConvertModel, type ConvertProvider } from "@/lib/convert/models";
import { useDismiss } from "./useDismiss";
import type { ConvertMode, ConvertTarget } from "@/lib/convert/protocol";
import { ConvertRequestError, applyConverted, canConvert, fetchConvertStatus, linesToConvert, loadConvertMode, loadConvertSettings, requestConversion, saveConvertMode, saveConvertSettings, singleFlight, type ApplyResult, type ConvertSettings, type ConvertStatus } from "@/lib/convert/client";

const MAIN_SITE_URL = process.env.NEXT_PUBLIC_MAIN_SITE_URL ?? "https://www.buylife.xyz";
const button = "rounded-xl bg-[var(--accent)] px-4 py-2.5 text-sm font-bold text-black disabled:opacity-40";
const ghost = "rounded-xl border border-[var(--line)] px-4 py-2.5 text-sm disabled:opacity-40";
/** 변환 AI 목록 항목 — 어두운 바탕·밝은 글자로 고정(펼친 목록이 흰 바탕이어도 읽히게) */
const OPTION = "bg-[var(--surface)] text-[var(--ink)]";

/**
 * 한글 설명을 영문으로 바꾸는 선택 기능. 꺼져 있는 것이 기본이다.
 * - 켜면 처음 한 번 비용 안내에 동의한다. 회원 본인 AI 키로 유료 호출이 나간다.
 * - 변환은 「변환」 버튼을 누를 때 한 번만 요청한다(자동 호출·자동 재시도 없음).
 * - 변환은 설명 칸의 글만 바꾼다. 그림을 엔진에 맡기는 것은 아래 「일괄 시작」으로 따로 한다.
 * - 실패하면 설명 칸의 글은 그대로다.
 */
export function ConvertPanel({ memberId, text, getText, onText, disabled, target = "natural" }: { memberId: string; /** 고른 그림 모델이 읽는 글 형식(SDXL 계열 = tags) */ target?: ConvertTarget; text: string; /** 지금 이 순간의 글(그릴 때의 값이 아니라) */ getText: () => string; onText: (next: string) => void; disabled: boolean }) {
  // 회원별 설정은 화면을 만들 때 한 번 읽는다. 회원이 바뀌면 부르는 쪽이 key로 이 칸을 새로 만든다 —
  // 앞 회원의 설정·결과가 다음 회원 화면에 남지 않고, 다른 회원 칸에 저장되지도 않는다.
  const [settings, setSettings] = useState<ConvertSettings>(() => loadConvertSettings(window.localStorage, memberId));
  const [mode, setModeState] = useState<ConvertMode>(() => loadConvertMode(window.localStorage, memberId));
  const setMode = (m: ConvertMode) => {
    setModeState(m);
    saveConvertMode(window.localStorage, memberId, m);
  };
  const [status, setStatus] = useState<ConvertStatus | null>(null);
  const [statusError, setStatusError] = useState<string | null>(null);
  const [asking, setAsking] = useState(false);
  // 동의 창: Esc로 닫고, 닫히면 「켜기」 버튼으로 초점이 돌아간다.
  const turnOnButton = useDismiss(asking, () => setAsking(false));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<{ message: string; needKey: boolean } | null>(null);
  const [done, setDone] = useState<ApplyResult | null>(null);
  // 이 칸이 화면에서 사라진 뒤(회원이 바뀌거나 화면을 떠남)에 도착한 변환 응답은 쓰지 않는다.
  const alive = useRef(true);
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);
  // 빠르게 두 번 눌러도 요청은 한 번만(버튼 비활성은 다음 그리기에야 반영되므로 그보다 먼저 막는다). 이 화면(탭) 안에서만 유효하다.
  const gate = useRef(singleFlight()).current;

  const update = (next: ConvertSettings) => {
    setSettings(next);
    saveConvertSettings(window.localStorage, memberId, next);
  };

  // 등록된 키와 고를 수 있는 모델을 읽는다(AI 호출이 아니다). 사용자가 켜려고 할 때만 읽는다.
  const readStatus = async (): Promise<ConvertStatus | null> => {
    setStatusError(null);
    try {
      const s = await fetchConvertStatus(fetch);
      setStatus(s);
      return s;
    } catch (e) {
      setStatus(null);
      setStatusError(e instanceof Error ? e.message : "등록된 키를 확인하지 못했습니다.");
      return null;
    }
  };
  // 켜져 있는 채로 화면이 열리면 등록 상태를 한 번 읽는다(AI 호출이 아니다). 화면이 닫힌 뒤에 온 응답은 버린다.
  const enabled = settings.enabled;
  useEffect(() => {
    if (!enabled || status) return; // 이미 읽었으면 다시 읽지 않는다
    let gone = false;
    fetchConvertStatus(fetch).then(
      (s) => {
        if (!gone) setStatus(s);
      },
      (e) => {
        if (gone) return;
        setStatus(null);
        setStatusError(e instanceof Error ? e.message : "등록된 키를 확인하지 못했습니다.");
      },
    );
    return () => {
      gone = true;
    };
  }, [enabled, status]);

  const pending = useMemo(() => linesToConvert(text, () => "preview0"), [text]).items.length;
  const model = findConvertModel(settings.model);
  const hasAnyKey = !!status && status.models.length > 0;

  const turnOn = async () => {
    setError(null);
    const s = status ?? (await readStatus());
    if (!s) return;
    const chosen = findConvertModel(settings.model) && s.keys[findConvertModel(settings.model)!.provider] ? settings.model : s.defaultModel;
    if (settings.consent && chosen) update({ enabled: true, consent: true, model: chosen });
    else {
      setSettings((v) => ({ ...v, model: chosen }));
      setAsking(true); // 키가 없으면 이 창에서 등록 안내를 보여 준다
    }
  };

  const convert = () =>
    gate.run(async () => {
      // 동의하고 켠 상태에서만 요청한다(버튼 조건과 같은 검사를 누르는 순간 한 번 더).
      if (disabled || !model || !canConvert(settings, status, pending)) return;
      setError(null);
      setDone(null);
      const { items, problem } = linesToConvert(text);
      if (problem) return setError({ message: problem, needKey: false });
      if (!items.length) return;
      setBusy(true);
      try {
        const results = await requestConversion(fetch, model.id, items, undefined, { mode, target }); // 한 번만. 실패해도 다시 부르지 않는다
        if (!alive.current) return; // 떠난 화면의 응답
        // 응답이 도착한 **지금 이 순간의 글**에 반영한다 — 기다리는 동안 고친 줄·지운 줄·바꾼 장수를 옛 글로 덮지 않는다.
        // 읽기와 쓰기를 한 번에 이어서 한다(그 사이에 다른 편집이 끼어들 수 없다).
        const applied = applyConverted(getText(), items, results);
        onText(applied.text);
        setDone(applied);
      } catch (e) {
        // 실패하면 설명 칸의 글은 건드리지 않는다.
        const needKey = e instanceof ConvertRequestError && (e.code === "needKey" || e.code === "auth");
        setError({ message: e instanceof Error ? e.message : "변환하지 못했습니다. 설명은 그대로 두었습니다.", needKey });
      } finally {
        setBusy(false);
      }
    });

  const keyLink = (
    <a href={`${MAIN_SITE_URL}/api-settings`} target="_blank" rel="noreferrer" className="underline">
      메인 사이트 「API 설정」 열기
    </a>
  );

  return (
    <div className="mt-4 rounded-xl border border-[var(--line)] p-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm font-bold">한글로 적고 영문으로 바꾸기 (선택)</p>
        {settings.enabled ? (
          <button type="button" onClick={() => update({ ...settings, enabled: false })} disabled={busy} className={ghost}>
            끄기
          </button>
        ) : (
          <button type="button" ref={turnOnButton} onClick={() => void turnOn()} disabled={busy || asking} className={ghost}>
            켜기
          </button>
        )}
      </div>
      <p className="mt-1 text-xs text-[var(--muted)]">
        회원님이 등록한 AI 키로 한글 설명을 영문으로 바꿉니다. <b>유료 호출</b>이며 비용은 회원님 AI 계정에 청구됩니다. 꺼 두면 AI 키 없이 영문으로 직접 적어 그릴 수 있습니다.
      </p>

      {statusError && (
        <p role="alert" className="mt-2 text-sm text-red-200">
          {statusError}{" "}
          <button type="button" onClick={() => void readStatus()} className="underline">
            다시 확인
          </button>
        </p>
      )}

      {asking && status && (
        <div role="alertdialog" aria-labelledby="convert-title" aria-describedby="convert-desc" className="mt-3 rounded-xl border border-amber-500/40 p-3">
          {hasAnyKey && model ? (
            <>
              <h3 id="convert-title" className="text-sm font-bold">
                회원님의 {CONVERT_PROVIDER_LABEL[model.provider as ConvertProvider]} 키로 유료 호출이 됩니다
              </h3>
              <p id="convert-desc" className="mt-1 text-sm text-[var(--muted)]">
                「영문으로 변환」을 누를 때마다 AI를 한 번 부릅니다. {model.label} 기준 {costHint(model)}입니다(어림값). 자동으로 부르거나 실패했을 때 다시 부르지 않습니다. 변환한 글은 서버에 저장하지 않습니다.
              </p>
              <div className="mt-3 flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => {
                    update({ enabled: true, consent: true, model: model.id });
                    setAsking(false);
                  }}
                  className={button}
                >
                  동의하고 켜기
                </button>
                <button type="button" autoFocus onClick={() => setAsking(false)} className={ghost}>
                  그만두기
                </button>
              </div>
            </>
          ) : (
            <>
              <h3 id="convert-title" className="text-sm font-bold">
                AI 키 등록이 필요합니다
              </h3>
              <p id="convert-desc" className="mt-1 text-sm text-[var(--muted)]">
                OpenAI·Claude·Gemini 가운데 하나의 본인 API 키를 등록하면 켤 수 있습니다. 등록한 키는 다른 프로그램에서도 그대로 씁니다. {keyLink}
              </p>
              <div className="mt-3 flex flex-wrap gap-2">
                <button type="button" onClick={() => void readStatus()} className={ghost}>
                  등록했어요 — 다시 확인
                </button>
                <button type="button" autoFocus onClick={() => setAsking(false)} className={ghost}>
                  닫기
                </button>
              </div>
            </>
          )}
        </div>
      )}

      {settings.enabled && status && (
        <div className="mt-3 space-y-3">
          <div>
            <label htmlFor="convert-model" className="text-xs font-bold">
              변환에 쓸 AI
            </label>
            <select id="convert-model" value={model?.id ?? ""} disabled={busy} onChange={(e) => update({ ...settings, model: e.target.value })} className="mt-1 block w-full rounded-xl border border-[var(--line)] bg-[var(--surface)] px-3 py-2 text-sm text-[var(--ink)] [color-scheme:dark]">
              {/* 펼친 목록은 브라우저 기본(흰 바탕)으로 그려져 밝은 글자가 안 보였다(2026-11-28 주인님 「모델명 안 보이는 부분 보이도록」) — 항목마다 바탕·글자색을 정한다 */}
              {!model && <option value="" className={OPTION}>모델을 골라 주세요</option>}
              {status.models.map((m) => (
                <option key={m.id} value={m.id} className={OPTION}>
                  {CONVERT_PROVIDER_LABEL[m.provider as ConvertProvider]} — {m.label}
                </option>
              ))}
            </select>
            {model && <p className="mt-1 text-xs text-[var(--muted)]">{costHint(model)} (어림값)</p>}
            {!hasAnyKey && (
              <p className="mt-1 text-xs text-amber-200">
                등록된 AI 키가 없습니다. {keyLink}
              </p>
            )}
          </div>
          <fieldset disabled={busy}>
            <legend className="text-xs font-bold">바꾸는 방식</legend>
            <div className="mt-1 flex flex-wrap gap-2">
              {([
                ["optimize", "✨ 최적화(권장)", "뜻은 그대로, 구도·조명·재질 같은 장면 묘사를 더해 그림 모델이 잘 그리는 영문으로"],
                ["literal", "그대로 번역", "적은 뜻만 영문으로 옮깁니다"],
              ] as const).map(([id, label, desc]) => (
                <button key={id} type="button" aria-pressed={mode === id} onClick={() => setMode(id)} className={`min-h-10 rounded-xl border px-3 py-2 text-left text-sm ${mode === id ? "border-[var(--accent)] font-bold" : "border-[var(--line)]"}`}>
                  {label}
                  <span className="block text-xs font-normal text-[var(--muted)]">{desc}</span>
                </button>
              ))}
            </div>
            {target === "tags" && <p className="mt-1 text-xs text-amber-200">고른 모델(SDXL 계열)은 설명 앞부분 약 75토큰만 읽어, 핵심부터 짧은 문구({"약 50단어 이내"})로 만듭니다.</p>}
          </fieldset>
          <button type="button" onClick={() => void convert()} disabled={busy || disabled || !canConvert(settings, status, pending)} className={button}>
            {busy ? "변환하는 중…" : pending > 0 ? `한글 ${pending}줄 영문으로 변환 (AI 1회 호출 · 유료)` : "변환할 한글 줄이 없습니다"}
          </button>
          <p className="text-xs text-[var(--muted)]">변환은 위 설명 칸의 글만 바꿉니다. 바뀐 글을 확인한 뒤 아래 「일괄 시작」을 눌러야 그림을 그립니다.</p>
        </div>
      )}

      {error && (
        <p role="alert" className="mt-3 rounded-xl border border-red-500/40 bg-red-500/10 p-3 text-sm text-red-200">
          {error.message} {error.needKey && keyLink}
        </p>
      )}

      {done && (
        <div className="mt-3 rounded-xl border border-[var(--line)] p-3" aria-live="polite">
          <p className="text-sm">
            {done.applied.length}줄을 영문으로 바꿨습니다.{done.skipped > 0 && ` 변환하는 동안 고치신 ${done.skipped}줄은 그대로 두었습니다.`} 위 설명 칸에서 고칠 수 있습니다.
          </p>
          <ol className="mt-2 space-y-1.5 text-xs">
            {done.applied.map((a) => (
              <li key={a.lineIndex}>
                <span className="text-[var(--muted)]">
                  {a.lineIndex + 1}. {a.ko}
                </span>
                <span className="block">→ {a.en}</span>
              </li>
            ))}
          </ol>
        </div>
      )}
    </div>
  );
}
