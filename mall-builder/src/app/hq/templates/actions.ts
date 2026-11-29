"use server";

// 디자인 빌더 E12 — 본사 템플릿 관리 서버 동작. 화면 검사를 믿지 않고 여기서 다시 검사하고, DB 함수(0083 가칭)가 한 번 더 막는다
// 쓰기는 모두 로그인한 사람 권한의 보안 함수로만(관리자 키 0). 본사 관리자가 아니면 아무것도 하지 않는다
// 검수 보완(Master msg_fbfeb212fa24): 원본 읽기 실패면 저장 0 · 기존 원본도 직원 권한 다시 확인 · 저장 직전 디자인 검증 ·
//   공개는 점검한 내용 판(revision)에 묶음 · 타임세일 상대 일수 함께 저장
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { getMyStores, getCurrentUser } from "@/lib/store";
import { readBusinessInfo } from "@/lib/businessInfo";
import { toHqTemplate } from "@/lib/builder/hq-templates";
import { getHqTemplate, isHqAdmin, readSourceSnapshot, type HqTemplateRow } from "@/lib/builder/hq-store";
import { canUseSource, readChecklist, readHqMeta, readTemplateKey, readTimesaleDays, storeIdentifiers, verifyHqDesign, type HqMeta } from "@/lib/builder/hq-admin-rules";

type Fail = { ok: false; error: string };
const ID = /^[0-9a-f-]{36}$/i;
const PATH = "/hq/templates";

// M12(Master msg_d4bdd83f6970): DB·PostgREST 오류 원문(SQL·제약·함수 이름·행 값·id)은 화면에도 기록에도 싣지 않는다.
// 화면에는 아래 고정 안내만 보이고, 서버 기록에는 동작 이름과 허용 목록에 든 오류 코드만 남긴다.
type DbAction = "capture" | "saveMeta" | "newVersion" | "submit" | "reject" | "publish" | "withdraw" | "republish";
const DB_FAIL = {
  denied: "권한이 없어 처리하지 않았습니다. 본사 관리자 계정인지 확인해 주세요.",
  state: "지금 상태에서는 처리할 수 없습니다. 새로 고침한 뒤 상태와 점검표를 다시 확인해 주세요.",
  conflict: "다른 판과 겹치거나 저장 조건에 맞지 않아 처리하지 않았습니다. 새로 고침한 뒤 다시 확인해 주세요.",
  other: "처리하지 못했습니다. 잠시 뒤 다시 시도하고, 계속되면 본사 관리자에게 알려 주세요.",
} as const;
/** 오류 코드만 꺼낸다 — SQLSTATE 5자(대문자·숫자) 또는 PostgREST PGRST+숫자 3자. 그 밖은 unknown(원문을 기록하지 않기 위해) */
function safeCode(error: unknown): string {
  const c = error && typeof error === "object" ? (error as { code?: unknown }).code : undefined;
  return typeof c === "string" && /^(?:[0-9A-Z]{5}|PGRST\d{3})$/.test(c) ? c : "unknown";
}
function dbFail(action: DbAction, error: unknown): Fail {
  const code = safeCode(error);
  console.error(`[hq-templates] action=${action} code=${code}`);
  if (code === "42501") return { ok: false, error: DB_FAIL.denied };
  if (code === "P0001") return { ok: false, error: DB_FAIL.state };
  if (code.startsWith("23")) return { ok: false, error: DB_FAIL.conflict };
  return { ok: false, error: DB_FAIL.other };
}

/** 로그인 + 본사 관리자. 통과하면 내가 직원인 몰 id 목록 */
async function gate(): Promise<{ ok: true; userId: string } | Fail> {
  const user = await getCurrentUser();
  if (!user) return { ok: false, error: "로그인이 필요합니다." };
  if (!(await isHqAdmin())) return { ok: false, error: "본사 관리자만 할 수 있습니다." };
  return { ok: true, userId: user.id };
}

/** 저장 직전 공통 검사 — 디자인 허용 칸·구조·html·남은 몰 자료, 타임세일 일수, 원본 몰 직원 권한(기존 원본 포함) */
async function checkBeforeSave(userId: string, design: unknown, timesale: unknown, sourceStoreId: string | null): Promise<{ ok: true; days: Record<string, number> } | Fail> {
  const problems = verifyHqDesign(design);
  if (problems.length) return { ok: false, error: `저장하지 않았습니다 — 디자인 검사: ${problems.slice(0, 3).join(", ")}${problems.length > 3 ? " …" : ""}` };
  const days = readTimesaleDays(timesale, design);
  if (!days.ok) return days;
  if (sourceStoreId) {
    const mine = (await getMyStores(userId)).map((s) => s.id);
    if (!canUseSource(sourceStoreId, mine)) return { ok: false, error: "원본 몰의 운영사가 아니어서 이 템플릿을 고칠 수 없습니다." };
  }
  return { ok: true, days: days.value };
}

async function rpcSave(id: string | null, key: string, meta: HqMeta, design: unknown, source: string | null, days: Record<string, number>) {
  const supabase = await createClient();
  return supabase.rpc("mall_builder_hq_template_save", { p_id: id, p_template_key: key, p_meta: meta, p_design: design, p_source_store_id: source, p_timesale_days: days });
}

const metaOf = (row: HqTemplateRow) => readHqMeta({ name: row.name, description: row.description, industries: row.industries, moods: row.moods, default_color: row.default_color, color_picker: row.color_picker });

