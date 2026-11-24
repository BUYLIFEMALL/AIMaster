// 릴스 영상 머리 Range 읽기 검사 — 미연결 후보(2026-11-24, CC-SNS-01, Master msg_d45d70dd3914).
// 설계: Master 수락 msg_9c4426db69d9(PLAN6 업로드 연결 읽기 설계). 판정 규칙: docs/analysis-ai-influencer-20261118/PLAN6_SUPPLEMENT_20261119.md §3-1.
// ★ 아직 어디에도 연결하지 않는다(즉시 게시·예약·크론·화면·삭제·로그 연결은 다음 배정).
//
// 읽기 계약(호출하는 쪽 책임):
//  - 이 함수는 주소(URL)를 받지 않는다. 호출하는 쪽이 권한 확인·validReelPath를 통과한 「우리 저장소의 그 객체 하나」에
//    묶인 읽기 함수(ReelRangeReader)를 만들어 넘긴다 — 회원이 준 임의 주소로 만들지 않는다.
//  - 읽기 함수는 (start, endInclusive) 한 범위를 요청하고 { status, contentRange, body }를 돌려준다. 요청한 길이보다 긴 본문은
//    받다가 끊어야 한다(이 함수도 길이를 대조해 거절한다). 네트워크·시간 초과는 예외로 던진다.
//  - 요청은 최대 2번, 읽는 바이트는 합계 8MiB 이하. 200(전체 응답)·잘못된 Content-Range·길이 불일치면 더 읽지 않고 unknown.
//  - 결과의 reason: "format"(영상 형식 판정) / "range"(응답 모양 이상) / "transport"(읽기 실패)를 구분한다.
import { audioOkFor, inspectMp4Head, mp4MoreBytes, mp4MoreBytesNeeded, type Mp4HeadResult } from "../mp4Inspect";

export type ReelRangeResponse = { status: number; contentRange: string | null; body: Uint8Array };
export type ReelRangeReader = (start: number, endInclusive: number) => Promise<ReelRangeResponse>;

export const REEL_READ_LIMITS = {
  firstBytes: 2 * 1024 * 1024,
  maxTotalBytes: 8 * 1024 * 1024,
  maxRequests: 2,
  /** 릴스 파일 크기 상한(300MB, 10진) */
  maxFileBytes: 300_000_000,
  minSeconds: 3,
  maxSeconds: 15 * 60,
} as const;

type Meta = { totalSize: number | null; requests: number; bytesRead: number };
export type ReelCheckResult =
  | ({ kind: "pass"; head: Mp4HeadResult } & Meta)
  | ({ kind: "fail"; reason: "format"; detail: "not_fast_start" | "audio_not_allowed" | "duration_out_of_range" | "size_over"; head?: Mp4HeadResult } & Meta)
  | ({ kind: "unknown"; reason: "format"; detail: "head_unknown" | "head_too_large" | "mdat_header_not_reached" | "duration_unknown"; head?: Mp4HeadResult } & Meta)
  | ({ kind: "unknown"; reason: "range"; detail: "not_partial" | "bad_content_range" | "range_mismatch" | "length_mismatch" | "total_changed" } & Meta)
  | ({ kind: "unknown"; reason: "transport" } & Meta);

type RangeDetail = "not_partial" | "bad_content_range" | "range_mismatch" | "length_mismatch" | "total_changed";
class RangeError_ extends Error {
  readonly detail: RangeDetail;
  constructor(detail: RangeDetail) {
    super(detail);
    this.detail = detail;
  }
}

const CONTENT_RANGE = /^bytes (\d+)-(\d+)\/(\d+)$/;

/** 한 범위 요청 결과를 대조한다. 정상이면 본문과 전체 크기, 아니면 RangeError_ */
function verify(res: ReelRangeResponse, start: number, endInclusive: number, knownTotal: number | null): { body: Uint8Array; total: number } {
  if (res.status !== 206) throw new RangeError_("not_partial");
  const m = res.contentRange ? CONTENT_RANGE.exec(res.contentRange.trim()) : null;
  if (!m) throw new RangeError_("bad_content_range");
  const [s, e, t] = [Number(m[1]), Number(m[2]), Number(m[3])];
  if (![s, e, t].every(Number.isSafeInteger) || t < 1) throw new RangeError_("bad_content_range");
  if (knownTotal !== null && t !== knownTotal) throw new RangeError_("total_changed");
  if (s !== start || e !== Math.min(endInclusive, t - 1) || e < s) throw new RangeError_("range_mismatch");
  if (!(res.body instanceof Uint8Array) || res.body.length !== e - s + 1) throw new RangeError_("length_mismatch");
  return { body: res.body, total: t };
}

