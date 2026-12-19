import "server-only";
import { createHash } from "node:crypto";
import sharp from "sharp";
import { readBounded } from "./read-bounded-body";
import { falBase, falHeaders, falImageBytes, falReferenceUri, falRejection, type FalImageMime } from "./style-dna-fal";
import { nearOneMegapixel } from "./style-dna-flux-provider";
import { measureStyleDnaImage, styleDnaProviderOriginal, type MeasuredStyleDnaImage, type StyleDnaProviderOriginal } from "./style-dna-provider";
import { styleDnaGeneratedModels, styleDnaGenerationAcceptsReference, type StyleDnaFalModel, type StyleDnaGenerationEstimate,
  type StyleDnaGenerationFailure } from "./style-dna-contract";

// Seedream 5.5 시험 이미지 서버 어댑터 — fal.ai 경유(2026-12-09 주인님 지시로 BytePlus 직접 호출에서 전환).
// 근거: fal 공식 bytedance/seedream/v5.5/text-to-image·/edit 문서와 가격(2026-12-09 열람).
// - 참조 없음: POST https://fal.run/bytedance/seedream/v5.5/text-to-image, 참조 1장: …/edit(image_urls)
// - image_size {width,height}(총 921,600~8,294,400 픽셀), output_format png, watermark false, sync_mode true
// - 이름·모델 ID·크기는 화면과 같이 쓰는 계약(styleDnaGeneratedModels)에서 가져온다. 결과 기록의 모델 이름(seedream-5.5)은 그대로다.
export const seedreamTestModel = "seedream-5.5";
export const seedreamModelId = styleDnaGeneratedModels[seedreamTestModel].modelId;
export const seedreamEndpoint = `${falBase}${seedreamModelId}`;
export const seedreamEditEndpoint = `${falBase}${seedreamModelId.replace(/\/text-to-image$/, "/edit")}`;
export const seedreamOutput = { width: 1024, height: 1024, size: styleDnaGeneratedModels[seedreamTestModel].size, format: "png" } as const;
// fal 가격(출력 1장 기준): ~2,601,123 px $0.03, ~4,624,220 px $0.0525, ~8,294,400 px $0.1185, 참조 1장당 $0.012.
// 장당 상한은 두지 않는다(주인님 결정 2026-11-25). 예상가이며 실제 청구와 별개다.
export const seedreamPriceTable = "fal-seedream-5.5-2026-12-09";
const referenceMicros = 12_000;
const outputTiers = [{ maxPixels: 2_601_123, micros: 30_000 }, { maxPixels: 4_624_220, micros: 52_500 },
  { maxPixels: 8_294_400, micros: 118_500 }] as const;
const minPixels = 921_600;
const deadlineMs = 38_000;
const maxPngBytes = 6 * 1024 * 1024;
const maxResponseBytes = 4 * Math.ceil(maxPngBytes / 3) + 64 * 1024;
const maxReferenceBytes = 30 * 1024 * 1024;
const pngSignature = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

export type SeedreamEstimate = StyleDnaGenerationEstimate;

export function seedreamEstimate(referenceCount: 0 | 1, output: { width: number; height: number } = seedreamOutput): SeedreamEstimate {
  const pixels = output.width * output.height;
  const tier = outputTiers.find(item => pixels <= item.maxPixels);
  if (pixels < minPixels || !tier) throw new Error("Unsupported Seedream output size");
  const reference = referenceCount * referenceMicros;
  return { priceTable: seedreamPriceTable, currency: "USD", unit: "micros", referenceCount,
    outputMicros: tier.micros, referenceMicros: reference, totalMicros: tier.micros + reference };
}

