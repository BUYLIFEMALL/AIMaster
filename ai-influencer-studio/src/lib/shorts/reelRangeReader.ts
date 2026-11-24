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
  /**
   * 바깥 마감(선택, 2026-11-24 Master msg_1969399eef86). 끊기면 서명 대기·진행 중 읽기를 멈추고 다음 요청을 보내지 않는다.
   * 없으면 기존 규약 그대로(요청마다 timeoutMs).
   */
  signal?: AbortSignal;
};

/** 바깥 신호가 끊기면 TIMEOUT으로 풀리는 약속. dispose로 듣기를 그만둔다 */
function onAbort(signal: AbortSignal | undefined): { promise: Promise<typeof TIMEOUT>; dispose: () => void } {
  if (!signal) return { promise: new Promise(() => {}), dispose: () => undefined };
  let listener: (() => void) | undefined;
  const promise = new Promise<typeof TIMEOUT>((resolve) => {
    if (signal.aborted) return resolve(TIMEOUT);
    listener = () => resolve(TIMEOUT);
    signal.addEventListener("abort", listener, { once: true });
  });
  return { promise, dispose: () => { if (listener) signal.removeEventListener("abort", listener); } };
}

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

/** 취소를 시도만 하고 기다리지 않는다 — 취소 약속이 끝나지 않거나 거부돼도 결과 반환을 막지 않는다 */
function cancelSoon(res: ResLike | null | undefined): void {
  try {
    const p = res?.body?.cancel?.();
    if (p) Promise.resolve(p).catch(() => undefined);
  } catch {
    // 이미 닫힘 등 — 무시
  }
}

type BodyReader = ReturnType<NonNullable<ResLike["body"]>["getReader"]>;
function cancelReaderSoon(reader: BodyReader): void {
  try {
    Promise.resolve(reader.cancel()).catch(() => undefined);
  } catch {
    // 무시
  }
}

/** RFC 9110 강한 엔터티 태그: 큰따옴표로 감싼 etagc(0x21, 0x23–0x7E, 0x80–0xFF) — 약한(W/)·따옴표 없음·공백·안쪽 따옴표는 아님 */
const STRONG_ETAG = /^"[\x21\x23-\x7E\x80-\xFF]*"$/;

const TIMEOUT = Symbol("timeout");
type Deadline = Promise<typeof TIMEOUT>;

/**
 * 본문을 최대 limit바이트까지만 읽는다. 넘으면 취소(기다리지 않음)하고 overflow와 함께 limit바이트를 돌려준다.
 * 읽기마다 마감과 경쟁 — fetch 구현이 스트림을 끊지 않아도, 취소가 끝나지 않아도 마감에 돌아온다.
 */
async function readCapped(res: ResLike, limit: number, deadline: Deadline): Promise<{ bytes: Uint8Array; overflow: boolean } | typeof TIMEOUT> {
  if (!res.body) return { bytes: EMPTY, overflow: false };
  const reader = res.body.getReader();
  const out = new Uint8Array(limit);
  let n = 0;
  for (;;) {
    const step = await Promise.race([
      reader.read().then((v) => ({ v }), (err: unknown) => ({ err })),
      deadline,
    ]);
    if (step === TIMEOUT) {
      cancelReaderSoon(reader);
      return TIMEOUT;
    }
    if ("err" in step) {
      cancelReaderSoon(reader);
      throw step.err;
    }
    const { done, value } = step.v;
    if (done) break;
    if (!value) continue;
    // 예상 길이(limit−1)를 1바이트라도 넘는 순간 초과 확정 — 정확히 +1이어도 더 읽지 않고 즉시 취소(2026-11-24 CX-QA-01 반례)
    const room = limit - n;
    if (value.length >= room) {
      out.set(value.subarray(0, room), n); // 예상 길이 + 1바이트까지 채움
      cancelReaderSoon(reader);
      return { bytes: out, overflow: true };
    }
    out.set(value, n);
    n += value.length;
  }
  return { bytes: out.subarray(0, n), overflow: false };
}

/** 검증된 회원 경로에 묶인 읽기 함수를 만든다. 경로·서명 주소가 맞지 않으면 만들지 않는다 */
export async function makeReelRangeReader(deps: ReelReaderDeps): Promise<
  { ok: true; read: ReelRangeReader; issue: () => ReelReaderIssue | null } | { ok: false; issue: "bad_path" | "bad_signed_url" | "timeout" }
