// N3c 채택 대상 되돌리기 — 메모리 안 시험용 소유자·저널만(실제 폴더·엔진 0). 합성 확인표 R1~R8·V1(문서 13-1).
import { test } from "node:test";
import assert from "node:assert/strict";
import path from "node:path";
import { revertAdoptedTarget } from "../src/adoptRevert.mjs";
import { ADOPT_LOCK_NAME } from "../src/adoptLock.mjs";

const p = path.win32;
const T = "E:\\Free_AI_Model\\Image_Model";
const TO = "1:10";
const LOCK = "1:100";
const code = (c) => Object.assign(new Error(c), { code: c });
const id = (t) => {
  const [d, i] = t.split(":");
  return { dev: BigInt(d), ino: BigInt(i) };
};

/** 메모리 대상 폴더: entries rel → { kind, id: "dev:ino", text? }. hooks.beforeRemove(rel, w) 로 끼어들기 */
function world(entries, hooks = {}) {
  const tree = new Map(Object.entries(entries));
  const dir = { v: id(TO) };
  const calls = [];
  const sameT = (t) => t.dev === dir.v.dev && t.ino === dir.v.ino;
  const owner = {
    async dirId() {
      return dir.v;
    },
    async readLock(target, t, name) {
      const e = tree.get(name);
      if (!e) throw code("ENOENT");
      return { id: id(e.id), text: e.text };
    },
    async list(target, t) {
      if (!sameT(t)) throw code("OWNER_MISMATCH");
      return [...tree].map(([rel, e]) => ({ rel, kind: e.kind, id: id(e.id) }));
    },
    async statEntry(target, t, rel) {
      const e = tree.get(rel);
      if (!e) throw code("ENOENT");
      return id(e.id);
    },
    async removeEntry(target, t, rel, want, kind) {
      calls.push(rel);
      if (hooks.beforeRemove) hooks.beforeRemove(rel, w);
      const e = tree.get(rel);
      if (!e) throw code("ENOENT");
      const cur = id(e.id);
      if (cur.dev !== want.dev || cur.ino !== want.ino || e.kind !== kind) throw code("OWNER_MISMATCH");
      if (kind === "dir" && [...tree.keys()].some((k) => k.startsWith(rel + "/"))) throw code("ENOTEMPTY");
      tree.delete(rel);
    },
  };
  const w = { owner, tree, dir, calls };
  return w;
}
/** 상호 배제 저널: update와 external(다른 기록자)은 한 줄로 서서 하나씩 실행된다. log에 실행 순서를 남긴다 */
function journalOf(cur, { guarded = true } = {}) {
  let chain = Promise.resolve();
  const clone = (v) => JSON.parse(JSON.stringify(v));
  const lock = (task) => {
    const run = chain.then(task);
    chain = run.catch(() => {});
    return run;
  };
  const j = {
    cur,
    guarded,
    log: [],
    async read() {
      return clone(j.cur);
    },
    update(fn) {
      return lock(async () => {
        const r = await fn(clone(j.cur));
        if (r && r.next) j.cur = r.next;
        j.log.push("update");
        return r;
      });
    },
    external(mut) {
      return lock(async () => {
        mut(j.cur);
        j.log.push("external");
      });
    },
  };
  return j;
}
const lockEntry = { [ADOPT_LOCK_NAME]: { kind: "file", id: LOCK, text: "job1" } };
const items = [
  { rel: "sub", kind: "dir", id: "1:201" },
  { rel: "sub/a.bin", kind: "file", id: "1:202" },
  { rel: "b.bin", kind: "file", id: "1:203" },
];
const tree0 = () => ({ ...lockEntry, sub: { kind: "dir", id: "1:201" }, "sub/a.bin": { kind: "file", id: "1:202" }, "b.bin": { kind: "file", id: "1:203" } });
const J = (adoptExtra = {}) => ({ jobId: "job1", genBefore: 3, adopt: { toId: TO, attemptId: "a1a1a1a1a1a1a1a1", lockId: LOCK, items, ...adoptExtra } });
const run = (w, j) => revertAdoptedTarget({ target: T, toId: TO, jobId: "job1", genBefore: 3, lockId: LOCK, decision: { action: "revert" }, owner: w.owner, journal: j, p });

