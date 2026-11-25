// 엔진 설정·작업 기록을 안전하게 저장하는 기반(ENGINE-MODEL-ROOT-EXEC-PERSISTENCE, 2026-11-25, Master msg_f522bf668a7b).
// 파일 작업은 모두 주입한 fs({ readFile, writeFile, rename, rm })로만 한다 — 이 단계에서는 실제 OS 폴더에 연결하지 않고
// 가짜 메모리 fs로 시험한다(파일 어댑터·복구 연결은 다음 단계). main·gateway는 아직 이 파일을 부르지 않는다.
import nodePath from "node:path";
import { randomBytes } from "node:crypto";
import { copyPreparePending, journalShapeOk, journalVersionHold, NAMES_089, rootMoveOps } from "./modelRoot.mjs";
import { isJobId } from "./modelProbe.mjs";
import { validOwnerId } from "./ownerHelper.mjs";

export { journalShapeOk };

export class SettingsCorruptError extends Error {
  constructor(why) {
    super("엔진 설정 파일이 손상돼 있어 바꾸지 않았습니다.");
    this.code = "SETTINGS_CORRUPT";
    this.detail = why;
  }
}
export class CommitConflictError extends Error {
  constructor(why) {
    super("설정 확정이 지금 상태와 맞지 않아 바꾸지 않았습니다.");
    this.code = "COMMIT_CONFLICT";
    this.detail = why;
  }
}
export class JournalBusyError extends Error {
  constructor() {
    super("다른 폴더 옮기기 작업 기록이 남아 있습니다.");
    this.code = "JOURNAL_BUSY";
  }
}

const isMissing = (e) => e && (e.code === "ENOENT" || e.code === "ENOTDIR");
const isPlainObject = (v) => !!v && typeof v === "object" && !Array.isArray(v);
const nonEmptyStr = (v) => typeof v === "string" && v.length > 0;
const JOURNAL_READ_HOLDS = new Set(["version-2", "version-unsupported", "parent-unknown", "read"]);

/**
 * 같은 폴더에 임시 파일을 쓰고 이름 바꾸기로 한 번에 교체한다. 쓰기·교체가 실패하면 임시 파일을 지우려 하고
 * 원래 파일은 그대로 둔 채 오류를 던진다(덮어쓰다 만 파일이 남지 않게).
 */
export async function writeAtomic(fs, file, text, { p = nodePath, rand = () => randomBytes(6).toString("hex") } = {}) {
  const tmp = p.join(p.dirname(file), `.${p.basename(file)}.tmp-${rand()}`);
  try {
    await fs.writeFile(tmp, text);
    await fs.rename(tmp, file);
  } catch (e) {
    try {
      await fs.rm(tmp);
    } catch {}
    throw e;
  }
}

/** JSON 객체 파일 읽기 — 없으면 null, 손상(형식 오류·객체 아님)이면 { corrupt: why } */
async function readJsonObject(fs, file, missing = isMissing) {
  let text;
  try {
    text = await fs.readFile(file);
  } catch (e) {
    if (missing(e)) return null;
    throw e; // 권한 등 읽기 자체 실패는 그대로(손상으로 단정하지 않음)
  }
  let v;
  try {
    v = JSON.parse(String(text));
  } catch {
    return { corrupt: "parse" };
  }
  return isPlainObject(v) ? { value: v } : { corrupt: "not-object" };
}

/**
 * 엔진 설정 저장소 — 갱신은 한 번에 하나씩(직렬), 기존에 있던 모르는 칸은 그대로 보존, 같은 폴더 임시 파일 → 교체.
 * 손상된 설정은 빈 객체로 덮지 않고 SettingsCorruptError(읽기는 corrupt 표시).
 *   read()            → { value, corrupt? }   (파일 없음 = 빈 객체)
 *   update(patchOrFn) → 새 설정 객체           (fn(cur)는 바꿀 칸만 돌려준다)
 *   commit({ jobId, set }) → gen +1·lastJob·set을 한 번의 교체로(폴더 옮기기 확정)
 */
