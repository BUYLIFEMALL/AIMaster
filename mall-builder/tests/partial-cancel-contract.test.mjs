import { readFileSync } from "node:fs";
import assert from "node:assert/strict";
import test from "node:test";
import ts from "typescript";

const workspace = new URL("../src/", import.meta.url);
const actionsPath = "lib/order-actions.ts";
const uiPath = "app/s/[store]/admin/orders/[id]/partial-cancel-form.tsx";
const pagePath = "app/s/[store]/admin/orders/[id]/page.tsx";

const id = (n) => "10000000-0000-4000-8000-" + String(n).padStart(12, "0");
const [storeId, orderId, actorId, itemId, secondItem, requestId] = [1, 2, 3, 4, 5, 6].map(id);
const version = "a".repeat(64);
const nextVersion = "b".repeat(64);
const here = "/s/example/admin/orders/" + orderId;
const versionedRpc = "mall_builder_admin_cancel_order_items_v1";
const cardRpc = "mall_builder_card_cancel_items";
const refreshError = "주문 상세를 새로고침한 뒤 다시 시도해 주세요.";

const compiled = new Map();
function load(file, modules, globals = {}) {
  if (!compiled.has(file)) {
    const source = readFileSync(new URL(file, workspace), "utf8");
    const js = ts.transpileModule(source, {
      compilerOptions: {
        module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022,
        jsx: ts.JsxEmit.ReactJSX, esModuleInterop: true,
      },
    }).outputText;
    compiled.set(file, js);
  }
  const instance = { exports: {} };
  const require = (name) => {
    assert.ok(Object.hasOwn(modules, name), "Unexpected test dependency " + name);
    return modules[name];
  };
  new Function("require", "module", "exports", ...Object.keys(globals), compiled.get(file))(
    require, instance, instance.exports, ...Object.values(globals),
  );
  return instance.exports;
}

function form(quantity = "1", note = "memo") {
  const payload = new FormData();
  if (quantity !== undefined) payload.set("cancel_" + itemId, quantity);
  payload.set("note", note);
  return payload;
}

function snapshot(token = version) {
  return {
    version: token, status: "paid", is_credit: false, used_benefits: true,
    items: [{ id: itemId, name_snapshot: "same-read item", option_snapshot: "", unit_price: 1000, qty: 9, cancelled_qty: 0 }],
  };
}

function actionMock({ authUser = actorId, card = { data: { is_card: true }, error: null },
  rpc = () => ({ data: { ok: true }, error: null }) } = {}) {
  const calls = [], invalidations = [], reads = [];
  const api = load(actionsPath, {
    "next/navigation": { redirect: (url) => { throw Object.assign(new Error("redirect"), { url }); } },
    "next/cache": { revalidatePath: (...args) => invalidations.push(args) },
    "@/lib/supabase/server": { createClient: async () => ({
      auth: { getUser: async () => ({ data: { user: authUser ? { id: authUser } : null }, error: null }) },
      from: (table) => ({
        select: (fields) => ({
          eq: (column, value) => ({
            maybeSingle: async () => (reads.push([table, fields, column, value]), card),
          }),
        }),
      }),
      rpc: async (name, args) => (calls.push([name, args]), rpc(name, args)),
    }) },
  });
  return {
    ...api, calls, invalidations, reads,
    submit: (payload = form(), key = requestId, token = version) =>
      api.versionedPartialCancelAction("example", storeId, orderId, actorId, key, token, payload),
  };
}

test("0112 returns one confirmation, without substituting order-list items", async () => {
  const captured = snapshot();
  const api = actionMock({ rpc: () => ({ data: captured, error: null }) });
  const payload = await api.loadPartialCancelConfirmation(storeId, orderId);
  assert.equal(payload.actorId, actorId);
  assert.equal(payload.snapshot.version, version);
  assert.deepEqual(payload.snapshot.items, captured.items);
  assert.deepEqual(api.calls, [["mall_builder_admin_partial_cancel_snapshot", { p_store_id: storeId, p_order_id: orderId }]]);
});

