// 실행: node --test lib/localRendererLabel.test.ts
// MOV-GIF-HOST-LABEL — 화면의 「공식 최신 호스트」가 고정 글자(1.30) 대신 갱신 판정과 같은 version.json 값을 쓰는지
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, writeFileSync, mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import ts from "typescript";
import type { RendererStatus } from "./localRenderer.ts";

// localRenderer.ts의 클래스(생성자 매개변수 속성)는 Node 기본 타입 제거 모드가 못 읽어서, 저장소의 typescript로 변환해 불러온다(제품 코드 변경 없음).
const srcTs = readFileSync(new URL("./localRenderer.ts", import.meta.url), "utf8");
const js = ts.transpileModule(srcTs, { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } }).outputText;
const tmpFile = join(mkdtempSync(join(tmpdir(), "lr-label-")), "localRenderer.mjs");
writeFileSync(tmpFile, js);
const { checkRendererUpdate, fetchLatestRendererVersions, latestHostLabel } = await import(pathToFileURL(tmpFile).href);

const LATEST = { extension: "v1.36", host: "1.31", minExtension: "v1.00", minHost: "1.00" };
const ready = (ext: string, host: string): RendererStatus => ({ kind: "ready", extVersion: ext, hostVersion: host, os: "windows", ffmpegVersion: "9.0.2" });

function mockFetch(impl: () => Promise<unknown>) {
  const calls: string[] = [];
  const orig = globalThis.fetch;
  globalThis.fetch = (async (url: string) => {
    calls.push(String(url));
    return impl();
  }) as typeof fetch;
  return { calls, restore: () => { globalThis.fetch = orig; } };
}
const okJson = (body: unknown) => async () => ({ ok: true, json: async () => body });

test("표시 글자: 읽는 중·실패·정상·이상한 값", () => {
  assert.equal(latestHostLabel(undefined), "확인 중");
  assert.equal(latestHostLabel(null), "미확인");
  assert.equal(latestHostLabel(LATEST), "1.31");
  assert.equal(latestHostLabel({}), "미확인");
  assert.equal(latestHostLabel({ host: "" }), "미확인");
  assert.equal(latestHostLabel({ host: "abc" }), "미확인");
  assert.equal(latestHostLabel({ host: " 1.32 " }), "1.32");
});

test("현재판 설치: 이미 읽은 값을 쓰고 다시 읽지 않음, 갱신 없음", async () => {
  const m = mockFetch(() => { throw new Error("다시 읽으면 안 됨"); });
  try {
    const u = await checkRendererUpdate(ready("v1.36", "1.31"), LATEST);
    assert.deepEqual(u, { blocked: false });
    assert.equal(m.calls.length, 0);
  } finally { m.restore(); }
});

test("이전판 설치(확장 v1.35·호스트 1.30): 둘 다 새 판 알림, 설치판은 installed로 따로", async () => {
  const u = await checkRendererUpdate(ready("v1.35", "1.30"), LATEST);
  assert.deepEqual(u, { blocked: false, ext: { installed: "v1.35", latest: "v1.36" }, host: { installed: "1.30", latest: "1.31" } });
});

test("조회 실패(null 넘김): 판정 없음, 표시는 미확인", async () => {
  assert.equal(await checkRendererUpdate(ready("v1.35", "1.30"), null), null);
  assert.equal(latestHostLabel(null), "미확인");
});

test("fetchLatestRendererVersions: 정상·404·네트워크 오류·JSON 오류", async () => {
  let m = mockFetch(okJson(LATEST));
  try {
    assert.deepEqual(await fetchLatestRendererVersions(), LATEST);
    assert.deepEqual(m.calls, ["/downloads/local-renderer/version.json"]);
  } finally { m.restore(); }
  m = mockFetch(async () => ({ ok: false, json: async () => LATEST }));
  try { assert.equal(await fetchLatestRendererVersions(), null); } finally { m.restore(); }
  m = mockFetch(async () => { throw new TypeError("fetch failed"); });
  try { assert.equal(await fetchLatestRendererVersions(), null); } finally { m.restore(); }
  m = mockFetch(async () => ({ ok: true, json: async () => { throw new SyntaxError("bad json"); } }));
  try { assert.equal(await fetchLatestRendererVersions(), null); } finally { m.restore(); }
});

test("옛 호출(latest 생략)은 예전처럼 직접 한 번 읽음, 렌더러 없음은 읽지 않음", async () => {
  const m = mockFetch(okJson(LATEST));
  try {
    const u = await checkRendererUpdate(ready("v1.36", "1.30"));
    assert.deepEqual(u, { blocked: false, host: { installed: "1.30", latest: "1.31" } });
    assert.equal(await checkRendererUpdate({ kind: "none" }), null);
    assert.equal(m.calls.length, 1);
  } finally { m.restore(); }
});

test("화면 소스에 고정 호스트 글자가 남지 않음", () => {
  const src = readFileSync(new URL("../components/LocalRendererHub.tsx", import.meta.url), "utf8");
  assert.doesNotMatch(src, /Host 1\.\d\d|호스트 1\.\d\d/);
  assert.match(src, /latestHostLabel\(latest\)/);
});
