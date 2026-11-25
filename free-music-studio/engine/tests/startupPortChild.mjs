// ENGINE-STARTUP-P5-PORT-FIXTURE — 자식 프로세스 fixture(startupPort.test.mjs 전용).
// 시험 전용 환경값(FMS_PORT_FIXTURE=1)이 없으면 아무것도 하지 않고 끝난다(node --test tests/로 잡혀도 무동작).
// 동작: stdin "go" → createStartupOwner.claim(127.0.0.1:<시험 포트>) →
//   성공: 시험 폴더에 합성 파일(owner-<pid>.json·log.txt 한 줄)·가짜 도구/kill 기록을 쓰고 "claimed" 보고, stdin "close"면 release 후 종료 0
//   실패: "claim-failed"(코드) 보고, 아무것도 쓰지 않고 종료 3
// 실제 운영 포트(47821)·데이터 폴더·음악 엔진·다른 프로세스는 건드리지 않는다.
import { appendFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { createStartupOwner } from "../src/startup.mjs";

if (process.env.FMS_PORT_FIXTURE !== "1") process.exit(0);

const port = Number(process.env.FMS_PORT_FIXTURE_PORT);
const dir = process.env.FMS_PORT_FIXTURE_DIR;
const say = (o) => process.stdout.write(`${JSON.stringify({ pid: process.pid, ...o })}\n`);
if (!Number.isInteger(port) || port <= 0 || port === 47821 || !dir) {
  say({ event: "bad-args" });
  process.exit(2);
}

const owner = createStartupOwner({ port, version: "fixture", getState: () => ({ stage: "fixture" }) });
let buf = "";
let started = false;
let ignoreClose = false;
process.stdin.setEncoding("utf8");
process.stdin.on("data", async (d) => {
  buf += d;
  let i;
  while ((i = buf.indexOf("\n")) >= 0) {
    const cmd = buf.slice(0, i).trim();
    buf = buf.slice(i + 1);
    if (cmd === "go" && !started) {
      started = true;
      try {
        await owner.claim();
      } catch (e) {
        say({ event: "claim-failed", code: e?.code ?? "error" });
        process.exit(3); // 패배 — 쓰기·로그·도구·kill 0
      }
      // 소유 뒤에만 합성 쓰기(실제 main.mjs에서 mkdir·library.init·도구 받기·로그 열기·남은 엔진 끄기에 해당)
      await writeFile(path.join(dir, `owner-${process.pid}.json`), JSON.stringify({ pid: process.pid, port }));
      await appendFile(path.join(dir, "log.txt"), `claimed ${process.pid}\n`);
      await appendFile(path.join(dir, "fake-effects.txt"), `tools ${process.pid}\nkill-stale ${process.pid}\n`);
      say({ event: "claimed" });
    } else if (cmd === "ignore-close") {
      ignoreClose = true; // 시험 전용: 정상 종료 요청을 무시하는 멈춘 자식 흉내(정리 시험의 강제 종료 경로)
      say({ event: "ignoring-close" });
    } else if (cmd === "close" && ignoreClose) {
      say({ event: "close-ignored" });
    } else if (cmd === "close") {
      await owner.release();
      say({ event: "released" });
      process.exit(0);
    }
  }
});
say({ event: "ready" });
// 부모가 사라져도 남지 않게 — stdin이 닫히면 정리 후 종료
process.stdin.on("end", async () => {
  if (ignoreClose) return; // 멈춘 자식 흉내 — 강제 종료만 받는다
  await owner.release().catch(() => {});
  process.exit(0);
});
