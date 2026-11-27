// 곡 만들기 예상 시간 — 그 PC에서 최근 실제로 걸린 시간으로(2026-11-27, Admin 실사용에서 「약 1분」 안내 vs 실제 2분 48초 발견).
// 같은 장치·같은 음악 엔진으로 끝난 「새 곡」 작업의 최근 기록을 쓴다.
// 곡 길이와 상관없이 매번 드는 고정 시간(모델 불러오기 등)이 크다 — Admin 실측: 30초 곡 168·165초, 180초 곡 177~192초
// (msg_f0a949b883c2). 그래서 「곡 1초당 시간」 하나로 비례하면 짧은 곡을 크게 짧게 잡는다. 순서:
//   1) 길이가 비슷한(±25%) 기록이 있으면 그 기록(최근 5개)의 중앙값
//   2) 길이가 서로 다른 기록이 있으면 「고정 시간 + 1초당 시간」 직선(최소제곱)
//   3) 한 길이 기록만 있으면: 더 짧은 곡은 그 기록 시간(고정 시간이 대부분), 더 긴 곡은 1초당 시간 비례
// 기록이 없으면 예전 고정 계산(2026-11-03 측정: CPU 30초 곡 약 90초, 3분 곡 약 371초 → 곡 1초당 약 2.1초)으로.

export type EtaJob = {
  kind?: string;
  status?: string;
  startedAt?: string;
  finishedAt?: string;
  engine?: string;
  track?: { duration_sec?: number; device?: string };
};

const SAMPLE = 5; // 비슷한 길이 기록·1초당 시간 중앙값에 쓰는 개수
const FIT_SAMPLE = 10; // 직선 맞추기에 쓰는 최근 기록 개수
const NEAR = 0.25; // 「비슷한 길이」 범위
const CPU_RATE = 2.1; // 곡 1초당 걸린 초(CPU, 측정값)

type Run = { d: number; t: number; at: number };

/** 끝난 새 곡 작업에서 「곡 1초당 걸린 초」 — 시각·길이가 이상하면 null */
export function rateOf(j: EtaJob): number | null {
  const r = runOf(j);
  return r ? r.t / r.d : null;
}

function runOf(j: EtaJob): Run | null {
  if (j.status !== "done" || j.kind !== "text2music") return null;
  const d = j.track?.duration_sec;
  const a = Date.parse(j.startedAt ?? "");
  const b = Date.parse(j.finishedAt ?? "");
  if (typeof d !== "number" || !Number.isFinite(d) || d <= 0 || !Number.isFinite(a) || !Number.isFinite(b) || b <= a) return null;
  const t = (b - a) / 1000;
  return t / d < 1000 ? { d, t, at: b } : null; // 하루를 넘는 등 말이 안 되는 값은 버림
}

function median(xs: number[]): number {
  const s = [...xs].sort((x, y) => x - y);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
}

/** 이 PC·이 엔진의 쓸 수 있는 기록, 최근 순 — 끝난 시각·길이가 올바른 것만 먼저 골라 정렬한다
 *  (진행 중 항목이 섞이면 정렬 비교가 NaN이 되어 순서가 깨졌음 — 2026-11-27 Codex-test msg_9205d9adde05) */
function runsFor(jobs: EtaJob[], device: string, engine: string): Run[] {
  return jobs
    .filter((j) => (j.track?.device ?? "") === device && (j.engine ?? "acestep") === engine)
    .map(runOf)
    .filter((r): r is Run => r !== null)
    .sort((x, y) => y.at - x.at);
}

/** 이 PC의 최근 기록으로 고른 「곡 1초당 걸린 초」(최근 5개 중앙값) — 기록이 없으면 null */
export function recentRate(jobs: EtaJob[], device: string, engine: string = "acestep"): number | null {
  const rates = runsFor(jobs, device, engine)
    .slice(0, SAMPLE)
    .map((r) => r.t / r.d);
  return rates.length ? median(rates) : null;
}

/** 이 PC의 최근 기록으로 고른 예상 초 — 기록이 없으면 null */
export function estimateSeconds(durationSec: number, jobs: EtaJob[], device: string, engine: string = "acestep"): number | null {
  const target = Math.max(1, durationSec);
  const runs = runsFor(jobs, device, engine).slice(0, FIT_SAMPLE);
  if (!runs.length) return null;

  const near = runs.filter((r) => Math.abs(r.d - target) <= NEAR * target).slice(0, SAMPLE);
  if (near.length) return median(near.map((r) => (r.t * target) / r.d));

  const ds = runs.map((r) => r.d);
  const minD = Math.min(...ds);
  const maxD = Math.max(...ds);
  if (maxD >= minD * (1 + NEAR)) {
    // 고정 시간 + 1초당 시간 — 최소제곱. 음수가 나오면(기록이 들쭉날쭉) 한쪽을 0으로 두고 다시 잡는다
    const n = runs.length;
    const md = runs.reduce((s, r) => s + r.d, 0) / n;
    const mt = runs.reduce((s, r) => s + r.t, 0) / n;
    const cov = runs.reduce((s, r) => s + (r.d - md) * (r.t - mt), 0);
    const vd = runs.reduce((s, r) => s + (r.d - md) ** 2, 0);
    let b = cov / vd;
    let a = mt - b * md;
    if (b < 0) {
      b = 0;
      a = median(runs.map((r) => r.t));
    } else if (a < 0) {
      a = 0;
      b = median(runs.map((r) => r.t / r.d));
    }
    return a + b * target;
  }

  // 한 길이(±25%) 기록만 있음
  const recent = runs.slice(0, SAMPLE);
  if (target < minD) return median(recent.map((r) => r.t)); // 더 짧은 곡도 고정 시간은 그대로 든다
  return median(recent.map((r) => r.t / r.d)) * target;
}

/** 화면에 보일 예상 문구 — 「약 N분」(1분 미만은 「1분 안쪽」) */
export function songEta(durationSec: number, device: string, jobs: EtaJob[] = [], engine: string = "acestep"): string {
  const sec = estimateSeconds(durationSec, jobs, device, engine);
  if (sec === null) {
    if (device === "cpu") return `약 ${Math.max(2, Math.round((durationSec * CPU_RATE) / 60))}분`;
    return "1분 안팎";
  }
  if (sec < 60) return "1분 안쪽";
  return `약 ${Math.round(sec / 60)}분`;
}
