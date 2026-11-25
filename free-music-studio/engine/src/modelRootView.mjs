// 모델 루트 상태 스냅숏(ENGINE-089-N5-STEP3, 문서 13-1·N5, Master msg_14aa6ad1d173). 주입형·읽기 전용.
// 요청마다 설정·작업 기록(저널)·실행 중 상태를 한 번씩만 캡처해, 그 같은 자료로 N1 선택·N2 계획 미리보기·N4 patch를 만든다.
// 파일·설정에 쓰지 않는다 — patch는 만들기만 하고(적용은 신뢰 어댑터 단계), 실행·쓰기 기능을 광고하지 않는다.
//
// createModelRootView({ readStatus, bootHeld, journalState, movingNow, fs, dataDir, localAppData, oldDirs, p })
//   readStatus()   → engineSettings.status() 모양 { ok: true, value } | { ok: false, why }
//   bootHeld()     → 기동 복구 보류 중인가(true면 hold)
//   journalState() → 진행 중인 이동·채택 작업 기록 요약: null/undefined(없음) | { state: "idle"|그 밖 } — 예외·모르는 모양이면 hold
//   movingNow()    → 지금 옮기는 중(그림 폴더·저장 공간)인가
//   fs             → N1 관측용 { lstat, realpath, readdir }
//   oldDirs()      → N1의 옛 기본 후보 { image, music }(main이 그 PC 값으로 계산)
// view() 결과(동결): { busy, hold?, root?, custom?, image?, music?, plan?(target, opts), pickPatch?(kind, dir), resetPatch?(kind) }
import nodePath from "node:path";
import { NAMES_089, defaultModelRoot, planRootMove, selectModelDir } from "./modelRoot.mjs";
import { customOf, pickCustomPatch, resetDefaultPatch, SETTING_KEY } from "./customFolders.mjs";

const isObj = (v) => !!v && typeof v === "object" && !Array.isArray(v);
const freezeDeep = (v) => {
  if (v && typeof v === "object") {
    for (const k of Object.keys(v)) freezeDeep(v[k]);
    Object.freeze(v);
  }
  return v;
};

const unknown = () => Object.assign(new Error("path-unknown"), { code: "PATH_UNKNOWN" });
/**
 * 실제 경로(Master msg_cb92ae4299ec) — 있으면 realpath 결과가 실제 폴더일 때만, 아직 없으면 「그 이름 자체가 정말 없음」(lstat ENOENT —
 * 끊어진 링크·파일이 아님)을 확인한 뒤 가장 가까운 있는 상위(역시 실제 폴더)의 실제 경로 + 남은 칸.
 * ENOTDIR(상위가 일반 파일)·끊어진 링크·종류 불명·권한 오류 등은 예외(불명 → root 카드 판정값 없음).
 */
async function realOrAncestor(fs, p, dir) {
  let real;
  try {
    real = await fs.realpath(dir);
  } catch (e) {
    if (!e || e.code !== "ENOENT") throw unknown(); // ENOTDIR·EACCES 등
    // 이름 자체가 정말 없는가 — 끊어진 링크·다른 종류가 그 자리에 있으면 불명
    try {
      await fs.lstat(dir);
      throw unknown(); // lstat은 되는데 realpath ENOENT → 끊어진 링크 등
    } catch (le) {
      if (le && le.code === "PATH_UNKNOWN") throw le;
      if (!le || le.code !== "ENOENT") throw unknown();
    }
    const parent = p.dirname(dir);
    if (parent === dir) throw unknown();
    return p.join(await realOrAncestor(fs, p, parent), p.basename(dir));
  }
  // 있는 경로 — 실제 대상이 폴더여야 함(링크 아님·일반 파일 아님)
  let st;
  try {
    st = await fs.lstat(real);
  } catch {
    throw unknown();
  }
  if (!st || typeof st.isDirectory !== "function" || st.isDirectory() !== true || (typeof st.isSymbolicLink === "function" && st.isSymbolicLink())) throw unknown();
  return real;
}
const isWinP = (p) => p.sep === "\\";
/** 실제 경로 a가 b와 같거나 b 안쪽인가(윈도우는 대소문자 무시) */
function realWithin(p, a, b) {
  const k = (x) => {
    const s = x.length > p.parse(x).root.length ? x.replace(isWinP(p) ? /[\\/]+$/ : /\/+$/, "") : x;
    return isWinP(p) ? s.toLowerCase() : s;
  };
  const ka = k(a);
  const kb = k(b);
  return ka === kb || ka.startsWith(kb.endsWith(p.sep) ? kb : kb + p.sep);
}

/**
 * 루트 옮기기 작업 기록 요약(읽기만) — journal.read(): null(파일 없음) | { journal } | { corrupt }
 *   없음 → null(idle) · 유효 기록 → { state: "recovering" }(진행·복구 보류) · 손상·모양 틀림·읽기 실패 → 예외(불명, view가 hold)
 */
export async function moveJournalSummary(journal) {
  const r = await journal.read();
  if (r === null) return null;
  if (r && typeof r === "object" && r.journal && typeof r.journal === "object") return Object.freeze({ state: "recovering" });
  throw new Error("journal-unknown");
}

