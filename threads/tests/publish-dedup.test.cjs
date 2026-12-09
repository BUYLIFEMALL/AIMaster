// v1.42 「지금 게시하기」 중복 게시 방지 시험 — 가짜 DB(조건부 update를 한 번에 처리)와 가짜 Threads 게시만 쓴다.
// 실제 네트워크·운영 DB 호출 0건.
const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const ts = require("typescript");

const src = path.resolve(__dirname, "../src");

// ---- 가짜 Threads 게시 ----
const fakeThreads = {
  calls: 0,
  mode: "ok", // ok | unknown | lost | error
  posted: 0, // 실제로 Threads에 올라간 수(lost는 올라갔지만 응답 유실)
  delayMs: 20,
  reset(mode = "ok") {
    this.calls = 0;
    this.posted = 0;
    this.mode = mode;
  },
};
class FakeUnknownError extends Error {
  constructor(m) {
    super(m);
    this.outcomeUnknown = true;
  }
}
const fakeClientModule = {
  ThreadsPublishOutcomeUnknownError: FakeUnknownError,
  async publishThreadsPost() {
    fakeThreads.calls += 1;
    await new Promise((r) => setTimeout(r, fakeThreads.delayMs));
    if (fakeThreads.mode === "unknown") throw new FakeUnknownError("시간 초과");
    if (fakeThreads.mode === "lost") {
      fakeThreads.posted += 1;
      throw new FakeUnknownError("응답 유실");
    }
    if (fakeThreads.mode === "error") throw new Error("Threads가 거절했습니다");
    fakeThreads.posted += 1;
    return { threadsPostId: `tp-${fakeThreads.calls}`, permalink: `https://threads.net/p/${fakeThreads.calls}` };
  },
};

// ---- 가짜 DB: 한 요청(update/select)은 한 번에 처리된다(Postgres의 행 단위 조건부 update와 같음) ----
function createFakeDb(rows) {
  const db = {
    rows: rows.map((r) => ({ updated_at: new Date().toISOString(), error_message: null, ...r })),
    failUpdate: null,
    writes: 0, // update·insert·upsert·delete 요청 수 // (patch) => true 이면 그 update는 오류를 돌려준다
    now: Date.now(),
  };
  class Query {
    constructor(table) {
      this.table = table;
      this.op = "select";
      this.filters = [];
      this.returning = false;
      this.mode = "many";
    }
    select() {
      if (this.op === "update") this.returning = true;
      return this;
    }
    insert() {
      db.writes += 1;
      return this;
    }
    upsert() {
      db.writes += 1;
      return this;
    }
    delete() {
      db.writes += 1;
      this.op = "delete";
      return this;
    }
    update(patch) {
      this.op = "update";
      this.patch = patch;
      return this;
    }
    eq(k, v) {
      this.filters.push((r) => r[k] === v);
      return this;
    }
    in(k, arr) {
      this.filters.push((r) => arr.includes(r[k]));
      return this;
    }
    lt(k, v) {
      this.filters.push((r) => r[k] < v);
      return this;
    }
    lte(k, v) {
      this.filters.push((r) => r[k] <= v);
      return this;
    }
    not(k, _op, list) {
      const ids = String(list).replace(/[()]/g, "").split(",");
      this.filters.push((r) => !ids.includes(r[k]));
      return this;
    }
    maybeSingle() {
      this.mode = "maybe";
      return this;
    }
    single() {
      this.mode = "single";
      return this;
    }
    run() {
      if (this.table !== "posts") return { data: [], error: null };
      const matched = db.rows.filter((r) => this.filters.every((f) => f(r)));
      if (this.op === "update") {
        db.writes += 1;
        if (db.failUpdate && db.failUpdate(this.patch)) return { data: null, error: { message: "기록 저장 실패(시험)" } };
        for (const r of matched) Object.assign(r, this.patch, { updated_at: new Date(db.now).toISOString() });
        if (!this.returning) return { data: null, error: null };
      }
      const data = matched.map((r) => ({ ...r }));
      if (this.mode === "maybe") return { data: data[0] ?? null, error: null };
      if (this.mode === "single") return data.length === 1 ? { data: data[0], error: null } : { data: null, error: { message: "not single" } };
      return { data, error: null };
    }
    then(resolve, reject) {
      // 실제 DB 왕복처럼 다음 차례에 처리한다(동시 요청이 끼어들 틈을 만든다).
      return new Promise((r) => setImmediate(r)).then(() => this.run()).then(resolve, reject);
    }
  }
  db.client = { from: (t) => new Query(t) };
  db.get = (id) => db.rows.find((r) => r.id === id);
  return db;
}

