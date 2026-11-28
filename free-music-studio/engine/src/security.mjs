// 연결 문 보안 — 우리 사이트에서 온 요청만 받고, 짝짓기로 받은 토큰이 있어야 생성을 맡긴다.
import { randomBytes, randomInt, randomUUID, timingSafeEqual } from "node:crypto";
import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import path from "node:path";

// 엔진 0.8.1(D-3, 2026-11-09 주인님 「1안으로 진행해」): 이미지 자동화도 같은 엔진의 내 PC 그림을 쓴다 — 그림 주소만(imageSiteAllows)
export const IMAGE_SITE = "https://ai-image-studio.buylife.xyz";
export const SITE_ORIGINS = ["https://free-music-studio.buylife.xyz", IMAGE_SITE];
// IMG-P1 PR-B(2026-11-24): 새 그림 사이트 범위(토큰·대기열·결과를 기존과 나눠 저장)의 운영 출처.
// 정확히 이 HTTPS origin만 허용하며, SITE_ORIGINS의 기존 사이트와 권한·경로 제한은 그대로 유지한다.
export const SCOPED_SITE_ORIGINS = Object.freeze(["https://free-image-studio.buylife.xyz"]);

const ART = /^\/image-art\/[0-9a-f-]{36}$/;
const CANCEL = /^\/queue\/[0-9a-f-]{36}\/cancel$/;
const JOB = /^\/queue\/[0-9a-f-]{36}$/;
const DEFAULT = /^\/image-models\/[A-Za-z0-9_.:-]{1,80}\/default$/;
/** 이미지 자동화에서 온 요청이 쓸 수 있는 주소 — 그림 판 목록·기본 판, 대기열(그림 작업만, 접수에서 한 번 더 확인), 그린 그림 받기, 취소·지우기 */
export function imageSiteAllows(method, pathname) {
  if (method === "GET") return pathname === "/image-models" || pathname === "/queue" || ART.test(pathname);
  if (method === "POST") return pathname === "/queue" || DEFAULT.test(pathname) || CANCEL.test(pathname);
  if (method === "DELETE") return JOB.test(pathname);
  return false;
}
// IMG-P1 PR-C(2026-11-24, 주인님 「무료 이미지 쪽에서 직접 처리해」): 새 그림 사이트 범위 전용 — 위 imageSiteAllows 전부 +
// 그림용 PC 검사(GET /image-system)·그림 모델 지우기·모델 폴더 고르기/옮기기. 기존 이미지 자동화(IMAGE_SITE)·음악 사이트에는 쓰지 않는다.
const MODEL = /^\/image-models\/(?!\.+$)[A-Za-z0-9_.:-]{1,80}$/;
/** ENGINE-MODEL-ROOT-GATEWAY: 루트 통째로·그림 결과 폴더 쓰기 주소(게이트웨이는 주입 실행기가 있을 때만 처리, 없으면 404) */
export const MODEL_ROOT_POSTS = new Set(["/image-models/pick-root", "/image-models/root", "/image-output/pick", "/image-output", "/image-output/open"]);
// 엔진 0.9.0: 접수 번호 한 건 조회(번호 형식은 게이트웨이가 다시 확인 — 틀리면 400)·자기 토큰 폐기·범위 일시정지/재개
const BY_REQUEST = /^\/queue\/by-request\/[^/]{1,128}$/;
export const SCOPED_0900_POSTS = new Set(["/pair/revoke", "/queue/pause", "/queue/resume"]);
export function scopedImageAllows(method, pathname) {
  if (imageSiteAllows(method, pathname)) return true;
  if (method === "GET") return pathname === "/image-system" || pathname === "/image-output" || BY_REQUEST.test(pathname);
  if (method === "POST") return pathname === "/image-models/pick-folder" || pathname === "/image-models/folder" || MODEL_ROOT_POSTS.has(pathname) || SCOPED_0900_POSTS.has(pathname);
  if (method === "DELETE") return MODEL.test(pathname);
  return false;
}

