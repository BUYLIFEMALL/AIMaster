// 카드뉴스 만들기 → 게시 흐름(v1.87 후보, PLAN_20261207_CARDNEWS_FLOW.md) 시험
// - 보관함 카드 상태 계산(대기 예약 우선 · 실패 · 게시 전 · 작성 중 · 임시저장이 게시 상태를 덮지 않음)
// - 지금 게시 선점(같은 프로젝트 동시 요청 → 최대 한 건, 다른 회원 프로젝트 거부, 다시 게시 = 새 기록·예전 기록 보존)
// - 보관함 상태용 기록 읽기(회원 본인 것만, 대기 예약은 건수 제한 없이)
import test from "node:test";
import assert from "node:assert/strict";
import { summarizePosts, summarizeByProject, projectSteps, cardStatus, EMPTY_SUMMARY } from "../../src/lib/cardnews/projectStatus.ts";
import { claimNowPublish, finishPublish, lastPublishedAt, PUBLISH_STALE_MS, BUSY_MESSAGE, CONFIRM_MESSAGE, NOT_FOUND_MESSAGE } from "../../src/lib/cardnews/instagram/publishLock.ts";
import { loadPostSummaries, parseProjectIds } from "../../src/lib/cardnews/instagram/postSummaries.ts";
import { sanitizeProject } from "../../src/lib/cardnews/sanitize.ts";
import { defaultProject, defaultStyle } from "../../src/lib/cardnews/defaults.ts";

const A = "11111111-1111-1111-1111-111111111111";
const B = "22222222-2222-2222-2222-222222222222";
const P1 = "aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa";
const P2 = "bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb";
const NOW = Date.parse("2026-12-07T05:00:00.000Z");
const iso = (ms) => new Date(ms).toISOString();

// ───────────────────────── 가짜 DB ─────────────────────────
// 문장 하나가 실행될 때 한 번에 적용된다(삽입·수정·삭제·조회). gate가 있으면 문장마다 그 순서를 기다린다(끼어들기 시험).
function fakeDb(tables, gate = null) {
  let seq = 0;
  const run = (fn) => (gate ? gate(fn) : Promise.resolve().then(fn));
  return {
    tables,
    from(table) {
      const rows = (tables[table] ??= []);
      const filters = [];
      let op = "select";
      let payload = null;
      let order = null;
      let lim = Infinity;
      const match = () => rows.filter((r) => filters.every((f) => f(r)));
      const exec = () => {
        if (op === "insert") {
          const row = { id: `00000000-0000-4000-8000-${String(++seq).padStart(12, "0")}`, created_at: payload.updated_at ?? iso(NOW), scheduled_at: null, published_at: null, permalink: null, error_message: null, ...payload };
          rows.push(row);
          return { data: [{ ...row }], error: null };
        }
        let hit = match();
        if (op === "update") {
          hit.forEach((r) => Object.assign(r, payload));
          return { data: hit.map((r) => ({ ...r })), error: null };
        }
        if (op === "delete") {
          for (const r of hit) rows.splice(rows.indexOf(r), 1);
          return { data: null, error: null };
        }
        if (order) hit = [...hit].sort((x, y) => (String(x[order.k]) < String(y[order.k]) ? -1 : 1) * (order.asc ? 1 : -1));
        return { data: hit.slice(0, lim).map((r) => ({ ...r })), error: null };
      };
      const api = {
        insert(p) { op = "insert"; payload = p; return api; },
        update(p) { op = "update"; payload = p; return api; },
        delete() { op = "delete"; return api; },
        select() { return api; },
        eq(k, v) { filters.push((r) => r[k] === v); return api; },
        neq(k, v) { filters.push((r) => r[k] !== v); return api; },
        is(k, v) { filters.push((r) => (r[k] ?? null) === v); return api; },
        in(k, vs) { filters.push((r) => vs.includes(r[k])); return api; },
        gte(k, v) { filters.push((r) => r[k] != null && String(r[k]) >= v); return api; },
        order(k, o) { order = { k, asc: o?.ascending !== false }; return api; },
        limit(n) { lim = n; return api; },
        single() { return run(() => { const r = exec(); return { data: r.data?.[0] ?? null, error: r.data?.length ? null : { message: "no row" } }; }); },
        maybeSingle() { return run(() => { const r = exec(); return { data: r.data?.[0] ?? null, error: null }; }); },
        then(res, rej) { return run(exec).then(res, rej); },
      };
      return api;
    },
  };
}

