// 연결 문 — 우리 사이트(브라우저)가 부르는 유일한 입구. 허용 주소만 받고, 생성 관련 요청은
// 짝짓기 토큰을 확인한 뒤 내부 ACE-Step 서버로 그대로 넘긴다(파일 업로드 포함, 본문을 해석하지 않음).
import http from "node:http";
import { bearer, corsHeaders, createPickStore, IMAGE_SITE, imageSiteAllows, isAllowedOrigin, MODEL_ROOT_POSTS, newPairCode, newToken, publicImageModels, sameSecret, scopedImageAllows } from "./security.mjs";
import { normalizeResult, scopedMove, shownPath } from "./modelRoot.mjs";
import { ART_TYPES, AUDIO_TYPES, extOfAudioRef, isTrackId } from "./library.mjs";
import { pickFolder, revealFolder } from "./folderDialog.mjs";
import { browseDir, browseRoots, makeDir } from "./folderBrowse.mjs";
import { audioWaveform } from "./waveform.mjs";
import { validateMasteringOptions } from "./mastering.mjs";
import { EXTEND_SECONDS, prepareExtendSource } from "./ending.mjs";
import { cleanArtPrompt, findImageVariant, isImageSize, isLegacyFamilyId, legacyImageState, V2_PROMPT_PLACEHOLDER, variantRenderSize } from "./imageArt.mjs";
import { createHash } from "node:crypto";
import { mkdir, readFile, readdir, realpath, rename, rm, stat, writeFile } from "node:fs/promises";
import { createReadStream } from "node:fs";
import { spawn } from "node:child_process";
import path from "node:path";
import os from "node:os";

/**
 * 격리 사이트로 보내는 폴더 이름 칸이 사용자 이름을 드러내지 않는가(ENGINE-089-N5-NAME, 문서 13-2·Master msg_4314279d3459).
 * 마지막 칸이 프로필 마지막 칸(=사용자 이름)과 같거나(대소문자 무시), 경로 자체가 프로필이거나, 8.3 짧은 이름 모양(~숫자)이거나,
 * 프로필을 알 수 없으면 false — 그때는 name 칸을 아예 보내지 않는다(drive는 그대로).
 */
export function folderNameOk(dir, profileDir) {
  if (typeof dir !== "string" || !dir) return false;
  if (typeof profileDir !== "string" || !profileDir) return false;
  const segs = (x) => x.split(/[\\/]+/).filter(Boolean);
  const last = segs(dir).pop() ?? "";
  const profLast = segs(profileDir).pop() ?? "";
  if (!last || !profLast) return false;
  if (/~[0-9]/.test(last)) return false;
  if (last.toLowerCase() === profLast.toLowerCase()) return false;
  const norm = (x) => x.replace(/[\\/]+$/, "").toLowerCase();
  return norm(dir) !== norm(profileDir);
}
/**
 * 폴더 선택 응답의 drive 칸 — 확인된 실제 드라이브 뿌리만(윈도우 「X:\」, POSIX 「/」). UNC(\\서버\공유\)·장치 경로(\\?\ \\.\)·불명은
 * undefined(칸 생략) — 서버·공유 이름(사용자 문자열이 섞일 수 있음)을 내보내지 않는다(Master msg_836df35bd5ed)
 */
export function plainDriveRoot(dir) {
  if (typeof dir !== "string" || !dir) return undefined;
  const m = /^([A-Za-z]):(?:[\\/]|$)/.exec(dir);
  if (m) return `${m[1].toUpperCase()}:\\`;
  if (dir.startsWith("/") && !dir.startsWith("//")) return "/";
  return undefined;
}
const profileOf = (ctx) => {
  try {
    return typeof ctx.profileDir === "string" ? ctx.profileDir : os.homedir();
  } catch {
    return "";
  }
};
/**
 * N5 3단계 — 모델 루트 스냅숏(ctx.modelRootView: 한 번 읽은 설정·저널 상태) 기준 설정 변경 잠금.
 * view 함수가 없으면(이전 구성) null = 기존 동작. 있으면 정확히 { busy: false }이고 hold가 없을 때만 허용,
 * 진행 중·보류·불명·예외는 잠금(409, 쓰기 0, 원문 오류 노출 0)
 */
export const SETTINGS_LOCK_MESSAGE = "모델 폴더를 옮기거나 정리하는 중이라 지금은 설정을 바꿀 수 없습니다. 끝난 뒤 다시 시도해 주세요.";
async function settingsLocked(ctx) {
  if (typeof ctx.modelRootView !== "function") return false;
  try {
    const v = await ctx.modelRootView();
    return !(v && typeof v === "object" && v.busy === false && !v.hold);
  } catch {
    return true;
  }
}
async function readModelRootView(ctx) {
  try {
    return await ctx.modelRootView?.();
  } catch {
    return null;
  }
}

/** GET /image-models에 붙이는 루트 칸 — 스냅숏의 root 경로로 { name(이름 경계), drive(글자), shown }만. 불명이면 undefined */
async function rootCardOf(ctx, v) {
  try {
    if (!v || typeof v !== "object" || v.hold || typeof v.root !== "string" || !v.root) return undefined;
    // 12절 격리 root 모양 { name, drive, modelsTogether, outputsUnderRoot, move } — 세 상태 칸이 하나라도 불명이면 카드 생략
    // (화면이 빈 칸을 false·idle로 읽어 잘못 표시하지 않게, ECOM msg_6850fb69b881·Master msg_8d3f2f0bc67c)
    if (typeof v.modelsTogether !== "boolean" || typeof v.outputsUnderRoot !== "boolean" || !v.move || typeof v.move !== "object") return undefined;
    const dir = v.root;
    const out = normalizeResult({ ok: true }, { name: folderNameOk(dir, profileOf(ctx)) ? dir : undefined, drive: driveOf(dir), modelsTogether: v.modelsTogether, outputsUnderRoot: v.outputsUnderRoot, move: v.move });
    delete out.ok;
    const shown = await shownOf(ctx, dir);
    if (shown) out.shown = shown;
    return out;
  } catch {
    return undefined;
  }
}
/**
 * 사이트에 보여 줄 폴더 위치 shown(문서 13-2) — 프로필 한 칸만 「…」로 가린 실제 전체 경로. 확실하지 않으면 undefined(칸 생략).
 * realpath는 ctx.realpathFs(시험 주입) 또는 node:fs/promises realpath. 판정 실패 이유·원본 경로는 바깥으로 보내지 않는다.
 */
async function shownOf(ctx, dir) {
  try {
    const fs = ctx.realpathFs && typeof ctx.realpathFs.realpath === "function" ? ctx.realpathFs : { realpath };
    const s = await shownPath({ path: dir, profileDir: profileOf(ctx), fs });
    return typeof s === "string" ? s : undefined;
  } catch {
    return undefined;
  }
}

/** ffmpeg 인자 — FLAC 원음 → MP3 320kbps, 표지가 있으면 ID3 표지로 넣는다(0.6.8). 원음이 이미 MP3면 소리는 그대로 복사. */
export function mp3Args(src, dest, art = null) {
  const already = path.extname(src).toLowerCase() === ".mp3";
  const audio = already ? ["-codec:a", "copy"] : ["-codec:a", "libmp3lame", "-b:a", "320k", "-ar", "48000"];
  if (!art) return ["-y", "-hide_banner", "-loglevel", "error", "-i", src, ...audio, dest];
  const cover = path.extname(art).toLowerCase() === ".webp" ? "png" : "copy"; // ID3는 webp를 못 담아 png로
  return [
    "-y", "-hide_banner", "-loglevel", "error", "-i", src, "-i", art,
    "-map", "0:a", "-map", "1:v", ...audio,
    "-c:v", cover, "-id3v2_version", "3", "-metadata:s:v", "title=Album cover", "-metadata:s:v", "comment=Cover (front)", "-disposition:v", "attached_pic",
    dest,
  ];
}

/**
 * ffmpeg 인자 — FLAC 원음에 표지를 넣는다(0.7.4, B-7). 소리는 그대로 복사하고 표지 그림만 FLAC 그림 칸(앞표지)에 넣는다.
 * FLAC 그림 칸은 png·jpeg만 받아 webp는 png로 바꾼다.
 */
export function flacCoverArgs(src, dest, art) {
  const cover = path.extname(art).toLowerCase() === ".webp" ? "png" : "copy";
  return [
    "-y", "-hide_banner", "-loglevel", "error", "-i", src, "-i", art,
    "-map", "0:a", "-map", "1:v", "-c:a", "copy",
    "-c:v", cover, "-disposition:v", "attached_pic", "-metadata:s:v", "title=Album cover", "-metadata:s:v", "comment=Cover (front)",
    dest,
  ];
}

/** ffmpeg로 임시 파일에 만든 뒤 이름을 바꾼다. 끝나면 true. */
function runFfmpeg(args, tmp, dest) {
  return new Promise((resolve) => {
    const child = spawn("ffmpeg", args, { windowsHide: true });
    child.on("error", () => resolve(false));
    child.on("close", async (code) => {
      if (code !== 0) return resolve(false);
      try {
        await rename(tmp, dest);
        resolve(true);
      } catch {
        resolve(false);
      }
    });
  });
}

/** MP3 만들기(ffmpeg). 끝나면 true. */
const toMp3 = (src, dest, art = null) => runFfmpeg(mp3Args(src, dest + ".part.mp3", art), dest + ".part.mp3", dest);
/** 표지 넣은 FLAC 만들기(ffmpeg). 끝나면 true. */
const toFlacWithCover = (src, dest, art) => runFfmpeg(flacCoverArgs(src, dest + ".part.flac", art), dest + ".part.flac", dest);

export const GATEWAY_PORT = 47821;
const MAX_BODY = 60 * 1024 * 1024; // 커버 원곡 업로드 상한
const FORWARD = new Map([
  ["POST /release_task", "/release_task"],
  ["POST /query_result", "/query_result"],
  ["GET /v1/audio", "/v1/audio"],
]);

/**
 * @param {{ version: string, getState: () => object, tokens: Set<string>, saveTokens: () => Promise<void>,
 *           acestepPort: number, acestepKey: string, library: ReturnType<typeof import("./library.mjs").createLibrary>,
 *           onPairCode?: (code: string) => void }} ctx
 */
