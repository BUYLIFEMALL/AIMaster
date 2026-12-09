"use client";

// 📥 수집 주제로 카드뉴스(v1.79 후보) — 「게시글 주제 수집」에서 모은 내 글을 골라 기획·문구 참고 자료로 쓴다.
// 확장 UX: 회원 본인 자료만 조회하고, 기존 입력을 덮기 전에 확인하며, 선택 취소와 직접 입력 복원/보존을 지원한다.
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { AlertTriangle, CheckCircle2, Loader2, RefreshCw, RotateCcw, ShieldCheck, X } from "lucide-react";
import {
  applyCandidate,
  clearCandidateSelection,
  DEFAULT_PROJECT_TITLE,
  editSourceText,
  isManualSource,
  SOURCE_TEXT_MAX,
  needsCandidateOverwriteConfirm,
  snapshotDirectInput,
  type CandidateLike,
  type DirectInputSnapshot,
} from "@/lib/cardnews/candidateSource";
import { useStudio } from "./ProjectProvider";
import { BTN_GHOST, ErrorNote } from "./ui";

type Row = CandidateLike & { created_at: string };

export interface CandidatePickerProps {
  /** 덮어쓰기 전 보존된 직접 입력 스냅샷(상위에서 관리할 때 전달) */
  directDraft?: DirectInputSnapshot | null;
  onSaveDirectDraft?: (snap: DirectInputSnapshot) => void;
  onClearDirectDraft?: () => void;
  onSwitchToDirect?: () => void;
}

const SOURCE_LABEL: Record<string, string> = { http: "웹페이지", rss: "RSS", perplexity: "실시간 트렌드" };

const dateLabel = (iso: string) =>
  new Date(iso).toLocaleDateString("ko-KR", { timeZone: "Asia/Seoul", month: "numeric", day: "numeric" });

const previewText = (s: string | null | undefined, max = 90) => {
  const clean = (s ?? "").replace(/\s+/g, " ").trim();
  if (!clean) return "(본문 없음)";
  return clean.length > max ? `${clean.slice(0, max)}…` : clean;
};

