import { promises as fs } from "node:fs";
import path from "node:path";

export const dynamic = "force-dynamic";

const TYPES: Record<string, string> = { ".webp": "image/webp", ".png": "image/png", ".jpg": "image/jpeg", ".svg": "image/svg+xml", ".gif": "image/gif", ".mp4": "video/mp4", ".webm": "video/webm", ".ico": "image/x-icon" };

/** 내 PC 개발 전용: HB_SOURCE(흔적 삭제 사본)의 assets/·thumbs/ 파일을 내준다. 운영에서는 404. */
export async function GET(_req: Request, { params }: { params: Promise<{ path: string[] }> }) {
  const root = process.env.HB_SOURCE?.trim();
  if (!root || process.env.NODE_ENV === "production") return new Response("Not found", { status: 404 });
  const parts = (await params).path;
  if (!["assets", "thumbs"].includes(parts[0]) || parts.some((p) => p === ".." || p.includes("\\"))) return new Response("Not found", { status: 404 });
  const file = path.join(root, ...parts);
  if (!path.resolve(file).startsWith(path.resolve(root))) return new Response("Not found", { status: 404 });
  try {
    const buf = await fs.readFile(file);
    return new Response(new Uint8Array(buf), { headers: { "Content-Type": TYPES[path.extname(file).toLowerCase()] ?? "application/octet-stream", "Cache-Control": "public, max-age=3600" } });
  } catch {
    return new Response("Not found", { status: 404 });
  }
}
