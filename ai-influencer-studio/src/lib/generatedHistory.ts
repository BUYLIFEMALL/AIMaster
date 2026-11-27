// 생성 직후 서버가 원본을 히스토리에 저장 — 2026-11-23, CC-SNS-01, 주인님 「40MB 원본 저장 … 진행」.
// 플랜 docs/PLAN_20261123_ORIGINAL_LARGE.md. 경로 별칭·Next 모듈 없음(시험이 직접 불러온다).
// 지키는 것
//  * 유료 생성 전에 남은 용량을 확인한다. 공용 컴포넌트는 조회 실패를 허용으로 돌려주므로 여기서 실패를 따로 잡아 생성하지 않는다(fail-closed).
//  * 저장은 받은 바이트 그대로. 확정 실패일 때만 저장을 한 번 더(생성은 다시 하지 않는다). 시간 초과는 불명 — 다시 올리지 않는다.
//  * 어떤 경우에도 던지지 않는다(이미 과금된 결과를 잃지 않게).
import { checkStorageQuota } from "./storage/storageQuota";
import { RESERVE_BYTES } from "./historyImage";
import { ORIGINAL_MAX_BYTES, PHOTO_WRITE_UNKNOWN, detectImageMime, saveHistoryRecord, type PhotoGate } from "./historyStore";

export { RESERVE_BYTES };
const CHECK_TIMEOUT_MS = 10_000;
const SAVE_TIMEOUT_MS = 30_000;

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Admin = any; // Supabase 서비스 키 클라이언트 또는 시험용 가짜
export type SavedHistory = { id: string; createdAt: string; imageUrl: string; thumbUrl?: string; summary: string };
export type KeepResult = { status: "saved"; item: SavedHistory } | { status: "failed" } | { status: "unknown" };
export type GeneratedHistory = {
  check(userId: string, config: Record<string, unknown>): Promise<"allowed" | "denied" | "unavailable">;
  save(userId: string, config: Record<string, unknown>, imageUrl: string, budgetMs: number): Promise<KeepResult>;
};

function within<T>(work: Promise<T>, ms: number, fallback: T): Promise<T> {
  let timer: ReturnType<typeof setTimeout>;
  const late = new Promise<T>((resolve) => { timer = setTimeout(() => resolve(fallback), ms); });
  return Promise.race([work.catch(() => fallback), late]).finally(() => clearTimeout(timer));
}

function decode(imageUrl: string): { bytes: Buffer; mime: string } | null {
  const comma = imageUrl.indexOf(",");
  if (!imageUrl.startsWith("data:") || comma < 0 || !imageUrl.slice(0, comma).endsWith(";base64")) return null;
  const bytes = Buffer.from(imageUrl.slice(comma + 1), "base64");
  if (bytes.length > ORIGINAL_MAX_BYTES) return null;
  const mime = detectImageMime(bytes);
  return mime ? { bytes, mime } : null;
}

function summaryOf(c: Record<string, unknown>): string {
  const text = (v: unknown) => (typeof v === "string" || typeof v === "number" ? String(v) : "");
  const who = `${text(c.age) ? `${text(c.age)}세 ` : ""}${c.ethnicity === "kr" ? "한국인" : "모델"}`;
  const where = text(c.location).slice(0, 15);
  return where ? `${who} · ${where}` : who;
}

export function createGeneratedHistory(opts: {
  getAdmin: () => Admin;
  getPhotoGate: (admin: Admin) => PhotoGate;
  loadExemptIds: (admin: Admin) => Promise<Set<string>>;
  makeThumb?: (bytes: Buffer) => Promise<Buffer | null>;
  timeouts?: { checkMs?: number; saveMs?: number };
  /** 2026-11-23: 실제로 모델에 보낸 프롬프트(갤러리 「생성 정보」). 실패하면 남기지 않는다 */
  promptOf?: (config: Record<string, unknown>) => string;
}): GeneratedHistory {
  return {
    check(userId, config) {
      const work = async () => {
        const admin = opts.getAdmin();
        let answered = false;
        const q = config.quality;
        const reserve = q === "2K" || q === "4K" ? RESERVE_BYTES[q] : !q || q === "1K" ? RESERVE_BYTES["1K"] : RESERVE_BYTES["4K"];
        const quota = await checkStorageQuota({
          rpc: async (fn, args) => {
            const r = await admin.rpc(fn, args);
            answered = !r.error && Array.isArray(r.data) && typeof r.data[0]?.allowed === "boolean";
            return r;
          },
        }, userId, reserve);
        return !answered ? "unavailable" as const : quota.allowed ? "allowed" as const : "denied" as const;
      };
      return within<"allowed" | "denied" | "unavailable">(work(), opts.timeouts?.checkMs ?? CHECK_TIMEOUT_MS, "unavailable");
    },

    save(userId, config, imageUrl, budgetMs) {
      let expired = false;
      const work = async (): Promise<KeepResult> => {
        const file = decode(imageUrl);
        if (!file) return { status: "failed" };
        const admin = opts.getAdmin();
        const photoGate = opts.getPhotoGate?.(admin);
        if (!photoGate) return { status: "unknown" };
        const id = crypto.randomUUID();
        const summary = summaryOf(config);
        let usedPrompt: string | undefined;
        try { usedPrompt = opts.promptOf?.(config)?.slice(0, 20_000); } catch { usedPrompt = undefined; }
        const keep = usedPrompt ? { ...config, usedPrompt } : config;
        for (let attempt = 0; attempt < 2 && !expired; attempt++) {
          const r = await saveHistoryRecord({ admin, userId, photoGate, loadExemptIds: () => opts.loadExemptIds(admin), makeThumb: opts.makeThumb }, { ...file, captions: [], config: keep, summary }, () => id);
          if (r.body.code === PHOTO_WRITE_UNKNOWN) return { status: "unknown" };
          if (r.status === 200) {
            const { id, createdAt, imageUrl: signed, thumbUrl } = r.body.item as SavedHistory;
            return { status: "saved", item: { id, createdAt, imageUrl: signed, thumbUrl, summary } };
          }
        }
        return { status: "failed" };
      };
      const ms = Math.min(budgetMs, opts.timeouts?.saveMs ?? SAVE_TIMEOUT_MS);
      return within<KeepResult>(work(), ms, { status: "unknown" }).finally(() => { expired = true; });
    },
  };
}
