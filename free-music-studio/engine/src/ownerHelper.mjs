// Copyright BUYLIFE. All rights reserved. 무단 분석·복제·재사용 금지 — ../NOTICE 참고.
// 보조 실행 파일(fms-owner) 호출부(계획 16절).
// 호출마다 보조 파일을 새로 띄워 요청 한 줄 → 응답 한 줄 → 프로세스 종료 확인까지 한 뒤 정해진 결과만 돌려준다.
//   - 고정 절대 경로의 실행 파일만, shell false, 창 숨김, 표준 오류는 크기만 세고 버린다(원문 공개 0)
//   - 자동 재요청 0, 호출끼리 상태 공유 0
//   - 응답 모양·id·크기·종료 코드가 하나라도 어긋나면 IO, 실행 파일을 띄우지 못하면 UNPROVABLE
// 결과(동결): version → { ok:true, version, protocol } | { ok:false, code }
//             volumeInfo → { ok:true, supported:true } | { ok:false, code }
import { spawn as nodeSpawn } from "node:child_process";
import { createHash } from "node:crypto";
import { lstat, open, realpath } from "node:fs/promises";
import nodePath from "node:path";
import { isJobId } from "./modelProbe.mjs";

export const OWNER_CODES = Object.freeze(["ENOENT", "UNSUPPORTED_VOLUME", "UNPROVABLE", "IO", "BAD_ARGS", "BAD_OP"]);
const READ_LOCK_CODES = Object.freeze([...OWNER_CODES, "OWNER_MISMATCH"]);
const LIST_CHILD_CODES = Object.freeze(["BAD_ARGS", "BAD_OP", "IO", "UNPROVABLE", "UNSUPPORTED_VOLUME", "OWNER_MISMATCH"]);
// 소유 폴더·표식·잠금 생성에만 더 받는 코드
const WRITE_CODES = Object.freeze([...OWNER_CODES, "OWNER_MISMATCH", "EEXIST"]);
// W1 허용 이름 — modelRoot.mjs NAMES_089.image·music 고정값 두 개만
export const OWNED_NAMES = Object.freeze(["Image_Model", "Music_Model"]);
/** "<0~2^32-1>:<0~2^64-1>" 십진수, 앞자리 0 없음(Node lstat bigint dev:ino 형식) */
export function validOwnerId(s) {
  const m = typeof s === "string" ? /^(0|[1-9]\d{0,9}):(0|[1-9]\d{0,19})$/.exec(s) : null;
  return !!m && BigInt(m[1]) <= 0xffffffffn && BigInt(m[2]) <= 0xffffffffffffffffn;
}
const validNonzeroId = (s) => validOwnerId(s) && !s.endsWith(":0");
const MAX_PATH_UNITS = 32767;
const MAX_TARGET_CHILDREN = 24;
const MAX_CHILD_NAME_BYTES = 128;
const MAX_CHILD_REPLY_BYTES = 4096;
const STARTUP_OP = "readStartupEvidence";
const STARTUP_VERSION = "startup-version";
const STARTUP_REPLY_BYTES = 320 * 1024;
const MAX_STARTUP_EXE_BYTES = 16 * 1024 * 1024;
const STARTUP_OPS = ["version", "volumeInfo", "mkdirOwned", "openOwned", "createAdoptLock",
  "readAdoptLock", "listTargetChildren", STARTUP_OP];
