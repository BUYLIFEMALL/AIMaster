import { createHash } from "node:crypto";
import { Buffer } from "node:buffer";
import { execFileSync } from "node:child_process";
import { mkdir, mkdtemp, rename, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { flattenLibraryLinks } from "./reference-media-libs.mjs";

if (process.env.VERCEL) {
  if (process.platform !== "linux" || process.arch !== "x64") throw new Error("Reference analysis requires the Linux x64 build environment.");

  // SHORTS-FFMPEG-BUILD-RECOVERY-1206: 매일 자동 빌드는 약 2주 뒤 지워져 2026-11-19 고정본이 404가 됐다.
  // 오래 남는 월말 빌드만 고정한다(tests/reference-media-pin.test.ts). 같은 8.1.3 줄기, 라이브러리 이름도 같다.
  const release = "autobuild-2026-10-31-12-59";
  const base = "ffmpeg-n8.1.3-27-g8dca1586f4-linux64-lgpl-shared-8.1";
  const url = `https://github.com/FFmpeg-Builds/FFmpeg-Builds/releases/download/${release}/${base}.tar.xz`;
  const digest = "493e89a48da02b9a7d217b60f7f60c3c917c9bed73459d8a106e5e987da082ef";
  const root = resolve("node_modules/.dream-reference-media");
  const temp = await mkdtemp(join(tmpdir(), "dream-reference-media-"));
  try {
    const response = await globalThis.fetch(url, { signal: globalThis.AbortSignal.timeout(120_000) });
    if (!response.ok) throw new Error("Unable to download the reference-analysis tools.");
    const archive = Buffer.from(await response.arrayBuffer());
    if (archive.length !== 65_812_888 || createHash("sha256").update(archive).digest("hex") !== digest) {
      throw new Error("The reference-analysis tools did not match the pinned archive.");
    }
    const downloaded = join(temp, "ffmpeg.tar.xz");
    await writeFile(downloaded, archive);
    await mkdir(root, { recursive: true });
    execFileSync("tar", ["-xJf", downloaded, "-C", root, "--strip-components=1", `${base}/bin/ffmpeg`, `${base}/bin/ffprobe`, `${base}/lib`]);
    await rm(join(root, "lib", "pkgconfig"), { recursive: true, force: true });
    // 운영 함수에 실릴 때 깨질 수 있는 lib 바로가기를 없애고, 도구가 찾는 이름의 실제 파일만 남긴다(아래 -version으로 확인).
    await flattenLibraryLinks(join(root, "lib"));
    for (const name of ["ffmpeg", "ffprobe"]) {
      const bin = join(root, "bin", name);
      await rename(bin, `${bin}.bin`);
      await writeFile(bin, `#!/bin/sh\nset -eu\nroot="$(CDPATH= cd -- "$(dirname -- "$0")/.." && pwd)"\nexec env -i PATH=/usr/bin:/bin LD_LIBRARY_PATH="$root/lib" "$root/bin/${name}.bin" "$@"\n`, { mode: 0o755 });
      execFileSync(bin, ["-version"], { timeout: 10_000, stdio: "ignore" });
    }
  } finally {
    await rm(temp, { recursive: true, force: true });
  }
}
