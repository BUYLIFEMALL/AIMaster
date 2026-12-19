import { referenceUploadByteLimit } from "@/lib/reference-analysis/input";

export const styleDnaImageTypes = ["image/jpeg", "image/png", "image/webp"];
export const styleDnaImageSelectionMiB = 32;
const selectionBytes = styleDnaImageSelectionMiB * 1024 * 1024;
const maxAnalysisEdge = 3_072;
const maxSourcePixels = 64_000_000;

export function styleDnaImageFileIssue(file: File) {
  if (!styleDnaImageTypes.includes(file.type)) return "JPG·PNG·WebP 이미지만 분석할 수 있어요.";
  if (file.size === 0) return "빈 이미지 파일은 분석할 수 없어요.";
  if (file.size > selectionBytes) return `이미지가 ${styleDnaImageSelectionMiB} MiB를 넘어요.`;
  return "";
}

export function needsStyleDnaAnalysisCopy(file: File) {
  return file.size > referenceUploadByteLimit;
}

export async function prepareStyleDnaAnalysisCopy(file: File, signal: AbortSignal) {
  const bitmap = await createImageBitmap(file);
  try {
    signal.throwIfAborted();
    if (bitmap.width * bitmap.height > maxSourcePixels) throw new Error("Image exceeds pixel limit");
    const canvas = document.createElement("canvas");
    canvas.width = 0;
    const context = canvas.getContext("2d");
    if (!context) throw new Error("Canvas unavailable");
    const fits = Math.min(1, maxAnalysisEdge / Math.max(bitmap.width, bitmap.height));
    const stem = [...file.name.replace(/\.[^.]+$/, "").replace(/[\\/:]/g, "_")]
      .filter(character => character.charCodeAt(0) >= 32 && character.charCodeAt(0) !== 127).join("").trim() || "image";
    for (const [scale, quality] of [[1, .94], [1, .82], [.75, .88], [.55, .86], [.33, .82]]) {
      signal.throwIfAborted();
      const width = Math.max(1, Math.round(bitmap.width * fits * scale));
      const height = Math.max(1, Math.round(bitmap.height * fits * scale));
      if (canvas.width !== width || canvas.height !== height) {
        canvas.width = width;
        canvas.height = height;
        context.imageSmoothingQuality = "high";
        context.drawImage(bitmap, 0, 0, width, height);
      }
      const blob = await new Promise<Blob | null>(resolve => canvas.toBlob(resolve, "image/webp", quality));
      signal.throwIfAborted();
      if (blob && ["image/webp", "image/png"].includes(blob.type) && blob.size > 0 && blob.size <= referenceUploadByteLimit) {
        const extension = blob.type === "image/webp" ? "webp" : "png";
        return new File([blob], `${[...stem].slice(0, 120).join("")}.${extension}`, { type: blob.type, lastModified: file.lastModified });
      }
    }
    throw new Error("Could not encode an analysis copy");
  } finally {
    bitmap.close();
  }
}
