// 레퍼런스 체험 「외부 접속 허용」 스위치 — 관리자 화면 읽기·저장 (Claude-dev CC-REF-01, 2026-12-13)
// 메인 사이트 서버 전용. 저장은 DB 함수 reference_demo_public_set(service_role만 실행)으로 켬·끔과 기록을 한 번에 남긴다.
import "server-only";
import { createServiceClient } from "@/lib/supabase/server";
import { PUBLIC_SWITCH_SITES, isPublicSwitchOpen, type PublicSwitchSlug } from "./publicSwitchRules";

export type PublicSwitchState = { slug: PublicSwitchSlug; name: string; open: boolean; expiresAt: string | null };
export type PublicSwitchLog = { slug: string; action: "on" | "off"; expiresAt: string | null; createdAt: string };

export async function readPublicSwitches(): Promise<{ sites: PublicSwitchState[]; logs: PublicSwitchLog[] }> {
  const client = createServiceClient();
  const [rows, logs] = await Promise.all([
    client.from("reference_demo_public_access").select("enabled, expires_at, programs!inner(slug)"),
    client.from("reference_demo_public_access_log").select("action, expires_at, created_at, programs!inner(slug)")
      .order("created_at", { ascending: false }).limit(10),
  ]);
  if (rows.error || logs.error) throw new Error("Could not load reference public switches");
  const now = Date.now();
  type SwitchRow = { enabled: boolean; expires_at: string | null; programs: unknown };
  type LogRow = { action: string; expires_at: string | null; created_at: string; programs: unknown };
  const switchRows = (rows.data ?? []) as SwitchRow[];
  const logRows = (logs.data ?? []) as LogRow[];
  const slugOf = (row: { programs: unknown }) => {
    const program = Array.isArray(row.programs) ? row.programs[0] : row.programs;
    return (program as { slug?: string } | null)?.slug ?? "";
  };
  const sites = PUBLIC_SWITCH_SITES.map((site) => {
    const row = switchRows.find((r) => slugOf(r) === site.slug);
    const open = isPublicSwitchOpen(row, now);
    return { slug: site.slug, name: site.name, open, expiresAt: open ? row!.expires_at : null };
  });
  return {
    sites,
    logs: logRows.map((r) => ({
      slug: slugOf(r), action: r.action === "on" ? "on" as const : "off" as const, expiresAt: r.expires_at, createdAt: r.created_at,
    })),
  };
}

/** hours = null이면 끄기. 성공하면 새 자동 꺼짐 시각(끄면 null). */
export async function writePublicSwitch(slug: PublicSwitchSlug, hours: number | null, actor: string): Promise<string | null> {
  const { data, error } = await createServiceClient().rpc("reference_demo_public_set", { p_slug: slug, p_hours: hours, p_actor: actor });
  if (error) throw new Error("Could not save reference public switch");
  return (data as string | null) ?? null;
}