function concat(a: Uint8Array, b: Uint8Array): Uint8Array {
  const out = new Uint8Array(a.length + b.length);
  out.set(a, 0);
  out.set(b, a.length);
  return out;
}

/** 읽은 머리로 릴스 합격 여부를 정한다(형식 판정만) */
function verdict(head: Mp4HeadResult, bytes: Uint8Array, total: number, meta: Meta): ReelCheckResult {
  const L = REEL_READ_LIMITS;
  if (head.audio === "unknown") return { kind: "unknown", reason: "format", detail: "head_unknown", head, ...meta };
  if (!head.moovBeforeMdat) {
    // 읽기 한도 때문에 mdat 머리까지 못 갔으면 「불명」, 끝까지 봤는데 없거나 뒤면 「불통」 — 어느 쪽도 PASS가 아니다
    return mp4MoreBytesNeeded(bytes, total) !== null
      ? { kind: "unknown", reason: "format", detail: "mdat_header_not_reached", head, ...meta }
      : { kind: "fail", reason: "format", detail: "not_fast_start", head, ...meta };
  }
  if (!audioOkFor(head.audio, ["reels"])) return { kind: "fail", reason: "format", detail: "audio_not_allowed", head, ...meta };
  if (head.durationSec === undefined) return { kind: "unknown", reason: "format", detail: "duration_unknown", head, ...meta };
  if (head.durationSec < L.minSeconds || head.durationSec > L.maxSeconds) return { kind: "fail", reason: "format", detail: "duration_out_of_range", head, ...meta };
  return { kind: "pass", head, ...meta };
}

/**
 * 저장소 객체 하나의 앞부분을 최대 2번·합계 8MiB까지 Range로 읽어 릴스로 올려도 되는지 판정한다.
 * 이 함수는 게시·삭제·기록을 하지 않는다.
 */
export async function checkReelObject(read: ReelRangeReader): Promise<ReelCheckResult> {
  const L = REEL_READ_LIMITS;
  const meta: Meta = { totalSize: null, requests: 0, bytesRead: 0 };
  try {
    // 1번째: 앞 2MiB
    meta.requests++;
    const first = verify(await read(0, L.firstBytes - 1), 0, L.firstBytes - 1, null);
    meta.totalSize = first.total;
    meta.bytesRead = first.body.length;
    if (first.total > L.maxFileBytes) return { kind: "fail", reason: "format", detail: "size_over", ...meta };
    let bytes = first.body;

    // 2번째(필요할 때만 한 번): moov 끝 또는 moov 뒤 다음 머리까지.
    // 필수(머리 8바이트)가 한도 안이면 읽고, 끝은 min(여유 포함 길이, 한도) — 여유가 한도를 넘는 것만으로 거절하지 않는다(2026-11-24 CX-QA-01 반례).
    // 그 범위에서 머리가 잘리면(확장 머리 등) inspectMp4Head가 PASS를 주지 않는다.
    const more_ = mp4MoreBytes(bytes, first.total);
    if (more_ !== null && more_.need > bytes.length) {
      if (more_.need > L.maxTotalBytes) return { kind: "unknown", reason: "format", detail: "head_too_large", ...meta };
      const end = Math.min(more_.want, L.maxTotalBytes);
      meta.requests++;
      const more = verify(await read(bytes.length, end - 1), bytes.length, end - 1, first.total);
      meta.bytesRead += more.body.length;
      bytes = concat(bytes, more.body);
    }
    return verdict(inspectMp4Head(bytes, first.total), bytes, first.total, meta);
  } catch (e) {
    if (e instanceof RangeError_) return { kind: "unknown", reason: "range", detail: e.detail, ...meta };
    return { kind: "unknown", reason: "transport", ...meta };
  }
}
