"use client";

import { loadHistoryImage } from "@/lib/historyImage";
import { encodeMp4, type ExportProgress } from "@/lib/render/mp4Encoder";
import { photoAt, photoRect, SHORTS_FPS, SHORTS_H, SHORTS_W } from "./plan";

/** 사진들로 세로 MP4(소리 없음)를 브라우저에서 만든다. 서버·AI 비용 없음 */
export async function makeShortsVideo(o: { urls: string[]; seconds: number; signal: AbortSignal; onProgress: (p: ExportProgress) => void }): Promise<Blob> {
  const { urls, seconds, signal, onProgress } = o;
  const photos: ImageBitmap[] = [];
  try {
    for (const url of urls) {
      let blob = await loadHistoryImage(url);
      if (!blob && url.startsWith("data:")) blob = await (await fetch(url)).blob();
      if (!blob) throw new Error("사진을 불러오지 못했습니다. 갤러리를 다시 열고 골라 주세요.");
      const full = await createImageBitmap(blob);
      // 4K 여러 장을 그대로 들고 있지 않도록 화면 크기로
      const r = photoRect(full.width, full.height, 1);
      photos.push(await createImageBitmap(full, { resizeWidth: Math.round(r.w), resizeHeight: Math.round(r.h), resizeQuality: "high" }));
      full.close();
    }
    return await encodeMp4({
      width: SHORTS_W, height: SHORTS_H, fps: SHORTS_FPS, total: urls.length * seconds, audio: null, videoBitrate: 6_000_000, signal, onProgress,
      drawFrame: (ctx, t) => {
        const { index, p } = photoAt(t, photos.length, seconds);
        const image = photos[index];
        const r = photoRect(image.width, image.height, p);
        ctx.fillStyle = "#000";
        ctx.fillRect(0, 0, SHORTS_W, SHORTS_H);
        ctx.imageSmoothingQuality = "high";
        ctx.drawImage(image, r.x, r.y, r.w, r.h);
      },
    });
  } finally {
    photos.forEach((p) => p.close());
  }
}
