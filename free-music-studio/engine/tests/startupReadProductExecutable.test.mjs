// Copyright BUYLIFE. All rights reserved. 무단 분석·복제·재사용 금지 — ../../NOTICE 참고.

import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { createHash, randomUUID } from "node:crypto";
import {
  closeSync, constants, copyFileSync, fstatSync, lstatSync, mkdirSync, openSync, readFileSync,
  readdirSync, readlinkSync, realpathSync, rmdirSync, symlinkSync, unlinkSync, writeFileSync,
} from "node:fs";
import { lstat, realpath } from "node:fs/promises";
import { hostname } from "node:os";
import { win32 as path } from "node:path";
import test from "node:test";
import { rootMoveOps } from "../src/modelRoot.mjs";
import { createStartupOwnerReadAdapter } from "../src/startupOwnerReadAdapter.mjs";
import { resolveStartupProductRead, selectStartupProductRead } from "../src/startupProductRead.mjs";
import { readStartupBoundary } from "../src/startupReadBoundary.mjs";

const BASE = "D:\\Tools\\fms-owner-w1";
const BASE_ID = "3663679476:10414574138328948";
const OWNER_COMMIT = "e125db4f83e911b85bd7121e0a0ecbddfaa3e7c2";
const OWNER_EXE = `D:\\Tools\\fms-owner-qa\\${OWNER_COMMIT.slice(0, 9)}\\fms-owner-windows-amd64.exe`;
const OWNER_SHA = "3731e058284844cffca128bc444ea2ba8c1520df20495d5f8f02a38ccc939575";
const OPT_IN = process.env.FMS_STARTUP_READ_PRODUCT_EXE_TEST;
const SETTINGS = "engine-settings.json";
const LOCK = ".aimaster-data-owner.lock";
const JOURNAL = "model-root-move.json";
const COMPLETE = ["version", "lookup", "observe", "observe", "lookup"];
const id = (stat) => `${stat.dev}:${stat.ino}`;
const statOf = (entry) => lstatSync(entry, { bigint: true });
const hold = (detail) => ({ state: "failed", reason: "needs-check", detail });

function checkedPlain(entry, directory) {
  const stat = statOf(entry);
  assert.equal(stat.isSymbolicLink(), false);
  assert.equal(directory ? stat.isDirectory() : stat.isFile(), true);
  assert.equal(realpathSync.native(entry), entry);
  assert.equal(stat.dev.toString(), BASE_ID.split(":")[0]);
  assert.ok(stat.ino > 0n);
  if (!directory) assert.equal(stat.nlink, 1n);
  return stat;
}

function executableStamp(entry) {
  const fingerprint = (stat) => [id(stat), stat.size, stat.mtimeNs, stat.ctimeNs].join(":");
  const stat = checkedPlain(entry, false);
  const stamp = fingerprint(stat);
  assert.equal(stat.size, 4_859_392n);
  const fd = openSync(entry, "r");
  try {
    assert.equal(fingerprint(fstatSync(fd, { bigint: true })), stamp);
    assert.equal(createHash("sha256").update(readFileSync(fd)).digest("hex"), OWNER_SHA);
    assert.equal(fingerprint(fstatSync(fd, { bigint: true })), stamp);
  } finally {
    closeSync(fd);
  }
  assert.equal(fingerprint(checkedPlain(entry, false)), stamp);
  return stamp;
}

function createFixture(t, children) {
  const root = path.join(BASE, "lock-fms-owner-" + randomUUID().replaceAll("-", ""));
  const entries = [];
  const register = (entry, type) => {
    const stat = type === "junction" ? statOf(entry) : checkedPlain(entry, type === "directory");
    assert.equal(stat.isSymbolicLink(), type === "junction");
    entries.push({ entry, type, fileId: id(stat) });
    return entry;
  };
  const directory = (parent, name) => {
    const entry = path.join(parent, name);
    mkdirSync(entry);
    return register(entry, "directory");
  };
  t.after(() => {
    assert.equal(children.size, 0, "expected the exact helper children to be closed before cleanup");
    assert.equal(path.dirname(root), BASE);
    assert.match(path.basename(root), /^lock-fms-owner-[a-f0-9]{32}$/);
    assert.equal(id(checkedPlain(BASE, true)), BASE_ID);
    for (const { entry, type, fileId } of [...entries].reverse()) {
      assert.ok(entry === root || entry.startsWith(root + "\\"));
      const stat = type === "junction" ? statOf(entry) : checkedPlain(entry, type === "directory");
      assert.equal(id(stat), fileId);
      assert.equal(stat.isSymbolicLink(), type === "junction");
      if (type === "directory") rmdirSync(entry);
      else unlinkSync(entry);
    }
    assert.throws(() => statOf(root), { code: "ENOENT" });
    t.diagnostic(`Removed synthetic root ${path.basename(root)}.`);
  });

  mkdirSync(root);
  register(root, "directory");
  return {
    root, directory,
    copyExecutable(entry) {
      copyFileSync(OWNER_EXE, entry, constants.COPYFILE_EXCL);
      register(entry, "file");
    },
    write(dir, name, text) {
      const entry = path.join(dir, name);
      writeFileSync(entry, text, { flag: "wx" });
      return register(entry, "file");
    },
    junction(entry, target) {
      symlinkSync(target, entry, "junction");
      register(entry, "junction");
    },
    snapshot() {
      return entries.map(({ entry, type }) => ({
        entry, fileId: id(statOf(entry)),
        value: type === "directory" ? readdirSync(entry).sort() :
          type === "junction" ? readlinkSync(entry) : readFileSync(entry),
      }));
    },
  };
}