export function createGateway(ctx) {
  let pairCode = newPairCode();
  let failures = 0;
  let lockedUntil = 0;
  ctx.onPairCode?.(pairCode);
  // IMG-P1 PR-A: 새 그림 사이트 범위 — ctx.scoped { origins, tokens(createScopedTokens), queue(failClosed 대기열) }가 있을 때만.
  // 운영 main.mjs는 security.mjs의 SCOPED_SITE_ORIGINS를 전달한다(현재 free-image-studio 한 곳).
  const scopedOrigins = ctx.scoped?.origins ?? [];
  const isScopedOrigin = (o) => !!o && scopedOrigins.includes(o);
  // PR-C: 모델 폴더 옮기기용 일회용 선택 번호(엔진 메모리, 시험은 ctx.picks로 바꿔 끼움)
  const picks = ctx.picks ?? createPickStore();
  const pickerLock = { open: false, holdEpoch: 0 }; // ENGINE-MODEL-ROOT-GATEWAY: 루트·결과 폴더 창 동시에 하나 + 게이트웨이가 관측한 보류 세대

  const json = (res, status, body, origin) => {
    res.writeHead(status, { "Content-Type": "application/json; charset=utf-8", ...corsHeaders(origin, scopedOrigins) });
    res.end(JSON.stringify(body));
  };

  return http.createServer(async (req, res) => {
    const origin = req.headers.origin;
    // 다른 사이트에서 온 요청은 막는다(브라우저 밖 도구는 Origin이 없음 — 상태 확인만 허용).
    if (origin && !isAllowedOrigin(origin, scopedOrigins)) return json(res, 403, { error: "허용되지 않은 사이트입니다." });
    if (req.method === "OPTIONS") {
      res.writeHead(204, corsHeaders(origin, scopedOrigins));
      return res.end();
    }
    const scopedSite = isScopedOrigin(origin);

    const url = new URL(req.url ?? "/", "http://127.0.0.1");
    const key = `${req.method} ${url.pathname}`;

    if (key === "GET /status") {
      return json(res, 200, { name: "AI 무료음악 자동화 엔진", version: ctx.version, ...ctx.getState() }, origin);
    }

    if (key === "POST /pair") {
      if (!origin) return json(res, 403, { error: "사이트에서만 연결할 수 있습니다." });
      if (Date.now() < lockedUntil) return json(res, 429, { error: "잠시 뒤 다시 시도해 주세요." }, origin);
      const body = await readSmall(req).catch(() => null);
      const code = body && typeof body.code === "string" ? body.code.trim() : "";
      if (!sameSecret(code, pairCode)) {
        failures += 1;
        if (failures >= 5) {
          lockedUntil = Date.now() + 60_000;
          failures = 0;
        }
        return json(res, 401, { error: "연결 코드가 맞지 않습니다. 엔진 창의 6자리 숫자를 확인해 주세요." }, origin);
      }
      failures = 0;
      // 새 그림 사이트: 별도 파일(paired-scoped.json)에 발급 출처·범위와 함께. 같은 출처의 유효한 이전 토큰(prevToken)을
      // 함께 보내면 범위를 이어받고 이전 토큰은 같은 저장에서 폐기(코드 확인은 위에서 이미 끝남 — 이전 토큰만으로는 못 받음)
      if (scopedSite) {
        let issued;
        try {
          issued = await ctx.scoped.tokens.issue({ origin, prevToken: typeof body?.prevToken === "string" ? body.prevToken : undefined });
        } catch (e) {
          return json(res, e?.status ?? 500, { error: e instanceof Error ? e.message : "연결하지 못했습니다." }, origin);
        }
        pairCode = newPairCode();
        ctx.onPairCode?.(pairCode);
        return json(res, 200, { token: issued.token, inherited: issued.inherited }, origin);
      }
      const token = newToken();
      ctx.tokens.add(token);
      await ctx.saveTokens();
      pairCode = newPairCode(); // 한 번 쓴 코드는 바꾼다
      ctx.onPairCode?.(pairCode);
      return json(res, 200, { token }, origin);
    }

    const target = FORWARD.get(key);
    const isLibrary = url.pathname === "/library" || url.pathname.startsWith("/library/");
    const removeMatch = req.method === "POST" ? /^\/engines\/([a-z0-9]{2,20})\/remove$/.exec(url.pathname) : null;
    const isSystem = key === "GET /system" || key === "POST /quality" || !!removeMatch;
    const isQueue = !!ctx.queue && (url.pathname === "/queue" || url.pathname.startsWith("/queue/"));
    const isStorage = !!ctx.storage && ["GET /storage", "POST /storage/remove", "POST /storage/move"].includes(key);
    const isVideo = !!ctx.video && /^\/videos?(\/|$)/.test(url.pathname);
    const isImage = !!ctx.imageArt && /^\/image-(models|art)(\/|$)/.test(url.pathname);
    const isImageSystem = key === "GET /image-system"; // PR-C: 새 그림 사이트 범위에서만 처리(아래 분기), 그 밖 출처는 403/404
    // ENGINE-MODEL-ROOT-GATEWAY: 루트 통째로·그림 결과 폴더 — 필요한 함수를 다 갖춘 실행기(ctx.modelRoot)가 주입됐을 때만 있는 주소(없으면 0.8.8처럼 404)
    const isModelRoot = key === "GET /image-output" || (req.method === "POST" && MODEL_ROOT_POSTS.has(url.pathname));
    if (isModelRoot && !hasModelRoot(ctx)) return json(res, 404, { error: "없는 주소입니다." }, origin);
    const isRevoke = key === "POST /pair/revoke"; // 0.9.0: 새 그림 사이트 범위 전용(그 밖 출처는 404)
    if (!target && !isLibrary && !isSystem && !isQueue && !isStorage && !isVideo && !isImage && !isImageSystem && !isModelRoot && !isRevoke) return json(res, 404, { error: "없는 주소입니다." }, origin);
    // 영상 재생(<video>)은 머리글을 못 붙여 주소의 t=토큰도 받는다(GET 파일만, 0.6.9)
    const fileView = req.method === "GET" && /^\/videos\/[0-9a-f-]{36}\/file$/.test(url.pathname);
    const token = bearer(req.headers.authorization) ?? (fileView ? url.searchParams.get("t") : null);
    // 새 그림 사이트는 자기 출처에서 발급한 새 범위 토큰만(기존 토큰은 안 됨, 기록 파일이 깨졌으면 모두 「연결 필요」)
    if (scopedSite) {
      const scope = token ? ctx.scoped.tokens.scopeOf(token, origin) : null;
      if (!scope) return json(res, 401, { error: "PC 연결이 필요합니다.", needPair: true }, origin);
      if (!scopedImageAllows(req.method, url.pathname)) return json(res, 403, { error: "이 사이트에서는 내 PC 그림 기능만 쓸 수 있습니다." }, origin);
      // 0.9.0: 「연결 끊기」 — 요청에 쓴 그 토큰 하나만 지운다. 저장에 실패하면 토큰은 남기고 500
      if (isRevoke) {
        try {
          return (await ctx.scoped.tokens.revoke(token, origin)) ? json(res, 200, { revoked: true }, origin) : json(res, 401, { error: "PC 연결이 필요합니다.", needPair: true }, origin);
        } catch (e) {
          return json(res, e?.status === 503 ? 503 : 500, { error: "연결을 끊지 못했습니다. 엔진 창을 확인해 주세요." }, origin);
        }
      }
      if (isImageSystem) {
        if (!ctx.imageSystemPublic) return json(res, 501, { error: "이 엔진은 PC 검사를 지원하지 않습니다." }, origin);
        try {
          return json(res, 200, await ctx.imageSystemPublic(), origin);
        } catch {
          return json(res, 500, { error: "PC 정보를 읽지 못했습니다." }, origin);
        }
      }
      if (isModelRoot) return handleScopedModelRoot(req, res, url, origin, ctx, json, { scope, token, picks, pickerLock });
      if (url.pathname === "/image-models/pick-folder" || url.pathname === "/image-models/folder") return handleScopedFolder(req, res, url, origin, ctx, json, { scope, token, picks });
      // 그림 모델의 실제 폴더는 같은 상태에서 읽되, 프로필 이름을 가린 표시용 문자열만 보낸다.
      if (key === "GET /image-models") {
        try {
          const state = await ctx.imageArt.state();
          const all = url.searchParams.get("families") === "all"; // 0.9.2: 기능 「image-families」를 아는 화면만 새 계열을 받는다
          const pub = publicImageModels(all ? state : legacyImageState(state), { extended: all });
          const view = await readModelRootView(ctx);
          const stable = typeof ctx.modelRootView !== "function" || (view?.busy === false && !view.hold);
          const [root, folderShown] = await Promise.all([
            rootCardOf(ctx, view),
            stable && !pub.moving && typeof state?.dir === "string" ? shownOf(ctx, state.dir) : undefined,
          ]);
          return json(res, 200, { ...pub, ...(root && { root }), ...(folderShown && { folderShown }) }, origin);
        } catch {
          return json(res, 500, { error: "그림 모델 상태를 읽지 못했습니다." }, origin);
        }
      }
      // PR-C: 그림 모델 지우기 — 그림 작업 중·옮기는 중이면 409, 오류는 고정 문구(파일 경로를 내보내지 않음). 공용 처리는 바꾸지 않는다
      if (req.method === "DELETE" && isImage) {
        if (ctx.imageArt.isMoving?.()) return json(res, 409, { error: "그림 모델 폴더를 옮기는 중입니다. 끝난 뒤에 지워 주세요." }, origin);
        if (artBusyIn(ctx)) return json(res, 409, { error: "그림 작업이 끝난 뒤에 지울 수 있습니다." }, origin);
        try {
          const ok = await ctx.imageArt.remove(decodeURIComponent(url.pathname.split("/")[2] || ""));
          return ok ? json(res, 200, { ok: true }, origin) : json(res, 404, { error: "없는 그림 모델입니다." }, origin);
        } catch {
          return json(res, 500, { error: "그림 모델을 지우지 못했습니다. 엔진 창을 확인해 주세요." }, origin);
        }
      }
      if (isImage && url.pathname.startsWith("/image-art/")) return handleScopedArt(req, res, url, origin, ctx, json, scope);
      if (isImage) return handleImage(req, res, url, origin, ctx, json);
      if (isQueue) return handleScopedQueue(req, res, url, origin, ctx, json, scope);
      return json(res, 404, { error: "없는 주소입니다." }, origin);
    }
    if (isRevoke) return json(res, 404, { error: "없는 주소입니다." }, origin);
    // PR-C 후속: 그림용 PC 검사는 새 그림 사이트 범위 전용 — 음악·기존 이미지 자동화·출처 없는 요청은 여기서 닫는다(음악 엔진으로 넘기지 않음)
    if (isImageSystem || isModelRoot) return json(res, 403, { error: "이 주소는 새 그림 사이트에서만 쓸 수 있습니다." }, origin);
    if (!token || ![...ctx.tokens].some((t) => sameSecret(t, token))) {
      return json(res, 401, { error: "PC 연결이 필요합니다.", needPair: true }, origin);
    }
    // 0.8.1: 이미지 자동화는 그림 기능만(보관함·지우기·저장 공간 등은 음악 사이트에서만)
    const imageOnly = origin === IMAGE_SITE;
    if (imageOnly && !imageSiteAllows(req.method, url.pathname)) return json(res, 403, { error: "이미지 자동화에서는 내 PC 그림 기능만 쓸 수 있습니다." }, origin);
    if (isLibrary) return handleLibrary(req, res, url, origin, ctx, json);
    if (isVideo) return handleVideo(req, res, url, origin, ctx, json);
    if (isImage) return handleImage(req, res, url, origin, ctx, json);
    // 작업 대기열 — 엔진이 준비 중이어도 넣어 둘 수 있다(준비되면 차례로 만든다)
    if (isQueue) return handleQueue(req, res, url, origin, ctx, json, imageOnly);
    // 저장 공간(0.5.0) — GET /storage 항목·크기·남은 공간 · POST /storage/remove { id } · POST /storage/move { path, mode: "move"|"fresh" }
    if (isStorage) {
      try {
        if (key === "GET /storage") return json(res, 200, await ctx.storage.report(), origin);
        const body = await readSmall(req).catch(() => null);
        if (key === "POST /storage/move" && (await settingsLocked(ctx))) return json(res, 409, { error: SETTINGS_LOCK_MESSAGE }, origin);
        const r = key === "POST /storage/remove" ? await ctx.storage.remove(typeof body?.id === "string" ? body.id : "") : await ctx.storage.move(typeof body?.path === "string" ? body.path : "", body?.mode);
        return r.ok ? json(res, 200, r, origin) : json(res, r.status, { error: r.error }, origin);
      } catch (e) {
        return json(res, 500, { error: `저장 공간을 처리하지 못했습니다. ${e.message}` }, origin);
      }
    }
    // PC 검사(다시 검사할 때마다 새로 읽음)·음악 모델 구성 바꾸기 — 엔진이 준비 중이어도 된다
    if (key === "GET /system") {
      try {
        return json(res, 200, await ctx.systemReport(), origin);
      } catch (e) {
        return json(res, 500, { error: `PC 정보를 읽지 못했습니다. ${e.message}` }, origin);
      }
    }
    // 받은 추가 엔진 모델·실행 환경 지우기(0.4.0) — POST /engines/<id>/remove
    if (removeMatch) {
      const r = (await ctx.removeEngine?.(removeMatch[1])) ?? { ok: false, status: 404, error: "없는 주소입니다." };
      return r.ok ? json(res, 200, { ok: true }, origin) : json(res, r.status, { error: r.error }, origin);
    }
    if (key === "POST /quality") {
      const body = await readSmall(req).catch(() => null);
      if (await settingsLocked(ctx)) return json(res, 409, { error: SETTINGS_LOCK_MESSAGE }, origin);
      const r = await ctx.setQuality(typeof body?.tier === "string" ? body.tier : "");
      return r.ok ? json(res, 200, r, origin) : json(res, r.status, { error: r.error }, origin);
    }
    if (!ctx.getState().ready) return json(res, 503, { error: "엔진을 준비하는 중입니다." }, origin);
    if (Number(req.headers["content-length"] ?? 0) > MAX_BODY) return json(res, 413, { error: "파일이 너무 큽니다(60MB까지)." }, origin);

    const headers = { authorization: `Bearer ${ctx.acestepKey}` };
    if (req.headers["content-type"]) headers["content-type"] = req.headers["content-type"];
    if (req.headers["content-length"]) headers["content-length"] = req.headers["content-length"];
    const up = http.request(
      { host: "127.0.0.1", port: ctx.acestepPort, method: req.method, path: target + url.search, headers },
      (r) => {
        const out = { ...corsHeaders(origin) };
        for (const h of ["content-type", "content-length", "content-disposition"]) if (r.headers[h]) out[h] = r.headers[h];
        res.writeHead(r.statusCode ?? 502, out);
        r.pipe(res);
      }
    );
    up.on("error", () => json(res, 502, { error: "음악 엔진이 응답하지 않습니다. 엔진 창을 확인해 주세요." }, origin));
    req.pipe(up);
  });
}

