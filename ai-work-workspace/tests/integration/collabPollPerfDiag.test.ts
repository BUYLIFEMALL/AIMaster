// 협업 확인(collabPoll) 성능 진단 — WS-COLLABPOLL-LOCAL-MEASURE A1(Master msg_d5c28b92e40d). 측정만, 제품 수정 없음.
// 2026-11-20 운영 v1.64에서 약 0.5MB 노션 ZIP 가져오기(블록 약 2,900개) 직후 collabPoll이 300초 제한으로 4번 504가 났다.
// 가져오기 전의 오래된 lsn으로 부를 때 변경을 최대 500개 따라잡으며 레코드마다 동기 질의를 하는지, 그 호출 수·시간을 잰다.
// 평소 시험 묶음에서는 돌지 않는다: COLLAB_PERF=1 일 때만. 결과 줄은 화면과 COLLAB_PERF_OUT 파일(있으면)에 남긴다.
// DB는 로컬 전용 fixture의 **실제 Postgres**(같은 PC, Supabase 연결 풀·네트워크 왕복 없음) — 호출 수는 운영과 같은 코드라 비교할 수 있지만
// 시간은 운영보다 훨씬 짧게 나온다. 자료는 모두 합성 값이다. 계측은 importPerfDiag.test.ts와 같은 방식(DB 다리 함수 감싸기).
import { appendFileSync, existsSync, rmSync } from 'node:fs';
import { spawn } from 'node:child_process';
import { resolve } from 'node:path';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { setupLocalDb } from '../setup-local-db.mjs';

const stat = { on: false, calls: 0, ms: 0, by: new Map<string, { n: number; ms: number }>() };
// A2(Master msg_adabfdbabc93): 협업 확인 처리기가 실제로 도는 동안의 질의(collab)와 그 밖(같은 프로세스의 가져오기 등)을 나눠 센다
// A3(Master msg_62f2dacd7a04): 가져오기 응답 뒤 남는 질의를 하나씩 — 시각·문장 모양·호출 경로(우리 소스 프레임 3개)
const trace = { on: false, t0: 0, rows: [] as { t: number; ms: number; sql: string; stack: string }[] };
const srcFrames = () => (new Error().stack ?? '').split('\n').slice(1)
  .filter((l) => /[\\/]src[\\/]/.test(l) && !/pg[\\/]bridge|[\\/]db\.ts/.test(l))
  .slice(0, 3).map((l) => l.trim().replace(/^at /, '').replace(/\(?[A-Za-z]:.*?[\\/]src[\\/]/, 'src/').replace(/:\d+\)?$/, '').replace(/\)$/, '')).join(' < ');
const split = { active: false, collab: { calls: 0, ms: 0 }, other: { calls: 0, ms: 0 }, start: 0, end: 0, importDone: false, post: { calls: 0, ms: 0, by: new Map<string, { n: number; ms: number }>() } };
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
      if (trace.on) trace.rows.push({ t: t - trace.t0, ms: d, sql: shape(String(a[0])), stack: srcFrames() });
      const bucket = split.active ? split.collab : split.other;
      bucket.calls++;
      bucket.ms += d;
      // 가져오기 응답이 끝난 뒤(협업 확인 밖)에 이어진 질의는 따로 문장 모양별로 센다
      if (!split.active && split.importDone) {
        split.post.calls++;
        split.post.ms += d;
        const pk = shape(String(a[0]));
        const pe = split.post.by.get(pk) ?? { n: 0, ms: 0 };
        pe.n++;
        pe.ms += d;
        split.post.by.set(pk, pe);
      }
      const k = shape(String(a[0]));
      const e = stat.by.get(k) ?? { n: 0, ms: 0 };
      e.n++;
      e.ms += d;
      stat.by.set(k, e);
    }
  };
  return { ...real, querySync: wrap(real.querySync), execSync: wrap(real.execSync) };
});
// 협업 확인 처리기가 실제로 시작·끝난 시각을 남긴다(제품 코드는 그대로, 시험에서만 감쌈)
vi.mock('../../src/server/collabPoll.ts', async (orig) => {
  const real = (await orig()) as Record<string, any>;
  const inner = real.collabHandlers.collabPoll;
  return {
    ...real,
    collabHandlers: {
      ...real.collabHandlers,
      collabPoll(ctx: unknown, input: unknown) {
        split.start = performance.now();
        split.active = true;
        try {
          return inner(ctx, input);
        } finally {
          split.active = false;
          split.end = performance.now();
        }
      },
    },
  };
});

