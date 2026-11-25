"use server";

import { revalidatePath } from "next/cache";
import { requireProgramAccess } from "@/lib/access";
import { createClient } from "@/lib/supabase/server";
import { generateReportForTopic, ReportKeyError } from "@/lib/reportEngine";
import { EXPECTED_MEMBER_HEADER, MEMBER_MISMATCH_MESSAGE } from "@/lib/expectedMember";
import { isPerplexityRequestError, type PerplexityErrorCode } from "@/lib/perplexityErrors";
import { validatePerplexitySetting } from "@/lib/perplexityModels";
import { topicFormSchema } from "@/lib/validation";
import { currentTextModel } from "@/lib/textModels";
import type { SupabaseClient } from "@supabase/supabase-js";
import { createAdminClient } from "@/lib/supabase/admin";
import { ensureMemberSchedulerRunning, memberCronjobKey, memberSchedulerMode, platformSchedulerEnabled, stopMemberSchedulerIfIdle } from "@/lib/schedulerMember/memberScheduler";

/**
 * 정기 생성 스위치(예약 켜기·주제 활성화)가 바뀐 뒤 회원 실행 작업 맞추기(v1.21, 지침 docs/SCHEDULER_POLICY.md).
 * 켰을 때: 고른 방식이 준비 안 됐거나(키 없음·Vercel 꺼짐) cron-job.org 작업을 켜지 못하면 그 주제의 예약을 다시 끄고 안내를 돌려준다
 * (「켜졌는데 안 도는」 상태를 만들지 않음). 껐을 때: 켜진 주제가 하나도 없으면 회원 작업을 끈다(실패해도 다음 회원 실행 때 다시 끔).
 */
async function syncMemberScheduler(userId: string, topicId: string, enabledNow: boolean): Promise<string | null> {
  const service = createAdminClient() as unknown as SupabaseClient;
  const mode = await memberSchedulerMode(service, userId);
  if (!enabledNow) {
    if (mode === "cronjob") await stopMemberSchedulerIfIdle(service, userId).catch(() => false);
    return null;
  }
  let error: string | null = null;
  if (mode === "cronjob") {
    const key = await memberCronjobKey(service, userId);
    if (!key) error = "「내 cron-job.org」 방식은 API 키가 필요합니다. 설정 → ⏰ 예약 발행에서 키를 등록하거나 AIMaster 기본(Vercel) 방식을 선택해 주세요.";
    else {
      try {
        await ensureMemberSchedulerRunning(service, userId, key);
      } catch (err) {
        error = `정기 생성 작업을 켜지 못했습니다. ${err instanceof Error ? err.message : ""}`.trim();
      }
    }
  } else if (!platformSchedulerEnabled()) {
    error = "이 사이트는 Vercel 예약 호출이 꺼져 있습니다. 설정 → ⏰ 예약 발행에서 「내 cron-job.org」를 선택하고 키를 등록해 주세요.";
  }
  if (error) await service.from("kakao_topics").update({ schedule_enabled: false }).eq("id", topicId).eq("user_id", userId);
  return error;
}

export interface CreateTopicState {
  error?: string;
}

export async function createTopicAction(
  _prevState: CreateTopicState,
  formData: FormData,
): Promise<CreateTopicState> {
  const user = await requireProgramAccess();

  const parsed = topicFormSchema.safeParse({
    topicName: formData.get("topicName"),
    keywords: formData.get("keywords"),
    lookbackDays: formData.get("lookbackDays"),
  });
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "입력값을 확인해주세요." };
  }

  const supabase = await createClient();
  const { error } = await supabase.from("kakao_topics").insert({
    user_id: user.id,
    topic_name: parsed.data.topicName,
    keywords: parsed.data.keywords,
    lookback_days: parsed.data.lookbackDays,
  });

  if (error) return { error: error.message };

  revalidatePath("/topics");
  return {};
}

