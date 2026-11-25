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

export function createModelRootView({ readStatus, bootHeld, journalState, movingNow, fs, dataDir = "", localAppData = "", oldDirs, p = nodePath } = {}) {
  const ok = typeof readStatus === "function" && typeof bootHeld === "function" && typeof journalState === "function" && typeof movingNow === "function" && typeof oldDirs === "function" && !!fs;
  return async function view() {
    const hold = (why) => Object.freeze({ busy: true, hold: why });
    if (!ok) return hold("unwired");
    try {
      if (bootHeld() !== false) return hold("boot");
      // ── 한 번씩 캡처 ──
      const s = await readStatus();
      const j = await journalState();
      const m = movingNow();
      if (!isObj(s) || s.ok !== true || !isObj(s.value)) return hold("settings");
      const settings = freezeDeep(JSON.parse(JSON.stringify(s.value))); // 이후 판단은 이 사본만
      let busy;
      if (j === null || j === undefined) busy = false;
      else if (isObj(j) && typeof j.state === "string") busy = j.state !== "idle";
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
      const out = {
        busy,
        root,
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