/**
 * 내 PC 보관함(library.mjs) — 토큰 확인을 마친 요청만 온다.
 *  GET /library            → { ids: [...], formats: {id: ext}, dir } 이 PC에 있는 곡 번호·원음 형식·저장 폴더
 *  POST /library/save      { id, file, title } → ACE-Step 결과(/v1/audio?…)를 받아 「제목.mp3」로 보관
 *  GET /library/browse?path= → { path, parent, dirs } (path 없으면 자주 쓰는 폴더·드라이브) — 사이트 안 한글 폴더 고르기
 *  POST /library/mkdir     { parent, name } → { path } 새 폴더
 *  POST /library/pick-folder → { path|null } PC에 윈도우 기본 폴더 창(0.1.2 화면용, 지금은 안 씀)
 *  POST /library/folder    { path, move, titles } → 저장 폴더 바꾸기(기존 노래 옮기기 선택)
 *  POST /library/reveal    → 저장 폴더를 탐색기로 열기
 *  GET /library/<id>       → 음원(원음 FLAC 등, x-audio-format 머리글) · ?format=mp3 → MP3 320kbps(ffmpeg 필요)
 *  DELETE /library/<id>    → 지우기
 */
async function handleLibrary(req, res, url, origin, ctx, json) {
  const lib = ctx.library;
  const rest = url.pathname.slice("/library".length).replace(/^\//, "");

  if (req.method === "GET" && !rest) {
    const ids = await lib.list();
    const formats = Object.fromEntries(ids.map((id) => [id, path.extname(lib.pathOf(id) ?? "").slice(1).toLowerCase() || "mp3"]));
    const arts = [];
    for (const id of ids) if (await lib.artOf(id)) arts.push(id); // 표지가 있는 곡(0.6.8)
    return json(res, 200, { ids, formats, arts, dir: lib.dir }, origin);
  }

  // 앨범 그림(0.7.3) — GET /library/albums → { ids } · GET/POST/DELETE /library/albums/<앨범 번호>
  if (rest === "albums" && req.method === "GET") return json(res, 200, { ids: await lib.listAlbums() }, origin);
  const albumMatch = /^albums\/([0-9a-f-]{36})$/.exec(rest);
  if (albumMatch && isTrackId(albumMatch[1])) {
    const id = albumMatch[1];
    if (req.method === "GET") {
      const f = await lib.albumFile(id);
      if (!f) return json(res, 404, { error: "이 PC에 이 앨범 그림이 없습니다." }, origin);
      const s = await stat(f);
      res.writeHead(200, { "content-type": ART_TYPES[path.extname(f).slice(1).toLowerCase()] ?? "image/png", "content-length": s.size, ...corsHeaders(origin) });
      return createReadStream(f).pipe(res);
    }
    if (req.method === "POST") {
      const body = await readSmall(req, 12 * 1024 * 1024).catch(() => null);
      const mime = typeof body?.mimeType === "string" ? body.mimeType : "image/png";
      const ext = mime === "image/jpeg" ? "jpg" : mime === "image/webp" ? "webp" : "png";
      const bytes = typeof body?.base64 === "string" ? Buffer.from(body.base64, "base64") : null;
      if (!bytes?.length || bytes.length > 9 * 1024 * 1024) return json(res, 400, { error: "그림 파일이 올바르지 않습니다(9MB까지)." }, origin);
      try {
        return json(res, 200, { ok: true, path: await lib.saveAlbum(id, bytes, ext) }, origin);
      } catch {
        return json(res, 500, { error: "앨범 그림을 저장하지 못했습니다. 디스크 공간을 확인해 주세요." }, origin);
      }
    }
    if (req.method === "DELETE") return json(res, 200, { ok: true, removed: await lib.removeAlbum(id) }, origin);
  }

  // 곡 표지 바꾸기(0.6.9) — POST /library/<id>/art { base64, mimeType } (사이트가 1:1·형식·크기를 먼저 확인)
  const setArtMatch = req.method === "POST" ? /^([0-9a-f-]{36})\/art$/.exec(rest) : null;
  if (setArtMatch && isTrackId(setArtMatch[1])) {
    const body = await readSmall(req, 12 * 1024 * 1024).catch(() => null);
    const mime = typeof body?.mimeType === "string" ? body.mimeType : "image/png";
    const ext = mime === "image/jpeg" ? "jpg" : mime === "image/webp" ? "webp" : "png";
    const bytes = typeof body?.base64 === "string" ? Buffer.from(body.base64, "base64") : null;
    if (!bytes?.length || bytes.length > 9 * 1024 * 1024) return json(res, 400, { error: "그림 파일이 올바르지 않습니다(9MB까지)." }, origin);
    try {
      const saved = await lib.setArt(setArtMatch[1], bytes, ext);
      if (!saved) return json(res, 404, { error: "이 PC에 이 곡의 음원이 없어 표지를 붙일 수 없습니다." }, origin);
      return json(res, 200, { ok: true, path: saved }, origin);
    } catch {
      return json(res, 500, { error: "표지를 저장하지 못했습니다. 디스크 공간을 확인해 주세요." }, origin);
    }
  }

  // 곡 파형(0.6.9) — GET /library/<id>/waveform → { peaks(1600칸, 0~1), duration }
  const waveMatch = req.method === "GET" ? /^([0-9a-f-]{36})\/waveform$/.exec(rest) : null;
  if (waveMatch && isTrackId(waveMatch[1])) {
    const p = await lib.fileOf(waveMatch[1]);
    if (!p) return json(res, 404, { error: "이 PC에 이 곡의 음원이 없습니다." }, origin);
    try {
      // 바꾼 WAV는 MP3 변환 보관 폴더 안 임시 폴더에 잠깐 두고 지운다
      const w = await audioWaveform(p, { ffmpeg: ctx.ffmpeg ? "ffmpeg" : null, tmpDir: ctx.mp3CacheDir });
      return json(res, 200, { peaks: w.peaks.map((v) => Math.round(v * 1000) / 1000), duration: w.duration }, origin);
    } catch (e) {
      return json(res, 422, { error: e instanceof Error ? e.message : "파형을 읽지 못했습니다." }, origin);
    }
  }

  // Stem 분리 결과(0.6.9) — GET /library/<id>/stems → { stems: [{ id, mode, createdAt, dir, files:[{label,size,missing}] }] }
  //   GET /library/<id>/stems/<stemId>/<n> → n번째 트랙 WAV · DELETE /library/<id>/stems/<stemId> → 지우기(「Stem」 폴더 안 파일만)
  const stemMatch = /^([0-9a-f-]{36})\/stems(?:\/([0-9a-f-]{36})(?:\/(\d+))?)?$/.exec(rest);
  if (stemMatch && isTrackId(stemMatch[1]) && ctx.stems) {
    const [, sourceId, stemId, n] = stemMatch;
    if (req.method === "GET" && !stemId) return json(res, 200, { stems: await ctx.stems.listFor(sourceId) }, origin);
    if (req.method === "GET" && stemId && n !== undefined) {
      const f = await ctx.stems.fileOf(stemId, Number(n));
      if (!f) return json(res, 404, { error: "Stem 파일이 없습니다(옮기거나 지웠을 수 있음)." }, origin);
      const s = await stat(f.file);
      res.writeHead(200, { "content-type": "audio/wav", "content-length": s.size, ...corsHeaders(origin) });
      return createReadStream(f.file).pipe(res);
    }
    if (req.method === "DELETE" && stemId && n === undefined) {
      return (await ctx.stems.remove(stemId)) ? json(res, 200, { ok: true }, origin) : json(res, 404, { error: "그 분리 결과를 찾지 못했습니다." }, origin);
    }
  }

  // 곡 표지 그림(0.6.8) — GET /library/<id>/art
  const artMatch = req.method === "GET" ? /^([0-9a-f-]{36})\/art$/.exec(rest) : null;
  if (artMatch && isTrackId(artMatch[1])) {
    const art = await lib.artOf(artMatch[1]);
    if (!art) return json(res, 404, { error: "이 곡의 표지 그림이 없습니다." }, origin);
    const s = await stat(art);
    res.writeHead(200, { "content-type": ART_TYPES[path.extname(art).slice(1).toLowerCase()] ?? "image/png", "content-length": s.size, ...corsHeaders(origin) });
    return createReadStream(art).pipe(res);
  }

  // 저장 폴더: 고르기 창(PC에 뜸) → 바꾸기(기존 노래 옮기기 선택) · 탐색기로 열기
  if (req.method === "POST" && rest === "pick-folder") {
    try {
      return json(res, 200, { path: await pickFolder(lib.dir) }, origin);
    } catch (e) {
      return json(res, 501, { error: e.message }, origin);
    }
  }
  if (req.method === "GET" && rest === "browse") {
    const dir = url.searchParams.get("path") ?? "";
    try {
      return json(res, 200, dir ? await browseDir(dir) : await browseRoots(), origin);
    } catch (e) {
      return json(res, 400, { error: e.message }, origin);
    }
  }
  if (req.method === "POST" && rest === "mkdir") {
    const body = await readSmall(req).catch(() => null);
    try {
      return json(res, 200, { path: await makeDir(body?.parent, body?.name) }, origin);
    } catch (e) {
      return json(res, 400, { error: e.message }, origin);
    }
  }
  if (req.method === "POST" && rest === "folder") {
    const body = await readSmall(req, 256 * 1024).catch(() => null);
    try {
      const r = await lib.setDir(body?.path, { move: body?.move === true, titles: body?.titles && typeof body.titles === "object" ? body.titles : {} });
      return json(res, 200, r, origin);
    } catch (e) {
      return json(res, 400, { error: `그 폴더를 쓸 수 없습니다. ${e.message}` }, origin);
    }
  }
  if (req.method === "POST" && rest === "reveal") {
    await mkdir(lib.dir, { recursive: true });
    await revealFolder(lib.dir);
    return json(res, 200, { ok: true }, origin);
  }

  // 앨범 그림(엔진 0.6.7, 2026-11-05): 사이트가 회원 본인 Gemini 키로 만든 그림을 노래 저장 폴더에 「곡 제목.png」로
  if (req.method === "POST" && rest === "art") {
    const body = await readSmall(req, 12 * 1024 * 1024).catch(() => null);
    const title = typeof body?.title === "string" ? body.title : "";
    const mime = typeof body?.mimeType === "string" ? body.mimeType : "image/png";
    const ext = mime === "image/jpeg" ? "jpg" : mime === "image/webp" ? "webp" : "png";
    const bytes = typeof body?.base64 === "string" ? Buffer.from(body.base64, "base64") : null;
    if (!bytes?.length || bytes.length > 9 * 1024 * 1024) return json(res, 400, { error: "그림 파일이 올바르지 않습니다." }, origin);
    try {
      return json(res, 200, { ok: true, path: await lib.saveArt(bytes, title, ext) }, origin);
    } catch {
      return json(res, 500, { error: "노래 저장 폴더에 그림을 저장하지 못했습니다. 디스크 공간을 확인해 주세요." }, origin);
    }
  }

  if (req.method === "POST" && rest === "save") {
    const body = await readSmall(req).catch(() => null);
    const id = body?.id;
    const title = typeof body?.title === "string" ? body.title : "";
    const file = typeof body?.file === "string" ? body.file : "";
    if (!isTrackId(id) || !file.startsWith("/v1/audio?")) return json(res, 400, { error: "곡 번호나 음원 주소가 올바르지 않습니다." }, origin);
    if (!ctx.getState().ready) return json(res, 503, { error: "엔진을 준비하는 중입니다." }, origin);
    try {
      const r = await fetch(`http://127.0.0.1:${ctx.acestepPort}${file}`, { headers: { authorization: `Bearer ${ctx.acestepKey}` } });
      if (!r.ok) return json(res, 502, { error: "음악 엔진에서 음원을 찾지 못했습니다(오래돼 지워졌을 수 있음)." }, origin);
      const saved = await lib.save(id, Buffer.from(await r.arrayBuffer()), title, extOfAudioRef(file));
      return json(res, 200, { ok: true, path: saved }, origin);
    } catch {
      return json(res, 500, { error: "보관 폴더에 저장하지 못했습니다. 디스크 공간을 확인해 주세요." }, origin);
    }
  }

  if (!isTrackId(rest)) return json(res, 404, { error: "없는 주소입니다." }, origin);

  if (req.method === "GET") {
    const f = await lib.open(rest);
    if (!f) return json(res, 404, { error: "이 PC에 이 곡의 음원이 없습니다." }, origin);
    // MP3로 달라고 하면 무손실 원음에서 320kbps로 바꿔 준다(한 번 바꾼 것은 다시 씀).
    // 표지가 있으면 MP3 안에 넣는다(0.6.8) — 표지를 바꾸면 파일 시각이 달라져 새로 만든다.
    const art = url.searchParams.get("format") === "mp3" ? await lib.artOf(rest) : null;
    if (url.searchParams.get("format") === "mp3" && f.ext !== "mp3" && !ctx.ffmpeg) {
      f.stream.destroy();
      return json(res, 501, { error: "이 PC에 MP3 변환 도구(ffmpeg)가 없어 FLAC 원음만 받을 수 있습니다." }, origin);
    }
    if (url.searchParams.get("format") === "mp3" && (f.ext !== "mp3" || art) && ctx.ffmpeg) {
      f.stream.destroy();
      const artTime = art ? Math.round((await stat(art)).mtimeMs) : 0;
      const cached = path.join(ctx.mp3CacheDir, `${rest}${art ? `-c${artTime}` : ""}.mp3`);
      const have = await stat(cached).then(() => true, () => false);
      if (!have) {
        await mkdir(ctx.mp3CacheDir, { recursive: true });
        if (!(await toMp3(lib.pathOf(rest), cached, art))) return json(res, 500, { error: "MP3로 바꾸지 못했습니다." }, origin);
      }
      const s = await stat(cached);
      res.writeHead(200, { "content-type": "audio/mpeg", "content-length": s.size, ...corsHeaders(origin) });
      return createReadStream(cached).pipe(res);
    }
    // 원음 내려받기(?cover=1, 0.7.4 B-7): FLAC이고 표지가 있으면 표지를 넣은 FLAC을 한 번 만들어 다시 쓴다(재생·보내기는 원음 그대로)
    if (url.searchParams.get("cover") === "1" && f.ext === "flac" && ctx.ffmpeg) {
      const flacArt = await lib.artOf(rest);
      if (flacArt) {
        f.stream.destroy();
        const artTime = Math.round((await stat(flacArt)).mtimeMs);
        const cached = path.join(ctx.mp3CacheDir, `${rest}-c${artTime}.flac`);
        const have = await stat(cached).then(() => true, () => false);
        if (!have) {
          await mkdir(ctx.mp3CacheDir, { recursive: true });
          if (!(await toFlacWithCover(lib.pathOf(rest), cached, flacArt))) return json(res, 500, { error: "FLAC에 표지를 넣지 못했습니다. [MP3]로 받거나 잠시 뒤 다시 시도해 주세요." }, origin);
        }
        const s = await stat(cached);
        res.writeHead(200, { "content-type": AUDIO_TYPES.flac ?? "audio/flac", "content-length": s.size, "x-audio-format": "flac", ...corsHeaders(origin) });
        return createReadStream(cached).pipe(res);
      }
    }
    res.writeHead(200, { "content-type": AUDIO_TYPES[f.ext] ?? "audio/mpeg", "content-length": f.size, "x-audio-format": f.ext, ...corsHeaders(origin) });
    return f.stream.pipe(res);
  }
  if (req.method === "DELETE") {
    const r = await lib.remove(rest);
    for (const f of await readdir(ctx.mp3CacheDir).catch(() => [])) if (f.startsWith(rest)) await rm(path.join(ctx.mp3CacheDir, f), { force: true });
    // skipped: 보관함 밖·모델 폴더·링크라서 지우지 않고 남긴 파일(0.6.9)
    return json(res, 200, { ok: true, removed: r.removed, skipped: r.skipped }, origin);
  }
  return json(res, 404, { error: "없는 주소입니다." }, origin);
}

/**
 * 플레이리스트 영상(0.6.9, video.mjs) — 토큰 확인을 마친 요청만 온다.
 *  POST   /video                     { title, template, tracks:[{id,title}], options } → { session } (음원 분석 시작)
 *  GET    /video/<sid>               → 작업 상태(분석 → 화면이 그림 → 담기 → 완성)
 *  GET    /video/<sid>/analysis/<i>  → i번째 곡 분석(JSON, 화면이 스펙트럼을 그림)
 *  POST   /video/<sid>/chunk         H.264 조각(본문 그대로, X-Offset: 지금까지 보낸 크기) → { written }
 *  POST   /video/<sid>/finish        { frames, written, hardware, codec } → 담기·반복·검증 시작
 *  POST   /video/<sid>/cancel
 *  GET    /videos                    → { videos, dir } 이 PC에서 만든 영상(회원 PC에만 기록)
 *  GET    /videos/<vid>/file         → 영상 파일(Range 지원)
 *  POST   /videos/reveal             → 영상 폴더 열기
 *  DELETE /videos/<vid>?file=1       → 목록에서 지우기(file=1이면 파일도)
 */
async function handleVideo(req, res, url, origin, ctx, json) {
  const v = ctx.video;
  const parts = url.pathname.split("/").filter(Boolean);
  const uuid = (s) => typeof s === "string" && /^[0-9a-f-]{36}$/.test(s);
  try {
    if (parts[0] === "videos") {
      if (req.method === "GET" && parts.length === 1) return json(res, 200, { videos: await v.list(), dir: v.outDir }, origin);
      if (req.method === "POST" && parts[1] === "reveal" && parts.length === 2) {
        await mkdir(v.outDir, { recursive: true });
        await revealFolder(v.outDir);
        return json(res, 200, { ok: true }, origin);
      }
      if (!uuid(parts[1])) return json(res, 404, { error: "없는 주소입니다." }, origin);
      if (req.method === "GET" && parts[2] === "file" && parts.length === 3) {
        const file = await v.fileOf(parts[1]);
        if (!file) return json(res, 404, { error: "영상 파일이 없습니다(옮기거나 지웠을 수 있음)." }, origin);
        const size = (await stat(file)).size;
        const type = file.toLowerCase().endsWith(".mov") ? "video/quicktime" : "video/mp4";
        const m = /^bytes=(\d*)-(\d*)$/.exec(req.headers.range ?? "");
        if (m && (m[1] || m[2])) {
          const start = m[1] ? Number(m[1]) : Math.max(0, size - Number(m[2]));
          const end = m[1] && m[2] ? Math.min(size - 1, Number(m[2])) : size - 1;
          if (start > end || start >= size) {
            res.writeHead(416, { "content-range": `bytes */${size}`, ...corsHeaders(origin) });
            return res.end();
          }
          res.writeHead(206, { "content-type": type, "content-length": end - start + 1, "content-range": `bytes ${start}-${end}/${size}`, "accept-ranges": "bytes", ...corsHeaders(origin) });
          return createReadStream(file, { start, end }).pipe(res);
        }
        res.writeHead(200, { "content-type": type, "content-length": size, "accept-ranges": "bytes", ...corsHeaders(origin) });
        return createReadStream(file).pipe(res);
      }
      if (req.method === "DELETE" && parts.length === 2) {
        const r = await v.remove(parts[1], { removeFile: url.searchParams.get("file") === "1" });
        return r.ok ? json(res, 200, r, origin) : json(res, r.status, { error: r.error }, origin);
      }
      return json(res, 404, { error: "없는 주소입니다." }, origin);
    }

    // /video …
    if (req.method === "POST" && parts.length === 1) {
      const body = await readSmall(req, 256 * 1024).catch(() => null);
      const r = await v.start(body);
      return r.ok ? json(res, 200, { session: r.session }, origin) : json(res, r.status, { error: r.error }, origin);
    }
    const sid = parts[1];
    if (!uuid(sid)) return json(res, 404, { error: "없는 주소입니다." }, origin);
    if (req.method === "GET" && parts.length === 2) {
      const s = v.get(sid);
      return s ? json(res, 200, { session: s }, origin) : json(res, 404, { error: "그 영상 작업을 찾지 못했습니다(엔진을 다시 켰으면 처음부터 만들어 주세요)." }, origin);
    }
    if (req.method === "GET" && parts[2] === "analysis" && parts.length === 4) {
      const text = await v.analysis(sid, Number(parts[3]));
      if (text === null) return json(res, 404, { error: "곡 분석이 없습니다." }, origin);
      res.writeHead(200, { "content-type": "application/json; charset=utf-8", ...corsHeaders(origin) });
      return res.end(text);
    }
    if (req.method === "POST" && parts[2] === "chunk" && parts.length === 3) {
      const offset = Number(req.headers["x-offset"]);
      if (!Number.isSafeInteger(offset) || offset < 0) return json(res, 400, { error: "조각 위치가 올바르지 않습니다." }, origin);
      const bytes = await readRaw(req, 32 * 1024 * 1024).catch(() => null);
      if (!bytes?.length) return json(res, 400, { error: "조각이 비었거나 너무 큽니다(32MB까지)." }, origin);
      const r = await v.append(sid, offset, bytes);
      return r.ok ? json(res, 200, { written: r.written }, origin) : json(res, r.status, { error: r.error, written: r.written }, origin);
    }
    if (req.method === "POST" && parts[2] === "finish" && parts.length === 3) {
      const body = await readSmall(req).catch(() => null);
      const r = await v.finish(sid, { frames: body?.frames, written: body?.written, hardware: body?.hardware === true, codec: body?.codec });
      return r.ok ? json(res, 200, { session: r.session }, origin) : json(res, r.status, { error: r.error }, origin);
    }
    if (req.method === "POST" && parts[2] === "cancel" && parts.length === 3) {
      await v.cancel(sid);
      return json(res, 200, { ok: true }, origin);
    }
  } catch (e) {
    return json(res, 500, { error: e instanceof Error ? e.message : "영상 요청을 처리하지 못했습니다." }, origin);
  }
  return json(res, 404, { error: "없는 주소입니다." }, origin);
}

async function readRaw(req, max) {
  let size = 0;
  const chunks = [];
  for await (const c of req) {
    size += c.length;
    if (size > max) throw new Error("too large");
    chunks.push(c);
  }
  return Buffer.concat(chunks);
}

const QUEUE_KINDS = new Set(["text2music", "cover", "repaint", "master", "stems", "align", "art"]);

/**
 * 내 PC 앨범 그림(0.7.0)
 *  GET    /image-models               → 판 목록·상태·추천·받아 둔 판·기본 판
 *  POST   /image-models/<id>/default  → 기본 판으로
 *  DELETE /image-models/<id>          → 받아 둔 판 지우기(다른 판이 같이 쓰는 파일은 남김)
 *  GET    /image-art/<작업 번호>        → 그린 PNG(하루 보관)
 *  POST   /image-models/folder        { path, mode: "move"|"fresh" } → 그림 모델만 다른 폴더로(0.7.1, 뒤에서 옮김 — GET의 moving)
 */
// ── IMG-P1 PR-A 새 그림 사이트 범위 ─────────────────────────────
const CLIENT_REQUEST_ID = /^[A-Za-z0-9-]{8,64}$/;
/** 이 범위의 작업인지 — 남의 범위·기존 범위 작업은 「없는 작업」으로 답해 있는지도 알리지 않는다 */
const ownedBy = (origin, scope) => (j) => !!j && j.site === origin && j.scope === scope;

/** GET /image-art/<번호> — 자기 범위 작업의 결과만, results-scoped 폴더에서 */
async function handleScopedArt(req, res, url, origin, ctx, json, scope) {
  const id = decodeURIComponent(url.pathname.split("/").filter(Boolean)[1] || "");
  if (req.method !== "GET" || !/^[0-9a-f-]{36}$/.test(id)) return json(res, 404, { error: "없는 주소입니다." }, origin);
  if (!ownedBy(origin, scope)(ctx.scoped.queue.get(id))) return json(res, 404, { error: "그린 그림이 없습니다." }, origin);
  const buf = await readFile(ctx.imageArt.resultFile(id, true)).catch(() => null);
  if (!buf) return json(res, 404, { error: "그린 그림이 없습니다(하루 지나면 지워집니다)." }, origin);
  res.writeHead(200, { ...corsHeaders(origin, ctx.scoped.origins), "content-type": "image/png", "content-length": buf.length, "cache-control": "no-store" });
  return res.end(buf);
}

/**
 * 새 그림 사이트의 대기열(별도 파일 queue-scoped.json)
 *  GET    /queue                → 자기 범위 작업만
 *  POST   /queue                { kind:"art", title, track, clientRequestId, task:{ prompt, variantId?, width?, height?, seed? } }
 *                                 → 같은 범위·같은 접수 번호·같은 내용이면 기존 작업, 내용이 다르면 409
 *  POST   /queue/<번호>/cancel   · DELETE /queue/<번호> → 자기 범위 작업만, 아니면 404
 * 엔진 0.9.0
 *  POST /queue 응답에 queued: true|false — 넣기 전 거절은 모두 false, 저장 실패는 false + stage:"save"(넣지 않은 것으로 되돌림)
 *  GET  /queue/by-request/<접수 번호> → { job } | { removed: { at, reason: "deleted"|"pruned" } } | 404 (자기 범위만)
 *  POST /queue/pause · /queue/resume → 자기 범위의 대기 작업만 멈춤·재개(만드는 중인 작업은 끝까지), 다시 켜도 유지. GET /queue에 paused
 */
async function handleScopedQueue(req, res, url, origin, ctx, json, scope) {
  const q = ctx.scoped.queue;
  const parts = url.pathname.split("/").filter(Boolean);
  const isAdd = req.method === "POST" && parts.length === 1;
  /** 넣기 전 거절 — queued:false를 붙인다 */
  const reject = (status, error, extra = {}) => json(res, status, { error, queued: false, ...extra }, origin);
  if (q.broken) {
    const error = `작업 기록 파일을 읽지 못해 이 사이트의 작업을 멈췄습니다(${q.broken}). 엔진 창을 확인해 주세요.`;
    return isAdd ? reject(503, error) : json(res, 503, { error }, origin);
  }
  const own = ownedBy(origin, scope);
  try {
    if (req.method === "GET" && parts.length === 1) return json(res, 200, { jobs: q.list(own), paused: q.isPaused(origin, scope) }, origin);
    if (req.method === "GET" && parts[1] === "by-request" && parts.length === 3) {
      const id = decodeURIComponent(parts[2]);
      if (!CLIENT_REQUEST_ID.test(id)) return json(res, 400, { error: "접수 번호가 올바르지 않습니다." }, origin);
      const hit = q.findByRequest(origin, scope, id);
      return hit ? json(res, 200, hit, origin) : json(res, 404, { error: "그 접수 번호의 작업이 없습니다." }, origin);
    }
    if (req.method === "POST" && parts.length === 2 && (parts[1] === "pause" || parts[1] === "resume")) {
      const paused = await q.setPaused(origin, scope, parts[1] === "pause");
      return json(res, 200, { ok: true, paused }, origin);
    }
    if (isAdd) {
      const body = await readSmall(req, 256 * 1024).catch(() => null);
      const meta = parseQueueMeta(body);
      if (!meta || meta.kind !== "art" || !body.task || typeof body.task !== "object") return reject(400, "그림 작업 내용이 올바르지 않습니다.");
      if (!ctx.imageArt) return reject(501, "이 엔진은 내 PC 그림을 그릴 수 없습니다.");
      const clientRequestId = body.clientRequestId;
      if (typeof clientRequestId !== "string" || !CLIENT_REQUEST_ID.test(clientRequestId)) return reject(400, "접수 번호가 올바르지 않습니다.");
      let prompt;
      try {
        prompt = cleanArtPrompt(body.task.prompt);
      } catch (e) {
        return reject(400, e.message);
      }
      const picked = typeof body.task.variantId === "string" ? findImageVariant(body.task.variantId) : null;
      const variantId = picked ? body.task.variantId : undefined;
      const { width, height, seed } = body.task;
      const sized = width !== undefined || height !== undefined;
      if (sized && !(Number.isInteger(width) && Number.isInteger(height) && isImageSize(width, height))) return reject(400, "그릴 수 없는 크기입니다(1024×1024 · 1280×720 · 720×1280).");
      if (seed !== undefined && !(Number.isInteger(seed) && seed >= 0 && seed <= 2147483647)) return reject(400, "시드 값이 올바르지 않습니다.");
      if (picked?.sizes && !variantRenderSize(picked, body.task)) return reject(400, "이 그림 모델이 그릴 수 없는 크기입니다.");
      // 0.9.2: 새 계열 작업은 옛 엔진으로 되돌려도 그 건만 실패하도록 variantKey·promptV2에(V2_PROMPT_PLACEHOLDER 설명은 imageArt.mjs)
      // 0.9.2 비교 생성: installedOnly(true만)는 구성 이름이 필요하고, 옛 엔진이 받기를 시작하지 않게 V2 칸에 담는다
      const installedOnly = body.task.installedOnly === true;
      if (body.task.installedOnly !== undefined && body.task.installedOnly !== true) return reject(400, "installedOnly 값이 올바르지 않습니다.");
      if (installedOnly && !picked) return reject(400, "비교 생성 작업은 이 엔진이 아는 그림 모델 구성을 정해야 합니다.");
      const v2 = picked?.tier || installedOnly ? { prompt: V2_PROMPT_PLACEHOLDER, promptV2: prompt, variantKey: variantId, ...(installedOnly ? { installedOnly: true } : {}) } : { prompt, variantId };
      const task = { ...v2, ...(sized ? { width, height } : {}), ...(seed !== undefined ? { seed } : {}) };
      // 같은 접수 번호가 다른 내용으로 오면 막기 위한 요약(모델 판·설명·크기·시드)
      const digest = createHash("sha256").update(JSON.stringify(installedOnly ? [variantId ?? null, prompt, width ?? null, height ?? null, seed ?? null, "installedOnly"] : [variantId ?? null, prompt, width ?? null, height ?? null, seed ?? null])).digest("hex");
      let job;
      try {
        job = await q.add({ ...meta, task, engine: "art", license: "commercial", site: origin, scope, clientRequestId, digest });
      } catch (e) {
        // 같은 번호 다른 내용(409)·대기열 가득·닫힘(503)·저장 실패(500, stage:"save") — 모두 넣지 않음
        return reject(e?.status ?? 400, e instanceof Error ? e.message : "작업을 넣지 못했습니다.", e?.stage ? { stage: e.stage } : {});
      }
      return json(res, 200, { job, queued: true }, origin);
    }
    const job = parts[1] ? q.get(parts[1]) : null;
    if (!own(job)) return json(res, 404, { error: "그 작업을 찾지 못했습니다." }, origin);
    if (req.method === "POST" && parts[2] === "cancel" && parts.length === 3) {
      await q.cancel(job.id);
      return json(res, 200, { ok: true }, origin);
    }
    if (req.method === "DELETE" && parts.length === 2) {
      return (await q.dismiss(job.id)) ? json(res, 200, { ok: true }, origin) : json(res, 400, { error: "끝난 작업만 지울 수 있습니다." }, origin);
    }
    return json(res, 404, { error: "없는 주소입니다." }, origin);
  } catch (e) {
    return json(res, e?.status ?? 400, { error: e instanceof Error ? e.message : "작업 요청을 처리하지 못했습니다." }, origin);
  }
}

/**
 * PR-C: 새 그림 사이트의 그림 모델 폴더 고르기·옮기기.
 * - POST /image-models/pick-folder → 엔진이 PC에 폴더 창을 띄우고(사람이 고름) { pickId, name, drive }만 돌려준다(전체 경로는 보내지 않음). 취소하면 pickId: null.
 * - POST /image-models/folder { pickId, mode: "move"|"fresh" } → 그 출처·범위·토큰이 발급받은 번호만, 한 번만. 본문의 path는 쓰지 않는다.
 *   그림 작업이 대기·진행 중이거나 이미 옮기는 중이면 409(번호는 쓰지 않고 그대로 둔다).
 */
/** 두 대기열(기존·새 범위) 어느 쪽이든 그림 작업이 대기·진행 중인가 */
function artBusyIn(ctx) {
  const busy = (q) => !!q?.list().some((j) => j.kind === "art" && (j.status === "queued" || j.status === "running"));
  return busy(ctx.queue) || busy(ctx.scoped?.queue);
}

/** 주입 실행기가 필요한 함수를 다 갖췄는가 — 아니면 기능을 광고·사용하지 않는다(주소 404) */
const MODEL_ROOT_FNS = ["pick", "status", "applyRoot", "applyOutput", "openOutput"];
export function hasModelRoot(ctx) {
  const m = ctx?.modelRoot;
  return !!m && typeof m === "object" && MODEL_ROOT_FNS.every((f) => typeof m[f] === "function");
}
/** 회원이 폴더를 다시 골라 재시도해도 되는 확정 실패 사유(계획 단계 거절·자원 부족 — 파일·설정을 바꾸지 않음). needs-check·일반 failed는 제외 */
const RETRYABLE_FAILURES = new Set(["no-space", "no-permission", "missing", "target-not-empty", "sources-overlap", "targets-overlap"]);
const driveOf = (dir) => (typeof dir === "string" ? /^([A-Za-z]):/.exec(dir)?.[1] : undefined);

/**
 * ENGINE-MODEL-ROOT-GATEWAY — 새 그림 사이트의 루트 통째로·그림 결과 폴더(계약 docs/PLAN_20261125_ENGINE_MODEL_ROOT.md 12~14절).
 * 실행기(ctx.modelRoot)가 실제 일을 하고, 여기서는 번호(목적별 1회)·응답 모양만 맡는다. 응답은 모두 normalizeResult를 거친다
 * (경로·원시 오류 미노출, 이름은 마지막 한 칸·드라이브는 글자 하나).
 *   GET  /image-output           → { ok, name, drive, set, underRoot, exists }
 *   POST /image-output/pick      → { ok, pickId|null, name, drive }   (목적 output)
 *   POST /image-models/pick-root → { ok, pickId|null, name, drive }   (목적 root)
 *   POST /image-output { pickId }      → { ok, name, drive, set:true, underRoot }
 *   POST /image-models/root { pickId } → 202 { ok, plan: { steps: [{ kind, method }] } }
 *   POST /image-output/open      → { ok }
 */
async function handleScopedModelRoot(req, res, url, origin, ctx, json, { scope, token, picks, pickerLock }) {
  const mr = ctx.modelRoot;
  const profile = profileOf(ctx);
  const nameOf = (dir) => (folderNameOk(dir, profile) ? dir : undefined); // 사용자 이름이 드러나면 name 칸 생략(normalizeResult가 undefined를 뺌)
  const send = (r, okData, okStatus = 200, shown) => {
    const out = normalizeResult(r, okData);
    if (out.ok && typeof shown === "string") out.shown = shown; // 13-2: normalizeResult 뒤에 붙임(성공 응답만)
    return json(res, out.ok ? okStatus : out.status, out, origin);
  };
  const who = { origin, scope, token };
  const BUSY = { ok: false, status: 409, reason: "busy" };
  // 보류 판정(Master msg_13b74ff3d6c5): 공용 scopedMove 기준으로 「idle」일 때만 뽑기·쓰기 허용 — 진행 중·실패·불명·비객체 move·비객체 상태는 모두 보류(번호 발급·소비 0)
  const holdOf = (st) => {
    if (!st || typeof st !== "object" || Array.isArray(st)) return true;
    const mv = scopedMove(st.move);
    if (mv.state === "idle") return false;
    // 정리를 마친 일반 종료 실패만 회원 수동 재시도 허용(계약 11-3, Master msg_ade27c29e62a):
    // 원인이 확정되고 파일을 바꾸지 않은 사유 + 실행기가 정리 완료를 실제 boolean true로 알림. 그 밖은 계속 보류
    return !(mv.state === "failed" && RETRYABLE_FAILURES.has(mv.reason) && st.move.settled === true);
  };
  // 상태를 읽고, 보류를 관측하면 보류 세대(holdEpoch)를 올린다(Master msg_dac89397ee14) — 그 사이 열려 있던 선택 창은
  // 상태가 나중에 idle로 돌아와도 번호를 받지 못한다. 상태 GET·선택 창·적용 모든 관측 경로가 이 함수를 거친다.
  const observe = async () => {
    const st = await mr.status();
    const hold = holdOf(st);
    if (hold) pickerLock.holdEpoch += 1;
    return { st, hold };
  };
  const held = async () => (await observe()).hold;
  try {
    if (req.method === "GET") {
      const o = (await observe()).st?.output ?? {};
      return send({ ok: true }, { name: nameOf(o.dir), drive: driveOf(o.dir), set: o.set, underRoot: o.underRoot, exists: o.exists }, 200, await shownOf(ctx, o.dir));
    }
    const purpose = url.pathname.startsWith("/image-output") ? "output" : "root";
    if (url.pathname === "/image-output/open") {
      const r = await mr.openOutput();
      return send(r?.ok === true ? { ok: true } : { ok: false, status: 404, reason: r?.reason === "missing" ? "missing" : "failed" }, {});
    }
    if (url.pathname === "/image-output/pick" || url.pathname === "/image-models/pick-root") {
      // 루트·결과 폴더 창은 엔진 전체에서 한 번에 하나 — 열려 있으면 다른 요청 409, 취소·오류에도 finally에서 풂
      if (pickerLock.open) return send(BUSY);
      pickerLock.open = true;
      try {
        if (await held()) return send(BUSY);
        const epoch = pickerLock.holdEpoch; // 선택 시작 때의 보류 세대
        const dir = await mr.pick(purpose);
        if (typeof dir !== "string" || !dir) return send({ ok: true }, { pickId: null });
        if (await held()) return send(BUSY); // 창이 열린 사이 보류로 바뀌면 늦은 번호 발급 0
        if (pickerLock.holdEpoch !== epoch) return send(BUSY); // 그 사이 어디서든 보류가 관측됐으면 지금 idle이어도 이 선택은 무효
        const pickId = picks.issue({ ...who, dir, purpose });
        return send({ ok: true }, { pickId, name: nameOf(dir), drive: driveOf(dir) }, 200, await shownOf(ctx, dir));
      } finally {
        pickerLock.open = false;
      }
    }
    const body = await readSmall(req).catch(() => null);
    if (await held()) return send(BUSY); // 본문을 읽은 뒤, 번호 소비 직전에 확인
    const t = picks.takeFor(body?.pickId, who, purpose);
    if (!t.dir) return send({ ok: false, status: t.reason === "wrong-kind" ? 400 : 409, reason: t.reason });
    if (purpose === "output") {
      const r = await mr.applyOutput(t.dir);
      return r?.ok === true ? send({ ok: true }, { name: nameOf(t.dir), drive: driveOf(t.dir), set: true, underRoot: r.underRoot === true }, 200, await shownOf(ctx, t.dir)) : send(r ?? { ok: false });
    }
    const r = await mr.applyRoot(t.dir);
    return r?.ok === true ? send({ ok: true }, { plan: r.plan }, 202) : send(r ?? { ok: false });
  } catch {
    return send({ ok: false, status: 500, reason: "failed" });
  }
}

async function handleScopedFolder(req, res, url, origin, ctx, json, { scope, token, picks }) {
  const blocked = () => (ctx.imageArt?.isMoving?.() ? "그림 모델 폴더를 이미 옮기는 중입니다." : artBusyIn(ctx) ? "그림 작업이 끝난 뒤에 옮길 수 있습니다." : "");
  try {
    if (url.pathname === "/image-models/pick-folder") {
      const why = blocked();
      if (why) return json(res, 409, { error: why }, origin);
      const pick = ctx.pickFolder ?? pickFolder;
      const dir = await pick(ctx.imageDirNow?.() ?? "", "그림 모델을 둘 폴더를 고르세요");
      if (typeof dir !== "string" || !dir) return json(res, 200, { pickId: null }, origin);
      const pickId = picks.issue({ origin, scope, token, dir });
      // 사용자 이름이 드러나는 이름(프로필 자체·8.3·프로필 불명)이면 name 칸 생략
      const shown = await shownOf(ctx, dir);
      const drive = plainDriveRoot(dir);
      return json(res, 200, { pickId, ...(folderNameOk(dir, profileOf(ctx)) ? { name: path.basename(dir) } : {}), ...(drive ? { drive } : {}), ...(shown ? { shown } : {}), expiresInSec: 300 }, origin);
    }
    const body = await readSmall(req).catch(() => null);
    const mode = body?.mode;
    if (mode !== "move" && mode !== "fresh") return json(res, 400, { error: "옮기는 방법(move·fresh)을 골라 주세요." }, origin);
    if (!ctx.moveImageModels) return json(res, 501, { error: "이 엔진은 그림 모델 폴더를 바꿀 수 없습니다." }, origin);
    const why = blocked();
    if (why) return json(res, 409, { error: why }, origin);
    if (await settingsLocked(ctx)) return json(res, 409, { error: SETTINGS_LOCK_MESSAGE }, origin); // 번호 소비 전
    const dir = picks.take(body?.pickId, { origin, scope, token });
    if (!dir) return json(res, 400, { error: "폴더를 다시 골라 주세요(고른 지 5분이 지났거나 이미 쓴 선택입니다)." }, origin);
    const r = await ctx.moveImageModels(dir, mode);
    return json(res, 200, { ok: !!r?.ok }, origin);
  } catch {
    // PR-C 후속: 원문 오류(PC 경로가 섞일 수 있음)는 사이트로 보내지 않고 고정 문구만
    return url.pathname === "/image-models/pick-folder"
      ? json(res, 500, { error: "폴더 창을 열지 못했습니다. 엔진 창을 확인해 주세요." }, origin)
      : json(res, 400, { error: "그 폴더로 옮길 수 없습니다. 다른 폴더를 골라 다시 시도해 주세요(모델 폴더 안쪽·같은 폴더는 고를 수 없습니다)." }, origin);
  }
}

async function handleImage(req, res, url, origin, ctx, json) {
  const parts = url.pathname.split("/").filter(Boolean);
  const id = decodeURIComponent(parts[1] || "");
  try {
    if (parts[0] === "image-art" && req.method === "GET" && /^[0-9a-f-]{36}$/.test(id)) {
      const buf = await readFile(ctx.imageArt.resultFile(id)).catch(() => null);
      if (!buf) return json(res, 404, { error: "그린 그림이 없습니다(하루 지나면 지워집니다)." }, origin);
      res.writeHead(200, { ...corsHeaders(origin), "content-type": "image/png", "content-length": buf.length, "cache-control": "no-store" });
      return res.end(buf);
    }
    if (parts[0] === "image-models") {
      if (req.method === "GET" && parts.length === 1) return json(res, 200, legacyImageState(await ctx.imageArt.state()), origin); // 0.9.2: 기존 화면은 새 계열 없이 예전 목록 그대로
      if (req.method === "POST" && parts.length === 2 && parts[1] === "folder") {
        const body = await readSmall(req).catch(() => null);
        if (!ctx.moveImageModels) return json(res, 501, { error: "이 엔진은 그림 모델 폴더를 바꿀 수 없습니다." }, origin);
        if (await settingsLocked(ctx)) return json(res, 409, { error: SETTINGS_LOCK_MESSAGE }, origin);
        return json(res, 200, await ctx.moveImageModels(typeof body?.path === "string" ? body.path : "", body?.mode), origin);
      }
      if (req.method === "POST" && parts.length === 3 && parts[2] === "default") {
        await ctx.imageArt.setDefault(id);
        return json(res, 200, { ok: true }, origin);
      }
      if (req.method === "DELETE" && parts.length === 2) {
        const artBusy = (q) => !!q?.list().some((j) => j.kind === "art" && (j.status === "queued" || j.status === "running"));
        if (artBusy(ctx.queue) || artBusy(ctx.scoped?.queue)) return json(res, 409, { error: "그림 작업이 끝난 뒤에 지울 수 있습니다." }, origin);
        return (await ctx.imageArt.remove(id)) ? json(res, 200, { ok: true }, origin) : json(res, 404, { error: "없는 그림 모델입니다." }, origin);
      }
    }
    return json(res, 404, { error: "없는 주소입니다." }, origin);
  } catch (e) {
    return json(res, 400, { error: e instanceof Error ? e.message : "그림 모델을 처리하지 못했습니다." }, origin);
  }
}
const AUDIO_EXT = /\.(mp3|wav|flac|ogg|m4a|aac|opus)$/i;

/** 대기열에 넣을 기록 정보 검사 — 곡 번호는 사이트가 만든 uuid(보관함 파일 이름) */
function parseQueueMeta(m) {
  if (!m || typeof m !== "object") return null;
  const kind = m.kind;
  const title = typeof m.title === "string" ? m.title.trim().slice(0, 80) : "";
  const track = m.track && typeof m.track === "object" ? m.track : null;
  if (!QUEUE_KINDS.has(kind) || !title || !track || !isTrackId(track.id)) return null;
  return { kind, title, track };
}

/**
 *  GET    /queue                 → { jobs } 대기열(최근 끝난 작업 포함)
 *  POST   /queue                 { kind:"text2music", title, track, task } → { job }
 *  POST   /queue                 { kind:"extend", title, track, task:{ sourceId, seconds(30|60|90), fields } } → { job, range }(0.8.3 끝 이어 만들기 — 부분 수정 작업으로 넣음)
 *  POST   /queue/edit            multipart: meta(JSON { kind:"cover"|"repaint", title, track, fields }) + src_audio → { job }
 *  POST   /queue/<id>/cancel     대기 중·만드는 중 취소
 *  POST   /queue/<id>/rerun      { trackId } 중단·실패 작업 다시 하기
 *  POST   /queue/<id>/recorded   사이트가 「모든 음악」 기록을 남김
 *  DELETE /queue/<id>            끝난 작업을 목록에서 지우기
 */
async function handleQueue(req, res, url, origin, ctx, json, imageOnly = false) {
  const q = ctx.queue;
  const parts = url.pathname.split("/").filter(Boolean); // ["queue", id?, action?]
  if (req.method === "GET" && parts.length === 1) return json(res, 200, { jobs: q.list() }, origin);

  try {
    if (req.method === "POST" && parts.length === 1) {
      const body = await readSmall(req, 256 * 1024).catch(() => null);
      // 끝 이어 만들기(0.8.3) — 보관함 원곡 뒤에 빈 소리를 붙여 ACE-Step 부분 수정(원곡 끝 10초 전 ~ 새 끝)으로 넣는다. 결과는 새 곡
      if (body?.kind === "extend") {
        const meta = parseQueueMeta({ ...body, kind: "repaint" });
        const sourceId = body?.task?.sourceId;
        const fields = body?.task?.fields;
        if (imageOnly || !meta || !fields || typeof fields !== "object") return json(res, 400, { error: "작업 내용이 올바르지 않습니다." }, origin);
        if (!EXTEND_SECONDS.includes(Number(body.task.seconds))) return json(res, 400, { error: "이어 만들 길이는 30·60·90초 중에서 골라 주세요." }, origin);
        const src = isTrackId(sourceId) ? await ctx.library.fileOf(sourceId) : null;
        if (!src) return json(res, 400, { error: "이 PC 보관함에 원곡 음원이 없습니다." }, origin);
        if (!ctx.ffmpeg) return json(res, 501, { error: "이 PC에 ffmpeg가 없어 이어 만들 수 없습니다. 엔진을 다시 켜면 받습니다." }, origin);
        // ctx.ffmpeg는 「있는가」 참·거짓 — 실행 파일 이름을 넘긴다(0.8.4, 0.8.3은 true를 넘겨 spawn 오류)
        const prep = await prepareExtendSource({ ffmpeg: "ffmpeg", src, dir: ctx.queueSourceDir, seconds: Number(body.task.seconds) });
        const allowed = ["prompt", "lyrics", "vocal_language", "thinking", "batch_size", "audio_format", "inference_steps"];
        const clean = Object.fromEntries(allowed.filter((k) => fields[k] !== undefined).map((k) => [k, String(fields[k]).slice(0, 10000)]));
        const editFields = { ...clean, task_type: "repaint", repainting_start: String(prep.range.start), repainting_end: String(prep.range.end), chunk_mask_mode: "explicit" };
        const license = body.license === "noncommercial" ? "noncommercial" : "commercial"; // 원곡 사용 범위를 따른다
        return json(res, 200, { job: await q.add({ ...meta, fields: editFields, source: { file: prep.file, name: path.basename(src) }, license }), range: prep.range }, origin);
      }
      const meta = parseQueueMeta(body);
      if (imageOnly && meta?.kind !== "art") return json(res, 403, { error: "이미지 자동화에서는 그림 작업만 넣을 수 있습니다." }, origin);
      // 마스터링(0.6.9) — task { sourceId: 원곡 번호(이 PC 보관함), options } · 결과는 새 곡(kind master)
      if (meta?.kind === "master") {
        const sourceId = body?.task?.sourceId;
        if (!isTrackId(sourceId) || !(await ctx.library.fileOf(sourceId))) return json(res, 400, { error: "이 PC 보관함에 원곡 음원이 없습니다." }, origin);
        if (!ctx.ffmpeg) return json(res, 501, { error: "이 PC에 ffmpeg가 없어 마스터링할 수 없습니다. 엔진을 다시 켜면 받습니다." }, origin);
        let options;
        try {
          options = validateMasteringOptions(body.task.options ?? {});
        } catch (e) {
          return json(res, 400, { error: e instanceof Error ? e.message : "마스터링 설정이 올바르지 않습니다." }, origin);
        }
        const license = body.license === "noncommercial" ? "noncommercial" : "commercial"; // 원곡 사용 범위를 따른다
        return json(res, 200, { job: await q.add({ ...meta, task: { sourceId, options }, engine: "master", license }) }, origin);
      }
      // Stem 분리(0.6.9) — task { sourceId, mode: "two"|"multi" } · 결과는 곡이 아니라 노래 저장 폴더 「Stem」의 WAV(GET /library/<id>/stems)
      if (meta?.kind === "stems") {
        const sourceId = body?.task?.sourceId;
        if (!ctx.stems) return json(res, 501, { error: "이 엔진은 Stem 분리를 할 수 없습니다." }, origin);
        if (!isTrackId(sourceId) || !(await ctx.library.fileOf(sourceId))) return json(res, 400, { error: "이 PC 보관함에 원곡 음원이 없습니다." }, origin);
        const mode = body.task.mode === "multi" ? "multi" : "two";
        return json(res, 200, { job: await q.add({ ...meta, task: { sourceId, mode }, engine: "stems", license: body.license === "noncommercial" ? "noncommercial" : "commercial" }) }, origin);
      }
      // 가사 자동 맞추기(0.6.9) — task { sourceId, lyrics, previousTiming } · 결과 { sourceId, timing }를 사이트가 곡 기록에 저장
      if (meta?.kind === "align") {
        const sourceId = body?.task?.sourceId;
        const lyrics = body?.task?.lyrics;
        if (!ctx.lyrics) return json(res, 501, { error: "이 엔진은 가사 자동 맞추기를 할 수 없습니다." }, origin);
        if (!isTrackId(sourceId) || !(await ctx.library.fileOf(sourceId))) return json(res, 400, { error: "이 PC 보관함에 원곡 음원이 없습니다." }, origin);
        if (typeof lyrics !== "string" || !lyrics.trim() || lyrics.length > 10000) return json(res, 400, { error: "가사가 올바르지 않습니다(10,000자까지)." }, origin);
        const previousTiming = body.task.previousTiming && typeof body.task.previousTiming === "object" ? body.task.previousTiming : null;
        return json(res, 200, { job: await q.add({ ...meta, task: { sourceId, lyrics, previousTiming }, engine: "align", license: body.license === "noncommercial" ? "noncommercial" : "commercial" }) }, origin);
      }
      // 내 PC 앨범 그림(0.7.0) — task { prompt(영어), variantId? } · 결과 PNG는 GET /image-art/<작업 번호>
      if (meta?.kind === "art") {
        if (!ctx.imageArt) return json(res, 501, { error: "이 엔진은 내 PC 그림을 그릴 수 없습니다." }, origin);
        let prompt;
        try {
          prompt = cleanArtPrompt(body?.task?.prompt);
        } catch (e) {
          return json(res, 400, { error: e.message }, origin);
        }
        // 0.9.2: 기존 대기열은 기존 계열 판만(새 계열은 새 그림 사이트 범위 전용)
        const variantId = typeof body.task.variantId === "string" && findImageVariant(body.task.variantId) && isLegacyFamilyId(body.task.variantId.split(":")[0]) ? body.task.variantId : undefined;
        return json(res, 200, { job: await q.add({ ...meta, task: { prompt, variantId }, engine: "art", license: "commercial" }) }, origin);
      }
      if (!meta || meta.kind !== "text2music" || !body.task || typeof body.task !== "object") return json(res, 400, { error: "작업 내용이 올바르지 않습니다." }, origin);
      // 음악 엔진: acestep(상업용, 기본) | yue2·추가 엔진(새 곡 만들기만, 0.4.0) — 분류는 엔진 쪽 목록이 정한다
      const engine = body.engine === undefined ? "acestep" : body.engine;
      const license = engine === "acestep" ? "commercial" : ctx.engineLicense?.(engine);
      if (!license) return json(res, 400, { error: "없는 음악 엔진입니다." }, origin);
      // 회원 본인 Hugging Face 토큰(모델을 처음 받을 때만 씀) — 대기열 파일에 남기지 않고 엔진 메모리에만
      if (typeof body.hfToken === "string" && body.hfToken.trim()) ctx.setHfToken?.(body.hfToken.trim().slice(0, 200));
      return json(res, 200, { job: await q.add({ ...meta, task: body.task, engine, license }) }, origin);
    }

    if (req.method === "POST" && parts.length === 2 && parts[1] === "edit") {
      if (Number(req.headers["content-length"] ?? 0) > MAX_BODY) return json(res, 413, { error: "파일이 너무 큽니다(60MB까지)." }, origin);
      const form = await new Request("http://127.0.0.1/queue/edit", { method: "POST", headers: req.headers, body: req, duplex: "half" }).formData();
      let meta = null;
      try {
        meta = JSON.parse(String(form.get("meta") ?? ""));
      } catch {}
      const parsed = parseQueueMeta(meta);
      const file = form.get("src_audio");
      if (!parsed || parsed.kind === "text2music" || !meta.fields || typeof meta.fields !== "object" || !file || typeof file === "string") {
        return json(res, 400, { error: "작업 내용이나 원곡 파일이 올바르지 않습니다." }, origin);
      }
      const name = String(file.name || "source.mp3").slice(-120);
      const ext = (name.match(AUDIO_EXT)?.[0] ?? ".mp3").toLowerCase();
      const saved = `${crypto.randomUUID()}${ext}`;
      await mkdir(ctx.queueSourceDir, { recursive: true });
      await writeFile(path.join(ctx.queueSourceDir, saved), Buffer.from(await file.arrayBuffer()));
      const fields = Object.fromEntries(Object.entries(meta.fields).map(([k, v]) => [k, String(v)]));
      // 엔진 0.8.0: 커버는 YuE2도(원곡 멜로디 받아 적기, 비상업) — 그 밖에는 ACE-Step
      if (meta.engine === "yue2" && (parsed.kind !== "cover" || !ctx.engineLicense?.("yue2"))) return json(res, 400, { error: "YuE2는 이 PC에서 커버만 할 수 있습니다(윈도우 + NVIDIA 8GB 이상)." }, origin);
      const engine = meta.engine === "yue2" ? { engine: "yue2", license: ctx.engineLicense("yue2") } : {};
      return json(res, 200, { job: await q.add({ ...parsed, fields, source: { file: saved, name }, ...engine }) }, origin);
    }

    const id = parts[1];
    const job = id ? q.get(id) : null;
    if (!job) return json(res, 404, { error: "그 작업을 찾지 못했습니다." }, origin);

    if (req.method === "POST" && parts[2] === "cancel") {
      await q.cancel(id);
      return json(res, 200, { ok: true }, origin);
    }
    if (req.method === "POST" && parts[2] === "rerun") {
      const body = await readSmall(req).catch(() => null);
      if (!isTrackId(body?.trackId)) return json(res, 400, { error: "곡 번호가 올바르지 않습니다." }, origin);
      return json(res, 200, { job: await q.rerun(id, body.trackId) }, origin);
    }
    if (req.method === "POST" && parts[2] === "recorded") {
      await q.markRecorded(id);
      return json(res, 200, { ok: true }, origin);
    }
    if (req.method === "DELETE" && parts.length === 2) {
      const source = job.source?.file;
      if (await q.dismiss(id)) {
        if (source) await rm(path.join(ctx.queueSourceDir, source), { force: true });
        return json(res, 200, { ok: true }, origin);
      }
      return json(res, 400, { error: "끝난 작업만 지울 수 있습니다." }, origin);
    }
  } catch (e) {
    return json(res, 400, { error: e instanceof Error ? e.message : "대기열 요청을 처리하지 못했습니다." }, origin);
  }
  return json(res, 404, { error: "없는 주소입니다." }, origin);
}

async function readSmall(req, max = 4096) {
  let size = 0;
  const chunks = [];
  for await (const c of req) {
    size += c.length;
    if (size > max) throw new Error("too large");
    chunks.push(c);
  }
  return JSON.parse(Buffer.concat(chunks).toString("utf8") || "{}");
}
