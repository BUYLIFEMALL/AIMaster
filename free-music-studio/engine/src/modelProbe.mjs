// 실제 파일 읽기 probe(ENGINE-MODEL-ROOT-P6-READ-PROBE, 2026-11-25, Master msg_7b8782c346ce).
// observe.mjs(planRecovery)의 probe 계약 — stat·realpath·marker·complete — 을 Node fs/promises로 채운다. 읽기만 한다.
// 접근은 부르는 쪽이 이미 검증·허용한 절대 모델 경로(allowed)와 그 바로 안의 표시 파일뿐 — 그 밖 경로는 fs를 부르기 전에 거절.
//   stat(dir)      → { exists:false } (ENOENT·ENOTDIR) | { exists:true, dev, ino }(bigint 정체성). 링크·정션·파일·정체성 불명·그 밖 오류는 throw
//   realpath(dir)  → dir 그대로일 때만 그 값, 다르면(별칭·링크·대소문자 등) throw
//   marker(dir, jobId)   → .aimaster-move-<jobId>   없음 false / 올바른 표시 true / 손상 throw
//   complete(dir, jobId) → .aimaster-complete-<jobId> 같은 규칙
// throw는 planRecovery에서 state-unknown·realpath-unknown(needs-check, 할 일 0)이 된다. 이동·쓰기 어댑터는 이 모듈에 없다.
import { lstat as fsLstat, open as fsOpen, realpath as fsRealpath } from "node:fs/promises";
import nodePath from "node:path";

export const MARKER_PREFIX = ".aimaster-move-";
export const COMPLETE_PREFIX = ".aimaster-complete-";
export const MARKER_MAX_BYTES = 256;
const JOB_ID = /^[A-Za-z0-9][A-Za-z0-9_-]{0,63}$/;

/** 작업 번호 — 영문·숫자로 시작, 영문·숫자·_·- 64자 이내(경로 구분자·점·공백 불가) */
export const isJobId = (id) => typeof id === "string" && JOB_ID.test(id);

const fail = (code, message) => Object.assign(new Error(message), { code });
const isMissing = (e) => e && (e.code === "ENOENT" || e.code === "ENOTDIR");
/** 확정 정체성 — dev·ino 모두 bigint, dev ≥ 0, ino > 0 */
const knownId = (s) => !!s && typeof s.dev === "bigint" && typeof s.ino === "bigint" && s.dev >= 0n && s.ino > 0n;

/**
 * @param {{ allowed: string[], fs?: { lstat, realpath, open }, p?: typeof nodePath }} opts
 */