const defaultStartupFiles = Object.freeze({ lstat, open, realpath });
const isObj = (v) => !!v && typeof v === "object" && !Array.isArray(v);
export const keysAre = (o, ks) => isObj(o) && Object.keys(o).length === ks.length && ks.every((k) => Object.hasOwn(o, k));
const done = (o) => Object.freeze(o);
const failure = (code) => done({ ok: false, code });
const reservedChildName = /^(?:CON|PRN|AUX|NUL|COM[1-9¹²³]|LPT[1-9¹²³]) *(?:\.|$)/i;
export function validTargetChildName(name) {
  return typeof name === "string" && name.length > 0 && name.isWellFormed() &&
    Buffer.byteLength(name) <= MAX_CHILD_NAME_BYTES && !name.endsWith(".") && !name.endsWith(" ") &&
    !/[<>:"/\\|?*\p{Cc}\p{Cf}]/u.test(name) && !reservedChildName.test(name);
}

export function validStartupReadPath(value) {
  return typeof value === "string" && /^[a-z]:\\/i.test(value) && value.length <= MAX_PATH_UNITS &&
    nodePath.win32.normalize(value) === value && (value.length === 3 || value.slice(3).split("\\").every(validTargetChildName));
}

function startupStat(stat) {
  if (!stat.isFile() || stat.isSymbolicLink() ||
      [stat.dev, stat.ino, stat.size, stat.mtimeNs, stat.ctimeNs].some((value) => typeof value !== "bigint") ||
      stat.dev < 0n || stat.ino <= 0n || stat.size <= 0n || stat.size > BigInt(MAX_STARTUP_EXE_BYTES)) return null;
  return [stat.dev, stat.ino, stat.size, stat.mtimeNs, stat.ctimeNs].join(":");
}

async function startupFingerprint(exePath, sha256, files) {
  try {
    const before = await files.lstat(exePath, { bigint: true });
    const stamp = startupStat(before);
    if (!stamp || await files.realpath(exePath) !== exePath) return null;
    const handle = await files.open(exePath, "r");
    try {
      if (startupStat(await handle.stat({ bigint: true })) !== stamp) return null;
      const length = Number(before.size);
      const buffer = Buffer.allocUnsafe(length + 1);
      let used = 0;
      while (used < buffer.length) {
        const { bytesRead } = await handle.read(buffer, used, buffer.length - used, used);
        if (!Number.isSafeInteger(bytesRead) || bytesRead < 0 || bytesRead > buffer.length - used) return null;
        if (bytesRead === 0) break;
        used += bytesRead;
      }
      if (used !== length || createHash("sha256").update(buffer.subarray(0, used)).digest("hex") !== sha256 ||
          startupStat(await handle.stat({ bigint: true })) !== stamp ||
          startupStat(await files.lstat(exePath, { bigint: true })) !== stamp ||
          await files.realpath(exePath) !== exePath) return null;
      return stamp;
    } finally {
      await handle.close();
    }
  } catch {
    return null;
  }
}
const writeResult = (r) => {
  if (r.ok) return r;
  if (r.code === "IO") return done({ ok: false, code: "IO", created: "unknown", needsCheck: true });
  return done({ ok: false, code: r.code, created: false });
};

/** 윈도우는 프로세스 묶음째, 그 밖은 SIGKILL */
function defaultKill(child, platform, spawn) {
  try {
    if (platform === "win32" && child.pid) {
      const k = spawn("taskkill.exe", ["/PID", String(child.pid), "/T", "/F"], { windowsHide: true, shell: false, stdio: "ignore" });
      k.on("error", () => {
        try {
          child.kill();
        } catch {}
      });
    } else child.kill("SIGKILL");
  } catch {}
}

/**
 * @param {{ exePath: string, spawn?: Function, platform?: string, timeoutMs?: number, exitGraceMs?: number, maxReplyBytes?: number, p?: typeof nodePath }} opts
 * Startup reads also require startupExecutableSha256 and accept injected startupFiles for verification tests.
 */
export function createOwnerHelper({
  exePath, spawn = nodeSpawn, platform = process.platform, timeoutMs = 10000, exitGraceMs = 3000,
  maxReplyBytes = 4096, p = platform === "win32" ? nodePath.win32 : nodePath.posix,
  startupExecutableSha256, startupFiles = defaultStartupFiles,
} = {}) {
  // 실행 파일은 고정 절대 경로만(정리된 모양). 아니면 모든 호출이 띄우지 않고 UNPROVABLE
  const exeOk = typeof exePath === "string" && exePath.length > 0 && !exePath.includes("\0") && p.isAbsolute(exePath) && p.normalize(exePath) === exePath;
  const absolutePath = (path) => typeof path === "string" && !!path && !path.includes("\0") && p.isAbsolute(path) && path.length <= MAX_PATH_UNITS;
  let nextId = 1;

  function call(op, args, startupMode) {
    if (!exeOk) return Promise.resolve(failure("UNPROVABLE"));
    const strictStartup = startupMode !== undefined;
    const replyLimit = op === STARTUP_OP ? STARTUP_REPLY_BYTES :
      op === "listTargetChildren" || strictStartup ? Math.min(maxReplyBytes, MAX_CHILD_REPLY_BYTES) : maxReplyBytes;
    const id = nextId++;
    if (nextId > Number.MAX_SAFE_INTEGER) nextId = 1;
    const line = JSON.stringify(args === undefined ? { id, op } : { id, op, args }) + "\n";
    if (strictStartup && Buffer.byteLength(line) - 1 > 65536) return Promise.resolve(failure("BAD_ARGS"));
    return new Promise((resolve) => {
      let child;
      try {
        child = spawn(exePath, [], { shell: false, windowsHide: true, stdio: ["pipe", "pipe", "pipe"], env: platform === "win32" && process.env.SystemRoot ? { SystemRoot: process.env.SystemRoot } : {} });
      } catch {
        return resolve(failure("UNPROVABLE"));
      }
      const chunks = [];
      let size = 0;
      let bad = false; // 응답 크기 초과 등
      let timedOut = false;
      let spawnErr = null;
      let settled = false;
      let stdoutEnded = false;
      let stderrEnded = false;
      let killRequested = false;
      let childExited = false;
      let graceTimer = null;
      const finish = (r) => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        clearTimeout(graceTimer);
        resolve(r);
      };
      const kill = () => {
        if (!strictStartup) return defaultKill(child, platform, spawn);
        if (killRequested || settled || childExited || !Number.isInteger(child.pid) || child.pid <= 0) return;
        killRequested = true;
        try { child.kill(); } catch {}
      };
      const timer = setTimeout(() => {
        timedOut = true;
        kill();
        // 끝까지 종료를 확인하지 못해도 호출은 IO로 돌려준다(다음 호출은 새 프로세스)
        if (!settled) graceTimer = setTimeout(() => finish(failure("IO")), exitGraceMs);
      }, timeoutMs);

      child.on("error", (e) => {
        spawnErr = e;
        // 띄우기 자체가 실패하면 close가 오지 않을 수 있음
        if (!child.pid) finish(failure(e && (e.code === "ENOENT" || e.code === "EACCES" || e.code === "ENOEXEC" || e.code === "UNKNOWN") ? "UNPROVABLE" : "IO"));
      });
      child.stdout?.on("data", (c) => {
        if (strictStartup && (settled || bad)) return;
        if (strictStartup && !Buffer.isBuffer(c)) {
          bad = true;
          kill();
          return;
        }
        size += c.length;
        if (size > replyLimit) {
          if (!bad) {
            bad = true;
            kill();
          }
          return;
        }
        chunks.push(strictStartup ? Buffer.from(c) : c);
      });
      child.stderr?.on("data", (chunk) => { if (strictStartup && chunk.length > 0) bad = true; });
      child.stdin?.on("error", () => { if (strictStartup) bad = true; });
      if (strictStartup) {
        child.once("exit", () => { childExited = true; });
        child.stdout?.on("end", () => { stdoutEnded = true; });
        child.stderr?.on("end", () => { stderrEnded = true; });
        child.stdout?.on("error", () => { bad = true; });
        child.stderr?.on("error", () => { bad = true; });
      }
      child.on("close", (code, signal) => {
        if (spawnErr && !child.pid) return finish(failure("UNPROVABLE"));
        if (timedOut || bad || spawnErr || code !== 0 || signal) return finish(failure("IO"));
        if (strictStartup && (!stdoutEnded || !stderrEnded || signal !== null)) return finish(failure("IO"));
        if (!settled) finish(parseReply(Buffer.concat(chunks), id, op, startupMode));
      });
      try {
        child.stdin.end(line, "utf8");
      } catch { if (strictStartup) bad = true; }
    });
  }

  async function writeToOwnedDir(op, target, targetId, jobId) {
    if (!absolutePath(target) || !validNonzeroId(targetId) || !isJobId(jobId)) {
      return done({ ok: false, code: "BAD_ARGS", created: false });
    }
    return writeResult(await call(op, { target, targetId, jobId }));
  }

  async function openStartupEvidenceReader() {
    if (platform !== "win32" || !exeOk || !validStartupReadPath(exePath) ||
        typeof startupExecutableSha256 !== "string" || !/^[a-f0-9]{64}$/.test(startupExecutableSha256)) {
      return failure("UNPROVABLE");
    }
    const inspect = () => startupFingerprint(exePath, startupExecutableSha256, startupFiles);
    const stamp = await inspect();
    if (!stamp) return failure("UNPROVABLE");
    const version = await call("version", undefined, STARTUP_VERSION);
    if (!version.ok) return version;
    if (await inspect() !== stamp) return failure("UNPROVABLE");

    let pending = false;
    let failed = false;
    return done({
      ok: true,
      async readEvidence(args) {
        if (pending || failed) {
          failed = true;
          return failure("UNPROVABLE");
        }
        const request = isObj(args) ? { ...args } : null;
        const lookup = request?.phase === "lookup";
        if (!keysAre(request, lookup ? ["phase", "parent", "parentId"] : ["phase", "parent", "parentId", "dirId"]) ||
            !validStartupReadPath(request.parent) || !validNonzeroId(request.parentId) ||
            (!lookup && (request.phase !== "observe" || !validNonzeroId(request.dirId) || request.dirId === request.parentId ||
              !request.dirId.startsWith(request.parentId.slice(0, request.parentId.indexOf(":") + 1))))) {
          failed = true;
          return failure("BAD_ARGS");
        }
        pending = true;
        let confirmed = false;
        try {
          if (await inspect() !== stamp || failed) return failure("UNPROVABLE");
          const evidence = await call(STARTUP_OP, request, request.phase);
          if (!evidence.ok) return evidence;
          if (await inspect() !== stamp || failed) return failure("UNPROVABLE");
          confirmed = true;
          return evidence;
        } finally {
          if (!confirmed) failed = true;
          pending = false;
        }
      },
    });
  }

  return Object.freeze({
    version: () => call("version"),
    openStartupEvidenceReader,
    volumeInfo: (path) => {
      if (!absolutePath(path)) return Promise.resolve(failure("BAD_ARGS"));
      return call("volumeInfo", { path });
    },
    /**
     * W1 소유 폴더 생성 — 결과 { ok:true, id } | { ok:false, code, created:false } | { ok:false, code:"IO", created:"unknown", needsCheck:true }.
     * IO(생성 뒤 식별 실패·응답 누락·시간 초과·모양 틀림 포함)는 생성 여부를 알 수 없으므로 needs-check — 재시도·채택·삭제 0.
     */
    mkdirOwned: async (parent, parentId, name) => {
      if (!absolutePath(parent) || !validOwnerId(parentId) || !OWNED_NAMES.includes(name)) {
        return done({ ok: false, code: "BAD_ARGS", created: false });
      }
      return writeResult(await call("mkdirOwned", { parent, parentId, name }));
    },
    /** W2 표식 작성 — 이름·내용은 보조 파일이 jobId로 만든다. 성공은 전체 쓰기·동기화·닫기 확인 뒤에만. */
    openOwned: (target, targetId, jobId) => writeToOwnedDir("openOwned", target, targetId, jobId),
    /** W3 채택 잠금 작성 — 새 잠금의 정체성만 반환한다. */
    createAdoptLock: (target, targetId, jobId) => writeToOwnedDir("createAdoptLock", target, targetId, jobId),
    /** W4 잠금 확인 — 검증한 대상의 표준 이름 잠금만 읽는다. */
    readAdoptLock: (target, targetId) => {
      if (!absolutePath(target) || !validNonzeroId(targetId)) return Promise.resolve(failure("BAD_ARGS"));
      return call("readAdoptLock", { target, targetId });
    },
    /** W5 Windows 직계 관측. 후속 쓰기의 소유 증거로 사용하지 않는다. */
    listTargetChildren: async (target, targetId) => {
      if (!absolutePath(target) || !validNonzeroId(targetId)) return failure("BAD_ARGS");
      const result = await call("listTargetChildren", { target, targetId });
      const volume = targetId.slice(0, targetId.indexOf(":") + 1);
      return result.ok && result.entries.some((item) => !item.id.startsWith(volume)) ? failure("IO") : result;
    },
  });
}

