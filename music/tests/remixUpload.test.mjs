// 리믹스 원곡 서명 업로드 판정(lib/remixUpload.ts) — Master MUSIC-REMIX-UPLOAD-413-IMPLEMENT msg_3801d0c7c808
// 범위: 형식·바이트 경계, 회원 경로, 동시 완료(합성 경쟁) 한 요청만 소유, 취소·정리가 연결 파일을 지우지 않음,
// 결과 불명·거절·시간 부족(부분 접수), 270초 마감과 min(120초, 남은 시간−30초), 40초 미만 새 요청 0, 화면 표시.
import test from "node:test";
import assert from "node:assert/strict";
import {
  REMIX_UPLOAD_MAX_BYTES,
  checkUploadRequest,
  checkStoredObject,
  parseUploadPath,
  uploadPathFor,
  claimedPathFor,
  finalizeUpload,
  MISSING_UPLOAD_ERROR,
  createSubmitDeadline,
  runGuardedSunoStep,
  isUncertainSunoError,
  StepTimeoutError,
  isCheckNeeded,
  requestingMarker,
  unknownMarker,
  REQUESTING_STALE_MS,
  submitNotice,
  isOrphanCandidate,
  unreferencedPaths,
  ORPHAN_MIN_AGE_MS,
  checkQuotaAfterUpload,
  PREPARE_FAILED_MESSAGE,
} from "../lib/remixUpload.ts";
import { remixDisplayState } from "../lib/remixDisplayState.ts";

const UID = "4a82ff77-97f7-474d-866e-8e9431858ed3";
const OTHER = "11111111-2222-4333-8444-555555555555";
const ID = "0b0c8e1e-3a9f-4d2b-9c7e-123456789abc";

test("형식·크기 경계: 0 거절, 1B·50MB 허용, 50MB+1 거절, 허용 확장자 6종만", () => {
  assert.equal(checkUploadRequest({ name: "a.mp3", size: 0 }).ok, false);
  assert.equal(checkUploadRequest({ name: "a.mp3", size: 1 }).ok, true);
  assert.equal(checkUploadRequest({ name: "a.mp3", size: REMIX_UPLOAD_MAX_BYTES }).ok, true);
  assert.equal(checkUploadRequest({ name: "a.mp3", size: REMIX_UPLOAD_MAX_BYTES + 1 }).ok, false);
  for (const n of ["a.wav", "a.M4A", "a.aac", "a.flac", "a.ogg"]) assert.equal(checkUploadRequest({ name: n, size: 10 }).ok, true, n);
  for (const n of ["a.exe", "a.mp3.exe", "a", "a.mp4"]) assert.equal(checkUploadRequest({ name: n, size: 10 }).ok, false, n);
  assert.equal(checkUploadRequest({ name: "a.mp3", size: 10, type: "text/html" }).ok, false);
  assert.equal(checkUploadRequest({ name: "a.flac", size: 10, type: "" }).ok, true, "형식을 모르는 브라우저(빈 값)는 확장자로");
  const r = checkUploadRequest({ name: "Song.MP3", size: 10 });
  assert.ok(r.ok && r.ext === "mp3" && r.contentType === "audio/mpeg");
});

test("완료 단계는 저장소 실제 바이트·형식으로 판정(신고값을 믿지 않음)", () => {
  assert.equal(checkStoredObject({ size: REMIX_UPLOAD_MAX_BYTES + 1, mimetype: "audio/mpeg" }).ok, false);
  assert.equal(checkStoredObject({ size: 0, mimetype: "audio/mpeg" }).ok, false);
  assert.equal(checkStoredObject({ size: 100, mimetype: "text/plain;charset=UTF-8" }).ok, false);
  assert.equal(checkStoredObject(null).ok, false);
  const ok = checkStoredObject({ size: 3_450_000, mimetype: "audio/mpeg" });
  assert.ok(ok.ok && ok.bytes === 3_450_000);
});

