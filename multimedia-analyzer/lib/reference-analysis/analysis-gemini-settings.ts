import "server-only";

import { credentialGroup, geminiPrograms, type GeminiProgram } from "./analysis-credential-contract";
import { openRuntimeGeminiCredentialStore, type GeminiCredentialStore } from "./analysis-credential-store";

type Environment = Readonly<Record<string, string | undefined>>;
export type GeminiSettings = { key: string; model: string };

// 멀티미디어 분석 자동화: 운영자 환경변수 키로 회원 요청을 처리하지 않는다(최상위 규칙 — 회원 본인 키만).
// 호출부 모양을 지키려고 함수는 남기고 항상 "없음"을 돌려준다.
export function environmentGemini(_program: GeminiProgram, _env: Environment): GeminiSettings | undefined {
  return undefined;
}

export async function currentGeminiSettings(owner: string, program: GeminiProgram,
  store = openRuntimeGeminiCredentialStore(), env: Environment = process.env): Promise<GeminiSettings | undefined> {
  const saved = await store?.open(owner, credentialGroup(program));
  const model = saved?.models[program];
  if (saved && model) return { key: saved.apiKey, model };
  return environmentGemini(program, env);
}

export async function geminiCredentialMetadata(owner: string, store: GeminiCredentialStore | null, env: Environment) {
  const values = await store?.metadata(owner) ?? [];
  const reference = values.find(row => row.group === "reference");
  const music = values.find(row => row.group === "music");
  const group = (row: typeof reference) => ({ version: row?.version ?? 0, updatedAt: row?.updatedAt ?? null });
  const programs = Object.fromEntries(geminiPrograms.map(program => {
    const row = program === "music" ? music : reference;
    const stored = row?.models[program];
    const tested = row?.lastTest[program];
    const fallback = stored ? undefined : environmentGemini(program, env);
    return [program, { configured: !!(stored || fallback), source: stored ? "stored" : fallback ? "environment" : "none",
      modelId: stored ?? fallback?.model ?? null, lastTest: tested?.version === row?.version ? tested ?? null : null }];
  }));
  return { storage: store ? "ready" : "unavailable", groups: { reference: group(reference), music: group(music) }, programs };
}
