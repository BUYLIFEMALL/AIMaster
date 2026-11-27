"use client";

// 2026-11-27 Master msg_8c4504ccfd49: 방금 실행한 분석에서 회사 조사 일부가 실패했을 때만, 그 결과 화면에서 한 번 보여 주는 안내.
// 분석 버튼이 이번 실행의 실패 수·허용 코드만 이 탭(sessionStorage)에 jobId별로 남기고, 결과 화면이 한 번 읽은 뒤 바로 지운다.
// 주소 쿼리·DB 저장·네트워크 호출 없음, 도메인·응답 원문 없음. 회사 정보가 없다는 이유로 실패를 추정하지 않는다.
import { useEffect, useState } from "react";

export type ResearchFailureCode =
  | "auth" | "balance" | "tier" | "tier_or_balance" | "forbidden" | "rate_limit" | "model" | "setting" | "upstream" | "other";
export interface ResearchFailures { failed: number; codes: Partial<Record<ResearchFailureCode, number>> }

const ALLOWED: readonly ResearchFailureCode[] = [
  "auth", "balance", "tier", "tier_or_balance", "forbidden", "rate_limit", "model", "setting", "upstream", "other",
];

interface TabStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

export function researchRunKey(jobId: string): string {
  return "competitor-analysis:research-run:" + jobId;
}

function clean(value: unknown): ResearchFailures | null {
  if (!value || typeof value !== "object") return null;
  const raw = (value as { codes?: unknown }).codes;
  if (!raw || typeof raw !== "object") return null;
  const codes: Partial<Record<ResearchFailureCode, number>> = {};
  let sum = 0;
  for (const code of ALLOWED) {
    const n = (raw as Record<string, unknown>)[code];
    if (typeof n === "number" && Number.isInteger(n) && n > 0) {
      codes[code] = n;
      sum += n;
    }
  }
  const failedRaw = (value as { failed?: unknown }).failed;
  const failed = typeof failedRaw === "number" && Number.isInteger(failedRaw) && failedRaw > 0 ? failedRaw : sum;
  if (failed <= 0 || sum <= 0) return null;
  return { failed, codes };
}

/** 저장이 막혀도 예외 없이 false — 화면 이동은 그대로 이어진다. */
export function stashResearchFailures(storage: TabStorage | null | undefined, jobId: string, failures: ResearchFailures): boolean {
  const value = clean(failures);
  if (!storage || !jobId || !value) return false;
  try {
    storage.setItem(researchRunKey(jobId), JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}

/** 그 작업의 안내를 한 번만 돌려주고 바로 지운다. 깨진 값·허용 밖 코드는 버리고, 지우기가 실패하면 보이지 않는다. */
export function takeResearchFailures(storage: TabStorage | null | undefined, jobId: string): ResearchFailures | null {
  if (!storage || !jobId) return null;
  const key = researchRunKey(jobId);
  let text: string | null = null;
  try {
    text = storage.getItem(key);
  } catch {
    return null;
  }
  try {
    storage.removeItem(key);
  } catch {
    // 지우지 못하면 새로고침 때 다시 나타날 수 있으므로 보이지 않는다(한 번만 표시 원칙).
    return null;
  }
  if (!text) return null;
  try {
    return clean(JSON.parse(text));
  } catch {
    return null;
  }
}

const CODE_LINES: Record<ResearchFailureCode, string> = {
  auth: "Perplexity API 키가 맞지 않거나 사용할 수 없습니다. 설정 화면에서 본인 키를 다시 확인해 주세요.",
  balance: "Perplexity 계정의 잔액(크레딧)이 부족합니다. Perplexity 결제 화면에서 잔액을 확인해 주세요.",
  tier: "Perplexity 계정 등급이 이 요청에 필요한 등급보다 낮습니다. Perplexity 콘솔에서 사용 등급을 확인해 주세요.",
  tier_or_balance: "Perplexity 계정 등급 또는 잔액(크레딧) 때문에 요청이 거절됐습니다. Perplexity 콘솔에서 등급과 잔액을 확인해 주세요.",
  forbidden: "Perplexity가 이 키의 요청을 허용하지 않았습니다. 키의 프로젝트 권한을 확인해 주세요.",
  rate_limit: "Perplexity 요청이 잠시 너무 많았습니다. 잠시 뒤에 다시 시도해 주세요.",
  model: "Perplexity 모델을 지금 사용할 수 없습니다. 잠시 뒤에 다시 시도해 주세요.",
  setting: "Perplexity 설정 값이 올바르지 않습니다. 설정 화면을 확인해 주세요.",
  upstream: "Perplexity 서비스가 일시적으로 응답하지 않았습니다. 잠시 뒤에 다시 시도해 주세요.",
  other: "회사 이름 정리나 저장 단계에서 문제가 있었습니다. 잠시 뒤에 다시 시도해 주세요.",
};

/** 고정 한국어 안내만 만든다(원문 없음). */
export function researchFailureLines(failures: ResearchFailures): string[] {
  const lines = [`이번 분석에서 회사 조사 ${failures.failed}곳을 가져오지 못했습니다. 나머지 결과와 분석은 그대로 저장됐습니다.`];
  for (const code of ALLOWED) {
    if (failures.codes[code]) lines.push(`${CODE_LINES[code]} (${failures.codes[code]}곳)`);
  }
  lines.push("원인을 해결한 뒤 「다시 분석」을 누르면 빠진 회사 정보를 다시 조사합니다.");
  return lines;
}

export default function ResearchFailureNotice({ jobId }: { jobId: string }) {
  // 어느 작업의 안내인지 함께 담아, 같은 화면에서 작업이 바뀌면 예전 안내를 보이지 않는다.
  const [shown, setShown] = useState<{ jobId: string; failures: ResearchFailures } | null>(null);

  useEffect(() => {
    let storage: TabStorage | null = null;
    try {
      storage = window.sessionStorage;
    } catch {
      storage = null;
    }
    const taken = takeResearchFailures(storage, jobId);
    // 개발 모드 Strict Mode는 효과를 한 번 더 실행한다 — 같은 작업이면 두 번째의 빈 결과로 첫 안내를 덮어쓰지 않는다(MacMini msg_d98e10b0edb7).
    // 다른 작업으로 바뀌면 예전 안내를 지워, A→B→A로 돌아와도 이미 소비한 안내가 다시 보이지 않게 한다(Codex-test msg_859eb7cc7ec4).
    setShown((prev) => (taken ? { jobId, failures: taken } : prev && prev.jobId === jobId ? prev : null));
  }, [jobId]);

  const failures = shown && shown.jobId === jobId ? shown.failures : null;
  if (!failures) return null;
  const [head, ...rest] = researchFailureLines(failures);
  return (
    <div role="status" className="mx-card border-l-4 border-l-[#f59e0b] p-4 text-sm text-[#fde68a]">
      <p className="font-semibold">⚠️ {head}</p>
      <ul className="mt-2 list-disc space-y-1 pl-5 text-xs">
        {rest.map((line) => (
          <li key={line}>{line}</li>
        ))}
      </ul>
    </div>
  );
}
