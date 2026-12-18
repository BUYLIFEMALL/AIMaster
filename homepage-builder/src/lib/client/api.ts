"use client";
// 화면 요청 도우미: 실패하면 서버가 보낸 한국어 문구와 안내(needKey·needStorage)를 함께 던진다.
export class ApiError extends Error {
  constructor(message: string, public needKey?: string, public needStorage?: string) { super(message); }
}
export async function api<T = unknown>(url: string, init?: RequestInit & { json?: unknown }): Promise<T> {
  const { json, ...rest } = init ?? {};
  const res = await fetch(url, { credentials: "same-origin", ...rest, ...(json !== undefined ? { method: rest.method ?? "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(json) } : {}) });
  const body = (await res.json().catch(() => ({}))) as { error?: string; needKey?: string; needStorage?: string };
  if (!res.ok) throw new ApiError(body.error ?? `요청이 실패했습니다(${res.status}).`, body.needKey, body.needStorage);
  return body as T;
}
