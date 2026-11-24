// 릴스 영상 저장소 Range 읽기 어댑터 — 미연결 후보(2026-11-24, CC-SNS-01, Master msg_d194df2f12cb).
// reelCheck.ts의 ReelRangeReader 계약을 실제 저장소 객체에 묶는다. ★ 아직 어디에도 연결하지 않는다(라우트·예약·크론·화면·로그·삭제).
//
// 지키는 것:
//  - 경로는 validReelPath(회원 본인 폴더의 {uid}/influencer-insta/{uuid}/reel.mp4)를 통과한 것만. 회원이 준 주소(URL)는 받지 않는다.
//  - 주소는 앱의 저장소 클라이언트(서비스 키)가 만든 서명 주소만 쓰고, 출처·버킷·경로·https·토큰을 대조한다. 리다이렉트는 거부.
//  - 응답은 상태(206)·Content-Range(시작·끝)를 본문을 읽기 전에 확인하고, 아니면 본문을 읽지 않고 취소한다.
//  - 본문은 Content-Range 길이 + 1바이트까지만 읽는다(초과면 취소). 요청마다 시간 초과.
//  - 2번째 요청은 첫 응답의 강한 ETag와 같은 버전일 때만 인정한다(없으면 2번째를 보내지 않고 「확인 불가」).
//  - 요청 횟수·합계 바이트 한도는 reelCheck(최대 2번·8MiB)가 정한다. 공급자(인스타) 호출 0.
import { checkReelObject, type ReelCheckResult, type ReelRangeReader, type ReelRangeResponse } from "./reelCheck";
import { validReelPath } from "./plan";

/** 릴스 영상 버킷 — src/lib/instagram/posting.ts의 INSTA_BUCKET과 같은 값(그 파일은 서버 전용이라 값만 맞추고 시험으로 대조) */
export const REEL_BUCKET = "insta-post-images";
export const REEL_READ_TIMEOUT_MS = 10_000;

export type ReelReaderIssue = "bad_path" | "bad_signed_url" | "redirect" | "timeout" | "overflow" | "version_unverified" | "version_changed";

export type ReelReaderDeps = {
  /** 로그인·권한 확인을 이미 마친 회원 id */
  userId: string;
  /** 검사할 객체 경로(회원 입력값일 수 있으므로 여기서 다시 검사) */
  path: unknown;
  /** 앱 저장소 클라이언트로 그 경로의 서명 주소를 만든다. 예: admin.storage.from(INSTA_BUCKET).createSignedUrl(path, 60) */
  signUrl: (path: string) => Promise<string | null>;
  /** 저장소 출처(예: NEXT_PUBLIC_SUPABASE_URL의 origin) */
  storageOrigin: string;
  fetch: typeof fetch;
  timeoutMs?: number;
};

type ResLike = {
  status: number;
  headers: { get(name: string): string | null };
  body: { getReader(): { read(): Promise<{ done: boolean; value?: Uint8Array }>; cancel(): Promise<void>; releaseLock?(): void }; cancel?(): Promise<void> } | null;
  redirected?: boolean;
  url?: string;
};

class ReaderStop extends Error {
  readonly issue: ReelReaderIssue;
  constructor(issue: ReelReaderIssue) {
    super(issue);
    this.issue = issue;
  }
}

const CONTENT_RANGE = /^bytes (\d+)-(\d+)\/(\d+)$/;
const EMPTY = new Uint8Array(0);

/** 앱이 만든 서명 주소가 우리 저장소·이 버킷·이 경로를 가리키는지 */
function signedUrlOk(raw: unknown, origin: string, path: string): raw is string {
  if (typeof raw !== "string") return false;
  let u: URL;
  let o: URL;
  try {
    u = new URL(raw);
    o = new URL(origin);
  } catch {
    return false;
  }
  if (u.protocol !== "https:" || u.origin !== o.origin || u.username || u.password) return false;
  if (!u.searchParams.get("token")) return false;
  let pathname: string;
  try {
    pathname = decodeURIComponent(u.pathname);
  } catch {
    return false;
  }
  return pathname === `/storage/v1/object/sign/${REEL_BUCKET}/${path}`;
}

async function cancelBody(res: ResLike): Promise<void> {
  try {
    await res.body?.cancel?.();
  } catch {
    // 취소 실패는 무시(이미 닫힘)
  }
}

/**
 * 본문을 최대 limit바이트까지만 읽는다. 넘으면 취소하고 overflow 표시와 함께 limit바이트를 돌려준다.
 * 읽기마다 시간 초과 신호와 경쟁시킨다 — fetch 구현이 본문 스트림을 스스로 끊지 않아도 멈추지 않게.
 */
