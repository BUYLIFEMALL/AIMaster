// 페르소나·소재 임시 파일 회수 실행기(모의) — 2026-11-25, CC-SNS-01, Master AIF-PERSONA-RECLAIM-LOCAL msg_ca685c578bff(설계 msg_b8b46032ea29).
// ★ 호출하는 곳 0(라우트·스케줄·스위치 없음). DB 함수는 e82fd32fe(abort_stale·reclaim_candidates·reclaim_done).
// 순서: ① abort_stale(3600초, 100) — 실패해도 회수는 계속 ② reclaim_candidates(100, 600) ③ 행마다 UUID·역할·경로 규약 대조(범위 밖·구형 원본은 무시)
//       ④ 삭제(remove) — 오류·예외·값 없는 응답은 그대로 pending(다음 회차) ⑤ 상위 폴더 목록(search)으로 **정확한 이름 부재**를 완전한 응답에서 확인
//       ⑥ ready=true일 때만 reclaim_done(…, true) 1회 — ready=false(시작만 기록, 종료 불명)는 ④⑤까지만(늦게 올라온 객체 회수), done 0.
// 회차 상한 100건·시간 상한(기본 280초). 기록은 개수만(경로·회원 번호 0).
// ★ 연결 전 차단 조건: 실제 소유·참조 경합(삭제와 동시에 같은 경로를 쓰는 요청이 생기지 않는다는 보장 — 경로 규약상 요청 번호가 들어가 재사용 0이지만 실저장소에서 미검증),
//   Lab에서 Supabase remove(없는 객체에도 성공인지)·list(search) 응답 모양 확인.

export const RECLAIM_LIMIT = 100;
const LEASE_SECONDS = 3600;
const SUPERSEDED_GRACE_SECONDS = 600;
const LIST_LIMIT = 100;
const UUID = "[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}";
const UUID_RE = new RegExp(`^${UUID}$`);
const WHICH = new Set(["json", "photo", "superseded_json", "superseded_photo"]);

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Bucket = any;
type Rpc = (name: string, args: Record<string, unknown>) => Promise<unknown>;
export type ReclaimDeps = { rpc: Rpc; bucket: Bucket; now?: () => number; log?: (message: string) => void };
export type Candidate = { user_id: string; request_id: string; which: string; path: string; ready: boolean };
export type ReclaimReport = {
  candidates: number; removed: number; done: number; kept: number; skipped: number; failed: number; unconfirmed: number; notDone: number;
  staleError?: true; stopped?: "time" | "candidates_error";
};

/** 경로 규약 대조 — SQL aif_library_staged_ok와 같은 모양. staged(json·photo)는 그 요청 번호여야 하고, superseded는 원래 요청의 파일이라 아무 정규 UUID 요청 번호. */
export function reclaimPathOk(c: unknown): c is Candidate {
  if (!c || typeof c !== "object") return false;
  const x = c as Record<string, unknown>;
  if (typeof x.user_id !== "string" || !UUID_RE.test(x.user_id) || typeof x.request_id !== "string" || !UUID_RE.test(x.request_id)) return false;
  if (typeof x.which !== "string" || !WHICH.has(x.which) || typeof x.ready !== "boolean" || typeof x.path !== "string") return false;
  const isJson = x.which === "json" || x.which === "superseded_json";
  const req = x.which === "json" || x.which === "photo" ? x.request_id : UUID;
  const tail = isJson ? `r-${req}\\.json` : `p-${req}\\.(jpg|png|webp)`;
  const persona = new RegExp(`^${x.user_id}/library/persona/${UUID}/${tail}$`);
  const root = new RegExp(`^${x.user_id}/library/${UUID}\\.${tail}$`);
  return persona.test(x.path) || root.test(x.path);
}

/** 키를 정렬한 정규 JSON — 속성 순서가 달라도 같은 값이면 같은 문자열(migrate.ts·createGate.ts dd59cb48a와 같음) */
function canonicalJson(v: unknown): string {
  const norm = (x: unknown): unknown => Array.isArray(x) ? x.map(norm)
    : x && typeof x === "object" ? Object.fromEntries(Object.keys(x as object).sort().map((k) => [k, norm((x as Record<string, unknown>)[k])])) : x;
  return JSON.stringify(norm(v));
}

/** 목록 항목 검증(migrate.ts·createGate.ts dd59cb48a와 같은 규칙: 자료형·순서 무관 중복) — 이상하면 null */
function checkListing(data: unknown): { name: string }[] | null {
  if (!Array.isArray(data)) return null;
  const seen = new Map<string, string>();
  const out: { name: string }[] = [];
  for (const e of data as unknown[]) {
    if (!e || typeof e !== "object" || Array.isArray(e)) return null;
    const x = e as { name?: unknown; updated_at?: unknown; metadata?: unknown };
    if (typeof x.name !== "string" || !x.name || x.name.includes("/")) return null;
    if (x.metadata !== undefined && x.metadata !== null && (typeof x.metadata !== "object" || Array.isArray(x.metadata))) return null;
    if (x.updated_at !== undefined && x.updated_at !== null && typeof x.updated_at !== "string") return null;
    const md = (x.metadata ?? null) as Record<string, unknown> | null;
    if (md && md.size !== undefined && md.size !== null && !(typeof md.size === "number" && Number.isInteger(md.size) && md.size >= 0)) return null;
    if (md && md.eTag !== undefined && md.eTag !== null && typeof md.eTag !== "string") return null;
    const sig = canonicalJson([x.updated_at ?? null, md]);
    const prev = seen.get(x.name);
    if (prev !== undefined) { if (prev !== sig) return null; continue; }
    seen.set(x.name, sig);
    out.push({ name: x.name });
  }
  return out;
}

