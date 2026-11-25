// 세 종류(persona·place·prompt) 공용 신규 예약 경계 — 2026-11-25, CC-SNS-01, Master AIF-PERSONA-CAP-LOCAL msg_74b52f199b59(설계 msg_0e8129dc398a).
// ★ 라우트·스위치에 연결하지 않았다(호출하는 곳 0). 업로드·커밋·실제 저장 0 — 예약(prepare)까지만.
// 순서: ① 세션 회원+requestId 요청 행을 먼저 조회 → 있으면 지문 비교 후 prepare(replay)로 처음 결과(목록·한도 실패와 무관)
//       ② 없을 때만 루트 목록 1회로 구형 후보 id 완전 열거(오류·1000건 이상이면 예약·쓰기 0)
//       ③ 세 종류 같은 입력·같은 경로 규약으로 prepare(op create, p_legacy_ids) — 합산 50은 SQL이 회원 잠금 안에서 판정.
// 합산식(SQL): active 행(종류 무관) + prepared create 예약 + 행 없는 구형 id. 이관된 항목·삭제 표식은 행이 있어 구형 쪽에서 빠진다(이중 계산 0).

export const LIBRARY_KINDS = ["persona", "place", "prompt"] as const;
export type CreateKind = (typeof LIBRARY_KINDS)[number];
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const FINGERPRINT = /^[0-9a-f]{64}$/;
const PHOTO_EXT = new Set(["jpg", "png", "webp"]);
const LIST_LIMIT = 1000;

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Bucket = any;
type Rpc = (name: string, args: Record<string, unknown>) => Promise<Record<string, unknown>>;
export type CreateGateDeps = {
  bucket: Bucket;
  rpc: Rpc;
  /** 반드시 로그인 세션의 회원 번호 — 입력의 회원 값은 쓰지 않는다 */
  userId: string;
  /** 세션 회원 + requestId의 요청 행(서버 키 조회) — 없으면 null, 실패는 던진다 */
  getRequestRow: (requestId: string) => Promise<{ fingerprint: string; status: string; result_rev: number | null } | null>;
};
export type CreateInput = { kind: unknown; itemId: unknown; requestId: unknown; fingerprint: unknown; photoExt?: unknown };
export type GateResult = { status: string; httpStatus: number; requestId?: string; replay?: boolean; rev?: unknown; reason?: unknown; paths?: { json: string; photo: string | null } };

/** 경로 규약 — SQL aif_library_staged_ok와 같음. persona는 전용 폴더, place·prompt는 루트(일반 보관 그대로). */
export function createPaths(userId: string, kind: CreateKind, itemId: string, requestId: string, photoExt: string | null) {
  const base = kind === "persona" ? `${userId}/library/persona/${itemId}/` : `${userId}/library/${itemId}.`;
  return { json: `${base}r-${requestId}.json`, photo: photoExt ? `${base}p-${requestId}.${photoExt}` : null };
}

/** 저장소 목록 항목 검증(Mac msg_5197bbd7b5a7) — null·비객체·이름이 문자열 아님/빈 값/'/' 포함·metadata·updated_at 모양 이상·
 *  같은 이름이 서로 다른 정보로 두 번 → null(불완전, 보류). 정상 폴더(metadata null)·옵션 누락은 허용, 정보가 같은 중복은 하나로. */
function checkListing(data: unknown): { name: string; updated_at?: string; metadata?: { size?: number; eTag?: string } | null }[] | null {
  if (!Array.isArray(data)) return null;
  const seen = new Map<string, string>();
  const out: { name: string; updated_at?: string; metadata?: { size?: number; eTag?: string } | null }[] = [];
  for (const e of data as unknown[]) {
    if (!e || typeof e !== "object" || Array.isArray(e)) return null;
    const x = e as { name?: unknown; updated_at?: unknown; metadata?: unknown };
    if (typeof x.name !== "string" || !x.name || x.name.includes("/")) return null;
    if (x.metadata !== undefined && x.metadata !== null && (typeof x.metadata !== "object" || Array.isArray(x.metadata))) return null;
    if (x.updated_at !== undefined && x.updated_at !== null && typeof x.updated_at !== "string") return null;
    // 계약 자료형(Mac msg_5fce51cf99b4): size는 음이 아닌 유한 정수, eTag는 문자열 — 결측(undefined·null)만 허용
    const md = (x.metadata ?? null) as Record<string, unknown> | null;
    if (md && md.size !== undefined && md.size !== null && !(typeof md.size === "number" && Number.isInteger(md.size) && md.size >= 0)) return null;
    if (md && md.eTag !== undefined && md.eTag !== null && typeof md.eTag !== "string") return null;
    // 같은 값이면 속성 순서와 관계없이 같은 중복 — 키를 정렬한 정규형으로 비교
    const sig = canonicalJson([x.updated_at ?? null, md]);
    const prev = seen.get(x.name);
    if (prev !== undefined) { if (prev !== sig) return null; continue; }
    seen.set(x.name, sig);
    out.push(x as { name: string; updated_at?: string; metadata?: { size?: number; eTag?: string } | null });
  }
  return out;
}

