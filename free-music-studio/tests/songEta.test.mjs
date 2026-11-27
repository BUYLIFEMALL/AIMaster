import test from "node:test";
import assert from "node:assert/strict";
import { estimateSeconds, rateOf, recentRate, songEta } from "../src/lib/songEta.ts";

const T0 = Date.parse("2026-11-27T10:00:00Z");
const job = (sec, durationSec, o = {}) => ({
  kind: "text2music",
  status: "done",
  startedAt: new Date(T0).toISOString(),
  finishedAt: new Date(T0 + sec * 1000).toISOString(),
  track: { duration_sec: durationSec, device: "cuda" },
  ...o,
});

test("기록이 없으면 예전 계산 그대로 — CPU 곡 1초당 2.1초, 그래픽카드 「1분 안팎」", () => {
  assert.equal(songEta(30, "cpu"), "약 2분");
  assert.equal(songEta(180, "cpu"), "약 6분");
  assert.equal(songEta(30, "cuda"), "1분 안팎");
});

test("Admin 실사용 — 30초 곡이 168초 걸린 기록이 있으면 「약 3분」", () => {
  assert.equal(songEta(30, "cuda", [job(168, 30)]), "약 3분");
});

test("최근 5개 중앙값 — 첫 곡의 모델 받기(긴 값) 하나에 끌려가지 않음", () => {
  const jobs = [job(900, 30), job(60, 30), job(66, 30), job(54, 30), job(72, 30)];
  assert.equal(recentRate(jobs, "cuda"), 2.2);
  assert.equal(songEta(60, "cuda", jobs), "약 2분");
  // 30초 기록만 있으면 더 짧은 20초 곡도 그 기록 시간(중앙값 66초) — 고정 시간은 곡이 짧아도 그대로 든다(2026-11-27 Admin 실측)
  assert.equal(songEta(20, "cuda", jobs), "약 1분");
});

test("다른 장치·다른 엔진·실패·커버·이상한 시각은 빼고 계산", () => {
  const other = [
    job(30, 30, { track: { duration_sec: 30, device: "cpu" } }),
    job(30, 30, { engine: "yue2" }),
    job(30, 30, { status: "failed" }),
    job(30, 30, { kind: "cover" }),
    job(30, 30, { finishedAt: "not-a-date" }),
    job(30, 0),
  ];
  assert.equal(recentRate(other, "cuda"), null);
  assert.equal(songEta(30, "cuda", other), "1분 안팎");
  assert.equal(recentRate([...other, job(120, 30)], "cuda"), 4);
});

test("가장 최근 5개만 — 오래된 기록은 반영 안 함", () => {
  const old = Array.from({ length: 5 }, (_, i) =>
    job(300, 30, { startedAt: new Date(T0 - 86400000 - i).toISOString(), finishedAt: new Date(T0 - 86400000 + 300000 - i).toISOString() }),
  );
  const recent = Array.from({ length: 5 }, (_, i) => job(60, 30, { finishedAt: new Date(T0 + 60000 + i).toISOString() }));
  assert.equal(Math.round(recentRate([...old, ...recent], "cuda")), 2);
});

test("진행 중 항목(끝난 시각 없음)이 섞여도 최근 5개로 — Codex-test 경계 시험(옛 300초 5개 + 진행 중 + 최근 60초 5개)", () => {
  const old = Array.from({ length: 5 }, (_, i) =>
    job(300, 30, { startedAt: new Date(T0 - 86400000 - i).toISOString(), finishedAt: new Date(T0 - 86400000 + 300000 - i).toISOString() }),
  );
  const running = { kind: "text2music", status: "running", startedAt: new Date(T0).toISOString(), track: { duration_sec: 30, device: "cuda" } };
  const recent = Array.from({ length: 5 }, (_, i) => job(60, 30, { finishedAt: new Date(T0 + 60000 + i).toISOString() }));
  for (const jobs of [[...old, running, ...recent], [running, ...recent, ...old], [...recent, running, ...old]]) {
    assert.equal(Math.round(recentRate(jobs, "cuda")), 2);
    assert.equal(songEta(30, "cuda", jobs), "약 1분");
  }
});

test("고정 시간이 큰 실제 기록 — Admin v1.73 실측(msg_f0a949b883c2): 30초 곡 168초, 180초 곡 177~307초", () => {
  const at = (t, d, i) => job(t, d, { startedAt: new Date(T0 + i * 1e6).toISOString(), finishedAt: new Date(T0 + i * 1e6 + t * 1000).toISOString() });
  const admin = [at(188.335, 180, 1), at(176.735, 180, 2), at(191.98, 180, 3), at(307.24, 180, 4), at(167.909, 30, 5)];
  // 예전 계산(1초당 시간 중앙값 비례)은 30초 곡을 「1분 안쪽」으로 잡았다 — 비슷한 길이 기록을 쓰면 실제와 같다
  assert.equal(songEta(30, "cuda", admin), "약 3분");
  assert.equal(songEta(180, "cuda", admin), "약 3분");
  // 기록 사이·밖은 「고정 시간 + 1초당 시간」 직선 — 짧은 곡은 고정 시간 아래로 내려가지 않고, 긴 곡은 늘어난다
  const s60 = estimateSeconds(60, admin, "cuda");
  const s300 = estimateSeconds(300, admin, "cuda");
  assert.ok(s60 > 150 && s60 < 200, `60초 ${s60}`);
  assert.ok(s300 > estimateSeconds(180, admin, "cuda") && s300 < 400, `300초 ${s300}`);
});

test("한 길이 기록만 있을 때 — 더 짧은 곡은 그 기록 시간, 더 긴 곡은 비례", () => {
  const rec = [job(170, 30), job(165, 30)];
  assert.equal(Math.round(estimateSeconds(10, rec, "cuda")), 168);
  assert.equal(Math.round(estimateSeconds(120, rec, "cuda")), Math.round(((170 / 30 + 165 / 30) / 2) * 120));
});

test("rateOf — 시작 이전에 끝난 기록·0 이하 길이는 null", () => {
  assert.equal(rateOf(job(-5, 30)), null);
  assert.equal(rateOf(job(30, -1)), null);
  assert.equal(rateOf(job(30, 30)), 1);
});
