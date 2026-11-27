// 회원 PC의 로컬 엔진(free-music-studio/engine)과 주고받는 연결 계층. 브라우저에서만 쓴다.
// 계약 기준: 엔진 e8e52b505의 「새 그림 사이트 범위」(gateway.mjs handleScopedQueue·handleScopedArt, security.mjs createScopedTokens).
// fetch·저장소·난수를 받아 쓰므로 설치 없이 시험한다(tests/engine.test.mjs, 모의 엔진 tests/mockEngine.mjs).

import { crossTabLock, defaultLock, type Lock } from "./studio/lock.ts";

/** 엔진 주소는 이 PC의 루프백으로 고정한다. 설정·환경변수·사용자 입력으로 바꾸지 않는다. */
export const ENGINE_URL = "http://127.0.0.1:47821";
export const IMAGE_SIZES = [
  [1024, 1024],
  [1280, 720],
  [720, 1280],
] as const;
export const PROMPT_LIMIT = 900;
export const SEED_MAX = 2147483647;
export const TITLE_LIMIT = 80;

const REQUEST_ID = /^[A-Za-z0-9-]{8,64}$/;
const JOB_ID = /^[0-9a-f-]{36}$/;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const JOB_STATUS = ["queued", "running", "done", "failed", "cancelled", "interrupted"];
const PATH = /^\/[A-Za-z0-9/-]*$/;
/** 그림 모델 판 이름(엔진 security.mjs DEFAULT와 같은 글자) — 점만으로 된 이름(., ..)은 막는다 */
const VARIANT_ID = /^(?!\.+$)[A-Za-z0-9_.:-]{1,80}$/;
/** 판 이름에 점·콜론이 들어가므로 PATH를 넓히지 않고 기본 판 주소 한 가지만 따로 허용한다 */
const DEFAULT_MODEL_PATH = /^\/image-models\/(?!\.+\/)[A-Za-z0-9_.:-]{1,80}\/default$/;
/** 엔진 0.9.2 새 그림 모델 계열까지 묻는 주소 — PATH는 ?를 막으므로 이 한 주소만 따로 허용 */
export const IMAGE_MODELS_ALL_PATH = "/image-models?families=all";
/** 엔진 0.8.7(PR-C) 그림 모델 지우기 주소 — 같은 판 이름 규칙 */
const MODEL_PATH = /^\/image-models\/(?!\.+$)[A-Za-z0-9_.:-]{1,80}$/;
/** 그림 저장 폴더 선택 번호(pick-output) 발급 주소 — Music 계약 고정 d3c4a2f18 §11-1(취소면 pickId null, 10분·1회, 목적이 다르면 400) */
export const IMAGE_OUTPUT_PICK_PATH = "/image-output/pick";
const LEDGER_MAX = 300;
// 엔진이 작업을 목록에 넣기 **전에** 돌려주는 400(e8e52b505 gateway.mjs handleScopedQueue · queue.mjs add).
// 엔진은 목록에 넣은 뒤 파일 저장을 기다리므로, 이 문구가 아닌 400은 「받았는지 모름」으로 본다.
const PRE_ADD_400 = [
  "그림 작업 내용이 올바르지 않습니다.",
  "접수 번호가 올바르지 않습니다.",
  "그릴 수 없는 크기입니다(1024×1024 · 1280×720 · 720×1280).",
  "시드 값이 올바르지 않습니다.",
  "그림 설명을 영어로 3단어 이상 적어 주세요(내 PC 그림 모델은 영어만 읽습니다).",
];
/** 넣기 전 거절 가운데 같은 번호로 다시 보내도 되는 종류(내용 문제·허용 안 됨·내용 충돌은 제외) */
const RETRYABLE: EngineErrorKind[] = ["busy", "closed", "needPair"];
const QUEUE_FULL_400 = /^대기열에는 \d+개까지 넣을 수 있습니다\./;
/** 엔진이 이 접수를 받지 않은 것이 확실한 응답인가 */
function certainlyNotAccepted(error: EngineError): boolean {
  if ([401, 403, 409, 429, 503].includes(error.status)) return true; // 연결 문·대기열이 넣기 전에 막는 응답
  return error.status === 400 && (PRE_ADD_400.includes(error.message) || QUEUE_FULL_400.test(error.message));
}

export type EngineErrorKind =
  | "offline" // 엔진이 꺼져 있거나 응답을 받지 못함
  | "needPair" // 401 — 연결(짝짓기) 필요
  | "badCode" // 연결 코드가 틀림
  | "busy" // 429 — 잠시 뒤 다시
  | "forbidden" // 403 — 엔진이 이 사이트를 허용하지 않음
  | "notFound" // 404 — 없는 작업(남의 작업 포함)
  | "conflict" // 409 — 같은 접수 번호인데 내용이 다름
  | "closed" // 503 — 엔진이 이 사이트의 작업 기록을 닫음
  | "invalid" // 400 또는 보내기 전 검사에서 거절
  | "storage" // 브라우저 저장소에 쓰지 못함
  | "stale" // 회원 전환·연결 해제 뒤에 도착한 응답(버림)
  | "error"; // 그 밖의 엔진 오류

export class EngineError extends Error {
  kind: EngineErrorKind;
  status: number;
  /**
   * 엔진으로 요청을 **시작하기 전에** 난 오류인가. true면 이 접수는 엔진에 간 적이 없다는 명시적 근거다.
   * 요청을 시작한 뒤의 오류(응답 유실·화면 종료·서버 오류 등)는 false — 엔진이 받았을 수 있다.
   */
  beforeSend = false;
  /** 엔진 0.9.0(queue-queued-flag) POST /queue 오류 응답의 queued 칸 — true·false일 때만 채운다 */
  queued?: boolean;
  /** 같은 응답의 stage 칸(0.9.0은 저장 실패에 "save") */
  stage?: string;
  constructor(kind: EngineErrorKind, message: string, status = 0) {
    super(message);
    this.name = "EngineError";
    this.kind = kind;
    this.status = status;
  }
}

/** 접수 기록 한 줄에 올 수 있는 상태. notReceived는 처음 판(5-2 첫 커밋)이 적던 값이라 읽기만 허용한다 */
const ROW_STATES = ["pending", "accepted", "unknown", "rejected", "notReceived"];
const optional = (v: unknown, type: "string" | "number") => v === undefined || (type === "number" ? typeof v === "number" && Number.isFinite(v) : typeof v === type);
/**
 * 접수 기록 한 줄이 쓸 수 있는 모양인가 — **화면 읽기와 쓰기·전송 판단이 함께 쓰는 하나의 기준**.
 * 화면과 전송이 실제로 읽는 칸을 모두 본다: 접수 번호·보관 번호·제목·시각·상태, 그리고 작업 내용(task는 객체, prompt는 글자,
 * variantId·width·height·seed는 있으면 형식이 맞아야 함). link는 처음 판에 없던 칸이라 없어도 되고, 있으면 글자여야 한다.
 * jobId·error·errorKind·tag도 있으면 글자. 모르는 추가 칸은 허용한다.
 */
export function isSubmissionRow(v: unknown): v is Submission {
  if (!v || typeof v !== "object" || Array.isArray(v)) return false;
  const r = v as Record<string, unknown>;
  if (typeof r.requestId !== "string" || !r.requestId) return false;
  if (typeof r.trackId !== "string" || typeof r.title !== "string") return false;
  if (typeof r.at !== "number" || !Number.isFinite(r.at)) return false;
  if (typeof r.state !== "string" || !ROW_STATES.includes(r.state)) return false;
  const t = r.task;
  if (!t || typeof t !== "object" || Array.isArray(t)) return false;
  const task = t as Record<string, unknown>;
  if (typeof task.prompt !== "string") return false;
  if (!optional(task.variantId, "string") || !optional(task.width, "number") || !optional(task.height, "number") || !optional(task.seed, "number")) return false;
  if (task.installedOnly !== undefined && task.installedOnly !== true) return false;
  return optional(r.link, "string") && optional(r.jobId, "string") && optional(r.error, "string") && optional(r.errorKind, "string") && optional(r.tag, "string");
}