test("malformed or unavailable 0112 results never supply partial-cancel fields", async () => {
  for (const response of [
    () => ({ data: snapshot("invalid"), error: null }),
    () => ({ data: snapshot(), error: { code: "PGRST202" } }),
    () => { throw Error("offline"); },
    () => ({ data: { ...snapshot(), items: [{ ...snapshot().items[0], qty: "9" }] }, error: null }),
  ]) {
    const api = actionMock({ rpc: response });
    assert.deepEqual(await api.loadPartialCancelConfirmation(storeId, orderId), { actorId, snapshot: null });
  }
  const unauthenticated = actionMock({ authUser: null });
  assert.equal(await unauthenticated.loadPartialCancelConfirmation(storeId, orderId), null);
  assert.equal(unauthenticated.calls.length, 0);
});

test("0113 uses exactly six arguments, preserving note and converting form quantities to numbers", async () => {
  const api = actionMock();
  const payload = form(" 1 ", " note ");
  payload.set("cancel_" + secondItem, "999");
  payload.set("cancel_" + id(7), "0");
  assert.equal(await api.submit(payload), "done");
  assert.deepEqual(api.calls, [[versionedRpc, {
    p_store_id: storeId, p_order_id: orderId, p_request_id: requestId, p_expected_version: version,
    p_items: [{ item_id: itemId, qty: 1 }, { item_id: secondItem, qty: 999 }], p_note: " note ",
  }]]);
  assert.deepEqual(api.invalidations, [["/s/example", "layout"]]);
});

test("invalid quantity, request and duplicate form fields make no RPC", async () => {
  const api = actionMock();
  for (const bad of ["0", "", "-1", "1.5", "1000", "01", "1e2", '"1"', "NaN"]) {
    assert.equal(await api.submit(form(bad)), "invalid_request", bad);
  }
  const duplicate = form();
  duplicate.append("cancel_" + itemId, "2");
  assert.equal(await api.submit(duplicate), "invalid_request");
  const oddItem = form();
  oddItem.set("cancel_bad", "1");
  assert.equal(await api.submit(oddItem), "invalid_request");
  const multipleNotes = form();
  multipleNotes.append("note", "second");
  assert.equal(await api.submit(multipleNotes), "invalid_request");
  assert.equal(await api.submit(form("1", "x".repeat(201))), "invalid_request");
  for (const [key, token] of [["bad", version], [requestId, version.toUpperCase()], [requestId, ""]]) {
    assert.equal(await api.submit(form(), key, token), "invalid_request");
  }
  assert.deepEqual(api.calls, []);
  assert.deepEqual(api.invalidations, []);
});

test("an account switch before submission cannot replay the other account's request", async () => {
  const api = actionMock({ authUser: id(99) });
  assert.equal(await api.submit(), "not_allowed");
  assert.deepEqual(api.calls, []);
});

test("failed JSON, an unknown response, and RPC errors never invalidate or redirect as success", async () => {
  for (const [response, expected] of [
    ...["not_allowed", "invalid_request", "invalid_items", "request_conflict", "version_conflict"].map(
      (code) => [{ data: { ok: false, code }, error: null }, code],
    ),
    [{ data: { ok: false, code: "unrecognized" }, error: null }, "unknown"],
    [{ data: { ok: "true" }, error: null }, "unknown"],
    [{ data: { ok: true }, error: { code: "P0001" } }, "unknown"],
    [{ data: null, error: null }, "unknown"],
  ]) {
    const api = actionMock({ rpc: () => response });
    assert.equal(await api.submit(), expected);
    assert.deepEqual(api.invalidations, []);
    assert.equal(api.calls.length, 1);
  }
});

test("existing card action preserves its public RPC signature, string quantities and result redirect", async () => {
  const api = actionMock();
  await assert.rejects(api.partialCancelAction("example", orderId, form()), { url: here + "?ok=partial" });
  assert.deepEqual(api.calls, [[cardRpc, { p_order_id: orderId, p_items: [{ item_id: itemId, qty: "1" }], p_note: "memo" }]]);
});

