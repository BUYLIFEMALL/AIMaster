// 협업 확인(collabPoll) 성능 진단 — WS-COLLABPOLL-LOCAL-MEASURE A1(Master msg_d5c28b92e40d). 측정만, 제품 수정 없음.
// 2026-11-20 운영 v1.64에서 약 0.5MB 노션 ZIP 가져오기(블록 약 2,900개) 직후 collabPoll이 300초 제한으로 4번 504가 났다.
// 가져오기 전의 오래된 lsn으로 부를 때 변경을 최대 500개 따라잡으며 레코드마다 동기 질의를 하는지, 그 호출 수·시간을 잰다.
// 평소 시험 묶음에서는 돌지 않는다: COLLAB_PERF=1 일 때만. 결과 줄은 화면과 COLLAB_PERF_OUT 파일(있으면)에 남긴다.
// DB는 로컬 전용 fixture의 **실제 Postgres**(같은 PC, Supabase 연결 풀·네트워크 왕복 없음) — 호출 수는 운영과 같은 코드라 비교할 수 있지만
// 시간은 운영보다 훨씬 짧게 나온다. 자료는 모두 합성 값이다. 계측은 importPerfDiag.test.ts와 같은 방식(DB 다리 함수 감싸기).
import { appendFileSync } from 'node:fs';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { setupLocalDb } from '../setup-local-db.mjs';

const stat = { on: false, calls: 0, ms: 0, by: new Map<string, { n: number; ms: number }>() };
const shape = (sql: string) => sql.replace(/\s+/g, ' ').trim().replace(/\$\d+/g, '?').replace(/\((\?,? ?)+\)/g, '(?…)').slice(0, 70);
vi.mock('../../src/litpage/server/pg/bridge.ts', async (orig) => {
  const real = (await orig()) as Record<string, any>;
  const wrap = (fn: (...a: any[]) => any) => (...a: any[]) => {
    if (!stat.on) return fn(...a);
    const t = performance.now();
    try {
      return fn(...a);
    } finally {
      const d = performance.now() - t;
      stat.calls++;
      stat.ms += d;
      const k = shape(String(a[0]));
      const e = stat.by.get(k) ?? { n: 0, ms: 0 };
      e.n++;
      e.ms += d;
      stat.by.set(k, e);
    }
  };
  return { ...real, querySync: wrap(real.querySync), execSync: wrap(real.execSync) };
});

const ON = process.env.COLLAB_PERF === '1';
const STANDALONE = Number(process.env.COLLAB_PERF_PAGES ?? 570);
const ROWS = Number(process.env.COLLAB_PERF_ROWS ?? 1730);
process.env.AWW_DATABASE_URL = await setupLocalDb({ reset: true });

let runtime: typeof import('../../src/server/runtime');
let db: typeof import('../../src/litpage/server/db.ts');
let files: typeof import('../../src/litpage/server/content/files.ts');
let zip: typeof import('../../src/litpage/server/content/zip.ts');
const owner = { id: '8e8e8e8e-8e8e-4e8e-8e8e-8e8e8e8e8e8e', email: 'collab-perf@example.com', name: '측정' };
let spaceId = '';
let pageId = '';

const hex = (i: number) => i.toString(16).padStart(32, '0');
/** 운영 ZIP과 비슷한 모양: 일반 쪽 STANDALONE개(문단 1개씩) + CSV 표 10개(행 합계 ROWS개) */
function synthetic(standalone: number, rows: number, tag: string) {
  const root = `Root${tag} ${hex(7)}`;
  const entries: { name: string; data: string }[] = [];
  const links: string[] = [];
  for (let i = 0; i < standalone; i++) entries.push({ name: `${root}/Page ${tag}-${i} ${hex(200000 + i)}.md`, data: `# Page ${tag}-${i}\n\n합성 문단 ${i}\n` });
  const per = Math.ceil(rows / 10);
  let made = 0;
  for (let d = 0; d < 10 && made < rows; d++) {
    const name = `Table${tag}${d} ${hex(3000 + d)}`;
    const lines = ['Name,Status,Count'];
    for (let r = 0; r < per && made < rows; r++, made++) lines.push(`Row ${tag}-${d}-${r},${r % 2 ? 'Done' : 'Todo'},${r}`);
    entries.push({ name: `${root}/${name}.csv`, data: lines.join('\n') + '\n' });
    links.push(`[${name}](${encodeURIComponent(root)}/${encodeURIComponent(name)}.csv)`);
  }
  entries.unshift({ name: `${root}.md`, data: `# Root ${tag}\n\n${links.join('\n\n')}\n` });
  return entries;
}

async function importZip(entries: { name: string; data: string }[], label: string) {
  const buf = zip.writeZip(entries);
  const up = db.withRequestCache(() => files.storeFile(`${label}.zip`, buf, owner.id, spaceId, 'application/zip'));
  const r = await runtime.runRpc('importFiles', { spaceId, parent: { kind: 'private' }, files: [{ name: `${label}.zip`, url: up.url }] }, owner);
  expect(r.status, JSON.stringify(r.body).slice(0, 200)).toBe(200);
  return r.body as any;
}
const maxLsn = () => Number((db.db.prepare('SELECT MAX(lsn) AS m FROM changes WHERE space_id = ?').get(spaceId) as { m: number }).m);
const changesBetween = (a: number, b: number) => Number((db.db.prepare('SELECT count(*)::int AS n FROM changes WHERE space_id = ? AND lsn > ? AND lsn <= ?').get(spaceId, a, b) as { n: number }).n);