/** 문장 실행 순서를 무작위로 섞는 조정자(시드 고정) */
function randomGate(seed) {
  let s = seed;
  const rand = () => ((s = (s * 1103515245 + 12345) % 2147483648) / 2147483648);
  const queue = [];
  let draining = false;
  const drain = async () => {
    if (draining) return;
    draining = true;
    // 대기 중인 문장이 모일 시간을 조금 준 뒤 무작위로 하나씩 실행
    for (;;) {
      for (let i = 0; i < 5; i++) await new Promise((r) => setImmediate(r));
      if (!queue.length) break;
      const [job] = queue.splice(Math.floor(rand() * queue.length), 1);
      job.resolve(job.fn());
    }
    draining = false;
  };
  return (fn) => new Promise((resolve) => { queue.push({ fn, resolve }); void drain(); });
}

const project = (userId = A, id = P1) => ({ id, user_id: userId });
const claimInput = (extra = {}) => ({ userId: A, projectId: P1, title: "제목", paths: [`${A}/insta/1.jpg`], caption: "캡션", confirmRepublish: false, now: () => NOW, sleep: () => Promise.resolve(), ...extra });
const published = (extra = {}) => ({ id: "99999999-9999-4999-8999-999999999999", user_id: A, project_id: P1, status: "published", published_at: iso(NOW - 86400000), created_at: iso(NOW - 86400000), updated_at: iso(NOW - 86400000), permalink: "https://instagram.com/p/old", error_message: null, ...extra });

// ───────────────────────── 상태 계산 ─────────────────────────
const post = (status, extra = {}) => ({ status, scheduled_at: null, published_at: null, created_at: iso(NOW - 3600000), permalink: null, error_message: null, ...extra });
const done = { complete: true, readyAt: null };

test("최신 기록이 게시됨이어도 대기 예약이 있으면 「예약됨」 + 지난 게시 정보", () => {
  const s = summarizePosts([
    post("scheduled", { scheduled_at: iso(NOW + 2 * 86400000), created_at: iso(NOW - 7200000) }),
    post("published", { published_at: iso(NOW - 600000), created_at: iso(NOW - 600000), permalink: "https://instagram.com/p/x" }),
    post("scheduled", { scheduled_at: iso(NOW + 86400000), created_at: iso(NOW - 3600000) }),
  ]);
  const st = cardStatus(done, s);
  assert.equal(st.kind, "scheduled");
  assert.equal(st.label, "예약됨");
  assert.equal(st.nextScheduledAt, iso(NOW + 86400000)); // 가장 이른 예약
  assert.equal(st.scheduledCount, 2);
  assert.equal(st.lastPublishedAt, iso(NOW - 600000));
  assert.equal(st.lastPermalink, "https://instagram.com/p/x");
});

test("가장 최근 끝난 기록이 실패면 「실패」 + 사유, 그 뒤 게시되면 「게시됨」", () => {
  const failLater = summarizePosts([
    post("published", { published_at: iso(NOW - 86400000) }),
    post("failed", { created_at: iso(NOW - 600000), error_message: "토큰 만료" }),
  ]);
  const st = cardStatus(done, failLater);
  assert.equal(st.kind, "failed");
  assert.equal(st.failedMessage, "토큰 만료");
  assert.equal(st.lastPublishedAt, iso(NOW - 86400000));

  const pubLater = summarizePosts([
    post("failed", { created_at: iso(NOW - 86400000), error_message: "x" }),
    post("published", { published_at: iso(NOW - 600000) }),
  ]);
  assert.equal(cardStatus(done, pubLater).kind, "published");
  assert.equal(cardStatus(done, pubLater).failedMessage, null);
});

test("예약 실패(예약 시각 기준)도 최근 실패로 본다", () => {
  const s = summarizePosts([
    post("published", { published_at: iso(NOW - 3600000), created_at: iso(NOW - 3600000) }),
    post("failed", { created_at: iso(NOW - 7200000), scheduled_at: iso(NOW - 60000), error_message: "권한 없음" }),
  ]);
  assert.equal(cardStatus(done, s).kind, "failed");
});

test("게시 중이 가장 앞, 취소 기록은 상태에 영향 없음", () => {
  assert.equal(cardStatus(done, summarizePosts([post("publishing"), post("scheduled", { scheduled_at: iso(NOW + 1) })])).kind, "publishing");
  const canceledOnly = summarizePosts([post("canceled", { scheduled_at: iso(NOW + 1) })]);
  assert.deepEqual(canceledOnly, EMPTY_SUMMARY);
  assert.equal(cardStatus(done, canceledOnly).kind, "ready");
});

