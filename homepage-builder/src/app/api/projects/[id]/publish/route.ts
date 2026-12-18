import { NextResponse } from "next/server";
import { createHash } from "node:crypto";
import { checkProgramAccessApi } from "@/lib/access";
import { getUserKey } from "@/lib/keys";
import { createAdminClient } from "@/lib/supabase/admin";
import { buildExport, loadProject } from "@/lib/projectServer";

export const dynamic = "force-dynamic";
export const fetchCache = "force-no-store";
export const maxDuration = 300;
const API = "https://api.vercel.com";

/** 회원 본인 Vercel 토큰으로 회원 본인 Vercel 계정에 공개한다(운영자 Vercel 팀은 쓰지 않음). */
export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const a = await checkProgramAccessApi();
  if (!a.allowed) return NextResponse.json({ error: a.error }, { status: a.status });
  const p = await loadProject(a.user.id, (await params).id);
  if (!p) return NextResponse.json({ error: "프로젝트를 찾을 수 없습니다." }, { status: 404 });
  if (!p.doc.blocks.length && !p.doc.pages?.length) return NextResponse.json({ error: "블록을 하나 이상 넣어 주세요." }, { status: 400 });
  const token = await getUserKey(a.user.id, "vercel_token");
  if (!token) return NextResponse.json({ error: "Vercel 토큰이 없습니다. 「API키등록·플랫폼연동」에서 본인 Vercel 토큰을 등록해 주세요.", needKey: "vercel_token" }, { status: 400 });
  const auth = { Authorization: `Bearer ${token}` };
  try {
    const plan = await buildExport(a.user.id, p.doc, new URL(req.url).origin);
    const all: { file: string; data: Uint8Array }[] = plan.pages.map((pg) => ({ file: pg.path, data: new TextEncoder().encode(pg.html) }));
    const queue = [...plan.files];
    await Promise.all(Array.from({ length: 6 }, async () => {
      while (queue.length) {
        const f = queue.shift()!;
        const r = await fetch(f.url, { signal: AbortSignal.timeout(30_000) }).catch(() => null);
        if (r?.ok) all.push({ file: f.path, data: new Uint8Array(await r.arrayBuffer()) });
      }
    }));
    const refs: { file: string; sha: string; size: number }[] = [];
    const up = [...all];
    let fail = "";
    await Promise.all(Array.from({ length: 6 }, async () => {
      while (up.length && !fail) {
        const f = up.shift()!;
        const sha = createHash("sha1").update(f.data).digest("hex");
        const r = await fetch(`${API}/v2/files`, { method: "POST", headers: { ...auth, "Content-Type": "application/octet-stream", "x-vercel-digest": sha }, body: Buffer.from(f.data), signal: AbortSignal.timeout(60_000) });
        if (r.status === 401 || r.status === 403) { fail = "auth"; return; }
        if (!r.ok) { fail = `files-${r.status}`; return; }
        refs.push({ file: f.file, sha, size: f.data.length });
      }
    }));
    if (fail === "auth") return NextResponse.json({ error: "Vercel 토큰이 올바르지 않거나 권한이 없습니다. 본인 토큰을 다시 등록해 주세요.", needKey: "vercel_token" }, { status: 400 });
    if (fail) return NextResponse.json({ error: "Vercel에 파일을 올리지 못했습니다. 잠시 뒤 다시 시도해 주세요." }, { status: 502 });
    const name = `hb-${p.id.slice(0, 8)}`;
    const dep = await fetch(`${API}/v13/deployments?skipAutoDetectionConfirmation=1`, {
      method: "POST", headers: { ...auth, "Content-Type": "application/json" },
      body: JSON.stringify({ name, files: refs, target: "production", projectSettings: { framework: null } }),
      signal: AbortSignal.timeout(60_000),
    });
    const d = (await dep.json().catch(() => ({}))) as { id?: string; url?: string; error?: { message?: string } };
    if (!dep.ok || !d.id) return NextResponse.json({ error: `Vercel 공개를 시작하지 못했습니다. ${(d.error?.message ?? "").slice(0, 120)}` }, { status: 502 });
    // 준비될 때까지 잠시 기다린다(정적 파일이라 보통 수십 초).
    let url = `https://${d.url}`;
    for (let i = 0; i < 40; i++) {
      await new Promise((r) => setTimeout(r, 3000));
      const s = (await (await fetch(`${API}/v13/deployments/${d.id}`, { headers: auth })).json().catch(() => ({}))) as { readyState?: string; alias?: string[] };
      if (s.readyState === "READY") { if (s.alias?.length) url = `https://${s.alias.find((x) => x.endsWith(".vercel.app") && x.startsWith(name)) ?? s.alias[0]}`; break; }
      if (s.readyState === "ERROR" || s.readyState === "CANCELED") return NextResponse.json({ error: "Vercel 공개 중 오류가 났습니다. 다시 시도해 주세요." }, { status: 502 });
    }
    await createAdminClient().from("homepage_builder_projects").update({ published_url: url, updated_at: new Date().toISOString() }).eq("id", p.id).eq("user_id", a.user.id);
    return NextResponse.json({ url, files: refs.length, missing: plan.files.length + plan.pages.length - all.length });
  } catch {
    return NextResponse.json({ error: "공개하지 못했습니다. 잠시 뒤 다시 시도해 주세요." }, { status: 502 });
  }
}
