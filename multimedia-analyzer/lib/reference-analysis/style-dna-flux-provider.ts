import "server-only";

import { createHash } from "node:crypto";
import sharp from "sharp";
import { styleDnaGeneratedModels, styleDnaGenerationAcceptsReference, type StyleDnaGenerationEstimate, type StyleDnaGenerationFailure,
  type StyleDnaReplicateModel } from "./style-dna-contract";
import {
  readReplicatePrediction, ReplicateBodyLostError, replicateEndpoint, replicateFailureCode, replicateHeaders, replicateImageBytes, replicateReferenceUri,
  replicateRejection, type ReplicateImageMime, type ReplicatePrediction,
} from "./style-dna-replicate";
import { measureStyleDnaImage, styleDnaProviderOriginal } from "./style-dna-provider";
import type { SeedreamCredentials } from "./style-dna-seedream-provider";

// FLUX.2 pro 시험 이미지 서버 어댑터 — Replicate 경유(2026-12-09 주인님 지시: 연동 화면에 Replicate 키 칸, FLUX.2 pro는 Replicate 키).
// 근거: Replicate 공식 black-forest-labs/flux-2-pro 스키마·가격(2026-12-09 열람). 결과 기록의 모델 이름(flux-2-pro)은 그대로다.
// 가격: 실행 1회 $0.015 + 출력 1MP(올림)마다 $0.015 + 입력 1MP(올림)마다 $0.015 — 1024×1024 한 장은 $0.03(BFL·fal 때와 같은 금액).
export const fluxTestModel = "flux-2-pro";
export const fluxEndpoint = replicateEndpoint(styleDnaGeneratedModels[fluxTestModel].modelId);
export const fluxOutput = { width: 1024, height: 1024, size: styleDnaGeneratedModels[fluxTestModel].size } as const;
const syncWaitSeconds = 30;
const pollMs = 1_500;
const megapixel = 1024 ** 2;
const maxImageBytes = 16 * 1024 ** 2;

type Dimensions = { width: number; height: number };
function roundedMegapixels({ width, height }: Dimensions) {
  const pixels = width * height;
  if (!Number.isSafeInteger(width) || !Number.isSafeInteger(height) || width < 1 || height < 1 || !Number.isSafeInteger(pixels)) {
    throw new Error("Invalid FLUX.2 image dimensions");
  }
  return Math.min(4, Math.ceil(pixels / megapixel));
}

// Replicate 모델별 입력·가격(2026-12-09 주인님 지시 「모델별로 가능한 모델 다 구현」, 공식 모델 화면·입력 스키마 12-09 열람).
// 가격은 1MP(올림) 단위: run(실행 1회) + output(출력 1MP당) + reference(참조 1MP당), FLUX 3·3.1·Z-Image는 장당 고정.
// - klein 4B: 출력·입력 1MP당 $0.001 / klein 9B: 출력 1MP당 $0.015, 입력 1천MP당 $2 / dev: 1MP당 $0.012~0.014(높은 값)
// - pro: 실행 $0.015 + 출력·입력 1MP당 $0.015 / flex: 1MP당 $0.06 / max: 실행 $0.04 + 1MP당 $0.03
// - FLUX 3.1: 장당 $0.03부터 / FLUX 3: 1K 장당 $0.041 / Z-Image Turbo: 1MP당 최대 $0.015(실행 방식별, 높은 값)
// - dev·flex·max의 참조 이미지 단가는 공식 화면에 따로 없어 출력 단가와 같게 잡았다(보수적 예상가). 실제 청구는 공급자 정산 뒤 확정.
// 입력 칸 이름은 모델마다 다르다(klein·FLUX 3·3.1은 images, dev·pro·flex·max는 input_images, Z-Image는 참조 없음).
// 출력 형식 칸이 없는 모델도 있어 결과는 PNG·JPEG·WebP 중 하나를 받은 그대로 보관한다.
type Price = { priceTable: string; run: number; output: number; reference: number; flat?: boolean };
type ReplicateSpec = { price: Price; input: (prompt: string, reference?: string) => Record<string, unknown> };
const bfl = (prompt: string, field: "images" | "input_images", extra: Record<string, unknown>, reference?: string) =>
  ({ prompt, aspect_ratio: "1:1", ...extra, ...(reference && { [field]: [reference] }) });