test("기록이 없으면 완성·임시저장 → 「게시 전」, 아니면 「작성 중」", () => {
  assert.equal(cardStatus({ complete: true, readyAt: null }, null).kind, "ready");
  assert.equal(cardStatus({ complete: false, readyAt: "2026-12-07T01:00:00.000Z" }, null).kind, "ready");
  assert.equal(cardStatus({ complete: false, readyAt: null }, undefined).kind, "draft");
  assert.equal(cardStatus({ complete: false, readyAt: null }, null).label, "작성 중");
});

test("임시저장 표시는 게시됨·예약됨·실패를 덮지 않는다", () => {
  const ready = { complete: true, readyAt: iso(NOW) };
  assert.equal(cardStatus(ready, summarizePosts([post("published", { published_at: iso(NOW - 86400000) })])).kind, "published");
  assert.equal(cardStatus(ready, summarizePosts([post("scheduled", { scheduled_at: iso(NOW + 86400000) })])).kind, "scheduled");
  assert.equal(cardStatus(ready, summarizePosts([post("failed", { error_message: "x" })])).kind, "failed");
});

test("단계 판정 — 작성 중은 안 끝난 첫 단계, 임시저장은 5단계 끝", () => {
  const base = defaultStyle();
  const empty = projectSteps({ ...defaultProject() }, base);
  assert.deepEqual(empty.done, [false, false, false, false, false]);
  assert.equal(empty.firstIncomplete, 1);
  assert.equal(empty.complete, false);

  const p = defaultProject();
  p.plan.topic = "절세 팁";
  p.pages = [{ id: "a", headline: "제목1", sub: "" }, { id: "b", headline: "", sub: "" }];
  assert.equal(projectSteps(p, base).firstIncomplete, 2);

  p.pages[1].headline = "제목2";
  const copied = projectSteps(p, base);
  assert.equal(copied.complete, true);
  assert.deepEqual(copied.done, [true, true, false, false, false]); // 디자인을 안 바꿨고 배경·게시 준비 전

  p.readyAt = iso(NOW);
  const ready = projectSteps(p, base);
  assert.equal(ready.done[2], true);
  assert.equal(ready.done[4], true);
  assert.equal(ready.readyAt, iso(NOW));

  p.pages = p.pages.map((x) => ({ ...x, imageUrl: "https://x/y.png" }));
  assert.equal(projectSteps(p, base).done[3], true);
});

test("프로젝트별로 묶고 프로젝트 없는 기록은 뺀다", () => {
  const m = summarizeByProject([
    { ...post("scheduled", { scheduled_at: iso(NOW + 1) }), project_id: P1 },
    { ...post("published", { published_at: iso(NOW) }), project_id: P2 },
    { ...post("published", { published_at: iso(NOW) }), project_id: null },
  ]);
  assert.deepEqual(Object.keys(m).sort(), [P1, P2]);
  assert.equal(m[P1].scheduledCount, 1);
  assert.equal(m[P2].latestOutcome, "published");
});

test("저장 검사: 임시저장 시각·캡션 직접 수정 표시를 남기고 잘못된 값은 버린다", () => {
  const ctx = { supabaseUrl: "https://x.supabase.co", userId: A };
  const raw = { ...defaultProject(), readyAt: "2026-12-07T05:00:00.000Z", caption: { headlineHook: "", body: "", cta: "", hashtags: [], fullCaption: "글", edited: true } };
  const ok = sanitizeProject(raw, ctx);
  assert.equal(ok.ok, true);
  assert.equal(ok.data.readyAt, "2026-12-07T05:00:00.000Z");
  assert.equal(ok.data.caption.edited, true);
  const bad = sanitizeProject({ ...raw, readyAt: "아무 글", caption: { ...raw.caption, edited: "yes" } }, ctx);
  assert.equal(bad.data.readyAt, undefined);
  assert.equal(bad.data.caption.edited, undefined);
});

