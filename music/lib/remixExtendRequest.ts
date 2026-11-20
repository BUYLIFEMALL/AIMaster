// 리믹스 자동 연장 요청 어댑터 W4(2026-11-20 Master msg_3a5fdb8b53b1) — 미연결. 공용 호출 경로(lib/ai/suno.ts requestSunoExtend)를 부르지 않고,
// 같은 요청 본문을 만들어 주입받은 fetch로 1번만 보낸 뒤 응답 원본을 accepted / rejected / uncertain 셋으로만 돌려준다(판정 뒤 remixSaveFlow의 normalizeExtendResponse가 다시 정규화).
// - 인자: 지금 lib/remixSync.ts maybeAutoExtendRemix가 requestSunoExtend에 넘기는 값과 같게(buildRemixExtendInput) — 서버 시험이 공용 함수의 실제 본문과 대조.
// - 자동 재시도 0(시간 초과·불확실·확정 거절 모두 1번만). 로그 없음 — 결과에는 키·토큰·가사·응답 원문을 담지 않고 숫자 코드만.
// 런타임에 다른 모듈을 불러오지 않는다(server-only 파일과 분리, 시험에서 바로 불러오기 위해).
import type { ExtendPlan } from "./remixSaveFlow";

// lib/ai/suno.ts와 같은 값(서버 시험이 대조)
export const SUNO_BASE = "https://api.sunoapi.org";
export const SUNO_CALLBACK_ORIGIN = "https://music-automation.buylife.xyz";
export const DEFAULT_SUNO_MODEL = "V6";
export const EXTEND_TIMEOUT_MS = 20_000;

/**
 * 확정 거절로 보는 응답 코드 — sunoapi.org 문서의 요청 응답 코드 중 「작업을 만들기 전에 받지 않음」(docs/SUNOAPI_REFERENCE.md 59줄):
 * 400 파라미터 · 401 인증 · 405 호출 한도 · 413 너무 김 · 429 크레딧 부족(문서끼리 호출 한도로도 표기 — 어느 쪽이든 받지 않음) · 430 빈도 과다 · 455 점검.
 * **HTTP 상태만으로는 거절로 보지 않는다**(2026-11-20 Master msg_8695a1a70384 — 프록시·게이트웨이도 같은 숫자를 보낼 수 있음).
 * 본문이 문서의 응답 형식(docs/SUNOAPI_REFERENCE.md 8줄 `{ code, msg, data }`)을 따르고 — 정수 code가 이 목록·msg 문자열·data 없음(null/없음) —
 * HTTP가 2xx이거나 HTTP 상태와 본문 code가 같을 때만 확정 거절. 그 밖(본문 없음·형식 다름·code 불일치·목록 밖)은 불확실.
 * 실제 제공자 응답은 미검증(문서 근거만).
 */
export const EXTEND_REJECT_CODES: ReadonlySet<number> = new Set([400, 401, 405, 413, 429, 430, 455]);

export interface RemixForExtend {
  source_title: string | null;
  style_description: string | null;
  vocal_gender: string | null;
  suno_model: string;
  instrumental: boolean;
  lang: string;
}

/** lib/remixSync.ts buildExtendContinuationPrompt와 같은 문구(시험이 소스 문구를 대조) */
export function buildExtendContinuationPrompt(lang: string, vocalGender: string | null): string {
  const base = `Continue this remix naturally into a new section that fits the same style and mood as before, written in ${lang}.`;
  if (vocalGender === "혼성") {
    return `${base} Keep alternating between male and female vocals as a duet.`;
  }
  return base;
}

function toSunoVocalGender(gender: string | null): "m" | "f" | undefined {
  if (gender === "남성") return "m";
  if (gender === "여성") return "f";
  return undefined;
}

/** requestSunoExtend 입력과 같은 모양 */
export interface ExtendInput {
  audioId: string;
  continueAt: number;
  title: string;
  styleDescription: string;
  excludeStyles?: string;
  instrumental: boolean;
  prompt?: string;
  sourceTaskId?: string;
  vocalGender?: "m" | "f";
  model?: string;
}

/** 지금 maybeAutoExtendRemix가 넘기는 값과 같게(원곡 task·제외 스타일은 지금도 안 보냄) */
export function buildRemixExtendInput(remix: RemixForExtend, plan: ExtendPlan): ExtendInput {
  return {
    audioId: plan.audioId,
    continueAt: plan.continueAt,
    title: `${remix.source_title ?? "리믹스"} Remix`,
    styleDescription: remix.style_description ?? "",
    instrumental: remix.instrumental,
    prompt: remix.instrumental ? undefined : buildExtendContinuationPrompt(remix.lang, remix.vocal_gender),
    vocalGender: toSunoVocalGender(remix.vocal_gender),
    model: remix.suno_model,
  };
}

/** requestSunoExtend가 보내는 JSON 본문과 같은 값(키 순서 포함) */
export function buildExtendBody(input: ExtendInput): Record<string, unknown> {
  return {
    ...(input.model && !input.model.startsWith("V6") ? { defaultParamFlag: true } : {}),
    audioId: input.audioId,
    ...(input.sourceTaskId ? { taskId: input.sourceTaskId } : {}),
    continueAt: input.continueAt,
    style: input.styleDescription.slice(0, 1000),
    title: input.title.slice(0, 100),
    instrumental: input.instrumental,
    ...(input.instrumental || !input.prompt
      ? {}
      : (() => {
          const lyrics = input.prompt
            .split("\n")
            .map((l) => l.trimEnd())
            .join("\n")
            .replace(/\n{3,}/g, "\n\n")
            .trim()
            .slice(0, 5000);
          return { prompt: lyrics, lyrics };
        })()),
    ...(input.excludeStyles ? { negativeTags: input.excludeStyles.slice(0, 1000) } : {}),
    ...(input.vocalGender && !input.instrumental ? { vocalGender: input.vocalGender } : {}),
    model: input.model ?? DEFAULT_SUNO_MODEL,
    callBackUrl: `${SUNO_CALLBACK_ORIGIN}/api/webhooks/suno`,
  };
}

