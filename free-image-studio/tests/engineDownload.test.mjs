import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { engineInstallerUrl, ENGINE_SITE } from "../src/lib/studio/engineDownload.ts";

test("최신 버전 정보에서 설치 파일 절대 주소를 만든다", () => {
  assert.equal(
    engineInstallerUrl({ version: "0.8.6", url: "/downloads/AI-Free-Music-Engine-Setup-0.8.6.exe" }),
    `${ENGINE_SITE}/downloads/AI-Free-Music-Engine-Setup-0.8.6.exe`,
  );
});

test("모양이 다르거나 다른 곳을 가리키면 null", () => {
  for (const m of [null, "x", {}, { version: "0.8.6" }, { version: "v0.8.6", url: "/downloads/a.exe" },
    { version: "0.8.6", url: "https://evil.example/a.exe" }, { version: "0.8.6", url: "/downloads/../a.exe" },
    { version: "0.8.6", url: "/downloads/a.zip" }, { version: "0.8.6", url: "//evil.example/downloads/a.exe" }]) {
    assert.equal(engineInstallerUrl(m), null, JSON.stringify(m));
  }
});

test("시작 화면 「엔진 받기」는 무료음악 /engine 대신 /api/engine-download로 간다", () => {
  const src = readFileSync(new URL("../src/components/studio/EngineScreen.tsx", import.meta.url), "utf8");
  assert.match(src, /href="\/api\/engine-download"/);
});