// fal 새 모델(2026-12-09 주인님 지시, 공식 모델 화면·가격 12-09 열람). 1024×1024 한 장 기준 예상가다.
// - Seedream 4 $0.03 · Seedream 5 lite $0.035 · Seedream 4.5 $0.04(장당), Z-Image Turbo 1MP당 $0.005(1024×1024 = 1.048576MP → $0.005243)
// - 참조 이미지 별도 요금은 공식 화면에 없어 0으로 둔다. 실제 청구는 공급자 정산 뒤 확정된다.
// - 입력은 fal 공통 칸(prompt·image_size·num_images·sync_mode·enable_safety_checker)만 쓰고, Z-Image는 output_format·단계 수를 더한다.
//   Seedream 4·4.5·5 lite는 output_format을 받지 않아 결과가 PNG·JPEG·WebP 중 하나로 올 수 있다(받은 그대로 보관).
type FalModelSpec = { priceTable: string; outputMicros: number; referenceMicros: number; body: Record<string, unknown> };
const falModelSpecs: Record<Exclude<StyleDnaFalModel, typeof seedreamTestModel>, FalModelSpec> = {
  "seedream-4": { priceTable: "fal-seedream-4-2026-12-09", outputMicros: 30_000, referenceMicros: 0, body: {} },
  "seedream-5-lite": { priceTable: "fal-seedream-5-lite-2026-12-09", outputMicros: 35_000, referenceMicros: 0, body: {} },
  "seedream-4.5": { priceTable: "fal-seedream-4.5-2026-12-09", outputMicros: 40_000, referenceMicros: 0, body: {} },
  "z-image-turbo-fal": { priceTable: "fal-z-image-turbo-2026-12-09", outputMicros: 5_243, referenceMicros: 0,
    body: { output_format: "png", num_inference_steps: 8 } },
};
const anyImageMimes: readonly FalImageMime[] = ["image/png", "image/jpeg", "image/webp"];
const sharpMimes: Record<string, FalImageMime> = { png: "image/png", jpeg: "image/jpeg", webp: "image/webp" };

/** fal 모델별 예상가(정수 USD micros). Seedream 5.5는 기존 해상도 구간표를 그대로 쓴다. */
export function falEstimate(model: StyleDnaFalModel, referenceCount: 0 | 1): SeedreamEstimate {
  if (model === seedreamTestModel) return seedreamEstimate(referenceCount);
  const spec = falModelSpecs[model];
  const reference = referenceCount * spec.referenceMicros;
  return { priceTable: spec.priceTable, currency: "USD", unit: "micros", referenceCount, outputMicros: spec.outputMicros,
    referenceMicros: reference, totalMicros: spec.outputMicros + reference };
}
/** fal 호출 주소: 참조가 있으면 같은 모델의 /edit 주소(Seedream 계열만 해당). */
export const falModelEndpoint = (model: StyleDnaFalModel, reference: boolean) => {
  const modelId = styleDnaGeneratedModels[model].modelId;
  return `${falBase}${reference ? modelId.replace(/\/text-to-image$/, "/edit") : modelId}`;
};

// 제출 상태: not_sent(보내기 전 실패, 공급자 요청 없음), unknown(보냈을 수 있으나 응답 없음), submitted(공급자가 받음).
export type SeedreamSubmission = "not_sent" | "unknown" | "submitted";
export type SeedreamFailure = StyleDnaGenerationFailure;
export const seedreamFailureStatus: Record<SeedreamFailure, number> = {
  generation_not_sent: 503, generation_submission_unknown: 504, generation_result_lost: 504,
  content_rejected: 422, provider_busy: 429, provider_rejected: 502, invalid_model_response: 502,
  provider_credit_exhausted: 429, provider_limit_reached: 429, provider_throttled: 429,
};
export class SeedreamGenerationError extends Error {
  constructor(readonly code: SeedreamFailure, readonly submission: SeedreamSubmission, readonly providerStatus?: number) { super(code); }
}

export type SeedreamPng = { sha256: string; width: number; height: number; byteLength: number };
// source: the PNG as received (P2-02 A1). Optional so injected test generators keep their shape.
export type SeedreamGenerated = { png: SeedreamPng; image: MeasuredStyleDnaImage; source?: StyleDnaProviderOriginal;
  usage: { generatedImages: number; outputTokens?: number } };
export type SeedreamRequest = { apiKey: string; prompt: string; reference?: Buffer; model?: StyleDnaFalModel };

