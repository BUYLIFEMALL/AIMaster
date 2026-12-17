import type { ClassLayout } from "./catalog";

export const CLASS_SETTINGS_KEY = "class_page_layout_v1";
export const CONCURRENT_EDIT_ERROR =
  "다른 관리자가 먼저 저장했습니다. 새로고침 후 다시 시도해 주세요.";

export interface ClassSettingsResult {
  layout: ClassLayout;
  revision: string | null;
}

export interface SiteSettingsQueryResult<T> {
  data: T | null;
  error: { code?: string; message: string } | null;
}

export interface SiteSettingsClient {
  from: (table: string) => {
    select: (columns: string) => {
      eq: (column: string, value: string) => {
        maybeSingle: () => Promise<SiteSettingsQueryResult<{ value: unknown; updated_at: unknown }>>;
      };
    };
    insert: (row: { key: string; value: ClassLayout; updated_at: string }) => {
      select: (columns: string) => {
        single: () => Promise<SiteSettingsQueryResult<{ updated_at: unknown }>>;
      };
    };
    update: (row: { value: ClassLayout; updated_at: string }) => {
      eq: (column: string, value: string) => {
        eq: (column: string, value: string) => {
          select: (columns: string) => {
            maybeSingle: () => Promise<SiteSettingsQueryResult<{ updated_at: unknown }>>;
          };
        };
      };
    };
  };
}

/**
 * 성공한 쓰기마다 리비전(updated_at)이 반드시 이전 리비전보다 엄격히 증가(변경)하도록 계산한다.
 * - 같은 밀리초 연속 저장이나 서버 시계 역행(clock skew)에서도 expectedRevision + 1ms 이상을 보장한다.
 */
export function computeNextRevision(
  expectedRevision: string | null,
  nowMs: number = Date.now()
): string {
  const safeNow = Number.isFinite(nowMs) ? nowMs : Date.now();
  const parsed = expectedRevision ? Date.parse(expectedRevision) : Number.NaN;
  const minNextMs = Number.isFinite(parsed) ? parsed + 1 : 0;
  let candidateMs = Math.max(safeNow, minNextMs);
  let candidate = new Date(candidateMs).toISOString();
  if (expectedRevision && candidate === expectedRevision) {
    candidateMs += 1;
    candidate = new Date(candidateMs).toISOString();
  }
  return candidate;
}

function parseRawSettingValue(value: unknown): unknown {
  if (typeof value !== "string") return value;
  try {
    return JSON.parse(value);
  } catch {
    return null;
  }
}

export async function readClassSettingsWithClient(
  supabase: SiteSettingsClient,
  parseLayout: (raw: unknown) => ClassLayout
): Promise<ClassSettingsResult> {
  const { data, error } = await supabase
    .from("site_settings")
    .select("value, updated_at")
    .eq("key", CLASS_SETTINGS_KEY)
    .maybeSingle();

  if (error) {
    throw new Error(`Class 설정 조회 실패: ${error.message}`);
  }

  return {
    layout: parseLayout(parseRawSettingValue(data?.value)),
    revision: typeof data?.updated_at === "string" ? data.updated_at : null,
  };
}

export async function writeClassSettingsWithClient(
  supabase: SiteSettingsClient,
  layout: ClassLayout,
  expectedRevision: string | null,
  nowMs: number = Date.now()
): Promise<{ revision: string }> {
  const nextRevision = computeNextRevision(expectedRevision, nowMs);

  if (expectedRevision === null) {
    const { data, error } = await supabase
      .from("site_settings")
      .insert({ key: CLASS_SETTINGS_KEY, value: layout, updated_at: nextRevision })
      .select("updated_at")
      .single();

    if (error) {
      if (error.code === "23505") {
        throw new Error(CONCURRENT_EDIT_ERROR);
      }
      throw new Error(`Class 설정 저장 실패: ${error.message}`);
    }
    if (typeof data?.updated_at !== "string" || !data.updated_at) {
      throw new Error("Class 설정 저장 실패: 리비전을 확인할 수 없습니다.");
    }
    return { revision: data.updated_at };
  }

  const { data, error } = await supabase
    .from("site_settings")
    .update({ value: layout, updated_at: nextRevision })
    .eq("key", CLASS_SETTINGS_KEY)
    .eq("updated_at", expectedRevision)
    .select("updated_at")
    .maybeSingle();

  if (error) {
    throw new Error(`Class 설정 저장 실패: ${error.message}`);
  }
  if (!data) {
    throw new Error(CONCURRENT_EDIT_ERROR);
  }
  if (typeof data.updated_at !== "string" || data.updated_at === expectedRevision) {
    throw new Error("Class 설정 저장 실패: 리비전이 갱신되지 않았습니다.");
  }
  return { revision: data.updated_at };
}
