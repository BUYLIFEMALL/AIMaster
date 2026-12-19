import { afterEach, describe, expect, it, vi } from "vitest";
import { z } from "zod";

vi.mock("server-only", () => ({}));

import { requestShortsGeminiJson } from "@/lib/reference-analysis/shorts-gemini-json";
import { createShortsVaultStore } from "@/lib/reference-analysis/shorts-vault-store";
import { projectDocument } from "./admin-shorts-vault-fixture";

const owner = "20000000-0000-4000-8000-00000000000a";
const created = new Date("2026-12-18T00:00:00.000Z");

function fakePool(expires: Date | number) {
  const row = { id: "30000000-0000-4000-8000-000000000001", revision: 1, document: projectDocument(),
    created_at: created, updated_at: created, expires_at: expires };
  const query = vi.fn(async (sql: string) => {
    if (sql.includes("AS ok FROM pg_roles")) return { rows: [{ ok: true }] };
    if (sql.startsWith("SELECT id::text, revision")) return { rows: [row] };
    return { rows: [], rowCount: 0 };
  });
  return { connect: async () => ({ query, release: () => undefined }) } as never;
}

describe("보관 예외 계정 만료값", () => {
  it("DB 만료가 infinity(pg는 Infinity로 읽음)면 expiresAt은 null(기간 제한 없음)", async () => {
    const [item] = await createShortsVaultStore(fakePool(Infinity)).listProjects(owner);
    expect(item.expiresAt).toBeNull();
  });
  it("일반 계정은 지금처럼 30일 뒤 날짜를 돌려준다", async () => {
    const expires = new Date(created.getTime() + 30 * 86_400_000);
    const [item] = await createShortsVaultStore(fakePool(expires)).listProjects(owner);
    expect(item.expiresAt).toBe(expires.toISOString());
  });
});

describe("Gemini 실패 응답 기록", () => {
  afterEach(() => vi.restoreAllMocks());
  it("성공이 아닌 응답이면 상태 코드와 모델 이름만 남기고 model_error를 돌려준다", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => undefined);
    const key = "synthetic-key-for-test-only";
    const result = await requestShortsGeminiJson({
      settings: { key, model: "gemini-test-model" } as never, instruction: "합성 지시", input: { topic: "합성 입력" },
      schema: z.object({ ok: z.boolean() }), maxOutputTokens: 64, responseByteLimit: 1024,
      signal: new AbortController().signal, send: async () => new Response("합성 오류 본문", { status: 400 }),
    });
    expect(result).toEqual({ code: "model_error" });
    expect(warn).toHaveBeenCalledTimes(1);
    const logged = String(warn.mock.calls[0][0]);
    expect(JSON.parse(logged)).toEqual({ event: "shorts_gemini_http_error", status: 400, model: "gemini-test-model" });
    expect(logged).not.toContain(key);
    expect(logged).not.toContain("합성");
  });
});
