// Copyright BUYLIFE. All rights reserved. 무단 분석·복제·재사용 금지 — ../../NOTICE 참고.

import { win32 as path } from "node:path";
import { hasDuplicateKeys, keysAre, validOwnerId, validStartupReadPath } from "./ownerHelper.mjs";

const MODE = "--fms-startup-read-verification";
const ENGINE_EXE = "freemusicengine.exe";
const DATA_NAME = "FreeMusicEngine";
const PIN_FIELDS = ["platform", "arch", "sourceSha", "version", "protocol", "sha256"];

// undefined keeps the ordinary startup. null means the launcher selected verification
// but its package or pin was unverifiable. The caller must still hold.
export function selectStartupProductRead({ platform, arch, executable, entry, args }) {
  if (platform !== "win32" || arch !== "x64" || args[0] !== MODE ||
      path.basename(executable).toLowerCase() !== ENGINE_EXE) return undefined;

  const resources = path.join(path.dirname(executable), "resources");
  const [, resourcesPath, pinText] = args;
  if (args.length !== 3 || !validStartupReadPath(executable) || !validStartupReadPath(resourcesPath) ||
      resourcesPath !== resources || entry !== path.join(resources, "engine", "src", "main.mjs") ||
      typeof pinText !== "string" || pinText.length > 1024) return null;

  try {
    const pin = JSON.parse(pinText);
    if (!keysAre(pin, PIN_FIELDS) || hasDuplicateKeys(pinText) || pin.platform !== "win32" || pin.arch !== "x64" ||
        pin.version !== "r6" || pin.protocol !== 1 || typeof pin.sourceSha !== "string" || !/^[a-f0-9]{40}$/.test(pin.sourceSha) ||
        typeof pin.sha256 !== "string" || !/^[a-f0-9]{64}$/.test(pin.sha256)) return null;
    return Object.freeze({
      exePath: path.join(resources, "engine", "bin", "fms-owner.exe"),
      startupExecutableSha256: pin.sha256,
    });
  } catch {
    return null;
  }
}

export async function resolveStartupProductRead(pin, { dataDir, lstat, realpath }) {
  if (!pin || !validStartupReadPath(dataDir) || path.basename(dataDir) !== DATA_NAME) return null;
  const parent = path.dirname(dataDir);

  try {
    const stat = await lstat(parent, { bigint: true });
    if (!stat.isDirectory() || stat.isSymbolicLink() ||
        typeof stat.dev !== "bigint" || typeof stat.ino !== "bigint" || stat.ino <= 0n) return null;
    const parentId = `${stat.dev}:${stat.ino}`;
    if (!validOwnerId(parentId) || await realpath(parent) !== parent) return null;
    return Object.freeze({ parent, parentId, exePath: pin.exePath, startupExecutableSha256: pin.startupExecutableSha256 });
  } catch {
    return null;
  }
}