// ---- TS 모듈 불러오기(@/ 경로와 서버 전용 모듈을 가짜로 바꾼다) ----
let adminDb = null;
const stubs = {
  "server-only": {},
  "@/lib/threads/client": fakeClientModule,
  "@/lib/supabase/admin": { createAdminClient: () => adminDb.client },
  "@/lib/threads/memberAccount": {
    getThreadsAccountForUser: async () => ({ threads_user_id: "tu-1", access_token: "tok" }),
  },
  "@/lib/deployment": { IS_STANDALONE: false },
};
const cache = new Map();
function load(file) {
  if (cache.has(file)) return cache.get(file);
  const code = ts.transpileModule(fs.readFileSync(path.join(src, file), "utf8"), {
    fileName: file,
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, esModuleInterop: true, jsx: ts.JsxEmit.ReactJSX },
  }).outputText;
  const mod = { exports: {} };
  new Function("require", "module", "exports", code)(
    (name) => (name in stubs ? stubs[name] : name.startsWith("@/") ? load(name.slice(2) + (fs.existsSync(path.join(src, name.slice(2) + ".tsx")) ? ".tsx" : ".ts")) : require(name)),
    mod,
    mod.exports,
  );
  cache.set(file, mod.exports);
  return mod.exports;
}

const core = load("lib/posts/publish-core.ts");
const dispatch = load("lib/posts/dispatch.ts");
const account = async () => ({ threads_user_id: "tu-1", access_token: "tok" });

function draft(id = "p1", user = "u1", status = "draft") {
  return { id, user_id: user, status, content: "안녕하세요", image_url: null, scheduled_at: null };
}

test("같은 글을 동시에 두 번 「지금 게시」하면 Threads 게시는 1번", async () => {
  const db = createFakeDb([draft()]);
  fakeThreads.reset("ok");
  const [a, b] = await Promise.all([
    core.publishPostNow({ supabase: db.client, postId: "p1", userId: "u1", getAccount: account }),
    core.publishPostNow({ supabase: db.client, postId: "p1", userId: "u1", getAccount: account }),
  ]);
  assert.equal(fakeThreads.calls, 1);
  assert.equal([a, b].filter((r) => r.claimed).length, 1);
  assert.equal(db.get("p1").status, "published");
});

test("결과 불명(시간 초과) 뒤 다시 눌러도 추가 게시 0번, publishing 유지", async () => {
  const db = createFakeDb([draft()]);
  fakeThreads.reset("unknown");
  const first = await core.publishPostNow({ supabase: db.client, postId: "p1", userId: "u1", getAccount: account });
  assert.equal(first.result, "unknown");
  assert.equal(db.get("p1").status, "publishing");
  assert.equal(db.get("p1").error_message, core.OUTCOME_UNKNOWN_MESSAGE);

  fakeThreads.mode = "ok";
  const again = await core.publishPostNow({ supabase: db.client, postId: "p1", userId: "u1", getAccount: account });
  assert.equal(again.claimed, false);
  assert.equal(fakeThreads.calls, 1);
  assert.equal(db.get("p1").status, "publishing");
});

test("게시 성공 + 기록 저장 실패 뒤 다시 눌러도 추가 게시 0번", async () => {
  const db = createFakeDb([draft()]);
  fakeThreads.reset("ok");
  db.failUpdate = (patch) => patch.status === "published";
  const first = await core.publishPostNow({ supabase: db.client, postId: "p1", userId: "u1", getAccount: account });
  assert.equal(first.success, true);
  assert.equal(db.get("p1").status, "publishing");

  db.failUpdate = null;
  const again = await core.publishPostNow({ supabase: db.client, postId: "p1", userId: "u1", getAccount: account });
  assert.equal(again.claimed, false);
  assert.equal(fakeThreads.calls, 1);
});