/** 요청을 시작하기 전에 난 오류로 표시한다 */
const unsent = (e: EngineError): EngineError => {
  e.beforeSend = true;
  return e;
};

export type KeyValueStore = { getItem(key: string): string | null; setItem(key: string, value: string): void; removeItem(key: string): void };

export type EngineJob = {
  id: string;
  kind: string;
  status: "queued" | "running" | "done" | "failed" | "cancelled" | "interrupted";
  stage?: string;
  title?: string;
  error?: string;
  clientRequestId?: string;
  createdAt?: string;
  result?: { model?: string; seconds?: number; seed?: number; vramPeakGb?: number | null; saved?: unknown; saveError?: unknown };
};

/** installedOnly: 비교 생성 작업 — 엔진(0.9.2 「image-installed-only」)이 받아 둔 구성이 아니면 받지 않고 그 작업만 실패시킨다 */
export type ArtTask = { prompt: string; variantId?: string; width?: number; height?: number; seed?: number; installedOnly?: true };
export type SubmitInput = ArtTask & { title: string };

/**
 * 접수 기록(브라우저 보관). 엔진에 보내기 **전에** 적는다.
 *  pending     보내는 중
 *  accepted    엔진이 받음(jobId 있음)
 *  unknown     엔진이 받았는지 모름(응답 유실·서버 오류·넣은 뒤 실패일 수 있는 400). confirm()이 목록에서 같은 접수 번호를
 *              찾으면 accepted가 된다. **목록에 없다는 것은 미접수의 근거가 아니다** — 지금 엔진에는 「받지 않았다」를 알려 주는
 *              응답이 없고, 끝난 작업은 정리·삭제될 수 있다. 그래서 unknown은 다시 보내지 않는다
 *  rejected    엔진이 넣기 전에 거절한 것이 확실함(401·403·409·429·503, 사전 검사 400). error에 사유.
 *              이 가운데 다시 해 볼 만한 것(대기열 가득 참·잠시 뒤·닫힘·연결 필요)만 resend()가 같은 번호·같은 내용으로 보낸다
 * link는 접수 당시의 연결 범위 표시다. 연결이 끊겨 새 범위가 되면 이전 범위의 접수는 확인도 다시 보내기도 하지 않는다
 * (엔진의 중복 방지는 범위 안에서만 듣는다 — 새 범위로 다시 보내면 같은 그림이 두 번 그려진다).
 */
export type Submission = {
  requestId: string;
  trackId: string;
  /** 접수 당시의 연결 범위 표시(짝짓기로 범위를 이어받는 동안 같은 값) */
  link: string;
  title: string;
  task: ArtTask;
  state: "pending" | "accepted" | "unknown" | "rejected";
  jobId?: string;
  error?: string;
  errorKind?: EngineErrorKind;
  /** 이 접수를 만든 곳의 표시(예: 어느 묶음의 어느 항목). 엔진에는 보내지 않는다 */
  tag?: string;
  at: number;
};

const DEFAULT_MESSAGE: Record<number, string> = {
  400: "엔진이 요청을 받지 않았습니다.",
  401: "PC 연결이 필요합니다. 엔진 창의 연결 코드 6자리를 넣어 주세요.",
  403: "엔진이 이 사이트를 허용하지 않습니다. 엔진을 최신 버전으로 올려 주세요.",
  404: "그 작업을 찾지 못했습니다.",
  409: "같은 접수 번호로 다른 내용이 이미 접수돼 있습니다.",
  429: "잠시 뒤 다시 시도해 주세요.",
  503: "엔진이 이 사이트의 작업을 멈췄습니다. 엔진 창을 확인해 주세요.",
};
const KIND_OF: Record<number, EngineErrorKind> = { 400: "invalid", 401: "needPair", 403: "forbidden", 404: "notFound", 409: "conflict", 429: "busy", 503: "closed" };
const OFFLINE = "내 PC 엔진이 응답하지 않습니다. 엔진이 켜져 있는지 확인해 주세요.";

/** 엔진이 받는 설명인지 미리 본다(엔진은 ASCII만 읽는다). 고쳐 보내지 않고 거절한다. */
export function checkArtInput(input: SubmitInput): string | null {
  const title = typeof input.title === "string" ? input.title.trim() : "";
  if (!title || title.length > TITLE_LIMIT) return `제목은 1~${TITLE_LIMIT}자로 적어 주세요.`;
  const prompt = typeof input.prompt === "string" ? input.prompt.trim() : "";
  if (!prompt) return "그림 설명을 적어 주세요.";
  if (/[^\x20-\x7e]/.test(prompt)) return "그림 설명은 영문으로 적어 주세요(내 PC 그림 모델은 영어만 읽습니다).";
  if (prompt.length > PROMPT_LIMIT) return `그림 설명은 ${PROMPT_LIMIT}자까지 적을 수 있습니다.`;
  if (prompt.split(/\s+/).length < 3) return "그림 설명을 영어로 3단어 이상 적어 주세요.";
  const sized = input.width !== undefined || input.height !== undefined;
  if (sized && !IMAGE_SIZES.some(([w, h]) => w === input.width && h === input.height)) return "그릴 수 없는 크기입니다(1024×1024 · 1280×720 · 720×1280).";
  if (input.seed !== undefined && !(Number.isInteger(input.seed) && input.seed >= 0 && input.seed <= SEED_MAX)) return "시드 값이 올바르지 않습니다.";
  if (input.variantId !== undefined && (typeof input.variantId !== "string" || !/^[a-z0-9._:-]{1,80}$/.test(input.variantId))) return "모델 구성 이름이 올바르지 않습니다.";
  if (input.installedOnly !== undefined && (input.installedOnly !== true || typeof input.variantId !== "string")) return "비교 생성 작업은 받아 둔 모델 구성을 정해야 합니다.";
  return null;
}

/**
 * 접수 기록에서 읽은 줄을 엔진에 (다시) 보내도 되는가 — 첫 접수 때와 **같은 값 검사**를 보내기 직전에 한 번 더 한다.
 * 줄 구조 검사(isSubmissionRow)는 형식만 본다. 형식은 맞지만 범위가 틀린 값(음수 시드, 없는 크기 등)은 여기서 걸러 요청을 내보내지 않는다.
 * 문제가 없으면 null, 있으면 사용자에게 보일 이유.
 */
export function checkStoredEntry(entry: Pick<Submission, "requestId" | "trackId" | "title" | "task">): string | null {
  if (!REQUEST_ID.test(entry.requestId) || !JOB_ID.test(entry.trackId)) return "접수 번호가 올바르지 않습니다.";
  return checkArtInput({ title: entry.title, ...entry.task });
}

export type EngineClientOptions = {
  /** 로그인한 회원 번호. 토큰과 접수 기록을 이 번호별로 나눠 둔다 */
  memberId: string;
  storage: KeyValueStore;
  fetch?: typeof globalThis.fetch;
  uuid?: () => string;
  now?: () => number;
  /**
   * 접수 기록을 읽고 고쳐 쓰는 동안 잡는 잠금(기본: 탭 사이 잠금이 있으면 그것).
   * null은 「탭 사이 잠금이 없는 브라우저」를 뜻한다 — 평소 갱신은 같은 화면 안의 잠금으로 하고, 되돌릴 수 없는 초기화(setAsideBrokenLedger)는 하지 않는다.
   */
  lock?: Lock | null;
};

