// 리믹스 결과 파일 저장 어댑터(2026-11-20 Master msg_9fa61d93ee15) — 미연결. 운영 업로더(lib/trackSync.ts persistSunoAssetToStorage)·30일 정리 코드와 연결하지 않는다.
// remixSaveFlow의 deps.persist(path, sourceUrl, contentType) 계약을 구현한다: 처리 토큰이 든 경로에만, 덮어쓰기 없이(upsert:false) 올린다.
// 결과(모두 로그 없음, 원문·키 없음):
//  - stored            : 우리 저장소에 올림 → 공개 주소(서명은 화면에서)
//  - fallback_source   : 원본을 받지 못함(연결 실패·2xx 아님·본문 실패·시간 초과) → 지금처럼 Suno 임시 주소(화면의 「다시 저장」 대상)
//  - too_large         : 50MB 넘음(프로젝트 업로드 한도, v1.41) → 임시 주소, 업로드 시도 0
//  - upload_uncertain  : 업로드 응답이 확정 실패가 아님(예외·형식 이상·코드 없는 오류) — 파일이 올라갔을 수도 있음 → 그 파일을 가리키지 않고 임시 주소
//                        (남았을 수 있는 파일은 토큰 경로라 다른 처리와 겹치지 않음, 리믹스 폴더 정리는 후속)
//  - upload_rejected   : 업로드가 확정 거절(크기 413 등) → 임시 주소
//  예외(흐름은 승격 전이라 내 잡기 잠금 해제): 경로가 토큰 형식이 아님 / 원본 주소가 https 형식이 아님 / 같은 경로가 이미 있음(409 — 덮어쓰지 않음)
import { TOKEN_PATTERN } from "./remixSaveFlow";
import { isHttpsUrl } from "./remixCallbackCore";

export const REMIX_BUCKET = "music-audio";
export const MAX_UPLOAD_BYTES = 50 * 1024 * 1024; // 운영 Supabase 프로젝트 업로드 한도(지출 상한 유지, AGENTS v1.41)
export const SOURCE_TIMEOUT_MS = 60_000;

export type PersistOutcome = "stored" | "fallback_source" | "too_large" | "upload_uncertain" | "upload_rejected";

export class PersistRefusedError extends Error {
  constructor(public readonly reason: "bad_path" | "bad_source" | "exists") {
    super(`파일을 저장하지 않았습니다(${reason}).`);
    this.name = "PersistRefusedError";
  }
}

const SEG = /^[A-Za-z0-9_-]{1,64}$/;
/** {user}/remix/{remix}/h{hop}-{토큰}-{i}.{mp3|jpg} — 토큰은 remixSaveFlow TOKEN_PATTERN, 나머지 조각도 안전한 글자만 */
export function parseRemixTokenPath(path: unknown): { user: string; remix: string; hop: number; token: string; index: number; ext: "mp3" | "jpg" } | null {
  if (typeof path !== "string") return null;
  const parts = path.split("/");
  if (parts.length !== 4 || parts[1] !== "remix" || !SEG.test(parts[0]) || !SEG.test(parts[2])) return null;
  const m = /^h(0|[1-9]\d{0,2})-(.+)-(0|[1-9]\d{0,2})\.(mp3|jpg)$/.exec(parts[3]);
  if (!m || !TOKEN_PATTERN.test(m[2])) return null;
  return { user: parts[0], remix: parts[2], hop: Number(m[1]), token: m[2], index: Number(m[3]), ext: m[4] as "mp3" | "jpg" };
}

export interface StorageLike {
  /** Supabase Storage 업로드 응답 모양 — 성공이면 data.path가 올린 경로 */
  upload(path: string, body: Uint8Array, opts: { contentType: string; upsert: false }): Promise<{ data?: { path?: unknown } | null; error: { statusCode?: string | number; message?: string } | null }>;
  getPublicUrl(path: string): { data: { publicUrl: string } };
}

export interface PersistDeps {
  fetch: (url: string, init: { signal: AbortSignal }) => Promise<{ ok: boolean; status: number; arrayBuffer: () => Promise<ArrayBuffer> }>;
  storage: StorageLike;
  sourceTimeoutMs?: number;
  /** 단조 시계(밀리초). 기본 performance.now — W4 연장 요청과 같은 시간 모델 */
  now?: () => number;
  /** 시험·진단용 — 결과 종류만 받는다(경로·주소·원문은 넘기지 않음) */
  onOutcome?: (outcome: PersistOutcome) => void;
}