test("명확한 실패는 failed로 되돌리고, 다시 누르면 1번만 재시도", async () => {
  const db = createFakeDb([draft()]);
  fakeThreads.reset("error");
  const first = await core.publishPostNow({ supabase: db.client, postId: "p1", userId: "u1", getAccount: account });
  assert.equal(first.result, "failed");
  assert.equal(db.get("p1").status, "failed");
  assert.equal(fakeThreads.calls, 1);

  fakeThreads.mode = "ok";
  const [a, b] = await Promise.all([
    core.publishPostNow({ supabase: db.client, postId: "p1", userId: "u1", getAccount: account }),
    core.publishPostNow({ supabase: db.client, postId: "p1", userId: "u1", getAccount: account }),
  ]);
  assert.equal(fakeThreads.calls, 2);
  assert.equal([a, b].filter((r) => r.claimed).length, 1);
  assert.equal(db.get("p1").status, "published");
});

test("계정이 없으면 Threads 호출 없이 failed", async () => {
  const db = createFakeDb([draft()]);
  fakeThreads.reset("ok");
  const r = await core.publishPostNow({
    supabase: db.client,
    postId: "p1",
    userId: "u1",
    getAccount: async () => {
      throw new Error("먼저 Threads 계정을 연결해주세요.");
    },
  });
  assert.equal(r.result, "failed");
  assert.equal(fakeThreads.calls, 0);
  assert.equal(db.get("p1").status, "failed");
});

test("다른 회원의 글은 선점·게시하지 않는다", async () => {
  const db = createFakeDb([draft("p1", "owner")]);
  fakeThreads.reset("ok");
  const r = await core.publishPostNow({ supabase: db.client, postId: "p1", userId: "intruder", getAccount: account });
  assert.equal(r.claimed, false);
  assert.equal(fakeThreads.calls, 0);
  assert.equal(db.get("p1").status, "draft");
});

test("게시 완료·예약 글은 「지금 게시」로 선점하지 않는다", async () => {
  const db = createFakeDb([draft("p1", "u1", "published"), { ...draft("p2", "u1", "scheduled"), scheduled_at: new Date().toISOString() }]);
  fakeThreads.reset("ok");
  const a = await core.publishPostNow({ supabase: db.client, postId: "p1", userId: "u1", getAccount: account });
  const b = await core.publishPostNow({ supabase: db.client, postId: "p2", userId: "u1", getAccount: account });
  assert.equal(a.claimed || b.claimed, false);
  assert.equal(fakeThreads.calls, 0);
});

test("예약 실행(회귀): 두 실행이 겹쳐도 예약글은 1번만 게시", async () => {
  const due = new Date(Date.now() - 60_000).toISOString();
  adminDb = createFakeDb([{ ...draft("s1", "u1", "scheduled"), scheduled_at: due }]);
  fakeThreads.reset("ok");
  const [a, b] = await Promise.all([
    dispatch.dispatchScheduledPostsForUser(adminDb.client, "u1"),
    dispatch.dispatchScheduledPostsForUser(adminDb.client, "u1"),
  ]);
  assert.equal(fakeThreads.calls, 1);
  assert.equal(a.length + b.length, 1);
  assert.equal(adminDb.get("s1").status, "published");
});

const MIN = 60 * 1000;
function ageRow(db, id, ms) {
  db.get(id).updated_at = new Date(Date.now() - ms).toISOString();
}

