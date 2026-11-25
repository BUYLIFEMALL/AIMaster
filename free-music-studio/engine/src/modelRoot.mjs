// 엔진 모델 루트 하나로 — 계획만 세우는 순수 함수(ENGINE-MODEL-ROOT-LOCAL 1단계, 2026-11-25).
// 설계 docs/PLAN_20261125_ENGINE_MODEL_ROOT.md(bc020c02b), 주인님 결정 free-image-studio/docs/PLAN_20261125_ENGINE_MODEL_ROOT.md 8절(7412d2521):
// 둘 다 받아 둔 회원은 버튼으로만 합침(자동 이동·다시 받기 0), 새 설치 기본은 …\AIMaster 아래 ImageModels·MusicModels,
// 두 사이트 모두 「루트 통째로(그림·음악 함께)」 옮기기. 이 파일은 파일을 읽거나 쓰지 않는다 — 크기·남은 공간·같은 볼륨 여부·
// 실제 경로(정션·심볼릭 링크 풀기)는 부르는 쪽이 넘긴다. 아직 엔진 어디서도 부르지 않는다(단계 1: 계획·시험·계약만).
import nodePath from "node:path";

export const MODEL_ROOT_NAME = "AIMaster";
export const IMAGE_SUB = "ImageModels";
export const MUSIC_SUB = "MusicModels";
export const SPACE_MARGIN = 2 * 1024 ** 3;

const isWin = (p) => p.sep === "\\";
/** 비교용 열쇠 — 실제 경로로 풀고, 끝 구분자 없애고, 윈도우는 대소문자 무시 */
function keyOf(x, p, real) {
  let k = p.resolve(real(p.resolve(x)));
  // 끝 구분자는 그 플랫폼의 실제 구분자만 — POSIX에서 역슬래시는 이름의 일부(Master msg_969bfb111e3f)
  if (k.length > p.parse(k).root.length) k = k.replace(isWin(p) ? /[\\/]+$/ : /\/+$/, "");
  return isWin(p) ? k.toLowerCase() : k;
}
/** a가 b와 같거나 b 안쪽인가 */
function within(a, b, p, real) {
  const ka = keyOf(a, p, real);
  const kb = keyOf(b, p, real);
  if (ka === kb) return true;
  const rel = p.relative(kb, ka);
  // 「..data」처럼 이름이 ..로 시작하는 정상 하위 폴더는 안쪽이다 — 위로 가는 것은 「..」 한 칸 그 자체이거나 「..\」로 시작할 때만(시도 2 ①)
  const up = rel === ".." || rel.startsWith(`..${p.sep}`) || rel.startsWith("../");
  return !!rel && !up && !p.isAbsolute(rel);
}
const overlaps = (a, b, p, real) => within(a, b, p, real) || within(b, a, p, real);

/**
 * 모델 루트 — 그림 모델 폴더가 정해져 있으면 그 상위, 아니면 지금 그림 기본 규칙(defaultImageDir)과 같은 자리의 …\AIMaster.
 */
export function defaultModelRoot({ imageDir = "", modelsDir = "", localAppData = "", fallback = "", p = nodePath } = {}) {
  if (imageDir) return p.dirname(p.resolve(imageDir));
  if (modelsDir) return p.join(p.parse(p.resolve(modelsDir)).root, MODEL_ROOT_NAME);
  return p.join(localAppData || fallback, MODEL_ROOT_NAME);
}

/**
 * 음악 모델 자리 — 옮기지 않는다. 사용자가 고른 폴더는 그대로, 이미 받아 둔 음악 모델이 기본 폴더에 있으면 그대로(다시 받기·자동 이동 0),
 * 아직 받은 것이 없을 때만 루트\MusicModels를 새 기본으로 저장하라고 알린다(save: true).
 */
export function resolveMusicDir({ modelsDir = "", hasMusicModels = false, dataDir, root, p = nodePath }) {
  if (modelsDir) return { dir: modelsDir, save: false, reason: "custom" };
  if (hasMusicModels) return { dir: dataDir, save: false, reason: "existing" };
  return { dir: p.join(root, MUSIC_SUB), save: true, reason: "fresh-root" };
}

/**
 * 루트 통째로 옮기기 계획. 실패면 { ok:false, status, error }.
 * @param {object} a
 * @param {string} a.target 회원이 고른 루트(드라이브 맨 위면 그 아래 AIMaster)
 * @param {{ image: string, music: string }} a.current 지금 그림·음악 모델 폴더
 * @param {{ image?: number, music?: number }} [a.sizes] 옮길 크기(바이트)
 * @param {string[]} [a.libraryDirs] 노래 저장 폴더(지금·예전) — 겹치면 거절
 * @param {string[]} [a.outputDirs] 그림 결과 폴더 등 — 대상 모델 폴더와 겹치면 거절(결과물은 옮기지 않음)
 * @param {string[]} [a.protectedDirs] 엔진 데이터 폴더 등 — 대상이 그 안쪽이면 거절
 * @param {(dir: string) => number | null} [a.free] 그 볼륨 남은 바이트(모르면 null)
 * @param {(a: string, b: string) => boolean} [a.sameVolume] 이름 바꾸기로 옮길 수 있는가
 * @param {(x: string) => string} [a.real] 실제 경로(정션·링크 풀기)
 * @param {{ image?: boolean, music?: boolean }} [a.present] 그 모델 폴더에 받아 둔 것이 있는가(없으면 옮기지 않고 새 자리만 저장 — 「set」)
 * @param {(dir: string) => boolean} [a.nonEmpty] 대상 폴더가 이미 있고 비어 있지 않은가(옮기는 쪽·설정만 바꾸는 쪽 모두 검사)
 * @param {{ image?: boolean, music?: boolean }} [a.adopt] 대상에 이미 있는 내용을 그대로 쓰기로 회원이 명시적으로 연결했고, 부르는 쪽이 호환 자산인지 검사를 마쳤는가.
 *   설정만 바꾸는 쪽(set)에서만 의미가 있고, 없으면 내용 있는 대상은 409(파일 처리 0) — 몰래 채택하지 않는다.
 * 0.8.9 N2(문서 13-1) — 모두 선택 입력, 주지 않으면 이전과 같은 결과:
 * @param {{ image?: string, music?: string }} [a.names] 대상 하위 폴더 이름(기본 옛 이름 ImageModels·MusicModels, 새 기본은 NAMES_089)
 * @param {{ image?: boolean, music?: boolean }} [a.custom] true인 종류는 회원이 따로 고른 폴더 — 루트를 바꿔도 단계에서 뺀다
 * @param {{ image?: { state: string, id?: string }, music?: { state: string, id?: string } }} [a.targets] 대상 관측(observeCandidate 결과 + 빈 폴더면 정체성 "dev:ino").
 *   unknown·열거 밖 → 409 target-unknown(보류) · content → nonEmpty와 같게 처리 · empty → 정체성이 확정이면 preexisting·toId, 옮기는 쪽은 copy만(이름 바꾸기 금지), 정체성 없으면 보류 · missing → 이전과 같음
 *
 * 크기·남은 공간을 아직 모르면 0으로 치지 않고 { ok:false, status:409, pending:true, reason } — 원본·설정은 손대지 않는다(시도 2 ④).
 */