export function createSettingsStore({ file, fs, p = nodePath, rand } = {}) {
  let chain = Promise.resolve();
  const serial = (fn) => {
    const run = chain.then(fn, fn);
    chain = run.catch(() => {});
    return run;
  };
  const load = async () => {
    const r = await readJsonObject(fs, file);
    if (r === null) return {};
    if (r.corrupt) throw new SettingsCorruptError(r.corrupt);
    return r.value;
  };
  const read = async () => {
    try {
      return { value: await load() };
    } catch (e) {
      if (e instanceof SettingsCorruptError) return { value: null, corrupt: e.detail };
      throw e;
    }
  };
  const update = (patchOrFn) =>
    serial(async () => {
      const cur = await load();
      const patch = typeof patchOrFn === "function" ? await patchOrFn({ ...cur }) : patchOrFn;
      if (!isPlainObject(patch)) throw new TypeError("설정 변경은 객체여야 합니다.");
      const next = { ...cur, ...patch };
      await writeAtomic(fs, file, JSON.stringify(next, null, 2), { p, rand });
      return next;
    });
  /**
   * 폴더 옮기기 확정 — 재호출에 안전(Master msg_23dba2d23e6d):
   * - 이미 이 작업(lastJob === jobId)으로 확정돼 있고 바꿀 칸이 디스크와 같으면 쓰지 않고 그대로(교체 뒤 응답 유실 → 재확인해도 세대 그대로)
   * - 이미 이 작업으로 확정됐는데 내용이 다르면 CommitConflictError, 변경 0
   * - genBefore를 주면 지금 gen과 같을 때만 확정, 다르면 CommitConflictError(generation), 변경 0
   * - gen이 안전한 정수 범위를 넘으면 SettingsCorruptError, 변경 0
   */
  const commit = ({ jobId, set, genBefore }) => {
    if (typeof jobId !== "string" || !jobId) return Promise.reject(new TypeError("작업 번호가 필요합니다."));
    if (!isPlainObject(set)) return Promise.reject(new TypeError("바꿀 설정은 객체여야 합니다."));
    if (genBefore !== undefined && !(Number.isSafeInteger(genBefore) && genBefore >= 0)) return Promise.reject(new TypeError("세대 값이 올바르지 않습니다."));
    return serial(async () => {
      const cur = await load();
      const gen = cur.gen === undefined ? 0 : cur.gen;
      if (!Number.isSafeInteger(gen) || gen < 0) throw new SettingsCorruptError("gen");
      if (cur.lastJob === jobId) {
        const same = Object.keys(set).every((k) => JSON.stringify(cur[k]) === JSON.stringify(set[k]));
        if (same) return { ...cur, alreadyCommitted: true };
        throw new CommitConflictError("same-job-different-set");
      }
      if (genBefore !== undefined && gen !== genBefore) throw new CommitConflictError("generation");
      if (gen + 1 > Number.MAX_SAFE_INTEGER) throw new SettingsCorruptError("gen-overflow");
      const next = { ...cur, ...set, gen: gen + 1, lastJob: jobId };
      await writeAtomic(fs, file, JSON.stringify(next, null, 2), { p, rand });
      return next;
    });
  };
  return { read, update, commit };
}

/**
 * 폴더 옮기기 작업 기록 — 단계마다 하기 전 intent, 끝나면 done을 덧붙여 통째로 원자 교체.
 *   start({ jobId, genBefore, steps }) — 기록이 이미 있으면 JournalBusyError(덮지 않음)
 *   intent(i, op, kind?) / done(i)
 *   read() → null(기록 없음) | { blocked }(명시 형식·읽기 불명) | { corrupt } | { journal }
 *   실제 읽기 어댑터는 fs.lstat를 제공한다. 생략한 기존 가상 어댑터는 이전 ENOENT 동작을 유지한다.
 *   clear() — 별도 소유값을 받지 않는 기존 경로. 명시 형식·손상·미확정 복사 기록은 보존한다.
 *   clearIfSame({ jobId, genBefore, fp }) — 같은 기록일 때만 직렬 구간 안에서 삭제·확인
 * 다시 켤 때는 정확한 부재만 idle. 명시 형식·손상·복사 준비 미확정은 복구 보류.
 */
