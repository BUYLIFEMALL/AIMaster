import { createServiceClient } from "@/lib/supabase/service";
import { parseClassLayout, type ClassLayout } from "./catalog";
import {
  CLASS_SETTINGS_KEY,
  CONCURRENT_EDIT_ERROR,
  computeNextRevision,
  readClassSettingsWithClient,
  writeClassSettingsWithClient,
  type ClassSettingsResult,
  type SiteSettingsClient,
} from "./settingsCore";

export {
  CLASS_SETTINGS_KEY,
  CONCURRENT_EDIT_ERROR,
  computeNextRevision,
  type ClassSettingsResult,
};

export async function readClassSettings(): Promise<ClassSettingsResult> {
  const supabase = createServiceClient() as unknown as SiteSettingsClient;
  return readClassSettingsWithClient(supabase, parseClassLayout);
}

export async function writeClassSettings(
  layout: ClassLayout,
  expectedRevision: string | null
): Promise<{ revision: string }> {
  const supabase = createServiceClient() as unknown as SiteSettingsClient;
  return writeClassSettingsWithClient(supabase, layout, expectedRevision);
}
