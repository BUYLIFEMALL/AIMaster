// AIF-TIKTOK-CLOSED-ROUTE-CANDIDATE (2026-11-27, Claude-sns CC-SNS-01, Master msg_f2d2c54a0e1d).
// The two TikTok Next routes are registered but explicitly closed: no session or entitlement lookup, no driver,
// no DB, no keys, no environment read and no provider call. Only the fixed HTTP contract is checked here with
// Node Request objects. Next's own 405 for unexported methods is NOT exercised (no server is started).
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { register } from "node:module";

const SRC = new URL("../src/", import.meta.url).href;
const stub = (code) => "data:text/javascript," + encodeURIComponent(code);
// Any attempt to reach these would break the closed contract, so they throw.
const forbidden = (name) => stub(`throw new Error("closed TikTok route must not import ${name}");`);
const STUBS = {
  "server-only": stub("export {};"),
  "@/lib/access": forbidden("@/lib/access"),
  "@/lib/supabase/admin": forbidden("@/lib/supabase/admin"),
  "@/lib/supabase/server": forbidden("@/lib/supabase/server"),
};
register(stub(`
const SRC = ${JSON.stringify(SRC)}; const STUBS = ${JSON.stringify(STUBS)};
export async function resolve(s, c, n) {
  if (STUBS[s]) return { url: STUBS[s], shortCircuit: true };
  if (s.startsWith("@/")) return n(SRC + s.slice(2) + ".ts", c);
  try { return await n(s, c); } catch (e) { if (s.startsWith(".") && !/\\.[a-z]+$/.test(s)) return n(s + ".ts", c); throw e; }
}`));

const startModule = await import("../src/app/api/tiktok/start/route.ts");
const callbackModule = await import("../src/app/api/tiktok/callback/route.ts");
const ORIGIN = "https://ai-influencer.buylife.xyz";
const START = `${ORIGIN}/api/tiktok/start`;
const CALLBACK = `${ORIGIN}/api/tiktok/callback`;
const INVALID = `${ORIGIN}/?tiktok=invalid`;
const SECRET_LIKE = ["state", "code", "scopes", "error", "token", "secret", "client_key", "nonce", "evil.example"];

function closedHeaders(response) {
  assert.equal(response.headers.get("cache-control"), "no-store");
  assert.equal(response.headers.get("referrer-policy"), "no-referrer");
  assert.equal(response.headers.get("set-cookie"), null);
}

async function emptyBody(response) {
  assert.equal(await response.text(), "");
}

test("route modules export only their one method plus the dynamic/no-store markers", () => {
  assert.deepEqual(Object.keys(startModule).sort(), ["POST", "dynamic", "fetchCache"]);
  assert.deepEqual(Object.keys(callbackModule).sort(), ["GET", "dynamic", "fetchCache"]);
  for (const m of [startModule, callbackModule]) {
    assert.equal(m.dynamic, "force-dynamic");
    assert.equal(m.fetchCache, "force-no-store");
  }
});

test("start is closed: exact address and Origin still get 403, other addresses 404, other Origins 403", async () => {
  const cases = [
    [new Request(START, { method: "POST", headers: { Origin: ORIGIN } }), 403],
    [new Request(START, { method: "POST" }), 403],
    [new Request(START, { method: "POST", headers: { Origin: "https://evil.example" } }), 403],
    [new Request(START, { method: "POST", headers: { Origin: "http://ai-influencer.buylife.xyz" } }), 403],
    [new Request(`${START}?next=https://evil.example`, { method: "POST", headers: { Origin: ORIGIN } }), 404],
    [new Request("https://dev-ai-influencer.vercel.app/api/tiktok/start", { method: "POST", headers: { Origin: ORIGIN } }), 404],
  ];
  for (const [request, status] of cases) {
    const response = await startModule.POST(request);
    assert.equal(response.status, status, request.url);
    assert.equal(response.headers.get("location"), null);
    closedHeaders(response);
    await emptyBody(response);
  }
});

test("callback is closed: every request, including real-looking and hostile queries, gets 303 to the fixed invalid address", async () => {
  const urls = [
    CALLBACK,
    `${CALLBACK}?state=${"A".repeat(43)}&code=synthetic-code&scopes=user.info.basic,video.upload`,
    `${CALLBACK}?error=access_denied&state=${"B".repeat(43)}`,
    `${CALLBACK}?next=${encodeURIComponent("https://evil.example/")}&tiktok=connected`,
    "https://dev-ai-influencer.vercel.app/api/tiktok/callback?code=x",
  ];
  for (const url of urls) {
    const request = new Request(url, { headers: { Cookie: `__Host-aif-tiktok-first-link-${"c".repeat(64)}=${"N".repeat(43)}` } });
    const response = await callbackModule.GET(request);
    assert.equal(response.status, 303, url);
    assert.equal(response.headers.get("location"), INVALID);
    closedHeaders(response);
    await emptyBody(response);
    const serialized = JSON.stringify([...response.headers]);
    for (const word of SECRET_LIKE.filter((w) => w !== "error")) assert.ok(!serialized.includes(word === "code" ? "synthetic-code" : word === "state" ? "A".repeat(43) : word), `${word} leaked`);
  }
});

test("route sources stay closed: no access, DB, driver, env, key or provider references", () => {
  for (const file of ["../src/app/api/tiktok/start/route.ts", "../src/app/api/tiktok/callback/route.ts"]) {
    const source = readFileSync(new URL(file, import.meta.url), "utf8");
    for (const banned of ["process.env", "checkProgramAccess", "createAdminClient", "createClient", "createTikTokFirstLinkOAuthHttp",
      "firstLinkCommitTransport", "tokenKeys", "exchangeCode", "fetch(", "cookies(", "headers(", "tiktok.com", "tiktokapis"]) {
      assert.ok(!source.includes(banned), `${file} references ${banned}`);
    }
  }
});