export function createMoveJournal({ file, fs, p = nodePath, rand } = {}) {
  let chain = Promise.resolve();
  const serial = (fn) => {
    const run = chain.then(fn, fn);
    chain = run.catch(() => {});
    return run;
  };
  const valid = (j) => journalShapeOk(j);
  const read = async () => {
    const checkParent = fs?.lstat !== undefined;
    let r;
    try {
      r = await readJsonObject(fs, file, (e) => e?.code === "ENOENT");
    } catch (error) {
      if (!checkParent) throw error;
      return { blocked: "read" };
    }
    if (r === null) {
      if (!checkParent) return null;
      // Windows는 일반 파일이 상위 경로인 경우에도 ENOENT를 돌려준다.
      try {
        const parent = await fs.lstat(p.dirname(file));
        if (parent?.isSymbolicLink?.() === false && parent?.isDirectory?.() === true) return null;
      } catch {
        // 상위 부재나 권한 오류의 상세 경로를 결과에 넣지 않는다.
      }
      return { blocked: "parent-unknown" };
    }
    if (r.corrupt) return { corrupt: r.corrupt };
    const version = journalVersionHold(r.value);
    if (version) return { blocked: version };
    return valid(r.value) ? { journal: r.value } : { corrupt: "shape" };
  };
  const save = (j) => writeAtomic(fs, file, JSON.stringify(j, null, 2), { p, rand });
  const mutate = (fn) =>
    serial(async () => {
      const r = await read();
      if (!r) throw new Error("작업 기록이 없습니다.");
      if (!r.journal) throw new Error(r.corrupt ? "작업 기록이 손상돼 있습니다." : "작업 기록을 확인할 수 없습니다.");
      const j = r.journal;
      fn(j);
      await save(j);
      return j;
    });
  return {
    read,
    /** steps = 계획(planRootMove) 단계, ops = 실행 순서(rootMoveOps) — intent의 i는 ops의 번호 */
    start: ({ jobId, genBefore, steps, ops }) =>
      serial(async () => {
        if ((await read()) !== null) throw new JournalBusyError();
        const j = { jobId, genBefore, steps, ops, intents: [] };
        if (!valid(j)) throw new TypeError("작업 기록 내용이 올바르지 않습니다.");
        await save(j);
        return j;
      }),
    /** ops[i]와 단계·종류가 같고, 앞 의도보다 뒤 번호이며, 앞 단계가 끝났을 때만 — 어긋나면 쓰지 않고 오류 */
    intent: (i, op, kind) =>
      mutate((j) => {
        const next = { ...j, intents: [...j.intents, { i, op, ...(kind ? { kind } : {}), state: "intent" }] };
        if (j.intents.some((x) => x.state !== "done")) throw new Error("앞 단계가 아직 끝나지 않았습니다.");
        if (!valid(next)) throw new TypeError("계획과 맞지 않는 단계입니다.");
        j.intents = next.intents;
      }),
    done: (i) =>
      mutate((j) => {
        const x = j.intents.find((e) => e.i === i);
        if (!x || x.state !== "intent") throw new Error("의도 기록이 없는 단계입니다.");
        x.state = "done";
      }),
    clear: () =>
      serial(async () => {
        const r = await read();
        if (r === null) return;
        if (!r.journal || copyPreparePending(r.journal)) {
          throw Object.assign(new Error("확인할 작업 기록을 보존했습니다."), { code: "JOURNAL_NEEDS_CHECK" });
        }
        try {
          await fs.rm(file);
        } catch (e) {
          if (!isMissing(e)) throw e;
        }
      }),
    /**
     * 조건부 삭제(Master msg_8a4fef3ddaeb) — token = { jobId, genBefore, fp }(최초로 읽은 기록의 작업 번호·세대·JSON 지문).
     * start·intent·done·clear와 같은 직렬 구간 안에서 「검증된 현재 기록 읽기 → 비교 → 삭제 → 삭제 확인」을 한 번에 한다.
     *   일치 + 삭제 확인 → { cleared: true }
     *   기록 없음 · 다른 작업/세대/내용 · 보호된 기록 · 복사 준비 미확정 → { cleared: false }
     *   손상 기록 · 어댑터 예외 · 삭제 중 ENOENT(다른 곳에서 사라짐) · 삭제 뒤 다시 보임 → 예외(성공으로 보지 않음, 보류)
     * 주의: 직렬화는 이 인스턴스 안에서만 보장한다. 다른 프로세스·다른 인스턴스가 같은 파일을 바꾸는 것은 막지 못한다
     * (실제 파일 소유권·잠금은 실제 어댑터 연결 단계의 별도 조건).
     */
    clearIfSame: (token) =>
      serial(async () => {
        if (!isPlainObject(token) || !nonEmptyStr(token.jobId) || !Number.isSafeInteger(token.genBefore) || token.genBefore < 0 || !nonEmptyStr(token.fp)) {
          throw new TypeError("조건부 삭제의 기록 식별값이 올바르지 않습니다.");
        }
        const r = await read();
        if (r === null || r.blocked) return Object.freeze({ cleared: false });
        if (!r.journal) throw Object.assign(new Error("작업 기록이 손상돼 있어 지우지 않았습니다."), { code: "JOURNAL_CORRUPT", detail: r.corrupt });
        const j = r.journal;
        if (copyPreparePending(j)) return Object.freeze({ cleared: false });
        if (j.jobId !== token.jobId || j.genBefore !== token.genBefore || JSON.stringify(j) !== token.fp) return Object.freeze({ cleared: false });
        try {
          await fs.rm(file);
        } catch (e) {
          if (isMissing(e)) throw Object.assign(new Error("지우는 사이 작업 기록이 사라졌습니다."), { code: "JOURNAL_CLEAR_UNKNOWN" });
          throw e;
        }
        // 삭제 확인 — 다시 읽어 정확한 없음이어야 성공
        const after = await read();
        if (after !== null) throw Object.assign(new Error("지운 뒤에도 작업 기록이 남아 있습니다."), { code: "JOURNAL_CLEAR_UNKNOWN" });
        return Object.freeze({ cleared: true });
      }),
  };
}