async function readCapped(res: ResLike, limit: number, signal: AbortSignal): Promise<{ bytes: Uint8Array; overflow: boolean }> {
  if (!res.body) return { bytes: EMPTY, overflow: false };
  const reader = res.body.getReader();
  const aborted = new Promise<never>((_, reject) => {
    if (signal.aborted) reject(new Error("aborted"));
    signal.addEventListener("abort", () => reject(new Error("aborted")), { once: true });
  });
  aborted.catch(() => undefined); // 끝까지 안 쓰여도 처리 안 된 거부로 남지 않게
  const out = new Uint8Array(limit);
  let n = 0;
  for (;;) {
    let step: { done: boolean; value?: Uint8Array };
    try {
      step = await Promise.race([reader.read(), aborted]);
    } catch (err) {
      try { await reader.cancel(); } catch { /* 무시 */ }
      throw err;
    }
    const { done, value } = step;
    if (done) break;
    if (!value) continue;
    const room = limit - n;
    if (value.length > room) {
      out.set(value.subarray(0, room), n);
      n += room;
      try { await reader.cancel(); } catch { /* 무시 */ }
      return { bytes: out, overflow: true };
    }
    out.set(value, n);
    n += value.length;
  }
  return { bytes: out.subarray(0, n), overflow: false };
}

/** 검증된 회원 경로에 묶인 읽기 함수를 만든다. 경로·서명 주소가 맞지 않으면 만들지 않는다 */
export async function makeReelRangeReader(deps: ReelReaderDeps): Promise<
  { ok: true; read: ReelRangeReader; issue: () => ReelReaderIssue | null } | { ok: false; issue: "bad_path" | "bad_signed_url" }
> {
  if (!validReelPath(deps.userId, deps.path)) return { ok: false, issue: "bad_path" };
  const path = deps.path;
  let signed: string | null;
  try {
    signed = await deps.signUrl(path);
  } catch {
    signed = null;
  }
  if (!signedUrlOk(signed, deps.storageOrigin, path)) return { ok: false, issue: "bad_signed_url" };
  const url = signed;
  const origin = new URL(deps.storageOrigin).origin;
  const timeoutMs = deps.timeoutMs && deps.timeoutMs > 0 ? deps.timeoutMs : REEL_READ_TIMEOUT_MS;

  let calls = 0;
  let firstEtag: string | null = null;
  let issue: ReelReaderIssue | null = null;
  const stop = (i: ReelReaderIssue): never => {
    issue = issue ?? i;
    throw new ReaderStop(i);
  };

  const read: ReelRangeReader = async (start, endInclusive) => {
    calls++;
    // 2번째부터는 첫 응답의 강한 ETag가 있어야 같은 버전인지 확인할 수 있다 — 없으면 요청하지 않는다
    if (calls > 1 && firstEtag === null) stop("version_unverified");
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      let res: ResLike;
      try {
        res = (await deps.fetch(url, {
          method: "GET",
          headers: { Range: `bytes=${start}-${endInclusive}` },
          redirect: "error",
          cache: "no-store",
          signal: controller.signal,
        })) as unknown as ResLike;
      } catch (e) {
        if (controller.signal.aborted) stop("timeout");
        throw e;
      }
      if (res.redirected || (res.url && new URL(res.url).origin !== origin)) {
        await cancelBody(res);
        stop("redirect");
      }
      const contentRange = res.headers.get("content-range");
      // 상태·Content-Range를 본문보다 먼저 본다. 아니면 본문을 읽지 않고 취소(판정은 reelCheck가 range로)
      if (res.status !== 206) {
        await cancelBody(res);
        return { status: res.status, contentRange, body: EMPTY } satisfies ReelRangeResponse;
      }
      const m = contentRange ? CONTENT_RANGE.exec(contentRange.trim()) : null;
      const s = m ? Number(m[1]) : NaN;
      const e = m ? Number(m[2]) : NaN;
      if (!m || !Number.isSafeInteger(s) || !Number.isSafeInteger(e) || s !== start || e > endInclusive || e < s) {
        await cancelBody(res);
        return { status: 206, contentRange, body: EMPTY };
      }
      // 같은 객체 버전: 첫 응답의 강한 ETag를 기억하고, 2번째는 같아야 한다
      const etag = res.headers.get("etag");
      const strong = etag && !etag.startsWith("W/") ? etag : null;
      if (calls === 1) {
        firstEtag = strong;
      } else if (strong === null || strong !== firstEtag) {
        await cancelBody(res);
        stop("version_changed");
      }
      let got: { bytes: Uint8Array; overflow: boolean };
      try {
        got = await readCapped(res, e - s + 2, controller.signal); // 예상 길이 + 1바이트까지만
      } catch (err) {
        if (controller.signal.aborted) stop("timeout");
        throw err;
      }
      if (got.overflow) issue = issue ?? "overflow";
      return { status: 206, contentRange, body: got.bytes };
    } finally {
      clearTimeout(timer);
    }
  };
  return { ok: true, read, issue: () => issue };
}

/**
 * 검증된 회원 경로 하나를 릴스 기준으로 검사한다(미연결). 경로·주소가 맞지 않으면 result는 null.
 * 어댑터가 멈춘 이유(issue)가 있으면 결과는 PASS가 아니다.
 */
export async function checkStoredReel(deps: ReelReaderDeps): Promise<{ result: ReelCheckResult | null; issue: ReelReaderIssue | null }> {
  const made = await makeReelRangeReader(deps);
  if (!made.ok) return { result: null, issue: made.issue };
  const result = await checkReelObject(made.read);
  const issue = made.issue();
  if (issue !== null && result.kind === "pass") {
    return { result: { kind: "unknown", reason: "transport", totalSize: result.totalSize, requests: result.requests, bytesRead: result.bytesRead }, issue };
  }
  return { result, issue };
}