export function planRootMove({ target, current, sizes = {}, libraryDirs = [], outputDirs = [], protectedDirs = [], free = () => null, sameVolume = () => false, real = (x) => x, present = {}, nonEmpty = () => false, adopt = {}, names, custom = {}, targets, p = nodePath }) {
  if (typeof target !== "string" || !target.trim() || !p.isAbsolute(target.trim())) return { ok: false, status: 400, error: "폴더 경로가 올바르지 않습니다." };
  let root = p.resolve(target.trim());
  if (p.parse(root).root === root) root = p.join(root, MODEL_ROOT_NAME);
  const sub = { image: IMAGE_SUB, music: MUSIC_SUB };
  if (names !== undefined) {
    for (const k of ["image", "music"]) {
      const n = names && names[k];
      if (n === undefined) continue;
      // 안전 이름 처리(safeBaseName)를 거쳐도 그대로인 이름만 — 금지·제어 글자, 끝 점·공백, 「.」「..」, 예약 이름(NUL·CON·COM1…), 8.3 짧은 이름 모양(~숫자) 거절(Master msg_9f0f82cf19e2)
      if (typeof n !== "string" || !n || safeBaseName(n, "\u0000") !== n || /~[0-9]/.test(n)) return { ok: false, status: 400, reason: "bad-name", error: "폴더 이름이 올바르지 않습니다." };
      sub[k] = n;
    }
  }
  const to = { image: p.join(root, sub.image), music: p.join(root, sub.music) };
  const kinds = ["image", "music"].filter((k) => !(custom && custom[k] === true)); // 그림 먼저(작고 이름 바꾸기가 쉬움), 따로 고른 종류는 제외
  const has = (k) => !!current[k] && present[k] !== false; // 실제로 받아 둔 것이 있는 자리
  const changing = kinds.filter((k) => !current[k] || keyOf(current[k], p, real) !== keyOf(to[k], p, real));
  if (!changing.length) return { ok: true, root, to, steps: [], needBytes: 0, noop: true };
  // 그림·음악 출발 폴더끼리 같거나 한쪽이 다른 쪽 안 → 하나를 옮기면 다른 하나가 딸려 가므로 거절(Mac msg_0435f742a65c)
  if (has("image") && has("music") && overlaps(current.image, current.music, p, real)) return { ok: false, status: 400, reason: "sources-overlap", error: "그림·음악 모델 폴더가 서로 겹쳐 있어 한 번에 옮길 수 없습니다. 하나씩 다른 폴더로 옮긴 뒤 다시 시도해 주세요." };
  // 두 대상의 실제 경로가 같거나 한쪽이 다른 쪽 안(정션·링크 별칭) → 거절
  if (kinds.length === 2 && overlaps(to.image, to.music, p, real)) return { ok: false, status: 400, reason: "targets-overlap", error: "고른 곳의 그림·음악 모델 폴더가 실제로 같은 곳을 가리킵니다. 다른 폴더를 골라 주세요." };
  // 따로 고른 종류(custom)의 저장 경로는 받아 둔 것이 있든 없든 보존 대상 — 남은 종류의 대상이 그 경로와 같거나 겹치면 거절(Master msg_9f0f82cf19e2)
  for (const k of ["image", "music"].filter((x) => !kinds.includes(x))) {
    if (!current[k]) continue;
    if (kinds.some((d) => overlaps(current[k], to[d], p, real))) return { ok: false, status: 400, reason: "custom-overlap", error: "따로 지정한 모델 폴더와 겹치는 곳은 고를 수 없습니다. 다른 폴더를 골라 주세요." };
  }
  // 출발·대상 겹침(별칭 포함): 대상이 어느 출발 폴더 안쪽이거나, 출발 폴더가 어느 대상 안쪽이면 거절
  for (const k of ["image", "music"]) {
    if (!has(k)) continue;
    for (const d of kinds) {
      if (keyOf(current[k], p, real) === keyOf(to[d], p, real) && k === d) continue;
      if (overlaps(current[k], to[d], p, real)) return { ok: false, status: 400, error: "지금 모델 폴더와 겹치는 곳은 고를 수 없습니다. 다른 폴더를 골라 주세요." };
    }
    if (within(root, current[k], p, real)) return { ok: false, status: 400, error: "지금 모델 폴더 안쪽은 고를 수 없습니다. 다른 폴더를 골라 주세요." };
  }
  for (const lib of [...libraryDirs, ...outputDirs].filter(Boolean)) {
    if (within(root, lib, p, real) || kinds.some((d) => overlaps(to[d], lib, p, real))) return { ok: false, status: 400, error: "노래 저장 폴더와 겹치는 곳은 고를 수 없습니다." };
  }
  for (const dir of protectedDirs.filter(Boolean)) {
    if (within(root, dir, p, real)) return { ok: false, status: 400, error: "엔진 데이터 폴더 안쪽은 고를 수 없습니다." };
  }
  // 받아 둔 것이 없는 쪽(미설치·폴더 없음)은 파일을 옮기지 않고 새 자리만 설정에 저장한다(시도 2 ③)
  const steps = changing.map((k) =>
    has(k)
      ? { kind: k, from: current[k], to: to[k], method: sameVolume(current[k], to[k]) ? "rename" : "copy", bytes: sizes[k] }
      : { kind: k, from: current[k] || "", to: to[k], method: "set", bytes: 0 }
  );
  // 확정 식별자만: dev 0 이상, inode 1 이상(앞자리 0 없는 십진수) — 0:0·x:0은 보류(Master msg_9f0f82cf19e2)
  const ID = /^(0|[1-9][0-9]*):[1-9][0-9]*$/;
  for (const s of steps) {
    if (targets === undefined || !targets || targets[s.kind] === undefined) continue; // 관측을 주지 않으면 이전과 같음
    const t = targets[s.kind];
    const state = t && typeof t === "object" ? t.state : undefined;
    if (state === "missing" || state === "content") continue;
    if (state === "empty" && typeof t.id === "string" && ID.test(t.id)) {
      if (s.method === "set") continue; // 옮길 것이 없으면 쓰기 0 — 채택 표시 불필요
      s.method = "copy"; // 사전 존재 빈 대상: 이름 바꾸기로 덮지 않고 복사만(13-1)
      s.preexisting = true;
      s.toId = t.id;
      continue;
    }
    return { ok: false, status: 409, pending: true, reason: "target-unknown", error: "고른 곳의 폴더 상태를 확인하지 못했습니다. 잠시 뒤 다시 시도해 주세요." };
  }
  const isContent = (s) => (targets && targets[s.kind] && typeof targets[s.kind] === "object" && targets[s.kind].state === "content") || nonEmpty(s.to);
  const moves = steps.filter((s) => s.method !== "set");
  for (const s of steps) {
    if (!isContent(s)) continue;
    if (s.method === "set" && adopt[s.kind] === true) {
      s.adopted = true; // 회원이 명시적으로 연결 + 부르는 쪽 호환 검사 완료 — 파일은 그대로, 설정만
      continue;
    }
    return { ok: false, status: 409, reason: "target-not-empty", error: "고른 곳에 이미 같은 이름의 폴더가 있고 비어 있지 않습니다. 다른 폴더를 골라 주세요." };
  }
  const copies = moves.filter((s) => s.method === "copy");
  if (copies.some((s) => !(Number.isFinite(s.bytes) && s.bytes >= 0))) return { ok: false, status: 409, pending: true, reason: "size-unknown", error: "옮길 크기를 아직 재는 중입니다. 잠시 뒤 다시 시도해 주세요." };
  const needBytes = copies.reduce((n, s) => n + s.bytes, 0);
  const left = copies.length ? free(root) : null;
  if (copies.length && !(Number.isFinite(left) && left >= 0)) return { ok: false, status: 409, pending: true, reason: "free-unknown", error: "그 드라이브 남은 공간을 확인하지 못했습니다. 드라이브 연결을 확인한 뒤 다시 시도해 주세요." };
  if (copies.length && left < needBytes + SPACE_MARGIN) {
    const gb = (b) => Math.ceil(b / 1024 ** 3);
    return { ok: false, status: 400, reason: "no-space", error: `그 드라이브 남은 공간이 모자랍니다(필요 약 ${gb(needBytes) + 2}GB, 남은 ${Math.floor(left / 1024 ** 3)}GB).` };
  }
  return { ok: true, root, to, steps, needBytes, noop: false };
}

