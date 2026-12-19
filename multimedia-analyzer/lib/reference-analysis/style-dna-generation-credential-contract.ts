import { z } from "zod";
import { styleDnaGeneratedModels, styleDnaUsageGeneratedModels } from "./style-dna-contract";

// 이미지 분석기 결과 테스트의 생성 공급자 키(분석 엔진 키와 따로 저장·버전 관리).
// 모델 ID·크기·가격표는 코드 계약(styleDnaGeneratedModels)에 고정이라 키 행에는 키와 버전만 둔다.
export const styleDnaGenerationCredentialPath = "/api/admin/style-dna/generation-credentials";
// byteplus: Seedream 5.5(BytePlus ModelArk), bfl: FLUX.2 pro(Black Forest Labs, x-key 머리글),
// openai: GPT Image 2.6 sunburst(Authorization: Bearer). openai 생성 키는 분석 엔진 openai 키(engine-credentials)와 다른 표·다른 버전이다.
// fal: Seedream 5.5·FLUX.2 pro 공용 fal.ai 키(2026-12-09 주인님 지시, Authorization: Key). byteplus·bfl은 화면에서 뺐고
// 저장된 행을 읽을 수 있게 이름만 남긴다(2026-12-09 운영 DB에는 두 행이 없다).
// replicate: FLUX.2 pro(2026-12-09 주인님 지시, Authorization: Bearer, 키는 r8_ 모양). fal은 그 뒤 Seedream 5.5 전용이다.
// 멀티미디어 분석 자동화(2026-12-18 주인님 「빼」): byteplus·bfl 은 AIMaster 공용 키 표에 없어 목록에서 뺐다.
export const styleDnaGenerationProvider = z.enum(["openai", "fal", "replicate"]);
export type StyleDnaGenerationProvider = z.infer<typeof styleDnaGenerationProvider>;

// BytePlus ModelArk API 키: Authorization: Bearer 머리글에 그대로 실리므로 RFC 6750 b64token 문자만 받는다
// (영문·숫자·-._~+/ 1자 이상, 끝에만 = 패딩). 길이는 제품 한도 16~256자. UUID형·새 ark 형식·패딩 키를 받고,
// 공백(앞뒤·개행 포함)·제어 문자·비ASCII·쉼표·중간 패딩·한도 초과는 거절한다. 다듬거나 잘라서 받지 않는다(화면·서버 공통).
// BFL 키도 같은 규칙을 쓴다. 공식 문서(docs.bfl.ml/account_management/organizations_projects)는 "bfl_<random-string>" 형식만
// 밝히고 길이·글자 종류는 밝히지 않는다. bfl_ 접두와 영숫자·밑줄은 이 규칙 안이므로 공급자별 규칙을 추측해 만들지 않는다
// (접두를 강제하지 않는다: 접두 없는 예전 키를 막을 근거가 없다). 키가 틀리면 첫 생성에서 provider_rejected로 드러난다.
// OpenAI 키도 같은 규칙이다(Bearer 머리글에 그대로 실리는 b64token). sk- 같은 접두는 강제하지 않는다.
export const styleDnaGenerationKeyLimits = { min: 16, max: 256 } as const;
export const styleDnaGenerationKey = z.string().min(styleDnaGenerationKeyLimits.min).max(styleDnaGenerationKeyLimits.max)
  .regex(/^[A-Za-z0-9._~+/-]+(?::[A-Za-z0-9._~+/-]+)?=*$/);
// fal 키는 "아이디:비밀값" 모양이라 가운데 쌍점 한 개만 더 받는다(Key 머리글에 그대로 실림). 다른 공급자 키에는 쌍점이 없다.
// 키에 쓸 수 있는 글자만으로 된 문자열인지(붙여 넣는 원문 검사용, 길이·패딩 위치는 보지 않는다).
export const styleDnaGenerationKeyCharacters = (value: string) => /^[A-Za-z0-9._~+/=:-]*$/.test(value);
export const acceptsStyleDnaGenerationKey = (value: string) => styleDnaGenerationKey.safeParse(value).success;