/**
 * 이미 JSON.parse를 통과한 문자열에서, 같은 객체 안에 해석된 키가 두 번 나오는가(Master msg_c1731097af3a).
 * JSON.parse는 같은 키의 마지막 값만 남기므로 따로 본다. 키는 이스케이프를 푼 값으로 비교("supported" = "supported"),
 * 문자열 값 안의 문구는 키가 아니고, 다른 객체에 있는 같은 키는 중복이 아니다.
 */
export function hasDuplicateKeys(text) {
  const stack = []; // { keys: Set } | null(배열)
  let expectKey = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (c === "{") {
      stack.push({ keys: new Set() });
      expectKey = true;
    } else if (c === "[") {
      stack.push(null);
      expectKey = false;
    } else if (c === "}" || c === "]") {
      stack.pop();
      expectKey = false;
    } else if (c === ",") {
      expectKey = stack.length > 0 && stack[stack.length - 1] !== null;
    } else if (c === '"') {
      let j = i + 1;
      while (text[j] !== '"') j += text[j] === "\\" ? 2 : 1;
      if (expectKey) {
        const key = JSON.parse(text.slice(i, j + 1));
        const top = stack[stack.length - 1];
        if (top.keys.has(key)) return true;
        top.keys.add(key);
        expectKey = false;
      }
      i = j;
    }
  }
  return false;
}

