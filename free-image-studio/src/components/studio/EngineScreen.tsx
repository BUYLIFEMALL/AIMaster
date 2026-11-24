"use client";

// 「💻 내 PC 엔진」 — 무료음악 자동화의 내 PC 엔진 화면(free-music-studio/src/app/(dashboard)/engine, components/engine/*)을 참고해
// 그림 사이트가 쓸 수 있는 부분만 옮겼다(2026-11-24 주인님 「무료음악 자동화 어떻게 구현했나 참고해」).
// PC 사양 검사·그림 모델 지우기·모델 폴더 옮기기는 엔진이 그림 사이트에 아직 열지 않았다(엔진 PR-C 대기).

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import type { ModelState, ModelVariant } from "@/lib/studio/presets";
import { SPEC_NOTICE_8GB } from "@/lib/studio/notices";
import { loadLatestEngine, newerThan, type LatestEngine } from "@/lib/studio/engineDownload";
import { isKind, messageOf, useEngine } from "./useEngine";

const card = "rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-5";
const button = "rounded-xl bg-[var(--accent)] px-4 py-2.5 text-sm font-bold text-black disabled:opacity-40";
const ghost = "rounded-xl border border-[var(--line)] px-3 py-1.5 text-xs disabled:opacity-40";

const gb = (bytes?: number) => (typeof bytes === "number" && bytes > 0 ? `${(bytes / 1024 ** 3).toFixed(1)}GB` : "크기 모름");