/** 몰 게시본에서 새 템플릿(작성 판) — 내가 직원인 몰만. 사본 정리 메모(notes)를 같이 돌려준다 */
export async function captureHqTemplateAction(storeId: string, key: unknown, meta: unknown): Promise<{ ok: true; id: string; notes: string[] } | Fail> {
  const g = await gate();
  if (!g.ok) return g;
  const k = readTemplateKey(key);
  if (!k.ok) return k;
  const m = readHqMeta(meta);
  if (!m.ok) return m;
  const mine = await getMyStores(g.userId);
  const store = mine.find((s) => s.id === storeId);
  if (!store || !canUseSource(storeId, mine.map((s) => s.id))) return { ok: false, error: "내가 운영하는 몰만 원본으로 쓸 수 있습니다." };
  const src = await readSourceSnapshot(storeId);
  if (!src.ok) return src; // 읽기 실패·기록 없음·게시본과 다름 → 저장 0
  const r = toHqTemplate({
    snapshot: src.snapshot,
    source: { storeId, storeName: store.name, storeSlug: store.slug, extraIdentifiers: storeIdentifiers(readBusinessInfo(store.business_info)) },
    isHqAdmin: true,
    allowedSourceIds: mine.map((s) => s.id),
    keepOriginalColor: m.value.color_picker === false,
    capturedAt: Date.now(),
  });
  if (!r.ok) return { ok: false, error: r.error };
  const c = await checkBeforeSave(g.userId, r.value.design, r.value.timesaleDays, storeId);
  if (!c.ok) return c;
  const { data, error } = await rpcSave(null, k.value, m.value, r.value.design, storeId, c.days);
  if (error) return dbFail("capture", error);
  revalidatePath(PATH);
  return { ok: true, id: data as string, notes: r.notes };
}

/** 작성 판의 정보만 고침(디자인·일수는 그대로, 다시 검사) — 저장하면 DB가 점검표를 지우고 revision + 1 */
export async function saveHqMetaAction(id: string, meta: unknown): Promise<{ ok: true } | Fail> {
  const g = await gate();
  if (!g.ok) return g;
  const m = readHqMeta(meta);
  if (!m.ok) return m;
  const row = await getHqTemplate(id);
  if (!row || row.status !== "draft") return { ok: false, error: "작성 중인 판만 고칠 수 있습니다." };
  const c = await checkBeforeSave(g.userId, row.design, row.timesale_days, row.source_store_id);
  if (!c.ok) return c;
  const { error } = await rpcSave(id, row.template_key, m.value, row.design, row.source_store_id, c.days);
  if (error) return dbFail("saveMeta", error);
  revalidatePath(PATH);
  return { ok: true };
}

/** 이 판을 바탕으로 다음 판(작성) 만들기 — 디자인·일수·원본을 그대로 옮기고 다시 검사 */
export async function newHqVersionAction(id: string): Promise<{ ok: true; id: string } | Fail> {
  const g = await gate();
  if (!g.ok) return g;
  const row = await getHqTemplate(id);
  if (!row) return { ok: false, error: "템플릿을 찾지 못했습니다." };
  const m = metaOf(row);
  if (!m.ok) return m;
  const c = await checkBeforeSave(g.userId, row.design, row.timesale_days, row.source_store_id);
  if (!c.ok) return c;
  const { data, error } = await rpcSave(null, row.template_key, m.value, row.design, row.source_store_id, c.days);
  if (error) return dbFail("newVersion", error);
  revalidatePath(PATH);
  return { ok: true, id: data as string };
}

type Transition = Extract<DbAction, "submit" | "reject" | "publish" | "withdraw" | "republish">;
async function transition(action: Transition, args: Record<string, unknown>): Promise<{ ok: true } | Fail> {
  const g = await gate();
  if (!g.ok) return g;
  if (typeof args.p_id !== "string" || !ID.test(args.p_id)) return { ok: false, error: "템플릿을 찾지 못했습니다." };
  const supabase = await createClient();
  const { error } = await supabase.rpc(`mall_builder_hq_template_${action}`, args);
  if (error) return dbFail(action, error);
  revalidatePath(PATH);
  return { ok: true };
}

export async function submitHqTemplateAction(id: string) {
  return transition("submit", { p_id: id });
}
export async function rejectHqTemplateAction(id: string, reason: unknown) {
  const r = typeof reason === "string" ? reason.trim() : "";
  if (r.length < 1 || r.length > 200) return { ok: false, error: "반려 사유를 1~200자로 적어 주세요." } as Fail;
  return transition("reject", { p_id: id, p_reason: r });
}
/** 공개 — 점검표 5개 모두 + 점검한 내용 판(revision)이 지금과 같아야 한다(화면·여기·DB 세 번) */
export async function publishHqTemplateAction(id: string, checklist: unknown, revision: unknown) {
  const c = readChecklist(checklist);
  if (!c.complete) return { ok: false, error: "공개 전 점검표를 모두 체크해 주세요." } as Fail;
  if (typeof revision !== "number" || !Number.isSafeInteger(revision) || revision < 1) return { ok: false, error: "점검한 판 번호가 없습니다. 새로 고침해 주세요." } as Fail;
  return transition("publish", { p_id: id, p_checklist: c.value, p_revision: revision });
}
export async function withdrawHqTemplateAction(id: string) {
  return transition("withdraw", { p_id: id });
}
export async function republishHqTemplateAction(id: string) {
  return transition("republish", { p_id: id });
}
