import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { register } from "node:module";
import test from "node:test";

register("data:text/javascript," + encodeURIComponent(
  'export function resolve(s, c, next) { if (s === "server-only") return { url: "data:text/javascript,export {}", shortCircuit: true }; if ((c.parentURL ?? "").includes("/lib/tiktok/") && ["./config", "./oauth", "./connectionStore"].includes(s)) return next(s + ".ts", c); return next(s, c); }',
));

const { createTikTokOAuthFlow } = await import("../src/lib/tiktok/flow.ts");
const { TIKTOK_CALLBACK_URI, TIKTOK_SANDBOX_ORIGIN, TIKTOK_AUTHORIZE_URL } = await import("../src/lib/tiktok/config.ts");

const memberId = "11111111-1111-4111-8111-111111111111";
const otherMember = "22222222-2222-4222-8222-222222222222";
const grants = "user.info.basic,video.upload";
const authorizationCode = "synthetic-authorization-code";
const app = { keyGeneration: 3, clientKey: "synthetic-public-identifier", clientSecret: "synthetic-private-client-secret" };
const otherApp = { keyGeneration: 3, clientKey: "other-synthetic-identifier", clientSecret: "other-synthetic-secret" };
const guardHeaders = { "Cache-Control": "no-store", "Referrer-Policy": "no-referrer" };
const ok = { ok: true };
const failed = { ok: false, reason: "rejected" };
const unconfirmed = { ok: false, reason: "unconfirmed" };
const rpc = (data, status = 200) => ({ data, status, error: null });
const privateFault = new Error("synthetic-private-transport-failure");
const hash = (value) => createHash("sha256").update(value).digest("hex");

function sealed(input) {
  const { memberId, mode, keyGeneration, accountId, expectedRevision } = input;
  return { kind: "confirmed", memberId, mode, keyGeneration, accountId, expectedRevision,
    accessBox: "fixture-box:v1:access", refreshBox: "fixture-box:v1:refresh", scopes: grants.split(","),
    accessExpiresAtMs: 1_795_637_400_000, refreshExpiresAtMs: 1_795_638_000_000 };
}