/** 키를 정렬한 정규 JSON — 속성 순서가 달라도 같은 값이면 같은 문자열 */
function canonicalJson(v: unknown): string {
  const norm = (x: unknown): unknown => Array.isArray(x) ? x.map(norm)
    : x && typeof x === "object" ? Object.fromEntries(Object.keys(x as object).sort().map((k) => [k, norm((x as Record<string, unknown>)[k])])) : x;
  return JSON.stringify(norm(v));
}

/** 루트 구형 후보 id 완전 열거 — 오류·1000건 이상(다음 쪽이 있을 수 있음)이면 ok=false(불완전 목록으로 세지 않는다) */
export async function enumerateLegacyIds(d: Pick<CreateGateDeps, "bucket" | "userId">): Promise<{ ok: true; ids: string[] } | { ok: false }> {
  let data: unknown, error: unknown;
  try { ({ data, error } = await d.bucket.list(`${d.userId}/library`, { limit: LIST_LIMIT })); } catch { return { ok: false }; }
  if (error || !Array.isArray(data) || data.length >= LIST_LIMIT) return { ok: false };
  const entries = checkListing(data);
  if (!entries) return { ok: false }; // 목록 항목 이상 — 불완전으로 보고 prepare 0
  const ids = entries.map((e) => /^([0-9a-f-]{36})\.json$/.exec(e.name)?.[1])
    .filter((x): x is string => !!x && UUID.test(x));
  return { ok: true, ids: [...new Set(ids)] };
}

function outcome(p: Record<string, unknown>, requestId: string, paths?: { json: string; photo: string | null }): GateResult {
  switch (p.status) {
    case "prepared": return { status: p.replay ? "prepared" : "reserved", httpStatus: p.replay ? 202 : 200, requestId, replay: !!p.replay, paths };
    case "committed": return { status: "committed", httpStatus: 200, requestId, replay: true, rev: p.result_rev };
    case "aborted": return { status: "aborted", httpStatus: 409, requestId, replay: true, reason: p.reason };
    case "limit": return { status: "limit", httpStatus: 400, requestId };
    case "conflict": return { status: "conflict", httpStatus: 409, requestId, reason: p.reason };
    case "fingerprint_mismatch": return { status: "fingerprint_mismatch", httpStatus: 422, requestId };
    default: return { status: "unknown", httpStatus: 503, requestId };
  }
}

/** 세 종류 공용 신규 예약. 업로드·커밋은 하지 않는다(다음 단계에서 versioned 흐름이 이어 받는다). */
export async function reserveCreate(d: CreateGateDeps, input: CreateInput): Promise<GateResult> {
  const { kind, itemId, requestId, fingerprint } = input;
  const photoExt = input.photoExt ?? null;
  if (typeof kind !== "string" || !(LIBRARY_KINDS as readonly string[]).includes(kind)
    || typeof itemId !== "string" || !UUID.test(itemId) || typeof requestId !== "string" || !UUID.test(requestId)
    || typeof fingerprint !== "string" || !FINGERPRINT.test(fingerprint)
    || (photoExt !== null && (typeof photoExt !== "string" || !PHOTO_EXT.has(photoExt)))) {
    return { status: "bad_input", httpStatus: 400 };
  }
  const paths = createPaths(d.userId, kind as CreateKind, itemId, requestId, photoExt as string | null);
  const prepareArgs = (legacy: string[]) => ({
    p_user: d.userId, p_request: requestId, p_item: itemId, p_op: "create", p_kind: kind, p_base_rev: 0, p_fingerprint: fingerprint,
    p_photo_mode: paths.photo ? "new" : "none", p_staged_json: paths.json, p_staged_photo: paths.photo, p_legacy_ids: legacy, p_source: null,
  });

  // ① 같은 요청 먼저 — 목록·한도 실패와 무관하게 처음 결과를 돌려준다
  let existing: Awaited<ReturnType<CreateGateDeps["getRequestRow"]>>;
  try { existing = await d.getRequestRow(requestId); } catch { return { status: "unknown", httpStatus: 503, requestId }; }
  if (existing) {
    if (existing.fingerprint !== fingerprint) return { status: "fingerprint_mismatch", httpStatus: 422, requestId };
    try { return outcome(await d.rpc("aif_library_prepare", prepareArgs([])), requestId, paths); } catch { return { status: "unknown", httpStatus: 503, requestId }; }
  }

  // ② 신규만 구형 후보 완전 열거 — 불완전하면 예약·쓰기 0
  const legacy = await enumerateLegacyIds(d);
  if (!legacy.ok) return { status: "legacy_unknown", httpStatus: 503, requestId };

  // ③ 세 종류 같은 예약 계약
  try { return outcome(await d.rpc("aif_library_prepare", prepareArgs(legacy.ids)), requestId, paths); } catch { return { status: "unknown", httpStatus: 503, requestId }; }
}
