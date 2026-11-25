import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), "utf8");

test("문구 넣기 화면 연결 — 완료 카드 버튼, 편집 창, 글꼴 3개, 서버·AI 호출 없음", () => {
  const jobs = read("src/components/studio/JobsScreen.tsx");
  assert.match(jobs, /import \{ TextOverlayDialog \} from "\.\/TextOverlayDialog"/);
  // 버튼은 완성(done) 그림에만
  assert.match(jobs, /r\.phase === "done" && r\.jobId && \(\s*<button[\s\S]{0,200}overlayOpener\.current = e\.currentTarget;[\s\S]{0,400}✍️ 문구 넣기/);
  assert.match(jobs, /useDismiss<HTMLElement>\(!!overlayRow, \(\) => setOverlayRow\(null\)\)/);
  assert.match(jobs, /<TextOverlayDialog[\s\S]{0,200}load=\{overlayLoad\}[\s\S]{0,80}write=\{write\}/);

  const dialog = read("src/components/studio/TextOverlayDialog.tsx");
  assert.ok(!dialog.includes("fetch("), "편집 창은 서버를 부르지 않는다");
  assert.match(dialog, /role="dialog" aria-modal="true"/);
  assert.match(dialog, /document\.fonts\.load\(/);
  assert.match(dialog, /overlayFileName\(row, format\)/);
  assert.ok(dialog.includes("원본 그림은 바꾸지 않고 새 파일로 저장합니다"));

  const layout = read("src/app/layout.tsx");
  for (const f of ["gowun-dodum", "nanum-myeongjo", "nanum-pen-script"]) assert.ok(layout.includes(`@fontsource/${f}/400.css`), f);
  const pkg = JSON.parse(read("package.json"));
  for (const f of ["gowun-dodum", "nanum-myeongjo", "nanum-pen-script"]) assert.equal(pkg.dependencies[`@fontsource/${f}`], "5.3.0");
});