/** 그림 사이트에 보여 줄 PC 정보 — 정해진 칸만 하나씩 옮겨 담는다(경로·사용자 이름·음악 엔진 정보는 넣지 않는다) */
const SYSTEM_FIELDS = ["os", "arch", "cpu", "cores", "ramGb", "gpu", "gpuVendor", "vramGb", "driver", "freeGb"];
const plain = (v) => (typeof v === "string" ? v.slice(0, 200) : typeof v === "number" && Number.isFinite(v) ? v : null);
export function publicImageSystem(sys, art) {
  const system = {};
  for (const k of SYSTEM_FIELDS) system[k] = plain(sys?.[k]);
  const b = art?.build && typeof art.build === "object" ? art.build : null;
  return { system, image: { build: b ? { id: plain(b.id), label: plain(b.label) } : null, recommendedId: plain(art?.recommendedId), reason: plain(art?.reason) } };
}

/**
 * PR-C 후속(Master msg_6501ac474239): 새 그림 사이트에 보낼 그림 모델 상태 — 웹(free-image-studio ModelState)이 쓰는 칸만 하나씩 옮겨 담는다.
 * dir·isDefault·moveError 글(경로가 섞일 수 있음)·hardware·라이선스 설명 등은 넣지 않는다(옮기기 실패는 참·거짓 moveFailed만).
 */
const VARIANT_FIELDS = ["id", "family", "familyName", "quant", "note", "minVramGB", "recVramGB", "status", "reason", "tight", "installed", "downloadBytes", "recommended", "familyRecommended"];
const ID_LIKE = /^[A-Za-z0-9_.:-]{1,80}$/;
/** 0.9.2 확장 응답(?families=all)의 새 계열 설명 칸 — 엔진 계열 표(라이선스·카드로 확인한 값)만, 제어 문자 제거·길이 제한, 비면 칸 없음 */
export const FAMILY_LICENSE_MAX = 80;
export const FAMILY_DESCRIPTION_MAX = 160;
const famText = (key, v, max) => {
  if (typeof v !== "string") return {};
  const t = v.replace(/[\u0000-\u001f\u007f]+/g, " ").replace(/\s+/g, " ").trim().slice(0, max).trim();
  return t ? { [key]: t } : {};
};
export function publicImageModels(st, { extended = false } = {}) {
  const s = st && typeof st === "object" ? st : {};
  // 0.9.2: ?families=all(기능 「image-families」) 응답에만 계열 칸 tier·kind·use·sizes — 기존 응답 모양은 그대로
  const sizeList = (v) => (Array.isArray(v) ? v.filter((z) => z && Number.isInteger(z.width) && Number.isInteger(z.height)).map((z) => ({ width: z.width, height: z.height })) : undefined);
  const b = s.build && typeof s.build === "object" ? s.build : null;
  const flag = (v) => (typeof v === "boolean" ? v : undefined);
  const families = (Array.isArray(s.families) ? s.families : []).map((f) => ({
    id: plain(f?.id),
    name: plain(f?.name),
    ...(extended && f?.tier ? { tier: plain(f.tier), kind: plain(f.kind), use: f.use === "personal" ? "personal" : "commercial", ...(sizeList(f.sizes) ? { sizes: sizeList(f.sizes) } : {}), ...famText("license", f.license, FAMILY_LICENSE_MAX), ...famText("description", f.description, FAMILY_DESCRIPTION_MAX) } : {}),
    variants: (Array.isArray(f?.variants) ? f.variants : []).map((v) => {
      const out = {};
      for (const k of VARIANT_FIELDS) {
        const x = typeof v?.[k] === "boolean" ? flag(v[k]) : plain(v?.[k]);
        if (x !== null && x !== undefined) out[k] = x;
      }
      return out;
    }),
  }));
  const moving = s.moving && typeof s.moving === "object" ? { done: plain(s.moving.done), total: plain(s.moving.total) } : null;
  return {
    engineInstalled: s.engineInstalled === true,
    installed: (Array.isArray(s.installed) ? s.installed : []).filter((x) => typeof x === "string" && ID_LIKE.test(x)),
    defaultId: typeof s.defaultId === "string" && ID_LIKE.test(s.defaultId) ? s.defaultId : null,
    recommendedId: typeof s.recommendedId === "string" && ID_LIKE.test(s.recommendedId) ? s.recommendedId : null,
    reason: plain(s.reason),
    build: b ? { id: plain(b.id), label: plain(b.label) } : null,
    families,
    moving,
    moveFailed: !!s.moveError,
  };
}

/**
 * 모델 폴더 옮기기용 일회용 선택 번호(pickId) — 엔진이 PC에 띄운 폴더 창에서 사람이 고른 경로를 그 번호로만 쓴다(사이트는 경로를 정하지 못함).
 * 발급한 출처·범위·토큰이 모두 같아야 쓸 수 있고, 한 번 쓰면 지워진다(동시 재사용 불가), 기본 5분 뒤 만료, 같은 범위에서 다시 고르면 앞 번호는 버린다.
 * 엔진 메모리에만 있다(엔진을 끄면 사라짐).
 */