function fixture() {
  const env = { AIF_TIKTOK_MODE: "sandbox", AIF_TIKTOK_TEST_MEMBER_IDS: memberId + "," + otherMember };
  const control = {
    env, access: { allowed: true, memberId }, at: 1_795_636_800_000,
    apps: new Map([[memberId, { ...app }], [otherMember, { ...otherApp }]]),
    rows: new Map(), proofs: new Map(), events: [], delivered: [], exchanged: [], expired: [], saves: [],
    target: { accountId: "fixture-account-test", expectedRevision: 0 },
  };
  function consume(record) {
    control.beforeConsume?.();
    const row = control.rows.get(record.stateHash);
    if (!row || row.memberId !== record.memberId || row.mode !== record.mode ||
        row.keyGeneration !== control.apps.get(record.memberId)?.keyGeneration || row.keyGeneration !== record.keyGeneration ||
        row.browserNonceHash !== record.browserNonceHash || row.expiresAt !== record.expiresAt ||
        row.callbackUri !== record.callbackUri || row.consumedAt !== null || row.expiresAt <= control.at) return false;
    row.consumedAt = control.at;
    return true;
  }
  const transport = { kind: "postgrest", call: async (name, args) => {
    control.events.push(name);
    if (args.p_account_id !== control.target?.accountId || args.p_expected_revision !== control.target.expectedRevision ||
        control.apps.get(args.p_user_id)?.keyGeneration !== args.p_app_generation) return rpc(false);
    if (name === "consume_with_receipt") {
      if (!consume({ memberId: args.p_user_id, mode: args.p_environment, keyGeneration: args.p_app_generation,
        stateHash: args.p_state_hash, browserNonceHash: args.p_browser_nonce_hash, callbackUri: args.p_callback_uri,
        expiresAt: args.p_expected_expiry_ms })) return rpc(false);
      control.proofs.set(args.p_state_hash, args.p_receipt_hash);
      return control.receiptAck ? control.receiptAck() : rpc(true);
    }
    if (control.proofs.get(args.p_state_hash) !== hash(args.p_receipt)) return rpc(false);
    control.proofs.delete(args.p_state_hash);
    control.saves.push(args);
    return control.saveAck ? control.saveAck() : rpc(true);
  } };
  let nextEntropy = 0;
  const flow = createTikTokOAuthFlow({
    env, now: () => control.at, entropy: (size) => Buffer.alloc(size, ++nextEntropy),
    checkAccess: async () => {
      control.events.push("access");
      if (control.access instanceof Error) throw control.access;
      return control.access;
    },
    storesForMember: (scope) => {
      control.events.push("stores");
      assert.equal(scope.mode, "sandbox");
      return {
        credentials: { loadAppPair: async (expected) => {
          control.events.push(expected === undefined ? "app:current" : "app:pinned");
          const active = control.apps.get(scope.memberId);
          return active && (expected === undefined || expected === active.keyGeneration) ? active : null;
        } },
        state: {
          issueState: async (record) => {
            control.events.push("issue");
            assert.ok(record.memberId === scope.memberId && record.mode === scope.mode && record.callbackUri === TIKTOK_CALLBACK_URI);
            if (record.keyGeneration !== control.apps.get(scope.memberId)?.keyGeneration) return failed;
            for (const [digest, row] of control.rows) {
              if (row.memberId === scope.memberId && row.consumedAt === null) control.rows.delete(digest);
            }
            control.rows.set(record.stateHash, { ...record });
            return control.issueAck ? control.issueAck() : ok;
          },
          loadState: async (lookup) => {
            control.events.push("load");
            assert.ok(lookup.memberId === scope.memberId && lookup.mode === scope.mode);
            const row = control.rows.get(lookup.stateHash);
            const snapshot = row?.memberId === scope.memberId ? { ...row } : null;
            if (control.afterLoad) await control.afterLoad();
            return snapshot;
          },
          consumeState: async (record) => {
            control.events.push("consume");
            if (!consume(record)) return failed;
            return control.ordinaryAck ? control.ordinaryAck() : ok;
          },
        },
      };
    },
    deliverStart: async (delivery) => {
      control.events.push("deliver");
      control.delivered.push(delivery);
      await control.deliveryEffect?.();
    },
    expireConsumedCookie: (name) => { control.events.push("expire"); control.expired.push(name); },
    loadConnectionContext: async (scope) => {
      control.events.push("context");
      assert.deepEqual(Object.keys(scope).sort(), ["keyGeneration", "memberId", "mode"]);
      const context = control.target ? { ...scope, ...control.target, transport } : null;
      return control.contextResult ? control.contextResult(context) : context;
    },
    exchangeCode: async (input) => {
      control.events.push("exchange");
      control.exchanged.push(input);
      return control.exchangeResult ? control.exchangeResult(input) : sealed(input);
    },
  });
  return { flow, control };
}

function deferred() {
  let resolve;
  const promise = new Promise((finish) => { resolve = finish; });
  return { promise, resolve };
}

async function started({ flow, control }) {
  assert.deepEqual(await flow.start(TIKTOK_SANDBOX_ORIGIN), { kind: "started" });
  return control.delivered.at(-1);
}

function callbackUrl(delivery, params = { code: authorizationCode, scopes: grants }) {
  const state = new URL(delivery.location).searchParams.get("state");
  return TIKTOK_CALLBACK_URI + "?" + new URLSearchParams({ state, ...params }).toString();
}

const readCookie = (delivery) => (name) => name === delivery.cookie.name ? [delivery.cookie.value] : [];