function statusOf(err: { statusCode?: string | number } | null): number | null {
  const s = err?.statusCode;
  const n = typeof s === "number" ? s : typeof s === "string" && /^\d{3}$/.test(s) ? Number(s) : null;
  return n !== null && Number.isInteger(n) ? n : null;
}

/** 한 파일 저장. 결과 종류와 함께 흐름에 줄 주소를 돌려준다 */
export async function persistRemixAsset(deps: PersistDeps, path: string, sourceUrl: string, contentType: string): Promise<{ url: string; outcome: PersistOutcome }> {
  if (!parseRemixTokenPath(path)) throw new PersistRefusedError("bad_path");
  if (!isHttpsUrl(sourceUrl)) throw new PersistRefusedError("bad_source");

  // 원본 받기(1번) — W4와 같은 시간 모델: 받기·본문 전체를 타이머와 경주 + 각 지점 직후 단조 시계로 경과 재확인(경계 포함).
  // 제한을 넘긴 결과는 신호를 무시하고 늦게 와도 쓰지 않는다 → 업로드 0, 임시 주소.
  const limit = deps.sourceTimeoutMs ?? SOURCE_TIMEOUT_MS;
  const now = deps.now ?? (() => performance.now());
  const started = now();
  const expired = () => now() - started >= limit;
  const ctrl = new AbortController();
  const work = (async (): Promise<Uint8Array | null> => {
    try {
      const res = await deps.fetch(sourceUrl, { signal: ctrl.signal });
      if (expired()) return null; // 지점 1: 받기 직후(늦었으면 본문을 읽지 않음)
      if (!res || !res.ok) return null;
      const buf = await res.arrayBuffer();
      if (expired()) return null; // 지점 2: 본문 직후
      return new Uint8Array(buf);
    } catch {
      return null;
    }
  })();
  let timer: ReturnType<typeof setTimeout> | undefined;
  const deadline = new Promise<null>((resolve) => {
    timer = setTimeout(() => {
      ctrl.abort();
      resolve(null);
    }, limit);
  });
  let bytes: Uint8Array | null;
  try {
    bytes = await Promise.race([work, deadline]);
  } finally {
    clearTimeout(timer);
  }
  if (!bytes) return { url: sourceUrl, outcome: "fallback_source" };
  if (bytes.byteLength > MAX_UPLOAD_BYTES) return { url: sourceUrl, outcome: "too_large" };

  // 올리기(1번, 덮어쓰기 금지)
  let data: { path?: unknown } | null | undefined;
  let error: { statusCode?: string | number; message?: string } | null;
  try {
    ({ data, error } = await deps.storage.upload(path, bytes, { contentType, upsert: false }));
  } catch {
    return { url: sourceUrl, outcome: "upload_uncertain" };
  }
  if (!error) {
    // 성공 증거가 있을 때만 저장 주소 채택: 응답 data.path가 올린 경로와 정확히 같음. {}·data 없음·경로 다름 = 미확정(덮어쓰기·재시도 없음)
    const ok = !!data && typeof data === "object" && data.path === path;
    return ok ? { url: deps.storage.getPublicUrl(path).data.publicUrl, outcome: "stored" } : { url: sourceUrl, outcome: "upload_uncertain" };
  }
  const st = statusOf(error);
  if (st === 409) throw new PersistRefusedError("exists"); // 같은 토큰 경로가 이미 있음 — 덮어쓰지 않고 멈춤
  if (st === 413 || st === 400 || st === 403) return { url: sourceUrl, outcome: "upload_rejected" };
  return { url: sourceUrl, outcome: "upload_uncertain" };
}

/** remixSaveFlow deps.persist 모양으로 감싼다(결과 종류는 onOutcome으로만) */
export function makeRemixPersist(deps: PersistDeps): (path: string, sourceUrl: string, contentType: string) => Promise<string> {
  return async (path, sourceUrl, contentType) => {
    const r = await persistRemixAsset(deps, path, sourceUrl, contentType);
    deps.onOutcome?.(r.outcome);
    return r.url;
  };
}
