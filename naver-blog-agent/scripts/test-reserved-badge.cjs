// 2026-11-24 (CC-BLOG-01, IMPROVEMENTS 표 3번): 예약 발행에 성공한 원고를 보관함에서 「예약 완료 · 11.2 18:00 발행 예정」으로 표시.
// 확장이 예약을 마치면 published_at = 예약 등록 시각, scheduled_at = 실제 발행될 시각이다. 예약 시각이 지나면 다시 「발행완료」.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const ts = require('typescript');
const test = require('node:test');

const src = fs.readFileSync(path.join(__dirname, '../src/lib/reservedBadge.ts'), 'utf8');
const js = ts.transpileModule(src, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText;
const mod = { exports: {} };
vm.runInNewContext(js, { module: mod, exports: mod.exports, Date, Number, String, Math });
// vm 안에서 만든 객체는 프로토타입이 달라 deepEqual이 실패하므로 일반 객체로 바꿔 비교한다
const publishedBadge = (...a) => { const r = mod.exports.publishedBadge(...a); return r && { ...r }; };

const now = Date.parse('2026-11-01T03:00:00Z'); // 한국 시간 11.1 12:00
const reserved = { status: 'published', is_reserved: true, published_at: '2026-11-01T02:55:00Z', scheduled_at: '2026-11-02T09:00:00Z' };

test('reserved post before its time shows the KST schedule', () => {
  assert.deepEqual(publishedBadge(reserved, now), { kind: 'reserved', label: '예약 완료 · 11.2 18:00 발행 예정' });
});

test('after the scheduled time it is just published', () => {
  assert.deepEqual(publishedBadge(reserved, Date.parse('2026-11-02T09:00:01Z')), { kind: 'published', label: '발행완료' });
});

test('ordinary published posts and odd data stay published', () => {
  const plain = { status: 'published', is_reserved: false, published_at: '2026-11-01T02:55:00Z', scheduled_at: null };
  assert.equal(publishedBadge(plain, now).kind, 'published');
  assert.equal(publishedBadge({ ...reserved, scheduled_at: null }, now).kind, 'published');
  assert.equal(publishedBadge({ ...reserved, scheduled_at: 'not a date' }, now).kind, 'published');
  // 예약 시각이 등록 시각보다 앞이면(즉시 발행된 뒤 남은 값) 예약으로 보지 않는다
  assert.equal(publishedBadge({ ...reserved, scheduled_at: '2026-11-01T02:50:00Z' }, now).kind, 'published');
});

test('non-published posts get no badge', () => {
  assert.equal(publishedBadge({ ...reserved, status: 'queued' }, now), null);
});

test('queue page uses the helper for the published badge', () => {
  const page = fs.readFileSync(path.join(__dirname, '../src/app/(dashboard)/queue/page.tsx'), 'utf8');
  assert.match(page, /import \{ nextBadgeChange, publishedBadge \} from "@\/lib\/reservedBadge"/);
  assert.ok(page.includes('publishedBadge(post, Date.now())'));
});

// 2026-11-24 Master msg_837cd011c019: 보관함을 연 채 예약 시각을 넘기면 별도 활동 없이도 배지가 바뀌어야 한다(서버 호출·fetch 주기 증가 없이).
const nextBadgeChange = (...a) => mod.exports.nextBadgeChange(...a);

test('next change is the earliest upcoming reserved time', () => {
  const later = { ...reserved, id: 'b', scheduled_at: '2026-11-03T09:00:00Z' };
  assert.equal(nextBadgeChange([later, reserved], now), Date.parse('2026-11-02T09:00:00Z') - now);
});

test('no timer when nothing will change', () => {
  assert.equal(nextBadgeChange([], now), null);
  assert.equal(nextBadgeChange([{ ...reserved, status: 'queued' }], now), null);
  assert.equal(nextBadgeChange([{ ...reserved, scheduled_at: '2026-11-01T02:59:00Z' }], now), null, 'already passed');
});

test('boundary: one millisecond before and at the scheduled time', () => {
  const at = Date.parse(reserved.scheduled_at);
  assert.equal(nextBadgeChange([reserved], at - 1), 1);
  assert.equal(publishedBadge(reserved, at - 1).kind, 'reserved');
  assert.equal(nextBadgeChange([reserved], at), null);
  assert.equal(publishedBadge(reserved, at).kind, 'published');
});

test('queue page re-renders at the scheduled time without fetching', () => {
  const page = fs.readFileSync(path.join(__dirname, '../src/app/(dashboard)/queue/page.tsx'), 'utf8');
  const start = page.indexOf('// 예약 배지 다시 그리기');
  assert.ok(start > 0, 're-render effect exists');
  const block = page.slice(start, page.indexOf('}, [posts, badgeTick]);', start));
  assert.match(block, /nextBadgeChange\(posts, Date\.now\(\)\)/);
  assert.match(block, /setTimeout\(/);
  assert.match(block, /clearTimeout\(/);
  assert.doesNotMatch(block, /fetch/, 'no server call in the timer');
});