/**
 * 실행 순서 — 복사 먼저(실패해도 원본·설정 그대로), 이름 바꾸기는 그 뒤, 둘 다 확인한 뒤에만 설정 저장, 원본 정리는 맨 끝.
 */
export function rootMoveOps(plan) {
  if (!plan?.ok || plan.noop) return [];
  const copies = plan.steps.filter((s) => s.method === "copy");
  const renames = plan.steps.filter((s) => s.method === "rename");
  const KEY = { image: "imageDir", music: "modelsDir" };
  return [
    { op: "prepare", dirs: copies.map((s) => s.to), marker: true },
    ...copies.map((s) => ({ op: "copy", kind: s.kind, from: s.from, to: s.to })),
    ...renames.map((s) => ({ op: "rename", kind: s.kind, from: s.from, to: s.to })),
    { op: "verify", kinds: [...copies, ...renames].map((s) => s.kind) },
    { op: "commit", set: Object.fromEntries(plan.steps.map((s) => [KEY[s.kind], s.to])), previous: Object.fromEntries(plan.steps.filter((s) => s.from).map((s) => [KEY[s.kind], s.from])) },
    { op: "cleanup-originals", paths: copies.map((s) => s.from) },
  ];
}

/**
 * 중단·실패 뒤 되돌릴 일. done = 끝난 단계 목록(작업 기록). 설정 저장 전이면 이름 바꾼 것을 되돌리고
 * 우리가 만든(표시 파일 있는) 대상만 지운다 — 원본·설정은 그대로. 설정 저장 뒤면 원본 정리만 이어서 한다.
 */
export function recoveryOps(done) {
  const ops = Array.isArray(done) ? done : [];
  if (ops.some((o) => o.op === "commit")) {
    const cleaned = ops.some((o) => o.op === "cleanup-originals");
    const copied = ops.filter((o) => o.op === "copy").map((o) => o.from);
    return cleaned || !copied.length ? [] : [{ op: "cleanup-originals", paths: copied }];
  }
  const undo = ops.filter((o) => o.op === "rename").reverse().map((o) => ({ op: "rename", kind: o.kind, from: o.to, to: o.from }));
  const made = ops.find((o) => o.op === "prepare");
  return [...undo, ...(made?.dirs?.length ? [{ op: "remove-marked", dirs: made.dirs }] : [])];
}

// ── 결과물 폴더(주인님 2026-11-25 「생성되는 이미지와 음악 파일도 각각 저장하는 폴더를 사용자가 설정」「기본설정은 루트폴더 밑에 다 모아놓어야지」, 1055bec97) ──
export const IMAGE_OUT_SUB = "그림";
export const SONG_OUT_SUB = "노래";

/** 새 설치 기본 네 폴더 */
export function defaultLayout(root, p = nodePath) {
  return { root, image: p.join(root, IMAGE_SUB), music: p.join(root, MUSIC_SUB), imageOut: p.join(root, IMAGE_OUT_SUB), songs: p.join(root, SONG_OUT_SUB) };
}

/**
 * 결과 폴더 자리 — 옮기지 않는다. 그림: 설정(imageOutDir)이 있으면 그대로, 없으면 루트\그림(save).
 * 노래: 회원이 고른 노래 저장 폴더(libraryDir)나 이미 곡이 있는 예전 기본 폴더는 그대로, 아무것도 없을 때만 루트\노래(save).
 */