function assertCallback(result, kind) {
  assert.ok(result?.kind === kind, "Unexpected public callback state");
  assert.deepEqual(Object.keys(result).sort(), ["headers", "kind", "returnPath"]);
  assert.equal(result.returnPath, "/");
  assert.deepEqual(result.headers, guardHeaders);
}

test("wrong origin, unverified session, missing entitlement and disabled sandbox stop before credentials or state", async () => {
  const { flow, control } = fixture();
  for (const origin of [null, "https://example.test", TIKTOK_SANDBOX_ORIGIN + "/", TIKTOK_SANDBOX_ORIGIN + ":443"]) {
    assert.deepEqual(await flow.start(origin), { kind: "failed" });
  }
  assert.deepEqual(control.events, []);
  for (const access of [null, { allowed: false, memberId }, { allowed: "true", memberId },
    { allowed: true, memberId: "malformed" }, privateFault]) {
    control.access = access;
    assert.deepEqual(await flow.start(TIKTOK_SANDBOX_ORIGIN), { kind: "failed" });
  }
  control.access = { allowed: true, memberId };
  control.env.AIF_TIKTOK_MODE = "production";
  assert.deepEqual(await flow.start(TIKTOK_SANDBOX_ORIGIN), { kind: "failed" });
  control.env.AIF_TIKTOK_MODE = "sandbox";
  control.env.AIF_TIKTOK_TEST_MEMBER_IDS = otherMember;
  assert.deepEqual(await flow.start(TIKTOK_SANDBOX_ORIGIN), { kind: "failed" });
  assert.ok(control.events.length === 7 && control.events.every((event) => event === "access"));
  assert.equal(control.delivered.length, 0);
});

test("no usable owned pair means no issue, redirect or cookie", async () => {
  for (const pair of [undefined, { ...app, keyGeneration: 0 }, { ...app, clientKey: "" }, { ...app, clientSecret: "" }]) {
    const { flow, control } = fixture();
    control.apps.set(memberId, pair);
    assert.deepEqual(await flow.start(TIKTOK_SANDBOX_ORIGIN), { kind: "failed" });
    assert.deepEqual(control.events, ["access", "stores", "app:current"]);
    assert.equal(control.delivered.length, 0);
  }
});

test("only a confirmed issue delivers the fixed authorize redirect and a host-only timed nonce cookie", async () => {
  const setup = fixture();
  const { flow, control } = setup;
  const pending = deferred();
  const observed = deferred();
  control.issueAck = () => { observed.resolve(); return pending.promise; };
  const start = flow.start(TIKTOK_SANDBOX_ORIGIN);
  await observed.promise;
  assert.deepEqual(control.events, ["access", "stores", "app:current", "issue"]);
  assert.equal(control.delivered.length, 0);
  control.at += 20_000;
  pending.resolve(ok);
  assert.deepEqual(await start, { kind: "started" });
  assert.deepEqual(control.events, ["access", "stores", "app:current", "issue", "app:pinned", "deliver"]);

  const { location, headers, cookie } = control.delivered[0];
  const destination = new URL(location);
  const fixed = new URL(TIKTOK_AUTHORIZE_URL);
  assert.ok(destination.origin === fixed.origin && destination.pathname === fixed.pathname && destination.hash === "");
  assert.deepEqual([...destination.searchParams.keys()].sort(), ["client_key", "redirect_uri", "response_type", "scope", "state"]);
  assert.ok(destination.searchParams.get("client_key") === app.clientKey);
  assert.equal(destination.searchParams.get("redirect_uri"), TIKTOK_CALLBACK_URI);
  assert.equal(destination.searchParams.get("response_type"), "code");
  assert.equal(destination.searchParams.get("scope"), grants);
  const state = destination.searchParams.get("state");
  const stateHash = hash(state);
  const record = control.rows.get(stateHash);
  assert.ok(cookie.name === "__Host-aif-tiktok-" + stateHash);
  assert.ok(Object.hasOwn(cookie, "domain") === false);
  assert.deepEqual({ path: cookie.path, secure: cookie.secure, httpOnly: cookie.httpOnly, sameSite: cookie.sameSite, maxAge: cookie.maxAge },
    { path: "/", secure: true, httpOnly: true, sameSite: "lax", maxAge: 580 });
  assert.deepEqual(headers, guardHeaders);
  assert.ok(cookie.value !== state && hash(cookie.value) === record.browserNonceHash);
  assert.ok(!location.includes(app.clientSecret) && !location.includes(cookie.value));
  assert.ok(record.expiresAt === control.at + 580_000);
});