test("old noncard form and uncertain card lookup produce the 0114 refresh message with zero writes", async () => {
  for (const result of [{ data: { is_card: false }, error: null }, { data: null, error: null }, { data: null, error: { code: "read" } }]) {
    const api = actionMock({ card: result });
    await assert.rejects(api.partialCancelAction("example", orderId, form()), {
      url: here + "?error=" + encodeURIComponent(refreshError),
    });
    assert.deepEqual(api.calls, []);
  }
});

test("a card RPC rejection keeps the old error redirect", async () => {
  const api = actionMock({ rpc: () => ({ data: null, error: { code: "P0001", message: refreshError } }) });
  await assert.rejects(api.partialCancelAction("example", orderId, form()), {
    url: here + "?error=" + encodeURIComponent(refreshError),
  });
  assert.equal(api.calls[0][0], cardRpc);
});

function createFormFixture({ shared, action, actingUser = actorId, token = version } = {}) {
  const storage = shared?.storage ?? new Map();
  const nextId = shared?.nextId ?? { value: 50 };
  const effects = [], slots = [];
  let pointer = 0, refreshed = 0;
  const react = {
    useRef: (initial) => slots[pointer++] ?? (slots[pointer - 1] = { current: initial }),
    useState: (initial) => {
      const current = pointer++;
      if (!Object.hasOwn(slots, current)) slots[current] = initial;
      return [slots[current], (value) => { slots[current] = value; }];
    },
    useEffect: (callback, deps) => {
      const current = pointer++;
      const prior = slots[current];
      if (!prior || prior[0] !== deps[0]) effects.push(callback);
      slots[current] = deps;
    },
  };
  const jsx = (type, props, key) => ({ type, props, key });
  const { VersionedPartialCancelForm } = load(uiPath, {
    react,
    "react/jsx-runtime": { jsx, jsxs: jsx, Fragment: "fragment" },
    "next/navigation": { useRouter: () => ({ refresh: () => { refreshed++; } }) },
    "@/app/inline-confirm": { useInlineConfirm: () => ({ guard: () => () => {}, box: null }) },
    "@/app/pending-button": () => null,
    "@/lib/products": { formatWon: String },
  }, {
    sessionStorage: {
      getItem: (key) => storage.get(key) ?? null,
      setItem: (key, value) => storage.set(key, value),
      removeItem: (key) => storage.delete(key),
    },
    crypto: { randomUUID: () => id(nextId.value++) },
  });
  const props = { snapshot: token ? snapshot(token) : null, storageKey: actingUser + ":" + storeId + ":" + orderId,
    here, showUnavailable: true, action };
  function render() {
    pointer = 0;
    const tree = VersionedPartialCancelForm(props);
    effects.splice(0).forEach((effect) => effect());
    return tree;
  }
  return { render, props, storage, nextId, refreshed: () => refreshed };
}

function find(node, predicate) {
  if (!node) return undefined;
  if (Array.isArray(node)) {
    for (const child of node) {
      const match = find(child, predicate);
      if (match) return match;
    }
    return undefined;
  }
  if (typeof node !== "object") return undefined;
  return predicate(node) ? node : find(node.props?.children, predicate);
}

const selection = (tree) => find(tree, (node) => node.props?.submit);
const recovery = (tree) => find(tree, (node) => node.type === "form" && node.props?.action);
const report = (tree, role) => find(tree, (node) => node.props?.role === role);

test("a lost response and tab reload reuse the original id, version and payload", async () => {
  let writes = 0;
  const retained = new Set();
  const submissions = [];
  const rpc = (name, args) => {
    assert.equal(name, versionedRpc);
    submissions.push(args);
    if (!retained.has(args.p_request_id)) {
      retained.add(args.p_request_id);
      writes++;
      throw Error("lost after write");
    }
    return { data: { ok: true }, error: null };
  };
  const api = actionMock({ rpc });
  const act = (req, ver, values) => api.submit(values, req, ver);
  const first = createFormFixture({ action: act });
  await selection(first.render()).props.submit(form("2", "original"));
  assert.ok(report(first.render(), "alert"));
  assert.equal(first.refreshed(), 0);

  const reloaded = createFormFixture({ shared: first, action: act, token: null });
  reloaded.render();
  await recovery(reloaded.render()).props.action(form("9", "different"));
  const done = reloaded.render();
  assert.equal(writes, 1);
  assert.equal(submissions.length, 2);
  assert.deepEqual(submissions[1], submissions[0]);
  assert.equal(reloaded.nextId.value, 51);
  assert.equal(reloaded.storage.size, 0);
  assert.ok(report(done, "status"));
  assert.equal(reloaded.refreshed(), 1);
});