export function resolveOutputDirs({ imageOutDir = "", libraryDir = "", legacyLibraryDir = "", hasLegacySongs = false, root, p = nodePath }) {
  const imageOut = imageOutDir ? { dir: imageOutDir, save: false, reason: "custom" } : { dir: p.join(root, IMAGE_OUT_SUB), save: true, reason: "fresh-root" };
  const songs = libraryDir
    ? { dir: libraryDir, save: false, reason: "custom" }
    : hasLegacySongs && legacyLibraryDir
      ? { dir: legacyLibraryDir, save: false, reason: "existing" }
      : { dir: p.join(root, SONG_OUT_SUB), save: true, reason: "fresh-root" };
  return { imageOut, songs };
}

/**
 * 결과 폴더 고르기 검사(그림·노래 따로). 드라이브 맨 위를 고르면 그 아래 AIMaster\그림(노래).
 * 모델 폴더와 겹치거나 엔진 데이터 폴더 안쪽이면 거절. 다른 결과 폴더와 같아도 된다(회원 선택).
 */
export function checkOutputTarget({ target, kind, models = {}, protectedDirs = [], real = (x) => x, p = nodePath }) {
  if (typeof target !== "string" || !target.trim() || !p.isAbsolute(target.trim())) return { ok: false, status: 400, error: "폴더 경로가 올바르지 않습니다." };
  let dir = p.resolve(target.trim());
  if (p.parse(dir).root === dir) dir = p.join(dir, MODEL_ROOT_NAME, kind === "image" ? IMAGE_OUT_SUB : SONG_OUT_SUB);
  for (const m of [models.image, models.music].filter(Boolean)) {
    if (overlaps(dir, m, p, real)) return { ok: false, status: 400, error: "모델 폴더와 겹치는 곳은 결과 저장 폴더로 쓸 수 없습니다." };
  }
  for (const d of protectedDirs.filter(Boolean)) {
    if (within(dir, d, p, real)) return { ok: false, status: 400, error: "엔진 데이터 폴더 안쪽은 고를 수 없습니다." };
  }
  return { ok: true, dir };
}

const WIN_RESERVED = /^(con|prn|aux|nul|com[0-9¹²³]|lpt[0-9¹²³]|conin\$|conout\$)$/i;
/**
 * 파일 이름 한 칸(폴더 구분 없음)으로 안전하게 — 두 구분자(\\ /)·윈도우 금지 글자·제어 글자는 「_」, 끝 점·공백 제거,
 * 「.」「..」·빈 이름은 기본 이름, 윈도우 예약 이름(CON·NUL·COM1…, 확장자가 붙어도)은 앞에 「_」(시도 2 ②).
 */