export async function toggleTopicActiveAction(formData: FormData) {
  const user = await requireProgramAccess();
  const id = String(formData.get("id") ?? "");
  const isActive = formData.get("isActive") === "true";
  const supabase = await createClient();

  const { data: toggled } = await supabase
    .from("kakao_topics")
    .update({ is_active: !isActive })
    .eq("id", id)
    .eq("user_id", user.id)
    .select("schedule_enabled")
    .maybeSingle();
  // 예약이 켜진 주제를 다시 활성화하면 작업을 켜고, 비활성화하면 남은 주제를 보고 끈다(v1.21)
  if (toggled?.schedule_enabled) await syncMemberScheduler(user.id, id, !isActive);

  revalidatePath("/topics");
}

export async function deleteTopicAction(formData: FormData) {
  const user = await requireProgramAccess();
  const id = String(formData.get("id") ?? "");
  const supabase = await createClient();

  await supabase.from("kakao_topics").delete().eq("id", id).eq("user_id", user.id);
  await syncMemberScheduler(user.id, id, false);

  revalidatePath("/topics");
}

export interface UpdateScheduleState {
  error?: string;
}

/**
 * 주제별 "데이터 조회 범위"와 "예약 발송(정기 자동 생성) 켜기/끄기 + 주기"를 함께 수정한다.
 * 예약은 기본값이 꺼짐(schedule_enabled=false)이라, 회원이 명시적으로 켜야만
 * Phase 3 크론(app/api/cron/generate-reports)의 자동 생성 대상이 된다.
 */
export async function updateTopicScheduleAction(
  _prevState: UpdateScheduleState,
  formData: FormData,
): Promise<UpdateScheduleState> {
  const user = await requireProgramAccess();
  const id = String(formData.get("id") ?? "");
  const lookbackDays = Number(formData.get("lookbackDays") ?? 14);
  const scheduleEnabled = formData.get("scheduleEnabled") === "true";
  const intervalMinutes = Number(formData.get("intervalMinutes") ?? 1440);
  // "동작 시간대"(종일/특정 시간대만) — real_estate_sales의 MonitoringSettings.tsx /
  // trending-product-finder Phase 14·18과 동일한 패턴. hoursRestricted가 false면
  // active_hour_start/end를 null로 저장해 "종일"을 의미한다.
  const hoursRestricted = formData.get("hoursRestricted") === "true";
  const activeHourStart = hoursRestricted ? Number(formData.get("activeHourStart") ?? 9) : null;
  const activeHourEnd = hoursRestricted ? Number(formData.get("activeHourEnd") ?? 22) : null;
  // 알림 채널 칩(이메일/텔레그램) — trending-product-finder의 SourcingAlertControls.tsx와
  // 동일한 방식. 카카오톡은 포함하지 않는다(위 파일 상단 주석 참고).
  const notifyChannels = formData.getAll("notifyChannels").map(String);
  // 카카오톡 발송 대상 그룹 — 비워두면(빈 문자열) 기존과 동일하게 전체 수신자(미분류 포함)
  // 대상이다. 특정 그룹을 고르면 그 그룹에 속한 수신자에게만 나간다(사용자 지시,
  // 2026-09-15). "카카오로 발송" 수동 버튼과 텔레그램 승인 발행도 이 값을 그대로 따른다
  // (lib/kakaoSend.ts 참고) — 트리거 방식과 무관하게 이 주제의 리포트는 항상 같은
  // 대상으로 나가야 하기 때문이다.
  const targetGroupId = String(formData.get("targetGroupId") ?? "").trim() || null;
  // 리포트 글 정리 AI 모델(2026-11-14) — 목록에 없는 값은 기본 모델로.
  const textModel = currentTextModel(formData.get("textModel"));

  if (!id) return { error: "주제를 찾을 수 없습니다." };

  const supabase = await createClient();
  const { error } = await supabase
    .from("kakao_topics")
    .update({
      lookback_days: lookbackDays,
      schedule_enabled: scheduleEnabled,
      interval_minutes: intervalMinutes,
      active_hour_start: activeHourStart,
      active_hour_end: activeHourEnd,
      notify_channels: notifyChannels,
      target_group_id: targetGroupId,
      text_model: textModel,
    })
    .eq("id", id)
    .eq("user_id", user.id);

  if (error) return { error: error.message };

  const syncError = await syncMemberScheduler(user.id, id, scheduleEnabled);
  revalidatePath("/topics");
  return syncError ? { error: `예약을 켜지 못해 다시 꺼 두었습니다. ${syncError}` } : {};
}