test("pinned untagged r6 serves the product startup read boundary on isolated NTFS", { skip: OPT_IN === undefined }, async (t) => {
  assert.equal(OPT_IN, `NTFS:${BASE_ID}`);
  assert.equal(hostname().toLowerCase(), "gt1_mega");
  assert.equal(process.platform, "win32");
  assert.equal(process.arch, "x64");
  assert.ok(process.env.SystemRoot);
  for (const entry of ["D:\\", "D:\\Tools", "D:\\Tools\\fms-owner-qa", path.dirname(OWNER_EXE)]) checkedPlain(entry, true);
  assert.equal(id(checkedPlain(BASE, true)), BASE_ID);
  const originalStamp = executableStamp(OWNER_EXE);

  const children = new Set();
  let closedChildren = 0;
  const install = createFixture(t, children);
  const resources = install.directory(install.root, "resources");
  const engine = install.directory(resources, "engine");
  const bin = install.directory(engine, "bin");
  const exe = path.join(bin, "fms-owner.exe");
  install.copyExecutable(exe);
  const stagedStamp = executableStamp(exe);

  const fixture = (test, existing = true) => {
    const f = createFixture(test, children);
    const parent = f.directory(f.root, "Data Parent");
    const data = existing ? f.directory(parent, "FreeMusicEngine") : path.join(parent, "FreeMusicEngine");
    return { ...f, parent, data };
  };

  async function observe(f, expectedCalls, { sha256 = OWNER_SHA, parentId } = {}) {
    const pin = JSON.stringify({
      platform: "win32", arch: "x64", sourceSha: OWNER_COMMIT,
      version: "r6", protocol: 1, sha256,
    });
    const selected = selectStartupProductRead({
      platform: process.platform, arch: process.arch,
      executable: path.join(install.root, "FreeMusicEngine.exe"), entry: path.join(engine, "src", "main.mjs"),
      args: ["--fms-startup-read-verification", resources, pin],
    });
    assert.deepEqual(selected, { exePath: exe, startupExecutableSha256: sha256 });
    const binding = await resolveStartupProductRead(selected, { dataDir: f.data, lstat, realpath });
    assert.ok(binding);
    assert.equal(binding.parent, f.parent);
    assert.equal(binding.parentId, id(checkedPlain(f.parent, true)));
    const snapshot = f.snapshot();
    const calls = [];
    const exits = [];
    const probe = createStartupOwnerReadAdapter({
      ...binding, parentId: parentId ?? binding.parentId,
      spawn(file, args, options) {
        assert.equal(file, exe);
        assert.deepEqual(args, []);
        assert.equal(options.shell, false);
        assert.deepEqual(options.env, { SystemRoot: process.env.SystemRoot });
        assert.equal(children.size, 0);
        const child = spawn(file, args, options);
        children.add(child);
        child.once("close", (code, signal) => {
          closedChildren++;
          exits.push([code, signal]);
          children.delete(child);
        });
        const end = child.stdin.end.bind(child.stdin);
        child.stdin.end = (line, encoding) => {
          const request = JSON.parse(line);
          const reading = request.op === "readStartupEvidence" &&
            ["lookup", "observe"].includes(request.args?.phase) && request.args.parent === f.parent;
          // A regression must never send an unapproved operation to the real helper.
          if (request.op !== "version" && !reading) {
            calls.push("blocked");
            return end();
          }
          calls.push(reading ? request.args.phase : "version");
          return end(line, encoding);
        };
        return child;
      },
    });
    const result = await readStartupBoundary({ parentId: parentId ?? binding.parentId, name: "FreeMusicEngine", listening: true, probe });
    assert.deepEqual(calls, expectedCalls);
    assert.deepEqual(exits, expectedCalls.map(() => [0, null]));
    assert.equal(children.size, 0);
    assert.deepEqual(f.snapshot(), snapshot);
    assert.equal(executableStamp(exe), stagedStamp);
    assert.equal(executableStamp(OWNER_EXE), originalStamp);
    return result;
  }

  await t.test("existing 0.8.8-shaped data preserves settings, tokens, and both queues", async (test) => {
    const f = fixture(test);
    const values = { tier: "balanced", imageDir: f.directory(f.data, "ImageModels"), future: { keep: "설정" } };
    const settings = f.write(f.data, SETTINGS, JSON.stringify(values));
    f.write(f.data, "paired.json", '{"tokens":["synthetic-music"]}');
    f.write(f.data, "paired-scoped.json", '{"tokens":["synthetic-image"]}');
    f.write(f.data, "queue.json", '{"jobs":[{"id":"synthetic-music","status":"done"}]}');
    f.write(f.data, "queue-scoped.json", '{"jobs":[{"id":"synthetic-image","status":"queued"}]}');
    assert.deepEqual(await observe(f, COMPLETE), {
      state: "observed", kind: "existing-settings", dirId: id(statOf(f.data)),
      settings: { fileId: id(statOf(settings)), gen: 0, value: values },
    });
  });

  await t.test("existing directory with no settings completes both frames", async (test) => {
    const f = fixture(test);
    assert.deepEqual(await observe(f, COMPLETE), {
      state: "observed", kind: "settings-absent", dirId: id(statOf(f.data)),
      settings: { fileId: null, gen: 0, value: {} },
    });
  });

  await t.test("two anchored lookups check an absent folder without creating it", async (test) => {
    const f = fixture(test, false);
    assert.deepEqual(await observe(f, ["version", "lookup", "lookup"]), { state: "observed", kind: "data-dir-absent" });
    assert.throws(() => statOf(f.data), { code: "ENOENT" });
  });

  for (const [name, frames, seed] of [
    ["settings-corrupt", 1, (f) => f.write(f.data, SETTINGS, "{")],
    ["prior-v1", 2, (f) => {
      const steps = [{ kind: "image", method: "set", from: "", to: path.join(f.data, "ImageModels") }];
      f.write(f.data, JOURNAL, JSON.stringify({ jobId: "fixture", genBefore: 0,
        steps, ops: rootMoveOps({ ok: true, noop: false, steps }), intents: [] }));
    }],
    ["owner-armed", 2, (f) => f.write(f.data, LOCK,
      ["aimaster-data-owner-v1", id(statOf(f.data)), "7".repeat(32), "armed", ""].join("\n"))],
  ]) {
    await t.test(name, async (test) => {
      const f = fixture(test);
      seed(f);
      assert.deepEqual(await observe(f, COMPLETE.slice(0, 2 + frames)), hold(name));
    });
  }

  await t.test("a legitimate identity of a different parent cannot certify this path", async (test) => {
    const f = fixture(test);
    assert.deepEqual(await observe(f, ["version", "lookup"], { parentId: id(statOf(f.root)) }), hold("probe-unproven"));
  });

  await t.test("relative native lookup refuses a data junction", async (test) => {
    const f = fixture(test, false);
    const target = f.directory(f.root, "Other Data");
    f.write(target, SETTINGS, '{"gen":7}');
    f.junction(f.data, target);
    assert.deepEqual(await observe(f, ["version", "lookup"]), hold("probe-unproven"));
  });

  for (const existing of [true, false]) {
    const label = existing ? "existing data" : "parent of absent data";
    await t.test(`24 entries complete and 25 entries hold in ${label}`, async (test) => {
      const f = fixture(test, existing);
      const dir = existing ? f.data : f.parent;
      for (let index = 0; index < 24; index++) f.directory(dir, `entry-${index}`);
      const calls = existing ? COMPLETE : ["version", "lookup", "lookup"];
      assert.equal((await observe(f, calls)).kind, existing ? "settings-absent" : "data-dir-absent");
      f.directory(dir, "entry-24");
      assert.deepEqual(await observe(f, COMPLETE.slice(0, existing ? 3 : 2)), hold("probe-unproven"));
    });
  }

  await t.test("the wrong embedded hash blocks even the version launch", async (test) => {
    const f = fixture(test);
    assert.deepEqual(await observe(f, [], { sha256: "0".repeat(64) }), hold("probe-unproven"));
  });
  t.diagnostic(`Confirmed helper closes: ${closedChildren}. Active children: ${children.size}.`);
});