const ON = process.env.COLLAB_PERF === '1';
/** 별도 프로세스 시험에서 가져오기만 하는 자식 프로세스 역할 — 부모가 만든 DB를 지우지 않는다 */
const IMPORTER = process.env.COLLAB_PERF_ROLE === 'importer';
const STANDALONE = Number(process.env.COLLAB_PERF_PAGES ?? 570);
const ROWS = Number(process.env.COLLAB_PERF_ROWS ?? 1730);
process.env.AWW_DATABASE_URL = await setupLocalDb({ reset: !IMPORTER });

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

const OUT = (line: unknown) => {
  const t = JSON.stringify(line);
  console.log(t);
  if (process.env.COLLAB_PERF_OUT) appendFileSync(process.env.COLLAB_PERF_OUT, `${t}\n`);
};
/** 이벤트 루프가 막힌 시간: 10ms마다 깨어나야 할 타이머가 얼마나 늦었는지 */
function lagMonitor() {
  let last = performance.now();
  let max = 0;
  let blocked = 0;
  const id = setInterval(() => {
    const now = performance.now();
    const late = now - last - 10;
    if (late > max) max = late;
    if (late > 50) blocked += late;
    last = now;
  }, 10);
  return () => {
    clearInterval(id);
    return { 최대지연ms: Math.round(max), 막힌합계ms: Math.round(blocked) };
  };
}
const resetSplit = () => Object.assign(split, { active: false, collab: { calls: 0, ms: 0 }, other: { calls: 0, ms: 0 }, start: 0, end: 0, importDone: false, post: { calls: 0, ms: 0, by: new Map() } });
const r0 = (n: number) => Math.round(n);