test("R1 — 기록 항목만 있으면 파일 먼저·깊은 것부터 지우고 폴더는 빈 뒤에, 잠금만 남아 ready-to-release", async () => {
  const w = world(tree0());
  const j = journalOf(J());
  const r = await run(w, j);
  assert.deepEqual({ ...r }, { ok: true, action: "ready-to-release", removed: 3 });
  assert.deepEqual(w.calls, ["sub/a.bin", "b.bin", "sub"]);
  assert.deepEqual([...w.tree.keys()], [ADOPT_LOCK_NAME]); // 잠금은 남김(해제는 이번 범위 밖)
  assert.deepEqual(j.cur.adopt.revert, { done: ["sub/a.bin", "b.bin", "sub"] });
});

test("어댑터 없음 — 호출 0", async () => {
  const j = journalOf(J());
  assert.equal((await revertAdoptedTarget({ target: T, toId: TO, jobId: "job1", genBefore: 3, lockId: LOCK, decision: { action: "revert" }, owner: null, journal: j, p })).why, "ownership-unprovable");
});

test("R2~R4·R8 — 선검사 실패는 효과 0(삭제·저널 변화 0)", async () => {
  const cases = [
    ["unrecorded-entry", tree0(), J(), (t) => (t["x.tmp"] = { kind: "file", id: "1:300" })],
    ["unrecorded-entry", tree0(), J(), (t) => (t["sub/new.bin"] = { kind: "file", id: "1:301" })], // 기록된 폴더 안의 미기록 파일
    ["entry-replaced", tree0(), J(), (t) => (t["b.bin"] = { kind: "file", id: "1:999" })], // R3 이름 같고 정체성 다름
    ["intent-without-id", tree0(), J({ items: [...items, { rel: "c.bin", kind: "file" }] }), (t) => (t["c.bin"] = { kind: "file", id: "1:204" })], // R4
    ["vanished-without-record", tree0(), J(), (t) => delete t["b.bin"]], // R8
    ["entry-kind", tree0(), J(), (t) => (t["b.bin"] = { kind: "link", id: "1:203" })],
    ["lock-replaced", tree0(), J(), (t) => (t[ADOPT_LOCK_NAME] = { kind: "file", id: "1:777", text: "job1" })],
  ];
  for (const [why, t, jv, mutate] of cases) {
    mutate(t);
    const w = world(t);
    const j = journalOf(jv);
    const before = JSON.stringify(j.cur);
    const r = await run(w, j);
    assert.equal(r.ok, false, why);
    assert.equal(r.why === why || (why === "lock-replaced" && r.why === "not-owner"), true, `${why} → ${r.why}`);
    assert.deepEqual(w.calls, [], why);
    assert.equal(JSON.stringify(j.cur), before, why);
  }
  // 의도만 있고 실제로 없는 항목(만들기 전 끊김)은 문제 없음
  const w = world(tree0());
  assert.equal((await run(w, journalOf(J({ items: [...items, { rel: "never.bin", kind: "file" }] })))).ok, true);
});

test("R5·R7 — 둘째 항목 직전 정체성이 바뀌면 첫 항목만 지워지고 멈춤, 다시 시도하면 선검사에서 그 항목 보류", async () => {
  const w = world(tree0(), { beforeRemove: () => {} });
  const t = w.tree;
  const j = journalOf(J());
  // 첫 삭제 뒤 b.bin 정체성 교체
  const orig = w.owner.removeEntry;
  w.owner.removeEntry = async (...a) => {
    await orig(...a);
    if (a[2] === "sub/a.bin") t.set("b.bin", { kind: "file", id: "1:888" });
  };
  const r = await run(w, j);
  assert.equal(r.why, "entry-replaced");
  assert.equal(r.removed, 1);
  assert.equal(t.has("b.bin") && t.has("sub") && t.has(ADOPT_LOCK_NAME), true);
  assert.deepEqual(j.cur.adopt.revert, { done: ["sub/a.bin"], deleting: "b.bin" });
  // R7: 「없음 + 삭제 완료」 항목은 건너뛰지만, 교체된 b.bin 때문에 선검사에서 멈춤(효과 0)
  w.owner.removeEntry = orig;
  w.calls.length = 0;
  const again = await run(w, j);
  assert.equal(again.ok, false);
  assert.deepEqual(w.calls, []);
  // b.bin을 원래 정체성으로 되돌리면 deleting 표시가 있어도 이어서 진행
  t.set("b.bin", { kind: "file", id: "1:203" });
  const third = await run(w, j);
  assert.deepEqual({ ...third }, { ok: true, action: "ready-to-release", removed: 2 });
});