test("결과 불명 뒤 30분 넘게 지나도 publishing 유지, 같은 요청을 다시 보내도 게시 0회", async () => {
  const db = createFakeDb([draft()]);
  fakeThreads.reset("unknown");
  await core.publishPostNow({ supabase: db.client, postId: "p1", userId: "u1", getAccount: account });
  ageRow(db, "p1", 31 * MIN);
  fakeThreads.mode = "ok";
  const again = await core.publishPostNow({ supabase: db.client, postId: "p1", userId: "u1", getAccount: account });
  assert.equal(again.claimed, false);
  assert.equal(fakeThreads.calls, 1);
  assert.equal(db.get("p1").status, "publishing");
  // 예약 실행이 돌아도 멈춘 글을 자동으로 바꾸지 않는다
  adminDb = db;
  await dispatch.dispatchScheduledPostsForUser(db.client, "u1");
  assert.equal(db.get("p1").status, "publishing");
  assert.equal(fakeThreads.calls, 1);
});

test("늦은 성공(Threads에는 올라갔지만 응답 유실) 뒤 다시 눌러도 게시 0회", async () => {
  const db = createFakeDb([draft()]);
  fakeThreads.reset("lost");
  const first = await core.publishPostNow({ supabase: db.client, postId: "p1", userId: "u1", getAccount: account });
  assert.equal(first.result, "unknown");
  assert.equal(fakeThreads.posted, 1);
  ageRow(db, "p1", 40 * MIN);
  fakeThreads.mode = "ok";
  await core.publishPostNow({ supabase: db.client, postId: "p1", userId: "u1", getAccount: account });
  await core.publishPostNow({ supabase: db.client, postId: "p1", userId: "u1", getAccount: account });
  assert.equal(fakeThreads.posted, 1);
  assert.equal(db.get("p1").status, "publishing");
});

test("확인 불가 상태에서 회원이 「올라가 있어요」를 고르면 published, 이후 게시 0회", async () => {
  const db = createFakeDb([draft()]);
  fakeThreads.reset("lost");
  await core.publishPostNow({ supabase: db.client, postId: "p1", userId: "u1", getAccount: account });
  const r = await core.confirmPublishingPost(db.client, { postId: "p1", userId: "u1", choice: "published" });
  assert.equal(r, "ok");
  assert.equal(db.get("p1").status, "published");
  assert.equal(db.get("p1").threads_permalink ?? null, null);
  fakeThreads.mode = "ok";
  const again = await core.publishPostNow({ supabase: db.client, postId: "p1", userId: "u1", getAccount: account });
  assert.equal(again.claimed, false);
  assert.equal(fakeThreads.posted, 1);
});

test("「안 올라갔어요」는 2분 전엔 거부, 2분 뒤 failed로 바뀌고 다시 누르면 1회만 재게시", async () => {
  const db = createFakeDb([draft()]);
  fakeThreads.reset("unknown");
  await core.publishPostNow({ supabase: db.client, postId: "p1", userId: "u1", getAccount: account });
  const early = await core.confirmPublishingPost(db.client, { postId: "p1", userId: "u1", choice: "not_published" });
  assert.equal(early, "too_early");
  assert.equal(db.get("p1").status, "publishing");

  ageRow(db, "p1", 3 * MIN);
  const ok = await core.confirmPublishingPost(db.client, { postId: "p1", userId: "u1", choice: "not_published" });
  assert.equal(ok, "ok");
  assert.equal(db.get("p1").status, "failed");

  fakeThreads.mode = "ok";
  const [a, b] = await Promise.all([
    core.publishPostNow({ supabase: db.client, postId: "p1", userId: "u1", getAccount: account }),
    core.publishPostNow({ supabase: db.client, postId: "p1", userId: "u1", getAccount: account }),
  ]);
  assert.equal([a, b].filter((x) => x.claimed).length, 1);
  assert.equal(fakeThreads.calls, 2);
  assert.equal(db.get("p1").status, "published");
});

test("확인 액션은 다른 회원 글·publishing이 아닌 글을 바꾸지 않는다", async () => {
  const db = createFakeDb([
    { ...draft("p1", "owner", "publishing") },
    draft("p2", "u1", "draft"),
    draft("p3", "u1", "published"),
  ]);
  ageRow(db, "p1", 10 * MIN);
  ageRow(db, "p2", 10 * MIN);
  ageRow(db, "p3", 10 * MIN);
  for (const choice of ["published", "not_published"]) {
    assert.equal(await core.confirmPublishingPost(db.client, { postId: "p1", userId: "intruder", choice }), "not_found");
    assert.equal(await core.confirmPublishingPost(db.client, { postId: "p2", userId: "u1", choice }), "not_found");
    assert.equal(await core.confirmPublishingPost(db.client, { postId: "p3", userId: "u1", choice }), "not_found");
  }
  assert.equal(db.get("p1").status, "publishing");
  assert.equal(db.get("p2").status, "draft");
  assert.equal(db.get("p3").status, "published");
});