/** 실제 읽기와 주입된 읽기 모두 명시 형식·손상·복사 준비 미확정을 복구 계획으로 넘기지 않는다. */
export function classifyJournalRead(result) {
  if (result === null) return { kind: "absent" };
  const unknown = (detail = "journal-unknown") => ({ kind: "unknown", detail });
  try {
    if (!isPlainObject(result)) return unknown();
    const keys = Reflect.ownKeys(result);
    if (keys.length !== 1) return unknown();
    const descriptor = Object.getOwnPropertyDescriptor(result, keys[0]);
    if (!descriptor || !Object.hasOwn(descriptor, "value")) return unknown();
    const value = descriptor.value;
    if (keys[0] === "corrupt") {
      return nonEmptyStr(value) ? { kind: "corrupt", detail: `journal-${value}` } : unknown();
    }
    if (keys[0] === "blocked" && JOURNAL_READ_HOLDS.has(value)) {
      return { kind: "blocked", detail: `journal-${value}` };
    }
    if (keys[0] !== "journal") return unknown();
    const version = journalVersionHold(value);
    if (version) return { kind: "blocked", detail: `journal-${version}` };
    if (!journalShapeOk(value)) return unknown("journal-shape");
    if (copyPreparePending(value)) return { kind: "blocked", detail: "prepare-pending" };
    return { kind: "journal", journal: value };
  } catch {
    return unknown();
  }
}

/** 다시 켤 때 작업 기록을 보고 다음 판단으로 — 관측 복구(recoverFromObservation)는 journal이 있을 때만 */
export function recoveryInput(readResult) {
  const c = classifyJournalRead(readResult);
  if (c.kind === "absent") return { state: "idle" };
  if (c.kind === "journal") return { state: "recovering", journal: c.journal };
  return { state: "failed", reason: "needs-check", detail: c.detail };
}