const pro = { resolution: "1 MP", output_format: "png", safety_tolerance: 2 };
const replicateSpecs: Record<StyleDnaReplicateModel, ReplicateSpec> = {
  "flux-2-pro": { price: { priceTable: "replicate-flux2-pro-2026-12-09", run: 15_000, output: 15_000, reference: 15_000 },
    input: (prompt, reference) => bfl(prompt, "input_images", pro, reference) },
  "flux-2-klein-4b": { price: { priceTable: "replicate-flux2-klein-4b-2026-12-09", run: 0, output: 1_000, reference: 1_000 },
    input: (prompt, reference) => bfl(prompt, "images", { output_megapixels: "1", output_format: "png" }, reference) },
  "flux-2-klein-9b": { price: { priceTable: "replicate-flux2-klein-9b-2026-12-09", run: 0, output: 15_000, reference: 2_000 },
    input: (prompt, reference) => bfl(prompt, "images", { output_megapixels: "1", output_format: "png" }, reference) },
  "flux-2-dev": { price: { priceTable: "replicate-flux2-dev-2026-12-09", run: 0, output: 14_000, reference: 14_000 },
    input: (prompt, reference) => bfl(prompt, "input_images", { output_format: "png" }, reference) },
  "flux-2-flex": { price: { priceTable: "replicate-flux2-flex-2026-12-09", run: 0, output: 60_000, reference: 60_000 },
    input: (prompt, reference) => bfl(prompt, "input_images", pro, reference) },
  "flux-2-max": { price: { priceTable: "replicate-flux2-max-2026-12-09", run: 40_000, output: 30_000, reference: 30_000 },
    input: (prompt, reference) => bfl(prompt, "input_images", pro, reference) },
  "flux-3-image": { price: { priceTable: "replicate-flux3-image-2026-12-09", run: 41_000, output: 0, reference: 0, flat: true },
    input: (prompt, reference) => bfl(prompt, "images", { resolution: "1k", safety_tolerance: 2 }, reference) },
  "flux-3.1-image": { price: { priceTable: "replicate-flux3.1-image-2026-12-09", run: 30_000, output: 0, reference: 0, flat: true },
    input: (prompt, reference) => bfl(prompt, "images", { resolution: "1k" }, reference) },
  "z-image-turbo-replicate": { price: { priceTable: "replicate-z-image-turbo-2026-12-09", run: 15_000, output: 0, reference: 0, flat: true },
    input: prompt => ({ prompt, width: fluxOutput.width, height: fluxOutput.height, num_inference_steps: 8, output_format: "png" }) },
  // 2026-12-19 열람 단가: Grok 2는 medium·1k 장당 $0.06 + 참조 1MP당 $0.01, Grok은 장당 $0.02, Ideogram v4 Turbo $0.03·Quality $0.10, Recraft v4.1 $0.04.
  // 참조 이미지는 Grok만 받고(image, 한 장) 이때 비율은 참조를 따른다. Ideogram은 2K 크기만 있다.
  "grok-imagine-image-2": { price: { priceTable: "replicate-grok-imagine-image-2-2026-12-19", run: 60_000, output: 0, reference: 10_000 },
    input: (prompt, reference) => ({ prompt, aspect_ratio: "1:1", resolution: "1k", quality: "medium", ...(reference && { image: reference }) }) },
  "grok-imagine-image": { price: { priceTable: "replicate-grok-imagine-image-2026-12-19", run: 20_000, output: 0, reference: 0, flat: true },
    input: (prompt, reference) => ({ prompt, aspect_ratio: "1:1", ...(reference && { image: reference }) }) },
  "ideogram-v4-turbo": { price: { priceTable: "replicate-ideogram-v4-turbo-2026-12-19", run: 30_000, output: 0, reference: 0, flat: true },
    input: prompt => ({ prompt, resolution: "2048x2048" }) },
  "ideogram-v4-quality": { price: { priceTable: "replicate-ideogram-v4-quality-2026-12-19", run: 100_000, output: 0, reference: 0, flat: true },
    input: prompt => ({ prompt, resolution: "2048x2048" }) },
  "recraft-v4.1": { price: { priceTable: "replicate-recraft-v4.1-2026-12-19", run: 40_000, output: 0, reference: 0, flat: true },
    input: prompt => ({ prompt, size: "1024x1024" }) },
};
/** 1MP를 요청한 결과로 받아들일 크기: 전체 0.5~4.2MP, 각 변 4096 이하. */
export const nearOneMegapixel = (width: number, height: number) =>
  width > 0 && height > 0 && width <= 4096 && height <= 4096 && width * height >= megapixel / 2 && width * height <= 4 * megapixel + 200_000;