test("a lost or contradictory issue acknowledgement is never inferred from a stored coordinate", async () => {
  for (const response of [failed, unconfirmed, undefined, true, { ok: true, reason: "unconfirmed" }, Object.create(ok), privateFault]) {
    const { flow, control } = fixture();
    control.issueAck = () => {
      if (response instanceof Error) throw response;
      return response;
    };
    assert.deepEqual(await flow.start(TIKTOK_SANDBOX_ORIGIN), { kind: "failed" });
    assert.equal(control.rows.size, 1, "Mock has a stored pending record");
    assert.deepEqual(control.events, ["access", "stores", "app:current", "issue"]);
    assert.equal(control.delivered.length, 0);
  }
});

test("clock expiry, generation rotation or switch disable during issue prevents delivery", async () => {
  for (const effect of [
    (control) => { control.at += 600_000; },
    (control) => { control.apps.set(memberId, { ...app, keyGeneration: 4 }); },
    (control) => { control.env.AIF_TIKTOK_MODE = "off"; },
  ]) {
    const { flow, control } = fixture();
    control.issueAck = () => { effect(control); return ok; };
    assert.deepEqual(await flow.start(TIKTOK_SANDBOX_ORIGIN), { kind: "failed" });
    assert.equal(control.delivered.length, 0);
    assert.equal(control.events.filter((event) => event === "issue").length, 1);
    assert.ok(!control.events.includes("load"));
  }
});

test("an uncertain redirect delivery never reissues or delivers the challenge a second time", async () => {
  const { flow, control } = fixture();
  control.deliveryEffect = () => { throw privateFault; };
  assert.deepEqual(await flow.start(TIKTOK_SANDBOX_ORIGIN), { kind: "failed" });
  assert.deepEqual(control.events, ["access", "stores", "app:current", "issue", "app:pinned", "deliver"]);
  assert.equal(control.delivered.length, 1);
});

test("two tabs retain distinct cookies, reject substitution and use only the most recent pending state", async () => {
  const setup = fixture();
  const { flow, control } = setup;
  const older = await started(setup);
  const newer = await started(setup);
  assert.ok(older.cookie.name !== newer.cookie.name && older.cookie.value !== newer.cookie.value);
  const byName = new Map([[older.cookie.name, older.cookie.value], [newer.cookie.name, newer.cookie.value]]);
  const cookieNames = [];
  const browser = (name) => { cookieNames.push(name); return byName.has(name) ? [byName.get(name)] : []; };

  assertCallback(await flow.callback(callbackUrl(older), browser), "invalid");
  assertCallback(await flow.callback(callbackUrl(newer), () => [older.cookie.value]), "invalid");
  assert.equal(control.exchanged.length, 0);
  assertCallback(await flow.callback(callbackUrl(newer), browser), "exchanged");
  assert.ok(cookieNames[0] === older.cookie.name && cookieNames[1] === newer.cookie.name);
  assert.equal(control.exchanged.length, 1);
});