describe.skipIf(!ON || IMPORTER)('collabPoll 성능 진단(로컬 실제 PG)', () => {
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

  /** 가져오기 시작 260ms 뒤 도착하도록 협업 확인(가져오기 전 lsn)을 예약하고, 예약·실제 시작·끝과 질의를 잰다 */
  const DELAY = 260;
  async function collabAt(planned: number, lsn: number) {
    const fired = await new Promise<number>((res) => setTimeout(() => res(performance.now()), Math.max(0, planned - performance.now())));
    const r = await runtime.runRpc('collabPoll', { pageId, lsn }, owner);
    const done = performance.now();
    return { r, planned, fired, start: split.start, end: split.end, done, collab: { ...split.collab } };
  }
  const caught = (lsn: number, b: any) => changesBetween(lsn, b.lsn);

  it('같은 프로세스 중첩: 큰 가져오기 시작 260ms 뒤 협업 확인 — 이벤트 루프 대기와 DB 대기를 나눔, 끝나고 무부하 비교', async () => {
    const before = maxLsn();
    const buf = zip.writeZip(synthetic(STANDALONE, ROWS, 'P'));
    const up = db.withRequestCache(() => files.storeFile('same.zip', buf, owner.id, spaceId, 'application/zip'));
    resetSplit();
    stat.calls = 0;
    stat.ms = 0;
    stat.by.clear();
    stat.on = true;
    const stopLag = lagMonitor();
    const t0 = performance.now();
    let importEnd = 0;
    const pImport = runtime.runRpc('importFiles', { spaceId, parent: { kind: 'private' }, files: [{ name: 'same.zip', url: up.url }] }, owner).then((r) => { importEnd = performance.now(); split.importDone = true; return r; });
    const pCollab = collabAt(t0 + DELAY, before);
    const [imp, col] = await Promise.all([pImport, pCollab]);
    const lag = stopLag();
    stat.on = false;
    expect(imp.status).toBe(200);
    expect(col.r.status).toBe(200);
    OUT({
      측정: '같은프로세스-중첩', 가져오기ms: r0(importEnd - t0), 가져오기동기호출: split.other.calls, 가져오기DBms: r0(split.other.ms),
      협업_예약시각ms: DELAY, 협업_타이머발화ms: r0(col.fired - t0), 협업_처리기시작ms: r0(col.start - t0), 협업_처리기끝ms: r0(col.end - t0), 협업_응답ms: r0(col.done - t0),
      협업_이벤트루프대기ms: r0(col.start - col.planned), 협업_처리기안ms: r0(col.end - col.start), 협업_DB호출: col.collab.calls, 협업_DBms: r0(col.collab.ms),
      협업_가져오기끝보다늦게시작: col.start >= importEnd, 협업_따라잡은변경: caught(before, col.r.body), 이벤트루프: lag,
      가져오기응답뒤_협업전_동기호출: split.post.calls, 가져오기응답뒤_DBms: r0(split.post.ms),
      가져오기응답뒤_문장상위: [...split.post.by.entries()].sort((a, z) => z[1].n - a[1].n).slice(0, 8).map(([k, v]) => ({ 문장: k, 횟수: v.n, ms: r0(v.ms) })),
    });
    resetSplit();
    stat.on = true;
    const base = await collabAt(performance.now(), before);
    stat.on = false;
    OUT({ 측정: '같은프로세스-무부하(같은 자료, 끝난 뒤)', 협업_이벤트루프대기ms: r0(base.start - base.planned), 협업_처리기안ms: r0(base.end - base.start), 협업_DB호출: base.collab.calls, 협업_DBms: r0(base.collab.ms), 협업_따라잡은변경: caught(before, base.r.body) });
  }, 900_000);

  it('별도 프로세스 중첩: 다른 프로세스가 큰 가져오기를 하는 동안 협업 확인 — 이벤트 루프는 따로, DB만 공유', async () => {
    const before = maxLsn();
    const mark = resolve(process.env.COLLAB_PERF_MARK_DIR ?? process.cwd(), `collab-perf-mark-${Date.now()}`);
    rmSync(mark, { force: true });
    const cli = ['node_modules/vitest/vitest.mjs', '../node_modules/vitest/vitest.mjs'].map((r) => resolve(process.cwd(), r)).find((f) => existsSync(f))!;
    const cfg = ['tests/vitest.config.mjs', 'vitest.config.mjs'].map((r) => resolve(process.cwd(), r)).find((f) => existsSync(f))!;
    const child = spawn(process.execPath, [cli, 'run', '--config', cfg, 'integration/collabPollPerfDiag.test.ts'], {
      env: { ...process.env, COLLAB_PERF: '1', COLLAB_PERF_ROLE: 'importer', COLLAB_PERF_SPACE: spaceId, COLLAB_PERF_MARK: mark, COLLAB_PERF_OWNER: JSON.stringify(owner) },
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    let childOut = '';
    child.stdout.on('data', (d) => { childOut += d; });
    child.stderr.on('data', (d) => { childOut += d; });
    const exited = new Promise<number>((res) => child.on('exit', (c) => res(c ?? -1)));
    // 자식이 가져오기를 막 시작했다는 표시를 기다린다
    const waitStart = performance.now();
    while (!existsSync(mark)) {
      if (performance.now() - waitStart > 180_000) throw new Error('자식 프로세스가 시작하지 않음');
      await new Promise((r) => setTimeout(r, 20));
    }
    const t0 = performance.now();
    resetSplit();
    stat.on = true;
    const stopLag = lagMonitor();
    const col = await collabAt(t0 + DELAY, before);
    const lag = stopLag();
    stat.on = false;
    const code = await exited;
    rmSync(mark, { force: true });
    expect(code, childOut.slice(-1500)).toBe(0);
    OUT({
      측정: '별도프로세스-중첩', 협업_예약시각ms: DELAY, 협업_이벤트루프대기ms: r0(col.start - col.planned), 협업_처리기안ms: r0(col.end - col.start),
      협업_DB호출: col.collab.calls, 협업_DBms: r0(col.collab.ms), 협업_따라잡은변경: caught(before, col.r.body), 이벤트루프: lag,
      비고: '가져오기 결과 줄(측정=별도프로세스-가져오기)은 자식 프로세스가 같은 파일에 남김',
    });
    resetSplit();
    stat.on = true;
    const base = await collabAt(performance.now(), before);
    stat.on = false;
    OUT({ 측정: '별도프로세스-무부하(같은 자료, 끝난 뒤)', 협업_처리기안ms: r0(base.end - base.start), 협업_DB호출: base.collab.calls, 협업_DBms: r0(base.collab.ms), 협업_따라잡은변경: caught(before, base.r.body) });
  }, 900_000);
});

// A3: 깨끗한 새 프로세스에서 큰 가져오기 1번 → 응답 뒤 남는 작업을 호출 경로·문장·기간으로 귀속(다른 시험과 함께 돌리지 않는다: -t로 이것만)
describe.skipIf(!ON || IMPORTER)('collabPoll 진단 — 가져오기 응답 뒤 남는 작업', () => {
  it('응답 뒤 작업 귀속', async () => {
    runtime = await import('../../src/server/runtime');
    db = await import('../../src/litpage/server/db.ts');
    files = await import('../../src/litpage/server/content/files.ts');
    zip = await import('../../src/litpage/server/content/zip.ts');
    await runtime.runRpc('loadAccountData', {}, owner);
    const w = await runtime.runRpc('createWorkspace', { name: '응답 뒤 작업' }, owner);
    spaceId = (w.body as any).spaceId ?? (w.body as any).space?.id ?? (w.body as any).id;
    const buf = zip.writeZip(synthetic(STANDALONE, ROWS, 'T'));
    const up = db.withRequestCache(() => files.storeFile('trace.zip', buf, owner.id, spaceId, 'application/zip'));
    const tStart = performance.now();
    const r = await runtime.runRpc('importFiles', { spaceId, parent: { kind: 'private' }, files: [{ name: 'trace.zip', url: up.url }] }, owner);
    const importMs = performance.now() - tStart;
    expect(r.status).toBe(200);
    // 응답 시점부터 질의 추적 + 이벤트 루프 지연. 질의가 20초 동안 없거나 최대 180초가 지나면 멈춘다
    trace.rows = [];
    trace.t0 = performance.now();
    trace.on = true;
    stat.on = true;
    const stopLag = lagMonitor();
    // 최대 메모리(1초 표본, 2026-11-20 WS-IDLE-SNAPSHOT-STAGE1 측정)
    let heapMax = process.memoryUsage().heapUsed;
    let rssMax = process.memoryUsage().rss;
    const memId = setInterval(() => { const m = process.memoryUsage(); heapMax = Math.max(heapMax, m.heapUsed); rssMax = Math.max(rssMax, m.rss); }, 1000);
    const blocks: { at: number; ms: number }[] = [];
    let last = performance.now();
    const tick = setInterval(() => { const now = performance.now(); const late = now - last - 10; if (late > 50) blocks.push({ at: r0(now - late - trace.t0), ms: r0(late) }); last = now; }, 10);
    for (;;) {
      await new Promise((res) => setTimeout(res, 1000));
      const now = performance.now() - trace.t0;
      const lastQ = trace.rows.length ? trace.rows[trace.rows.length - 1].t : 0;
      if (now - lastQ > 20_000 || now > 180_000) break;
    }
    clearInterval(tick);
    clearInterval(memId);
    const lag = stopLag();
    trace.on = false;
    stat.on = false;
    // 호출 경로(첫 프레임 기준)별 묶음
    const groups = new Map<string, { n: number; ms: number; first: number; last: number; sqls: Map<string, number> }>();
    for (const q of trace.rows) {
      const key = q.stack || '(소스 프레임 없음)';
      const g = groups.get(key) ?? { n: 0, ms: 0, first: q.t, last: q.t, sqls: new Map() };
      g.n++;
      g.ms += q.ms;
      g.last = q.t;
      g.sqls.set(q.sql, (g.sqls.get(q.sql) ?? 0) + 1);
      groups.set(key, g);
    }
    OUT({
      측정: '응답뒤작업-요약', 가져오기ms: r0(importMs), 응답뒤_질의수: trace.rows.length, 응답뒤_DBms: r0(trace.rows.reduce((a, q) => a + q.ms, 0)),
      응답뒤_첫질의ms: trace.rows.length ? r0(trace.rows[0].t) : null, 응답뒤_마지막질의ms: trace.rows.length ? r0(trace.rows[trace.rows.length - 1].t) : null,
      이벤트루프: lag, 막힌구간: blocks.slice(0, 20), 비고: '시각은 가져오기 응답 시점 기준 ms. 질의마다 호출 경로를 떠서 측정 자체가 조금 느려짐',
    });
    // 유휴 버전 주기별: 경로에 유휴 버전 함수가 있는 질의를 5초 넘게 끊기는 곳에서 나눠 한 주기로 묶는다(전후 코드 모두 같은 방법)
    const idleRows = trace.rows.filter((q) => /idleSnapshot|judgeIdleSnapshot|scanIdleActivity|snapshotIfChanged/.test(q.stack));
    const ticks: { start: number; end: number; n: number; ms: number }[] = [];
    for (const q of idleRows) {
      const cur = ticks[ticks.length - 1];
      if (cur && q.t - cur.end < 5_000) { cur.end = q.t; cur.n++; cur.ms += q.ms; } else ticks.push({ start: q.t, end: q.t, n: 1, ms: q.ms });
    }
    const memMb = (b: number) => +(b / 1048576).toFixed(1);
    OUT({
      측정: '유휴버전-주기별', 주기수: ticks.length, 주기당질의: ticks.map((t) => t.n), 주기당DBms: ticks.map((t) => r0(t.ms)), 주기길이ms: ticks.map((t) => r0(t.end - t.start)),
      최대heapMB: memMb(heapMax), 최대rssMB: memMb(rssMax),
    });
    const pagesMod: any = await import('../../src/litpage/server/api/modules/pages.ts');
    if (typeof pagesMod.idleSnapshotTickHistory === 'function') {
      const hist = (pagesMod.idleSnapshotTickHistory() as any[]).slice(-40);
      OUT({
        측정: '유휴버전-대기목록구간', 주기: hist.map((h) => ({
          복구: h.recoveryTick, 절단점: h.cut, 조회행: h.scanned, 등록: h.registered, 시도: h.attempts, 대기: h.queueSize, 최장대기ms: h.oldestWaitMs,
          조회ms: r0(h.ms.scan), 변환ms: r0(h.ms.convert), 등록ms: r0(h.ms.register), 정렬ms: r0(h.ms.sort), 판정ms: r0(h.ms.judge), 전체ms: r0(h.ms.total),
        })),
      });
      // 실제 쪽 판정의 결과 종류·시간 분포(측정 창 안의 모든 판정, 2026-11-20 A2 Master msg_42cf11089aa4)
      const kinds: Record<string, number> = {};
      const per: number[] = [];
      for (const h of hist) {
        for (const [, r] of h.evaluated ?? []) kinds[r] = (kinds[r] ?? 0) + 1;
        for (const ms of h.judgeMs ?? []) per.push(ms);
      }
      per.sort((x, y) => x - y);
      const pct = (q: number) => (per.length ? +per[Math.min(per.length - 1, Math.floor(q * per.length))].toFixed(2) : null);
      const judged = hist.filter((h) => !h.recoveryTick && h.ok);
      const avgAttempts = judged.length ? judged.reduce((n, h) => n + h.attempts, 0) / judged.length : 0;
      const lastQ = hist.length ? hist[hist.length - 1].queueSize : 0;
      OUT({
        측정: '유휴버전-판정분포', 판정수: per.length, 결과종류: kinds,
        쪽판정ms: { p50: pct(0.5), p90: pct(0.9), p99: pct(0.99), 최대: per.length ? +per[per.length - 1].toFixed(2) : null, 합계: +per.reduce((x, y) => x + y, 0).toFixed(1) },
        주기평균시도: +avgAttempts.toFixed(1), 마지막대기: lastQ,
        추정_한바퀴분: avgAttempts ? +((lastQ / avgAttempts) * 15 / 60).toFixed(1) : null,
        비고: '추정_한바퀴분 = 마지막 대기 ÷ 판정 주기 평균 시도 × 15초 — 측정값이 아니라 추정',
      });
    }
    for (const [k, g] of [...groups.entries()].sort((a, z) => z[1].ms - a[1].ms).slice(0, 12)) {
      OUT({ 측정: '응답뒤작업-경로별', 경로: k, 질의수: g.n, DBms: r0(g.ms), 시작ms: r0(g.first), 끝ms: r0(g.last), 문장: [...g.sqls.entries()].sort((a, z) => z[1] - a[1]).slice(0, 4).map(([q, n]) => `${q} ×${n}`) });
    }
  }, 600_000);
});

// 유휴 버전 대기 목록 — 초기 대기 집단의 첫 평가까지 1회 관측(2026-11-20 WS-IDLE-SNAPSHOT-STAGE1-LAP A1, Master msg_a0c529c33d94)
// + 편집 우선 차선 관측(2026-11-20 WS-IDLE-SNAPSHOT-EDIT-PRIORITY-LAP A1, Master msg_76ddcadd61fc).
// COLLAB_PERF=1 과 COLLAB_PERF_LAP=1 일 때만. 종료점: 초기 집단이 모두 한 번 시도되고 편집 5쪽의 새 버전이 모두 관측됨, 또는 25분 상한.
// 제품 코드는 바꾸지 않고 주기 계수만 읽는다. 관측용 질의(스냅숏 확인)는 부하 계수에서 뺀다.
describe.skipIf(!ON || IMPORTER || process.env.COLLAB_PERF_LAP !== '1')('유휴 버전 첫 바퀴 관측(로컬 실제 PG)', () => {
  it('초기 대기 집단의 첫 평가 지연·미평가 수, 중간 소량 편집의 실제 새 버전 지연', async () => {
    runtime = await import('../../src/server/runtime');
    db = await import('../../src/litpage/server/db.ts');
    files = await import('../../src/litpage/server/content/files.ts');
    zip = await import('../../src/litpage/server/content/zip.ts');
    const pagesMod: any = await import('../../src/litpage/server/api/modules/pages.ts');
    await runtime.runRpc('loadAccountData', {}, owner);
    const w = await runtime.runRpc('createWorkspace', { name: '첫 바퀴 관측' }, owner);
    spaceId = (w.body as any).spaceId ?? (w.body as any).space?.id ?? (w.body as any).id;
    const CAP_MS = 25 * 60_000;
    const EDIT_AT_MS = 120_000;
    const before = new Set<string>(pagesMod.idleSnapshotQueueOrder());
    const buf = zip.writeZip(synthetic(STANDALONE, ROWS, 'L'));
    const up = db.withRequestCache(() => files.storeFile('lap.zip', buf, owner.id, spaceId, 'application/zip'));
    const startedAt = new Date().toISOString();
    const r = await runtime.runRpc('importFiles', { spaceId, parent: { kind: 'private' }, files: [{ name: 'lap.zip', url: up.url }] }, owner);
    expect(r.status).toBe(200);
    const t0 = performance.now(); // 가져오기 응답 시점
    const at = () => performance.now() - t0;
    // 부하 계수: 응답 뒤 모든 DB 호출(관측용 질의는 잠시 끄고 뺀다)
    stat.calls = 0;
    stat.ms = 0;
    stat.by.clear();
    stat.on = true;
    const quiet = <T,>(fn: () => T): T => { stat.on = false; try { return fn(); } finally { stat.on = true; } };
    let prev = pagesMod.idleSnapshotTickStats();
    let prevCalls = 0;
    let population: string[] | null = null;
    let regAt = 0;
    const firstEval = new Map<string, { t: number; result: string; lane: string }>();
    const ticks: any[] = [];
    let heapMax = 0;
    let rssMax = 0;
    type Edit = { id: string; pos: number; title: string; t: number; wall: number; preSnapId: string | null; snapT: number | null; snapId: string | null; snapCreated: number | null;
      events: { t: number; result: string; lane: string }[]; writtenT: number | null; writtenLane: string | null };
    const edits: Edit[] = [];
    let lastSnapCheck = 0;
    const snapOf = (id: string) => quiet(() => db.withRequestCache(() => db.db.prepare('SELECT id, created_time, data FROM snapshots WHERE page_id = ? ORDER BY created_time DESC LIMIT 1').get(id) as any));
    let endReason = '25분 상한';
    for (;;) {
      await new Promise((res) => setTimeout(res, 500));
      const m = process.memoryUsage();
      heapMax = Math.max(heapMax, m.heapUsed);
      rssMax = Math.max(rssMax, m.rss);
      const s = pagesMod.idleSnapshotTickStats();
      if (s && s !== prev) {
        prev = s;
        const t = at();
        ticks.push({
          t: r0(t), ok: s.ok, rec: s.recoveryTick, cut: s.cut, cutP: s.cutP, reg: s.registered, acc: s.acceptedActivity,
          att: s.attempts, attB: s.attemptsB, attP: s.attemptsP, skip: s.skipped, q: s.queueSize, pq: s.prioritySize, wait: s.oldestWaitMs,
          prepare: s.ms.prepare, scan: s.ms.scan, convert: s.ms.convert, register: s.ms.register, sort: s.ms.sort, judge: s.ms.judge, total: s.ms.total,
          dbCalls: stat.calls - prevCalls, // 직전 관측 이후(주기 하나 + 그 사이 다른 서버 작업)
        });
        prevCalls = stat.calls;
        if (!population && s.registered > 0) {
          population = (pagesMod.idleSnapshotQueueOrder() as string[]).filter((id) => !before.has(id));
          regAt = t;
        }
        const pop = population ? new Set(population) : null;
        s.evaluated.forEach(([id, res]: [string, string], k: number) => {
          const lane = s.lanes?.[k] ?? '?';
          if (pop?.has(id) && !firstEval.has(id)) firstEval.set(id, { t, result: res, lane });
          for (const e of edits) {
            if (e.id !== id) continue;
            e.events.push({ t: r0(t), result: res, lane });
            if (res === 'written' && e.writtenT === null && t >= e.t) { e.writtenT = t; e.writtenLane = lane; }
          }
        });
      }
      // 중간 소량 편집: 등록 뒤 2분에, 대기 위치 10·30·50·70·90%의 쪽 제목을 실제 편집 경로로 바꾼다(편집 전 최신 버전 ID 기록)
      if (population && !edits.length && at() - regAt >= EDIT_AT_MS) {
        for (const frac of [0.1, 0.3, 0.5, 0.7, 0.9]) {
          const pos = Math.floor(population.length * frac);
          const id = population[pos];
          const title = `첫바퀴 편집 ${pos} ${id.slice(0, 8)}`;
          const pre = snapOf(id);
          stat.on = false; // 편집 RPC는 관측 동작 — 부하 계수에서 뺀다(비동기라 끝날 때까지 끔)
          const res = await (() => runtime.runRpc('applyChanges', {
            transactions: [{ id: crypto.randomUUID(), spaceId, operations: [{ pointer: { table: 'block', id, spaceId }, path: ['properties', 'title'], command: 'set', args: [[title]] }] }],
          }, owner))();
          stat.on = true;
          expect(res.status).toBe(200);
          edits.push({ id, pos, title, t: at(), wall: Date.now(), preSnapId: pre?.id ?? null, snapT: null, snapId: null, snapCreated: null, events: [], writtenT: null, writtenLane: null });
        }
      }
      // 편집한 쪽의 새 버전: 5초마다 — 편집 전과 다른 버전 ID이고 정확한 새 제목이 들어 있는 버전이 처음 보인 시각
      if (edits.length && at() - lastSnapCheck >= 5_000) {
        lastSnapCheck = at();
        for (const e of edits) {
          if (e.snapT !== null) continue;
          const row = snapOf(e.id);
          if (row && row.id !== e.preSnapId && JSON.stringify(JSON.parse(String(row.data))).includes(JSON.stringify(e.title))) {
            e.snapT = at();
            e.snapId = String(row.id);
            e.snapCreated = Number(row.created_time);
          }
        }
      }
      const lapDone = !!population && firstEval.size === population.length;
      const editsDone = edits.length > 0 && edits.every((e) => e.snapT !== null);
      if (lapDone && editsDone) { endReason = '초기 집단 모두 시도 + 편집 5쪽 새 버전 모두 관측'; break; }
      if (at() > CAP_MS) { endReason = '25분 상한'; break; }
    }
    stat.on = false;
    const endedAt = new Date().toISOString();
    const total = population?.length ?? 0;
    const delays = population ? population.filter((id) => firstEval.has(id)).map((id) => firstEval.get(id)!.t - regAt).sort((a, z) => a - z) : [];
    const q = (p: number) => (delays.length ? r0(delays[Math.min(delays.length - 1, Math.floor(p * delays.length))]) : null);
    const kinds: Record<string, number> = {};
    const laneOfFirst: Record<string, number> = {};
    for (const v of firstEval.values()) { kinds[v.result] = (kinds[v.result] ?? 0) + 1; laneOfFirst[v.lane] = (laneOfFirst[v.lane] ?? 0) + 1; }
    const judged = ticks.filter((t) => t.ok && !t.rec && t.att > 0);
    const stat5 = (xs: number[]) => (xs.length ? { 최소: +Math.min(...xs).toFixed(1), 평균: +(xs.reduce((a, b) => a + b, 0) / xs.length).toFixed(1), 최대: +Math.max(...xs).toFixed(1) } : null);
    const sum = (k: string) => ticks.reduce((n, t) => n + (k === 'skip' ? 0 : Number(t[k]) || 0), 0);
    const skipSum = ticks.reduce((acc, t) => { for (const [k, v] of Object.entries(t.skip ?? {})) acc[k] = (acc[k] ?? 0) + (v as number); return acc; }, {} as Record<string, number>);
    OUT({
      측정: '첫바퀴-요약', 관측창: { 시작: startedAt, 끝: endedAt, 가져오기응답뒤ms: r0(at()), 등록주기ms: r0(regAt), 상한ms: CAP_MS },
      종료원인: endReason, // 루프를 빠져나온 실제 분기
      첫바퀴완료: total > 0 && firstEval.size === total, 편집관측완료: edits.length > 0 && edits.every((e) => e.snapT !== null),
      분모_초기대기차집합: total, 첫시도: firstEval.size, 미시도: total - firstEval.size,
      첫시도지연ms_등록주기기준: { p50: q(0.5), p95: q(0.95), 최대: delays.length ? r0(delays[delays.length - 1]) : null },
      첫시도결과: kinds, 첫시도차선: laneOfFirst,
      주기: {
        수: ticks.length, 판정주기: judged.length,
        시도: stat5(judged.map((t) => t.att)), 시도B합: sum('attB'), 시도P합: sum('attP'), 건너뜀합: skipSum,
        준비ms: stat5(ticks.filter((t) => t.ok).map((t) => t.prepare)), 조회ms: stat5(ticks.filter((t) => t.ok).map((t) => t.scan)),
        변환ms: stat5(ticks.filter((t) => t.ok).map((t) => t.convert)), 등록ms: stat5(ticks.filter((t) => t.ok).map((t) => t.register)),
        정렬ms: stat5(ticks.filter((t) => t.rec).map((t) => t.sort)), 판정ms: stat5(judged.map((t) => t.judge)), 전체ms: stat5(ticks.map((t) => t.total)),
        대기B: stat5(ticks.map((t) => t.q)), 대기P: stat5(ticks.map((t) => t.pq)), 최장대기ms_끝: ticks.length ? ticks[ticks.length - 1].wait : null,
      },
      부하: { 응답뒤DB호출: stat.calls, 응답뒤DBms: r0(stat.ms), 관측간격당DB호출: stat5(ticks.slice(1).map((t) => t.dbCalls)), 비고: '관측용 스냅숏 확인·편집 RPC는 제외. 관측 간격 = 직전 주기 관측부터(그 사이 다른 서버 작업 포함)' },
      최대heapMB: +(heapMax / 1048576).toFixed(1), 최대rssMB: +(rssMax / 1048576).toFixed(1),
      편집: edits.map((e) => ({
        대기위치: e.pos, 편집ms: r0(e.t), 편집전버전: e.preSnapId, 새버전: e.snapId, 새버전관측지연ms: e.snapT === null ? null : r0(e.snapT - e.t),
        새버전created_편집뒤ms: e.snapCreated === null ? null : e.snapCreated - e.wall,
        written귀속: e.writtenT !== null ? { 지연ms: r0(e.writtenT - e.t), 차선: e.writtenLane } : null,
        귀속판정: e.writtenT !== null && e.snapT !== null ? '대기 목록 written 이벤트로 확인' : e.snapT !== null ? '새 버전은 있으나 written 이벤트 없음(다른 경로 추정)' : '새 버전 미관측',
        편집뒤판정: e.events.filter((x) => x.t >= r0(e.t)).slice(0, 6),
      })),
      비고: '지연은 실측(0.5초 간격 주기 계수 읽기, 새 버전은 5초 간격 확인). written 귀속은 그 쪽 id의 판정 결과 written이 편집 뒤 처음 나온 주기 관측 시각.',
    });
    OUT({ 측정: '첫바퀴-주기', 주기: ticks });
  }, 30 * 60_000);
});

// 별도 프로세스 시험의 자식: 부모가 만든 공간에 큰 가져오기 하나만 하고 그 동기 질의 수·시간을 남긴다
describe.skipIf(!ON || !IMPORTER)('collabPoll 진단 — 별도 프로세스 가져오기 역할', () => {
  it('큰 가져오기', async () => {
    runtime = await import('../../src/server/runtime');
    db = await import('../../src/litpage/server/db.ts');
    files = await import('../../src/litpage/server/content/files.ts');
    zip = await import('../../src/litpage/server/content/zip.ts');
    const who = JSON.parse(process.env.COLLAB_PERF_OWNER!) as typeof owner;
    spaceId = process.env.COLLAB_PERF_SPACE!;
    await runtime.runRpc('loadAccountData', {}, who);
    const buf = zip.writeZip(synthetic(STANDALONE, ROWS, 'X'));
    const up = db.withRequestCache(() => files.storeFile('other.zip', buf, who.id, spaceId, 'application/zip'));
    resetSplit();
    stat.on = true;
    appendFileSync(process.env.COLLAB_PERF_MARK!, 'start');
    const t0 = performance.now();
    const r = await runtime.runRpc('importFiles', { spaceId, parent: { kind: 'private' }, files: [{ name: 'other.zip', url: up.url }] }, who);
    const ms = performance.now() - t0;
    stat.on = false;
    expect(r.status).toBe(200);
    OUT({ 측정: '별도프로세스-가져오기', 가져오기ms: r0(ms), 가져오기동기호출: split.other.calls, 가져오기DBms: r0(split.other.ms) });
  }, 900_000);
});