// 운영 기본값은 style-dna-generation-runtime.ts(생성 키 저장소 지연 연결), 시험은 같은 모양을 주입한다.
export type SeedreamCredential = { apiKey: string; version: number };
export type SeedreamCredentials = {
  // 목록용: 키를 복호화하지 않고 등록 버전만 읽는다(없으면 open으로 대신한다).
  metadata?(owner: string): Promise<{ version: number } | undefined>;
  open(owner: string): Promise<SeedreamCredential | undefined>;
  whileCurrent<T>(owner: string, version: number, run: () => Promise<T>): Promise<T | undefined>;
};
export type SeedreamAdapter = ReturnType<typeof createSeedreamAdapter>;
export type SeedreamGenerator = { credentials: SeedreamCredentials; adapter: SeedreamAdapter };

const crcTable = Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});
function crc32(data: Buffer) {
  let c = 0xffffffff;
  for (const byte of data) c = crcTable[(c ^ byte) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

// PNG 구조를 직접 확인한다: 서명, 첫 청크 IHDR, 모든 CRC, 애니메이션(acTL) 없음, IEND 뒤 남는 바이트 없음.
function checkPngStructure(png: Buffer) {
  if (png.length < 57 || !png.subarray(0, 8).equals(pngSignature)) return false;
  let offset = 8, first = true;
  while (offset + 12 <= png.length) {
    const length = png.readUInt32BE(offset);
    const end = offset + 12 + length;
    if (length > 0x7fffffff || end > png.length) return false;
    const type = png.toString("latin1", offset + 4, offset + 8);
    if (crc32(png.subarray(offset + 4, offset + 8 + length)) !== png.readUInt32BE(offset + 8 + length)) return false;
    if (first && (type !== "IHDR" || length !== 13)) return false;
    if (type === "acTL" || type === "fcTL" || type === "fdAT") return false;
    first = false;
    offset = end;
    if (type === "IEND") return offset === png.length;
  }
  return false;
}

async function decodePng(bytes: Buffer): Promise<{ png: SeedreamPng; bytes: Buffer }> {
  if (!bytes.length || bytes.length > maxPngBytes) throw new Error("Invalid PNG size");
  if (!checkPngStructure(bytes)) throw new Error("Invalid PNG");
  const options = { limitInputPixels: seedreamOutput.width * seedreamOutput.height, failOn: "warning" } as const;
  const metadata = await sharp(bytes, options).timeout({ seconds: 7 }).metadata();
  if (metadata.format !== "png" || (metadata.pages ?? 1) !== 1 ||
    metadata.width !== seedreamOutput.width || metadata.height !== seedreamOutput.height) throw new Error("Unexpected PNG");
  // 메타데이터만 믿지 않고 전체 픽셀을 디코드한다.
  const { info } = await sharp(bytes, options).timeout({ seconds: 7 }).raw().toBuffer({ resolveWithObject: true });
  if (info.width !== seedreamOutput.width || info.height !== seedreamOutput.height) throw new Error("Unexpected PNG");
  return { bytes, png: { sha256: createHash("sha256").update(bytes).digest("hex"), width: info.width, height: info.height, byteLength: bytes.length } };
}

// 새 fal 모델 결과: PNG·JPEG·WebP 한 장, 전체 0.5~4.2MP(1024×1024를 요청). 크기가 조금 달라도 받은 그대로 보관한다(유료 결과를 버리지 않음).
async function decodeAnyImage(bytes: Buffer): Promise<{ png: SeedreamPng; bytes: Buffer; mime: FalImageMime }> {
  if (!bytes.length || bytes.length > maxPngBytes) throw new Error("Invalid image size");
  const metadata = await sharp(bytes, { limitInputPixels: 4096 * 4096, failOn: "warning" }).timeout({ seconds: 7 }).metadata();
  const mime = sharpMimes[metadata.format ?? ""];
  const { width = 0, height = 0 } = metadata;
  if (!mime || (metadata.pages ?? 1) !== 1 || !nearOneMegapixel(width, height)) throw new Error("Unexpected image");
  return { bytes, mime, png: { sha256: createHash("sha256").update(bytes).digest("hex"), width, height, byteLength: bytes.length } };
}

export function createSeedreamAdapter(send: typeof fetch, options: { deadlineMs?: number } = {}) {
  return {
    estimate: seedreamEstimate,
    async generate(input: SeedreamRequest, outer?: AbortSignal): Promise<SeedreamGenerated> {
      const model = input.model ?? seedreamTestModel;
      const legacy = model === seedreamTestModel;
      // 여기까지의 실패는 요청을 보내기 전이다. 참조를 받지 않는 모델(Z-Image)에 참조가 오면 보내지 않는다.
      if (!input.apiKey || /[\s\0]/.test(input.apiKey) || !input.prompt.trim() || (input.reference && !styleDnaGenerationAcceptsReference(model)) ||
        (input.reference && (!input.reference.length || input.reference.length > maxReferenceBytes)) || outer?.aborted) {
        throw new SeedreamGenerationError("generation_not_sent", "not_sent");
      }
      let body: string;
      try {
        const image_size = { width: seedreamOutput.width, height: seedreamOutput.height };
        body = JSON.stringify(legacy ? {
          prompt: input.prompt, image_size, num_images: 1,
          output_format: seedreamOutput.format, background: "opaque", watermark: false, sync_mode: true, enable_safety_checker: true,
          ...(input.reference && { image_urls: [falReferenceUri(input.reference)] }),
        } : {
          prompt: input.prompt, image_size, num_images: 1, sync_mode: true, enable_safety_checker: true,
          ...falModelSpecs[model as Exclude<StyleDnaFalModel, typeof seedreamTestModel>].body,
          ...(input.reference && { image_urls: [falReferenceUri(input.reference)] }),
        });
      } catch { throw new SeedreamGenerationError("generation_not_sent", "not_sent"); }
      const timer = AbortSignal.timeout(options.deadlineMs ?? deadlineMs);
      // 보낸 뒤에는 브라우저 연결이 끊겨도(outer) 멈추지 않는다: 공급자가 받은 유료 결과를 끝까지 받아 저장한다(2026-12-10, 결과 유실 사례). 보내기 전 끊김은 위에서 거절.
      const signal = timer;
      let response: Response;
      try {
        response = await send(legacy ? input.reference ? seedreamEditEndpoint : seedreamEndpoint : falModelEndpoint(model, Boolean(input.reference)), {
          method: "POST", redirect: "error", credentials: "omit", cache: "no-store", signal, headers: falHeaders(input.apiKey), body,
        });
      } catch {
        // 연결 오류와 시간 초과는 요청이 공급자에 닿았는지 알 수 없다. 자동으로 다시 보내지 않는다.
        throw new SeedreamGenerationError("generation_submission_unknown", "unknown");
      }
      if (!response.ok) throw new SeedreamGenerationError(await falRejection(response, signal), "submitted", response.status);
      const declared = response.headers.get("content-length");
      if (declared !== null && (!/^\d{1,10}$/.test(declared) || Number(declared) > maxResponseBytes)) {
        void response.body?.cancel().catch(() => undefined);
        throw new SeedreamGenerationError("invalid_model_response", "submitted", response.status);
      }
      let raw: Buffer | undefined;
      try { raw = await readBounded(response.body, maxResponseBytes, signal); }
      catch { throw new SeedreamGenerationError("generation_result_lost", "submitted", response.status); }
      if (!raw) throw new SeedreamGenerationError("invalid_model_response", "submitted", response.status);
      let received: Buffer;
      try { received = await falImageBytes(JSON.parse(raw.toString("utf8")), maxPngBytes, send, signal, legacy ? ["image/png"] : anyImageMimes); }
      catch { throw new SeedreamGenerationError(signal.aborted ? "generation_result_lost" : "invalid_model_response", "submitted", response.status); }
      try {
        const { bytes, png, mime } = legacy ? { ...(await decodePng(received)), mime: "image/png" as const } : await decodeAnyImage(received);
        const image = await measureStyleDnaImage(bytes, mime);
        const source = await styleDnaProviderOriginal(bytes, mime);
        return { png, image, source, usage: { generatedImages: 1 } };
      } catch { throw new SeedreamGenerationError("invalid_model_response", "submitted", response.status); }
    },
  };
}