export function createEngineClient(opts: EngineClientOptions) {
  const memberId = typeof opts.memberId === "string" ? opts.memberId.trim() : "";
  if (!/^[A-Za-z0-9-]{8,64}$/.test(memberId)) throw new EngineError("invalid", "회원 번호가 없어 엔진에 연결할 수 없습니다.");
  const doFetch = opts.fetch ?? globalThis.fetch.bind(globalThis);
  const uuid = opts.uuid ?? (() => globalThis.crypto.randomUUID());
  const now = opts.now ?? Date.now;
  const storage = opts.storage;
  // 연결 기록 한 칸에 토큰과 연결 범위 표시를 **함께** 적는다({ v: 2, token, link }). 둘이 따로 저장돼 어긋나는 일이 없다.
  // 범위 표시는 엔진이 「이전 범위를 이어받았다」고 답한 짝짓기에서만 유지하고 그 밖에는 새로 만든다.
  // 이 모양이 아닌 값(이전 저장 형식의 토큰 문자열 등)은 연결로 치지 않는다 — 어느 범위인지 알 수 없어 새 범위와 잇지 않는다.
  const tokenKey = `fis.engineToken.v1:${memberId}`;
  const ledgerKey = `fis.submissions.v1:${memberId}`;
  const legacyLinkKey = `fis.engineLink.v1:${memberId}`; // 예전에 따로 두던 칸 — 읽지 않고, 연결을 바꿀 때 지우기만 한다

  // 회원 전환(dispose)·연결 해제·다시 연결이 일어나면 그 전에 보낸 요청의 응답은 버린다.
  let epoch = 0;
  let disposed = false;
  /** 접수 번호별로 보내기·확인을 한 번에 하나만(겹친 응답이 서로의 결과를 덮지 않게) */
  const busy = new Set<string>();
  /** 엔진이 마지막으로 알려 준 기능 표시(/status 성공 때만 바뀐다). null = 아직 모름 → 작업을 보낼 때 한 번 읽는다 */
  let features: string[] | null = null;
  const takeFeatures = (s: Record<string, unknown>) => {
    features = Array.isArray(s.features) ? s.features.filter((f): f is string => typeof f === "string") : [];
  };
  const readSession =(): { token: string; link: string } | null => {
    try {
      const data: unknown = JSON.parse(storage.getItem(tokenKey) ?? "null");
      const d = data as { v?: unknown; token?: unknown; link?: unknown } | null;
      return d && typeof d === "object" && d.v === 2 && typeof d.token === "string" && d.token.length >= 16 && typeof d.link === "string" && JOB_ID.test(d.link) ? { token: d.token, link: d.link } : null;
    } catch {
      return null;
    }
  };
  const readLink = (): string | null => readSession()?.link ?? null;
  const alive = (e0: number) => {
    if (disposed || e0 !== epoch) throw new EngineError("stale", "연결이 바뀌어 이 응답은 쓰지 않습니다.");
  };

  const readToken = (): string | null => readSession()?.token ?? null;

  /** init.token: 부르는 쪽이 이미 읽어 검증한 연결의 토큰. 주면 저장소를 다시 읽지 않고 그 토큰으로 보낸다 */
  async function request(path: string, init: { method?: string; body?: unknown; auth?: boolean; timeoutMs?: number; token?: string } = {}): Promise<Response> {
    if (disposed) throw unsent(new EngineError("stale", "연결이 바뀌어 요청을 보내지 않았습니다."));
    if (!(PATH.test(path) || path === IMAGE_MODELS_ALL_PATH || DEFAULT_MODEL_PATH.test(path) || MODEL_PATH.test(path)) || path.includes("//")) throw unsent(new EngineError("invalid", "엔진 주소가 올바르지 않습니다."));
    const e0 = epoch;
    const token = init.auth === false ? null : (init.token ?? readToken());
    const headers: Record<string, string> = {};
    if (token) headers.Authorization = `Bearer ${token}`;
    if (init.body !== undefined) headers["Content-Type"] = "application/json";
    let res: Response;
    try {
      res = await doFetch(ENGINE_URL + path, {
        method: init.method ?? "GET",
        headers,
        body: init.body === undefined ? undefined : JSON.stringify(init.body),
        signal: AbortSignal.timeout(init.timeoutMs ?? 15_000),
        redirect: "error",
        credentials: "omit",
        cache: "no-store",
      });
    } catch {
      alive(e0);
      throw new EngineError("offline", OFFLINE);
    }
    alive(e0);
    if (res.ok) return res;
    let message = "";
    let queued: boolean | undefined;
    let stage: string | undefined;
    try {
      const data = (await res.json()) as { error?: unknown; queued?: unknown; stage?: unknown } | null;
      if (data && typeof data.error === "string") message = data.error.slice(0, 300);
      if (data && typeof data.queued === "boolean") queued = data.queued;
      if (data && typeof data.stage === "string" && /^[a-z-]{1,20}$/.test(data.stage)) stage = data.stage;
    } catch {}
    alive(e0);
    if (res.status === 401 && path === "/pair") throw new EngineError("badCode", message || "연결 코드가 맞지 않습니다.", 401);
    if (res.status === 401) {
      // 이 요청에 쓴 토큰이 아직 그대로일 때만 지운다(그사이 새로 연결했다면 새 토큰을 지우지 않는다).
      try {
        if (token && readToken() === token) storage.removeItem(tokenKey);
      } catch {}
    }
    const err = new EngineError(KIND_OF[res.status] ?? "error", message || DEFAULT_MESSAGE[res.status] || `엔진 오류(${res.status})`, res.status);
    if (queued !== undefined) err.queued = queued;
    if (stage !== undefined) err.stage = stage;
    throw err;
  }

  async function requestJson(path: string, init?: Parameters<typeof request>[1]): Promise<Record<string, unknown>> {
    const e0 = epoch;
    const res = await request(path, init);
    let data: unknown;
    try {
      data = await res.json();
    } catch {
      alive(e0);
      throw new EngineError("error", "엔진 응답을 읽지 못했습니다.", res.status);
    }
    alive(e0);
    if (!data || typeof data !== "object") throw new EngineError("error", "엔진 응답을 읽지 못했습니다.", res.status);
    return data as Record<string, unknown>;
  }

  // ── 접수 기록 ──
  /**
   * 고쳐 쓰거나 전송을 정하기 위한 **엄격한** 읽기. 「기록이 없다」(칸이 비어 있음 → 빈 목록)와
   * 「읽지 못했다」(저장소 예외·JSON 깨짐·배열 아님·isSubmissionRow에 맞지 않는 줄·같은 접수 번호가 두 번)를 구분한다.
   * 읽지 못했으면 예외 — 부르는 쪽은 접수 기록을 쓰지도, 엔진에 보내지도 않는다(빈 목록으로 여겨 덮어쓰지 않는다).
   */
  const ledgerReadError = () => new EngineError("storage", "브라우저의 접수 기록을 읽지 못했습니다. 기록을 그대로 두고 아무것도 보내지 않았습니다. 잠시 뒤 다시 시도해 주세요.");
  /** 접수 기록 칸의 원문 하나를 판정한다. 온전하면 목록, 손상이면 null(칸이 비어 있으면 빈 목록) */
  function parseLedgerRaw(raw: string | null | undefined): Submission[] | null {
    if (raw === null || raw === undefined) return [];
    let data: unknown;
    try {
      data = JSON.parse(raw);
    } catch {
      return null;
    }
    if (!Array.isArray(data)) return null;
    const seen = new Set<string>();
    for (const row of data) {
      if (!isSubmissionRow(row)) return null; // 번호는 멀쩡해도 작업 내용 등 필수 칸이 깨진 줄은 손상으로 본다
      if (seen.has(row.requestId)) return null;
      seen.add(row.requestId);
    }
    return data as Submission[];
  }
  function readLedgerStrict(): Submission[] {
    let raw: string | null;
    try {
      raw = storage.getItem(ledgerKey);
    } catch {
      throw ledgerReadError();
    }
    const list = parseLedgerRaw(raw);
    if (!list) throw ledgerReadError();
    return list;
  }
  /**
   * 화면 표시용 **너그러운** 읽기 — 읽지 못하면 빈 목록, 손상된 줄은 빼고 돌려준다(같은 기준 isSubmissionRow).
   * 그래서 화면 쪽 코드는 돌려받은 줄의 칸을 그대로 읽어도 된다. 이 결과로 접수 기록을 고쳐 쓰거나 전송을 정하지 않는다.
   */
  function readLedger(): Submission[] {
    try {
      const data: unknown = JSON.parse(storage.getItem(ledgerKey) ?? "[]");
      return Array.isArray(data) ? data.filter(isSubmissionRow) : [];
    } catch {
      return [];
    }
  }
  function writeLedger(list: Submission[]) {
    // 끝난 기록부터 덜어 내고, 결과를 모르는 기록(unknown·pending)은 지우지 않는다.
    let out = list;
    if (out.length > LEDGER_MAX) {
      const settled = out.filter((s) => s.state === "accepted" || s.state === "rejected").sort((a, b) => a.at - b.at);
      const drop = new Set(settled.slice(0, out.length - LEDGER_MAX).map((s) => s.requestId));
      out = out.filter((s) => !drop.has(s.requestId));
    }
    try {
      storage.setItem(ledgerKey, JSON.stringify(out));
    } catch {
      throw new EngineError("storage", "브라우저에 접수 기록을 적지 못했습니다. 저장 공간을 확인해 주세요.");
    }
  }
  /**
   * 접수 기록을 **읽고 고쳐 쓰는** 유일한 길. 회원별 접수 기록 잠금 안에서 최신 내용을 읽어 고치고 쓴다 —
   * 다른 탭·다른 동작이 그사이에 쓴 접수를 예전에 읽은 내용으로 덮어쓰지 않는다.
   * 잠금은 다시 들어갈 수 없으므로, fn 안에서는 접수 기록을 고치는 다른 함수를 부르지 않는다(순수한 계산만).
   * 이 잠금은 요청을 보내는 동안에는 잡지 않는다(짧게 읽고 쓰는 동안만).
   */
  const ledgerLock = opts.lock ?? defaultLock;
  /** 되돌릴 수 없는 초기화에 쓰는 잠금 — 탭 사이에서도 듣는 잠금만. 없으면 null(초기화하지 않는다) */
  const resetLock: Lock | null = opts.lock === undefined ? crossTabLock() : opts.lock;
  const asideKey = (stamp: string) => `fis.submissions.broken.v1:${memberId}:${stamp}`;
  const ledgerLockName = `fis.ledger:${memberId}`;
  function mutate<T>(fn: (list: Submission[]) => { list?: Submission[]; value: T }): Promise<T> {
    return ledgerLock(ledgerLockName, async () => {
      const out = fn(readLedgerStrict()); // 읽지 못하면 여기서 예외 — 쓰지 않는다
      if (out.list) writeLedger(out.list);
      return out.value;
    });
  }
  /** only가 있으면 지금 상태가 그 가운데 하나일 때만 고친다(늦게 온 결과가 더 새로운 상태를 덮지 않게). 고쳤으면 true */
  async function patch(requestId: string, change: Partial<Submission>, only?: Submission["state"][]): Promise<boolean> {
    try {
      return await mutate((list) => {
        const i = list.findIndex((s) => s.requestId === requestId);
        if (i < 0 || (only && !only.includes(list[i].state))) return { value: false };
        list[i] = { ...list[i], ...change };
        return { list, value: true };
      });
    } catch {
      return false;
    }
  }
  /**
   * 엔진이 돌려준 작업 한 줄이 계약대로인지(e8e52b505 queue.mjs add·publicJob, gateway handleScopedQueue):
   * 번호는 UUID, 종류는 그림, 상태는 여섯 가지 가운데 하나, 접수 번호는 접수 번호 형식. 하나라도 아니면 null.
   */
  const asJob = (v: unknown): EngineJob | null => {
    if (!v || typeof v !== "object" || Array.isArray(v)) return null;
    const j = v as Record<string, unknown>;
    if (typeof j.id !== "string" || !UUID.test(j.id)) return null;
    if (j.kind !== "art") return null;
    if (typeof j.status !== "string" || !JOB_STATUS.includes(j.status)) return null;
    if (typeof j.clientRequestId !== "string" || !REQUEST_ID.test(j.clientRequestId)) return null;
    return v as EngineJob;
  };

  /** 기록에 있는 접수를 엔진에 보낸다. 같은 접수 번호·같은 내용만 보낸다. */
  type SendResult = { requestId: string; state: "accepted"; job: EngineJob | null } | { requestId: string; state: "unknown" | "rejected"; error: EngineError };
  /**
   * 전송이 실패·불명으로 끝났을 때 기록에 적는다. 기록이 아직 「보내는 중」일 때만 고친다 —
   * 그사이 다른 화면이 이 접수를 접수됨으로 확인했다면 그 결과를 따른다(늦은 실패가 접수됨을 덮지 않는다).
   */
  async function settle(requestId: string, state: "unknown" | "rejected", error: EngineError, errorKind: EngineErrorKind): Promise<SendResult> {
    if (await patch(requestId, { state, error: error.message, errorKind }, ["pending"])) return { requestId, state, error };
    const current = readLedger().find((x) => x.requestId === requestId);
    if (current?.state === "accepted") return { requestId, state: "accepted", job: null };
    return { requestId, state: current?.state === "rejected" ? "rejected" : "unknown", error };
  }
  /** token: 이 접수의 연결 범위를 확인할 때 **함께 읽은** 토큰. 확인과 전송 사이에 다른 탭이 연결을 바꿔도 이 토큰(이 범위)으로 보낸다 */
  /** held: 부르는 쪽이 이미 이 접수의 「처리 중」 표시를 세워 두었다(끝나면 여기서 내린다) */
  async function send(entry: Submission, token: string, held = false): Promise<SendResult> {
    if (!held) {
      if (busy.has(entry.requestId)) throw unsent(new EngineError("invalid", "이 접수는 지금 처리하는 중입니다."));
      busy.add(entry.requestId);
    }
    let queuedFlag = false;
    try {
      // 엔진 0.9.0(queue-queued-flag)이면 응답의 queued를 문구 대조보다 먼저 믿는다. 기능 표시를 아직 모르면 상태를 한 번만 읽는다
      // (못 읽으면 모름 그대로 — 0.8.6~0.8.9와 같은 문구 대조로 판정).
      if (features === null) {
        try {
          takeFeatures(await requestJson("/status", { auth: false, timeoutMs: 3000 }));
        } catch (e) {
          // 상태를 읽는 사이 연결이 바뀌었으면 접수는 엔진에 **가지 않았다** — 확실한 미접수로 적고(다시 보내기 대상 아님) 멈춘다
          if (e instanceof EngineError && e.kind === "stale") {
            await settle(entry.requestId, "rejected", unsent(e), "stale");
            throw e;
          }
        }
      }
      queuedFlag = features?.includes("queue-queued-flag") === true;
      const data = await requestJson("/queue", {
        method: "POST",
        token,
        body: {
          kind: "art",
          title: entry.title,
          track: { id: entry.trackId, song_id: null, style_prompt: "", lyrics: "", duration_sec: 0, device: "", kind: "art" },
          clientRequestId: entry.requestId,
          task: entry.task,
        },
      });
      const job = asJob(data.job);
      // 엔진이 돌려준 작업이 계약 모양이 아니거나 이 접수 번호의 것이 아니면 받은 것으로 치지 않는다(작업 번호를 적지 않는다).
      // 0.9.0이 성공 응답에 queued를 붙였는데 true가 아니면 계약 밖이므로 마찬가지로 「받았는지 모름」.
      if (!job || job.clientRequestId !== entry.requestId || (queuedFlag && "queued" in data && data.queued !== true)) {
        const error = new EngineError("error", "엔진 응답에서 접수 결과를 확인하지 못했습니다.");
        return settle(entry.requestId, "unknown", error, error.kind);
      }
      await patch(entry.requestId, { state: "accepted", jobId: job.id, error: undefined, errorKind: undefined });
      return { requestId: entry.requestId, state: "accepted", job };
    } catch (e) {
      const error = e instanceof EngineError ? e : new EngineError("error", "접수하지 못했습니다.");
      // 엔진이 넣기 전에 막은 것이 확실한 응답만 rejected. 응답 유실·서버 오류·넣은 뒤 실패일 수 있는 400은 unknown.
      // 0.9.0(queue-queued-flag): queued:false는 넣지 않은 것이 확실(저장 실패 stage:"save"도 엔진이 되돌림) → rejected,
      // queued:true는 넣었을 수 있음 → unknown. 칸이 없거나 기능 표시가 없으면 지금까지의 문구 대조 그대로.
      const flagged = queuedFlag && typeof error.queued === "boolean";
      const state = flagged ? (error.queued === false ? "rejected" : "unknown") : certainlyNotAccepted(error) ? "rejected" : "unknown";
      // 대기열이 가득 찬 400은 내용 문제가 아니라 잠시 뒤 같은 번호로 다시 보낼 수 있다.
      const errorKind = error.status === 400 && QUEUE_FULL_400.test(error.message) ? "busy" : error.kind;
      const result = await settle(entry.requestId, state, error, errorKind);
      if (error.kind === "stale") throw error;
      return result;
    } finally {
      busy.delete(entry.requestId);
    }
  }

  return {
    memberId,

    /** 이 회원이 엔진과 연결돼 있는가(토큰이 있는가) */
    isPaired: () => !!readToken(),

    /** 엔진 상태 — 꺼져 있으면 null. 토큰을 보내지 않는다 */
    async getStatus(): Promise<{ name?: string; version?: string; features?: string[] } | null> {
      try {
        const s = await requestJson("/status", { auth: false, timeoutMs: 3000 });
        takeFeatures(s);
        return s;
      } catch (e) {
        if (e instanceof EngineError && e.kind === "stale") throw e;
        return null;
      }
    },

    /** 엔진 창의 6자리 코드로 연결. 이 회원의 이전 토큰이 있으면 함께 보내 작업 범위를 이어받는다 */
    async pair(code: string): Promise<{ inherited: boolean }> {
      const clean = typeof code === "string" ? code.trim() : "";
      if (!/^\d{6}$/.test(clean)) throw new EngineError("invalid", "연결 코드는 숫자 6자리입니다.");
      const prev = readSession();
      const data = await requestJson("/pair", { method: "POST", auth: false, body: prev ? { code: clean, prevToken: prev.token } : { code: clean } });
      if (typeof data.token !== "string" || data.token.length < 16) throw new EngineError("error", "연결하지 못했습니다. 다시 시도해 주세요.");
      const inherited = data.inherited === true;
      // 엔진이 이전 범위를 이어받았다고 답했고 그 이전 연결 기록이 **지금도 그대로**일 때만 범위 표시를 유지한다. 아니면 새 범위다.
      const now0 = readSession();
      const link = inherited && prev && now0 && now0.token === prev.token ? prev.link : uuid();
      if (!JOB_ID.test(link)) throw new EngineError("error", "연결하지 못했습니다. 다시 시도해 주세요.");
      try {
        storage.setItem(tokenKey, JSON.stringify({ v: 2, token: data.token, link })); // 토큰과 범위 표시를 한 번에
      } catch {
        // 적지 못했으면 앞 연결 기록(토큰·범위 표시)이 통째로 그대로다. 새 토큰과 옛 범위가 섞인 상태는 생기지 않는다.
        throw new EngineError("storage", "브라우저에 연결 정보를 적지 못했습니다.");
      }
      epoch += 1; // 이전 토큰으로 보낸 요청의 응답은 버린다
      features = null; // 다른 엔진(다른 버전)일 수 있다 — 기능 표시는 새로 읽는다
      try {
        storage.removeItem(legacyLinkKey);
      } catch {}
      return { inherited };
    },

    /** 연결 끊기 — 이 브라우저의 토큰만 지운다(엔진의 기록 파일에는 남는다). 접수 기록은 남긴다 */
    disconnect() {
      epoch += 1;
      features = null; // 다음 연결의 엔진 기능은 새로 읽는다
      try {
        storage.removeItem(tokenKey); // 토큰과 범위 표시가 함께 사라진다 — 다음 연결은 새 범위다
        storage.removeItem(legacyLinkKey);
      } catch {}
    },

    /** 회원이 바뀌거나 화면을 떠날 때 부른다. 그 뒤에 도착한 응답은 모두 버린다 */
    dispose() {
      disposed = true;
    },

    // 엔진 0.9.2(features "image-families")부터 — 화면이 그 표시를 확인했을 때만 all로 새 계열까지 묻는다
    getImageModels: (opts?: { all?: boolean }) => requestJson(opts?.all ? IMAGE_MODELS_ALL_PATH : "/image-models"),

    /** 이 PC에서 그림 그릴 때 쓸 기본 판을 정한다(엔진이 그림 사이트에 허용한 기능, 파일을 받거나 지우지 않는다) */
    async setDefaultImageModel(id: string): Promise<void> {
      if (!VARIANT_ID.test(id)) throw new EngineError("invalid", "그림 모델 이름이 올바르지 않습니다.");
      await requestJson(`/image-models/${id}/default`, { method: "POST" });
    },

    // ── 엔진 0.8.7(PR-C, features "image-manage")부터 — 화면은 그 표시가 있을 때만 부른다 ──
    /** 그림에 필요한 PC 정보(엔진이 정한 칸만, 경로 없음) */
    getImageSystem: () => requestJson("/image-system"),

    /** 받아 둔 그림 모델 판 지우기(그림 작업 중·폴더 옮기는 중이면 엔진이 거절). 재시도하지 않는다 */
    async deleteImageModel(id: string): Promise<void> {
      if (!VARIANT_ID.test(id)) throw new EngineError("invalid", "그림 모델 이름이 올바르지 않습니다.");
      await requestJson(`/image-models/${id}`, { method: "DELETE" });
    },

    /** PC에 폴더 선택 창을 띄운다(사람이 고름). 취소하면 null. 사이트에는 폴더 이름과 드라이브만 온다 */
    async pickModelFolder(): Promise<{ pickId: string; name: string; drive: string; shown?: string } | null> {
      const d = await requestJson("/image-models/pick-folder", { method: "POST", timeoutMs: 600_000 });
      if (typeof d.pickId !== "string" || !d.pickId) return null;
      return { pickId: d.pickId, name: typeof d.name === "string" ? d.name : "", drive: typeof d.drive === "string" ? d.drive : "", ...(typeof d.shown === "string" ? { shown: d.shown } : {}) };
    },

    /** 고른 폴더로 그림 모델 옮기기(move) 또는 새 폴더에 다시 받기(fresh). 선택 번호는 한 번만 쓸 수 있다 */
    async moveModelFolder(pickId: string, mode: "move" | "fresh"): Promise<void> {
      if (!/^[0-9a-f]{32}$/.test(pickId) || (mode !== "move" && mode !== "fresh")) throw new EngineError("invalid", "폴더를 다시 골라 주세요.");
      await requestJson("/image-models/folder", { method: "POST", body: { pickId, mode } });
    },

    // ── 엔진 0.8.9(features "model-root"·"image-output")부터 — 화면은 그 표시가 있을 때만 부른다. 재시도 0, 선택 번호는 목적별 1회 ──
    /** 엔진 모델 루트(그림·음악 함께) 폴더 선택 창 → 루트용 선택 번호(pick-root). 취소하면 null */
    async pickModelRoot(): Promise<{ pickId: string; name: string; drive: string; shown?: string } | null> {
      const d = await requestJson("/image-models/pick-root", { method: "POST", timeoutMs: 600_000 });
      if (typeof d.pickId !== "string" || !d.pickId) return null;
      return { pickId: d.pickId, name: typeof d.name === "string" ? d.name : "", drive: typeof d.drive === "string" ? d.drive : "", ...(typeof d.shown === "string" ? { shown: d.shown } : {}) };
    },
    /** 고른 루트로 그림·음악 모델을 함께 옮기기(나뉘어 있으면 한 루트로 합치기도 같은 주소). 엔진이 202·409 pending·400을 돌려준다 */
    async setModelRoot(pickId: string): Promise<Record<string, unknown>> {
      if (!/^[0-9a-f]{32}$/.test(pickId)) throw new EngineError("invalid", "폴더를 다시 골라 주세요.");
      return requestJson("/image-models/root", { method: "POST", body: { pickId } });
    },
    /** 그림 저장 폴더(이름·드라이브·설정 여부·루트 아래 여부만) */
    getImageOutput: () => requestJson("/image-output"),
    /** 그림 저장 폴더 선택 창 → 결과 폴더용 선택 번호(pick-output, 계약 §11-1) */
    async pickImageOutput(): Promise<{ pickId: string; name: string; drive: string; shown?: string } | null> {
      const d = await requestJson(IMAGE_OUTPUT_PICK_PATH, { method: "POST", timeoutMs: 600_000 });
      if (typeof d.pickId !== "string" || !d.pickId) return null;
      return { pickId: d.pickId, name: typeof d.name === "string" ? d.name : "", drive: typeof d.drive === "string" ? d.drive : "", ...(typeof d.shown === "string" ? { shown: d.shown } : {}) };
    },
    async setImageOutput(pickId: string): Promise<void> {
      if (!/^[0-9a-f]{32}$/.test(pickId)) throw new EngineError("invalid", "폴더를 다시 골라 주세요.");
      await requestJson("/image-output", { method: "POST", body: { pickId } });
    },
    /** 회원 PC에서 그림 저장 폴더 열기(엔진이 탐색기를 연다, 경로는 사이트로 오지 않음) */
    async openImageOutput(): Promise<void> {
      await requestJson("/image-output/open", { method: "POST" });
    },

    /** 자기 범위의 작업 목록 */
    async listJobs(): Promise<EngineJob[]> {
      const data = await requestJson("/queue");
      const rows = Array.isArray(data.jobs) ? data.jobs.map(asJob) : null;
      // 모양이 다른 줄을 조용히 빼면 「작업이 없다」로 보이므로, 온전하지 않은 목록은 통째로 오류로 돌린다.
      if (!rows || rows.some((j) => !j)) throw new EngineError("error", "엔진의 작업 목록을 읽지 못했습니다.");
      return rows as EngineJob[];
    },

    /**
     * 그림 한 장 접수. 접수 번호를 만들어 **기록에 먼저 적은 뒤** 보낸다.
     * 응답을 받지 못하면 state "unknown"으로 돌아온다 — 새 번호로 다시 넣지 말고 confirm()으로 확인한다.
     */
    /**
     * opts.requestId: 부르는 쪽이 **미리 정해 자기 기록에 적어 둔** 접수 번호를 쓴다(묶음의 항목과 접수를 보내기 전에 잇기 위해).
     *   이미 접수 기록에 있는 번호면 보내지 않고 거절한다 — 같은 번호로 두 번 접수하지 않는다.
     * opts.tag: 이 접수를 만든 곳의 표시. 접수 기록에만 남는다.
     * opts.expectLink: 부르는 쪽이 기대하는 연결 범위 표시. 연결 기록을 **한 번만** 읽어 이 값과 견주고,
     *   그때 읽은 토큰으로 접수 기록을 적고 요청까지 보낸다. 다르면 아무것도 적지도 보내지도 않는다(stale).
     */
    async submit(input: SubmitInput, opts: { requestId?: string; tag?: string; expectLink?: string } = {}) {
      const problem = checkArtInput(input);
      // 여기부터 send()를 부르기 전까지의 오류는 모두 「요청을 시작하지 않았다」(beforeSend)로 표시한다.
      if (problem) throw unsent(new EngineError("invalid", problem));
      // 연결돼 있지 않으면 접수 기록도 만들지 않는다(어느 범위의 접수인지 적을 수 없다).
      const session = readSession();
      if (!session) throw unsent(new EngineError("needPair", DEFAULT_MESSAGE[401], 401));
      const link = session.link;
      if (opts.expectLink !== undefined && opts.expectLink !== link) throw unsent(new EngineError("stale", "엔진 연결이 바뀌어 맡기지 않았습니다."));
      if (opts.requestId !== undefined && (typeof opts.requestId !== "string" || !REQUEST_ID.test(opts.requestId))) throw unsent(new EngineError("invalid", "접수 번호가 올바르지 않습니다."));
      const requestId = opts.requestId ?? uuid();
      const trackId = uuid();
      if (!REQUEST_ID.test(requestId) || !JOB_ID.test(trackId)) throw unsent(new EngineError("invalid", "접수 번호를 만들지 못했습니다."));
      const task: ArtTask = { prompt: input.prompt.trim() };
      if (input.variantId !== undefined) task.variantId = input.variantId;
      if (input.installedOnly === true) task.installedOnly = true;
      if (input.width !== undefined) (task.width = input.width), (task.height = input.height);
      if (input.seed !== undefined) task.seed = input.seed;
      const entry: Submission = { requestId, trackId, link, title: input.title.trim(), task, state: "pending", at: now() };
      if (typeof opts.tag === "string" && opts.tag) entry.tag = opts.tag.slice(0, 120);
      // 접수 번호 예약: 잠금 안에서 「같은 번호가 없는지 확인 + 기록 추가」를 한 번에 한다. 적지 못하면 엔진에 보내지 않는다.
      try {
        await mutate((list) => {
          if (list.some((s) => s.requestId === requestId)) throw new EngineError("invalid", opts.requestId ? "이미 접수 기록에 있는 접수 번호입니다." : "접수 번호가 겹쳤습니다. 다시 시도해 주세요.");
          return { list: [...list, entry], value: undefined };
        });
      } catch (e) {
        throw unsent(e instanceof EngineError ? e : new EngineError("storage", "브라우저에 접수 기록을 적지 못했습니다."));
      }
      return send(entry, session.token);
    },

    /**
     * 결과를 모르는 접수를 같은 접수 번호로 물어본다. 엔진에 새 작업을 만들지 않는다.
     * 목록에서 같은 접수 번호를 찾았을 때만 accepted로 확정한다. 찾지 못하면 unknown 그대로다:
     *  - otherScope  접수 당시와 연결 범위가 다르다(엔진에 묻지 않는다)
     *  - notListed   같은 범위의 온전한 목록에 없다 — 받지 않았을 수도, 받은 뒤 정리·삭제됐을 수도 있다
     * 목록 응답이 온전하지 않으면(jobs가 배열이 아니거나 작업 모양이 아닌 줄이 있음) 예외를 던지고 상태를 그대로 둔다.
     */
    async confirm(requestId: string): Promise<{ state: "accepted"; job: EngineJob | null } | { state: "unknown"; reason: "otherScope" | "notListed" }> {
      const entry = readLedgerStrict().find((s) => s.requestId === requestId);
      if (!entry) throw new EngineError("invalid", "접수 기록이 없습니다.");
      if (busy.has(requestId)) throw new EngineError("invalid", "이 접수는 지금 처리하는 중입니다.");
      const link = readLink();
      if (!link || entry.link !== link) {
        await patch(requestId, { state: "unknown" }, ["pending"]);
        return { state: "unknown", reason: "otherScope" };
      }
      busy.add(requestId);
      try {
        const data = await requestJson("/queue");
        const rows = Array.isArray(data.jobs) ? data.jobs.map(asJob) : null;
        if (!rows || rows.some((j) => !j)) throw new EngineError("error", "엔진의 작업 목록을 읽지 못했습니다. 접수 상태는 그대로 두었습니다.");
        if (readLink() !== link) return { state: "unknown", reason: "otherScope" };
        const job = (rows as EngineJob[]).find((j) => j.clientRequestId === requestId) ?? null;
        if (job) {
          await patch(requestId, { state: "accepted", jobId: job.id, error: undefined, errorKind: undefined });
          return { state: "accepted", job };
        }
        // 이미 받은 것으로 적힌 접수는 목록에 없다고 되돌리지 않는다(끝난 작업을 지웠거나 정리됐을 수 있다).
        if (readLedger().find((s) => s.requestId === requestId)?.state === "accepted") return { state: "accepted", job: null };
        // 보내는 중에 멈춘 기록(pending)만 unknown으로 정리한다. 거절이 확실한 기록(rejected)은 그대로 둔다.
        await patch(requestId, { state: "unknown" }, ["pending"]);
        return { state: "unknown", reason: "notListed" };
      } finally {
        busy.delete(requestId);
      }
    },

    /**
     * 엔진이 **넣기 전에 거절한 것이 확실하고 다시 해 볼 만한** 접수만 같은 번호·같은 내용으로 다시 보낸다
     * (대기열 가득 참·잠시 뒤·엔진이 닫힘·연결 필요). 결과를 모르는 접수(unknown)는 다시 보내지 않는다 —
     * 엔진이 받았을 수 있고, 받았다면 같은 그림이 두 번 그려질 수 있어 화면이 사용자에게 알리고 새 접수를 고르게 한다.
     * 연결 범위가 바뀐 접수도 다시 보내지 않는다.
     */
    async resend(requestId: string) {
      let entry: Submission | undefined;
      try {
        entry = readLedgerStrict().find((s) => s.requestId === requestId);
      } catch (e) {
        throw unsent(e as EngineError);
      }
      if (!entry) throw unsent(new EngineError("invalid", "접수 기록이 없습니다."));
      if (busy.has(requestId)) throw new EngineError("invalid", "이 접수는 지금 처리하는 중입니다.");
      if (entry.state === "accepted") throw new EngineError("invalid", "이미 접수된 작업입니다.");
      if (entry.state !== "rejected") throw new EngineError("invalid", "엔진이 받았는지 알 수 없는 접수는 다시 보내지 않습니다.");
      // 연결 기록을 한 번만 읽어 범위를 견주고, 그때 읽은 토큰으로 보낸다.
      const session = readSession();
      if (!session || entry.link !== session.link) throw unsent(new EngineError("invalid", "엔진 연결이 바뀌어 이 접수는 다시 보낼 수 없습니다. 새로 접수해 주세요."));
      if (!entry.errorKind || !RETRYABLE.includes(entry.errorKind)) throw new EngineError("invalid", "이 접수는 다시 보낼 수 없습니다. 내용을 고쳐 새로 접수해 주세요.");
      // 보관된 내용을 첫 접수와 같은 기준으로 다시 검사한다. 어긋나면 상태를 바꾸지 않고 엔진에 보내지 않는다(기록은 그대로 보인다).
      const problem = checkStoredEntry(entry);
      if (problem) throw unsent(new EngineError("invalid", `보관된 접수 내용이 올바르지 않아 다시 보낼 수 없습니다. 새로 접수해 주세요. (${problem})`));
      // 잠금을 기다리기 **전에** 「처리 중」 표시를 세운다 — 기다리는 사이 같은 접수의 확인·다시 보내기가 끼어들지 않게.
      busy.add(requestId);
      let ready = false;
      try {
        ready = await patch(requestId, { state: "pending" }, ["rejected"]);
      } finally {
        if (!ready) busy.delete(requestId);
      }
      if (!ready) throw unsent(new EngineError("invalid", "접수 상태가 바뀌었습니다. 다시 확인해 주세요."));
      return send({ ...entry, state: "pending" }, session.token, true);
    },

    /** 이 접수를 resend()로 다시 보낼 수 있는가 */
    canResend(requestId: string): boolean {
      const entry = readLedger().find((s) => s.requestId === requestId);
      return !!entry && !busy.has(requestId) && entry.state === "rejected" && !!entry.errorKind && RETRYABLE.includes(entry.errorKind) && !!readLink() && entry.link === readLink() && checkStoredEntry(entry) === null;
    },

    /** 접수 기록(이 회원 것만) */
    submissions: (): Submission[] => readLedger(),
    /** 접수 기록이 손상됐거나 읽을 수 없는가(화면이 안내를 띄울 때 쓴다). 손상된 동안에는 새 접수·고쳐 쓰기가 모두 거절된다. */
    ledgerBroken(): boolean {
      try {
        readLedgerStrict();
        return false;
      } catch {
        return true;
      }
    },

    /** 이 브라우저에서 접수 기록을 새로 시작할 수 있는가 — 탭 사이 잠금이 있어야 한다 */
    canResetLedger: (): boolean => resetLock !== null,

    /**
     * 사용자가 확인한 경우에만: 손상된 접수 기록을 옆 칸으로 옮기고 빈 기록으로 다시 시작한다. 엔진에는 아무것도 보내지 않는다.
     * 지키는 것:
     *  - 탭 사이 잠금 안에서만 한다. 그런 잠금이 없는 브라우저에서는 하지 않는다(다른 탭이 그사이 쓴 정상 기록을 지울 수 있다).
     *  - **한 번 읽은 원문 하나**를 판정하고, 그 원문을 그대로 보관한다(판정한 것과 옮기는 것이 다르지 않게). 멀쩡하면 아무것도 하지 않는다.
     *  - 보관 칸은 매번 새 이름(fis.submissions.broken.v1:<회원>:<시각>-<번호>) — 앞서 보관한 것을 덮어쓰지 않는다. 원문은 자르지 않는다.
     *  - 보관이 온전히 됐는지 다시 읽어 확인한 뒤에만 비운다. 보관하지 못하면(공간 부족 등) 접수 기록과 앞선 보관본을 그대로 둔다.
     *  - 비우기 직전에 접수 기록을 다시 읽어, 판정한 원문과 달라졌으면 비우지 않는다.
     */
    async setAsideBrokenLedger(ack: boolean): Promise<boolean> {
      if (ack !== true) throw new EngineError("invalid", "접수 기록을 새로 시작하려면 확인이 필요합니다.");
      if (!resetLock) throw new EngineError("invalid", "이 브라우저는 여러 탭이 동시에 기록을 고치는 것을 막을 수 없어, 접수 기록을 새로 시작하지 않습니다. 최신 크롬·엣지·웨일에서 열어 주세요.");
      const readFail = () => new EngineError("storage", "브라우저 저장소를 읽지 못해 접수 기록을 새로 시작하지 못했습니다. 잠시 뒤 다시 시도해 주세요.");
      return resetLock(ledgerLockName, async () => {
        let raw: string | null;
        try {
          raw = storage.getItem(ledgerKey); // 한 번만 읽는다 — 아래의 판정·보관·비교는 모두 이 값으로 한다
        } catch {
          throw readFail();
        }
        if (parseLedgerRaw(raw) !== null) return false; // 멀쩡하다(또는 비어 있다)
        const snapshot = String(raw);
        const key = asideKey(`${now()}-${uuid().slice(0, 8)}`);
        const want = JSON.stringify({ at: now(), raw: snapshot });
        let free = false; // 이 이름이 비어 있는 것을 확인했는가(확인한 뒤에만 그 칸을 치울 수 있다)
        try {
          if (storage.getItem(key) !== null) throw new Error("taken"); // 같은 이름이 이미 있으면 덮어쓰지 않는다
          free = true;
          storage.setItem(key, want);
          if (storage.getItem(key) !== want) throw new Error("partial"); // 적으려던 값 그대로 들어갔는지 통째로 견준다
        } catch {
          // 온전히 보관하지 못했다 — 접수 기록과 앞선 보관본은 그대로다. 방금 만든 반쪽 보관만 치운다.
          if (free) {
            try {
              const left = storage.getItem(key);
              if (left !== null && left !== want) storage.removeItem(key);
            } catch {
              // 치우지 못해도 접수 기록에는 영향이 없다
            }
          }
          throw new EngineError("storage", "손상된 기록을 따로 보관하지 못해 접수 기록을 새로 시작하지 않았습니다. 브라우저 저장 공간을 확인해 주세요.");
        }
        let current: string | null;
        try {
          current = storage.getItem(ledgerKey);
        } catch {
          throw readFail();
        }
        if (current !== raw) throw new EngineError("storage", "그사이 접수 기록이 바뀌어 새로 시작하지 않았습니다. 「다시 읽기」로 상태를 확인해 주세요.");
        try {
          storage.setItem(ledgerKey, "[]");
        } catch {
          throw new EngineError("storage", "브라우저에 적지 못해 접수 기록을 새로 시작하지 못했습니다. 접수 기록은 그대로입니다.");
        }
        return true;
      });
    },

    /** 지금 연결 범위의 표시(연결돼 있지 않으면 null). 다시 연결해 범위를 이어받는 동안 같은 값이다 */
    scopeId: (): string | null => readLink(),

    /** 지금 연결 범위에서 확인·다시 보내기를 할 수 있는 접수인가(범위가 바뀐 과거 접수는 false) */
    inCurrentScope(requestId: string): boolean {
      const link = readLink();
      return !!link && readLedger().some((s) => s.requestId === requestId && s.link === link);
    },

    /**
     * 접수 기록에서 지우기. 보내는 중(pending)인 접수는 지우지 않는다.
     * 결과를 모르는 접수(unknown)는 force일 때만 지운다 — 화면이 「엔진이 이미 그렸을 수 있음」을 알린 뒤 사용자가 고른 경우.
     * 범위가 바뀌어 더는 확인할 수 없는 과거 접수는 그냥 지울 수 있다.
     */
    async forget(requestId: string, opts: { force?: boolean } = {}): Promise<boolean> {
      if (busy.has(requestId)) return false;
      const link = readLink();
      return mutate((list) => {
        const entry = list.find((s) => s.requestId === requestId);
        if (!entry) return { value: false };
        const sameScope = entry.link === link;
        if (entry.state === "pending" && sameScope) return { value: false };
        if (entry.state === "unknown" && sameScope && !opts.force) return { value: false };
        return { list: list.filter((s) => s.requestId !== requestId), value: true };
      });
    },

    /**
     * 접수 기록이 사라진 접수를 되찾는다(묶음에 「보내려 함」 표시만 남은 장). 엔진에 새 작업을 만들지 않는다.
     * **같은 접수 번호**의 작업이 **그 접수를 보낸 연결 범위**의 목록에 있을 때만 접수됨으로 기록한다.
     *  - otherScope 지금 연결이 그 범위가 아니다(엔진에 묻지 않는다)
     *  - notListed  그 범위의 온전한 목록에 없다 — 받지 않았을 수도, 받은 뒤 정리·삭제됐을 수도 있다
     */
    async recover(requestId: string, input: SubmitInput, opts: { expectLink: string; tag?: string }): Promise<{ state: "accepted"; job: EngineJob } | { state: "unknown"; reason: "otherScope" | "notListed" }> {
      if (typeof requestId !== "string" || !REQUEST_ID.test(requestId)) throw new EngineError("invalid", "접수 번호가 올바르지 않습니다.");
      const problem = checkArtInput(input);
      if (problem) throw new EngineError("invalid", problem);
      const session = readSession();
      if (!session || session.link !== opts.expectLink) return { state: "unknown", reason: "otherScope" };
      const data = await requestJson("/queue", { token: session.token }); // 견준 그 연결의 토큰으로 묻는다
      const rows = Array.isArray(data.jobs) ? data.jobs.map(asJob) : null;
      if (!rows || rows.some((j) => !j)) throw new EngineError("error", "엔진의 작업 목록을 읽지 못했습니다. 접수 상태는 그대로 두었습니다.");
      const job = (rows as EngineJob[]).find((j) => j.clientRequestId === requestId) ?? null;
      if (!job) return { state: "unknown", reason: "notListed" };
      const task: ArtTask = { prompt: input.prompt.trim() };
      if (input.variantId !== undefined) task.variantId = input.variantId;
      if (input.installedOnly === true) task.installedOnly = true;
      if (input.width !== undefined) (task.width = input.width), (task.height = input.height);
      if (input.seed !== undefined) task.seed = input.seed;
      // 접수됨이라고 답하는 것은 접수 기록에 실제로 적었을 때뿐이다. 적지 못하면(저장 실패) 예외, 다른 범위의 같은 번호가 있으면 그 기록을 건드리지 않고 미확정으로 답한다.
      const saved = await mutate((list) => {
        const i = list.findIndex((s) => s.requestId === requestId);
        if (i >= 0) {
          // 이미 기록이 있으면 같은 범위의 기록일 때만 작업 번호를 채운다
          if (list[i].link !== session.link) return { value: false };
          list[i] = { ...list[i], state: "accepted", jobId: job.id, error: undefined, errorKind: undefined };
          return { list, value: true };
        }
        const entry: Submission = { requestId, trackId: uuid(), link: session.link, title: input.title.trim(), task, state: "accepted", jobId: job.id, at: now() };
        if (typeof opts.tag === "string" && opts.tag) entry.tag = opts.tag.slice(0, 120);
        return { list: [...list, entry], value: true };
      });
      if (!saved) return { state: "unknown", reason: "otherScope" };
      return { state: "accepted", job };
    },

    async cancel(jobId: string): Promise<void> {
      if (!JOB_ID.test(jobId)) throw new EngineError("invalid", "작업 번호가 올바르지 않습니다.");
      await requestJson(`/queue/${jobId}/cancel`, { method: "POST" });
    },

    /** 끝난 작업을 엔진 목록에서 지운다 */
    async dismiss(jobId: string): Promise<void> {
      if (!JOB_ID.test(jobId)) throw new EngineError("invalid", "작업 번호가 올바르지 않습니다.");
      await requestJson(`/queue/${jobId}`, { method: "DELETE" });
    },

    /** 그린 PNG. 자기 범위의 끝난 작업만 */
    async fetchArt(jobId: string): Promise<Blob> {
      if (!JOB_ID.test(jobId)) throw new EngineError("invalid", "작업 번호가 올바르지 않습니다.");
      const e0 = epoch;
      const res = await request(`/image-art/${jobId}`, { timeoutMs: 60_000 });
      if (!/^image\/png\b/i.test(res.headers.get("content-type") ?? "")) throw new EngineError("error", "그림 파일이 아닌 응답을 받았습니다.");
      const buf = await res.arrayBuffer();
      alive(e0);
      return new Blob([buf], { type: "image/png" });
    },
  };
}

export type EngineClient = ReturnType<typeof createEngineClient>;