/** 번호 유효 시간 — 기존 그림 모델 폴더(folder) 5분 그대로, 새 목적(root·output)은 공용 계약대로 10분 */
export function createPickStore({ ttlMs = 5 * 60_000, longTtlMs = 10 * 60_000, now = () => Date.now() } = {}) {
  const picks = new Map();
  const sweep = () => {
    const t = now();
    for (const [id, p] of picks) if (p.expires <= t) picks.delete(id);
  };
  const same = (p, { origin, scope, token }) => p.origin === origin && p.scope === scope && sameSecret(p.token, token);
  const PURPOSES = ["folder", "root", "output"]; // ENGINE-MODEL-ROOT-GATEWAY: 그림 모델 폴더(0.8.7) · 루트 통째로 · 그림 결과 폴더
  return {
    /** 같은 출처·범위·같은 목적의 예전 번호만 바꾼다(목적이 다른 번호는 그대로) */
    issue({ origin, scope, token, dir, purpose = "folder" }) {
      sweep();
      if (!PURPOSES.includes(purpose)) throw new Error("bad purpose");
      for (const [id, p] of picks) if (p.origin === origin && p.scope === scope && p.purpose === purpose) picks.delete(id);
      const id = randomBytes(16).toString("hex");
      picks.set(id, { origin, scope, token, dir, purpose, expires: now() + (purpose === "folder" ? ttlMs : longTtlMs) });
      return id;
    },
    /**
     * 목적까지 맞으면 { dir }을 돌려주고 번호를 지운다. 출처·범위·토큰이 다르거나 없는 번호면 { reason: "used" }(남의 번호는 그대로),
     * 목적만 다르면 { reason: "wrong-kind" } — 잘못 보낸 것으로 회원 번호를 태우지 않게 소비하지 않는다.
     */
    takeFor(id, who, purpose) {
      sweep();
      const p = typeof id === "string" ? picks.get(id) : undefined;
      if (!p || !same(p, who)) return { reason: "used" };
      if (p.purpose !== purpose) return { reason: "wrong-kind" };
      picks.delete(id);
      return { dir: p.dir };
    },
    /** 0.8.7 그림 모델 폴더용 — 맞으면 경로를 돌려주고 번호를 지운다. 다른 출처·범위·토큰·목적이면 null(그 번호는 그대로 둔다) */
    take(id, who) {
      const r = this.takeFor(id, who, "folder");
      return r.dir ?? null;
    },
    get size() {
      sweep();
      return picks.size;
    },
  };
}

// 개발 중 내 PC에서 띄운 웹(next dev)도 허용
const DEV_ORIGIN = /^http:\/\/(localhost|127\.0\.0\.1):\d{2,5}$/;

/** extra: 새 그림 사이트 범위 출처(연결 문이 넘김) — 기존 두 사이트·개발 주소 판정은 그대로 */
export function isAllowedOrigin(origin, extra = SCOPED_SITE_ORIGINS) {
  if (!origin) return false;
  return SITE_ORIGINS.includes(origin) || DEV_ORIGIN.test(origin) || extra.includes(origin);
}

export function corsHeaders(origin, extra = SCOPED_SITE_ORIGINS) {
  if (!isAllowedOrigin(origin, extra)) return {};
  return {
    "Access-Control-Allow-Origin": origin,
    "Access-Control-Allow-Methods": "GET, POST, DELETE, OPTIONS",
    "Access-Control-Allow-Headers": "Authorization, Content-Type, Range, X-Offset",
    "Access-Control-Max-Age": "600",
    "Access-Control-Expose-Headers": "x-audio-format, content-range, accept-ranges",
    Vary: "Origin",
  };
}

/** 엔진 창에 보여 줄 6자리 짝짓기 코드 */
export const newPairCode = () => String(randomInt(0, 1_000_000)).padStart(6, "0");

export const newToken = () => randomBytes(32).toString("hex");

export function sameSecret(a, b) {
  if (typeof a !== "string" || typeof b !== "string") return false;
  const x = Buffer.from(a);
  const y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
}