test("삭제 의도만 남고 그 항목이 사라짐 — interrupted-delete(누가 지웠는지 모름)", async () => {
  const t = tree0();
  delete t["b.bin"];
  const w = world(t);
  const r = await run(w, journalOf(J({ revert: { done: [], deleting: "b.bin" } })));
  assert.equal(r.ok, false);
  assert.deepEqual(w.calls, []);
});

test("R6 — 선검사 뒤 기록된 폴더 안에 새 파일: rmdir 실패, 폴더·새 파일·잠금·저널 보존, 이후 효과 0", async () => {
  const w = world(tree0(), {
    beforeRemove: (rel, ww) => {
      if (rel === "sub") ww.tree.set("sub/late.bin", { kind: "file", id: "1:400" });
    },
  });
  const j = journalOf(J());
  const r = await run(w, j);
  assert.equal(r.why, "dir-not-empty");
  assert.equal(r.removed, 2);
  assert.equal(w.tree.has("sub") && w.tree.has("sub/late.bin") && w.tree.has(ADOPT_LOCK_NAME), true);
  assert.deepEqual(j.cur.adopt.revert, { done: ["sub/a.bin", "b.bin"], deleting: "sub" });
});

test("V1 — 마지막 확인에서 늦게 생긴 항목: ready 0, 잠금·저널·항목 보존", async () => {
  const w = world(tree0(), {
    beforeRemove: (rel, ww) => {
      if (rel === "sub") ww.tree.set("late.txt", { kind: "file", id: "1:500" });
    },
  });
  const j = journalOf(J());
  const r = await run(w, j);
  assert.equal(r.why, "late-entry");
  assert.equal(w.tree.has("late.txt") && w.tree.has(ADOPT_LOCK_NAME), true);
});

test("삭제 도중 저널이 다른 작업으로 바뀜·대상 교체 — 그 순간부터 효과 0", async () => {
  const w = world(tree0());
  const j = journalOf(J());
  const orig = w.owner.removeEntry;
  w.owner.removeEntry = async (...a) => {
    await orig(...a);
    j.external((c) => (c.genBefore = 9)); // 보호 구간 안이라 기다리지 않고 줄만 선다 — 이 삭제·완료 기록 뒤에 실행
  };
  const r = await run(w, j);
  assert.equal(r.why, "journal-changed");
  assert.equal(r.removed, 1); // 실제로 지운 1개는 정확히 알리고, 완료 기록은 막힘(다른 작업 저널을 덮지 않음)
  assert.equal(j.cur.genBefore, 9);
  const w2 = world(tree0());
  const orig2 = w2.owner.removeEntry;
  w2.owner.removeEntry = async (...a) => {
    await orig2(...a);
    w2.dir.v = id("1:11");
  };
  const r2 = await run(w2, journalOf(J()));
  assert.equal(r2.ok, false);
  assert.equal(r2.removed, 1);
  assert.equal(w2.tree.size, 3);
});

test("진입 조건 — N3b 판정이 revert가 아니면 호출 0", async () => {
  for (const decision of [undefined, null, { action: "complete", commitSettings: true }, { action: "hold", why: "x" }, { action: "revert", extra: 1 }, "revert"]) {
    const w = world(tree0());
    const j = journalOf(J());
    let reads = 0;
    const jj = { read: async () => (reads++, j.read()), update: j.update };
    const r = await revertAdoptedTarget({ target: T, toId: TO, jobId: "job1", genBefore: 3, lockId: LOCK, decision, owner: w.owner, journal: jj, p });
    assert.equal(r.why, "not-revert-decision", JSON.stringify(decision));
    assert.equal(w.calls.length + reads, 0);
  }
});