/** 결과 — 원문 없음. httpStatus·bodyCode는 숫자일 때만(진단용) */
export type ExtendRaw =
  | { status: "accepted"; taskId: string; httpStatus: number }
  | { status: "rejected"; httpStatus: number; bodyCode: number | null }
  | { status: "uncertain"; httpStatus: number | null; bodyCode: number | null };

export interface ExtendRequestDeps {
  fetch: (url: string, init: { method: string; headers: Record<string, string>; body: string; signal: AbortSignal }) => Promise<{ ok: boolean; status: number; json: () => Promise<unknown> }>;
  timeoutMs?: number;
  base?: string;
  /** 단조 시계(밀리초). 기본 performance.now — 벽시계 변경에 흔들리지 않음. 시험에서 바꿔 넣는다 */
  now?: () => number;
}

/** 응답(HTTP 상태 + 해석한 본문) → 판정. 순수 함수 */
export function classifyExtendResponse(http: number | null, data: unknown): ExtendRaw {
  if (http === null || !Number.isInteger(http)) return { status: "uncertain", httpStatus: null, bodyCode: null };
  const d = data && typeof data === "object" && !Array.isArray(data) ? (data as Record<string, unknown>) : null;
  const code = d && typeof d.code === "number" && Number.isInteger(d.code) ? d.code : null;
  const is2xx = http >= 200 && http < 300;
  if (is2xx && code === 200) {
    const inner = d && d.data && typeof d.data === "object" && !Array.isArray(d.data) ? (d.data as Record<string, unknown>) : null;
    const taskId = inner?.taskId;
    // 번호 형식 판정은 normalizeExtendResponse가 한 번 더 한다 — 여기서는 문자열일 때만 넘김
    return typeof taskId === "string" ? { status: "accepted", taskId, httpStatus: http } : { status: "uncertain", httpStatus: http, bodyCode: code };
  }
  const envelope = d !== null && code !== null && typeof d.msg === "string" && (d.data === undefined || d.data === null);
  if (envelope && EXTEND_REJECT_CODES.has(code) && (is2xx || http === code)) return { status: "rejected", httpStatus: http, bodyCode: code };
  return { status: "uncertain", httpStatus: http, bodyCode: code };
}

/**
 * 연장 요청 1회. 키가 없으면 보내지 않고 rejected(받지 않음 — 회원 키 필요). 예외·시간 초과·형식 이상은 uncertain. 재시도 없음.
 * 완료 경계: fetch와 본문 읽기 **전체**를 제한 시간과 경주시킨다 — 시간이 먼저 지나면 uncertain으로 끝내고, 대역이나 런타임이 중단 신호를
 * 무시해 그 뒤에 성공 응답이 와도 채택하지 않는다(결과는 처음 정해진 하나뿐).
 * 경과 시간 확인(2026-11-20 Master msg_80de6ad54e84): 타이머 콜백은 이벤트 루프가 막히면 늦게 돌 수 있으므로, fetch 직후와 본문 읽기 직후
 * 응답을 쓰기 전에 단조 시계로 실제 경과를 다시 재서 제한 이상(= 포함)이면 uncertain. 시작 시각은 fetch를 부르기 **전**에 잰다.
 */
export async function requestRemixExtend(body: Record<string, unknown>, apiKey: string, deps: ExtendRequestDeps): Promise<ExtendRaw> {
  if (!apiKey) return { status: "rejected", httpStatus: 0, bodyCode: null };
  const limit = deps.timeoutMs ?? EXTEND_TIMEOUT_MS;
  const now = deps.now ?? (() => performance.now());
  const started = now();
  const expired = () => now() - started >= limit;
  const ctrl = new AbortController();
  const work = (async (): Promise<ExtendRaw> => {
    let res: Awaited<ReturnType<ExtendRequestDeps["fetch"]>>;
    try {
      res = await deps.fetch(`${deps.base ?? SUNO_BASE}/api/v1/generate/extend`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${apiKey}` },
        body: JSON.stringify(body),
        signal: ctrl.signal,
      });
    } catch {
      return { status: "uncertain", httpStatus: null, bodyCode: null };
    }
    if (expired()) return { status: "uncertain", httpStatus: null, bodyCode: null }; // 확인 지점 1: fetch 직후
    const http = typeof res?.status === "number" ? res.status : null;
    if (http === null) return { status: "uncertain", httpStatus: null, bodyCode: null };
    let data: unknown = undefined;
    try {
      data = await res.json();
    } catch {
      // 본문이 없거나 JSON이 아님 — 성공·거절 모두 확정할 수 없음
      return { status: "uncertain", httpStatus: http, bodyCode: null };
    }
    if (expired()) return { status: "uncertain", httpStatus: http, bodyCode: null }; // 확인 지점 2: 본문 읽기 직후, 판정 전
    return classifyExtendResponse(http, data);
  })();
  let timer: ReturnType<typeof setTimeout> | undefined;
  const deadline = new Promise<ExtendRaw>((resolve) => {
    timer = setTimeout(() => {
      ctrl.abort();
      resolve({ status: "uncertain", httpStatus: null, bodyCode: null });
    }, limit);
  });
  // work는 안에서 모든 예외를 잡아 거부되지 않으므로(늦게 끝나도 처리되지 않은 거부 없음 — 시험으로 고정) 결과만 버리면 된다
  try {
    return await Promise.race([work, deadline]);
  } finally {
    clearTimeout(timer);
  }
}