/** collabPoll 한 번을 재고 한 줄로 남긴다 */
async function poll(label: string, lsn: number) {
  stat.calls = 0;
  stat.ms = 0;
  stat.by.clear();
  stat.on = true;
  const t = performance.now();
  const r = await runtime.runRpc('collabPoll', { pageId, lsn }, owner);
  const total = performance.now() - t;
  stat.on = false;
  expect(r.status).toBe(200);
  const b = r.body as any;
  const records = Object.entries(b.recordMap ?? {}).filter(([k]) => k !== '__version__').reduce((n, [, v]) => n + Object.keys(v as object).length, 0);
  const top = [...stat.by.entries()].sort((a, z) => z[1].n - a[1].n).slice(0, 6).map(([k, v]) => ({ 문장: k, 횟수: v.n, ms: Math.round(v.ms) }));
  const line = {
    측정: label, 요청lsn: lsn, 돌려준lsn: b.lsn, 그사이변경: lsn ? changesBetween(lsn, maxLsn()) : null, 이번에따라잡은변경: lsn ? changesBetween(lsn, b.lsn) : 0,
    담은레코드: records, 전체ms: Math.round(total), DB호출: stat.calls, DBms: Math.round(stat.ms), DB밖ms: Math.round(total - stat.ms),
    변경당호출: lsn && b.lsn > lsn ? +(stat.calls / Math.max(1, changesBetween(lsn, b.lsn))).toFixed(2) : null,
    응답바이트: Buffer.byteLength(JSON.stringify(b)), 문장상위: top,
  };
  const out = JSON.stringify(line);
  console.log(out);
  if (process.env.COLLAB_PERF_OUT) appendFileSync(process.env.COLLAB_PERF_OUT, `${out}\n`);
  return { body: b, line };
}

describe.skipIf(!ON)('collabPoll 성능 진단(로컬 실제 PG)', () => {
  beforeAll(async () => {
    runtime = await import('../../src/server/runtime');
    db = await import('../../src/litpage/server/db.ts');
    files = await import('../../src/litpage/server/content/files.ts');
    zip = await import('../../src/litpage/server/content/zip.ts');
    await runtime.runRpc('loadAccountData', {}, owner);
    const r = await runtime.runRpc('createWorkspace', { name: '협업 확인 측정' }, owner);
    spaceId = (r.body as any).spaceId ?? (r.body as any).space?.id ?? (r.body as any).id;
    const page = await importZip([{ name: `Watch ${hex(1)}.md`, data: '# 지켜보는 쪽\n\n열어 둔 화면\n' }], 'watch');
    pageId = page.pageIds[0];
    expect(pageId).toBeTruthy();
  });

  it('소량 변경 뒤: 최근 lsn과 오래된 lsn', async () => {
    const before = maxLsn();
    await importZip(synthetic(5, 5, 's'), 'small');
    const now = maxLsn();
    const recent = await poll('소량-최근lsn', now);
    expect(recent.line.이번에따라잡은변경).toBe(0);
    const old = await poll('소량-오래된lsn', before);
    expect(old.body.lsn).toBe(now);
  }, 600_000);

  it(`수천 변경 뒤(일반 쪽 ${STANDALONE}·표 행 ${ROWS}): 최근 lsn · 오래된 lsn 첫 쪽(500건) · 같은 lsn 재요청 · 끝까지 따라잡기`, async () => {
    const before = maxLsn();
    const t = performance.now();
    await importZip(synthetic(STANDALONE, ROWS, 'L'), 'large');
    const importMs = Math.round(performance.now() - t);
    const now = maxLsn();
    const info = JSON.stringify({ 측정: '큰가져오기', 가져오기ms: importMs, 새변경: changesBetween(before, now), 블록수: Number((db.db.prepare("SELECT count(*)::int AS n FROM records WHERE tbl = 'block' AND space_id = ?").get(spaceId) as { n: number }).n) });
    console.log(info);
    if (process.env.COLLAB_PERF_OUT) appendFileSync(process.env.COLLAB_PERF_OUT, `${info}\n`);
    await poll('수천-최근lsn', now);
    const first = await poll('수천-오래된lsn-첫쪽', before);
    expect(first.line.이번에따라잡은변경).toBe(500);
    // 같은 lsn 재요청(응답을 못 받은 화면이 다시 보내는 경우의 로컬 판정): 같은 일을 처음부터 다시 하는지
    const again = await poll('수천-오래된lsn-같은lsn재요청', before);
    expect(again.body.lsn).toBe(first.body.lsn);
    // 끝까지 따라잡기: 500건씩 몇 번 불러야 하는지
    let lsn = first.body.lsn;
    let n = 1;
    let calls = first.line.DB호출;
    let ms = first.line.전체ms;
    while (lsn < now && n < 50) {
      const p = await poll(`수천-따라잡기-${n + 1}번째`, lsn);
      calls += p.line.DB호출;
      ms += p.line.전체ms;
      lsn = p.body.lsn;
      n++;
    }
    const sum = JSON.stringify({ 측정: '따라잡기합계', 부른횟수: n, 합계DB호출: calls, 합계ms: ms, 끝lsn: lsn, 목표lsn: now });
    console.log(sum);
    if (process.env.COLLAB_PERF_OUT) appendFileSync(process.env.COLLAB_PERF_OUT, `${sum}\n`);
    expect(lsn).toBe(now);
  }, 900_000);
});