const PREPARE_PHASES = ["pending", "mkdir-intent", "mkdir-confirmed", "marker-intent", "marker-confirmed"];
const SETTINGS_PATHS = { image: "imageDir", music: "modelsDir" };
const nonzeroOwnerId = (value) => validOwnerId(value) && !value.endsWith(":0");
const exactKeys = (value, keys) => isPlainObject(value) && Reflect.ownKeys(value).length === keys.length && keys.every((key) => Object.hasOwn(value, key));
const fullPath = (p, value) => nonEmptyStr(value) && !value.includes("\0") && p.isAbsolute(value) && p.resolve(value) === value &&
  !(p.sep === "\\" && (value.startsWith("\\\\?\\") || value.startsWith("\\\\.\\")));
const journalBytes = (record) => Buffer.from(JSON.stringify(record, null, 2), "utf8");
const overlaps = (p, a, b) => [p.relative(a, b), p.relative(b, a)].some((rel) =>
  rel === "" || (rel !== ".." && !rel.startsWith(`..${p.sep}`) && !p.isAbsolute(rel)));

function prepareTargets(plan, p) {
  const paths = [];
  const copies = [];
  for (const step of plan.steps) {
    if (!fullPath(p, step.to) || (step.from !== "" && !fullPath(p, step.from))) return null;
    if (paths.some((to) => overlaps(p, to, step.to)) ||
        plan.steps.some((other) => other.from && overlaps(p, other.from, step.to))) return null;
    paths.push(step.to);
    if (step.method !== "copy") continue;
    if (step.preexisting === true || step.toId !== undefined) return null;
    const name = NAMES_089[step.kind];
    const parent = p.dirname(step.to);
    if (p.basename(step.to) !== name || p.join(parent, name) !== step.to) return null;
    copies.push({ kind: step.kind, parent, parentId: null, name, targetId: null, phase: "pending" });
  }
  return copies.length ? copies : null;
}

/** v2의 정규 바이트만 읽는다. 기존 createMoveJournal은 v2를 복구 대상으로 돌려주지 않는다. */
export function decodeNativePrepareRecord(bytes, p = nodePath) {
  if (!Buffer.isBuffer(bytes)) return null;
  try {
    const record = JSON.parse(bytes.toString("utf8"));
    if (!exactKeys(record, ["format", "rev", "plan", "prepareNative"]) || record.format !== 2) return null;
    const { plan, prepareNative } = record;
    if (!exactKeys(plan, ["jobId", "genBefore", "steps", "ops", "intents"]) || !isJobId(plan.jobId) || !journalShapeOk(plan)) return null;
    const expected = prepareTargets(plan, p);
    if (!expected || !Array.isArray(prepareNative) || prepareNative.length !== expected.length) return null;
    let rev = 0;
    let unfinished = false;
    for (const [index, row] of prepareNative.entries()) {
      const target = expected[index];
      if (!exactKeys(row, Object.keys(target)) || row.kind !== target.kind || row.parent !== target.parent || row.name !== target.name) return null;
      const phase = PREPARE_PHASES.indexOf(row.phase);
      if (phase < 0 || (unfinished && phase !== 0)) return null;
      if (phase < 1 ? row.parentId !== null : !nonzeroOwnerId(row.parentId)) return null;
      if (phase < 2 ? row.targetId !== null : !nonzeroOwnerId(row.targetId)) return null;
      if (row.targetId !== null && (row.targetId === row.parentId || row.targetId.split(":")[0] !== row.parentId.split(":")[0])) return null;
      unfinished ||= phase !== PREPARE_PHASES.length - 1;
      rev += phase;
    }
    const intent = plan.intents[0];
    if (rev !== record.rev || plan.intents.length !== 1 || intent.state !== (unfinished ? "intent" : "done")) return null;
    return bytes.equals(journalBytes(record)) ? record : null;
  } catch {
    return null;
  }
}

class PrepareHold extends Error {}
const nativeHold = (detail) => Object.freeze({ state: "needs-check", detail });
const nativeBusy = Object.freeze({ state: "busy" });

function settingsSnapshot(settings, p) {
  if (!isPlainObject(settings)) throw new PrepareHold("settings-unknown");
  const { gen = 0, imageDir = "", modelsDir = "" } = settings;
  if (!Number.isSafeInteger(gen) || gen < 0 || [imageDir, modelsDir].some((dir) => dir !== "" && !fullPath(p, dir))) {
    throw new PrepareHold("settings-unknown");
  }
  return { gen, imageDir, modelsDir };
}

