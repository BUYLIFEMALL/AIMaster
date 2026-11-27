// 곡 만들기 예상 시간 — 그 PC에서 최근 실제로 걸린 시간으로(2026-11-27, Admin 실사용에서 「약 1분」 안내 vs 실제 2분 48초 발견).
// 같은 장치·같은 음악 엔진으로 끝난 「새 곡」 작업 최근 5개의 「곡 1초당 걸린 초」 중앙값을 쓴다(첫 곡의 모델 받기 같은 튀는 값에 덜 흔들림).
// 기록이 없으면 예전 고정 계산(2026-11-03 측정: CPU 30초 곡 약 90초, 3분 곡 약 371초 → 곡 1초당 약 2.1초)으로.

export type EtaJob = {
  kind?: string;
  status?: string;
  startedAt?: string;
  finishedAt?: string;
  engine?: string;
  track?: { duration_sec?: number; device?: string };
};

const SAMPLE = 5;
const CPU_RATE = 2.1; // 곡 1초당 걸린 초(CPU, 측정값)

/** 끝난 새 곡 작업에서 「곡 1초당 걸린 초」 — 시각·길이가 이상하면 null */
export function rateOf(j: EtaJob): number | null {
  if (j.status !== "done" || j.kind !== "text2music") return null;
  const dur = j.track?.duration_sec;
  const a = Date.parse(j.startedAt ?? "");
  const b = Date.parse(j.finishedAt ?? "");
  if (!Number.isFinite(dur) || !dur || dur <= 0 || !Number.isFinite(a) || !Number.isFinite(b) || b <= a) return null;
  const rate = (b - a) / 1000 / dur;
  return rate > 0 && rate < 1000 ? rate : null; // 하루를 넘는 등 말이 안 되는 값은 버림
}

function median(xs: number[]): number {
  const s = [...xs].sort((x, y) => x - y);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
}

/** 이 PC의 최근 기록으로 고른 「곡 1초당 걸린 초」 — 기록이 없으면 null */
export function recentRate(jobs: EtaJob[], device: string, engine: string = "acestep"): number | null {
  // 쓸 수 있는 기록(끝난 시각·요율이 올바른 것)을 먼저 고른 뒤 정렬한다 — 진행 중 항목(끝난 시각 없음)이 섞이면
  // 정렬 비교가 NaN이 되어 순서가 깨지고 오래된 기록이 뽑혔음(2026-11-27 Codex-test 경계 시험 msg_9205d9adde05)
  const rates = jobs
    .filter((j) => (j.track?.device ?? "") === device && (j.engine ?? "acestep") === engine)
    .map((j) => ({ rate: rateOf(j), at: Date.parse(j.finishedAt ?? "") }))
    .filter((x): x is { rate: number; at: number } => x.rate !== null && Number.isFinite(x.at))
    .sort((x, y) => y.at - x.at)
    .slice(0, SAMPLE)
    .map((x) => x.rate);
  return rates.length ? median(rates) : null;
}

/** 화면에 보일 예상 문구 — 「약 N분」(1분 미만은 「1분 안쪽」) */
export function songEta(durationSec: number, device: string, jobs: EtaJob[] = [], engine: string = "acestep"): string {
  const rate = recentRate(jobs, device, engine);
  if (rate === null) {
    if (device === "cpu") return `약 ${Math.max(2, Math.round((durationSec * CPU_RATE) / 60))}분`;
    return "1분 안팎";
  }
  const sec = rate * Math.max(1, durationSec);
  if (sec < 60) return "1분 안쪽";
  return `약 ${Math.round(sec / 60)}분`;
}
