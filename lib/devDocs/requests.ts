import type { DevRequest } from "@/components/admin/devdocs/types";
import type { createServiceClient } from "@/lib/supabase/server";

export const BASE_COLUMNS = "id, kind, target_path, target_role, note, status, handled_by, commit_sha, reject_reason, handled_at, created_at";
export const LIST_COLUMNS = `${BASE_COLUMNS}, category, title, from_session, parent_id, link, cost`;
export const isMissingColumn = (error: { code?: string } | null) => error?.code === "42703";

const PAGE_SIZE = 100;
const HISTORY_LIMIT = 300;

export async function loadDevRequests(service: ReturnType<typeof createServiceClient>) {
  async function load(columns: string) {
    const query = () => service.from("admin_dev_requests").select(columns)
      .order("created_at", { ascending: false }).order("id", { ascending: false });
    const history = await query().neq("status", "open").limit(HISTORY_LIMIT);
    if (history.error) return { data: null, error: history.error };

    // Recent results must never consume the space for pending requests.
    const pending: DevRequest[] = [];
    let afterId = "";
    for (;;) {
      const open = service.from("admin_dev_requests").select(columns).eq("status", "open").order("id").limit(PAGE_SIZE);
      const page = await (afterId ? open.gt("id", afterId) : open);
      if (page.error) return { data: null, error: page.error };
      const rows = page.data as unknown as DevRequest[];
      pending.push(...rows);
      if (rows.length < PAGE_SIZE) break;
      afterId = rows[rows.length - 1].id;
    }

    pending.sort((a, b) => Date.parse(b.created_at) - Date.parse(a.created_at) || b.id.localeCompare(a.id));
    const byId = new Map(pending.map((request) => [request.id, request]));
    for (const request of history.data as unknown as DevRequest[]) {
      if (!byId.has(request.id)) byId.set(request.id, request);
    }
    return { data: [...byId.values()], error: null };
  }

  const requests = await load(LIST_COLUMNS);
  return isMissingColumn(requests.error) ? load(BASE_COLUMNS) : requests;
}