test("회원 경로: 본인 원래 경로만, 남의 번호·..·다른 폴더·claimed·중첩 거절", () => {
  assert.deepEqual(parseUploadPath(UID, `${UID}/remix-sources/${ID}.mp3`), { id: ID, ext: "mp3" });
  for (const p of [
    `${OTHER}/remix-sources/${ID}.mp3`,
    `${UID}/remix-sources/../${OTHER}/${ID}.mp3`,
    `${UID}/remix/${ID}.mp3`,
    `${UID}/remix-sources/claimed/${ID}.mp3`,
    `${UID}/remix-sources/${ID}.exe`,
    `${UID}/remix-sources/1764300000000.mp3`,
    `/${UID}/remix-sources/${ID}.mp3`,
    null,
  ]) assert.equal(parseUploadPath(UID, p), null, String(p));
  assert.equal(parseUploadPath("not-a-uuid", `not-a-uuid/remix-sources/${ID}.mp3`), null);
});

/** 운영 실측(2026-11-28)과 같은 의미의 저장소 흉내: move는 원본이 있고 대상이 없을 때만 한 번 성공(원자적) */
function fakeStore() {
  const files = new Map();
  const rows = [];
  const calls = { insert: 0, removeOriginal: [] };
  const tick = () => new Promise((r) => setTimeout(r, Math.random() * 3));
  return {
    files,
    rows,
    calls,
    deps: {
      findSourceByPath: async (p) => { await tick(); return rows.find((r) => r.path === p) ?? null; },
      statOriginal: async (p) => { await tick(); return files.get(p) ?? null; },
      claimedExists: async (p) => { await tick(); return files.has(p); },
      removeOriginal: async (p) => { calls.removeOriginal.push(p); files.delete(p); },
      checkQuota: async () => ({ allowed: true, message: null }),
      move: async (from, to) => {
        await tick();
        if (!files.has(from) || files.has(to)) return false; // 이 줄은 await 없이 한 번에 — 원자적 교체
        files.set(to, files.get(from));
        files.delete(from);
        return true;
      },
      insertSource: async (p) => { calls.insert++; await tick(); const r = { id: `src-${rows.length + 1}`, path: p }; rows.push(r); return { id: r.id }; },
    },
  };
}

test("합성 경쟁: 같은 업로드로 완료 10개가 동시에 와도 잡는 요청은 정확히 하나, 원곡 행 1개", async () => {
  for (let round = 0; round < 20; round++) {
    const s = fakeStore();
    s.files.set(uploadPathFor(UID, ID, "mp3"), { size: 1000, mimetype: "audio/mpeg" });
    const out = await Promise.all(Array.from({ length: 10 }, () => finalizeUpload(s.deps, UID, ID, "mp3")));
    const claimed = out.filter((o) => o.kind === "claimed");
    assert.equal(claimed.length, 1, `round ${round}`);
    assert.equal(s.calls.insert, 1);
    assert.ok(out.every((o) => ["claimed", "duplicate", "in_progress"].includes(o.kind)), JSON.stringify(out));
    assert.ok(s.files.has(claimedPathFor(UID, ID, "mp3")));
  }
});

test("이미 접수된 제출을 다시 보내면 duplicate(새 행·새 호출 없음), 파일이 없으면 다시 올리기 안내", async () => {
  const s = fakeStore();
  s.files.set(uploadPathFor(UID, ID, "mp3"), { size: 1000, mimetype: "audio/mpeg" });
  const first = await finalizeUpload(s.deps, UID, ID, "mp3");
  assert.equal(first.kind, "claimed");
  const again = await finalizeUpload(s.deps, UID, ID, "mp3");
  assert.deepEqual(again, { kind: "duplicate", sourceId: first.sourceId });
  assert.equal(s.calls.insert, 1);
  const none = await finalizeUpload(fakeStore().deps, UID, ID, "mp3");
  assert.deepEqual(none, { kind: "rejected", error: MISSING_UPLOAD_ERROR });
});