test("only a visible retry can replay an unknown request, and a late retry click never starts a new one", async () => {
  const calls = [];
  const fixture = createFormFixture({ action: async (req, ver) => {
    calls.push([req, ver]);
    return calls.length === 1 ? "unknown" : "done";
  } });
  const oldSubmit = selection(fixture.render()).props.submit;
  await oldSubmit(form("1"));
  await oldSubmit(form("2"));
  assert.equal(calls.length, 1);
  fixture.props.snapshot = snapshot(nextVersion);
  const retry = recovery(fixture.render()).props.action;
  await retry(form());
  await retry(form());
  assert.deepEqual(calls, [[id(50), version], [id(50), version]]);
  assert.equal(fixture.nextId.value, 51);
  assert.ok(selection(fixture.render()));
});

test("simultaneous submits share a guard and an intentional current-snapshot request gets a fresh UUID", async () => {
  let settle;
  const firstResponse = new Promise((resolve) => { settle = resolve; });
  const calls = [];
  const fixture = createFormFixture({ action: async (req, ver, data) => {
    calls.push([req, ver, data.get("cancel_" + itemId)]);
    return calls.length === 1 ? firstResponse : "done";
  } });
  const submit = selection(fixture.render()).props.submit;
  const first = submit(form("1"));
  await submit(form("2"));
  assert.equal(calls.length, 1);
  settle("done");
  await first;
  // A stale event closure from before React commits must not create a second write.
  await submit(form("3"));
  assert.equal(calls.length, 1);
  assert.ok(report(fixture.render(), "status"));
  fixture.props.snapshot = snapshot(nextVersion);
  const changed = selection(fixture.render());
  assert.equal(changed.key, nextVersion);
  await changed.props.submit(form("2"));
  assert.deepEqual(calls, [[id(50), version, "1"], [id(51), nextVersion, "2"]]);
});

test("conflicts prompt a read-only refresh and never present success or auto-submit", async () => {
  for (const conflict of ["version_conflict", "request_conflict", "invalid_items"]) {
    let called = 0;
    const fixture = createFormFixture({ action: async () => (called++, conflict) });
    const submit = selection(fixture.render()).props.submit;
    await submit(form());
    await submit(form());
    const ui = fixture.render();
    assert.ok(report(ui, "alert"));
    assert.equal(report(ui, "status"), undefined);
    assert.equal(selection(ui), undefined);
    assert.ok(find(ui, (node) => node.type === "a" && node.props.href === here));
    assert.equal(fixture.refreshed(), 0);
    assert.equal(called, 1);
  }
});

test("the retry store does not offer account A's request to account B", async () => {
  const first = createFormFixture({ action: async () => "unknown" });
  await selection(first.render()).props.submit(form());
  const alternate = createFormFixture({ shared: first, actingUser: id(99), action: async () => "done" });
  alternate.render();
  assert.equal(recovery(alternate.render()), undefined);
  assert.ok(selection(alternate.render()));
  assert.equal(alternate.storage.size, 1);
});

test("page sends only the 0112 snapshot to the noncard form and preserves the separate card form", () => {
  const page = readFileSync(new URL(pagePath, workspace), "utf8");
  assert.match(page, /order\.is_card \? null : await loadPartialCancelConfirmation\(store\.id, order\.id\)/);
  assert.match(page, /<VersionedPartialCancelForm[\s\S]*?snapshot=\{confirmation\.snapshot\}/);
  assert.match(page, /versionedPartialCancelAction\.bind\(null, store\.slug, store\.id, order\.id, confirmation\.actorId\)/);
  assert.match(page, /order\.is_card && partialEligible[\s\S]*?<PartialCancelForm items=\{items\}/);
});
