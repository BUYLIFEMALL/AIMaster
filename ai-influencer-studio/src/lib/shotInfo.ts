// 결과 화면에 보여 줄 실제 값 — 2026-11-23, CC-SNS-01. 고른 값·읽은 화소만, 모르면 보이지 않는다(ISO처럼 실제로 없는 값은 만들지 않는다).
import { CAMERA_MODES, FILM_STOCKS } from "../data/influencer-options";

/** 고른 카메라·필름의 이름. 고르지 않았거나 목록에 없으면 뺀다 */
export function shotLabels(config: { camera?: unknown; filmStock?: unknown } | null | undefined): string[] {
  const camera = CAMERA_MODES.flatMap((g) => g.options).find((o) => o.id === config?.camera)?.labelKo;
  const film = FILM_STOCKS.find((o) => o.id === config?.filmStock)?.labelKo;
  return [camera, film].filter((v): v is string => !!v);
}

export function imageSizeLabel(width?: number, height?: number): string {
  return width && height ? `${width}×${height}` : "";
}