test("잡은 뒤 원곡 행 전(행 저장 진행 중)에 다시 오면 처리 중 안내 — 자동 재호출 없음", async () => {
  const s = fakeStore();
  s.files.set(claimedPathFor(UID, ID, "mp3"), { size: 1000, mimetype: "audio/mpeg" }); // 이미 잡혔고 행은 아직
  assert.deepEqual(await finalizeUpload(s.deps, UID, ID, "mp3"), { kind: "in_progress" });
  assert.equal(s.calls.insert, 0);
});

test("형식·용량 검사에서 막히면 잡히지 않은 원래 파일만 지우고 행을 만들지 않음", async () => {
  const s = fakeStore();
  const orig = uploadPathFor(UID, ID, "mp3");
  s.files.set(orig, { size: 1000, mimetype: "text/plain" });
  const bad = await finalizeUpload(s.deps, UID, ID, "mp3");
  assert.equal(bad.kind, "rejected");
  assert.deepEqual(s.calls.removeOriginal, [orig]);
  const q = fakeStore();
  q.files.set(orig, { size: 1000, mimetype: "audio/mpeg" });
  q.deps.checkQuota = async (bytes) => { assert.equal(bytes, 1000, "실제 바이트로 판정"); return { allowed: false, message: "가득 참", upgradeUrl: "https://www.buylife.xyz/storage" }; };
  const full = await finalizeUpload(q.deps, UID, ID, "mp3");
  assert.ok(full.kind === "rejected" && full.storageFull && full.upgradeUrl);
  assert.equal(q.calls.insert, 0);
});

test("취소 회귀: 완료가 먼저 잡았으면 취소(원래 경로 지우기)는 연결된 파일을 지우지 못함", async () => {
  const s = fakeStore();
  const orig = uploadPathFor(UID, ID, "mp3");
  s.files.set(orig, { size: 1000, mimetype: "audio/mpeg" });
  const [done] = await Promise.all([finalizeUpload(s.deps, UID, ID, "mp3"), s.deps.removeOriginal(orig).catch(() => undefined)]);
  // 취소가 먼저면 완료는 파일 없음으로 끝나고(행 0), 완료가 먼저면 claimed 파일과 행이 그대로 남아야 한다
  if (done.kind === "claimed") {
    assert.ok(s.files.has(claimedPathFor(UID, ID, "mp3")), "연결된 파일 유지");
    assert.equal(s.rows.length, 1);
  } else {
    assert.equal(s.rows.length, 0);
  }
  // 잡은 뒤 다시 취소해도 claimed는 그대로
  const t = fakeStore();
  t.files.set(orig, { size: 1000, mimetype: "audio/mpeg" });
  await finalizeUpload(t.deps, UID, ID, "mp3");
  await t.deps.removeOriginal(orig);
  assert.ok(t.files.has(claimedPathFor(UID, ID, "mp3")));
});

test("마감: 270초, 단계 시간 제한 = min(120초, 남은 시간 − 30초), 남은 40초 미만이면 새 단계 0", () => {
  let now = 0;
  const d = createSubmitDeadline(0, () => now);
  assert.equal(d.stepTimeoutMs(), 120_000);
  assert.equal(d.canStart(), true);
  now = 170_000; // 남은 100초
  assert.equal(d.stepTimeoutMs(), 70_000);
  now = 230_000; // 남은 40초
  assert.equal(d.canStart(), true);
  assert.equal(d.stepTimeoutMs(), 10_000);
  now = 230_001;
  assert.equal(d.canStart(), false);
  now = 300_000;
  assert.equal(d.stepTimeoutMs(), 0);
});

function stepDeps(over = {}) {
  const log = [];
  const deadline = over.deadline ?? { canStart: () => true, stepTimeoutMs: () => 50, remainingMs: () => 100_000 };
  return {
    log,
    deps: {
      deadline,
      insertRow: async () => { log.push("insert"); return { id: "r1" }; },
      discardRow: async () => { log.push("discard"); },
      prepare: async () => { log.push("prepare"); return ["signed"]; },
      request: async () => { log.push("request"); return "task-1"; },
      accept: async () => { log.push("accept"); return true; },
      markUnknown: async () => { log.push("unknown"); },
      markFailed: async () => { log.push("failed"); },
      ...over,
    },
  };
}

