// 엔진 설정·작업 기록을 안전하게 저장하는 기반(ENGINE-MODEL-ROOT-EXEC-PERSISTENCE, 2026-11-25, Master msg_f522bf668a7b).
// 파일 작업은 모두 주입한 fs({ readFile, writeFile, rename, rm })로만 한다 — 이 단계에서는 실제 OS 폴더에 연결하지 않고
// 가짜 메모리 fs로 시험한다(파일 어댑터·복구 연결은 다음 단계). main·gateway는 아직 이 파일을 부르지 않는다.
import nodePath from "node:path";
import { randomBytes } from "node:crypto";

export class SettingsCorruptError extends Error {
  constructor(why) {
    super("엔진 설정 파일이 손상돼 있어 바꾸지 않았습니다.");
    this.code = "SETTINGS_CORRUPT";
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
async function readJsonObject(fs, file) {
  let text;
  try {
    text = await fs.readFile(file);
  } catch (e) {
    if (isMissing(e)) return null;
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
  const commit = ({ jobId, set }) => {
    if (typeof jobId !== "string" || !jobId) return Promise.reject(new TypeError("작업 번호가 필요합니다."));
    if (!isPlainObject(set)) return Promise.reject(new TypeError("바꿀 설정은 객체여야 합니다."));
    return update((cur) => {
      const gen = cur.gen === undefined ? 0 : cur.gen;
      if (!Number.isSafeInteger(gen) || gen < 0) throw new SettingsCorruptError("gen");
      return { ...set, gen: gen + 1, lastJob: jobId };
    });
  };
  return { read, update, commit };
}

const STEP_OPS = new Set(["prepare", "copy", "rename", "verify", "commit", "cleanup-originals", "cleanup-original", "remove-marked"]);

/**
 * 폴더 옮기기 작업 기록 — 단계마다 하기 전 intent, 끝나면 done을 덧붙여 통째로 원자 교체.
 *   start({ jobId, genBefore, steps }) — 기록이 이미 있으면 JournalBusyError(덮지 않음)
 *   intent(i, op, kind?) / done(i)
 *   read() → null(기록 없음) | { corrupt } | { journal }
 *   clear() — 복구·완료 뒤에만
 * 다시 켤 때의 판단(recoveryInput): 기록 없음 → idle, 손상 → needs-check(지우지 않음), 정상 → 관측 복구로 넘김.
 */
export function createMoveJournal({ file, fs, p = nodePath, rand } = {}) {
  let chain = Promise.resolve();
  const serial = (fn) => {
    const run = chain.then(fn, fn);
    chain = run.catch(() => {});
    return run;
  };
  const valid = (j) =>
    isPlainObject(j) &&
    typeof j.jobId === "string" &&
    j.jobId &&
    Number.isSafeInteger(j.genBefore) &&
    j.genBefore >= 0 &&
    Array.isArray(j.steps) &&
    Array.isArray(j.intents) &&
    j.intents.every((x) => isPlainObject(x) && Number.isSafeInteger(x.i) && STEP_OPS.has(x.op) && (x.state === "intent" || x.state === "done"));
  const read = async () => {
    const r = await readJsonObject(fs, file);
    if (r === null) return null;
    if (r.corrupt) return { corrupt: r.corrupt };
    return valid(r.value) ? { journal: r.value } : { corrupt: "shape" };
  };
  const save = (j) => writeAtomic(fs, file, JSON.stringify(j, null, 2), { p, rand });
  const mutate = (fn) =>
    serial(async () => {
      const r = await read();
      if (!r || !r.journal) throw new Error(r?.corrupt ? "작업 기록이 손상돼 있습니다." : "작업 기록이 없습니다.");
      const j = r.journal;
      fn(j);
      await save(j);
      return j;
    });
  return {
    read,
    start: ({ jobId, genBefore, steps }) =>
      serial(async () => {
        if ((await read()) !== null) throw new JournalBusyError();
        const j = { jobId, genBefore, steps, intents: [] };
        if (!valid(j)) throw new TypeError("작업 기록 내용이 올바르지 않습니다.");
        await save(j);
        return j;
      }),
    intent: (i, op, kind) =>
      mutate((j) => {
        if (!STEP_OPS.has(op)) throw new TypeError("알 수 없는 단계입니다.");
        j.intents.push({ i, op, ...(kind ? { kind } : {}), state: "intent" });
      }),
    done: (i) =>
      mutate((j) => {
        const x = [...j.intents].reverse().find((e) => e.i === i);
        if (!x) throw new Error("의도 기록이 없는 단계입니다.");
        x.state = "done";
      }),
    clear: () =>
      serial(async () => {
        try {
          await fs.rm(file);
        } catch (e) {
          if (!isMissing(e)) throw e;
        }
      }),
  };
}

/** 다시 켤 때 작업 기록을 보고 다음 판단으로 — 관측 복구(recoverFromObservation)는 journal이 있을 때만 */
export function recoveryInput(readResult) {
  if (readResult === null || readResult === undefined) return { state: "idle" };
  if (readResult.corrupt) return { state: "failed", reason: "needs-check", detail: `journal-${readResult.corrupt}` };
  return { state: "recovering", journal: readResult.journal };
}
