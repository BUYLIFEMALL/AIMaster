// 메이커 M3 R3 조립 함수(2026-11-21, B2B-M3-R3-ASSEMBLE — PLAN_20261119_MAKER_M2_PROPOSALS §20-3-4) — 서버 전용.
// 활성 route.ts(아직 없음)는 이 함수와 handleApplyPost만 부르는 얇은 껍데기가 된다:
//   const deps = assembleApplyRoute({ env: process.env, supabase: await createClient(), slug: (await params).store, decode: makeSharpDecoder(sharp) });
//   return handleApplyPost(req, deps);
// 원칙:
//  - 입력은 서버 값뿐: 환경변수(인자로 받음 — 이 파일은 process.env를 읽지 않음)·회원 세션 클라이언트·URL의 몰 이름. 요청 머리글은 handleApplyPost만 본다.
//  - 몰 행은 회원 세션으로 1회만 읽고(지연·한 번 계산), 같은 행에서 신뢰 출처(custom_domain)와 몰 일치 id(expectedStoreId)를 함께 얻는다.
//  - 몰 없음·몰 이름 형식 오류·행 모양 이상 = 빈 출처 목록(= 403, 존재 여부 미노출). 읽기 오류 = throw(= 502 unknown).
//  - 서버 키(service role)를 쓰지 않는다. 권한 판정은 0107 함수가 매 호출 다시 한다(route에서 staff_can 선판정 0).
import { createHash } from "node:crypto";
import { buildTrustedOrigins } from "./mallPhotoApplyOrigins.ts";
import { makeApplyDeps, readApplyConfig, type RouteDeps, type SupabaseLike } from "./mallPhotoApplyRoute.ts";
import type { DecodedImage } from "./mallPhotoApply.ts";
import { slugError } from "./slug.ts";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

type FetchLike = Parameters<typeof makeApplyDeps>[0]["fetch"];

/** 회원 세션 클라이언트 — 적용 deps에 쓰는 부분 + 인증 조회 */
export interface AssembleSupabase extends SupabaseLike {
  auth: { getUser(): PromiseLike<{ data?: { user?: { id?: unknown } | null } | null; error?: unknown }> };
}

export interface AssembleInput {
  /** 서버 환경변수(호출 쪽이 process.env를 넘김) */
  env: Record<string, string | undefined>;
  /** 쿠키 세션 회원 클라이언트(lib/supabase/server.ts createClient) */
  supabase: AssembleSupabase;
  /** URL [store] 값 */
  slug: string;
  /** 서버 디코더(makeSharpDecoder(sharp)) — sharp import는 route 쪽 한 곳 */
  decode: (b: Uint8Array) => Promise<DecodedImage | null>;
  /** 시험용 주입(기본: 전역 fetch·node:crypto SHA-256·현재 시각) */
  fetch?: FetchLike;
  sha256?: (b: Uint8Array) => Promise<string>;
  nowSeconds?: () => number;
}

/**
 * 쉼표 목록 환경변수: 비움(undefined·빈 글자) = null(그 출처 없음). 값이 있으면 쉼표로 나누고 앞뒤 공백만 뗀다.
 * 빈 항목(「a,,b」·끝 쉼표)은 빈 글자로 남겨 buildTrustedOrigins가 잘못된 설정으로 전체 차단하게 둔다(조용히 빼지 않음).
 */
export function parseOriginList(v: string | undefined): string[] | null {
  if (v === undefined || v === "") return null;
  return v.split(",").map((s) => s.trim());
}

/** 개발 모드: NODE_ENV가 정확히 "development"일 때만(운영·Lab 빌드 = production = false) */
export function isDevMode(env: Record<string, string | undefined>): boolean {
  return env.NODE_ENV === "development";
}

const defaultSha256 = async (b: Uint8Array) => createHash("sha256").update(b).digest("hex");

/** env·회원 세션·디코더·몰 이름 → handleApplyPost용 RouteDeps */
export function assembleApplyRoute(a: AssembleInput): RouteDeps {
  const { env, supabase } = a;
  let store: Promise<{ id: string; slug: string; customDomain: string | null } | null> | null = null;
  let storeIdValue: string | null = null;

  // 몰 행 1회 읽기(지연). 이름 형식이 틀리면 DB를 읽지 않는다
  const loadStore = () => {
    if (store) return store;
    store = (async () => {
      const slug = a.slug;
      if (typeof slug !== "string" || slug !== slug.trim().toLowerCase() || slugError(slug) !== null) return null;
      const { data, error } = await supabase.from("mall_builder_stores").select("id, slug, custom_domain").eq("slug", slug).maybeSingle();
      if (error) throw new Error("store");
      const r = data && typeof data === "object" ? (data as Record<string, unknown>) : null;
      if (!r) return null;
      if (typeof r.id !== "string" || !UUID.test(r.id) || r.slug !== slug) return null;
      const cd = r.custom_domain;
      if (cd !== null && cd !== undefined && typeof cd !== "string") return null;
      storeIdValue = r.id;
      return { id: r.id, slug, customDomain: typeof cd === "string" ? cd : null };
    })();
    return store;
  };

  return {
    async trustedOrigins() {
      const row = await loadStore();
      if (!row) return [];
      return buildTrustedOrigins({
        slug: row.slug,
        rootDomain: env.MALL_ROOT_DOMAIN ?? null,
        platformOrigins: parseOriginList(env.MALL_APP_ORIGINS),
        customDomain: row.customDomain,
        dev: isDevMode(env),
        devOrigins: parseOriginList(env.MALL_APP_DEV_ORIGINS),
      });
    },
    storeId: () => storeIdValue,
    config: () => readApplyConfig(env),
    async userId() {
      const r = await supabase.auth.getUser(); // 예외는 그대로 올려 502 unknown
      const id = r?.error ? null : r?.data?.user?.id;
      return typeof id === "string" ? id : null;
    },
    deps: (cfg) => makeApplyDeps({
      supabase,
      decode: a.decode,
      fetch: a.fetch ?? ((url, init) => fetch(url, init)),
      origin: cfg.origin,
      sha256: a.sha256 ?? defaultSha256,
      nowSeconds: a.nowSeconds ?? (() => Math.floor(Date.now() / 1000)),
    }),
  };
}