/** 응답 바이트 → 정해진 결과. 정확히 한 줄(끝 줄바꿈 하나), 같은 id, 정해진 모양만 */
export function parseReply(buf, id, op, startupMode) {
  if (op === "listTargetChildren" && buf.byteLength > MAX_CHILD_REPLY_BYTES) return failure("IO");
  if (op === STARTUP_OP && buf.byteLength > STARTUP_REPLY_BYTES) return failure("IO");
  let text;
  try {
    // ignoreBOM: true = BOM을 지우지 않고 남김 → 아래 JSON 해석에서 거절(보조 파일은 BOM을 내지 않음)
    text = new TextDecoder("utf-8", { fatal: true, ignoreBOM: true }).decode(buf);
  } catch {
    return failure("IO");
  }
  if (!text.endsWith("\n") || text.indexOf("\n") !== text.length - 1 || text.includes("\r")) return failure("IO");
  const line = text.slice(0, -1);
  if (startupMode !== undefined && line.trim() !== line) return failure("IO");
  let r;
  try {
    r = JSON.parse(line);
  } catch {
    return failure("IO");
  }
  if (hasDuplicateKeys(line)) return failure("IO"); // 같은 값이어도 중복 키는 거절
  if (!isObj(r) || r.id !== id) return failure("IO");
  if (r.ok === false) {
    const isWrite = op === "mkdirOwned" || op === "openOwned" || op === "createAdoptLock";
    const codes = isWrite ? WRITE_CODES : op === "readAdoptLock" ? READ_LOCK_CODES :
      op === "listTargetChildren" || op === STARTUP_OP ? LIST_CHILD_CODES : OWNER_CODES;
    if (!keysAre(r, ["id", "ok", "code"]) || !codes.includes(r.code)) return failure("IO");
    return failure(r.code);
  }
  if (r.ok !== true || !keysAre(r, ["id", "ok", "result"])) return failure("IO");
  const res = r.result;
  if (op === "version") {
    if (!keysAre(res, ["version", "protocol", "ops"])) return failure("IO");
    if (typeof res.version !== "string" || !/^r\d+$/.test(res.version) || res.protocol !== 1) return failure("IO");
    if (!Array.isArray(res.ops) || !res.ops.includes("version") || !res.ops.includes("volumeInfo") || !res.ops.every((o) => typeof o === "string")) return failure("IO");
    if (startupMode === STARTUP_VERSION && (res.version !== "r6" || res.ops.length !== STARTUP_OPS.length ||
        new Set(res.ops).size !== STARTUP_OPS.length || !STARTUP_OPS.every((name) => res.ops.includes(name)))) {
      return failure("UNPROVABLE");
    }
    return done({ ok: true, version: res.version, protocol: 1 });
  }
  if (op === STARTUP_OP) {
    const expected = startupMode === "lookup" ? ["phase", "lookup"] :
      startupMode === "observe" ? ["phase", "list", "files"] : null;
    return expected && keysAre(res, expected) && res.phase === startupMode ? done({ ok: true, result: res }) : failure("IO");
  }
  if (op === "mkdirOwned") {
    if (!keysAre(res, ["id"]) || !validOwnerId(res.id)) return failure("IO");
    return done({ ok: true, id: res.id });
  }
  if (op === "openOwned") {
    if (!keysAre(res, ["written"]) || res.written !== true) return failure("IO");
    return done({ ok: true, written: true });
  }
  if (op === "createAdoptLock") {
    if (!keysAre(res, ["lockId"]) || !validNonzeroId(res.lockId)) return failure("IO");
    return done({ ok: true, lockId: res.lockId });
  }
  if (op === "readAdoptLock") {
    if (!keysAre(res, ["lockId", "jobId"]) || !validNonzeroId(res.lockId) || !isJobId(res.jobId)) return failure("IO");
    return done({ ok: true, lockId: res.lockId, jobId: res.jobId });
  }
  if (op === "listTargetChildren") {
    if (!keysAre(res, ["entries"]) || !Array.isArray(res.entries) || res.entries.length > MAX_TARGET_CHILDREN) return failure("IO");
    const names = new Set();
    const ids = new Set();
    const entries = [];
    for (const item of res.entries) {
      if (!keysAre(item, ["name", "kind", "id"]) || !validTargetChildName(item.name) ||
          (item.kind !== "file" && item.kind !== "directory") || !validNonzeroId(item.id)) return failure("IO");
      const name = item.name.replace(/[A-Z]/g, (c) => c.toLowerCase());
      if (names.has(name) || ids.has(item.id)) return failure("IO");
      names.add(name);
      ids.add(item.id);
      entries.push(done({ name: item.name, kind: item.kind, id: item.id }));
    }
    return done({ ok: true, entries: Object.freeze(entries) });
  }
  if (op === "volumeInfo") {
    if (!keysAre(res, ["supported"]) || res.supported !== true) return failure("IO");
    return done({ ok: true, supported: true });
  }
  return failure("IO");
}
