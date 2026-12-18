// 흔적 삭제 사본을 Supabase Storage에 올린다(이미 있는 파일은 건너뜀).
// - 블록 코드(blocks/*.json) → 비공개 버킷 homepage-builder-blocks (서버만 읽음)
// - 이미지·영상(assets/), 썸네일(thumbs/) → 공개 버킷 homepage-builder-assets
// 사용: HB_SOURCE=<흔적 삭제 사본 폴더> node scripts/upload-storage.mjs [--check] [--replace <목록 파일>]
// --replace: 목록 파일(한 줄에 사본 기준 경로 하나, 예: assets/100/resources/images/logo.webp)에 적힌 파일만 덮어쓴다.
// 접속 값은 NEXT_PUBLIC_SUPABASE_URL + SUPABASE_SECRET_KEY(없으면 SUPABASE_SERVICE_ROLE_KEY)를 프로세스 환경으로만 받는다.
import fs from "node:fs";
import path from "node:path";
import { createClient } from "@supabase/supabase-js";

const SRC = process.env.HB_SOURCE;
const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.SUPABASE_SECRET_KEY?.trim() || process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();
if (!SRC || !url || !key) { console.error("HB_SOURCE·접속 값이 필요합니다."); process.exit(1); }
const sb = createClient(url, key, { auth: { persistSession: false } });
const CHECK = process.argv.includes("--check");
const RI = process.argv.indexOf("--replace");
const ONLY = RI > 0 ? new Set(fs.readFileSync(process.argv[RI + 1], "utf8").split(/\r?\n/).map((l) => l.trim()).filter(Boolean)) : null;

const BUCKETS = [
  { id: "homepage-builder-blocks", public: false, dirs: ["blocks"] },
  { id: "homepage-builder-assets", public: true, dirs: ["assets", "thumbs"] },
];
const TYPES = { ".json": "application/json", ".webp": "image/webp", ".png": "image/png", ".jpg": "image/jpeg", ".svg": "image/svg+xml", ".gif": "image/gif", ".mp4": "video/mp4", ".webm": "video/webm", ".ico": "image/x-icon" };

function walk(dir) {
  const out = [];
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) out.push(...walk(p)); else out.push(p);
  }
  return out;
}

const { data: existing, error: listErr } = await sb.storage.listBuckets();
if (listErr) { console.error("버킷 목록 실패:", listErr.message); process.exit(1); }
console.log("기존 버킷 수", existing.length, "같은 이름:", existing.filter((b) => b.id.startsWith("homepage-builder")).map((b) => `${b.id}(${b.public ? "공개" : "비공개"})`).join(", ") || "없음");
if (CHECK) process.exit(0);

for (const b of BUCKETS) {
  if (!existing.some((x) => x.id === b.id)) {
    const { error } = await sb.storage.createBucket(b.id, { public: b.public, fileSizeLimit: 52428800 });
    if (error) { console.error("버킷 만들기 실패", b.id, error.message); process.exit(1); }
    console.log("버킷 만듦", b.id, b.public ? "공개" : "비공개");
  }
  const files = b.dirs.flatMap((d) => walk(path.join(SRC, d)).map((f) => ({ f, rel: path.relative(SRC, f).split(path.sep).join("/") }))).filter((x) => !ONLY || ONLY.has(x.rel));
  const relKey = (rel) => (b.id === "homepage-builder-blocks" ? rel.replace(/^blocks\//, "") : rel);
  let done = 0, skipped = 0, failed = [];
  let i = 0;
  async function worker() {
    while (i < files.length) {
      const { f, rel } = files[i++];
      const body = fs.readFileSync(f);
      let error = null;
      for (let t = 0; t < 4; t++) {
        ({ error } = await sb.storage.from(b.id).upload(relKey(rel), body, { contentType: TYPES[path.extname(f).toLowerCase()] ?? "application/octet-stream", upsert: !!ONLY, cacheControl: "31536000" }));
        if (!error || !/fetch failed|timeout|ECONN/i.test(error.message)) break;
        await new Promise((r) => setTimeout(r, 1500 * (t + 1))); // 끊긴 요청은 쉬었다가 다시
      }
      if (!error) done++;
      else if (/exists|Duplicate/i.test(error.message)) skipped++;
      else failed.push(`${rel}: ${error.message}`);
      if ((done + skipped + failed.length) % 250 === 0) console.log(b.id, "진행", done + skipped + failed.length, "/", files.length);
    }
  }
  await Promise.all(Array.from({ length: Number(process.env.HB_CONCURRENCY || 3) }, worker));
  console.log(b.id, "완료 올림", done, "건너뜀", skipped, "실패", failed.length);
  failed.slice(0, 10).forEach((x) => console.log("  실패", x));
}