export function CandidatePicker({
  directDraft,
  onSaveDirectDraft,
  onClearDirectDraft,
  onSwitchToDirect,
}: CandidatePickerProps = {}) {
  const { project, update } = useStudio();
  const [rows, setRows] = useState<Row[] | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState<Row | null>(null);
  const [localDraft, setLocalDraft] = useState<DirectInputSnapshot | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const triggerElRef = useRef<HTMLButtonElement | null>(null);
  const cancelBtnRef = useRef<HTMLButtonElement | null>(null);

  const effectiveDraft = directDraft !== undefined ? directDraft : localDraft;

  const saveDraft = (snap: DirectInputSnapshot) => {
    if (onSaveDirectDraft) onSaveDirectDraft(snap);
    else setLocalDraft(snap);
  };

  const clearDraft = () => {
    if (onClearDirectDraft) onClearDirectDraft();
    else setLocalDraft(null);
  };

  const load = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/cardnews/candidates", { cache: "no-store" });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "수집한 주제를 불러오지 못했습니다.");
        return;
      }
      setRows(data.candidates as Row[]);
    } catch {
      setError("네트워크 오류로 불러오지 못했습니다. 잠시 뒤 다시 시도해주세요.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, []);

  // 덮어쓰기 확인 패널이 열리면 취소 버튼으로 초점을 옮기고, Esc로 닫을 때 원래 항목으로 초점을 되돌린다.
  useEffect(() => {
    if (!pending) return;
    cancelBtnRef.current?.focus();
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        setPending(null);
        setNotice("불러오기를 취소해 기존 입력을 그대로 유지했습니다.");
        requestAnimationFrame(() => triggerElRef.current?.focus());
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [pending]);

  const commitCandidate = (row: Row) => {
    // 수집 자료가 아직 적용되지 않은 직접 입력 상태였다면 덮어쓰기 직전 값을 한 번만 보존한다.
    // 통합 연결(2026-12-03): 직접 입력 참고 본문(manual)도 「직접 입력」으로 보고 함께 보존한다.
    if ((!project.source || isManualSource(project.source)) && !effectiveDraft) {
      const hasAnyDirect =
        project.plan.topic.trim().length > 0 ||
        (project.title.trim().length > 0 && project.title.trim() !== DEFAULT_PROJECT_TITLE) ||
        isManualSource(project.source);
      if (hasAnyDirect) {
        saveDraft(snapshotDirectInput(project));
      }
    }
    update((d) => applyCandidate(d, row));
    setPending(null);
    setNotice(`수집 자료 「${(row.title ?? "").trim() || "제목 없음"}」을 불러왔습니다.`);
  };

  const handleSelectRow = (row: Row, el: HTMLButtonElement | null) => {
    setNotice(null);
    if (project.source?.candidateId === row.id) {
      setPending(null);
      return;
    }
    if (needsCandidateOverwriteConfirm(project, row)) {
      triggerElRef.current = el;
      setPending(row);
      return;
    }
    commitCandidate(row);
  };

  const handleCancelConfirm = () => {
    setPending(null);
    setNotice("불러오기를 취소해 기존 입력을 그대로 유지했습니다.");
    requestAnimationFrame(() => triggerElRef.current?.focus());
  };

  const handleDeselect = () => {
    setPending(null);
    if (effectiveDraft) {
      update((d) => clearCandidateSelection(d, { restore: effectiveDraft }));
      clearDraft();
      setNotice("수집 자료 선택을 취소하고 직전 직접 입력을 복원했습니다.");
    } else {
      update((d) => clearCandidateSelection(d));
      setNotice("수집 자료 연결을 해제했습니다. 입력된 제목과 주제는 그대로 유지됩니다.");
    }
  };

  const handleSwitchToDirect = () => {
    setPending(null);
    update((d) => clearCandidateSelection(d, { switchToDirect: true }));
    clearDraft();
    onSwitchToDirect?.();
  };

  const picked = project.source?.candidateId;

  return (
    <div className="space-y-3 rounded-xl border border-sky-400/30 bg-sky-500/5 p-3 sm:p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <p className="text-sm font-bold text-sky-100">📥 내 수집 콘텐츠 불러오기</p>
          <span className="inline-flex items-center gap-1 rounded-full border border-emerald-400/30 bg-emerald-500/10 px-2 py-0.5 text-[11px] font-medium text-emerald-200">
            <ShieldCheck className="h-3 w-3 shrink-0" />
            회원 본인 자료 전용
          </span>
        </div>
        <button
          type="button"
          onClick={() => void load()}
          disabled={loading}
          className={`${BTN_GHOST} min-h-[44px] px-3 py-2 text-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400`}
        >
          {loading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <RefreshCw className="h-3.5 w-3.5" />} 새로고침
        </button>
      </div>

      <p className="text-xs leading-relaxed text-slate-300">
        회원 본인이 「게시글 주제 수집」에서 모은 글만 불러옵니다. 기존 입력이 있으면 덮어쓰기 전에 먼저 확인하며, 불러온 뒤에도 선택 취소로 직접 입력을 유지하거나 되돌릴 수 있습니다.
      </p>

      {error && <ErrorNote message={error} />}

      {pending && (
        <div
          role="alertdialog"
          aria-labelledby="candidate-overwrite-title"
          aria-describedby="candidate-overwrite-desc"
          className="space-y-3 rounded-xl border border-amber-400/50 bg-[#121622] p-3.5 shadow-lg shadow-black/30"
        >
          <div className="flex items-start gap-2.5">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
            <div className="min-w-0 flex-1 space-y-1">
              <p id="candidate-overwrite-title" className="text-sm font-bold text-amber-200">
                기존 입력을 덮어쓰고 수집 콘텐츠를 불러올까요?
              </p>
              <p id="candidate-overwrite-desc" className="text-xs leading-relaxed text-slate-300">
                확인을 누르면 프로젝트 이름과 핵심 주제가 선택한 수집 자료로 바뀝니다. 취소하면 기존 입력이 그대로 유지됩니다.
              </p>
            </div>
          </div>

          <div className="grid gap-2 text-xs sm:grid-cols-2">
            <div className="rounded-lg border border-[#262c3d] bg-[#0d0f17] p-2.5">
              <p className="font-semibold text-slate-400">현재 입력 내용</p>
              <p className="mt-1 break-words font-medium text-slate-100">
                이름: {project.title.trim() || "(비어 있음)"}
              </p>
              <p className="mt-0.5 break-words text-slate-300">
                주제: {project.plan.topic.trim() || "(비어 있음)"}
              </p>
            </div>
            <div className="rounded-lg border border-sky-400/35 bg-sky-500/10 p-2.5">
              <p className="font-semibold text-sky-200">불러올 내 수집 자료</p>
              <p className="mt-1 break-words font-medium text-slate-100">
                {(pending.title ?? "").trim() || "(제목 없음)"}
              </p>
              <p className="mt-0.5 break-words text-slate-300">
                {SOURCE_LABEL[pending.source_type ?? ""] ?? pending.source_type ?? "수집"} · {dateLabel(pending.created_at)} · 본문 {(pending.caption ?? "").trim().length.toLocaleString()}자
              </p>
              <p className="mt-1 line-clamp-2 break-words text-[11px] text-slate-400">
                {previewText(pending.caption, 80)}
              </p>
            </div>
          </div>

          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <button
              ref={cancelBtnRef}
              type="button"
              onClick={handleCancelConfirm}
              className={`${BTN_GHOST} min-h-[44px] w-full px-4 py-2 text-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-300 sm:w-auto`}
            >
              <X className="h-3.5 w-3.5" /> 취소 · 기존 입력 유지
            </button>
            <button
              type="button"
              onClick={() => commitCandidate(pending)}
              className="inline-flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-xl bg-sky-500 px-4 py-2 text-xs font-bold text-slate-950 transition-colors hover:bg-sky-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-300 sm:w-auto"
            >
              <CheckCircle2 className="h-3.5 w-3.5" /> 덮어쓰고 불러오기
            </button>
          </div>
        </div>
      )}

      {rows && rows.length === 0 && (
        <p className="rounded-lg border border-[#262c3d] bg-[#161922] p-3 text-xs text-slate-300">
          아직 수집한 주제가 없습니다.{" "}
          <Link href="/candidates" className="font-semibold text-sky-300 underline hover:text-sky-200">
            게시글 주제 수집
          </Link>
          에서 먼저 모으거나, 위에서 「직접 입력」을 선택해 바로 시작할 수 있습니다.
        </p>
      )}

      {rows && rows.length > 0 && (
        <ul className="max-h-72 space-y-1.5 overflow-y-auto pr-1" aria-label="내가 수집한 게시글 주제 목록">
          {rows.map((r) => {
            const on = picked === r.id;
            const isPending = pending?.id === r.id;
            return (
              <li key={r.id}>
                <button
                  type="button"
                  aria-pressed={on}
                  onClick={(e) => handleSelectRow(r, e.currentTarget)}
                  className={`min-h-[44px] w-full rounded-lg border px-3 py-2.5 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 ${
                    on
                      ? "border-sky-400 bg-sky-500/15"
                      : isPending
                        ? "border-amber-400/70 bg-amber-500/10"
                        : "border-[#262c3d] bg-[#161922] hover:bg-[#1e2230]"
                  }`}
                >
                  <span className="flex flex-wrap items-center justify-between gap-1.5">
                    <span className="min-w-0 flex-1 break-words text-sm font-semibold text-slate-100">
                      {(r.title ?? "").trim() || "(제목 없음)"}
                    </span>
                    {on && (
                      <span className="shrink-0 rounded-full bg-sky-500/20 px-2 py-0.5 text-[11px] font-bold text-sky-200">
                        선택됨
                      </span>
                    )}
                    {!on && isPending && (
                      <span className="shrink-0 rounded-full bg-amber-500/20 px-2 py-0.5 text-[11px] font-bold text-amber-200">
                        확인 대기
                      </span>
                    )}
                  </span>
                  <span className="mt-1 block truncate text-[11px] text-slate-400">
                    {SOURCE_LABEL[r.source_type ?? ""] ?? r.source_type ?? "수집"} · {dateLabel(r.created_at)} · {previewText(r.caption, 60)}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      )}

      {project.source && !isManualSource(project.source) && (
        <div className="space-y-2 rounded-lg border border-sky-400/35 bg-[#121622] p-3">
          <p className="break-words text-xs font-medium text-sky-200">
            적용된 내 수집 자료: 「{project.source.title || "제목 없음"}」 · 본문 {project.source.text.length.toLocaleString()}자
          </p>
          {/* 통합 연결(2026-12-03): 불러온 본문 확인·편집(6000자) — 문구를 쓸 때 이 본문의 사실만 쓰고 문장은 새로 씁니다 */}
          <label className="block text-xs font-semibold text-slate-200" htmlFor="candidate-source-text">
            참고 본문 (고쳐도 됩니다)
          </label>
          <textarea
            id="candidate-source-text"
            className="min-h-32 w-full rounded-lg border border-[#262c3d] bg-[#0d0f17] p-2.5 text-xs leading-relaxed text-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400"
            value={project.source.text}
            maxLength={SOURCE_TEXT_MAX}
            onChange={(e) => update((d) => editSourceText(d, e.target.value))}
          />
          <p className="text-right text-[11px] text-slate-400">
            {project.source.text.length.toLocaleString()} / {SOURCE_TEXT_MAX.toLocaleString()}자
          </p>
          {(project.source.keywords?.length ?? 0) > 0 && (
            <p className="break-words text-[11px] text-slate-300">키워드: {project.source.keywords!.join(", ")}</p>
          )}
          {(project.source.hashtags?.length ?? 0) > 0 && (
            <p className="break-words text-[11px] text-slate-300">해시태그(캡션 맨 앞에 넣음): {project.source.hashtags!.join(" ")}</p>
          )}
          {project.source.origin && (
            // 출처는 참고 표시만(링크·자동 접속 없음)
            <p className="break-all text-[11px] text-slate-400">출처(참고): {project.source.origin}</p>
          )}
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={handleDeselect}
              className={`${BTN_GHOST} min-h-[44px] px-3 py-2 text-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400`}
            >
              <RotateCcw className="h-3.5 w-3.5" />
              {effectiveDraft ? "선택 취소 (직전 직접 입력 복원)" : "선택 취소 (입력 유지)"}
            </button>
            <button
              type="button"
              onClick={handleSwitchToDirect}
              className={`${BTN_GHOST} min-h-[44px] px-3 py-2 text-xs text-slate-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-purple-400`}
            >
              직접 입력으로 전환
            </button>
          </div>
        </div>
      )}

      {notice && (
        <p role="status" aria-live="polite" className="text-xs text-slate-300">
          {notice}
        </p>
      )}
    </div>
  );
}
