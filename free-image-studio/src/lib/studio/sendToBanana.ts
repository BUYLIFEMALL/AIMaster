// 완성 그림을 바나나 캔버스로 보내기(플랜 docs/PLAN_20261125_GALLERY_SEND_OVERLAY.md B, 주인님 「바나나 캔버스만 먼저」).
// 회원이 누를 때만, 그 그림 1장을 바나나 캔버스 /api/import-free-image로 보낸다(회원 본인 로그인 쿠키 .buylife.xyz).
// 받는 쪽은 회원 본인 바나나 기록에 「가져온 그림」으로 저장한다 — 서버에 저장되므로 회원 저장공간에 잡힌다.
// 보내는 방식·한도는 이미지 변환 스튜디오 「다시 저장」(image-convert-studio/src/lib/resave.ts)과 같다. 자동 재전송 0.
export const BANANA_IMPORT_URL = "https://banana-canvas.buylife.xyz/api/import-free-image";
export const BANANA_HISTORY_URL = "https://banana-canvas.buylife.xyz/history";
/** 받는 쪽 base64 한도(약 2.2MB 그림) — banana-canvas/src/lib/bnc/importSave.ts MAX_IMPORT_B64 */
export const BANANA_MAX_B64 = 3_000_000;
/** 한도를 넘으면 이 품질로 차례로 다시 줄인다(WebP) */
export const SHRINK_QUALITIES = [0.9, 0.75] as const;

/** 받는 쪽 기록 번호(banana_canvas_results.id, uuid) */
const SAVED_ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export const b64Length =(bytes: number) => Math.ceil(bytes / 3) * 4;

export async function toBase64(blob: Blob): Promise<string> {
  const bytes = new Uint8Array(await blob.arrayBuffer());
  let bin = "";
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(bin);
}

export type Reencode = (blob: Blob, quality: number) => Promise<Blob>;

/** 브라우저에서 WebP로 다시 줄이기(그림 크기는 그대로, 품질만) */
export const reencodeWebp: Reencode = async (blob, quality) => {
  const bitmap = await createImageBitmap(blob);
  const canvas = document.createElement("canvas");
  canvas.width = bitmap.width;
  canvas.height = bitmap.height;
  canvas.getContext("2d")!.drawImage(bitmap, 0, 0);
  bitmap.close();
  return await new Promise<Blob>((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("줄이지 못했습니다."))), "image/webp", quality));
};

/** 한도 안이면 그대로, 넘으면 품질을 낮춰 다시. 끝까지 넘으면 null */
export async function fitForBanana(blob: Blob, reencode: Reencode): Promise<Blob | null> {
  if (b64Length(blob.size) <= BANANA_MAX_B64) return blob;
  for (const q of SHRINK_QUALITIES) {
    const small = await reencode(blob, q);
    if (b64Length(small.size) <= BANANA_MAX_B64) return small;
  }
  return null;
}

export type SendResult = { ok: true } | { ok: false; error: string; unsure?: boolean };

/** 한 번만 보낸다. 응답을 못 받으면 저장됐는지 알 수 없으므로 다시 보내지 않고 바나나 기록에서 확인하라고 안내 */
export async function sendToBanana(fetcher: typeof fetch, blob: Blob, label: string, reencode: Reencode): Promise<SendResult> {
  const fit = await fitForBanana(blob, reencode);
  if (!fit) return { ok: false, error: "그림이 너무 커서 보낼 수 없습니다(약 2MB까지)." };
  const data = await toBase64(fit);
  let res: Response;
  try {
    res = await fetcher(BANANA_IMPORT_URL, {
      method: "POST",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ image: { data, mimeType: fit.type }, label: label.slice(0, 60) }),
    });
  } catch {
    return { ok: false, unsure: true, error: "바나나 캔버스의 응답을 받지 못했습니다. 저장됐을 수 있으니 다시 보내기 전에 바나나 기록을 먼저 확인해 주세요." };
  }
  if (res.ok) {
    // 받는 쪽은 저장에 성공하면 { id: <기록 번호(uuid)> }를 돌려준다. 그 번호를 확인한 경우에만 성공으로 본다 —
    // HTML·잘못된 JSON·번호 없음/이상한 값인 2xx는 저장됐는지 알 수 없으므로 다시 보내지 않고 기록 확인을 안내(MacMini msg_c721121b29fb).
    let id: unknown = null;
    try {
      id = ((await res.json()) as { id?: unknown } | null)?.id;
    } catch {
      // 아래에서 불확실
    }
    if (typeof id === "string" && SAVED_ID.test(id)) return { ok: true };
    return { ok: false, unsure: true, error: "바나나 캔버스가 저장 결과를 알려 주지 않았습니다. 저장됐을 수 있으니 다시 보내기 전에 바나나 기록을 먼저 확인해 주세요." };
  }
  let msg = "";
  try {
    msg = String(((await res.json()) as { error?: unknown }).error ?? "");
  } catch {
    // 아래 기본 문구
  }
  if (res.status === 401) return { ok: false, error: "바나나 캔버스에 로그인돼 있지 않습니다. 바나나 캔버스를 한 번 열어 로그인한 뒤 다시 보내 주세요." };
  if (res.status === 403) return { ok: false, error: msg || "바나나 캔버스 이용 권한이 없습니다." };
  return { ok: false, error: msg || "바나나 캔버스에 저장하지 못했습니다." };
}
