// 2026-12-06 Master msg_739d78b2a3a2: 기본 수집이 Agent API로 바뀐 뒤 화면 안내와 기존 저장 설정 호환을 확인한다.
const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const ts = require("typescript");

const src = path.resolve(__dirname, "..");
const appDir = (file) => (file.startsWith("threads-content-ops/") ? "app/" + file : file);
const cache = new Map();
function load(file) {
  if (cache.has(file)) return cache.get(file);
  const code = ts.transpileModule(fs.readFileSync(path.join(src, file), "utf8"), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, esModuleInterop: true },
  }).outputText;
  const mod = { exports: {} };
  new Function("require", "module", "exports", code)((name) => name.startsWith("@/") ? load(name.replace(/^@\/(?:threads-content-ops\/)?/, "") + ".ts") : require(name), mod, mod.exports);
  cache.set(file, mod.exports);
  return mod.exports;
}

test("default option is shown as the Agent API without claiming the same cost", () => {
  const { PERPLEXITY_MODE_INFO } = load("lib/perplexityModeInfo.ts");
  assert.equal(PERPLEXITY_MODE_INFO.sonar.label, "기본(Perplexity Agent API)");
  assert.doesNotMatch(PERPLEXITY_MODE_INFO.sonar.label, /Sonar Pro/);
  assert.doesNotMatch(PERPLEXITY_MODE_INFO.sonar.cost, /같은 방식|같은 요금|지금과 같/);
  const shared = load("lib/perplexityModels.ts").PERPLEXITY_MODE_INFO;
  assert.deepEqual(PERPLEXITY_MODE_INFO.search, shared.search);
  assert.deepEqual(PERPLEXITY_MODE_INFO.search_model, shared.search_model);
});

test("saved member settings stay compatible: stored mode id \"sonar\" and no setting both mean the default", () => {
  const { validatePerplexitySetting, PERPLEXITY_MODES } = load("lib/perplexityModels.ts");
  assert.ok(PERPLEXITY_MODES.includes("sonar"));
  assert.deepEqual(validatePerplexitySetting({ mode: "sonar" }), { ok: true, mode: "sonar" });
  assert.deepEqual(validatePerplexitySetting(null), { ok: true, mode: "sonar" });
  assert.deepEqual(validatePerplexitySetting({ mode: "search" }), { ok: true, mode: "search" });
});

test("screens read the default label from the app override, not the shared copy", () => {
  for (const file of ["threads-content-ops/ViralCollector.tsx", "threads-content-ops/PerplexityPreference.tsx"]) {
    const text = fs.readFileSync(path.join(src, appDir(file)), "utf8");
    assert.match(text, /import \{ PERPLEXITY_MODE_INFO \} from ["']@\/threads-content-ops\/lib\/perplexityModeInfo["']/, file);
  }
});
