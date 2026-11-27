// ENGINE-MODEL-ROOT-GATEWAY — 루트 통째로·그림 결과 폴더 주소를 주입 실행기(모의)로 연결한 게이트웨이 시험.
// 실제 폴더 창·폴더 생성·이동·삭제 없음: 실행기 pick/status/applyRoot/applyOutput/openOutput은 모두 가짜다.
import test from "node:test";
import assert from "node:assert/strict";
import http from "node:http";
import { mkdtemp, readFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { createGateway, hasModelRoot } from "../src/gateway.mjs";
import { createPickStore, createScopedTokens, scopedImageAllows } from "../src/security.mjs";
import { SCOPED_MESSAGES } from "../src/modelRoot.mjs";
// 윈도우 경로(드라이브 글자·UNC·사용자 폴더) 동작을 검사하는 시험 — 게이트웨이는 실행 OS의 node:path 규칙을 쓰므로 다른 OS에서는 건너뜀(Mac CX-QA-01 msg_bfed92456a83)
const WIN_ONLY = process.platform !== "win32" ? "윈도우 경로 동작 시험" : false;

const NEW = "https://free-image-studio.buylife.xyz";
const NEW2 = "https://other-image.test";
const MUSIC = "https://free-music-studio.buylife.xyz";
const PATHY = /[A-Za-z]:[\\/]|\\\\|\/Users\/|비밀|secret/;

/** 모의 실행기 — 호출 기록을 남긴다 */
function fakeRoot(over = {}) {
  const calls = [];
  const m = {
    calls,
    pickDir: "E:\\Secret Folder\\AIMaster",
    move: { state: "idle", done: 0, total: 0 },
    pick: async (purpose) => (calls.push(["pick", purpose]), m.pickDir),
    status: async () => ({ move: m.move, output: { dir: "D:\\비밀\\그림", set: true, underRoot: false, exists: true } }),
    applyRoot: async (dir) => (calls.push(["applyRoot", dir]), { ok: true, plan: { steps: [{ kind: "image", method: "copy", from: "C:\\a", to: `${dir}\\ImageModels`, bytes: 9 }], needBytes: 9 } }),
    applyOutput: async (dir) => (calls.push(["applyOutput", dir]), { ok: true, underRoot: true }),
    openOutput: async () => (calls.push(["open"]), { ok: true }),
    ...over,
  };
  return m;
}

async function engine({ modelRoot, extra = {}, picks: givenPicks } = {}) {
  const dir = await mkdtemp(path.join(os.tmpdir(), "fms-mrgw-"));
  const scopedTokens = createScopedTokens({ file: path.join(dir, "paired-scoped.json") });
  await scopedTokens.load();
  let code = "";
  const picks = givenPicks ?? createPickStore();
  const folderPicks = [];
  const server = createGateway({
    version: "test",
    getState: () => ({ ready: true }),
    tokens: new Set(),
    saveTokens: async () => {},
    imageArt: { resultFile: () => "", state: async () => ({ variants: [] }) },
    scoped: { origins: [NEW, NEW2], tokens: scopedTokens, queue: { list: () => [], get: () => null, broken: "" } },
    acestepPort: 1,
    acestepKey: "k",
    onPairCode: (c) => (code = c),
    picks,
    pickFolder: async () => (folderPicks.push(1), "F:\\Models Old\\x"),
    imageDirNow: () => "",
    moveImageModels: async () => ({ ok: true }),
    ...(modelRoot === undefined ? {} : { modelRoot }),
    ...extra,
  });
  await new Promise((r) => server.listen(0, "127.0.0.1", r));
  const port = server.address().port;
  const call = (method, pathname, { origin, token, body } = {}) =>
    new Promise((resolve, reject) => {
      const data = body === undefined ? null : Buffer.from(typeof body === "string" ? body : JSON.stringify(body));
      const req = http.request({ host: "127.0.0.1", port, method, path: pathname, headers: { ...(origin ? { Origin: origin } : {}), ...(token ? { Authorization: `Bearer ${token}` } : {}), ...(data ? { "Content-Type": "application/json", "Content-Length": data.length } : {}) } }, (res) => {
        const chunks = [];
        res.on("data", (c) => chunks.push(c));
        res.on("end", () => {
          const text = Buffer.concat(chunks).toString("utf8");
          resolve({ status: res.statusCode, body: text ? JSON.parse(text) : null, text });
        });
      });
      req.on("error", reject);
      if (data) req.write(data);
      req.end();
    });
  const pair = async (origin) => (await call("POST", "/pair", { origin, body: { code } })).body.token;
  return { call, pair, picks, folderPicks, close: () => new Promise((r) => server.close(r)) };
}

test("허용 목록 — 새 6주소만 추가, 기존 판정 그대로", () => {
  for (const [m, p] of [["GET", "/image-output"], ["POST", "/image-output/pick"], ["POST", "/image-output"], ["POST", "/image-output/open"], ["POST", "/image-models/pick-root"], ["POST", "/image-models/root"]]) assert.equal(scopedImageAllows(m, p), true, `${m} ${p}`);
  for (const [m, p] of [["GET", "/image-system"], ["POST", "/image-models/pick-folder"], ["POST", "/image-models/folder"]]) assert.equal(scopedImageAllows(m, p), true);
  for (const [m, p] of [["DELETE", "/image-output"], ["GET", "/image-output/open"], ["POST", "/storage/root"], ["POST", "/library/pick-folder"], ["GET", "/library"], ["POST", "/image-models/root/x"]]) assert.equal(scopedImageAllows(m, p), false, `${m} ${p}`);
});

test("실행기 없음·불완전 → 새 주소 404(광고·사용 0), 0.8.8 주소는 그대로", async () => {
  for (const mr of [undefined, null, {}, { pick: async () => "" }, { ...fakeRoot(), openOutput: "no" }]) {
    assert.equal(hasModelRoot({ modelRoot: mr }), false);
    const e = await engine({ modelRoot: mr });
    try {
      const t = await e.pair(NEW);
      for (const [m, p] of [["GET", "/image-output"], ["POST", "/image-output/pick"], ["POST", "/image-models/pick-root"], ["POST", "/image-models/root"]]) {
        const r = await e.call(m, p, { origin: NEW, token: t, body: m === "POST" ? {} : undefined });
        assert.equal(r.status, 404, `${m} ${p}`);
      }
      // 기존 그림 모델 폴더 번호 흐름(0.8.7) 그대로
      const pf = await e.call("POST", "/image-models/pick-folder", { origin: NEW, token: t });
      assert.equal(pf.status, 200);
      assert.match(pf.body.pickId, /^[0-9a-f]{32}$/);
      assert.equal((await e.call("POST", "/image-models/folder", { origin: NEW, token: t, body: { pickId: pf.body.pickId, mode: "move" } })).body.ok, true);
      assert.equal((await e.call("GET", "/image-models", { origin: NEW, token: t })).status, 200);
    } finally {
      await e.close();
    }
  }
  assert.equal(hasModelRoot({ modelRoot: fakeRoot() }), true);
});

test("번호 — 목적별 발급·1회 소비·다른 목적은 소비 안 함·다른 출처/토큰은 못 씀", async () => {
  const mr = fakeRoot();
  const e = await engine({ modelRoot: mr });
  try {
    const t = await e.pair(NEW);
    const t2 = await e.pair(NEW2);
    const out = await e.call("POST", "/image-output/pick", { origin: NEW, token: t });
    const root = await e.call("POST", "/image-models/pick-root", { origin: NEW, token: t });
    const folder = await e.call("POST", "/image-models/pick-folder", { origin: NEW, token: t });
    assert.deepEqual(mr.calls.filter((c) => c[0] === "pick").map((c) => c[1]), ["output", "root"]);
    for (const r of [out, root]) {
      assert.equal(r.status, 200);
      assert.match(r.body.pickId, /^[0-9a-f]{32}$/);
      assert.deepEqual(Object.keys(r.body).sort(), ["drive", "name", "ok", "pickId"]);
      assert.deepEqual([r.body.name, r.body.drive], ["AIMaster", "E"]);
    }
    assert.equal(e.picks.size, 3); // 목적이 달라 서로 지우지 않음
    // 다른 목적 주소 → 400 wrong-kind, 번호는 남음
    const wrong = await e.call("POST", "/image-models/root", { origin: NEW, token: t, body: { pickId: out.body.pickId } });
    assert.deepEqual([wrong.status, wrong.body.reason, wrong.body.error], [400, "wrong-kind", SCOPED_MESSAGES["wrong-kind"]]);
    const wrong2 = await e.call("POST", "/image-output", { origin: NEW, token: t, body: { pickId: folder.body.pickId } });
    assert.equal(wrong2.body.reason, "wrong-kind");
    // 다른 출처·토큰 → 409 used(남의 번호는 그대로)
    const other = await e.call("POST", "/image-output", { origin: NEW2, token: t2, body: { pickId: out.body.pickId } });
    assert.deepEqual([other.status, other.body.reason], [409, "used"]);
    // 맞는 목적 → 성공, 실행기에 전체 경로 전달, 응답에는 이름·드라이브만
    const ok = await e.call("POST", "/image-output", { origin: NEW, token: t, body: { pickId: out.body.pickId } });
    assert.deepEqual(ok.body, { ok: true, name: "AIMaster", drive: "E", set: true, underRoot: true });
    assert.deepEqual(mr.calls.find((c) => c[0] === "applyOutput"), ["applyOutput", "E:\\Secret Folder\\AIMaster"]);
    // 같은 번호 두 번째 → 409 used
    assert.equal((await e.call("POST", "/image-output", { origin: NEW, token: t, body: { pickId: out.body.pickId } })).body.reason, "used");
    // 루트 → 202, plan은 kind·method만
    const rr = await e.call("POST", "/image-models/root", { origin: NEW, token: t, body: { pickId: root.body.pickId } });
    assert.deepEqual([rr.status, rr.body], [202, { ok: true, plan: { steps: [{ kind: "image", method: "copy" }] } }]);
    // 기존 그림 모델 폴더 번호는 그대로 쓸 수 있음
    assert.equal((await e.call("POST", "/image-models/folder", { origin: NEW, token: t, body: { pickId: folder.body.pickId, mode: "move" } })).body.ok, true);
    // 엉터리 번호·본문
    assert.equal((await e.call("POST", "/image-output", { origin: NEW, token: t, body: "{not json" })).body.reason, "used");
    assert.equal((await e.call("POST", "/image-output", { origin: NEW, token: t, body: { pickId: 12 } })).body.reason, "used");
  } finally {
    await e.close();
  }
});

test("경로·원시 오류 미노출 — 실행기가 경로 섞인 실패·예외를 내도 고정 문구만", async () => {
  const mr = fakeRoot({
    applyOutput: async () => ({ ok: false, status: 400, reason: "no-permission", error: "EPERM: D:\\비밀\\그림 secret" }),
    applyRoot: async () => {
      throw new Error("ENOENT: E:\\Secret Folder\\x secret");
    },
    openOutput: async () => ({ ok: false, reason: "C:\\x", error: "C:\\x" }),
  });
  const e = await engine({ modelRoot: mr });
  try {
    const t = await e.pair(NEW);
    const texts = [];
    const o = (await e.call("POST", "/image-output/pick", { origin: NEW, token: t })).body.pickId;
    const a = await e.call("POST", "/image-output", { origin: NEW, token: t, body: { pickId: o } });
    assert.deepEqual([a.status, a.body], [400, { ok: false, status: 400, reason: "no-permission", error: SCOPED_MESSAGES["no-permission"] }]);
    texts.push(a.text);
    const rp = (await e.call("POST", "/image-models/pick-root", { origin: NEW, token: t })).body.pickId;
    const b = await e.call("POST", "/image-models/root", { origin: NEW, token: t, body: { pickId: rp } });
    assert.deepEqual([b.status, b.body.reason], [500, "failed"]);
    texts.push(b.text);
    const c = await e.call("POST", "/image-output/open", { origin: NEW, token: t });
    assert.deepEqual([c.status, c.body.reason], [404, "failed"]);
    texts.push(c.text);
    const g = await e.call("GET", "/image-output", { origin: NEW, token: t });
    assert.deepEqual(g.body, { ok: true, name: "그림", drive: "D", set: true, underRoot: false, exists: true });
    texts.push(g.text);
    for (const s of texts) assert.doesNotMatch(s, PATHY, s);
  } finally {
    await e.close();
  }
});

test("폴더 창 취소 → pickId null, 이동 중·불명 상태면 409 busy(번호 발급·적용 0)", async () => {
  const mr = fakeRoot();
  mr.pickDir = "";
  const e = await engine({ modelRoot: mr });
  try {
    const t = await e.pair(NEW);
    assert.deepEqual((await e.call("POST", "/image-output/pick", { origin: NEW, token: t })).body, { ok: true, pickId: null });
    mr.pickDir = "E:\\R";
    const id = (await e.call("POST", "/image-models/pick-root", { origin: NEW, token: t })).body.pickId;
    for (const move of [{ state: "copying", done: 1, total: 2 }, { state: "weird" }]) {
      mr.move = move;
      const before = e.picks.size;
      const p = await e.call("POST", "/image-output/pick", { origin: NEW, token: t });
      assert.deepEqual([p.status, p.body.reason, p.body.error], [409, "busy", SCOPED_MESSAGES.busy]);
      assert.equal(e.picks.size, before);
      assert.equal((await e.call("POST", "/image-models/root", { origin: NEW, token: t, body: { pickId: id } })).body.reason, "busy");
    }
    assert.ok(!mr.calls.some((c) => c[0] === "applyRoot"));
    mr.move = { state: "idle", done: 0, total: 0 };
    assert.equal((await e.call("POST", "/image-models/root", { origin: NEW, token: t, body: { pickId: id } })).status, 202); // busy 동안 번호는 소비되지 않았음
  } finally {
    await e.close();
  }
});

test("목적은 주소로만, 본문의 목적·경로 칸은 무시(실행기에는 번호에 묶인 폴더만)", async () => {
  const mr = fakeRoot();
  const e = await engine({ modelRoot: mr });
  try {
    const t = await e.pair(NEW);
    const out = (await e.call("POST", "/image-output/pick", { origin: NEW, token: t, body: { purpose: "root", path: "C:\\Windows", dir: "C:\\Windows" } })).body.pickId;
    assert.deepEqual(mr.calls.at(-1), ["pick", "output"]); // 본문 purpose 무시
    // 결과 폴더 번호에 본문으로 root 목적을 우겨도 루트 주소에서는 wrong-kind
    const w = await e.call("POST", "/image-models/root", { origin: NEW, token: t, body: { pickId: out, purpose: "output", path: "C:\\Windows" } });
    assert.equal(w.body.reason, "wrong-kind");
    // 맞는 주소에서도 본문 경로는 쓰지 않음
    await e.call("POST", "/image-output", { origin: NEW, token: t, body: { pickId: out, path: "C:\\Windows", dir: "C:\\Windows", purpose: "root" } });
    assert.deepEqual(mr.calls.find((c) => c[0] === "applyOutput"), ["applyOutput", "E:\\Secret Folder\\AIMaster"]);
    // 번호 없이 경로만 보내면 적용 0
    const before = mr.calls.length;
    assert.equal((await e.call("POST", "/image-models/root", { origin: NEW, token: t, body: { path: "D:\\x", dir: "D:\\x" } })).body.reason, "used");
    assert.equal(mr.calls.filter((c) => c[0] === "applyRoot").length, 0);
    assert.ok(mr.calls.length >= before);
  } finally {
    await e.close();
  }
});

// ── Master msg_13b74ff3d6c5(Mac msg_218015aac413) 보완 ──
const deferred = () => {
  let resolve, reject;
  const promise = new Promise((a, b) => ((resolve = a), (reject = b)));
  return { promise, resolve, reject };
};

test("보류 — idle(또는 작업 정보 없음)만 허용, 진행·실패·불명·비객체는 뽑기·쓰기 409(발급·소비 0)", async () => {
  const mr = fakeRoot();
  let status = { move: { state: "idle", done: 0, total: 0 } };
  mr.status = async () => status;
  const e = await engine({ modelRoot: mr });
  try {
    const t = await e.pair(NEW);
    const id = (await e.call("POST", "/image-models/pick-root", { origin: NEW, token: t })).body.pickId;
    assert.match(id, /^[0-9a-f]{32}$/);
    const holds = [{ move: { state: "copying" } }, { move: { state: "failed", reason: "needs-check" } }, { move: { state: "failed", reason: "no-space" } }, { move: { state: "weird" } }, { move: "copying" }, { move: ["idle"] }, null, [], "x"];
    for (const h of holds) {
      status = h;
      const size = e.picks.size;
      const p = await e.call("POST", "/image-output/pick", { origin: NEW, token: t });
      assert.deepEqual([p.status, p.body.reason], [409, "busy"], JSON.stringify(h));
      assert.equal(e.picks.size, size);
      const w = await e.call("POST", "/image-models/root", { origin: NEW, token: t, body: { pickId: id } });
      assert.deepEqual([w.status, w.body.reason], [409, "busy"], JSON.stringify(h));
    }
    assert.equal(mr.calls.filter((c) => c[0] === "pick").length, 1); // 보류 동안 창도 열지 않음
    assert.equal(mr.calls.filter((c) => c[0] === "applyRoot").length, 0);
    status = { output: {} }; // move 칸 없음 = 믿을 만한 작업 없음 → 허용
    assert.equal((await e.call("POST", "/image-models/root", { origin: NEW, token: t, body: { pickId: id } })).status, 202); // 보류 동안 소비되지 않았음
  } finally {
    await e.close();
  }
});

test("선택 창 배타 — 한 번에 하나, 다른 요청 409, 취소·오류에도 잠금 해제, 창 열린 사이 보류면 늦은 발급 0", async () => {
  const mr = fakeRoot();
  let gate = deferred();
  mr.pick = async (purpose) => (mr.calls.push(["pick", purpose]), gate.promise);
  const e = await engine({ modelRoot: mr });
  try {
    const t = await e.pair(NEW);
    const first = e.call("POST", "/image-output/pick", { origin: NEW, token: t });
    while (!mr.calls.some((c) => c[0] === "pick")) await new Promise((r) => setTimeout(r, 5));
    const second = await e.call("POST", "/image-models/pick-root", { origin: NEW, token: t });
    assert.deepEqual([second.status, second.body.reason], [409, "busy"]);
    const third = await e.call("POST", "/image-output/pick", { origin: NEW, token: t });
    assert.equal(third.status, 409);
    gate.resolve("E:\\Out");
    assert.equal((await first).status, 200);
    // 취소 → 잠금 풀림
    gate = deferred();
    const c = e.call("POST", "/image-models/pick-root", { origin: NEW, token: t });
    await new Promise((r) => setTimeout(r, 20));
    gate.resolve("");
    assert.deepEqual((await c).body, { ok: true, pickId: null });
    // 실행기 오류 → 500 고정 문구, 잠금 풀림
    gate = deferred();
    const er = e.call("POST", "/image-models/pick-root", { origin: NEW, token: t });
    await new Promise((r) => setTimeout(r, 20));
    gate.reject(new Error("dialog E:\\Secret secret"));
    const erRes = await er;
    assert.deepEqual([erRes.status, erRes.body.reason], [500, "failed"]);
    assert.doesNotMatch(erRes.text, PATHY);
    // 창이 열린 사이 보류로 바뀜 → 번호 발급 0, 잠금 풀림
    gate = deferred();
    const size = e.picks.size;
    const late = e.call("POST", "/image-output/pick", { origin: NEW, token: t });
    await new Promise((r) => setTimeout(r, 20));
    mr.move = { state: "copying", done: 1, total: 3 };
    gate.resolve("E:\\Late");
    assert.deepEqual([(await late).status, (await late).body.reason], [409, "busy"]);
    assert.equal(e.picks.size, size);
    mr.move = { state: "idle", done: 0, total: 0 };
    gate = deferred();
    const again = e.call("POST", "/image-output/pick", { origin: NEW, token: t });
    await new Promise((r) => setTimeout(r, 20));
    gate.resolve("E:\\Again");
    assert.equal((await again).status, 200); // 반복해도 잠금이 남지 않음
  } finally {
    await e.close();
  }
});

test("정리를 마친 일반 실패만 수동 재시도 허용, 확인 필요·미확정·정리 미완은 계속 보류", async () => {
  const mr = fakeRoot();
  let move = { state: "idle" };
  mr.status = async () => ({ move });
  const e = await engine({ modelRoot: mr });
  try {
    const t = await e.pair(NEW);
    // 허용: 확정 사유 + settled === true
    for (const reason of ["no-space", "no-permission", "missing", "target-not-empty", "sources-overlap", "targets-overlap"]) {
      move = { state: "failed", reason, settled: true };
      const p = await e.call("POST", "/image-models/pick-root", { origin: NEW, token: t });
      assert.equal(p.status, 200, reason);
      const w = await e.call("POST", "/image-models/root", { origin: NEW, token: t, body: { pickId: p.body.pickId } });
      assert.equal(w.status, 202, reason);
    }
    const applied = mr.calls.filter((c) => c[0] === "applyRoot").length;
    // 보류: 확인 필요·일반 failed·사유 없음/모름/문자열 아님·settled 없음/참 아님·진행 중·pending
    const holds = [
      { state: "failed", reason: "needs-check", settled: true },
      { state: "failed", reason: "failed", settled: true },
      { state: "failed", settled: true },
      { state: "failed", reason: "bogus", settled: true },
      { state: "failed", reason: ["no-space"], settled: true },
      { state: "failed", reason: "no-space" },
      { state: "failed", reason: "no-space", settled: "true" },
      { state: "failed", reason: "no-space", settled: 1 },
      { state: "copying", reason: "no-space", settled: true },
      { state: "pending", reason: "no-space", settled: true },
      { state: "recovering", settled: true },
      { state: "weird", reason: "no-space", settled: true },
    ];
    move = { state: "idle" };
    const id = (await e.call("POST", "/image-output/pick", { origin: NEW, token: t })).body.pickId;
    for (const h of holds) {
      move = h;
      const size = e.picks.size;
      const p = await e.call("POST", "/image-models/pick-root", { origin: NEW, token: t });
      assert.deepEqual([p.status, p.body.reason], [409, "busy"], JSON.stringify(h));
      assert.equal(e.picks.size, size);
      assert.equal((await e.call("POST", "/image-output", { origin: NEW, token: t, body: { pickId: id } })).status, 409, JSON.stringify(h));
    }
    assert.equal(mr.calls.filter((c) => c[0] === "applyRoot").length, applied);
    assert.ok(!mr.calls.some((c) => c[0] === "applyOutput"));
    move = { state: "failed", reason: "missing", settled: true }; // 보류 동안 소비되지 않은 번호를 정리 완료 뒤 사용
    assert.equal((await e.call("POST", "/image-output", { origin: NEW, token: t, body: { pickId: id } })).status, 200);
  } finally {
    await e.close();
  }
});

test("보류 세대 — 선택 창이 열린 사이 보류가 관측되면 복구 뒤라도 그 선택 번호 발급 0(적용·상태 GET 관측 경로)", async () => {
  for (const observePath of ["write", "get"]) {
    const mr = fakeRoot();
    let move = { state: "idle" };
    mr.status = async () => ({ move, output: { dir: "E:\\Out", set: true, underRoot: true, exists: true } });
    let gate = deferred();
    mr.pick = async (purpose) => (mr.calls.push(["pick", purpose]), gate.promise);
    const e = await engine({ modelRoot: mr });
    try {
      const t = await e.pair(NEW);
      const size = e.picks.size;
      const stale = e.call("POST", "/image-models/pick-root", { origin: NEW, token: t });
      while (!mr.calls.some((c) => c[0] === "pick")) await new Promise((r) => setTimeout(r, 5));
      move = { state: "failed", reason: "needs-check" };
      if (observePath === "write") {
        const w = await e.call("POST", "/image-output", { origin: NEW, token: t, body: { pickId: "0".repeat(32) } });
        assert.deepEqual([w.status, w.body.reason], [409, "busy"]);
      } else {
        const g = await e.call("GET", "/image-output", { origin: NEW, token: t });
        assert.equal(g.status, 200); // 조회는 되지만 보류를 관측함
        assert.equal("settled" in g.body || JSON.stringify(g.body).includes("needs"), false);
      }
      move = { state: "idle" }; // 선택 창이 돌아오기 전에 복구
      gate.resolve("E:\\Old Pick");
      const s = await stale;
      assert.deepEqual([s.status, s.body.reason], [409, "busy"], observePath);
      assert.equal(e.picks.size, size); // 오래된 선택은 번호 발급 0
      // 같은 엔진의 최신 새 선택은 정상
      gate = deferred();
      const fresh = e.call("POST", "/image-models/pick-root", { origin: NEW, token: t });
      await new Promise((r) => setTimeout(r, 20));
      gate.resolve("E:\\New Pick");
      const f = await fresh;
      assert.equal(f.status, 200);
      assert.equal((await e.call("POST", "/image-models/root", { origin: NEW, token: t, body: { pickId: f.body.pickId } })).status, 202);
      // 기존 0.8.8 그림 모델 폴더 흐름은 그대로
      const pf = await e.call("POST", "/image-models/pick-folder", { origin: NEW, token: t });
      assert.equal((await e.call("POST", "/image-models/folder", { origin: NEW, token: t, body: { pickId: pf.body.pickId, mode: "move" } })).body.ok, true);
    } finally {
      await e.close();
    }
  }
});

test("보류 세대 — 보류 관측이 없으면 창이 오래 열려 있어도 정상 발급, 다른 엔진에는 영향 없음", async () => {
  const mr1 = fakeRoot();
  const mr2 = fakeRoot();
  let gate = deferred();
  mr1.pick = async (p) => (mr1.calls.push(["pick", p]), gate.promise);
  const e1 = await engine({ modelRoot: mr1 });
  const e2 = await engine({ modelRoot: mr2 });
  try {
    const t1 = await e1.pair(NEW);
    const t2 = await e2.pair(NEW);
    const p = e1.call("POST", "/image-output/pick", { origin: NEW, token: t1 });
    await new Promise((r) => setTimeout(r, 20));
    mr2.move = { state: "failed", reason: "needs-check" }; // 다른 엔진의 보류 관측
    assert.equal((await e2.call("POST", "/image-output/pick", { origin: NEW, token: t2 })).status, 409);
    assert.equal((await e1.call("GET", "/image-output", { origin: NEW, token: t1 })).status, 200); // 같은 엔진 idle 조회
    gate.resolve("E:\\Out");
    assert.equal((await p).status, 200);
  } finally {
    await e1.close();
    await e2.close();
  }
});

test("번호 만료 — 기존 folder 5분, 새 root·output 10분(저장소·게이트웨이)", async () => {
  let now = 1_000_000;
  const store = createPickStore({ now: () => now });
  const who = { origin: NEW, scope: "s", token: "t" };
  const ids = Object.fromEntries(["folder", "root", "output"].map((p) => [p, store.issue({ ...who, dir: `E:\\${p}`, purpose: p })]));
  now += 5 * 60_000 + 1;
  assert.deepEqual(store.takeFor(ids.folder, who, "folder"), { reason: "used" }); // 5분 지남
  now += 4 * 60_000; // 9분
  assert.deepEqual(store.takeFor(ids.root, who, "root"), { dir: "E:\\root" });
  now += 60_001; // 10분 넘음
  assert.deepEqual(store.takeFor(ids.output, who, "output"), { reason: "used" });
  // 게이트웨이에서도 같은 시계로
  let clock = 5_000_000;
  const gstore = createPickStore({ now: () => clock });
  const e = await engine({ modelRoot: fakeRoot(), picks: gstore });
  try {
    const t = await e.pair(NEW);
    const o = (await e.call("POST", "/image-output/pick", { origin: NEW, token: t })).body.pickId;
    const f = (await e.call("POST", "/image-models/pick-folder", { origin: NEW, token: t })).body.pickId;
    clock += 6 * 60_000;
    assert.equal((await e.call("POST", "/image-models/folder", { origin: NEW, token: t, body: { pickId: f, mode: "move" } })).status, 400); // 옛 목적 5분 만료(0.8.7 문구)
    assert.equal((await e.call("POST", "/image-output", { origin: NEW, token: t, body: { pickId: o } })).status, 200); // 새 목적은 아직
    const o2 = (await e.call("POST", "/image-output/pick", { origin: NEW, token: t })).body.pickId;
    clock += 10 * 60_000 + 1;
    assert.equal((await e.call("POST", "/image-output", { origin: NEW, token: t, body: { pickId: o2 } })).body.reason, "used");
  } finally {
    await e.close();
  }
});

test("격리 사이트가 아닌 출처는 새 주소 403, 토큰 없으면 401", async () => {
  const e = await engine({ modelRoot: fakeRoot() });
  try {
    const t = await e.pair(NEW);
    assert.equal((await e.call("POST", "/image-output/pick", { origin: NEW })).status, 401);
    assert.equal((await e.call("POST", "/image-output/pick", { origin: MUSIC, token: t })).status, 403);
    assert.equal((await e.call("GET", "/image-output", { origin: MUSIC, token: t })).status, 403);
  } finally {
    await e.close();
  }
});

test("main.mjs는 실행기를 만들지 않아 기능을 광고하지 않음(model-root·image-output 표시 0)", async () => {
  const main = await readFile(new URL("../src/main.mjs", import.meta.url), "utf8");
  assert.doesNotMatch(main, /"model-root"|"image-output"|modelRoot\s*:/);
});

test("N5 이름 경계 — 고른 폴더 이름이 사용자 이름을 드러내면 name 칸 생략(4곳), 그 밖은 그대로", { skip: WIN_ONLY }, async () => {
  const B = String.fromCharCode(92);
  const win = (...s) => s.join(B);
  const PROF = win("C:", "Users", "홍길동");
  for (const picked of [PROF, win("C:", "Users", "HONGGI~1"), win("D:", "Backup", "홍길동"), win("c:", "users", "홍길동") + B]) {
    const mr = fakeRoot({ pickDir: picked, status: async () => ({ move: { state: "idle", done: 0, total: 0 }, output: { dir: picked, set: true, underRoot: false, exists: true } }) });
    const e = await engine({ modelRoot: mr, extra: { profileDir: PROF, pickFolder: async () => picked } });
    try {
      const t = await e.pair(NEW);
      const root = await e.call("POST", "/image-models/pick-root", { origin: NEW, token: t });
      const out = await e.call("POST", "/image-output/pick", { origin: NEW, token: t });
      const folder = await e.call("POST", "/image-models/pick-folder", { origin: NEW, token: t });
      const got = await e.call("GET", "/image-output", { origin: NEW, token: t });
      const applied = await e.call("POST", "/image-output", { origin: NEW, token: t, body: { pickId: out.body.pickId } });
      for (const r of [root, out, folder, got, applied]) {
        assert.equal(r.status, 200, picked);
        assert.equal("name" in r.body, false, picked);
        assert.equal(r.text.includes("홍길동") || r.text.includes("HONGGI"), false, picked);
      }
      assert.match(root.body.pickId, /^[0-9a-f]{32}$/); // 번호·드라이브는 그대로
    } finally {
      await e.close();
    }
  }
  // 프로필 밖·이름이 다른 폴더는 그대로
  const ok = win("E:", "Free_AI_Model");
  const mr = fakeRoot({ pickDir: ok });
  const e = await engine({ modelRoot: mr, extra: { profileDir: PROF, pickFolder: async () => win("F:", "Models") } });
  try {
    const t = await e.pair(NEW);
    assert.equal((await e.call("POST", "/image-models/pick-root", { origin: NEW, token: t })).body.name, "Free_AI_Model");
    assert.equal((await e.call("POST", "/image-models/pick-folder", { origin: NEW, token: t })).body.name, "Models");
  } finally {
    await e.close();
  }
  // 프로필 불명이면 판정 불가 → 생략
  const e2 = await engine({ modelRoot: fakeRoot({ pickDir: ok }), extra: { profileDir: "" } });
  try {
    const t = await e2.pair(NEW);
    assert.equal("name" in (await e2.call("POST", "/image-models/pick-root", { origin: NEW, token: t })).body, false);
  } finally {
    await e2.close();
  }
});

test("N5 2단계 shown — 다섯 응답에 프로필 한 칸만 가린 전체 경로, 확실하지 않으면 칸 생략", { skip: WIN_ONLY }, async () => {
  const B = String.fromCharCode(92);
  const win = (...s) => s.join(B);
  const PROF = win("C:", "Users", "홍길동");
  const same = { realpath: async (x) => x };
  const run = async (picked, realpathFs, profileDir = PROF) => {
    const mr = fakeRoot({ pickDir: picked, status: async () => ({ move: { state: "idle", done: 0, total: 0 }, output: { dir: picked, set: true, underRoot: false, exists: true } }) });
    const e = await engine({ modelRoot: mr, extra: { profileDir, realpathFs, pickFolder: async () => picked } });
    try {
      const t = await e.pair(NEW);
      const root = await e.call("POST", "/image-models/pick-root", { origin: NEW, token: t });
      const out = await e.call("POST", "/image-output/pick", { origin: NEW, token: t });
      const folder = await e.call("POST", "/image-models/pick-folder", { origin: NEW, token: t });
      const got = await e.call("GET", "/image-output", { origin: NEW, token: t });
      const applied = await e.call("POST", "/image-output", { origin: NEW, token: t, body: { pickId: out.body.pickId } });
      return [root, out, folder, got, applied];
    } finally {
      await e.close();
    }
  };
  // 프로필 안 → 사용자 이름 한 칸만 가림, 다섯 응답 모두
  for (const r of await run(win("C:", "Users", "홍길동", "Documents", "AI"), same)) {
    assert.equal(r.body.shown, win("C:", "Users", "…", "Documents", "AI"));
    assert.equal(r.text.includes("홍길동"), false);
  }
  // 프로필 밖 → 전체 경로 그대로
  for (const r of await run(win("E:", "Free_AI_Model", "Image_Model"), same)) assert.equal(r.body.shown, win("E:", "Free_AI_Model", "Image_Model"));
  // 실제 경로 확인 실패·UNC·프로필 불명 → shown 칸 없음(이름 칸 규칙은 1단계 그대로)
  const fail = { realpath: async () => { throw Object.assign(new Error("x"), { code: "ENOENT" }); } };
  for (const [picked, fs, prof] of [[win("E:", "X"), fail, PROF], [B + B + win("nas", "share", "AI"), same, PROF], [win("E:", "X"), same, ""]]) {
    for (const r of await run(picked, fs, prof)) assert.equal("shown" in r.body, false, picked);
  }
  // 정션으로 풀리면 실제 위치를 가려서
  const junction = { realpath: async (x) => (x === win("D:", "link") ? win("C:", "Users", "홍길동", "AI") : x) };
  for (const r of await run(win("D:", "link"), junction)) assert.equal(r.body.shown, win("C:", "Users", "…", "AI"));
});

test("N5 표시 보완 — pick-folder drive는 실제 드라이브 뿌리만, UNC·장치 경로는 칸 생략(서버·공유 이름 노출 0)", { skip: WIN_ONLY }, async () => {
  const B = String.fromCharCode(92);
  const win = (...s) => s.join(B);
  const UNC_PROF = B + B + win("server", "SyntheticProfileUser");
  const cases = [
    [B + B + win("server", "SyntheticProfileUser", "Models"), UNC_PROF, undefined], // Master 재현
    [B + B + win("nas", "share", "Models"), win("C:", "Users", "a"), undefined],
    [B + B + win("?", "C:", "Models"), win("C:", "Users", "a"), undefined],
    [B + B + win(".", "C:", "Models"), win("C:", "Users", "a"), undefined],
    [win("e:", "Models"), win("C:", "Users", "a"), "E:" + B], // 일반 드라이브 기존 표시 보존(대문자)
    [win("F:", "Models Old", "x"), win("C:", "Users", "a"), "F:" + B],
  ];
  for (const [picked, prof, drive] of cases) {
    const e = await engine({ extra: { profileDir: prof, pickFolder: async () => picked, realpathFs: { realpath: async (x) => x } } });
    try {
      const t = await e.pair(NEW);
      const r = await e.call("POST", "/image-models/pick-folder", { origin: NEW, token: t });
      assert.equal(r.status, 200, picked);
      assert.match(r.body.pickId, /^[0-9a-f]{32}$/);
      assert.equal(r.body.expiresInSec, 300);
      assert.equal(r.body.drive, drive, picked);
      if (drive === undefined) {
        assert.equal("drive" in r.body, false);
        for (const s of ["SyntheticProfileUser", "server", "nas", "share"]) assert.equal(r.text.includes(s), false, `${picked} ${s}`);
      }
    } finally {
      await e.close();
    }
  }
});

test("N5 3단계(게이트웨이) — 스냅숏 root 칸·설정 변경 잠금, 스냅숏 없으면 기존 동작", { skip: WIN_ONLY }, async () => {
  const B = String.fromCharCode(92);
  const win = (...s) => s.join(B);
  const PROF = win("C:", "Users", "홍길동");
  const same = { realpath: async (x) => x };
  const mk = (view, more = {}) =>
    engine({
      extra: {
        profileDir: PROF,
        realpathFs: same,
        modelRootView: view,
        storage: { report: async () => ({}), remove: async () => ({ ok: true }), move: async () => (more.moves.push(1), { ok: true }) },
        setQuality: async () => (more.qualities.push(1), { ok: true }),
        moveImageModels: async () => (more.imgMoves.push(1), { ok: true }),
        pickFolder: async () => win("E:", "Pics"),
        ...more.extra,
      },
    });
  // (1) idle 스냅숏 → root 칸(정해진 형식), 설정 변경 허용
  const rec = { moves: [], qualities: [], imgMoves: [] };
  const st = { modelsTogether: true, outputsUnderRoot: false, move: { state: "idle" } };
  let e = await mk(async () => ({ busy: false, root: win("E:", "Free_AI_Model"), ...st }), rec);
  try {
    const t = await e.pair(NEW);
    const g = await e.call("GET", "/image-models", { origin: NEW, token: t });
    assert.deepEqual(g.body.root, { name: "Free_AI_Model", drive: "E", modelsTogether: true, outputsUnderRoot: false, move: { state: "idle", done: 0, total: 0 }, shown: win("E:", "Free_AI_Model") });
    const tm = await e.pair(MUSIC); // idle이면 설정 변경 허용
    assert.equal((await e.call("POST", "/quality", { origin: MUSIC, token: tm, body: { tier: "base" } })).status, 200);
    assert.equal((await e.call("POST", "/storage/move", { origin: MUSIC, token: tm, body: { path: win("E:", "X"), mode: "move" } })).status, 200);
    assert.deepEqual([rec.qualities.length, rec.moves.length], [1, 1]);
  } finally {
    await e.close();
  }
  // 프로필 안 루트 → 이름 생략·shown 가림
  e = await mk(async () => ({ busy: false, root: PROF, ...st }), rec);
  try {
    const t = await e.pair(NEW);
    const g = await e.call("GET", "/image-models", { origin: NEW, token: t });
    assert.deepEqual(g.body.root, { drive: "C", modelsTogether: true, outputsUnderRoot: false, move: { state: "idle", done: 0, total: 0 }, shown: win("C:", "Users", "…") });
    assert.equal(g.text.includes("홍길동"), false);
  } finally {
    await e.close();
  }
  // (2) 진행 중·보류·불명·예외 → root 없음 또는 그대로, 설정 변경 주소 409·호출 0
  for (const view of [async () => ({ busy: true, root: win("E:", "R") }), async () => ({ busy: false, hold: "boot", root: win("E:", "R") }), async () => ({ root: win("E:", "R") }), async () => null, async () => { throw new Error("C:" + B + "secret"); }]) {
    const r2 = { moves: [], qualities: [], imgMoves: [] };
    const e2 = await mk(view, r2);
    try {
      const t = await e2.pair(NEW);
      const pf = await e2.call("POST", "/image-models/pick-folder", { origin: NEW, token: t });
      const folder = await e2.call("POST", "/image-models/folder", { origin: NEW, token: t, body: { pickId: pf.body.pickId, mode: "move" } });
      assert.equal(folder.status, 409);
      assert.equal(folder.body.error.includes("secret"), false);
      const g = await e2.call("GET", "/image-models", { origin: NEW, token: t });
      if (g.body.root) assert.equal(g.body.root.drive, "E"); // busy:true는 위치 표시만 허용(설정 변경과 무관)
      // 전체 권한 출처(음악 사이트)의 저장 공간 옮기기·음질 바꾸기도 409·호출 0
      const tm = await e2.pair(MUSIC);
      const sm = await e2.call("POST", "/storage/move", { origin: MUSIC, token: tm, body: { path: win("E:", "X"), mode: "move" } });
      const q = await e2.call("POST", "/quality", { origin: MUSIC, token: tm, body: { tier: "base" } });
      const lf = await e2.call("POST", "/image-models/folder", { origin: MUSIC, token: tm, body: { path: win("E:", "Y"), mode: "move" } });
      assert.deepEqual([sm.status, q.status, lf.status], [409, 409, 409]);
      assert.deepEqual([r2.imgMoves.length, r2.moves.length, r2.qualities.length], [0, 0, 0]);
    } finally {
      await e2.close();
    }
  }
  // (3) 스냅숏 함수가 없으면(이전 구성) root 칸 없음·기존 흐름 그대로
  const e3 = await engine({ extra: { profileDir: PROF } });
  try {
    const t = await e3.pair(NEW);
    const g = await e3.call("GET", "/image-models", { origin: NEW, token: t });
    assert.equal("root" in g.body, false);
    const pf = await e3.call("POST", "/image-models/pick-folder", { origin: NEW, token: t });
    assert.equal((await e3.call("POST", "/image-models/folder", { origin: NEW, token: t, body: { pickId: pf.body.pickId, mode: "move" } })).body.ok, true);
  } finally {
    await e3.close();
  }
});

test("12절 root 모양 — 세 상태 칸이 하나라도 불명이면 root 카드 생략(빈 칸을 false·idle로 오해 방지), 정상 함께/분리/이동 표시", { skip: WIN_ONLY }, async () => {
  const B = String.fromCharCode(92);
  const R = ["E:", "Free_AI_Model"].join(B);
  const run = async (view) => {
    const e = await engine({ extra: { profileDir: ["C:", "Users", "a"].join(B), realpathFs: { realpath: async (x) => x }, modelRootView: view } });
    try {
      const t = await e.pair(NEW);
      return (await e.call("GET", "/image-models", { origin: NEW, token: t })).body.root;
    } finally {
      await e.close();
    }
  };
  // ECOM 반례: 칸이 비면 화면이 false/idle로 읽음 → 카드 자체 생략
  for (const v of [
    { busy: false, root: R },
    { busy: false, root: R, modelsTogether: true, outputsUnderRoot: true },
    { busy: false, root: R, modelsTogether: undefined, outputsUnderRoot: true, move: { state: "idle" } },
    { busy: false, root: R, modelsTogether: true, outputsUnderRoot: "yes", move: { state: "idle" } },
  ]) assert.equal(await run(async () => v), undefined, JSON.stringify(v));
  // 정상 함께·분리·이동(진행 중에도 위치 표시는 하고 move로 진행을 알림)
  assert.deepEqual(await run(async () => ({ busy: false, root: R, modelsTogether: true, outputsUnderRoot: true, move: { state: "idle" } })), { name: "Free_AI_Model", drive: "E", modelsTogether: true, outputsUnderRoot: true, move: { state: "idle", done: 0, total: 0 }, shown: R });
  assert.equal((await run(async () => ({ busy: false, root: R, modelsTogether: false, outputsUnderRoot: false, move: { state: "idle" } }))).modelsTogether, false);
  const moving = await run(async () => ({ busy: true, root: R, modelsTogether: true, outputsUnderRoot: false, move: { state: "recovering" } }));
  assert.deepEqual(moving.move, { state: "recovering", done: 0, total: 0 });
  // 열거 밖 상태는 scopedMove 규칙으로 failed·needs-check
  assert.equal((await run(async () => ({ busy: true, root: R, modelsTogether: true, outputsUnderRoot: true, move: { state: "weird" } }))).move.state, "failed");
});

test("현재 그림 모델 폴더 — 실제 사용 경로만 가려서 표시하고 이동 중·확인 불가면 생략", async () => {
  const profileDir = process.platform === "win32" ? "C:\\Users\\tester-local" : "/Users/tester-local";
  const active = path.join(profileDir, "Documents", "CurrentModels");
  const expected = path.join(path.dirname(profileDir), "…", "Documents", "CurrentModels");
  const rootDir = path.join(path.parse(profileDir).root, "AIMaster");
  const state = { variants: [], dir: active, moving: null };
  const view = { busy: false, root: rootDir, modelsTogether: false, outputsUnderRoot: false, move: { state: "idle" } };
  let show = true;
  const e = await engine({ extra: {
    imageArt: { state: async () => state },
    modelRootView: async () => view,
    profileDir,
    realpathFs: { realpath: async (value) => {
      if (!show) throw new Error("확인 불가");
      return value;
    } },
  } });
  try {
    const token = await e.pair(NEW);
    const read = () => e.call("GET", "/image-models", { origin: NEW, token });
    const result = await read();
    assert.equal(result.status, 200);
    assert.equal(result.body.folderShown, expected);
    assert.equal(result.body.root.shown, rootDir);
    assert.doesNotMatch(result.text, /tester-local/);
    assert.equal("dir" in result.body, false);

    state.moving = { done: 1, total: 2 };
    assert.equal("folderShown" in (await read()).body, false);
    state.moving = null;
    view.busy = true;
    assert.equal("folderShown" in (await read()).body, false);
    view.busy = false;

    state.dir = path.join(path.parse(profileDir).root, "NewImageModels");
    assert.equal((await read()).body.folderShown, state.dir);
    show = false;
    assert.equal("folderShown" in (await read()).body, false);
  } finally {
    await e.close();
  }
});

test("현재 그림 모델 폴더 — 기존 이미지 자동화·음악 출처 응답에는 folderShown이 없고 기존 모양 그대로(경계 고정)", async () => {
  const STUDIO = "https://ai-image-studio.buylife.xyz";
  const profileDir = process.platform === "win32" ? "C:\\Users\\tester-local" : "/Users/tester-local";
  const state = { variants: [], dir: path.join(profileDir, "Documents", "CurrentModels"), moving: null };
  const view = { busy: false, root: path.join(path.parse(profileDir).root, "AIMaster"), modelsTogether: false, outputsUnderRoot: false, move: { state: "idle" } };
  const e = await engine({ extra: { imageArt: { state: async () => state }, modelRootView: async () => view, profileDir, realpathFs: { realpath: async (v) => v } } });
  try {
    const legacy = await e.pair(MUSIC); // 기존 토큰(범위 밖)
    for (const origin of [STUDIO, MUSIC]) {
      const r = await e.call("GET", "/image-models", { origin, token: legacy });
      assert.equal(r.status, 200, origin);
      assert.equal("folderShown" in r.body, false, `${origin}에 folderShown 없음`);
      assert.equal("root" in r.body, false, `${origin}에 root 카드 없음`);
      assert.deepEqual(r.body, state, `${origin}는 기존 공용 응답(imageArt.state 원본) 그대로`);
    }
    // 같은 엔진의 새 범위 응답만 folderShown — 원본 dir·사용자 이름은 없음
    const t = await e.pair(NEW);
    const s = await e.call("GET", "/image-models", { origin: NEW, token: t });
    assert.equal(s.body.folderShown, path.join(path.dirname(profileDir), "…", "Documents", "CurrentModels"));
    assert.equal("dir" in s.body, false);
    assert.doesNotMatch(s.text, /tester-local/);
  } finally {
    await e.close();
  }
});

test("현재 그림 모델 폴더 — modelRootView 예외·보류(hold)면 200이고 root·folderShown 둘 다 없음, 경로·오류 글 비노출", async () => {
  const profileDir = process.platform === "win32" ? "C:\\Users\\tester-local" : "/Users/tester-local";
  const state = { variants: [], dir: path.join(profileDir, "Documents", "CurrentModels"), moving: null };
  const root =path.join(path.parse(profileDir).root, "AIMaster");
  const views = [
    async () => {
      throw new Error(`읽기 실패 ${profileDir} secret`);
    },
    async () => ({ busy: true, hold: "boot", root, modelsTogether: false, outputsUnderRoot: false, move: { state: "idle" } }),
    async () => ({ busy: false, hold: "boot", root, modelsTogether: false, outputsUnderRoot: false, move: { state: "idle" } }),
  ];
  for (const modelRootView of views) {
    const e = await engine({ extra: { imageArt: { state: async () => state }, modelRootView, profileDir, realpathFs: { realpath: async (v) => v } } });
    try {
      const t = await e.pair(NEW);
      const r = await e.call("GET", "/image-models", { origin: NEW, token: t });
      assert.equal(r.status, 200);
      assert.equal("root" in r.body, false);
      assert.equal("folderShown" in r.body, false);
      assert.equal("dir" in r.body, false);
      assert.doesNotMatch(r.text, /tester-local|secret/);
      assert.ok(Array.isArray(r.body.families), "그림 모델 목록 칸은 그대로");
    } finally {
      await e.close();
    }
  }
  // 대조: 같은 준비에서 보기가 정상이면 root·folderShown이 실제로 나온다(위 생략이 준비 실수가 아님을 확인)
  const stable = async () => ({ busy: false, root, modelsTogether: false, outputsUnderRoot: false, move: { state: "idle" } });
  const e = await engine({ extra: { imageArt: { state: async () => state }, modelRootView: stable, profileDir, realpathFs: { realpath: async (v) => v } } });
  try {
    const t = await e.pair(NEW);
    const r = await e.call("GET", "/image-models", { origin: NEW, token: t });
    assert.equal(r.body.folderShown, path.join(path.dirname(profileDir), "…", "Documents", "CurrentModels"));
    assert.equal(r.body.root.shown, root);
    assert.doesNotMatch(r.text, /tester-local/);
  } finally {
    await e.close();
  }
});