test("callback rejects foreign session, missing permission, wrong URL, missing or ambiguous cookie and expiry", async () => {
  const setup = fixture();
  const { flow, control } = setup;
  const delivery = await started(setup);
  const url = callbackUrl(delivery);
  const browser = readCookie(delivery);
  control.events.length = 0;
  for (const malformed of [
    url.replace(TIKTOK_CALLBACK_URI, "https://example.test/api/tiktok/callback"),
    url.replace(TIKTOK_CALLBACK_URI, TIKTOK_CALLBACK_URI + "/"),
    url + "#fragment", url + "&state=second", url.replace(/state=[^&]+/, "state=short"),
  ]) assertCallback(await flow.callback(malformed, browser), "invalid");
  assert.deepEqual(control.events, []);
  for (const access of [null, { allowed: false }, { allowed: true, memberId: otherMember }]) {
    control.access = access;
    assertCallback(await flow.callback(url, browser), "invalid");
  }
  control.access = { allowed: true, memberId };
  for (const cookies of [[], [delivery.cookie.value, delivery.cookie.value], ["not-a-nonce"], null]) {
    assertCallback(await flow.callback(url, () => cookies), "invalid");
  }
  control.at += 600_000;
  assertCallback(await flow.callback(url, browser), "invalid");
  assert.ok(!control.events.includes("consume"));
  assert.equal(control.exchanged.length, 0);
});

test("callback consumes a matched denied or under-scoped request and returns a fixed safe result", async () => {
  for (const [params, kind] of [
    [{ error: "synthetic-provider-denial", error_description: "synthetic-private-description" }, "denied"],
    [{ code: authorizationCode, scopes: "video.upload" }, "scope_rejected"],
    [{ code: authorizationCode, scopes: grants + ",video.publish" }, "scope_rejected"],
  ]) {
    const setup = fixture();
    const { flow, control } = setup;
    const delivery = await started(setup);
    control.events.length = 0;
    assertCallback(await flow.callback(callbackUrl(delivery, params), readCookie(delivery)), kind);
    assert.deepEqual(control.events, ["access", "stores", "app:current", "load", "consume", "expire"]);
    assert.equal(control.exchanged.length, 0);
    assert.equal(control.saves.length, 0);
    assert.ok([...control.rows.values()][0].consumedAt !== null);
  }
});

test("only a confirmed consume reaches exactly one same-generation exchange", async () => {
  const setup = fixture();
  const { flow, control } = setup;
  const delivery = await started(setup);
  control.events.length = 0;
  const pending = deferred();
  const observed = deferred();
  control.receiptAck = () => { observed.resolve(); return pending.promise; };
  const url = callbackUrl(delivery, { code: authorizationCode, returnTo: "https://example.test/fake" });
  const callback = flow.callback(url, readCookie(delivery));
  await observed.promise;
  assert.deepEqual(control.events, ["access", "stores", "app:current", "load", "context", "consume_with_receipt"]);
  assert.equal(control.exchanged.length, 0);
  assert.equal(control.expired.length, 0);
  pending.resolve(rpc(true));
  assertCallback(await callback, "exchanged");
  assert.deepEqual(control.events, ["access", "stores", "app:current", "load", "context", "consume_with_receipt", "expire",
    "access", "app:pinned", "context", "exchange", "access", "app:pinned", "context", "save_connection"]);
  assert.ok(control.expired.length === 1 && control.expired[0] === delivery.cookie.name);
  const input = control.exchanged[0];
  assert.ok(input?.code === authorizationCode && input.clientKey === app.clientKey && input.clientSecret === app.clientSecret);
  assert.ok(input?.memberId === memberId && input.mode === "sandbox" && input.keyGeneration === app.keyGeneration);
  assert.equal(input.redirectUri, TIKTOK_CALLBACK_URI);
  assertCallback(await flow.callback(url, readCookie(delivery)), "invalid");
  assert.equal(control.exchanged.length, 1);
});

