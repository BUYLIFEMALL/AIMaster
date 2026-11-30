// 「포스팅됨」 2단계 R6 — 즉시 게시 route: 게시 성공 + 게시 기록 저장으로 첫 장을 남길 때만 표식 기록(2026-11-30, CC-SNS-01).
// 인플루언서·4컷 route도 본문이 같아 같은 시험을 각 폴더에서 실행한다(가져오는 slides/feed 이름만 다름). 실제 DB·인스타 0.
import test from "node:test";
import assert from "node:assert/strict";
import { register } from "node:module";

const SRC = new URL("../src/", import.meta.url).href;
const stub = (code) => "data:text/javascript," + encodeURIComponent(code);
const STUBS = {
  "next/server": stub("export const NextResponse = { json: (body, init) => ({ body, status: init?.status ?? 200 }) };"),
  "@/lib/access": stub("export const checkProgramAccessApi = async () => ({ allowed: true, user: { id: globalThis.__uid } });"),
  "@/lib/instagram/memberAccount": stub("export const INSTA_CONNECT_URL = 'https://connect.test'; export const getMemberInstagramAccount = async () => ({ username: 'tester' });"),
  "@/lib/instagram/slides": stub("export const MAX_INSTA_CAPTION = 2200; export const validInstaPaths = () => true;"),
  "@/lib/instagram/feed": stub("export const MAX_INSTA_CAPTION = 2200; export const validInstaPaths = () => true;"),
  "@/lib/instagram/feedImage": stub("export const MAX_INSTA_CAPTION = 2200; export const validInstaPaths = () => true;"),
  "@/lib/instagram/posting": stub(`
    export const ALREADY_POSTED_NOTE = 'note';
    export const fetchRecentMedia = async () => [];
    export const publishPaths = async () => globalThis.__out;
    export const insertPost = async () => { if (globalThis.__insertFails) throw new Error('db down'); return 'id1'; };
    export const recordPostedInsta = async (...a) => { globalThis.__calls.push(['record', ...a]); return 1; };
    export const removeImages = async (p) => { globalThis.__calls.push(['removeAll', p]); };
    export const removeImagesKeepThumb = async (p) => { globalThis.__calls.push(['keepThumb', p]); };`),
};
register(stub(`
const SRC = ${JSON.stringify(SRC)}; const STUBS = ${JSON.stringify(STUBS)};
export async function resolve(s, c, n) {
  if (STUBS[s]) return { url: STUBS[s], shortCircuit: true };
  if (s === "server-only") return { url: "data:text/javascript,", shortCircuit: true };
  if (s.startsWith("@/")) return n(SRC + s.slice(2) + ".ts", c);
  try { return await n(s, c); } catch (e) { if (s.startsWith(".") && !/\\.[a-z]+$/.test(s)) return n(s + ".ts", c); throw e; }
}`));

const { POST } = await import("../src/app/api/instagram/publish/route.ts");
const USER = "44444444-4444-4444-8444-444444444444";
const PATHS = [`${USER}/x/1.jpg`, `${USER}/x/2.jpg`];
const req = () => ({ json: async () => ({ paths: PATHS, caption: "글" }) });

function arrange(out, insertFails = false) {
  globalThis.__uid = USER;
  globalThis.__out = out;
  globalThis.__insertFails = insertFails;
  globalThis.__calls = [];
}

test("R6 즉시 게시 성공 + 기록 저장 성공: 첫 장 기록 1회, 그 뒤 썸네일 남기기", async () => {
  arrange({ ok: true, permalink: "https://instagram.com/p/A", username: "tester" });
  const res = await POST(req());
  assert.equal(res.status, 200);
  const rec = globalThis.__calls.filter((c) => c[0] === "record");
  assert.equal(rec.length, 1);
  assert.equal(rec[0][1], USER);
  assert.deepEqual(rec[0][2], PATHS);
  assert.equal(rec[0][3], "https://instagram.com/p/A");
  assert.ok(!Number.isNaN(Date.parse(rec[0][4])));
  assert.deepEqual(globalThis.__calls.map((c) => c[0]), ["record", "keepThumb"]);
});

test("R6 게시 실패: 기록 0, 사본 전부 삭제", async () => {
  arrange({ ok: false, error: "400 bad" });
  const res = await POST(req());
  assert.equal(res.status, 502);
  assert.deepEqual(globalThis.__calls.map((c) => c[0]), ["removeAll"]);
});

test("R6 게시 성공이지만 게시 기록 저장 실패: 기록 0(첫 장도 지워지므로), 사본 전부 삭제", async () => {
  arrange({ ok: true, permalink: "https://instagram.com/p/B", username: "tester" }, true);
  const errs = [];
  const realErr = console.error;
  console.error = (...a) => errs.push(a.join(" "));
  try {
    const res = await POST(req());
    assert.equal(res.status, 200);
    assert.deepEqual(globalThis.__calls.map((c) => c[0]), ["removeAll"]);
  } finally { console.error = realErr; }
});
