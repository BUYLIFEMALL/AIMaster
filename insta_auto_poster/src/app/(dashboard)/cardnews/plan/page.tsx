"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Loader2, Sparkles } from "lucide-react";
import { CATEGORIES, CUSTOM_CATEGORY, PAGE_COUNTS, RATIOS, TONES, type ToneId } from "@/lib/cardnews/presets";
import { applyCandidate, clearCandidateSelection, isManualSource, setManualSourceText, SOURCE_TEXT_MAX } from "@/lib/cardnews/candidateSource";
import { useStudio } from "@/components/cardnews/studio/ProjectProvider";
import { RemakePanel } from "@/components/cardnews/studio/RemakePanel";
import { CandidatePicker } from "@/components/cardnews/studio/CandidatePicker";
import { BTN_PRIMARY, Card, EnginePicker, ErrorNote, Field, INPUT, SELECT, StepHeader } from "@/components/cardnews/studio/ui";

type StartMode = "topic" | "remake" | "source";

export default function PlanPage() {
  const { project, update, keys, hydrated, newProject, directDraft, setDirectDraft } = useStudio(); // 직전 직접 입력 기억: 프로젝트별 세션 상태(화면 왕복 유지, 저장 데이터 제외)
  const { plan } = project;
  const isCustom = !CATEGORIES.some((c) => c.value === plan.category);
  const [topics, setTopics] = useState<string[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<{ message: string; needKey?: boolean } | null>(null);
  const [showPicker, setShowPicker] = useState(false);

  // 📥 「게시글 주제 수집」 목록의 「카드뉴스 만들기」(?candidate=<id>) → 새 카드뉴스를 그 주제로 시작
  const handoffDone = useRef(false);
  useEffect(() => {
    if (!hydrated || handoffDone.current) return;
    handoffDone.current = true;
    const id = new URLSearchParams(window.location.search).get("candidate");
    if (!id) return;
    window.history.replaceState(null, "", window.location.pathname); // 새로고침해도 다시 만들지 않게
    void (async () => {
      try {
        const res = await fetch(`/api/cardnews/candidates?id=${encodeURIComponent(id)}`, { cache: "no-store" });
        const data = await res.json();
        if (!res.ok) {
          setError({ message: data.error || "수집한 주제를 불러오지 못했습니다." });
          return;
        }
        newProject();
        update((d) => applyCandidate(d, data.candidate));
      } catch {
        setError({ message: "네트워크 오류로 수집한 주제를 불러오지 못했습니다." });
      }
    })();
  }, [hydrated, newProject, update]);

  const patchPlan = (patch: Partial<typeof plan>) => update((d) => ({ ...d, plan: { ...d.plan, ...patch } }));

  const switchMode = (nextMode: StartMode) => {
    if (nextMode === "topic") {
      // 직접 입력으로 돌아갈 때 수집 자료 연결만 해제하고 현재 입력한 제목·핵심 주제는 보존한다.
      update((d) => clearCandidateSelection(d, { switchToDirect: true }));
      setDirectDraft(null);
      return;
    }
    update((d) => ({ ...d, startMode: nextMode }));
  };

  const suggest = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/cardnews/topics", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ category: plan.category, engine: project.engine }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError({ message: data.error || "주제를 추천받지 못했습니다.", needKey: data.needApiKey });
        return;
      }
      setTopics(data.topics);
    } catch {
      setError({ message: "네트워크 오류로 추천받지 못했습니다. 잠시 뒤 다시 시도해주세요." });
    } finally {
      setLoading(false);
    }
  };

  const engineReady = keys ? keys[project.engine.provider] : true;
  const mode: StartMode = project.startMode ?? "topic";
  const remakeMode = mode === "remake";
  const sourceMode = mode === "source";

  return (
    <div className="space-y-6">
      <StepHeader
        step={1}
        title="기획"
        desc="인스타그램 타겟 분야와 핵심 주제, 문구 어조, 피드 규격 비율(4:5 세로형 / 1:1 정방형)을 정합니다."
      />

      <div className="grid gap-2 rounded-2xl border border-[#262c3d] bg-[#161922] p-1.5 sm:grid-cols-3" role="group" aria-label="시작 방식">
        {([
          ["topic", "✍️ 직접 입력", "분야와 핵심 주제를 직접 적어 시작합니다"],
          ["source", "📥 수집 콘텐츠 불러오기", "회원 본인이 수집한 글에서 골라 채웁니다"],
          ["remake", "🔥 떡상 리메이크", "반응 좋았던 레퍼런스를 분석해 더 나은 카드로"],
        ] as const).map(([v, label, hint]) => (
          <button
            key={v}
            type="button"
            aria-pressed={mode === v}
            onClick={() => switchMode(v)}
            className={`min-h-[44px] rounded-xl px-3 py-2.5 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-purple-400 ${mode === v ? "bg-gradient-to-r from-pink-500/25 via-purple-500/25 to-amber-500/25 ring-1 ring-purple-400" : "hover:bg-[#1e2230]"}`}
          >
            <span className="block text-sm font-bold text-slate-100">{label}</span>
            <span className="block text-[11px] text-slate-400">{hint}</span>
          </button>
        ))}
      </div>

      <Card className="space-y-4">
        <Field label="프로젝트 이름">
          <input className={INPUT} value={project.title} maxLength={80} onChange={(e) => update((d) => ({ ...d, title: e.target.value }))} />
        </Field>

        <div className="grid gap-4 sm:grid-cols-[1fr_auto]">
          <Field label="분야(카테고리)">
            <select
              className={SELECT}
              value={isCustom ? CUSTOM_CATEGORY : plan.category}
              onChange={(e) => patchPlan({ category: e.target.value === CUSTOM_CATEGORY ? "" : e.target.value })}
            >
              {CATEGORIES.map((c) => (
                <option key={c.value} value={c.value}>
                  {c.label}
                </option>
              ))}
              <option value={CUSTOM_CATEGORY}>직접 입력…</option>
            </select>
          </Field>
          <div className="flex items-end">
            <button type="button" onClick={() => void suggest()} disabled={loading || !plan.category.trim() || !engineReady} className={`${BTN_PRIMARY} min-h-[44px] w-full sm:w-auto`} title="선택한 분야로 핵심 주제 5개를 추천받습니다">
              {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />} 주제 추천
            </button>
          </div>
        </div>
        {isCustom && (
          <Field label="직접 입력한 분야">
            <input className={INPUT} value={plan.category} maxLength={40} placeholder="예: 육아, 여행, 반려동물" onChange={(e) => patchPlan({ category: e.target.value })} />
          </Field>
        )}

        {error && <ErrorNote message={error.message} needKey={error.needKey} />}
        {topics.length > 0 && (
          <div className="flex flex-wrap gap-2">
            {topics.map((t) => (
              <button key={t} type="button" onClick={() => patchPlan({ topic: t })} className="min-h-[44px] rounded-full border border-purple-400/40 bg-purple-500/15 px-3 py-2 text-xs font-medium text-purple-100 hover:bg-purple-500/25">
                {t}
              </button>
            ))}
          </div>
        )}

        {remakeMode && <RemakePanel />}
        {/* 통합 연결(2026-12-03): 직접 입력 화면에서 참고 본문을 붙여 넣거나, 같은 수집 목록을 바로 열 수 있다 */}
        {!remakeMode && !sourceMode && (
          <div className="space-y-3 rounded-xl border border-[#262c3d] bg-[#121622] p-3 sm:p-4">
            <label className="block text-xs font-semibold text-slate-200" htmlFor="manual-source-text">
              참고 본문 직접 입력 (선택)
            </label>
            <textarea
              id="manual-source-text"
              className={`${INPUT} min-h-28 text-xs leading-relaxed`}
              value={isManualSource(project.source) ? project.source?.text ?? "" : ""}
              maxLength={SOURCE_TEXT_MAX}
              placeholder="내가 쓴 메모·기사 요약 등을 붙여 넣으면 문구를 쓸 때 그 사실을 카드에 나눠 담습니다(문장은 새로 씁니다)."
              onChange={(e) => update((d) => setManualSourceText(d, e.target.value))}
            />
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-[11px] text-slate-400">
                {isManualSource(project.source) ? `${(project.source?.text ?? "").length.toLocaleString()} / ${SOURCE_TEXT_MAX.toLocaleString()}자` : "비워 두면 핵심 주제만으로 문구를 씁니다."}
              </p>
              <button
                type="button"
                aria-expanded={showPicker}
                onClick={() => setShowPicker((v) => !v)}
                className="min-h-[44px] rounded-xl border border-sky-400/40 bg-sky-500/10 px-3 py-2 text-xs font-semibold text-sky-100 hover:bg-sky-500/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400"
              >
                📥 {showPicker ? "수집 목록 닫기" : "내 수집 콘텐츠에서 불러오기"}
              </button>
            </div>
            {showPicker && (
              <CandidatePicker
                directDraft={directDraft}
                onSaveDirectDraft={setDirectDraft}
                onClearDirectDraft={() => setDirectDraft(null)}
                onSwitchToDirect={() => setDirectDraft(null)}
              />
            )}
          </div>
        )}
        {sourceMode && (
          <CandidatePicker
            directDraft={directDraft}
            onSaveDirectDraft={setDirectDraft}
            onClearDirectDraft={() => setDirectDraft(null)}
            onSwitchToDirect={() => setDirectDraft(null)}
          />
        )}

        <Field
          label="핵심 주제"
          hint={
            remakeMode
              ? "떡상 분석에서 관점을 고르면 자동으로 채워집니다. 직접 고쳐도 됩니다."
              : sourceMode
                ? "수집 콘텐츠를 고르면 기존 입력 여부를 확인한 뒤 채워집니다. 불러온 뒤에도 직접 다듬을 수 있습니다."
                : "카드 전체를 관통하는 한 줄 주제입니다. 직접 입력하거나 위 추천 주제를 눌러 채울 수 있습니다."
          }
        >
          <textarea className={`${INPUT} min-h-20`} value={plan.topic} maxLength={200} placeholder="예: 매일 1시간 독서의 기적" onChange={(e) => patchPlan({ topic: e.target.value })} />
        </Field>

        <div className="grid gap-4 sm:grid-cols-3">
          <Field label="문구 어조(Tone)">
            <select className={SELECT} value={plan.tone} onChange={(e) => patchPlan({ tone: e.target.value as ToneId })}>
              {TONES.map((t) => (
                <option key={t.value} value={t.value}>
                  {t.label}
                </option>
              ))}
            </select>
          </Field>
          <Field label="페이지 수">
            <div className="flex rounded-xl border border-[#262c3d] bg-[#0d0f17] p-1">
              {PAGE_COUNTS.map((n) => (
                <button
                  key={n}
                  type="button"
                  aria-pressed={plan.pageCount === n}
                  onClick={() => patchPlan({ pageCount: n })}
                  className={`min-h-[44px] flex-1 rounded-lg py-1.5 text-sm font-bold ${plan.pageCount === n ? "bg-violet-600 text-white" : "text-slate-300 hover:bg-[#1e2230]"}`}
                >
                  {n}
                </button>
              ))}
            </div>
          </Field>
          <Field label="비율">
            <select className={SELECT} value={plan.ratio} onChange={(e) => patchPlan({ ratio: e.target.value as typeof plan.ratio })}>
              {RATIOS.map((r) => (
                <option key={r.value} value={r.value}>
                  {r.label}
                </option>
              ))}
            </select>
          </Field>
        </div>
        {plan.tone === "pride" && <p className="text-[11px] text-slate-400">국뽕 어조는 열정적으로 쓰되, 사실이 아닌 수치·주장과 다른 나라를 깎아내리는 표현은 쓰지 않도록 AI에게 지시합니다.</p>}
      </Card>

      <Card>
        <h2 className="mb-3 text-sm font-bold text-slate-100">문구를 쓸 AI</h2>
        <EnginePicker />
      </Card>

      <div className="flex justify-end">
        <Link href="/cardnews/copy" aria-disabled={!plan.topic.trim()} className={`${BTN_PRIMARY} min-h-[44px] ${!plan.topic.trim() ? "pointer-events-none opacity-50" : ""}`}>
          다음: 문구 기획 →
        </Link>
      </div>
    </div>
  );
}