/** 정확한 이름 부재 확인 — 완전한(100건 미만) 정상 응답에서 같은 이름이 없을 때만 true. 그 밖은 false(확인 불가). */
async function confirmAbsent(bucket: Bucket, path: string): Promise<boolean> {
  const cut = path.lastIndexOf("/");
  const dir = path.slice(0, cut), name = path.slice(cut + 1);
  let res: { data?: unknown; error?: unknown } | undefined;
  try { res = await bucket.list(dir, { limit: LIST_LIMIT, search: name }); } catch { return false; }
  if (!res || typeof res !== "object" || res.error || !Array.isArray(res.data)) return false;
  // 원시 배열 길이를 어떤 변환·중복 제거보다 먼저 — 상한(100)에 닿았으면 뒤에 더 있을 수 있어 불완전(Mac msg_48bacdab316a)
  if (res.data.length >= LIST_LIMIT) return false;
  const entries = checkListing(res.data);
  if (!entries) return false;
  return !entries.some((e) => e.name === name);
}

async function removeOnce(bucket: Bucket, path: string): Promise<boolean> {
  try {
    const res = await bucket.remove([path]);
    return !!res && typeof res === "object" && !res.error && Array.isArray(res.data);
  } catch { return false; }
}

export async function runReclaim(d: ReclaimDeps, { timeBudgetMs = 280_000 }: { timeBudgetMs?: number } = {}): Promise<ReclaimReport> {
  const now = d.now ?? Date.now;
  const start = now();
  const rep: ReclaimReport = { candidates: 0, removed: 0, done: 0, kept: 0, skipped: 0, failed: 0, unconfirmed: 0, notDone: 0 };
  try { await d.rpc("aif_library_abort_stale", { p_lease_seconds: LEASE_SECONDS, p_limit: RECLAIM_LIMIT }); } catch { rep.staleError = true; }
  let list: unknown;
  try { list = await d.rpc("aif_library_reclaim_candidates", { p_limit: RECLAIM_LIMIT, p_superseded_grace_seconds: SUPERSEDED_GRACE_SECONDS }); } catch { list = null; }
  if (!Array.isArray(list)) { rep.stopped = "candidates_error"; d.log?.(`reclaim stopped: candidates_error`); return rep; }
  for (const c of list.slice(0, RECLAIM_LIMIT)) {
    if (now() - start > timeBudgetMs) { rep.stopped = "time"; break; }
    rep.candidates += 1;
    if (!reclaimPathOk(c)) { rep.skipped += 1; continue; }
    if (!(await removeOnce(d.bucket, c.path))) { rep.failed += 1; continue; }
    rep.removed += 1;
    if (!(await confirmAbsent(d.bucket, c.path))) { rep.unconfirmed += 1; continue; }
    if (!c.ready) { rep.kept += 1; continue; } // 시작만 기록 — 지우고 확인까지만, 완료 기록 0
    let ok: unknown;
    try { ok = await d.rpc("aif_library_reclaim_done", { p_user: c.user_id, p_request: c.request_id, p_which: c.which, p_absent_confirmed: true }); } catch { ok = null; }
    if (ok === true) rep.done += 1; else rep.notDone += 1;
  }
  d.log?.(`reclaim: candidates=${rep.candidates} removed=${rep.removed} done=${rep.done} kept=${rep.kept} skipped=${rep.skipped} failed=${rep.failed} unconfirmed=${rep.unconfirmed} notDone=${rep.notDone}`);
  return rep;
}

// ── R2 연결(2026-11-30, CC-SNS-01, 주인님 「4번 진행」) — 예약 라우트 /api/library/reclaim 이 부르는 처리 함수.
// 스위치 AIF_LIBRARY_RECLAIM 은 정확히 "on"일 때만 켜짐(기본 꺼짐). 켜기 전 관문: Lab에서 remove(없는 객체)·list(search) 응답 모양 확인.
export function reclaimEnabled(env: Record<string, string | undefined>): boolean {
  return env.AIF_LIBRARY_RECLAIM === "on";
}

export type ReclaimResponse = { status: number; body: Record<string, unknown> };

/** 인증 → 꺼짐이면 skipped(의존성 생성 0) → 켜짐이면 회수 1회. 응답은 개수만, 예외는 고정 문구. */
export async function handleReclaimRequest(
  { enabled, authorized, getDeps }: { enabled: boolean; authorized: boolean; getDeps: () => ReclaimDeps },
): Promise<ReclaimResponse> {
  if (!authorized) return { status: 401, body: { error: "unauthorized" } };
  if (!enabled) return { status: 200, body: { ok: true, skipped: true } };
  try {
    const report = await runReclaim(getDeps());
    return { status: 200, body: { ok: true, report } };
  } catch {
    return { status: 500, body: { ok: false, error: "reclaim_failed" } };
  }
}