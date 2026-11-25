// 기동 복구 판정(ENGINE-STARTUP-RECOVERY-P4, 2026-11-25, Master msg_ea8d8599ff3a, 설계 15-3의 4단계).
// 연결 문을 잡고(P1) 설정과 상관없는 초기화를 마친 뒤, 모델 경로를 쓰는 일(그림 폴더 정리·음악 시작·대기열·폴더 옮기기·지우기·음질)보다
// 먼저 주입된 복구 실행기(createRecoveryDispatcher)를 한 번 돌려 결과를 기다린다.
//   - 주입 없음(지금 운영) → 열림(기존 기동 그대로).
//   - 결과가 정확히 { state: "idle", settled: true }(평범한 값)일 때만 열림 → 그 뒤 최신 설정을 다시 읽어 적용한다(main).
//   - recovering·failed(needs-check)·busy·모양 불명·읽을 때 계산되는 값·예외 → 보류. 회원에게는 경로·예외 원문 없는 고정 문구만.
// 실제 복구 어댑터·환경 스위치는 여기서 연결하지 않는다(P5/P6).

export const BOOT_HOLD_STAGE = "폴더 상태 확인 필요";
export const BOOT_HOLD_MESSAGE = "모델 폴더를 옮기던 작업이 끝나지 않아 폴더 상태를 확인해야 합니다. 확인이 끝날 때까지 모델을 쓰는 작업은 멈춰 둡니다.";

const SAFE_DETAIL = /^[a-z][a-z0-9-]{0,39}$/;
const gate = (open, detail, injected = true) => Object.freeze({ open, detail, injected });

/** 평범한 값(data 속성)만 한 번 읽는다 — getter·Proxy 예외면 undefined */
function dataOf(obj, key) {
  try {
    const d = Object.getOwnPropertyDescriptor(obj, key);
    return d && Object.hasOwn(d, "value") ? d.value : undefined;
  } catch {
    return undefined;
  }
}

/**
 * 결과 판정(순수) — 열림은 정확히 state "idle" + settled true만.
 * @returns {{ open: boolean, detail: string, injected: true }}
 */
export function classifyBootRecovery(r) {
  if (!r || typeof r !== "object" || Array.isArray(r)) return gate(false, "recovery-unknown");
  const state = dataOf(r, "state");
  const settled = dataOf(r, "settled");
  if (state === "idle" && settled === true) return gate(true, "settled");
  if (state === "idle") return gate(false, "not-settled");
  if (state === "recovering" || state === "busy") return gate(false, state);
  if (state === "failed") {
    const d = dataOf(r, "detail");
    return gate(false, typeof d === "string" && SAFE_DETAIL.test(d) ? d : "failed");
  }
  return gate(false, "recovery-unknown");
}

/**
 * 기동 복구 한 번 — recovery는 { run(): Promise<결과> }(createRecoveryDispatcher). 없으면 기존 기동.
 * @returns {Promise<{ open: boolean, detail: string, injected: boolean }>}
 */
export async function runBootRecovery({ recovery } = {}) {
  if (recovery === undefined || recovery === null) return gate(true, "not-injected", false);
  let run;
  try {
    run = recovery.run;
  } catch {
    return gate(false, "recovery-invalid");
  }
  if (typeof run !== "function") return gate(false, "recovery-invalid");
  let r;
  try {
    r = await run.call(recovery);
  } catch {
    return gate(false, "recovery-error"); // 예외 원문은 내보내지 않는다
  }
  return classifyBootRecovery(r);
}
