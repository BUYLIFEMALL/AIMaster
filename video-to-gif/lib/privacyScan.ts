import type { Worker as OcrWorker } from "tesseract.js";
import { findPrivacyInLines, mergePrivacyFrame, privacyFrameTimes, type PrivacyCandidate } from "./privacyOcr";

const OCR_ASSETS = "/ocr/tesseract-7.0.0";

function waitForVideo(video: HTMLVideoElement, event: "loadedmetadata" | "seeked", signal: AbortSignal, start: () => void) {
  return new Promise<void>((resolve, reject) => {
    signal.throwIfAborted();
    const finish = (error?: unknown) => {
      clearTimeout(timer);
      video.removeEventListener(event, ready);
      video.removeEventListener("error", failed);
      signal.removeEventListener("abort", cancelled);
      if (error) reject(error);
      else resolve();
    };
    const ready = () => finish();
    const failed = () => finish(new Error("Video could not be read"));
    const cancelled = () => finish(signal.reason);
    const timer = window.setTimeout(failed, 8000);
    video.addEventListener(event, ready);
    video.addEventListener("error", failed);
    signal.addEventListener("abort", cancelled, { once: true });
    start();
  });
}

export async function scanPrivacy(
  source: { url: string; duration: number; width: number; height: number },
  signal: AbortSignal,
  onProgress: (completed: number, total: number) => void,
): Promise<PrivacyCandidate[]> {
  signal.throwIfAborted();
  const video = document.createElement("video");
  video.preload = "auto";
  video.muted = true;
  const canvas = document.createElement("canvas");
  const ratio = Math.min(1, 1280 / Math.max(source.width, source.height));
  canvas.width = Math.max(1, Math.round(source.width * ratio));
  canvas.height = Math.max(1, Math.round(source.height * ratio));
  const context = canvas.getContext("2d");
  if (!context) throw new Error("Frame canvas unavailable");

  const frames = privacyFrameTimes(source.duration);
  const candidates: PrivacyCandidate[] = [];
  let worker: OcrWorker | undefined;
  let disposed = false;
  let cancel = () => {};
  let failWorker = () => {};
  const interrupted = new Promise<never>((_, reject) => {
    cancel = () => reject(signal.reason);
    failWorker = () => reject(new Error("OCR worker failed"));
  });
  signal.addEventListener("abort", cancel, { once: true });
  const timer = window.setTimeout(failWorker, 90_000);
  try {
    signal.throwIfAborted();
    onProgress(0, frames.length);
    await Promise.race([
      waitForVideo(video, "loadedmetadata", signal, () => { video.src = source.url; }),
      interrupted,
    ]);
    const { createWorker, OEM } = await Promise.race([import("tesseract.js"), interrupted]);
    const ready = createWorker(["kor", "eng"], OEM.LSTM_ONLY, {
      workerPath: OCR_ASSETS + "/worker.min.js",
      corePath: OCR_ASSETS + "/tesseract-core-lstm.wasm.js",
      langPath: OCR_ASSETS,
      workerBlobURL: false,
      cacheMethod: "none",
      errorHandler: failWorker,
    }).then(async (created) => {
      if (disposed) await created.terminate();
      else worker = created;
      return created;
    });
    const activeWorker = await Promise.race([ready, interrupted]);
    for (let index = 0; index < frames.length; index += 1) {
      const time = frames[index];
      await Promise.race([
        waitForVideo(video, "seeked", signal, () => { video.currentTime = time; }),
        interrupted,
      ]);
      context.drawImage(video, 0, 0, canvas.width, canvas.height);
      const { data } = await Promise.race([
        activeWorker.recognize(canvas, {}, { text: false, blocks: true }),
        interrupted,
      ]);
      const lines = (data.blocks ?? []).flatMap((block) => block.paragraphs.flatMap((paragraph) => paragraph.lines));
      mergePrivacyFrame(candidates, findPrivacyInLines(lines.map((line) => line.words), canvas, source), time, frames[index - 1]);
      onProgress(index + 1, frames.length);
    }
    return candidates;
  } finally {
    disposed = true;
    signal.removeEventListener("abort", cancel);
    clearTimeout(timer);
    video.removeAttribute("src");
    video.load();
    canvas.width = 0;
    if (worker) await worker.terminate();
  }
}