export function EngineScreen({ memberId }: { memberId: string }) {
  const engine = useEngine(memberId);
  const [latest, setLatest] = useState<LatestEngine | null | undefined>(undefined);
  const [mine, setMine] = useState<string | null | undefined>(undefined);
  const [paired, setPaired] = useState(false);
  const [models, setModels] = useState<ModelState | null>(null);
  const [busy, setBusy] = useState("");
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  useEffect(() => {
    let alive = true;
    void loadLatestEngine().then((l) => {
      if (alive) setLatest(l);
    });
    return () => {
      alive = false;
    };
  }, []);

  const refresh = useCallback(async () => {
    if (!engine) return;
    try {
      const s = await engine.getStatus();
      setMine(s?.version ?? null);
      let isPaired = engine.isPaired();
      let m: ModelState | null = null;
      if (s && isPaired) {
        try {
          m = (await engine.getImageModels()) as ModelState;
        } catch (e) {
          if (isKind(e, "needPair")) isPaired = false;
          else {
            const text = messageOf(e, "그림 모델 목록을 읽지 못했습니다.");
            if (text) setMsg({ ok: false, text });
          }
        }
      }
      setPaired(isPaired);
      setModels(m);
    } catch {
      // 화면이 바뀐 뒤의 응답은 버린다
    }
  }, [engine]);

  // 엔진 상태는 화면이 열릴 때 한 번 읽는다(그 뒤는 「다시 확인」). 떠난 화면의 확인은 시작하지 않는다(시작하기 화면과 같은 방식).
  useEffect(() => {
    const t = window.setTimeout(() => void refresh(), 0);
    return () => window.clearTimeout(t);
  }, [refresh]);

  const makeDefault = async (v: ModelVariant, familyName: string) => {
    if (!engine || busy) return;
    setBusy(v.id);
    setMsg(null);
    try {
      await engine.setDefaultImageModel(v.id);
      setMsg({ ok: true, text: `${familyName} ${v.quant ?? ""}을(를) 기본 판으로 했습니다. 만들기에서 「엔진이 정함」을 고르면 이 판으로 그립니다.` });
      await refresh();
    } catch (e) {
      const text = messageOf(e, "기본 판을 바꾸지 못했습니다.");
      if (text) setMsg({ ok: false, text });
    } finally {
      setBusy("");
    }
  };

  const outdated = !!(latest && mine && newerThan(latest.version, mine));

  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <header>
        <h1 className="text-xl font-bold">💻 내 PC 엔진</h1>
        <p className="mt-1 text-sm text-[var(--muted)]">
          그림은 회원님 PC의 엔진이 그래픽카드로 그립니다(서버·AI 이미지 비용이 들지 않습니다). 엔진은 「AI 무료음악·이미지 공용 엔진」(이전 이름: AI 무료음악 자동화 엔진)으로, AI 무료음악 자동화와 같은 프로그램이라 이미 설치했다면 다시 설치하지 않아도 됩니다. 작업 표시줄 🎵 아이콘이 이 엔진입니다.
        </p>
      </header>

      <section className={card}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-base font-bold">📥 엔진 설치 센터</h2>
          <span className="rounded-full border border-[var(--line)] px-3 py-1 text-xs">
            최신 {latest === undefined ? "확인 중…" : latest ? `v${latest.version}${latest.releasedAt ? ` · ${latest.releasedAt}` : ""}` : "확인 못 함"}
          </span>
        </div>
        <p className="mt-3 text-sm">
          내 PC 엔진:{" "}
          <b>{mine === undefined ? "확인 중…" : mine ? `v${mine}` : "응답 없음(설치하지 않았거나 꺼져 있음)"}</b>
          {outdated && <span className="ml-2 rounded-full bg-amber-500/20 px-2 py-0.5 text-xs text-amber-200">새 버전이 있습니다 — 아래에서 받아 설치하면 됩니다(설정·모델은 그대로)</span>}
          {latest && mine && !outdated && <span className="ml-2 rounded-full bg-[var(--accent)]/15 px-2 py-0.5 text-xs">최신입니다</span>}
        </p>
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <a href="/api/engine-download" target="_blank" rel="noreferrer" className={`${button} inline-block`}>
            ⬇ 엔진 받기 (Windows){latest?.sizeMb ? ` · ${latest.sizeMb}MB` : ""}
          </a>
          <button type="button" onClick={() => void refresh()} className={ghost}>
            다시 확인
          </button>
        </div>
        {latest?.sha256 && <p className="mt-2 break-all text-[11px] text-[var(--muted)]">파일 확인값(SHA-256): {latest.sha256}</p>}
        <ol className="mt-4 grid gap-3 sm:grid-cols-3">
          <li className="rounded-xl border border-[var(--line)] p-3 text-sm">
            <b className="block text-xs text-[var(--accent)]">STEP 1</b>받은 설치 파일을 더블클릭해 설치합니다.
          </li>
          <li className="rounded-xl border border-[var(--line)] p-3 text-sm">
            <b className="block text-xs text-[var(--accent)]">STEP 2</b>엔진을 켜면 창에 연결 코드 6자리가 보입니다.
          </li>
          <li className="rounded-xl border border-[var(--line)] p-3 text-sm">
            <b className="block text-xs text-[var(--accent)]">STEP 3</b>
            <Link href="/start" className="underline">
              시작하기
            </Link>
            에서 그 코드로 연결합니다. 브라우저가 「로컬 네트워크 접근」을 물으면 허용해 주세요.
          </li>
        </ol>
        <p className="mt-3 rounded-xl border border-[var(--line)] p-3 text-xs">ℹ️ {SPEC_NOTICE_8GB}</p>
      </section>

      <section className="space-y-3 rounded-2xl border border-rose-500/30 bg-rose-950/10 p-5">
        <h2 className="text-sm font-bold text-rose-200">🛑 「스마트 앱 컨트롤이 … 앱을 차단했습니다」 창이 뜨면</h2>
        <p className="text-xs leading-relaxed">
          윈도우 11의 <b>스마트 앱 컨트롤</b>이 켜져 있으면 서명이 없는 설치 파일이 <b>[실행] 버튼 없이</b> 막힙니다.
        </p>
        <ol className="grid gap-3 sm:grid-cols-2">
          <li className="rounded-xl border border-[var(--line)] p-4 text-xs leading-relaxed">
            <b className="block text-sm">방법 1 · 파일 「차단 해제」</b>
            받은 설치 파일을 마우스 오른쪽 버튼 → <b>[속성]</b> → 「일반」 탭 맨 아래 <b>「보안: 차단 해제」</b> 체크 → <b>[확인]</b> 뒤 다시 실행합니다.
          </li>
          <li className="rounded-xl border border-[var(--line)] p-4 text-xs leading-relaxed">
            <b className="block text-sm">방법 2 · 스마트 앱 컨트롤 끄기</b>
            시작 메뉴 <b>「Windows 보안」</b> → <b>「앱 및 브라우저 컨트롤」</b> → <b>「스마트 앱 컨트롤 설정」</b> → <b>「끄기」</b> 뒤 설치 파일을 다시 실행합니다.
          </li>
        </ol>
        <p className="text-[11px] leading-relaxed text-amber-200/90">⚠️ 윈도우 버전에 따라 한 번 끄면 다시 켜기 어려울 수 있습니다. 바이러스 검사는 그대로 동작합니다. 회사 PC라면 관리자에게 요청해 주세요.</p>
      </section>

      <section className={card}>
        <h2 className="text-base font-bold">🎨 그림 모델</h2>
        {!mine ? (
          <p className="mt-3 text-sm text-[var(--muted)]">엔진을 켜면 이 PC에서 쓸 수 있는 그림 모델이 보입니다.</p>
        ) : !paired ? (
          <p className="mt-3 text-sm text-[var(--muted)]">
            <Link href="/start" className="underline">
              시작하기
            </Link>
            에서 엔진과 연결하면 그림 모델 목록이 보입니다.
          </p>
        ) : !models ? (
          <p className="mt-3 text-sm text-[var(--muted)]">그림 모델 목록을 읽는 중입니다…</p>
        ) : models.reason ? (
          <p className="mt-3 text-sm">{models.reason}</p>
        ) : (
          <>
            <p className="mt-2 text-xs text-[var(--muted)]">
              모델 파일은 처음 그릴 때 엔진이 알아서 받습니다(수 GB, 진행 상황은 작업 기록에 보입니다). 「기본 판」은 만들기에서 「엔진이 정함」일 때 쓰는 판입니다.
            </p>
            <ul className="mt-3 space-y-4">
              {(models.families ?? []).map((f) => (
                <li key={f.id}>
                  <p className="text-sm font-bold">{f.name ?? f.id}</p>
                  <ul className="mt-2 space-y-2">
                    {(f.variants ?? []).map((v) => {
                      const isDefault = models.defaultId === v.id;
                      return (
                        <li key={v.id} className={`flex flex-wrap items-center gap-2 rounded-xl border border-[var(--line)] p-3 text-xs ${v.status === "unavailable" ? "opacity-50" : ""}`}>
                          <span className="min-w-0 flex-1">
                            <b>{v.quant ?? v.id}</b>
                            {v.note ? ` · ${v.note}` : ""}
                            {typeof v.recVramGB === "number" ? ` · 권장 그래픽 메모리 ${v.recVramGB}GB` : ""} · {v.installed ? "받아 둠" : `받기 ${gb(v.downloadBytes)}`}
                            {v.recommended && <span className="ml-1 rounded bg-[var(--accent)]/20 px-1.5">엔진 추천</span>}
                            {isDefault && <span className="ml-1 rounded bg-[var(--accent)] px-1.5 text-black">기본 판</span>}
                            {v.status === "slow" && <span className="ml-1 text-amber-300">· 느림: {v.reason}</span>}
                            {v.status === "available" && v.tight && <span className="ml-1 text-amber-300">· 메모리 빠듯: {v.reason}</span>}
                            {v.status === "unavailable" && <span className="ml-1">· 못 씀: {v.reason}</span>}
                          </span>
                          {!isDefault && v.status !== "unavailable" && (
                            <button type="button" disabled={!!busy} onClick={() => void makeDefault(v, f.name ?? f.id)} className={ghost}>
                              {busy === v.id ? "바꾸는 중…" : "기본 판으로"}
                            </button>
                          )}
                        </li>
                      );
                    })}
                  </ul>
                </li>
              ))}
            </ul>
          </>
        )}
        {msg && (
          <p role={msg.ok ? "status" : "alert"} className={`mt-3 rounded-xl border p-3 text-sm ${msg.ok ? "border-[var(--accent)]/40" : "border-red-500/40 bg-red-500/10 text-red-200"}`}>
            {msg.text}
          </p>
        )}
      </section>

      <section className={card}>
        <h2 className="text-base font-bold">🔍 PC 사양 검사 · 모델 지우기 · 모델 폴더 옮기기</h2>
        <p className="mt-2 text-sm text-[var(--muted)]">
          이 화면에서 바로 할 수 있도록 엔진 새 버전을 준비하고 있습니다. 준비되면 위 「엔진 설치 센터」에 새 버전이 표시되고, 설치하면 이 칸이 열립니다.
        </p>
      </section>
    </div>
  );
}