export function createModelProbe({ allowed, fs = { lstat: fsLstat, realpath: fsRealpath, open: fsOpen }, p = nodePath } = {}) {
  if (!Array.isArray(allowed) || !allowed.length) throw new TypeError("허용 경로 목록이 필요합니다.");
  for (const a of allowed) {
    if (typeof a !== "string" || !a || a.includes("\0") || !p.isAbsolute(a) || p.resolve(a) !== a) throw new TypeError("허용 경로는 정규화된 절대 경로여야 합니다.");
  }
  const ALLOWED = new Set(allowed);
  /** 허용 목록 정확히 일치만 — 아니면 fs를 부르기 전에 거절 */
  const guard = (dir) => {
    if (typeof dir !== "string" || !ALLOWED.has(dir)) throw fail("PROBE_NOT_ALLOWED", "허용되지 않은 경로입니다.");
  };
  /** 진짜 폴더(링크·정션·파일 아님) — 없으면 null */
  const realDir = async (dir) => {
    let st;
    try {
      st = await fs.lstat(dir, { bigint: true });
    } catch (e) {
      if (isMissing(e)) return null;
      throw e; // 권한 등 — 없음으로 보지 않는다
    }
    if (st.isSymbolicLink()) throw fail("PROBE_LINK", "링크·정션은 모델 폴더로 쓰지 않습니다.");
    if (!st.isDirectory()) throw fail("PROBE_NOT_DIR", "폴더가 아닙니다.");
    return st;
  };
  /** 표시 파일 읽기 — 없음 false, 올바르면 true, 손상 throw */
  const readMark = async (dir, jobId, prefix) => {
    guard(dir);
    if (!isJobId(jobId)) throw fail("PROBE_BAD_JOB", "작업 번호 형식이 올바르지 않습니다.");
    if (!(await realDir(dir))) return false; // 폴더가 사라졌으면 표시도 없음
    // Master msg_70a2ff2f1d90: 관측기는 표시를 실제 경로 확인보다 먼저 부르므로, 표시를 읽기 전에 폴더 실제 경로 = 허용 값을 확인
    // (상위 폴더가 링크·정션이면 표시 파일 lstat·열기·읽기 0)
    await sameRealpath(dir);
    const file = p.join(dir, `${prefix}${jobId}`);
    let st;
    try {
      st = await fs.lstat(file, { bigint: true });
    } catch (e) {
      if (isMissing(e)) return false;
      throw e;
    }
    if (st.isSymbolicLink() || !st.isFile()) throw fail("PROBE_MARK_BAD", "표시 파일 모양이 올바르지 않습니다.");
    if (!knownId(st)) throw fail("PROBE_MARK_BAD", "표시 파일 정체성을 알 수 없습니다.");
    if (typeof st.size !== "bigint" || st.size <= 0n || st.size > BigInt(MARKER_MAX_BYTES)) throw fail("PROBE_MARK_BAD", "표시 파일 크기가 올바르지 않습니다.");
    // 확인과 읽기 사이 바뀜·커짐·부분 읽기 대비(Master msg_e2496c1d8051): 연 핸들이 확인한 같은 일반 파일(확정 정체성·같은 크기)인지 보고,
    // 그 크기만큼 끝까지 읽은 뒤 파일 끝(추가 1바이트 읽기 = 0)과 읽은 뒤 크기·정체성 그대로인지 확인 — 하나라도 어긋나면 보류
    const size = Number(st.size);
    const h = await fs.open(file, "r");
    let text;
    try {
      const same = (hs) => hs && hs.isFile() && knownId(hs) && hs.dev === st.dev && hs.ino === st.ino && hs.size === st.size;
      if (!same(await h.stat({ bigint: true }))) throw fail("PROBE_MARK_BAD", "표시 파일이 확인 뒤 바뀌었습니다.");
      const buf = Buffer.alloc(MARKER_MAX_BYTES + 1);
      let total = 0;
      for (let i = 0; i <= size && total < size; i++) {
        const { bytesRead } = await h.read(buf, total, size - total, total);
        if (!Number.isSafeInteger(bytesRead) || bytesRead < 0 || bytesRead > size - total) throw fail("PROBE_MARK_BAD", "표시 파일을 읽지 못했습니다.");
        if (bytesRead === 0) break; // 크기보다 먼저 끝남
        total += bytesRead;
      }
      if (total !== size) throw fail("PROBE_MARK_BAD", "표시 파일을 끝까지 읽지 못했습니다.");
      const tail = await h.read(buf, size, 1, size); // 파일 끝 확인
      if (tail?.bytesRead !== 0) throw fail("PROBE_MARK_BAD", "표시 파일이 확인한 크기보다 깁니다.");
      if (!same(await h.stat({ bigint: true }))) throw fail("PROBE_MARK_BAD", "표시 파일이 읽는 동안 바뀌었습니다.");
      text = buf.subarray(0, size).toString("utf8");
    } finally {
      await h.close().catch(() => {});
    }
    if (text.replace(/\r?\n$/, "") !== jobId) throw fail("PROBE_MARK_BAD", "다른 작업의 표시이거나 손상됐습니다.");
    return true;
  };
  /** 실제 경로가 허용 값과 정확히 같은지 — 다르면(상위 링크·정션·별칭) 오류 */
  const sameRealpath = async (dir) => {
    const r = await fs.realpath(dir);
    if (r !== dir) throw fail("PROBE_REALPATH_MISMATCH", "실제 경로가 기록과 다릅니다.");
    return r;
  };
  return {
    async stat(dir) {
      guard(dir);
      const st = await realDir(dir);
      if (!st) return { exists: false };
      const { dev, ino } = st;
      if (typeof dev !== "bigint" || typeof ino !== "bigint" || dev < 0n || ino <= 0n) throw fail("PROBE_IDENTITY", "폴더 정체성을 알 수 없습니다.");
      return { exists: true, dev, ino };
    },
    async realpath(dir) {
      guard(dir);
      return sameRealpath(dir);
    },
    marker: (dir, jobId) => readMark(dir, jobId, MARKER_PREFIX),
    complete: (dir, jobId) => readMark(dir, jobId, COMPLETE_PREFIX),
  };
}
