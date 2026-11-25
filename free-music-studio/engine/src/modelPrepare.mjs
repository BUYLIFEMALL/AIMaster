// 새 대상 폴더와 소유 표식 만들기 후보(ENGINE-MODEL-ROOT-P6-PREPARE-MARK → -IDENTITY, 2026-11-25, Master msg_05557aa7612c·msg_64e43315f394).
// 이미 검증된 부모 아래에 「아직 없는」 허용 대상 폴더 하나를 이 회차 전용으로 만들고, 그 폴더에만 작업 표시 .aimaster-move-<jobId>를 쓴다.
// 완료 표시·복사·이동·삭제는 하지 않는다.
//
// 소유권 근거(-IDENTITY): Node 기본 fs는 mkdir가 「만든 그 폴더」의 정체성이나 핸들을 돌려주지 않는다. 그래서 만든 직후·표식을 열기 직전에
// 누군가 그 경로의 폴더를 바꿔치기하면 경로만으로는 알아챌 수 없다(Master 재현: 만든 1:2가 첫 조회 전에 1:3으로 바뀌면 대체 폴더에 표식).
// 그래서 생성부터 표식 열기까지는 신뢰할 수 있는 소유자 어댑터(owner) 계약으로만 한다:
//   owner.mkdirOwned(target)          → 배타 생성(같은 이름이 있으면 EEXIST 그대로)하고, 「자신이 만든 그 폴더」의 확정 정체성 { dev, ino }(bigint)
//   owner.openOwned(target, id, name) → 폴더가 지금도 그 정체성일 때만 그 안에 name을 배타(새 파일)로 열어 핸들 { write, sync, close } —
//                                       아니면 code "OWNER_MISMATCH"로 거절(열기·쓰기 0)
// owner가 없거나 모양이 틀리면 ownership-unprovable로 보류하고 파일 시스템을 부르지 않는다(만들기·표식 0).
// 한계: 운영용 신뢰 어댑터는 핸들 기준 생성·열기(예: POSIX mkdirat/openat + O_NOFOLLOW, Windows 디렉터리 핸들 기준 상대 열기)가 있어야 하며
// 네이티브 의존성 없이는 만들 수 없다 — 그 전까지 운영 경로에서는 이 함수가 보류만 한다. 시험은 시험 폴더 안에서만 믿는 시험용 owner를 쓴다.
//
// 결과: { ok: true, created: true, id } | { ok: false, reason, created }
//   이미 있는 대상·동시에 먼저 만든 다른 소유자 → target-exists, 표식·덮어쓰기 0
//   생성 정체성과 경로 정체성이 다름(바꿔치기) → target-replaced, 표식 0
//   부모/대상 실제 경로·정체성 변경, 권한·쓰기 실패, 부분 표식 → 보류(지우지 않고 그대로 — 증거)
import { lstat as fsLstat, open as fsOpen, readdir as fsReaddir, realpath as fsRealpath } from "node:fs/promises";
import nodePath from "node:path";
import { MARKER_PREFIX, createModelProbe, isJobId } from "./modelProbe.mjs";

const knownId = (s) => !!s && typeof s.dev === "bigint" && typeof s.ino === "bigint" && s.dev >= 0n && s.ino > 0n;
const sameId = (a, b) => knownId(a) && knownId(b) && a.dev === b.dev && a.ino === b.ino;
const normAbs = (p, x) => typeof x === "string" && !!x && !x.includes("\0") && p.isAbsolute(x) && p.resolve(x) === x;
const ownerOk = (o) => !!o && typeof o === "object" && typeof o.mkdirOwned === "function" && typeof o.openOwned === "function";

/**
 * @param {{ parent: string, target: string, jobId: string, owner?: { mkdirOwned, openOwned },
 *           fs?: { lstat, open, readdir, realpath }, p?: typeof nodePath }} opts  fs는 확인·읽기용(쓰기는 owner로만)
 */
export async function prepareMarkedTarget({ parent, target, jobId, owner, fs = { lstat: fsLstat, open: fsOpen, readdir: fsReaddir, realpath: fsRealpath }, p = nodePath } = {}) {
  const res = (ok, reason, created, extra = {}) => Object.freeze({ ok, ...(reason ? { reason } : {}), created, ...extra });
  // 입력 — 틀리면 파일 시스템을 부르지 않는다
  if (!isJobId(jobId) || !normAbs(p, parent) || !normAbs(p, target) || p.dirname(target) !== parent || p.basename(target) === "") return res(false, "invalid-input", false);
  // 소유권을 증명할 수단이 없으면 명시 보류(만들기·표식 0)
  if (!ownerOk(owner)) return res(false, "ownership-unprovable", false);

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

  // 2. 대상 배타 생성(소유자) — 이미 있으면(무엇이든) 손대지 않고 거절, 만든 그 폴더의 정체성을 받는다
  let createdId;
  try {
    createdId = await owner.mkdirOwned(target);
  } catch (e) {
    if (e?.code === "EEXIST") return res(false, "target-exists", false);
    return res(false, "mkdir-failed", false);
  }
  if (!knownId(createdId)) return res(false, "ownership-unprovable", true); // 정체성을 못 받으면 증명 불가 — 표식 0

  // 3. 경로의 폴더가 만든 그 폴더인지(바꿔치기 검출) — 진짜 빈 폴더·실경로, 부모 그대로
  try {
    const now = await realDirId(target);
    if (!now) return res(false, "target-changed", true);
    if (!sameId(now, createdId)) return res(false, "target-replaced", true);
    if (!sameId(await realDirId(parent), parentId)) return res(false, "parent-changed", true);
    if ((await fs.readdir(target)).length !== 0) return res(false, "target-not-empty", true);
  } catch {
    return res(false, "target-unknown", true);
  }

  // 4. 작업 표시 배타 쓰기(소유자) — 열기 직전에 한 번 더 비교, 소유자도 정체성이 다르면 거절. 부분 표식은 지우지 않음
  const markName = `${MARKER_PREFIX}${jobId}`;
  let h;
  try {
    if (!sameId(await realDirId(target), createdId)) return res(false, "target-replaced", true);
    h = await owner.openOwned(target, createdId, markName);
  } catch (e) {
    if (e?.code === "OWNER_MISMATCH") return res(false, "target-replaced", true);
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

  // 5. 읽기 계약으로 다시 확인 + 대상(= 만든 그 폴더)·부모 정체성 그대로
  try {
    const probe = createModelProbe({ allowed: [target], fs, p });
    if ((await probe.marker(target, jobId)) !== true) return res(false, "verify-failed", true);
    if (!sameId(await realDirId(target), createdId) || !sameId(await realDirId(parent), parentId)) return res(false, "target-changed", true);
  } catch {
    return res(false, "verify-failed", true);
  }
  return res(true, "", true, { id: `${createdId.dev}:${createdId.ino}` });
}