const anyImageMimes: readonly ReplicateImageMime[] = ["image/png", "image/jpeg", "image/webp"];
const sharpMimes: Record<string, ReplicateImageMime> = { png: "image/png", jpeg: "image/jpeg", webp: "image/webp" };

/** Replicate 모델별 예상가(정수 USD micros). 참조가 없으면 referenceMicros는 0이다. */
export function replicateEstimate(model: StyleDnaReplicateModel, reference?: Dimensions, output: Dimensions = fluxOutput): StyleDnaGenerationEstimate {
  const price = replicateSpecs[model].price;
  const outputMicros = price.run + (price.flat ? 0 : price.output * roundedMegapixels(output));
  const referenceMicros = reference && !price.flat ? price.reference * roundedMegapixels(reference) : 0;
  return { priceTable: price.priceTable, currency: "USD", unit: "micros", referenceCount: reference ? 1 : 0, outputMicros, referenceMicros,
    totalMicros: outputMicros + referenceMicros };
}
/** FLUX.2 pro 견적(기존 이름 유지). 1024×1024 한 장은 $0.03, 참조 1MP마다 $0.015. */
export const fluxEstimate = (reference?: Dimensions, output: Dimensions = fluxOutput) => replicateEstimate(fluxTestModel, reference, output);

export async function fluxReferenceDimensions(reference: Buffer): Promise<Dimensions> {
  const { width, height, format } = await sharp(reference, { limitInputPixels: 16 * megapixel }).metadata();
  if (!width || !height || format !== "webp") throw new Error("Invalid normalized reference");
  return { width, height };
}

export class FluxGenerationError extends Error {
  constructor(readonly code: StyleDnaGenerationFailure, readonly keepPending: boolean) { super(code); }
}