/**
 * 모의용 배타 기록 어댑터. acquire()는 null(busy) 또는 owns/inspect/openStage/replace/release를 가진 점유를 준다.
 * inspect()는 같은 점유 내 { bytes: Buffer|null, stages: [임시 ID], settings } 스냅샷. 불명은 예외 또는 부적합 값이다.
 * openStage()는 자신의 임시 ID와 write(Buffer)/sync/close, replace(id)는 그 임시 기록만 교체한다.
 * write는 전체 바이트 수, sync/close/replace/release는 확인된 성공 true만 인정한다. 실제 내구성은 어댑터의 별도 검증 대상이다.
 */
export function createNativePrepareJournal({ acquire, p = nodePath, issueJobId = () => randomBytes(16).toString("hex") } = {}) {
  let running = false;
  let issued = false;

  async function run(input, prepareTarget) {
    if (running) return nativeBusy;
    if (issued) return nativeHold("prior-attempt");
    if (typeof acquire !== "function" || typeof prepareTarget !== "function") return nativeHold("ownership-unproven");
    running = true;
    let lease;
    let result;
    try {
      const genBefore = input?.genBefore;
      const steps = structuredClone(input?.steps);
      if (!Array.isArray(steps) || steps.some((step) => !isPlainObject(step))) return nativeHold("plan-invalid");
      const plan = { jobId: "pending", genBefore, steps, ops: rootMoveOps({ ok: true, steps }), intents: [{ i: 0, op: "prepare", state: "intent" }] };
      const targets = journalShapeOk(plan) && prepareTargets(plan, p);
      if (!targets) return nativeHold("plan-invalid");
      lease = await acquire();
      if (lease === null) return nativeBusy;
      if (!lease || ["owns", "inspect", "openStage", "replace", "release"].some((name) => typeof lease[name] !== "function")) {
        throw new PrepareHold("ownership-unproven");
      }
      result = await runOwned(lease, plan, targets, prepareTarget);
    } catch (error) {
      result = nativeHold(error instanceof PrepareHold ? error.message : "journal-unknown");
    } finally {
      try {
        if (lease && typeof lease.release === "function" && await lease.release() !== true) result = nativeHold("ownership-unknown");
      } catch {
        result = nativeHold("ownership-unknown");
      } finally {
        running = false;
      }
    }
    return result;
  }

  async function runOwned(lease, plan, targets, prepareTarget) {
    async function inspect() {
      if (await lease.owns() !== true) throw new PrepareHold("ownership-lost");
      const value = await lease.inspect();
      if ((!Buffer.isBuffer(value?.bytes) && value?.bytes !== null) || !Array.isArray(value?.stages)) {
        throw new PrepareHold("journal-unknown");
      }
      const snapshot = {
        bytes: value.bytes === null ? null : Buffer.from(value.bytes),
        stages: [...value.stages],
        settings: settingsSnapshot(value.settings, p),
      };
      if (await lease.owns() !== true) throw new PrepareHold("ownership-lost");
      return snapshot;
    }
    const initial = await inspect();
    if (initial.bytes !== null || initial.stages.length) return nativeHold("prior-record");
    const settings = initial.settings;
    if (settings.gen !== plan.genBefore || plan.steps.some((step) => settings[SETTINGS_PATHS[step.kind]] !== step.from)) {
      return nativeHold("settings-changed");
    }
    issued = true;
    plan.jobId = issueJobId();
    if (!isJobId(plan.jobId)) return nativeHold("job-id-invalid");
    let currentBytes = null;
    let record;
    const stageIds = new Set();

    async function check(bytes, stage) {
      const now = await inspect();
      if (!(bytes === null ? now.bytes === null : now.bytes?.equals(bytes)) ||
          (stage === undefined ? now.stages.length !== 0 : now.stages.length !== 1 || now.stages[0] !== stage)) {
        throw new PrepareHold("journal-changed");
      }
      if (now.settings.gen !== settings.gen || now.settings.imageDir !== settings.imageDir || now.settings.modelsDir !== settings.modelsDir) {
        throw new PrepareHold("settings-changed");
      }
    }

    async function replace(next) {
      const bytes = journalBytes(next);
      if (!decodeNativePrepareRecord(bytes, p)) throw new PrepareHold("transition-invalid");
      await check(currentBytes);
      let id;
      try {
        const stage = await lease.openStage();
        if (!nonEmptyStr(stage?.id) || ["write", "sync", "close"].some((name) => typeof stage[name] !== "function")) {
          throw new PrepareHold("record-unconfirmed");
        }
        id = stage.id;
        try {
          if (stageIds.has(id)) throw new PrepareHold("record-unconfirmed");
          await check(currentBytes, id);
          if (await stage.write(Buffer.from(bytes)) !== bytes.length || await stage.sync() !== true) {
            throw new PrepareHold("record-unconfirmed");
          }
          stageIds.add(id);
        } finally {
          if (await stage.close() !== true) throw new PrepareHold("record-unconfirmed");
        }
      } catch (error) {
        if (error instanceof PrepareHold) throw error;
        throw new PrepareHold("record-unconfirmed");
      }
      await check(currentBytes, id);
      let replaced;
      try {
        replaced = await lease.replace(id);
      } catch {
        replaced = false;
      }
      if (replaced !== true) {
        // 교체 뒤 응답이 유실될 수 있다. 읽어서 확인해도 이 호출에서는 다음 단계로 넘기지 않는다.
        await inspect().catch(() => {});
        throw new PrepareHold("record-unconfirmed");
      }
      await check(bytes);
      currentBytes = bytes;
      record = next;
    }

    await replace({ format: 2, rev: 0, plan, prepareNative: targets });
    for (const [index, target] of targets.entries()) {
      let live = true;
      let inFlight;
      let failed = false;
      let called;
      function step(action) {
        if (!live || failed || inFlight) {
          failed = true;
          return Promise.reject(new PrepareHold("transition-invalid"));
        }
        inFlight = Promise.resolve().then(action).catch((error) => {
          failed = true;
          throw error;
        }).finally(() => { inFlight = undefined; });
        return inFlight;
      }
      const session = Object.freeze({
        jobId: plan.jobId,
        parent: target.parent,
        target: p.join(target.parent, target.name),
        name: target.name,
        transition: (phase, id) => step(async () => {
          const row = record.prepareNative[index];
          const nextIndex = PREPARE_PHASES.indexOf(row.phase) + 1;
          if (nextIndex >= PREPARE_PHASES.length || PREPARE_PHASES[nextIndex] !== phase ||
              ((phase === "mkdir-confirmed" || phase === "marker-confirmed") && called !== row.phase)) {
            throw new PrepareHold("transition-invalid");
          }
          const nextRow = { ...row, phase };
          if (phase === "mkdir-intent") nextRow.parentId = id;
          if (phase === "mkdir-confirmed") nextRow.targetId = id;
          const prepareNative = record.prepareNative.map((item, i) => i === index ? nextRow : item);
          const final = phase === "marker-confirmed" && index === targets.length - 1;
          const nextPlan = final ? { ...plan, intents: [{ i: 0, op: "prepare", state: "done" }] } : plan;
          await replace({ format: 2, rev: record.rev + 1, plan: nextPlan, prepareNative });
        }),
        invoke: (phase, action) => step(async () => {
          if ((phase !== "mkdir-intent" && phase !== "marker-intent") || record.prepareNative[index].phase !== phase || called === phase) {
            throw new PrepareHold("transition-invalid");
          }
          await check(currentBytes);
          called = phase;
          return action();
        }),
      });
      let detail;
      try {
        detail = await prepareTarget(session);
      } finally {
        live = false;
        if (inFlight) {
          failed = true;
          await inFlight.catch(() => {});
        }
      }
      if (detail) return nativeHold(detail);
      if (failed || record.prepareNative[index].phase !== "marker-confirmed") return nativeHold("transition-invalid");
    }
    return Object.freeze({ state: "prepared", jobId: plan.jobId, rev: record.rev });
  }

  return Object.freeze({ run });
}