test("Suno 단계: 접수·거절(실패)·시간 초과/연결 끊김/5xx/작업 번호 저장 실패(결과 불명)", async () => {
  let s = stepDeps();
  assert.equal((await runGuardedSunoStep(s.deps)).result, "requested");
  assert.deepEqual(s.log, ["insert", "prepare", "request", "accept"]);

  s = stepDeps({ request: async () => { throw new Error("Suno 리믹스 요청이 실패했습니다. (400) 잘못된 요청"); } });
  assert.equal((await runGuardedSunoStep(s.deps)).result, "failed");
  assert.ok(s.log.includes("failed") && !s.log.includes("unknown"));

  s = stepDeps({ request: async () => { throw new Error("Suno 매시업 요청이 실패했습니다: 크레딧 부족"); } });
  assert.equal((await runGuardedSunoStep(s.deps)).result, "failed");

  s = stepDeps({ request: () => new Promise(() => {}) }); // 응답이 오지 않음 → 50ms 시간 제한
  assert.equal((await runGuardedSunoStep(s.deps)).result, "unknown");
  assert.ok(s.log.includes("unknown") && !s.log.includes("failed"));

  for (const err of [new TypeError("fetch failed"), new SyntaxError("Unexpected token"), new Error("Suno 리믹스 요청이 실패했습니다. (502) Bad Gateway")]) {
    s = stepDeps({ request: async () => { throw err; } });
    assert.equal((await runGuardedSunoStep(s.deps)).result, "unknown", err.message);
  }

  s = stepDeps({ accept: async () => false });
  assert.equal((await runGuardedSunoStep(s.deps)).result, "unknown");
});

test("시간 부족: 시작 전이면 행도 만들지 않고, 행을 만든 뒤 마감에 걸리면 요청 없이 그 행을 지움", async () => {
  let s = stepDeps({ deadline: { canStart: () => false, stepTimeoutMs: () => 0, remainingMs: () => 0 } });
  assert.equal((await runGuardedSunoStep(s.deps)).result, "stopped");
  assert.deepEqual(s.log, []);
  let calls = 0;
  s = stepDeps({ deadline: { canStart: () => calls++ === 0, stepTimeoutMs: () => 1000, remainingMs: () => 39_000 } });
  assert.equal((await runGuardedSunoStep(s.deps)).result, "stopped");
  assert.deepEqual(s.log, ["insert", "discard"]);
});

test("부분 접수: Suno가 느려 시간이 줄면 남은 개수는 요청하지 않음(40초 미만 새 요청 0)", async () => {
  let now = 0;
  const deadline = createSubmitDeadline(0, () => now);
  const started = [];
  let requested = 0;
  for (let i = 0; i < 10; i++) {
    const s = stepDeps({
      deadline,
      request: async () => { started.push(deadline.remainingMs()); now += 60_000; return `t${i}`; }, // 한 번에 60초 걸리는 느린 날
    });
    const r = await runGuardedSunoStep(s.deps);
    if (r.result !== "requested") break;
    requested++;
  }
  assert.equal(requested, 4, "270초 안에 60초씩 4개");
  assert.ok(started.every((ms) => ms >= 40_000), JSON.stringify(started));
  const note = submitNotice({ total: 10, requested, stopped: true, unknown: 0 });
  assert.match(note, /10개 중 4개를 접수했습니다/);
  assert.match(note, /요청하지 않았습니다\(요금 없음\)/);
  assert.equal(submitNotice({ total: 3, requested: 3, stopped: false, unknown: 0 }), null);
  assert.match(submitNotice({ total: 1, requested: 0, stopped: false, unknown: 1 }), /결과 확인 필요/);
});

test("결과 불명 오류 분류: 요청 전 오류(키 없음)는 실패, 시간 초과는 불명", () => {
  assert.equal(isUncertainSunoError(new StepTimeoutError(1000)), true);
  assert.equal(isUncertainSunoError(new Error("Suno API 키가 없습니다. 설정에서 등록해주세요.")), false);
  assert.equal(isUncertainSunoError(new Error("매시업은 원곡 2곡이 필요합니다.")), false);
  assert.equal(isUncertainSunoError(new Error("Suno 리믹스 요청이 실패했습니다. (429) 한도")), false);
  assert.equal(isUncertainSunoError("문자열"), true);
});

