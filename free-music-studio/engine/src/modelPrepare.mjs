// 새 대상 폴더와 소유 표식 만들기 후보(ENGINE-MODEL-ROOT-P6-PREPARE-MARK, 2026-11-25, Master msg_05557aa7612c).
// 이미 검증된 부모 아래에 「아직 없는」 허용 대상 폴더 하나를 이 회차 전용으로 만들고, 그 폴더가 이번에 만든 그 폴더임을 확인한 뒤
// 읽기 계약(modelProbe)의 작업 표시 .aimaster-move-<jobId>만 배타 쓰기한다. 완료 표시·복사·이동·삭제는 하지 않는다.
// 결과: { ok: true, created: true, id } | { ok: false, reason, created }
//   이미 있는 대상(빈 폴더·모델 있음·링크·표식 포함)·동시에 먼저 만든 다른 소유자 → target-exists, 표식·덮어쓰기 0
//   부모/대상 실제 경로·정체성 변경, 권한·쓰기 실패, 부분 표식 → 보류(지우지 않고 그대로 — 증거)
import { lstat as fsLstat, mkdir as fsMkdir, open as fsOpen, readdir as fsReaddir, realpath as fsRealpath } from "node:fs/promises";
import nodePath from "node:path";
import { MARKER_PREFIX, createModelProbe, isJobId } from "./modelProbe.mjs";

const knownId = (s) => !!s && typeof s.dev === "bigint" && typeof s.ino === "bigint" && s.dev >= 0n && s.ino > 0n;
const sameId = (a, b) => knownId(a) && knownId(b) && a.dev === b.dev && a.ino === b.ino;
const normAbs = (p, x) => typeof x === "string" && !!x && !x.includes("\0") && p.isAbsolute(x) && p.resolve(x) === x;

/**
 * @param {{ parent: string, target: string, jobId: string, fs?: { lstat, mkdir, open, readdir, realpath }, p?: typeof nodePath }} opts
 */
export async function prepareMarkedTarget({ parent, target, jobId, fs = { lstat: fsLstat, mkdir: fsMkdir, open: fsOpen, readdir: fsReaddir, realpath: fsRealpath }, p = nodePath } = {}) {
  const res = (ok, reason, created, extra = {}) => Object.freeze({ ok, ...(reason ? { reason } : {}), created, ...extra });
  // 입력 — 틀리면 파일 시스템을 부르지 않는다
  if (!isJobId(jobId) || !normAbs(p, parent) || !normAbs(p, target) || p.dirname(target) !== parent || p.basename(target) === "") return res(false, "invalid-input", false);

  /** 진짜 폴더(링크·정션 아님)의 확정 정체성 + 실제 경로 = 그 경로. 아니면 null */
  const realDirId = async (dir) => {
    const st = await fs.lstat(dir, { bigint: true });
    if (st.isSymbolicLink() || !st.isDirectory() || !knownId(st)) return null;
    if ((await fs.realpath(dir)) !== dir) return null;
    return st;
  };

  // 1. 부모 확인
  let parentId;
  try {
    parentId = await realDirId(parent);
  } catch {
    return res(false, "parent-unknown", false);
  }
  if (!parentId) return res(false, "parent-unknown", false);

  // 2. 대상 배타 생성 — 이미 있으면(무엇이든) 손대지 않고 거절
  try {
    await fs.mkdir(target); // 비재귀 — 같은 이름이 있으면 EEXIST
  } catch (e) {
    if (e?.code === "EEXIST") return res(false, "target-exists", false);
    return res(false, "mkdir-failed", false);
  }

  // 3. 이번에 만든 그 폴더인지 — 진짜 빈 폴더·실경로·정체성, 부모 그대로
  let targetId;
  try {
    targetId = await realDirId(target);
    if (!targetId) return res(false, "target-changed", true);
    if (!sameId(await realDirId(parent), parentId)) return res(false, "parent-changed", true);
    if ((await fs.readdir(target)).length !== 0) return res(false, "target-not-empty", true);
  } catch {
    return res(false, "target-unknown", true);
  }

  // 4. 작업 표시 배타 쓰기 — 이미 있으면 다른 소유자, 쓰다 실패하면 부분 표식 그대로(지우지 않음)
  const markFile = p.join(target, `${MARKER_PREFIX}${jobId}`);
  let h;
  try {
    h = await fs.open(markFile, "wx");
  } catch (e) {
    return res(false, e?.code === "EEXIST" ? "marker-exists" : "marker-open-failed", true);
  }
  try {
    const buf = Buffer.from(jobId, "utf8");
    let written = 0;
    for (let i = 0; i <= buf.length && written < buf.length; i++) {
      const { bytesWritten } = await h.write(buf, written, buf.length - written, written);
      if (!Number.isSafeInteger(bytesWritten) || bytesWritten <= 0 || bytesWritten > buf.length - written) return res(false, "marker-write-failed", true);
      written += bytesWritten;
    }
    if (written !== buf.length) return res(false, "marker-write-failed", true);
    await h.sync();
  } catch {
    return res(false, "marker-write-failed", true);
  } finally {
    await h.close().catch(() => {});
  }

  // 5. 읽기 계약으로 다시 확인 + 대상·부모 정체성 그대로
  try {
    const probe = createModelProbe({ allowed: [target], fs, p });
    if ((await probe.marker(target, jobId)) !== true) return res(false, "verify-failed", true);
    if (!sameId(await realDirId(target), targetId) || !sameId(await realDirId(parent), parentId)) return res(false, "target-changed", true);
  } catch {
    return res(false, "verify-failed", true);
  }
  return res(true, "", true, { id: `${targetId.dev}:${targetId.ino}` });
}