export function createModelRootView({ readStatus, bootHeld, journalState, movingNow, fs, dataDir = "", localAppData = "", oldDirs, songsDir, p = nodePath } = {}) {
  const ok = typeof readStatus === "function" && typeof bootHeld === "function" && typeof journalState === "function" && typeof movingNow === "function" && typeof oldDirs === "function" && !!fs;
  return async function view() {
    const hold = (why) => Object.freeze({ busy: true, hold: why });
    if (!ok) return hold("unwired");
    try {
      if (bootHeld() !== false) return hold("boot");
      // ── 한 번씩 캡처 ──
      // 설정은 readStatus가 돌려준 「그 시점」 값으로 — 다음 비동기 조회 전에 검증하고 깊은 사본을 굳힌다
      // (공유 객체가 journalState를 기다리는 사이 바뀌어도 반영 0, Mac msg_2dfd39c87bee·Master msg_e08ee326414c)
      const s = await readStatus();
      const settings = isObj(s) && s.ok === true && isObj(s.value) ? freezeDeep(JSON.parse(JSON.stringify(s.value))) : null;
      const j = await journalState();
      // 저널 요약의 state 한 값도 받은 즉시 보존 — busy와 공개 move가 같은 시점 값을 쓴다
      // state는 한 번만 읽어 지역 값으로 — 접근자가 읽을 때마다 다른 값을 줘도 타입 판정·busy·move가 같은 값(Mac msg_8ee862a31017)
      let jState;
      if (j === null || j === undefined) jState = null;
      else if (isObj(j)) {
        const raw = j.state;
        jState = typeof raw === "string" ? raw : undefined;
      } else jState = undefined;
      const m = movingNow();
      if (!settings) return hold("settings");
      let busy;
      if (jState === null) busy = false;
      else if (typeof jState === "string") busy = jState !== "idle";
      else return hold("journal");
      if (m !== false) busy = true; // 진행 중이거나 모르면 바쁨
      const c = customOf(settings);
      if (!c.ok) return hold("custom");
      const od = oldDirs();
      if (!isObj(od) || typeof od.image !== "string" || typeof od.music !== "string") return hold("old-dirs");
      const root =
        typeof settings.modelRoot === "string" && settings.modelRoot
          ? settings.modelRoot
          : defaultModelRoot({ imageDir: typeof settings.imageDir === "string" ? settings.imageDir : "", modelsDir: typeof settings.modelsDir === "string" ? settings.modelsDir : "", localAppData, fallback: dataDir, p });
      // N1 — 같은 사본으로 두 종류 선택
      const [image, music] = await Promise.all(
        ["image", "music"].map((kind) => selectModelDir({ kind, setting: settings[SETTING_KEY[kind]], oldDir: od[kind], root, fs, p })),
      );
      // 12절 root 표시 칸 — 같은 사본·같은 관측으로, 실제 경로 비교. 하나라도 불명이면 undefined(값 추정 0 → 게이트웨이가 root 카드 생략)
      let modelsTogether;
      let outputsUnderRoot;
      try {
        const rRoot = await realOrAncestor(fs, p, root);
        if (image.dir && music.dir) {
          const [ri, rm] = [await realOrAncestor(fs, p, image.dir), await realOrAncestor(fs, p, music.dir)];
          modelsTogether = realWithin(p, ri, rRoot) && realWithin(p, rm, rRoot);
        }
        const songs = typeof songsDir === "function" ? songsDir() : undefined;
        const imageOut = typeof settings.imageOutDir === "string" && settings.imageOutDir ? settings.imageOutDir : p.join(root, NAMES_089.imageOut);
        if (typeof songs === "string" && songs) {
          const [ro, rs] = [await realOrAncestor(fs, p, imageOut), await realOrAncestor(fs, p, songs)];
          outputsUnderRoot = realWithin(p, ro, rRoot) && realWithin(p, rs, rRoot);
        }
      } catch {
        modelsTogether = undefined;
        outputsUnderRoot = undefined;
      }
      // 공개 move — 저널이 명시적 없음이고 다른 이동도 없을 때만 idle, 유효 기록이면 그 상태(scopedMove가 열거 밖을 failed로), 그 밖은 불명
      const move = jState === null ? (m === false ? Object.freeze({ state: "idle" }) : undefined) : Object.freeze({ state: jState });
      const out = {
        busy,
        root,
        modelsTogether,
        outputsUnderRoot,
        move,
        custom: c.custom,
        image: freezeDeep({ ...image }),
        music: freezeDeep({ ...music }),
        // N2 — 계획 미리보기(바쁘거나 선택이 확인 필요면 보류, 적용 0)
        plan: (target, opts = {}) => {
          if (busy) return Object.freeze({ ok: false, status: 409, reason: "busy" });
          if (!image.dir || !music.dir) return Object.freeze({ ok: false, status: 409, reason: "needs-check" });
          return planRootMove({ ...opts, target, current: { image: image.dir, music: music.dir }, custom: c.custom, names: { image: NAMES_089.image, music: NAMES_089.music }, p });
        },
        // N4 — 같은 사본 기준 patch 만들기만(바쁘면 409)
        pickPatch: (kind, dir) => (busy ? Object.freeze({ ok: false, why: "busy" }) : pickCustomPatch({ settings, kind, dir, p })),
        resetPatch: (kind) => (busy ? Object.freeze({ ok: false, why: "busy" }) : resetDefaultPatch({ settings, kind })),
      };
      return Object.freeze(out);
    } catch {
      return hold("unknown");
    }
  };
}
