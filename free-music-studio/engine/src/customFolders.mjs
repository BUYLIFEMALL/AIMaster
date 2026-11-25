// 「따로 고른 폴더」 표시 custom 칸 — 저장·기본값 되돌리기(ENGINE-089-N4, 문서 13-1 「사용자별 위치」·N4). 미연결.
// 설정 저장소(persist.mjs createSettingsStore)의 update(fn)에 넘길 「바꿀 칸」만 만드는 순수 함수다 — 파일·폴더·저장소를 직접 부르지 않는다.
// 진행 중인 폴더 옮기기·채택 작업이 있을 때 바꾸지 않는 판단은 부르는 쪽(N5 게이트웨이)이 한다.
//
// 설정 모양: { imageDir?, modelsDir?, custom?: { image?: true, music?: true }, …(모르는 칸은 그대로) }
//   custom[kind] === true  → 그 종류는 회원이 따로 고른 폴더(루트 옮기기·planRootMove 단계에서 제외, N2 custom 입력)
//   설정 칸이 미기록이면 N1 선택 규칙(chooseModelDir)이 옛/새 기본을 고른다
import nodePath from "node:path";

export const CUSTOM_KINDS = Object.freeze(["image", "music"]); // 종류 목록은 이 한 곳 — 나중에 영상 등이 늘면 여기와 KEY만 추가
export const SETTING_KEY = Object.freeze({ image: "imageDir", music: "modelsDir" });
const isObj = (v) => !!v && typeof v === "object" && !Array.isArray(v);
// 윈도우 경로는 작업 위치(cwd)와 무관하게 볼륨이 입력 자체에 있어야 한다 — 루트가 드라이브 고정(X:\) 또는 완전한 UNC(\\서버\공유\)만.
// 루트만 「\」(드라이브 미지정)·드라이브 상대(X:abc)·불완전 UNC·장치 경로(\\?\ \\.\)는 거절(Master msg_dca09c9eed6b)
const WIN_DRIVE_ROOT = /^[A-Za-z]:\\$/;
const WIN_UNC_ROOT = /^\\\\[^\\?.][^\\]*\\[^\\]+\\$/;
const volumeFixed = (p, x) => p.sep !== "\\" || WIN_DRIVE_ROOT.test(p.parse(x).root) || WIN_UNC_ROOT.test(p.parse(x).root);
const okDir = (p, x) => typeof x === "string" && x.length > 0 && !/[\u0000-\u001f\u007f]/.test(x) && p.isAbsolute(x) && volumeFixed(p, x) && p.resolve(x) === x;

/**
 * 설정에서 custom 표시 읽기 — { ok: true, custom: { image: bool, music: bool } } | { ok: false, why: "custom-unknown" }
 * custom 칸이 없으면 둘 다 false. 객체가 아니거나, 아는 종류에 true가 아닌 값(false 제외)이 있으면 형식 불명 → 보류(고치지 않음).
 */
export function customOf(settings) {
  if (!isObj(settings)) return Object.freeze({ ok: false, why: "settings-unknown" });
  const c = settings.custom;
  if (c === undefined) return Object.freeze({ ok: true, custom: Object.freeze({ image: false, music: false }) });
  if (!isObj(c)) return Object.freeze({ ok: false, why: "custom-unknown" });
  const out = {};
  for (const k of CUSTOM_KINDS) {
    if (c[k] === undefined || c[k] === false) out[k] = false;
    else if (c[k] === true) out[k] = true;
    else return Object.freeze({ ok: false, why: "custom-unknown" });
  }
  return Object.freeze({ ok: true, custom: Object.freeze(out) });
}

/** 회원이 그 종류 폴더를 따로 고름 — 그 종류 설정 칸 = dir, custom[kind] = true. 다른 종류·모르는 칸은 건드리지 않는다 */
export function pickCustomPatch({ settings, kind, dir, p = nodePath } = {}) {
  if (!CUSTOM_KINDS.includes(kind)) return Object.freeze({ ok: false, why: "invalid-kind" });
  if (!okDir(p, dir)) return Object.freeze({ ok: false, why: "invalid-dir" });
  const cur = customOf(settings);
  if (!cur.ok) return Object.freeze({ ok: false, why: cur.why });
  const custom = { ...(isObj(settings.custom) ? settings.custom : {}), [kind]: true };
  return Object.freeze({ ok: true, patch: Object.freeze({ [SETTING_KEY[kind]]: dir, custom }) });
}

/**
 * 그 종류를 기본값으로 되돌림 — 설정 칸을 미기록으로(undefined는 JSON 저장 때 빠짐), custom[kind] 제거(남은 표시가 없으면 custom 칸도 미기록).
 * 파일은 옮기지 않는다: 이후 위치는 N1 선택 규칙이 옛/새 기본에서 고르고, 따로 고른 폴더에 남은 모델은 그대로 둔다.
 */
export function resetDefaultPatch({ settings, kind } = {}) {
  if (!CUSTOM_KINDS.includes(kind)) return Object.freeze({ ok: false, why: "invalid-kind" });
  const cur = customOf(settings);
  if (!cur.ok) return Object.freeze({ ok: false, why: cur.why });
  const rest = { ...(isObj(settings.custom) ? settings.custom : {}) };
  delete rest[kind];
  const left = Object.keys(rest).length > 0;
  return Object.freeze({ ok: true, patch: Object.freeze({ [SETTING_KEY[kind]]: undefined, custom: left ? rest : undefined }) });
}