test("Master 재현 — 선검사 뒤 같은 작업 식별 그대로 저널 항목만 빠지거나 바뀌면 삭제 0·증거 보존", async () => {
  // (가) 첫 의도 기록 직전에 items에서 b.bin 기록을 뺌 → 의도 기록 거절, removeEntry 0, 저널은 바뀐 그대로
  for (const mutate of [
    (c) => (c.adopt.items = c.adopt.items.filter((x) => x.rel !== "b.bin")),
    (c) => (c.adopt.items = c.adopt.items.map((x) => (x.rel === "b.bin" ? { ...x, id: "1:777" } : x))),
    (c) => (c.note = "other writer"),
  ]) {
    const w = world(tree0());
    const j = journalOf(J());
    const upd = j.update;
    let first = true;
    j.update = async (fn) => {
      if (first) {
        first = false;
        mutate(j.cur);
      }
      return upd(fn);
    };
    const snapshot = () => JSON.stringify(j.cur);
    const r = await run(w, j);
    assert.equal(r.why, "journal-changed");
    assert.deepEqual(w.calls, []);
    const after = snapshot();
    assert.equal(after.includes("deleting"), false); // 이전 상태로 덮지 않음
  }
  // (나) 의도 기록 뒤·보호 구간 전에 다른 기록자가 항목 기록을 뺌(변경이 먼저) → 보호 구간에서 걸려 removeEntry 0
  const w = world(tree0());
  const j = journalOf(J());
  const upd = j.update;
  let n = 0;
  j.update = async (fn) => {
    n += 1;
    const r0 = await upd(fn);
    if (n === 1) await j.external((c) => (c.adopt.items = c.adopt.items.filter((x) => x.rel !== "sub/a.bin")));
    return r0;
  };
  const r = await run(w, j);
  assert.equal(r.why, "journal-changed");
  assert.deepEqual(w.calls, []);
  assert.equal(w.tree.size, 4);
  assert.equal(j.cur.adopt.items.some((x) => x.rel === "sub/a.bin"), false); // 다른 기록자의 변경을 덮지 않음
  // (다) 첫 항목 완료 뒤 둘째 의도 직전에 진행 칸(done)을 다른 값으로 → 남은 삭제 0, removed 1
  const w2 = world(tree0());
  const j2 = journalOf(J());
  const upd2 = j2.update;
  let k = 0;
  j2.update = async (fn) => {
    k += 1;
    if (k === 3) j2.cur = { ...j2.cur, adopt: { ...j2.cur.adopt, revert: { done: [] } } };
    return upd2(fn);
  };
  const r2 = await run(w2, j2);
  assert.equal(r2.why, "journal-changed");
  assert.equal(r2.removed, 1);
  assert.deepEqual(w2.calls, ["sub/a.bin"]);
});

test("Master 재현 — statEntry 중 다른 기록자가 같은 작업 항목을 빼면: 삭제 구간이 먼저면 변경은 그 뒤로 순서화, 변경이 먼저면 삭제 0", async () => {
  // 삭제 권한(보호 구간)이 먼저: sub/a.bin 지우는 중 statEntry에서 다른 기록자가 줄을 섬 → 우리 삭제·완료 기록 뒤에 실행
  const w = world(tree0());
  const j = journalOf(J());
  const st = w.owner.statEntry;
  let queued = null;
  w.owner.statEntry = async (...a) => {
    if (a[2] === "sub/a.bin" && !queued) queued = j.external((c) => (c.adopt.items = c.adopt.items.filter((x) => x.rel !== "sub/a.bin")));
    return st(...a);
  };
  const r = await run(w, j);
  await queued;
  assert.deepEqual(w.calls, ["sub/a.bin"]); // 첫 삭제는 보호 구간 안에서 끝남
  assert.equal(r.why, "journal-changed"); // 다음 항목은 바뀐 기록 때문에 멈춤
  assert.equal(r.removed, 1);
  assert.deepEqual(j.log.slice(0, 3), ["update", "update", "external"]); // 의도 → 보호 구간(삭제+완료) → 다른 기록자
  assert.deepEqual(j.cur.adopt.revert, { done: ["sub/a.bin"] });
  assert.equal(w.tree.has("b.bin") && w.tree.has("sub"), true);
});

test("보호 수단 미확인 — guarded 선언 없는 저널이면 호출·삭제 0", async () => {
  for (const guarded of [false, undefined, "yes", 1]) {
    const w = world(tree0());
    const j = journalOf(J());
    j.guarded = guarded; // 기본값(true)이 끼어들지 않게 직접 넣음
    let reads = 0;
    const rd = j.read;
    j.read = async () => (reads++, rd());
    const r = await run(w, j);
    assert.equal(r.why, "no-guard", String(guarded));
    assert.deepEqual(w.calls, []);
    assert.equal(reads + j.log.length, 0);
  }
});