// ───────────────────────── 지금 게시 선점 ─────────────────────────
test("같은 프로젝트 동시 지금 게시 — 문장 순서를 어떻게 섞어도 둘 다 선점하는 일은 없다", async () => {
  let exactlyOne = 0;
  for (let seed = 1; seed <= 300; seed++) {
    const db = fakeDb({ cns_projects: [project()], cns_insta_posts: [] }, randomGate(seed));
    const [r1, r2] = await Promise.all([claimNowPublish(db, claimInput()), claimNowPublish(db, claimInput())]);
    const wins = [r1, r2].filter((r) => r.ok).length;
    assert.ok(wins <= 1, `시드 ${seed}: 두 요청이 모두 선점함`);
    // 진 요청은 자기 줄을 지워 기록에 남지 않는다 — 남은 게시 중 줄 수 = 이긴 수
    assert.equal(db.tables.cns_insta_posts.filter((r) => r.status === "publishing").length, wins, `시드 ${seed}`);
    for (const r of [r1, r2]) if (!r.ok) { assert.equal(r.status, 409); assert.equal(r.busy, true); assert.equal(r.error, BUSY_MESSAGE); }
    if (wins === 1) exactlyOne++;
  }
  assert.ok(exactlyOne > 200, `대부분은 정확히 한 건이 선점해야 함(${exactlyOne}/300)`);
});

test("같은 프로젝트 동시 지금 게시 — 물러난 뒤 다시 시도로 정확히 한 건만 선점", async () => {
  for (let seed = 1; seed <= 50; seed++) {
    const db = fakeDb({ cns_projects: [project()], cns_insta_posts: [] }, randomGate(seed));
    // 물러난 요청은 서로 다른 시간만큼 기다린다(실제로는 무작위 150~500ms)
    const wait = (ms) => () => new Promise((r) => setTimeout(r, ms));
    const results = await Promise.all([claimNowPublish(db, claimInput({ sleep: wait(5) })), claimNowPublish(db, claimInput({ sleep: wait(40) }))]);
    assert.equal(results.filter((r) => r.ok).length, 1, `시드 ${seed}`);
    assert.equal(db.tables.cns_insta_posts.length, 1);
  }
});

test("이미 게시 중인 프로젝트는 거부(409), 다른 프로젝트는 영향 없음", async () => {
  const db = fakeDb({ cns_projects: [project(), project(A, P2)], cns_insta_posts: [] });
  const first = await claimNowPublish(db, claimInput());
  assert.equal(first.ok, true);
  const second = await claimNowPublish(db, claimInput());
  assert.equal(second.ok, false);
  assert.equal(second.status, 409);
  assert.equal(second.busy, true);
  assert.equal((await claimNowPublish(db, claimInput({ projectId: P2 }))).ok, true);
});

test("10분 넘게 멈춘 게시 중 줄은 막지 않는다", async () => {
  const stale = { id: "77777777-7777-4777-8777-777777777777", user_id: A, project_id: P1, status: "publishing", updated_at: iso(NOW - PUBLISH_STALE_MS - 1000), created_at: iso(NOW - PUBLISH_STALE_MS - 1000) };
  const db = fakeDb({ cns_projects: [project()], cns_insta_posts: [stale] });
  assert.equal((await claimNowPublish(db, claimInput())).ok, true);
});

test("내가 확인하는 사이 다른 요청이 게시를 마쳤으면 물러난다", async () => {
  // 내 요청 시작(NOW) 뒤에 게시 완료된 줄이 있음 — 내 확인 시점엔 이미 published
  const justDone = published({ id: "88888888-8888-4888-8888-888888888888", published_at: iso(NOW + 500), created_at: iso(NOW + 100) });
  const db = fakeDb({ cns_projects: [project()], cns_insta_posts: [justDone] });
  const r = await claimNowPublish(db, claimInput({ confirmRepublish: true }));
  assert.equal(r.ok, false);
  assert.equal(r.busy, true);
});

test("다른 회원 프로젝트는 거부(404) — 기록도 남기지 않는다", async () => {
  const db = fakeDb({ cns_projects: [project(A)], cns_insta_posts: [] });
  const r = await claimNowPublish(db, claimInput({ userId: B, paths: [`${B}/insta/1.jpg`] }));
  assert.equal(r.ok, false);
  assert.equal(r.status, 404);
  assert.equal(r.error, NOT_FOUND_MESSAGE);
  assert.equal(db.tables.cns_insta_posts.length, 0);
  // 다른 회원의 게시 줄은 내 선점을 막지도 않는다
  const db2 = fakeDb({ cns_projects: [project(A), project(B, P2)], cns_insta_posts: [{ id: "x", user_id: A, project_id: P2, status: "publishing", updated_at: iso(NOW) }] });
  assert.equal((await claimNowPublish(db2, claimInput({ userId: B, projectId: P2 }))).ok, true);
});

