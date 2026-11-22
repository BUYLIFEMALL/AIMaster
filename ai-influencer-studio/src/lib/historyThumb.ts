// 히스토리 목록용 작은 사진(서버 전용) — 2026-11-23, CC-SNS-01. 원본은 손대지 않는다.
// sharp는 Next가 함께 설치하는 축소 도구다(새 설치 없음). 없거나 실패하면 null — 목록은 원본을 보여 준다.
const THUMB_TIMEOUT_MS = 4_000;

export async function makeHistoryThumb(bytes: Buffer): Promise<Buffer | null> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const late = new Promise<null>((resolve) => { timer = setTimeout(() => resolve(null), THUMB_TIMEOUT_MS); });
  const work = (async () => {
    const { default: sharp } = await import("sharp");
    return sharp(bytes, { limitInputPixels: 50_000_000 })
      .rotate()
      .resize({ width: 360, height: 480, fit: "inside", withoutEnlargement: true })
      .jpeg({ quality: 75 })
      .toBuffer();
  })().catch(() => null);
  try {
    return await Promise.race([work, late]);
  } finally {
    clearTimeout(timer);
  }
}