export interface UpdateKeywordsState {
  error?: string;
  keywords?: string[];
}

/**
 * 주제 하나에 등록된 키워드 배열만 수정한다(개별 키워드 추가/삭제) — 전에는 카테고리
 * 전체(주제 전체)를 지우고 다시 등록해야 특정 키워드 하나를 뺄 수 있었다. 카테고리에
 * 여러 키워드가 묶여 있을 때 필요 없어진 키워드만 골라 빼는 실사용성 공백을 메운다
 * (trending-product-finder의 updateWatchlistKeywordsAction과 동일한 패턴).
 */
export async function updateTopicKeywordsAction(formData: FormData): Promise<UpdateKeywordsState> {
  const user = await requireProgramAccess();
  const id = String(formData.get("id") ?? "");
  const keywords = formData
    .getAll("keywords")
    .map(String)
    .map((k) => k.trim())
    .filter(Boolean);

  if (!id) return { error: "주제를 찾을 수 없습니다." };
  if (keywords.length === 0) {
    return { error: "키워드가 1개 이상 있어야 합니다. 전부 지우려면 이 주제 자체를 삭제해주세요." };
  }
  if (keywords.length > 10) {
    return { error: "키워드는 주제 하나당 최대 10개까지 등록할 수 있습니다." };
  }

  const supabase = await createClient();
  const { error } = await supabase
    .from("kakao_topics")
    .update({ keywords })
    .eq("id", id)
    .eq("user_id", user.id);

  if (error) return { error: error.message };

  revalidatePath("/topics");
  return { keywords };
}

export interface GenerateReportState {
  error?: string;
  code?: PerplexityErrorCode | "member_mismatch" | "no_key" | "uncertain";
  reportId?: string;
}

/**
 * 주제 1건에 대해 "지금 생성" — Perplexity로 최신 정보를 검색하고, AI가 제목/카카오 발송용
 * 요약/웹 리포트용 전체 본문으로 구조화해서 kakao_reports에 저장한다. 실제 생성 로직은
 * Phase 3 예약 자동 생성 크론과 공유하기 위해 lib/reportEngine.ts로 분리했다.
 */
export async function generateReportAction(
  _prevState: GenerateReportState,
  formData: FormData,
): Promise<GenerateReportState> {
  const user = await requireProgramAccess();
  const expected = formData.get(EXPECTED_MEMBER_HEADER);
  if (typeof expected !== "string" || expected.trim() !== user.id) {
    return { error: MEMBER_MISMATCH_MESSAGE, code: "member_mismatch" };
  }
  const topicId = String(formData.get("topicId") ?? "");
  if (!topicId) return { error: "주제를 찾을 수 없습니다." };

  let stored: unknown = null;
  const input = formData.get("perplexitySetting");
  if (input !== null) {
    const invalid = { error: "Perplexity 검색 방식 설정을 확인해 주세요.", code: "setting" } as const;
    if (typeof input !== "string" || input.length > 1000) return invalid;
    try { stored = JSON.parse(input); } catch { return invalid; }
  }
  const setting = validatePerplexitySetting(stored);
  if (!setting.ok) return { error: setting.error, code: "setting" };

  const supabase = await createClient();
  const { data: topic, error: topicError } = await supabase
    .from("kakao_topics")
    .select("id, topic_name, keywords, lookback_days, notify_channels, text_model")
    .eq("id", topicId)
    .eq("user_id", user.id)
    .maybeSingle();

  if (topicError || !topic) return { error: "주제를 찾을 수 없습니다." };

  let reportId: string;
  try {
    const result = await generateReportForTopic(supabase, user.id, topic, "manual", setting);
    reportId = result.reportId;
  } catch (err) {
    if (isPerplexityRequestError(err)) return { error: err.message, code: err.code };
    if (err instanceof ReportKeyError) return { error: err.message, code: "no_key" };
    return { error: "리포트 생성 또는 발송 결과를 확인하지 못했습니다. 다시 실행하기 전에 리포트와 발송 내역을 확인해 주세요.", code: "uncertain" };
  }

  revalidatePath("/reports");
  return { reportId };
}