test("a lost, malformed or negative consume response cannot recover or exchange", async () => {
  for (const response of [rpc(false), rpc(true, 202), rpc(null, 204), undefined, { ok: true }, Object.create(rpc(true)), privateFault]) {
    const setup = fixture();
    const { flow, control } = setup;
    const delivery = await started(setup);
    control.events.length = 0;
    control.receiptAck = () => {
      if (response instanceof Error) throw response;
      return response;
    };
    const url = callbackUrl(delivery);
    assertCallback(await flow.callback(url, readCookie(delivery)), "failed");
    assert.deepEqual(control.events, ["access", "stores", "app:current", "load", "context", "consume_with_receipt"]);
    assert.ok([...control.rows.values()][0].consumedAt !== null, "Mock consumed row is visible for the replay check");
    assertCallback(await flow.callback(url, readCookie(delivery)), "invalid");
    assert.equal(control.exchanged.length, 0);
  }
});

test("missing, mismatched or uncertain connection context cannot fall back to ordinary consumption", async () => {
  for (const resolve of [() => null, (current) => ({ ...current, memberId: otherMember }),
    (current) => ({ ...current, keyGeneration: 4 }), (current) => ({ ...current, accountId: "invalid" }),
    (current) => ({ ...current, expectedRevision: -1 }), (current) => ({ ...current, transport: null }),
    () => { throw privateFault; }]) {
    const setup = fixture();
    const { flow, control } = setup;
    const delivery = await started(setup);
    control.contextResult = resolve;
    assertCallback(await flow.callback(callbackUrl(delivery, {
      code: authorizationCode, accountId: "fixture-account-untrusted", expectedRevision: "99",
    }), readCookie(delivery)), "failed");
    assert.ok(!control.events.some((name) => ["consume", "consume_with_receipt", "exchange", "save_connection", "expire"].includes(name)));
  }
});

test("entitlement, target, revision and pinned transport are rechecked after consume and again before save", async () => {
  for (const stage of ["before-exchange", "before-save"]) {
    for (const change of [
      (control) => { control.access = { allowed: false }; },
      (control) => { control.target.accountId = "fixture-account-changed"; },
      (control) => { control.target.expectedRevision += 1; },
      (control) => { control.target = null; },
      (control) => { control.contextResult = (current) => ({ ...current, transport: { ...current.transport, call: async () => rpc(true) } }); },
    ]) {
      const setup = fixture();
      const { flow, control } = setup;
      const delivery = await started(setup);
      if (stage === "before-exchange") control.receiptAck = () => { change(control); return rpc(true); };
      else control.exchangeResult = (input) => { change(control); return sealed(input); };
      assertCallback(await flow.callback(callbackUrl(delivery), readCookie(delivery)), "failed");
      assert.equal(control.exchanged.length, stage === "before-exchange" ? 0 : 1);
      assert.equal(control.saves.length, 0);
      assert.equal(control.events.filter((name) => name === "consume_with_receipt").length, 1);
      assert.ok(!control.events.includes("consume"));
      assert.ok(control.expired.length === 1 && control.expired[0] === delivery.cookie.name);
    }
  }
});

test("only a confirmed save gives success while a confirmed receipt already identifies the expired tab", { timeout: 2000 }, async () => {
  for (const response of [rpc(true), rpc(true, 202), rpc(null, 204), rpc(false), undefined, privateFault]) {
    const setup = fixture();
    const { flow, control } = setup;
    const delivery = await started(setup);
    const entered = deferred();
    const pending = deferred();
    control.saveAck = async () => {
      entered.resolve();
      await pending.promise;
      if (response instanceof Error) throw response;
      return response;
    };
    let finished = false;
    const callback = flow.callback(callbackUrl(delivery), readCookie(delivery));
    callback.then(() => { finished = true; });
    await entered.promise;
    assert.equal(finished, false);
    assert.ok(control.expired.length === 1 && control.expired[0] === delivery.cookie.name);
    pending.resolve();
    assertCallback(await callback, response?.data === true && response?.status === 200 ? "exchanged" : "failed");
    assertCallback(await flow.callback(callbackUrl(delivery), readCookie(delivery)), "invalid");
    assert.equal(control.exchanged.length, 1);
    assert.equal(control.saves.length, 1);
    assert.equal(control.expired.length, 1);
    assert.ok(!control.events.includes("consume"));
  }
});

