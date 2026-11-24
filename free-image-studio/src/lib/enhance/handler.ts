// AI 프롬프트 생성기 서버 처리 — 한글→영문 변환(src/lib/convert/handler.ts)과 같은 순서·같은 안전장치:
// 이용 권한 → 출처(정확한 origin) → 본문 크기 → JSON → 동의 표시 → 요청 검사 → 회원 본인 키 → 모델 호출 **한 번**(재시도 0) → 응답 검사.
// 아이디어·결과를 저장하거나 기록(log)에 남기지 않는다. 키는 서버에서만 읽고 응답에 넣지 않는다.
import { callModel } from "../convert/llm.ts";
import { ConvertError } from "../convert/protocol.ts";
import { CONVERT_MODELS, findConvertModel, missingKeyMessage, type ConvertProvider } from "../convert/models.ts";
import { readLimitedText, sameOrigin } from "../convert/handler.ts";
import { ENHANCE_PROVIDER, buildEnhanceMessages, parseEnhanceResponse, validateEnhance } from "./protocol.ts";

const MAX_BODY_BYTES = 8_000;
type Reply = { status: number; body: Record<string, unknown> };
const fail = (error: string, status: number, code: string): Reply => ({ status, body: { error, code } });

export type EnhanceDeps = {
  checkAccess: () => Promise<{ allowed: true; userId: string } | { allowed: false; error: string; status: number }>;
  /** 그 회원이 등록한 그 플랫폼의 본인 키(없으면 null). 다른 회원·운영자 키를 돌려주면 안 된다 */
  getKey: (userId: string, provider: ConvertProvider) => Promise<string | null>;
  fetcher?: typeof fetch;
  now?: () => Date;
};

export async function handleEnhancePost(request: Request, deps: EnhanceDeps): Promise<Reply> {
  const access = await deps.checkAccess();
  if (!access.allowed) return fail(access.error, access.status, "access");
  if (!sameOrigin(request.headers.get("origin"), request.url)) {
    await request.body?.cancel().catch(() => {});
    return fail("이 프로그램 화면에서 다시 요청해 주세요.", 403, "origin");
  }
  const read = await readLimitedText(request, MAX_BODY_BYTES);
  if ("problem" in read) return read.problem === "tooLarge" ? fail("요청이 너무 큽니다.", 413, "invalid") : fail("요청 내용을 읽지 못했습니다.", 400, "invalid");
  let body: unknown;
  try {
    body = JSON.parse(read.text);
  } catch {
    return fail("요청 내용을 읽지 못했습니다.", 400, "invalid");
  }
  if (!body || typeof body !== "object" || Array.isArray(body) || (body as Record<string, unknown>).consent !== true)
    return fail("유료 호출 안내에 동의한 뒤 만들 수 있습니다.", 400, "needConsent");
  try {
    const req = validateEnhance(body); // 여기서 실패하면 키도 읽지 않는다
    const model = findConvertModel(req.model)!;
    const key = await deps.getKey(access.userId, model.provider);
    if (typeof key !== "string" || !key.trim()) throw new ConvertError("needKey", missingKeyMessage(model.provider), 400);
    const { system, user } = buildEnhanceMessages(req, (deps.now?.() ?? new Date()).getFullYear());
    const text = await callModel({ model, key: key.trim(), system, user, signal: request.signal, fetcher: deps.fetcher }); // 한 번만
    return { status: 200, body: { model: model.id, ...parseEnhanceResponse(text) } };
  } catch (e) {
    if (e instanceof ConvertError) return fail(e.message, e.status, e.code);
    return fail("프롬프트를 만들지 못했습니다. 잠시 뒤 직접 다시 시도해 주세요.", 500, "error");
  }
}

/**
 * 생성기를 펼칠 때 보는 상태 — 로그인한 회원의 **Claude 키 등록 여부만**(값은 주지 않는다)과 고를 수 있는 Claude 모델.
 * 다른 플랫폼 키는 조회하지 않는다(MacMini 검수 msg_8814cc070b25: /api/convert GET은 3사 키를 읽으므로 생성기에서 쓰지 않음).
 */
export async function handleEnhanceStatus(deps: {
  checkAccess: EnhanceDeps["checkAccess"];
  hasClaudeKey: (userId: string) => Promise<boolean>;
}): Promise<Reply> {
  const access = await deps.checkAccess();
  if (!access.allowed) return fail(access.error, access.status, "access");
  try {
    const hasKey = await deps.hasClaudeKey(access.userId);
    const models = CONVERT_MODELS.filter((m) => m.provider === ENHANCE_PROVIDER).map((m) => ({ id: m.id, tier: m.tier, label: m.label }));
    return { status: 200, body: { hasKey, models } };
  } catch {
    return fail("등록된 Claude 키를 확인하지 못했습니다. 잠시 뒤 다시 시도해 주세요.", 500, "error");
  }
}
