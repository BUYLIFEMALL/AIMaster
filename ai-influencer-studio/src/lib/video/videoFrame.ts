// 영상 첫 장면(서버 전용) — 세로 1080×1920 JPEG. 가운데 기준으로 자른다(화면 미리보기와 같음). 원본은 손대지 않는다.
export async function makeVideoFrame(bytes: Buffer): Promise<Buffer | null> {
  try {
    const { default: sharp } = await import("sharp");
    return await sharp(bytes, { limitInputPixels: 50_000_000 }).rotate().resize(1080, 1920, { fit: "cover" }).jpeg({ quality: 88 }).toBuffer();
  } catch {
    return null;
  }
}