test("정상 완료·재시도·삭제 수는 보호 구간에서도 그대로", async () => {
  const w = world(tree0());
  const j = journalOf(J());
  const r = await run(w, j);
  assert.deepEqual({ ...r }, { ok: true, action: "ready-to-release", removed: 3 });
  assert.deepEqual(j.log, ["update", "update", "update", "update", "update", "update", "update"]); // 항목마다 의도 + 보호 구간, 끝에 최종 확인 구간(쓰기 0)
});

test("Master 재현 — 최종 확인 중 다른 기록자가 진행 칸(done)을 바꾸면: 변경이 먼저면 journal-changed, 최종 확인이 먼저면 그 뒤로 순서화", async () => {
  // (가) 변경이 먼저: 마지막 항목 완료 뒤·최종 확인 전에 done을 []로 → ready 0, 삭제 누계 3, 저널·잠금 보존, 최종 확인 쓰기 0
  const w = world(tree0());
  const j = journalOf(J());
  const upd = j.update;
  let n = 0;
  j.update = async (fn) => {
    n += 1;
    if (n === 7) await j.external((c) => (c.adopt.revert = { done: [] }));
    return upd(fn);
  };
  const r = await run(w, j);
  assert.equal(r.ok, false);
  assert.equal(r.why, "journal-changed");
  assert.equal(r.removed, 3);
  assert.deepEqual(j.cur.adopt.revert, { done: [] }); // 덮어쓰지 않음
  assert.equal(w.tree.has(ADOPT_LOCK_NAME), true);
  // (나) 최종 확인이 먼저: 최종 list 호출 중 다른 기록자가 줄을 섬 → 확인이 끝난 뒤 실행, ready
  const w2 = world(tree0());
  const j2 = journalOf(J());
  const ls = w2.owner.list;
  let calls = 0;
  let queued = null;
  w2.owner.list = async (...a) => {
    calls += 1;
    if (calls === 2) queued = j2.external((c) => (c.adopt.revert = { done: [] }));
    return ls(...a);
  };
  const r2 = await run(w2, j2);
  await queued;
  assert.deepEqual({ ...r2 }, { ok: true, action: "ready-to-release", removed: 3 });
  assert.deepEqual(j2.log.slice(-2), ["update", "external"]); // 최종 확인 구간 → 그 뒤 다른 기록자
  // 최종 확인 구간은 저널을 쓰지 않음: 정상 경로의 마지막 저널 = 마지막 완료 기록
  const w3 = world(tree0());
  const j3 = journalOf(J());
  await run(w3, j3);
  assert.deepEqual(j3.cur.adopt.revert, { done: ["sub/a.bin", "b.bin", "sub"] });
});

test("Master 재현 — 보호 구간 어댑터가 콜백을 건너뛰거나 다른 값을 돌려주면 ready 0·needs-check", async () => {
  // 최종 확인(7번째 update)에서 mutator를 부르지 않고 {keep:'unavailable'} 반환 → ready 0, removed 3
  for (const fake of [() => ({ keep: "unavailable" }), () => undefined, () => ({ keep: "checked" }), () => ({ next: null })]) {
    const w = world(tree0());
    const j = journalOf(J());
    const upd = j.update;
    let n = 0;
    j.update = async (fn) => {
      n += 1;
      if (n === 7) return fake();
      return upd(fn);
    };
    let lists = 0;
    const ls = w.owner.list;
    w.owner.list = async (...a) => (lists++, ls(...a));
    const r = await run(w, j);
    assert.equal(r.ok, false);
    assert.equal(r.why, "guard-unconfirmed");
    assert.equal(r.needsCheck, true);
    assert.equal(r.removed, 3);
    assert.equal(lists, 1); // 최종 목록 확인은 실행되지 않음
    assert.equal(w.tree.has(ADOPT_LOCK_NAME), true);
  }
  // 항목별 보호 구간(2번째 update)에서 콜백을 건너뜀 → 삭제 0, 완료로 보지 않음
  const w = world(tree0());
  const j = journalOf(J());
  const upd = j.update;
  let n = 0;
  j.update = async (fn) => {
    n += 1;
    if (n === 2) return { next: { bogus: 1 }, revert: { done: ["sub/a.bin"] } };
    return upd(fn);
  };
  const r = await run(w, j);
  assert.equal(r.why, "guard-unconfirmed");
  assert.equal(r.removed, 0);
  assert.deepEqual(w.calls, []);
  // 회귀: 정상 성공
  const w2 = world(tree0());
  assert.deepEqual({ ...(await run(w2, journalOf(J()))) }, { ok: true, action: "ready-to-release", removed: 3 });
});