test("다시 게시: 확인 없이는 마지막 게시 시각과 함께 409, 확인하면 새 기록 한 줄 — 예전 기록 보존", async () => {
  const old = published();
  const db = fakeDb({ cns_projects: [project()], cns_insta_posts: [old] });
  const noConfirm = await claimNowPublish(db, claimInput());
  assert.equal(noConfirm.ok, false);
  assert.equal(noConfirm.status, 409);
  assert.equal(noConfirm.needConfirm, true);
  assert.equal(noConfirm.error, CONFIRM_MESSAGE);
  assert.equal(noConfirm.lastPublishedAt, old.published_at);
  assert.equal(db.tables.cns_insta_posts.length, 1);

  const r = await claimNowPublish(db, claimInput({ confirmRepublish: true }));
  assert.equal(r.ok, true);
  assert.notEqual(r.postId, old.id);
  const ok = await finishPublish(db, { userId: A, postId: r.postId, fields: { status: "published", published_at: iso(NOW + 1000), permalink: "https://instagram.com/p/new" }, nowIso: iso(NOW + 1000) });
  assert.equal(ok, true);
  const rows = db.tables.cns_insta_posts;
  assert.equal(rows.length, 2);
  const before = rows.find((x) => x.id === old.id);
  assert.equal(before.permalink, "https://instagram.com/p/old"); // 예전 기록 그대로
  assert.equal(before.published_at, old.published_at);
  assert.equal(await lastPublishedAt(db, A, P1), iso(NOW + 1000));
});

test("결과 기록은 내 게시 중 줄만 — 다른 회원 id나 끝난 줄은 바꾸지 않는다", async () => {
  const db = fakeDb({ cns_projects: [project()], cns_insta_posts: [] });
  const r = await claimNowPublish(db, claimInput());
  assert.equal(await finishPublish(db, { userId: B, postId: r.postId, fields: { status: "published" } }), false);
  assert.equal(await finishPublish(db, { userId: A, postId: r.postId, fields: { status: "failed", error_message: "x" } }), true);
  assert.equal(await finishPublish(db, { userId: A, postId: r.postId, fields: { status: "published" } }), false);
  assert.equal(db.tables.cns_insta_posts[0].status, "failed");
});

test("기록을 남기지 못하면 게시하지 않는다(503)", async () => {
  const db = fakeDb({ cns_projects: [project()], cns_insta_posts: [] });
  const broken = { from: (t) => (t === "cns_insta_posts" ? { insert: () => ({ select: () => ({ single: async () => ({ data: null, error: { message: "down" } }) }) }), select: () => { const api = { eq: () => api, order: () => api, limit: () => api, maybeSingle: async () => ({ data: null, error: null }) }; return api; } } : db.from(t)) };
  const r = await claimNowPublish(broken, claimInput());
  assert.equal(r.ok, false);
  assert.equal(r.status, 503);
});

// ───────────────────────── 보관함 상태용 기록 읽기 ─────────────────────────
test("보관함 요약: 회원 본인 기록만, 끝난 기록이 많아도 대기 예약은 빠지지 않는다", async () => {
  const rows = [];
  for (let i = 0; i < 40; i++) rows.push({ id: `p${i}`, user_id: A, project_id: P1, status: "published", published_at: iso(NOW - i * 60000), created_at: iso(NOW - i * 60000), scheduled_at: null, permalink: null, error_message: null });
  rows.push({ id: "s1", user_id: A, project_id: P1, status: "scheduled", scheduled_at: iso(NOW + 86400000), created_at: iso(NOW - 40 * 86400000), published_at: null, permalink: null, error_message: null });
  rows.push({ id: "o1", user_id: B, project_id: P2, status: "scheduled", scheduled_at: iso(NOW + 1), created_at: iso(NOW), published_at: null, permalink: null, error_message: null });
  const db = fakeDb({ cns_insta_posts: rows });
  const m = await loadPostSummaries(db, A, [P1, P2]);
  assert.equal(m[P1].scheduledCount, 1);
  assert.equal(cardStatus(done, m[P1]).kind, "scheduled");
  assert.equal(m[P2], undefined); // 다른 회원 기록은 보이지 않음
  assert.deepEqual(await loadPostSummaries(db, A, []), {});
});

test("프로젝트 id 목록은 올바른 것만 중복 없이", () => {
  assert.deepEqual(parseProjectIds(`${P1},${P1}, nope ,${P2},../x`), [P1, P2]);
  assert.deepEqual(parseProjectIds(null), []);
});