/** `Authorization: Bearer <토큰>`에서 토큰만 꺼낸다 */
export function bearer(header) {
  const m = /^Bearer\s+(\S+)$/i.exec(header ?? "");
  return m ? m[1] : null;
}

/**
 * 새 그림 사이트 범위 토큰(IMG-P1 PR-A) — 기존 paired.json과 따로 둔 파일(paired-scoped.json)에만 저장.
 * 토큰마다 발급 출처(origin)와 범위 번호(scope)를 적고, 발급 출처에서만 통한다. 이전 엔진은 이 파일을 읽지 않는다.
 * 파일이 있는데 읽지 못하면 닫힌다(broken): 어떤 토큰도 통하지 않고 새로 발급하지 않으며 원본을 덮어쓰지 않는다.
 */
export function createScopedTokens({ file, readFileImpl = readFile, writeFileImpl = writeFile, renameImpl = rename, mkdirImpl = mkdir } = {}) {
  let entries = [];
  let broken = "";
  let saving = Promise.resolve();
  const saveNow = async (list) => {
    await mkdirImpl(path.dirname(file), { recursive: true });
    const tmp = `${file}.tmp`;
    await writeFileImpl(tmp, JSON.stringify({ version: 1, tokens: list }, null, 2));
    await renameImpl(tmp, file); // 새 토큰 기록과 이전 토큰 폐기를 한 번에(이름 바꾸기 한 번)
  };
  const find = (token, origin) => (typeof token === "string" && origin ? entries.find((e) => e.origin === origin && sameSecret(e.token, token)) ?? null : null);
  return {
    async load() {
      let text = null;
      try {
        text = await readFileImpl(file, "utf8");
      } catch (e) {
        if (e?.code !== "ENOENT") broken = "읽기 실패";
      }
      if (broken || text == null) return;
      try {
        const data = JSON.parse(text);
        if (!Array.isArray(data?.tokens) || !data.tokens.every((t) => t && typeof t.token === "string" && typeof t.origin === "string" && typeof t.scope === "string")) throw new Error("형식");
        entries = data.tokens;
      } catch {
        entries = [];
        broken = "내용이 올바르지 않음";
      }
    },
    get broken() {
      return broken;
    },
    /** 이 출처에서 쓴 토큰의 범위 번호, 없거나 닫혔으면 null */
    scopeOf(token, origin) {
      if (broken) return null;
      return find(token, origin)?.scope ?? null;
    },
    get size() {
      return broken ? 0 : entries.length;
    },
    /**
     * 짝짓기로 새 토큰 발급(코드 확인은 부르는 쪽). prevToken이 같은 출처의 유효한 토큰이면 그 범위를 이어받고 이전 토큰은 폐기,
     * 아니면 새 범위. 닫혔으면 예외.
     */
    async issue({ origin, prevToken } = {}) {
      if (broken) throw Object.assign(new Error(`연결 기록 파일을 읽지 못해 새 연결을 만들 수 없습니다(${broken}). 파일은 그대로 두었습니다.`), { status: 503 });
      // 이전 토큰 찾기·목록 계산·저장을 한 줄로 세워(동시 짝짓기가 서로의 결과를 덮어쓰지 않게) 차례로 한다
      const run = saving.catch(() => {}).then(async () => {
        const prev = prevToken ? find(prevToken, origin) : null;
        const scope = prev ? prev.scope : randomUUID();
        const entry = { token: newToken(), origin, scope, createdAt: new Date().toISOString() };
        const next = [...entries.filter((e) => e !== prev), entry];
        await saveNow(next);
        entries = next;
        return { token: entry.token, scope, inherited: !!prev };
      });
      saving = run;
      return run;
    },
    /**
     * 엔진 0.9.0 — 요청에 쓴 그 토큰 하나만 지운다(같은 출처일 때만). 지웠으면 true, 없으면 false.
     * 파일에 쓰지 못하면 토큰을 그대로 두고 예외(「지웠다」고 답하지 않는다). 다른 토큰·paired.json은 건드리지 않는다.
     */
    async revoke(token, origin) {
      if (broken) throw Object.assign(new Error(`연결 기록 파일을 읽지 못해 연결을 끊을 수 없습니다(${broken}).`), { status: 503 });
      const run = saving.catch(() => {}).then(async () => {
        const hit = find(token, origin);
        if (!hit) return false;
        const next = entries.filter((e) => e !== hit);
        await saveNow(next);
        entries = next;
        return true;
      });
      saving = run;
      return run;
    },
  };
}