test("표시: 결과 불명·오래된 요청 중은 「결과 확인 필요」(새로고침 없음), 10분 안 요청 중은 생성 중(새로고침 숨김)", () => {
  const now = Date.parse("2026-11-28T12:00:00Z");
  const fresh = requestingMarker(new Date(now - 60_000));
  const stale = requestingMarker(new Date(now - REQUESTING_STALE_MS));
  assert.equal(isCheckNeeded(unknownMarker(new Date(now)), now), true);
  assert.equal(isCheckNeeded(stale, now), true);
  assert.equal(isCheckNeeded(fresh, now), false);
  assert.equal(isCheckNeeded("__rsync__:abc", now), false);
  assert.equal(isCheckNeeded(null, now), false);
  const u = remixDisplayState({ status: "generating", error_message: unknownMarker(new Date(now)), extend_hop_count: 0 }, now);
  assert.equal(u.kind, "check_needed");
  assert.equal(u.label, "결과 확인 필요");
  assert.equal(u.showRefresh, false);
  assert.match(u.message, /크레딧 사용 내역/);
  assert.ok(!u.message.includes("__"), "내부 표시 노출 없음");
  const f = remixDisplayState({ status: "generating", error_message: fresh, extend_hop_count: 0 }, now);
  assert.equal(f.kind, "generating");
  assert.equal(f.showRefresh, false);
  const plain = remixDisplayState({ status: "generating", error_message: null, extend_hop_count: 0 }, now);
  assert.equal(plain.kind, "generating");
  assert.equal(plain.showRefresh, true, "기존 생성 중은 그대로");
  assert.equal(remixDisplayState({ status: "failed", error_message: unknownMarker(new Date(now)), extend_hop_count: 0 }, now).kind, "failed", "실패 확정은 그대로 실패");
});

test("정리 5단계 회귀: uuid 이름·24시간·참조 없음이 모두 증명될 때만, 예전 파일·폴더·진행 중·참조 있음·목록 잘림은 보호", () => {
  const now = Date.parse("2026-11-28T12:00:00Z");
  const old = new Date(now - ORPHAN_MIN_AGE_MS).toISOString();
  const young = new Date(now - ORPHAN_MIN_AGE_MS + 1000).toISOString();
  assert.equal(isOrphanCandidate({ name: `${ID}.mp3`, id: "x", created_at: old }, now), true);
  assert.equal(isOrphanCandidate({ name: `${ID}.mp3`, id: "x", created_at: young }, now), false, "진행 중(24시간 안)");
  assert.equal(isOrphanCandidate({ name: "1764300000000.mp3", id: "x", created_at: old }, now), false, "예전 방식 파일");
  assert.equal(isOrphanCandidate({ name: "claimed", id: null, created_at: null }, now), false, "폴더");
  assert.equal(isOrphanCandidate({ name: `${ID}.mp3`, id: "x", created_at: null }, now), false, "시각을 모르면 지우지 않음");
  assert.equal(isOrphanCandidate({ name: `${ID}.exe`, id: "x", created_at: old }, now), false);

  const claimed = claimedPathFor(UID, ID, "mp3");
  const orphan = uploadPathFor(UID, "aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee", "wav");
  const refs = [`https://x.supabase.co/storage/v1/object/public/music-audio/${claimed}`];
  assert.deepEqual(unreferencedPaths([claimed, orphan], refs), [orphan], "원곡 행이 가리키는 파일은 보호");
  assert.deepEqual(unreferencedPaths([claimed, orphan], refs, true), [], "행 목록을 다 못 읽으면 삭제 0");
  assert.deepEqual(unreferencedPaths([orphan], [`https://other.example/storage/v1/object/public/music-audio/${orphan}?t=1`]), [], "주소 앞부분이 달라도 경로가 같으면 보호");
});