> {
  if (!validReelPath(deps.userId, deps.path)) return { ok: false, issue: "bad_path" };
  const path = deps.path;
  if (deps.signal?.aborted) return { ok: false, issue: "timeout" };
  // 서명 대기도 바깥 마감과 경쟁 — 마감이면 늦게 온 서명은 버리고(거부도 삼킴) 요청을 보내지 않는다
  const outer = onAbort(deps.signal);
  let signed: string | null;
  try {
    const signP = Promise.resolve().then(() => deps.signUrl(path));
    signP.catch(() => undefined);
    const got = await Promise.race([signP.then((v) => ({ v }), () => ({ v: null })), outer.promise]);
    if (got === TIMEOUT) return { ok: false, issue: "timeout" };
    signed = got.v;
  } finally {
    outer.dispose();
  }
  if (!signedUrlOk(signed, deps.storageOrigin, path)) return { ok: false, issue: "bad_signed_url" };
  const url = signed;
  const origin = new URL(deps.storageOrigin).origin;
  const timeoutMs = deps.timeoutMs && deps.timeoutMs > 0 ? deps.timeoutMs : REEL_READ_TIMEOUT_MS;

  let calls = 0;
  let firstEtag: string | null = null;
  let firstTotal: number | null = null;
  let issue: ReelReaderIssue | null = null;
  const stop: (i: ReelReaderIssue) => never = (i) => {
    issue = issue ?? i;
    throw new ReaderStop(i);
  };

  const read: ReelRangeReader = async (start, endInclusive) => {
    calls++;
    // 2번째부터는 첫 응답의 강한 ETag가 있어야 같은 버전인지 확인할 수 있다 — 없으면 요청하지 않는다
    if (calls > 1 && firstEtag === null) stop("version_unverified");
    // 바깥 마감이 이미 지났으면 요청을 보내지 않는다
    if (deps.signal?.aborted) stop("timeout");
    const controller = new AbortController();
    let timer: ReturnType<typeof setTimeout> | undefined;
    // 마감: 요청 시간(timeoutMs) 또는 바깥 마감 중 먼저 오는 것. 신호를 보내고(협조하는 fetch용) 경쟁에서 이긴다(신호를 무시하는 fetch용)
    const outer = onAbort(deps.signal);
    const deadline: Deadline = new Promise((resolve) => {
      timer = setTimeout(() => {
        controller.abort();
        resolve(TIMEOUT);
      }, timeoutMs);
      outer.promise.then(() => {
        controller.abort();
        resolve(TIMEOUT);
      });
    });
    try {
      const fetchP = Promise.resolve(
        deps.fetch(url, {
          method: "GET",
          headers: { Range: `bytes=${start}-${endInclusive}` },
          redirect: "error",
          cache: "no-store",
          signal: controller.signal,
        }) as unknown as Promise<ResLike>,
      );
      const got = await Promise.race([fetchP.then((r) => ({ r }), (err: unknown) => ({ err })), deadline]);
      if (got === TIMEOUT) {
        // 마감 뒤 늦게 온 응답은 본문을 취소하고, 늦게 온 거부는 삼킨다
        fetchP.then((late) => cancelSoon(late), () => undefined);
        stop("timeout");
      }
      if ("err" in got) {
        if (controller.signal.aborted) stop("timeout");
        throw got.err;
      }
      const res = got.r;
      if (res.redirected || (res.url && new URL(res.url).origin !== origin)) {
        cancelSoon(res);
        stop("redirect");
      }
      const contentRange = res.headers.get("content-range");
      // 상태·Content-Range를 본문보다 먼저 본다. 아니면 본문을 읽지 않고 취소(판정은 reelCheck가 range로)
      if (res.status !== 206) {
        cancelSoon(res);
        return { status: res.status, contentRange, body: EMPTY } satisfies ReelRangeResponse;
      }
      const m = contentRange ? CONTENT_RANGE.exec(contentRange.trim()) : null;
      const s = m ? Number(m[1]) : NaN;
      const e = m ? Number(m[2]) : NaN;
      const t = m ? Number(m[3]) : NaN;
      const rangeOk =
        m !== null &&
        [s, e, t].every(Number.isSafeInteger) &&
        t >= 1 &&
        s === start &&
        e === Math.min(endInclusive, t - 1) && // 요청 끝 또는 파일 끝(EOF)과 정확히 같은 끝
        e >= s &&
        (firstTotal === null || t === firstTotal); // 2번째는 전체 크기가 같아야 한다
      if (!rangeOk) {
        cancelSoon(res);
        return { status: 206, contentRange, body: EMPTY };
      }
      if (firstTotal === null) firstTotal = t;
      // 같은 객체 버전: 첫 응답의 RFC 강한 ETag를 기억하고, 2번째는 같아야 한다
      const etag = res.headers.get("etag");
      const strong = etag !== null && STRONG_ETAG.test(etag) ? etag : null;
      if (calls === 1) {
        firstEtag = strong;
      } else if (strong === null || strong !== firstEtag) {
        cancelSoon(res);
        stop("version_changed");
      }
      let body: { bytes: Uint8Array; overflow: boolean } | typeof TIMEOUT;
      try {
        body = await readCapped(res, e - s + 2, deadline); // 예상 길이 + 1바이트까지만
      } catch (err) {
        if (controller.signal.aborted) stop("timeout");
        throw err;
      }
      if (body === TIMEOUT) stop("timeout");
      if (body.overflow) issue = issue ?? "overflow";
      return { status: 206, contentRange, body: body.bytes };
    } finally {
      clearTimeout(timer);
      outer.dispose();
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
