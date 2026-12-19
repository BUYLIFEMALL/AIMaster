import { NextResponse } from "next/server";
import { timingSafeEqual } from "node:crypto";
import { openMultimediaPool } from "@/lib/db/multimedia-pool";
import { fileSha256, openMemberFiles } from "@/lib/storage/member-files";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const fetchCache = "force-no-store";
export const maxDuration = 60;

const digest = (value: string) => Buffer.from(fileSha256(Buffer.from(value)), "hex");
const reply = (body: object, status = 200) => NextResponse.json(body, { status, headers: { "cache-control": "no-store" } });

// 매시간 예약 호출(vercel.json). DB에 줄이 없는 파일(지운 기록·만료된 오디오 조각·저장하다 끊긴 파일)을 저장소 API로 지운다.
export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET?.trim();
  if (!secret || !timingSafeEqual(digest(request.headers.get("authorization") ?? ""), digest(`Bearer ${secret}`))) return reply({ code: "unauthorized" }, 401);
  const pool = openMultimediaPool(), files = openMemberFiles();
  if (!pool || !files) return reply({ code: "not_configured" }, 503);
  let removed = 0;
  try {
    for (let round = 0; round < 10; round++) {
      const { rows } = await pool.query<{ path: string }>("SELECT path FROM multimedia_settings.unreferenced_files(500) AS path");
      if (rows.length) await files.remove(rows.map(row => row.path));
      removed += rows.length;
      if (rows.length < 500) break;
    }
    return reply({ removed });
  } catch {
    console.error("multimedia_file_cleanup_failed", { removed });
    return reply({ code: "cleanup_failed", removed }, 500);
  }
}
