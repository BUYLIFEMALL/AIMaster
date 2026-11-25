// 엔진 설정 쓰기 단일화(ENGINE-STARTUP-SETTINGS-P2, 2026-11-25, Master msg_5a7dc4c51c66, 설계 15절 F5).
// engine-settings.json(tier·modelsDir·imageDir·gen·lastJob…)은 이 인스턴스 하나의 createSettingsStore로만 쓴다:
// 한 번에 하나씩(직렬), 모르는 칸 보존, 같은 폴더 임시 파일 → 교체. 옮기기 확정(commit)도 같은 store로.
// - read(): 화면·판단용 값. 파일 없음 = 빈 설정(기존 기본값). 손상·읽기 실패도 보기만은 빈 설정(기존 동작) — 쓰지는 않는다.
// - status(): { ok: true, value } | { ok: false, why } — 손상(corrupt-…)·읽기 실패(read-<코드>)면 ok=false.
// - save(patch): store.update — 손상이면 SettingsCorruptError, 읽기 실패면 그 오류. 빈 설정으로 덮지 않는다.
// - holdIfBroken(): 폴더 옮기기·정리·자동 그림 폴더 정리 전에 부른다. 설정을 믿을 수 없으면 사유를 돌려준다(보류).
import { createSettingsStore } from "./persist.mjs";

export const SETTINGS_HOLD_MESSAGE = "엔진 설정 파일(engine-settings.json)을 읽지 못해 바꾸지 않았습니다. 파일을 확인한 뒤 엔진을 다시 켜 주세요.";

/**
 * 기동 설정 한 번 판정(ENGINE-STARTUP-SETTINGS-P2-FRESH, Master msg_76a1df708b2c) — 순수 함수.
 * 연결 문을 잡고(listening) 설정과 상관없는 로컬 초기화를 마친 뒤 읽은 status() 한 번으로
 * 모델 폴더(heavyDir)·음질(profile)·그림 모델 폴더(imageDir)·자동 그림 폴더 정리 여부를 함께 정한다(서로 다른 시점 값 섞기 0).
 *   손상·읽기 실패(hold) → 기본 폴더·기본 음질·자동 정리 0(지금 자리), 파일 없음 → 기본값 + 자동 정리 허용.
 *   imageDir가 이미 있으면 그 폴더를 그대로(settleImageDir는 current가 있으면 옮기기·저장 0).
 * @param {{ ok: boolean, value?: object, why?: string }} status
 * @param {{ dataDir: string, options: Array<{ id: string, supported: boolean }>, defaultProfile: object }} ctx
 */
export function bootSettings(status, { dataDir, options = [], defaultProfile }) {
  const hold = status && status.ok === true ? "" : (status && typeof status.why === "string" && status.why) || "unknown";
  const v = !hold && status.value && typeof status.value === "object" && !Array.isArray(status.value) ? status.value : {};
  const str = (x) => (typeof x === "string" && x ? x : "");
  const modelsDir = str(v.modelsDir);
  const tier = str(v.tier);
  const saved = tier ? options.find((o) => o && o.id === tier && o.supported) : undefined;
  return Object.freeze({
    hold,
    modelsDir,
    heavyDir: modelsDir || dataDir,
    custom: !!modelsDir,
    tier,
    profile: saved ?? defaultProfile,
    imageDir: str(v.imageDir),
    settleImage: !hold,
  });
}

export function createEngineSettings({ file, fs, p, rand } = {}) {
  const store = createSettingsStore({ file, fs, ...(p ? { p } : {}), ...(rand ? { rand } : {}) });
  const status = async () => {
    try {
      const r = await store.read();
      if (r.corrupt) return { ok: false, why: `corrupt-${r.corrupt}` };
      return { ok: true, value: r.value };
    } catch (e) {
      return { ok: false, why: `read-${e?.code ?? "error"}` };
    }
  };
  return {
    store,
    status,
    async read() {
      const s = await status();
      return s.ok ? s.value : {};
    },
    save: (patch) => store.update(patch),
    commit: (args) => store.commit(args),
    async holdIfBroken() {
      const s = await status();
      return s.ok ? "" : s.why;
    },
  };
}