// 형식 검사를 분리한다: 모양이 틀리면 400 invalid_input, 키 글자만 틀리면 422 invalid_key(화면 안내와 같은 구분).
export const styleDnaGenerationCredentialWrite = z.strictObject({
  provider: styleDnaGenerationProvider,
  expectedVersion: z.int().min(0).max(2_147_483_646),
  apiKey: z.string().max(4096),
});
export type StyleDnaGenerationCredentialWrite = z.infer<typeof styleDnaGenerationCredentialWrite>;

export type StyleDnaGenerationCredentialMetadata =
  | { configured: true; version: number; updatedAt: string }
  | { configured: false; version: 0; updatedAt: null };
export const unconfiguredGenerationCredential: StyleDnaGenerationCredentialMetadata = { configured: false, version: 0, updatedAt: null };

// 카드별 기본 생성 모델(2026-12-10 주인님 지시 「기본 생성 모델 선택·변경·저장」, AIMaster docs/PLAN_20261211_DREAM_GENERATION_DEFAULT_MODEL.md).
// 키 등록(위)과 다른 경로다: 기존 GET·PUT 응답 모양과 키 version 은 그대로 둔다. 저장 칸은 키 표의 default_model(0009)이고 NULL = 아래 코드 기본값.
// 공급자와 모델의 짝은 이 파일 한 곳에서만 정한다(모델 목록은 style-dna-contract 의 두 생성 모델 목록에서 나온다 — DB 제약에 목록을 다시 적지 않는다).
export const styleDnaGenerationDefaultPath = "/api/admin/style-dna/generation-defaults";
export const styleDnaGenerationDefaultProviders = ["fal", "replicate", "openai"] as const;
export type StyleDnaGenerationDefaultProvider = typeof styleDnaGenerationDefaultProviders[number];
// 저장값이 없을 때의 기본 = 2026-12-11 이전 카드가 보여 주던 대표 모델(기존 회원 화면이 바뀌지 않게).
export const styleDnaGenerationCodeDefaults = { fal: "seedream-5.5", replicate: "flux-2-pro", openai: "gpt-image-2.6" } as const satisfies
  Record<StyleDnaGenerationDefaultProvider, keyof typeof styleDnaGeneratedModels | keyof typeof styleDnaUsageGeneratedModels>;
const generationModelEntries = Object.entries({ ...styleDnaGeneratedModels, ...styleDnaUsageGeneratedModels }) as
  [string, { label: string; vendor: string; provider: string }][];
/** 이 공급자 카드에서 고를 수 있는 모델(코드 목록 순서 그대로). */
export const styleDnaGenerationProviderModels = (provider: StyleDnaGenerationDefaultProvider) =>
  generationModelEntries.filter(([, info]) => info.provider === provider).map(([id, info]) => ({ id, label: info.label, vendor: info.vendor }));
export const isStyleDnaGenerationProviderModel = (provider: StyleDnaGenerationDefaultProvider, model: string) =>
  generationModelEntries.some(([id, info]) => id === model && info.provider === provider);
/** 저장값 → 실제로 쓸 기본 모델. 저장값이 없거나, 목록에서 빠졌거나, 다른 공급자 모델이면 코드 기본값. */
export const resolveStyleDnaGenerationDefault = (provider: StyleDnaGenerationDefaultProvider, saved: string | null | undefined): string =>
  saved && isStyleDnaGenerationProviderModel(provider, saved) ? saved : styleDnaGenerationCodeDefaults[provider];
// expectedModel: 화면이 지금 보고 있는 기본 모델. 서버 값과 다르면 409 stale(다른 창에서 먼저 바꾼 경우).
export const styleDnaGenerationDefaultWrite = z.strictObject({
  provider: z.enum(styleDnaGenerationDefaultProviders),
  model: z.string().min(1).max(64),
  expectedModel: z.string().min(1).max(64),
});
export type StyleDnaGenerationDefaultWrite = z.infer<typeof styleDnaGenerationDefaultWrite>;
