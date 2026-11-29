// 가짜 docker: child_process의 docker 호출을 기록하고 실제 실행 없이 바로 오류로 끝낸다(실제 Docker·DB 접속 0)
import { createRequire, syncBuiltinESMExports } from "node:module";
import { appendFileSync } from "node:fs";
const require = createRequire(import.meta.url);
const cp = require("node:child_process");
const LOG = process.env.MOCK_DOCKER_LOG;
for (const name of ["execFileSync", "spawnSync", "execFile", "spawn", "execSync", "exec"]) {
  const orig = cp[name];
  cp[name] = (cmd, ...rest) => {
    const line = `${name} ${String(cmd)} ${JSON.stringify(rest[0] ?? "")}`;
    if (/docker/i.test(String(cmd)) || /docker/i.test(line)) { appendFileSync(LOG, line + "\n"); throw new Error("MOCK_DOCKER_BLOCKED"); }
    return orig(cmd, ...rest);
  };
}
syncBuiltinESMExports();