test("Mac 검수 보완 1: 준비(서명)가 시간 제한보다 늦으면 행을 지우고 끝 — 늦게 끝난 준비도 유료 요청을 시작하지 않음", async () => {
  let releasePrepare;
  let requestCalls = 0;
  const s = stepDeps({
    prepare: () => new Promise((r) => { releasePrepare = () => r(["signed"]); }),
    request: async () => { requestCalls++; return "t"; },
  });
  const out = await runGuardedSunoStep(s.deps); // 시간 제한 50ms
  assert.equal(out.result, "stopped");
  assert.ok(s.log.includes("discard") && !s.log.includes("unknown"), JSON.stringify(s.log));
  releasePrepare(); // 준비가 뒤늦게 끝남
  await new Promise((r) => setTimeout(r, 30));
  assert.equal(requestCalls, 0, "유료 요청 시작 0");
});

test("Mac 검수 보완 1: 준비하는 사이 남은 시간이 40초 경계를 넘으면 요청 0, 정확히 40초면 요청함", async () => {
  for (const [afterPrepareRemaining, expectRequest] of [[39_999, false], [40_000, true]]) {
    let now = 0;
    const deadline = createSubmitDeadline(0, () => now);
    let requestCalls = 0;
    const s = stepDeps({
      deadline,
      prepare: async () => { now = 270_000 - afterPrepareRemaining; return ["signed"]; },
      request: async () => { requestCalls++; return "t"; },
    });
    const out = await runGuardedSunoStep(s.deps);
    assert.equal(requestCalls, expectRequest ? 1 : 0, String(afterPrepareRemaining));
    assert.equal(out.result, expectRequest ? "requested" : "stopped");
  }
});

test("Mac 검수 보완 1: 준비 실패(서명 오류)는 요청 0·행 폐기·요금 없음 안내, 이미 시작한 요청의 시간 초과는 불명(재전송 0)", async () => {
  let requestCalls = 0;
  let s = stepDeps({ prepare: async () => { throw new Error("sign failed"); }, request: async () => { requestCalls++; return "t"; } });
  const out = await runGuardedSunoStep(s.deps);
  assert.deepEqual(out, { result: "failed", error: PREPARE_FAILED_MESSAGE });
  assert.equal(requestCalls, 0);
  assert.ok(s.log.includes("discard"));
  s = stepDeps({ request: () => { requestCalls++; return new Promise(() => {}); } });
  assert.equal((await runGuardedSunoStep(s.deps)).result, "unknown");
  assert.equal(requestCalls, 1, "한 번만 시작");
});

test("Mac 검수 보완 2: 완료 용량 — 다시 센 뒤에는 이미 올라간 파일을 더하지 않고, 못 세면 엄격하게 더함", async () => {
  const QUOTA = 100;
  const usedIncludingFile = 95; // 이 파일(10)이 이미 들어간 사용량
  const check = async (add) => ({ allowed: usedIncludingFile + add <= QUOTA, add });
  const ok = await checkQuotaAfterUpload({ remeasure: async () => true, check }, 10);
  assert.equal(ok.remeasured, true);
  assert.deepEqual(ok.result, { allowed: true, add: 0 }, "한도 안 정상 파일을 거절하지 않음");
  const fail = await checkQuotaAfterUpload({ remeasure: async () => false, check }, 10);
  assert.deepEqual(fail.result, { allowed: false, add: 10 }, "다시 세지 못하면 정책을 약하게 하지 않음(두 번 셀 수 있는 조건)");
  const thrown = await checkQuotaAfterUpload({ remeasure: async () => { throw new Error("rpc"); }, check }, 10);
  assert.equal(thrown.remeasured, false);
  assert.equal(thrown.result.add, 10);
  // 정말 넘치는 경우는 다시 세도 막힘
  const over = await checkQuotaAfterUpload({ remeasure: async () => true, check: async (add) => ({ allowed: 105 + add <= QUOTA }) }, 10);
  assert.equal(over.result.allowed, false);
});
