import { NextResponse } from "next/server";
import { checkProgramAccessApi } from "@/lib/access";
import { KEY_PROVIDERS, type KeyProvider } from "@/lib/ai/models";
import { deleteUserKey, listUserKeys, saveUserKey } from "@/lib/keys";

export const dynamic = "force-dynamic";
export const fetchCache = "force-no-store";
const isProvider = (v: unknown): v is KeyProvider => typeof v === "string" && (KEY_PROVIDERS as readonly string[]).includes(v);

/** 회원 본인 키 상태(가린 값만). 키는 공용 user_api_keys — 다른 AIMaster 프로그램과 같이 쓴다. */
export async function GET() {
  const a = await checkProgramAccessApi();
  if (!a.allowed) return NextResponse.json({ error: a.error }, { status: a.status });
  const all = await listUserKeys(a.user.id);
  return NextResponse.json({ keys: Object.fromEntries(KEY_PROVIDERS.map((p) => [p, all[p] ?? null])) });
}

export async function POST(req: Request) {
  const a = await checkProgramAccessApi();
  if (!a.allowed) return NextResponse.json({ error: a.error }, { status: a.status });
  const b = (await req.json().catch(() => ({}))) as { provider?: string; key?: string };
  if (!isProvider(b.provider) || typeof b.key !== "string" || b.key.trim().length < 8 || b.key.length > 500) return NextResponse.json({ error: "키를 다시 확인해 주세요." }, { status: 400 });
  const err = await saveUserKey(a.user.id, b.provider, b.key);
  return err ? NextResponse.json({ error: err }, { status: 500 }) : NextResponse.json({ ok: true });
}

export async function DELETE(req: Request) {
  const a = await checkProgramAccessApi();
  if (!a.allowed) return NextResponse.json({ error: a.error }, { status: a.status });
  const p = new URL(req.url).searchParams.get("provider");
  if (!isProvider(p)) return NextResponse.json({ error: "잘못된 요청입니다." }, { status: 400 });
  const err = await deleteUserKey(a.user.id, p);
  return err ? NextResponse.json({ error: err }, { status: 500 }) : NextResponse.json({ ok: true });
}