export function createFluxAdapter(send: typeof fetch, options: { deadlineMs?: number } = {}) {
  const deadlineMs = Math.min(40_000, Math.max(1, options.deadlineMs ?? 40_000));
  return { async generate({ apiKey, prompt, reference, outerSignal, model = fluxTestModel }: {
    apiKey: string; prompt: string; reference?: Buffer; outerSignal?: AbortSignal; model?: StyleDnaReplicateModel;
  }) {
    if (outerSignal?.aborted || !/^[\x21-\x7e]{1,1024}$/.test(apiKey) || (reference && reference.length > maxImageBytes)
      || (reference && !styleDnaGenerationAcceptsReference(model))) {
      throw new FluxGenerationError("generation_not_sent", false);
    }
    const timeout = AbortSignal.timeout(deadlineMs);
    // 보낸 뒤에는 브라우저 연결이 끊겨도(outer) 멈추지 않는다: 공급자가 받은 유료 결과를 끝까지 받아 저장한다(2026-12-10, 결과 유실 사례). 보내기 전 끊김은 위에서 거절.
    const signal = timeout;
    let received = false;
    let prediction: ReplicatePrediction | undefined;
    try {
      const response = await send(replicateEndpoint(styleDnaGeneratedModels[model].modelId), {
        signal, cache: "no-store", credentials: "omit", redirect: "error", method: "POST", headers: replicateHeaders(apiKey, syncWaitSeconds),
        body: JSON.stringify({ input: replicateSpecs[model].input(prompt, reference && replicateReferenceUri(reference)) }),
      });
      if (!response.ok) {
        // 5xx는 공급자 안에서 생성됐는지 알 수 없다(자동 재시도 금지, 예약 유지).
        if (response.status >= 500) {
          void response.body?.cancel().catch(() => {});
          throw new FluxGenerationError("generation_submission_unknown", true);
        }
        throw new FluxGenerationError(await replicateRejection(response, signal), false);
      }
      received = true;
      // 받은 뒤 본문이 끊기거나 시간이 다 되면 생성·과금됐을 수 있다: 결과 유실(예약 유지, 자동 재시도 없음).
      prediction = await readReplicatePrediction(response, signal);
      // 기다림(Prefer: wait) 안에 끝나지 않았으면 같은 예측의 상태 주소만 다시 읽는다(새 예측을 만들지 않는다).
      while (prediction.status === "starting" || prediction.status === "processing") {
        if (!prediction.get) throw new FluxGenerationError("invalid_model_response", true);
        await new Promise<void>((resolve, reject) => {
          const timer = setTimeout(resolve, pollMs);
          signal.addEventListener("abort", () => { clearTimeout(timer); reject(signal.reason); }, { once: true });
        });
        const poll = await send(prediction.get, { signal, cache: "no-store", credentials: "omit", redirect: "error", method: "GET",
          headers: replicateHeaders(apiKey) });
        if (!poll.ok) {
          void poll.body?.cancel().catch(() => {});
          if (poll.status >= 500 || poll.status === 429) continue;
          throw new FluxGenerationError("generation_result_lost", true);
        }
        prediction = await readReplicatePrediction(poll, signal);
      }
      if (prediction.status !== "succeeded") throw new FluxGenerationError(replicateFailureCode(prediction), false);
      const bytes = await replicateImageBytes(prediction.output, maxImageBytes, send, signal, anyImageMimes);
      // 결과는 PNG·JPEG·WebP 한 장, 전체 0.5~4.2MP(1MP를 요청)면 받은 그대로 보관한다(모델마다 1MP 근처 크기가 조금 다를 수 있다).
      const { width = 0, height = 0, pages, format } = await sharp(bytes, { limitInputPixels: 4096 * 4096 }).metadata();
      const mime = sharpMimes[format ?? ""];
      if (!mime || !nearOneMegapixel(width, height) || (pages ?? 1) !== 1) {
        throw new FluxGenerationError("invalid_model_response", true);
      }
      const image = await measureStyleDnaImage(bytes, mime, fluxOutput.width);
      const source = await styleDnaProviderOriginal(bytes, mime);
      signal.throwIfAborted();
      return { image, source, png: { sha256: createHash("sha256").update(bytes).digest("hex"), width, height, byteLength: bytes.length },
        usage: { generatedImages: 1 } };
    } catch (error) {
      // 시간이 다 돼 멈춘 예측은 남은 과금을 줄이려고 취소만 한 번 요청한다(결과는 기다리지 않는다).
      const pending = prediction?.status === "starting" || prediction?.status === "processing";
      if (pending && prediction?.cancel && !outerSignal?.aborted) {
        void send(prediction.cancel, { signal: AbortSignal.timeout(3_000), cache: "no-store", credentials: "omit", redirect: "error",
          method: "POST", headers: replicateHeaders(apiKey) }).then(r => r.body?.cancel(), () => undefined).catch(() => undefined);
      }
      if (error instanceof FluxGenerationError) throw error;
      throw new FluxGenerationError(received
        ? signal.aborted || error instanceof ReplicateBodyLostError ? "generation_result_lost" : "invalid_model_response"
        : "generation_submission_unknown", true);
    }
  } };
}

export type FluxGenerator = { credentials: SeedreamCredentials; adapter: ReturnType<typeof createFluxAdapter> };