export function safeBaseName(base, fallback = "그림") {
  const clean = (s) => s.normalize("NFC").replace(/[\\/:*?"<>|\x00-\x1f\x7f]/g, "_").trim().replace(/[. ]+$/, "");
  let s = clean(String(base ?? "")).slice(0, 120).replace(/[. ]+$/, "");
  if (!s || /^\.+$/.test(s)) s = fallback;
  if (WIN_RESERVED.test(s.split(".")[0].trim())) s = `_${s}`;
  return s;
}

/**
 * 같은 이름이 있으면 「이름 (2).png」… 후보 목록. 여기서 exists로 고른 이름은 참고일 뿐이고,
 * 실제 쓰기(단계 2)는 후보마다 fs.open(경로, "wx")(O_CREAT|O_EXCL — 이미 있으면 EEXIST)로 만들고 EEXIST면 다음 후보로 넘어간다.
 * 임시 파일에 다 쓴 뒤 옮길 때도 덮어쓰는 rename이 아니라 link(없을 때만 성공) 후 임시 파일 삭제 — 어느 경우에도 기존 파일을 덮어쓰지 않는다.
 */
export function outputNameCandidates({ dir, base, ext, p = nodePath, max = 999 }) {
  const safe = safeBaseName(base);
  const e = `.${String(ext || "png").replace(/^\./, "").replace(/[^a-z0-9]/gi, "").slice(0, 8).toLowerCase() || "png"}`;
  const out = [];
  for (let i = 1; i <= max; i++) out.push(p.join(dir, i === 1 ? `${safe}${e}` : `${safe} (${i})${e}`));
  return out;
}

/** 후보 중 지금 없는 첫 이름(참고용 — 위 설명대로 실제 쓰기는 wx로 다시 확인). 다 차면 null */
export function uniqueOutputName({ dir, base, ext, exists, p = nodePath, max = 999 }) {
  return outputNameCandidates({ dir, base, ext, p, max }).find((f) => !exists(f)) ?? null;
}

/**
 * 결과 폴더 저장 실패 — 엔진이 가진 결과(작업 결과 파일)는 그대로 두고 이유만. 응답에 경로를 넣지 않는다(시도 2 ⑤, 격리 사이트에도 그대로 보냄).
 */
export function outputSaveFailure(err) {
  const code = err && typeof err === "object" ? err.code : "";
  const reason = code === "ENOSPC" ? "no-space" : code === "EACCES" || code === "EPERM" || code === "EROFS" ? "no-permission" : code === "ENOENT" || code === "ENODEV" ? "missing" : code === "EEXIST" ? "name-taken" : "failed";
  const why = { "no-space": "남은 공간이 없습니다", "no-permission": "쓸 권한이 없습니다", missing: "폴더를 찾을 수 없습니다(분리된 드라이브일 수 있음)", "name-taken": "같은 이름의 파일이 너무 많습니다", failed: "저장하지 못했습니다" }[reason];
  return { kept: true, saved: false, reason, message: `결과 저장 폴더에 ${why}. 그림은 엔진에 그대로 있어 사이트에서 받을 수 있습니다.` };
}

/**
 * 응답 문구에서 경로 가리기 — 드라이브 경로(C:\…, C:/…)·UNC(\\서버\…)·확장 경로(\\?\…)·유닉스 절대 경로(/Users/…)를 「(폴더)」로.
 * 격리 사이트로 나가는 모든 쓰기 응답의 error·message에 마지막으로 거친다(ENGINE-MODEL-ROOT-CONTRACT, 경로 유출 0).
 */
export function redactPaths(text) {
  return String(text ?? "")
    .replace(/\\\\[?.]\\[^\s"'<>|]+/g, "(폴더)")
    .replace(/\\\\[^\\\s"'<>|]+\\[^\s"'<>|]*/g, "(폴더)")
    .replace(/\b[A-Za-z]:[\\/][^\s"'<>|]*/g, "(폴더)")
    .replace(/(^|[\s"'(=:])\/(?:Users|home|Volumes|var|tmp|private|mnt|opt|root)\/[^\s"'<>|]*/g, "$1(폴더)");
}

/**
 * 격리 사이트로 나가는 문구는 사유별 고정 문구뿐 — 내부 오류 글(경로·파일 이름이 섞일 수 있음)은 가려서라도 내보내지 않는다(Master msg_7e4f69e306bf ②).
 * redactPaths는 엔진 기록·무료음악(엔진 소유 사이트)용으로만 남긴다.
 */
export const SCOPED_MESSAGES = Object.freeze({
  rejected: "고를 수 없는 폴더입니다. 다른 폴더를 골라 주세요.",
  "sources-overlap": "그림·음악 모델 폴더가 서로 겹쳐 있어 한 번에 옮길 수 없습니다.",
  "targets-overlap": "고른 곳의 그림·음악 모델 폴더가 실제로 같은 곳을 가리킵니다. 다른 폴더를 골라 주세요.",
  "target-not-empty": "고른 곳에 이미 내용이 있는 폴더가 있습니다. 다른 폴더를 골라 주세요.",
  pending: "확인하는 중입니다. 잠시 뒤 다시 시도해 주세요.",
  "size-unknown": "옮길 크기를 아직 재는 중입니다. 잠시 뒤 다시 시도해 주세요.",
  "free-unknown": "드라이브 남은 공간을 확인하지 못했습니다. 드라이브 연결을 확인해 주세요.",
  busy: "다른 작업이 진행 중입니다. 끝난 뒤 다시 시도해 주세요.",
  "wrong-kind": "이 번호로는 이 폴더를 바꿀 수 없습니다. 폴더를 다시 골라 주세요.",
  used: "이미 쓴 번호입니다. 폴더를 다시 골라 주세요.",
  expired: "시간이 지나 번호가 만료됐습니다. 폴더를 다시 골라 주세요.",
  missing: "폴더를 찾을 수 없습니다(분리된 드라이브일 수 있음).",
  "no-space": "드라이브 남은 공간이 모자랍니다.",
  "no-permission": "그 폴더에 쓸 권한이 없습니다.",
  "name-taken": "같은 이름의 파일이 너무 많습니다.",
  "needs-check": "폴더 상태를 확인해야 합니다. 엔진 창에서 폴더를 확인한 뒤 다시 시도해 주세요.",
  failed: "처리하지 못했습니다. 잠시 뒤 다시 시도해 주세요.",
});
/** 격리 사이트 성공 응답에 실어도 되는 칸(값도 경로가 아닌 것만) */
const SCOPED_OK_KEYS = ["name", "drive", "set", "underRoot", "exists", "pickId", "modelsTogether", "outputsUnderRoot", "move", "plan"];

// 값 검사(Master msg_c2eae4eb1684): 허용 칸이라도 값이 계약과 다르면 고치지 않고 그 칸을 뺀다(경로 값 출력 0).
export const MOVE_STATES = Object.freeze(["idle", "pending", "preparing", "copying", "renaming", "verifying", "committing", "cleaning", "recovering", "failed"]);
export const STEP_KINDS = Object.freeze(["image", "music"]);
export const STEP_METHODS = Object.freeze(["copy", "rename", "set"]);
const BOOL_KEYS = ["set", "underRoot", "exists", "modelsTogether", "outputsUnderRoot"];
const PICK_ID = /^[0-9a-f]{32}$/;
const count = (n) => (Number.isSafeInteger(n) && n >= 0 ? n : 0);
/** 표시용 이름 한 칸 — 구분자·드라이브가 섞여 오면 마지막 한 칸만, 그래도 비거나 「.」「..」면 표시 안 함(undefined) */
export function displayName(v) {
  if (typeof v !== "string") return undefined;
  const last = v.replace(/^[A-Za-z]:/, "").split(/[\\/]+/).filter(Boolean).pop() ?? "";
  if (!last.trim() || /^\.+$/.test(last.trim())) return undefined;
  const s = safeBaseName(last, "");
  return s || undefined;
}

/**
 * 격리 사이트 move 상태 — 열거값·0 이상 정수만, 고정 문구, 경로·이름 없음.
 * 작업 정보가 아예 없음(undefined·null) = 믿을 만한 작업 없음 → idle(계약).
 * 정보가 왔는데 객체가 아니거나 state가 열거에 없음 = 상태를 알 수 없음 → failed + needs-check(쓰기 보류, ECOM 안전 잠금 유지). 원문은 남기지 않음.
 */
export function scopedMove(m) {
  if (m === undefined || m === null) return { state: "idle", done: 0, total: 0 };
  const known = typeof m === "object" && !Array.isArray(m) && MOVE_STATES.includes(m.state);
  if (!known) return { state: "failed", done: 0, total: 0, reason: "needs-check", message: SCOPED_MESSAGES["needs-check"] };
  const src = m;
  const state = src.state;
  const out = { state, done: count(src.done), total: count(src.total) };
  if (STEP_KINDS.includes(src.kind)) out.kind = src.kind;
  if (state === "failed" || state === "pending") {
    out.reason = typeof src.reason === "string" && Object.hasOwn(SCOPED_MESSAGES, src.reason) ? src.reason : state === "pending" ? "pending" : "failed";
    out.message = SCOPED_MESSAGES[out.reason];
  }
  return out;
}

/** 격리 사이트 쓰기 응답 한 모양 — 성공 { ok:true, 허용 칸·허용 값만 }, 실패 { ok:false, status(400~599 정수), reason(열거), error: 고정 문구 } */
export function normalizeResult(r, okData = {}) {
  if (r?.ok === true) {
    const d = okData && typeof okData === "object" ? okData : {};
    const out = { ok: true };
    for (const k of SCOPED_OK_KEYS) {
      if (!Object.hasOwn(d, k)) continue;
      const v = d[k];
      if (k === "plan") {
        const steps = Array.isArray(v?.steps) ? v.steps.filter((s) => s && STEP_KINDS.includes(s.kind) && STEP_METHODS.includes(s.method)).map((s) => ({ kind: s.kind, method: s.method })) : null;
        if (steps) out.plan = { steps };
      } else if (k === "move") out.move = scopedMove(v);
      else if (k === "drive") {
        if (typeof v === "string" && /^[A-Za-z]$/.test(v)) out.drive = v.toUpperCase();
      } else if (k === "name") {
        const n = displayName(v);
        if (n !== undefined) out.name = n;
      } else if (k === "pickId") {
        if (v === null || (typeof v === "string" && PICK_ID.test(v))) out.pickId = v; // null = 폴더 창 취소(계약)
      } else if (BOOL_KEYS.includes(k)) {
        if (typeof v === "boolean") out[k] = v;
      }
    }
    return out;
  }
  const status = Number.isInteger(r?.status) && r.status >= 400 && r.status <= 599 ? r.status : 500;
  const reason = typeof r?.reason === "string" && Object.hasOwn(SCOPED_MESSAGES, r.reason) ? r.reason : r?.pending === true ? "pending" : status < 500 ? "rejected" : "failed";
  return { ok: false, status, reason, error: SCOPED_MESSAGES[reason] };
}

/** 명시 형식은 기존 기록으로 해석하지 않는다. v2 내부 계획도 이 복구 경로에 들어오지 않는다. */
export function journalVersionHold(j) {
  if (!j || typeof j !== "object") return null;
  const format = Object.getOwnPropertyDescriptor(j, "format");
  if (!format) return null;
  return format.value === 2 ? "version-2" : "version-unsupported";
}

const isJournalObject = (v) => !!v && typeof v === "object" && !Array.isArray(v);
const journalString = (v) => typeof v === "string" && v.length > 0;

/** 기존 기록은 표준 계획과 의도의 연속된 앞부분만 허용한다. */
export function journalShapeOk(j) {
  if (!isJournalObject(j) || journalVersionHold(j) || !journalString(j.jobId) || !Number.isSafeInteger(j.genBefore) || j.genBefore < 0) return false;
  if (!Array.isArray(j.steps) || !j.steps.length || !Array.isArray(j.ops) || !Array.isArray(j.intents)) return false;
  const seen = new Set();
  for (const s of j.steps) {
    if (!isJournalObject(s) || !STEP_KINDS.includes(s.kind) || seen.has(s.kind) || !STEP_METHODS.includes(s.method) || !journalString(s.to)) return false;
    seen.add(s.kind);
    if (s.method === "set" ? typeof s.from !== "string" : !(journalString(s.from) && journalString(s.fromId))) return false;
  }
  let canonical;
  try {
    canonical = rootMoveOps({ ok: true, noop: false, steps: j.steps });
  } catch {
    return false;
  }
  if (!canonical.length || j.ops.length !== canonical.length || JSON.stringify(canonical) !== JSON.stringify(j.ops)) return false;
  for (const [i, op] of j.ops.entries()) {
    if (!isJournalObject(op) || op.op !== canonical[i].op) return false;
  }
  for (const [i, x] of j.intents.entries()) {
    const o = j.ops[i];
    if (!o || !isJournalObject(x) || x.i !== i || x.op !== o.op || x.kind !== o.kind) return false;
    if (x.state !== "done" && (x.state !== "intent" || i !== j.intents.length - 1)) return false;
  }
  return true;
}

const prepareDone = (j) => {
  const first = j.intents[0];
  return first?.i === 0 && first.op === "prepare" && first.state === "done";
};

/** 읽기 모양을 검증한 뒤 사용한다. rename/set 전용 계획의 prepare에는 만들 폴더가 없다. */
export function copyPreparePending(j) {
  return j.steps.some((step) => step.method === "copy") && !prepareDone(j);
}

/** 검증된 같은 v1 기록에 있는 정확한 복사 대상만 정리 후보로 인정한다. */
export function isMarkedCopyTarget(j, kind, target) {
  return prepareDone(j) && j.steps.some((step) => step.method === "copy" && step.kind === kind && step.to === target);
}

/**
 * 중단 복구 판정(작업 전 의도 + 실제 관측 + 폴더 정체성, ENGINE-MODEL-ROOT-CONTRACT). 파일은 건드리지 않고 할 일만 돌려준다.
 * journal: null 또는 canonical v1 { jobId, genBefore, steps, ops, intents }.
 *   fromId = 계획 때 잰 출발 폴더 정체성(볼륨 번호 + 파일 번호 등). 옮기는 단계(copy·rename)는 반드시 있어야 한다.
 *   단계마다 하기 「전」에 intent, 끝나면 done.
 * observed: { settings: { gen, lastJob, imageDir, modelsDir }, dirs: { [경로]: { exists, id, marker, complete } } }
 *   id = 지금 그 경로에 있는 폴더의 정체성, marker = 이 작업이 만든 표시 파일(.aimaster-move-<jobId>), complete = 복사·확인 완료 표시.
 * 복사 대상 준비는 완료 기록이 있어야 한다. 이후 rename·설정 교체 직후 기록 전 중단은 관측으로 판정한다.
 * - 이름 바꾸기 되돌리기: 그 단계의 의도 기록이 있고, 대상 자리에 있는 폴더 정체성이 원래 출발 폴더와 같을 때만(Master msg_7e4f69e306bf ①).
 * - 원본 정리(저장 후): 설정 세대 = genBefore+1·lastJob = 이 작업·두 경로가 대상, 대상 완성 표시, 원본 정체성이 계획 때와 같을 때만.
 * - 정체성을 모르거나 바뀜·애매·충돌 → state "failed", reason "needs-check", 할 일 0(자동 삭제·되돌리기 0, 회원에게 확인 안내만).
 */
export function recoverFromObservation({ journal, observed }) {
  const fail = (why) => ({ state: "failed", reason: "needs-check", detail: why, ops: [] });
  if (journal === null) return { state: "idle", ops: [] };
  try {
    const version = journalVersionHold(journal);
    if (version) return fail(`journal-${version}`);
    if (!journalShapeOk(journal)) return fail("journal-shape");
    if (copyPreparePending(journal)) return fail("prepare-pending");
  } catch {
    return fail("journal-shape");
  }
  const s = observed?.settings ?? {};
  const dir = (x) => observed?.dirs?.[x] ?? { exists: false };
  const KEY = { image: "imageDir", music: "modelsDir" };
  const intended = (op, kind) => journal.intents.some((o) => o.op === op && o.kind === kind);
  const sameId = (d, id) => !!id && d.exists && d.id !== undefined && d.id === id;
  const movers = journal.steps.filter((x) => x.method === "copy" || x.method === "rename");
  const committed = s.lastJob === journal.jobId;
  if (committed) {
    if (s.gen !== journal.genBefore + 1) return fail("generation-mismatch");
    for (const st of journal.steps) if (s[KEY[st.kind]] !== st.to) return fail("settings-partial");
    const ops = [];
    for (const st of movers) {
      const to = dir(st.to);
      const from = dir(st.from);
      if (st.method === "rename") {
        if (!sameId(to, st.fromId)) return fail("target-identity");
        continue;
      }
      if (!(to.exists && to.marker && to.complete)) return fail("target-incomplete");
      if (!from.exists) continue; // 이미 정리됨
      if (!sameId(from, st.fromId)) return fail("source-identity-changed");
      ops.push({ op: "cleanup-original", kind: st.kind, path: st.from });
    }
    return { state: ops.length ? "recovering" : "idle", ops, committed: true };
  }
  if (s.gen !== journal.genBefore) return fail("settings-changed"); // 다른 일이 설정을 바꿈 — 손대지 않음
  // P3(Master msg_531e97370ccd, 설계 15절 F8): 확정 전에는 같은 세대여도 설정 경로가 단계마다 출발 경로와 같아야 한다 —
  // 이전 버전(0.8.8)은 세대를 올리지 않고 경로만 바꿀 수 있다. 비교는 문자열 그대로(확정 뒤 판정과 같은 방식).
  // 빈 칸(미기록 = 기본 자리)은 출발 경로도 빈 값(set 단계)일 때만 같다고 본다 — 기본 자리가 어디인지 추정하지 않는다.
  // 미기록은 관측기가 undefined로 넘긴다 — undefined와 빈 문자열만 「기록 없음」, 명시 null·문자열 아닌 값은 확인 불가(P3-NULL, Master msg_7a2a3c887269)
  for (const st of journal.steps) {
    const raw = s[KEY[st.kind]];
    const cur = raw === undefined ? "" : raw;
    if (typeof cur !== "string" || typeof st.from !== "string") return fail("settings-path-unknown");
    if (cur === st.from) continue;
    return fail(cur ? "settings-changed" : "settings-path-unknown");
  }
  // 설정 저장 전 — 원래대로
  const ops = [];
  for (const st of [...movers].reverse()) {
    const from = dir(st.from);
    const to = dir(st.to);
    if (st.method === "rename") {
      if (!intended("rename", st.kind)) {
        // 이름 바꾸기를 시작하지도 않음 — 대상 자리 폴더는 우리 것이 아니므로 그대로, 원본은 있어야 함
        if (!sameId(from, st.fromId)) return fail("source-identity");
        continue;
      }
      if (to.exists && !from.exists) {
        if (!sameId(to, st.fromId)) return fail("target-identity");
        ops.push({ op: "rename", kind: st.kind, from: st.to, to: st.from });
      } else if (from.exists && !to.exists) {
        if (!sameId(from, st.fromId)) return fail("source-identity");
      } else return fail(to.exists ? "both-exist" : "source-missing");
    } else {
      if (!sameId(from, st.fromId)) return fail(from.exists ? "source-identity" : "source-missing");
      if (to.exists && to.marker) ops.push({ op: "remove-marked", kind: st.kind, path: st.to });
      // 표시 없는 대상은 우리 것이 아닐 수 있어 그대로
    }
  }
  return { state: ops.length ? "recovering" : "idle", ops, committed: false };
}

// ── 0.8.9 새 기본 이름·후보 선택(N1, Master msg_3abe1aed097a, 계약 docs/PLAN_20261125_ENGINE_MODEL_ROOT.md 13-1) ──
// 새 상수·도우미만 더한다. 위의 IMAGE_SUB·MUSIC_SUB와 imageArt.mjs의 활성 기본값은 바꾸지 않으며, 기동·옮기기·저장 어디에도 아직 연결하지 않는다.
// 선택은 읽기만 한다 — 설정·폴더에 쓰지 않는다(새 기본은 「처음 받기 직전에 저장」 힌트만 돌려줌).

/** 0.8.9 새 기본 이름(루트 아래) */
export const NAMES_089 = Object.freeze({ image: "Image_Model", music: "Music_Model", imageOut: "Image_Output", songs: "Music_Output" });

/** 루트 아래 0.8.9 새 기본 네 경로 — 루트는 정규화된 절대 경로여야 */
export function defaultPaths089(root, p = nodePath) {
  if (typeof root !== "string" || !root || !p.isAbsolute(root) || p.resolve(root) !== root) throw new TypeError("루트는 정규화된 절대 경로여야 합니다.");
  return Object.freeze({ image: p.join(root, NAMES_089.image), music: p.join(root, NAMES_089.music), imageOut: p.join(root, NAMES_089.imageOut), songs: p.join(root, NAMES_089.songs) });
}

/** 설정 칸 판정 — 비어 있지 않은 문자열 "set" · 없음(undefined)/빈 문자열 "unrecorded" · 그 밖(null·숫자·객체 등) "invalid" */
export function classifySetting(v) {
  if (v === undefined || v === "") return "unrecorded";
  if (typeof v === "string") return "set";
  return "invalid";
}

const CANDIDATE_STATES = new Set(["content", "empty", "missing", "unknown"]);

/**
 * 단일 규칙(13-1) — 순수 판정. 후보 상태: "content"(내용 있음) · "empty"(빈 폴더) · "missing"(없음) · "unknown"(판정 불가).
 * 반환: { dir, rule, saveOnFirstDownload } | { needsCheck: true, rule, reason }  — 위에서 처음 맞는 줄 하나.
 *   1 설정 칸이 문자열 → 그 경로(다른 후보 상태와 무관, saveOnFirstDownload false — 이미 저장됨)
 *   설정 칸이 문자열이 아닌 값 → needs-check(setting-invalid)
 *   2 설정 없음 + 후보 중 판정 불가 → needs-check(candidate-unknown)
 *   3 O만 내용 → O · 4 N만 내용 → N · 5 둘 다 내용 → needs-check(both-content) · 6 둘 다 비었거나 없음 → N(처음 받기 직전 저장 힌트)
 */
export function chooseModelDir({ setting, oldDir, oldState, newDir, newState }) {
  const r = (o) => Object.freeze(o);
  const s = classifySetting(setting);
  if (s === "set") return r({ dir: setting, rule: 1, saveOnFirstDownload: false });
  if (s === "invalid") return r({ needsCheck: true, rule: 1, reason: "setting-invalid" });
  if (!CANDIDATE_STATES.has(oldState) || !CANDIDATE_STATES.has(newState) || oldState === "unknown" || newState === "unknown") return r({ needsCheck: true, rule: 2, reason: "candidate-unknown" });
  const oc = oldState === "content";
  const nc = newState === "content";
  if (oc && nc) return r({ needsCheck: true, rule: 5, reason: "both-content" });
  if (oc) return r({ dir: oldDir, rule: 3, saveOnFirstDownload: false });
  if (nc) return r({ dir: newDir, rule: 4, saveOnFirstDownload: false });
  return r({ dir: newDir, rule: 6, saveOnFirstDownload: true });
}

/**
 * 후보 폴더 하나 관측(읽기만) — fs는 부르는 쪽이 넘긴다(이 파일은 node:fs를 직접 쓰지 않음). { lstat, realpath, readdir }
 *   첫 lstat에서 ENOENT·ENOTDIR → "missing"(처음부터 없음)
 *   진짜 폴더(링크·정션 아님, 확정 정체성, 실제 경로 = 그 경로)를 읽고, 읽은 뒤 다시 lstat·realpath로 정체성·실제 경로가 그대로일 때만
 *   비었으면 "empty", 항목이 있으면 "content"
 *   그 밖 — 링크·정션·폴더 아님·정체성 불명·실제 경로 다름, 확인 뒤 읽는 도중 사라짐(ENOENT·ENOTDIR)·교체·읽기 오류 → "unknown"
 *   (N1 보완, Master msg_8d1fa58b2568: 읽는 도중 사라진 것을 「없음」으로 보지 않는다. 이 관측은 쓰기 권한의 증거가 아니다)
 */
export async function observeCandidate(dir, { fs, p = nodePath }) {
  if (typeof dir !== "string" || !dir || !p.isAbsolute(dir) || p.resolve(dir) !== dir) return "unknown";
  const knownId = (s) => !!s && typeof s.dev === "bigint" && typeof s.ino === "bigint" && s.dev >= 0n && s.ino > 0n;
  let first;
  try {
    first = await fs.lstat(dir, { bigint: true });
  } catch (e) {
    return e && (e.code === "ENOENT" || e.code === "ENOTDIR") ? "missing" : "unknown"; // 처음부터 없음만 missing
  }
  // 여기부터는 있다고 확인한 뒤 — 어떤 오류·변화도 unknown
  try {
    if (first.isSymbolicLink() || !first.isDirectory() || !knownId(first)) return "unknown";
    if ((await fs.realpath(dir)) !== dir) return "unknown";
    const entries = await fs.readdir(dir);
    if (!Array.isArray(entries)) return "unknown";
    const again = await fs.lstat(dir, { bigint: true });
    if (again.isSymbolicLink() || !again.isDirectory() || !knownId(again) || again.dev !== first.dev || again.ino !== first.ino) return "unknown";
    if ((await fs.realpath(dir)) !== dir) return "unknown";
    return entries.length ? "content" : "empty";
  } catch {
    return "unknown";
  }
}

/**
 * 읽기 전용 선택 — 설정이 문자열이면 후보 폴더를 읽지도 않고 그 경로. 아니면 O(옛 기본)·N(루트 아래 새 기본)을 관측해 chooseModelDir.
 * kind: "image" | "music". oldDir: 옛 기본 자리 중 「모델이 들어 있는 폴더」(그림 …\AIMaster\ImageModels, 음악은 받은 모델이 있는 하위 폴더) — 부르는 쪽이 정한다.
 */
export async function selectModelDir({ kind, setting, oldDir, root, fs, p = nodePath }) {
  if (kind !== "image" && kind !== "music") throw new TypeError("종류는 image 또는 music입니다.");
  const s = classifySetting(setting);
  if (s !== "unrecorded") return chooseModelDir({ setting });
  const newDir = defaultPaths089(root, p)[kind];
  const [oldState, newState] = [await observeCandidate(oldDir, { fs, p }), await observeCandidate(newDir, { fs, p })];
  return chooseModelDir({ setting, oldDir, oldState, newDir, newState });
}

// ── 0.8.9 폴더 위치 표시(문서 13-2, Master msg_eb5bb18362b5·ECOM msg_d3493f5538f7) — 미연결 ──
export const SHOWN_MAX = 260;
export const SHOWN_MASK = "…";
/**
 * 사이트에 보여 줄 폴더 위치 — 사용자 프로필 한 칸만 「…」로 가린 실제 전체 경로. 확실하지 않으면 null(부르는 쪽은 기존 name·drive 표시).
 * fs는 부르는 쪽이 넘긴다({ realpath }: 실제 경로 — 대소문자·8.3 짧은 이름·정션·링크를 푼 값). 이 함수는 읽기만 하고 원본 경로를 기록·저장·오류에 넣지 않는다.
 * @param {{ path: string, profileDir: string, fs: { realpath(x: string): Promise<string> }, p?: typeof nodePath }} a
 * @returns {Promise<string | null>}
 */
export async function shownPath({ path: dir, profileDir, fs, p = nodePath }) {
  const ok = (x) => typeof x === "string" && x.length > 0 && !/[\u0000-\u001f\u007f]/.test(x) && p.isAbsolute(x) && p.resolve(x) === x;
  if (!ok(dir) || !ok(profileDir)) return null;
  const unc = (x) => isWin(p) && (x.startsWith("\\\\") || x.startsWith("//")); // UNC·장치 경로(\\?\, \\.\)는 첫 범위에서 기존 표시
  if (unc(dir) || unc(profileDir)) return null;
  let real, prof;
  try {
    real = await fs.realpath(dir);
    prof = await fs.realpath(profileDir);
  } catch {
    return null; // 해석 불명 → 원문 없이 기존 표시
  }
  if (!ok(real) || !ok(prof) || unc(real) || unc(prof)) return null;
  const short = (x) => isWin(p) && x.split(/[\\/]/).some((seg) => /~[0-9]/.test(seg)); // 8.3 모양이 남으면 풀리지 않은 것
  if (short(real) || short(prof)) return null;
  const profRoot = p.parse(prof).root;
  if (prof === profRoot) return null; // 프로필이 드라이브 뿌리 — 가릴 한 칸이 없음
  const strip = (x) => (x.length > p.parse(x).root.length ? x.replace(isWin(p) ? /[\\/]+$/ : /\/+$/, "") : x);
  const key = (x) => strip(x).toLowerCase(); // 가리는 쪽으로 기울게 — 대소문자 무시
  const rk = key(real);
  const pk = key(prof);
  let out = strip(real);
  if (rk === pk || rk.startsWith(pk + p.sep)) {
    const parent = p.dirname(strip(prof));
    out = p.join(parent, SHOWN_MASK) + strip(real).slice(strip(prof).length);
  }
  if (out.length > SHOWN_MAX || /[\u0000-\u001f\u007f]/.test(out)) return null;
  return out;
}