test("parallel callbacks can see one pending row but only the consuming request exchanges", { timeout: 2000 }, async () => {
  const setup = fixture();
  const { flow, control } = setup;
  const delivery = await started(setup);
  control.events.length = 0;
  const waiting = deferred();
  const observed = deferred();
  const bothRead = deferred();
  let reads = 0;
  control.afterLoad = () => {
    reads += 1;
    if (reads === 2) bothRead.resolve();
    return bothRead.promise;
  };
  control.receiptAck = () => { observed.resolve(); return waiting.promise; };
  const submit = () => flow.callback(callbackUrl(delivery), readCookie(delivery));
  const first = submit();
  const second = submit();
  await observed.promise;
  // Keep the first acknowledgement pending until the other callback stops.
  await Promise.race([first, second]);
  assert.equal(control.exchanged.length, 0);
  waiting.resolve(rpc(true));
  const results = await Promise.all([first, second]);
  assert.deepEqual(results.map(({ kind }) => kind).sort(), ["exchanged", "failed"]);
  assert.equal(control.exchanged.length, 1);
  assert.equal(control.events.filter((event) => event === "consume_with_receipt").length, 2);
  assert.equal(control.events.filter((event) => event === "consume").length, 0);
  assert.equal(control.saves.length, 1);
});

test("a rotation before consumption, after consumption, or during exchange fails closed", async () => {
  const rotate = (control) => { control.apps.set(memberId, { ...app, keyGeneration: 4 }); };
  for (const stage of ["before-consume", "after-consume", "during-exchange", "same-generation-mismatch"]) {
    const setup = fixture();
    const { flow, control } = setup;
    const delivery = await started(setup);
    if (stage === "before-consume") control.beforeConsume = () => rotate(control);
    if (stage === "after-consume") control.receiptAck = () => { rotate(control); return rpc(true); };
    if (stage === "during-exchange") control.exchangeResult = (input) => { rotate(control); return sealed(input); };
    if (stage === "same-generation-mismatch") control.receiptAck = () => { control.apps.set(memberId, { ...otherApp }); return rpc(true); };
    assertCallback(await flow.callback(callbackUrl(delivery), readCookie(delivery)), "failed");
    assert.equal(control.exchanged.length, stage === "during-exchange" ? 1 : 0);
    assert.equal(control.saves.length, 0);
  }
});

test("unconfirmed or under-scoped exchange never retries or leaks provider response fields", async (t) => {
  const logs = ["log", "info", "debug", "warn", "error"].map((method) => t.mock.method(console, method, () => {}));
  for (const [response, kind] of [
    [null, "failed"], [{ kind: "unconfirmed" }, "failed"], [privateFault, "failed"],
    [(input) => ({ ...sealed(input), access_token: "synthetic-token" }), "failed"],
    [(input) => ({ ...sealed(input), scopes: ["video.upload"] }), "scope_rejected"],
    [(input) => ({ ...sealed(input), scopes: [...sealed(input).scopes, "video.upload"] }), "scope_rejected"],
  ]) {
    const setup = fixture();
    const { flow, control } = setup;
    const delivery = await started(setup);
    control.exchangeResult = (input) => {
      if (response instanceof Error) throw response;
      return typeof response === "function" ? response(input) : response;
    };
    const url = callbackUrl(delivery);
    assertCallback(await flow.callback(url, readCookie(delivery)), kind);
    assertCallback(await flow.callback(url, readCookie(delivery)), "invalid");
    assert.equal(control.exchanged.length, 1);
    assert.equal(control.saves.length, 0);
  }
  for (const log of logs) assert.equal(log.mock.callCount(), 0);
});
