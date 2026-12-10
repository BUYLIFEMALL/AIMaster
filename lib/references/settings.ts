import "server-only";
import { createServiceClient } from "@/lib/supabase/server";
import { defaultReferenceLayout, mergeReferenceLayout, parseReferenceLayout, type ReferenceLayout } from "./catalog";

const key = "reference_catalog_layout_v1";

export type ReferenceSettings = {
  layout: ReferenceLayout;
  revision: string | null;
};

export async function readReferenceSettings(): Promise<ReferenceSettings> {
  const { data, error } = await createServiceClient()
    .from("site_settings").select("value,updated_at").eq("key", key).maybeSingle();
  if (error) throw new Error("Could not load reference catalog settings");
  if (!data) return { layout: defaultReferenceLayout, revision: null };
  const raw: unknown = typeof data.value === "string" ? JSON.parse(data.value) : data.value;
  const layout = parseReferenceLayout(raw);
  if (!layout || typeof data.updated_at !== "string" || !Number.isFinite(Date.parse(data.updated_at))) {
    throw new Error("Invalid reference catalog settings");
  }
  return { layout: mergeReferenceLayout(layout), revision: data.updated_at };
}

export async function writeReferenceSettings(layout: ReferenceLayout, expectedRevision: string | null) {
  const client = createServiceClient();
  const updatedAt = new Date(Math.max(Date.now(), expectedRevision ? Date.parse(expectedRevision) + 1 : 0)).toISOString();
  const row = { key, value: JSON.stringify(layout), updated_at: updatedAt };
  const result = expectedRevision === null
    ? await client.from("site_settings").insert(row).select("updated_at")
    : await client.from("site_settings").update(row).eq("key", key)
        .eq("updated_at", expectedRevision).select("updated_at");
  if (result.error?.code === "23505" || (!result.error && !result.data?.length)) return null;
  if (result.error || typeof result.data?.[0]?.updated_at !== "string") throw new Error("Could not save reference catalog settings");
  return result.data[0].updated_at;
}