test("상세 화면 렌더는 DB에 쓰지 않는다(게시 중·오래 멈춘 글 포함)", async () => {
  const db = createFakeDb([
    { ...draft("p1", "u1", "publishing"), error_message: "게시 결과를 확인하지 못했습니다." },
    draft("p2", "u1", "failed"),
  ]);
  ageRow(db, "p1", 60 * MIN);
  const noop = () => null;
  Object.assign(stubs, {
    "next/link": { __esModule: true, default: noop },
    "next/navigation": { notFound: () => { throw new Error("notFound"); } },
    "@/lib/auth": { requireUser: async () => ({ id: "u1" }) },
    "@/lib/supabase/server": { createClient: async () => db.client },
    "@/components/posts/StatusBadge": { StatusBadge: noop },
    "@/components/ui/Button": { Button: noop },
    "@/components/posts/DeleteButton": { DeleteButton: noop },
    "@/lib/actions/posts": { confirmPublishingAction: noop, deletePostAction: noop, publishNowAction: noop },
  });
  const Page = load("app/(dashboard)/posts/[id]/page.tsx").default;
  const before = db.writes;
  const tree1 = await Page({ params: Promise.resolve({ id: "p1" }) });
  await Page({ params: Promise.resolve({ id: "p2" }) });
  assert.equal(db.writes - before, 0);
  assert.equal(db.get("p1").status, "publishing");
  // 게시 중 글에는 확인 버튼 두 개(choice=published / not_published)가 있고 「지금 게시하기」는 없다
  const text = JSON.stringify(tree1);
  assert.match(text, /올라가 있어요/);
  assert.match(text, /안 올라갔어요/);
  assert.doesNotMatch(text, /지금 게시하기/);
});

test("「안 올라갔어요」 버튼 허용 시각 계산(렌더용, 쓰기 없음)", () => {
  const now = Date.now();
  assert.equal(core.canConfirmNotPublished(new Date(now - 1 * MIN).toISOString(), now), false);
  assert.equal(core.canConfirmNotPublished(new Date(now - 3 * MIN).toISOString(), now), true);
});

// ---- 실제 client.ts의 결과 판정(가짜 fetch) ----
test("client.ts: 게시 요청 단계 네트워크 오류·5xx는 결과 불명, 4xx는 확실한 실패, 주소 조회 실패는 성공 유지", async () => {
  delete stubs["@/lib/threads/client"];
  cache.delete("lib/threads/client.ts");
  const client = load("lib/threads/client.ts");
  stubs["@/lib/threads/client"] = fakeClientModule;
  const realFetch = global.fetch;
  const json = (status, body) => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });
  const run = async (publishStep, permalinkStep = () => json(200, { permalink: "https://x" })) => {
    global.fetch = async (url) => {
      const u = String(url);
      if (u.includes("/threads_publish")) return publishStep();
      if (u.includes("/threads")) return json(200, { id: "c1" });
      return permalinkStep();
    };
    try {
      return await client.publishThreadsPost({ accessToken: "t", threadsUserId: "u", text: "hi" });
    } finally {
      global.fetch = realFetch;
    }
  };
  await assert.rejects(run(() => { throw new TypeError("fetch failed"); }), (e) => e.outcomeUnknown === true);
  await assert.rejects(run(() => json(503, { error: { message: "down" } })), (e) => e.outcomeUnknown === true);
  await assert.rejects(run(() => json(400, { error: { message: "bad" } })), (e) => e.outcomeUnknown !== true && /bad/.test(e.message));
  const ok = await run(() => json(200, { id: "tp1" }), () => { throw new TypeError("fetch failed"); });
  assert.equal(ok.threadsPostId, "tp1");
});
