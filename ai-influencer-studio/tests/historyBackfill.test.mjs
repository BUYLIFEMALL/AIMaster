// 예전 큰 사진의 작은 사진 뒤채움 + 화질별 용량 안내 시험 — 2026-11-23, CC-SNS-01, 주인님 「예전에 저장한 큰 사진도」·「남은 용량 40MB 필요」.
// 저장소는 가짜. ★ 이 시험으로 알 수 없는 것: 배포 환경에서 응답 뒤 작업이 끝까지 도는지.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { importHistoryStore } from "./helpers/importHistoryStore.mjs";
import * as I from "../src/lib/historyImage.ts";

const S = await importHistoryStore();

const U = "11111111-1111-1111-1111-111111111111";
const DIR = `${U}/history`;
function fake(files, over = {}) {
  const log = { list: [], down: [], up: [] };
  const storage = { from: () => ({
    list: async (dir, opts) => { log.list.push([dir, opts]); return over.listFail ? { data: null, error: { message: "x" } } : { data: files.map(([name, size]) => ({ name, metadata: { size } })), error: null }; },
    download: async (path) => { log.down.push(path); return over.downFail === path ? { data: null, error: { message: "x" } } : { data: new Blob(["original"]), error: null }; },
    upload: async (path, bytes, opts) => { log.up.push({ path, opts }); return { error: null }; },
  }) };
  return { log, deps: { admin: { storage }, userId: U, makeThumb: async () => Buffer.from("small") } };
}
const BIG = 5 * 1024 * 1024;

test("300KB 넘고 작은 사진이 없는 것만, 본인 폴더에서", async () => {
  const f = fake([["a.png", BIG], ["b.jpg", BIG], ["b.thumb.jpg", 20000], ["c.jpg", 200 * 1024]]);
  assert.equal(await S.backfillThumbs(f.deps), 1);
  assert.equal(f.log.list[0][0], DIR);
  assert.deepEqual(f.log.down, [`${DIR}/a.png`]);
  assert.equal(f.log.up[0].path, `${DIR}/a.thumb.jpg`);
  assert.equal(f.log.up[0].opts.upsert, false);
});

test("한 번에 3장까지, 40MB 넘는 파일·모르는 형식은 건너뜀", async () => {
  const f = fake([["huge.png", 41 * 1024 * 1024], ["x.gif", BIG], ["1.png", BIG], ["2.png", BIG], ["3.webp", BIG], ["4.jpg", BIG]]);
  assert.equal(await S.backfillThumbs(f.deps), 3);
  assert.deepEqual(f.log.down, ["1.png", "2.png", "3.webp"].map((n) => `${DIR}/${n}`));
});

test("실패해도 던지지 않고 다음 사진을 계속", async () => {
  assert.equal(await S.backfillThumbs(fake([], { listFail: true }).deps), 0);
  const f = fake([["a.png", BIG], ["b.png", BIG]], { downFail: `${DIR}/a.png` });
  assert.equal(await S.backfillThumbs(f.deps), 1);
  assert.equal(f.log.up[0].path, `${DIR}/b.thumb.jpg`);
});

test("용량 안내: 화면과 서버가 같은 값", () => {
  assert.equal(I.storageNeedLabel("4K"), "4K는 생성 전에 저장공간이 40MB 이상 남아 있어야 합니다.");
  assert.equal(I.storageNeedLabel("2K"), "2K는 생성 전에 저장공간이 12MB 이상 남아 있어야 합니다.");
  for (const q of ["1K", "", undefined, "8K"]) assert.equal(I.storageNeedLabel(q), "");
  const read = (f) => readFileSync(new URL(`../src/${f}`, import.meta.url), "utf8");
  assert.match(read("lib/generatedHistory.ts"), /import \{ RESERVE_BYTES \} from "\.\/historyImage"/);
  assert.match(read("components/ControlPanel.tsx"), /storageNeedLabel\(config\.quality\)/);
  assert.match(read("app/api/history/route.ts"), /after\(/);
});
