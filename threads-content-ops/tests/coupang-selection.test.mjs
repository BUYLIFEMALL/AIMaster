import { test } from "node:test";
import assert from "node:assert/strict";
import {
  DEFAULT_COUPANG_MULTI_SEARCH,
  hasCoupangSearchSource,
  normalizeCoupangMultiSearch,
  splitCoupangKeywords,
} from "../lib/coupang/catalog.ts";
import {
  coupangSourceKeyOf,
  selectCoupangProductCandidates,
  toCoupangCandidates,
} from "../lib/coupang/productSelection.ts";

test("쿠팡 다중 검색 설정 정규화 — 허용 밖 카테고리·브랜드는 기본값으로 안전 보정", () => {
  const norm = normalizeCoupangMultiSearch({
    keywords: "  무선청소기, 전기히터  ",
    keywordSearchIncluded: true,
    goldBoxIncluded: true,
    categoryBestIncluded: true,
    categoryId: "99999",
    coupangPlIncluded: true,
    coupangPlBrandId: "bad",
    rocketOnly: true,
  });
  assert.equal(norm.categoryId, DEFAULT_COUPANG_MULTI_SEARCH.categoryId);
  assert.equal(norm.coupangPlBrandId, "ALL");
  assert.equal(norm.rocketOnly, true);
  assert.equal(hasCoupangSearchSource(norm), true);
  assert.equal(
    hasCoupangSearchSource({
      ...DEFAULT_COUPANG_MULTI_SEARCH,
      keywordSearchIncluded: false,
      goldBoxIncluded: false,
      categoryBestIncluded: false,
      coupangPlIncluded: false,
    }),
    false,
  );
});

test("키워드 분리 — 쉼표·줄바꿈 분리, 중복 제거, 최대 5개 상한", () => {
  assert.deepEqual(splitCoupangKeywords("히터, 청소기\n히터, 가습기, 공기청정기, 건조기, 제습기"), [
    "히터",
    "청소기",
    "가습기",
    "공기청정기",
    "건조기",
  ]);
});

test("다중 경로 병합·중복 제거·로켓 필터·이미 등록 상품 제외·점수 정렬", () => {
  const baseProduct = (id, name, extra = {}) => ({
    productId: id,
    productName: name,
    productImage: `https://img.example.com/${id}.jpg`,
    productPrice: 19900,
    productUrl: `https://link.coupang.com/re/AFFSDP?pageKey=${id}`,
    isRocket: false,
    isFreeShipping: false,
    ...extra,
  });

  const searchList = toCoupangCandidates(
    [
      baseProduct(101, "일반 전기 히터", { isRocket: false }),
      baseProduct(102, "로켓 전기 히터", { isRocket: true }),
      baseProduct(103, "이미 등록된 히터", { isRocket: true }),
    ],
    "SEARCH",
  );
  const goldboxList = toCoupangCandidates(
    [
      baseProduct(102, "로켓 전기 히터", { isRocket: true }),
      baseProduct(104, "골드박스 프레시 식품", { isRocket: true, isRocketFresh: true }),
    ],
    "GOLDBOX",
  );

  const selected = selectCoupangProductCandidates([...searchList, ...goldboxList], {
    keywords: ["히터"],
    rocketOnly: true,
    rocketFreshOnly: false,
    excludedSourceKeys: new Set(["103"]),
  });

  assert.equal(selected.length, 2);
  // 104: 골드박스(4) + 프레시(3) + 로켓(2) = 9점
  // 102: 골드박스(4) + 로켓(2) + 키워드(1) = 7점 (SEARCH+GOLDBOX 병합)
  assert.equal(selected[0].productId, 104);
  assert.equal(selected[1].productId, 102);
  assert.deepEqual(selected[1].sourceKinds.sort(), ["GOLDBOX", "SEARCH"]);
  assert.equal(selected[1].isGoldBox, true);
});

test("이미 등록한 소스 상품 번호 추출 — metadata.product_id · pageKey · /vp/products/번호 지원", () => {
  assert.equal(coupangSourceKeyOf({ metadata: { product_id: 123456 } }), "123456");
  assert.equal(coupangSourceKeyOf({ source_url: "https://link.coupang.com/re/AFFSDP?lptag=AF1&pageKey=778899" }), "778899");
  assert.equal(coupangSourceKeyOf({ source_url: "https://www.coupang.com/vp/products/556677?itemId=1" }), "556677");
  assert.equal(coupangSourceKeyOf({ source_url: "https://link.coupang.com/a/shortCode" }), null);
});

test("로켓 필터는 중복 병합 뒤 적용 — 검색(로켓 true) + 골드박스(로켓 false) 병합 시 골드박스 출처·점수 보존", () => {
  const sameId = 9001;
  const searchRow = toCoupangCandidates(
    [{ productId: sameId, productName: "무선 가습기", productImage: "https://img.example.com/9001.jpg", productPrice: 29000, productUrl: "https://link.coupang.com/re/AFFSDP?pageKey=9001", isRocket: true, isFreeShipping: true }],
    "SEARCH",
  );
  const goldboxRow = toCoupangCandidates(
    [{ productId: sameId, productName: "무선 가습기", productImage: "https://img.example.com/9001.jpg", productPrice: 29000, productUrl: "https://link.coupang.com/re/AFFSDP?pageKey=9001", isRocket: false, isFreeShipping: true }],
    "GOLDBOX",
  );
  const otherRocket = toCoupangCandidates(
    [{ productId: 9002, productName: "무선 가습기 프로", productImage: "https://img.example.com/9002.jpg", productPrice: 39000, productUrl: "https://link.coupang.com/re/AFFSDP?pageKey=9002", isRocket: true, isFreeShipping: true }],
    "SEARCH",
  );

  const selected = selectCoupangProductCandidates([...searchRow, ...goldboxRow, ...otherRocket], {
    keywords: ["가습기"],
    rocketOnly: true,
    rocketFreshOnly: false,
  });

  assert.equal(selected.length, 2);
  // 9001은 병합되어 isGoldBox(4) + isRocket(2) + 키워드(1) = 7점으로 9002(3점)보다 앞서야 함
  assert.equal(selected[0].productId, sameId);
  assert.equal(selected[0].isGoldBox, true);
  assert.deepEqual(selected[0].sourceKinds.sort(), ["GOLDBOX", "SEARCH"]);
});

/**
 * 격리 모의 Supabase로 서버 등록 소스 제외 키셋 커서 완전성 검증
 * (web-actions.ts loadRegisteredCoupangSourceKeys 동일 동작 규칙)
 */
async function runMockServerExclude(db, userId, accountId, opts = {}) {
  const pageSize = opts.pageSize ?? 1000;
  const serverMaxRows = opts.serverMaxRows ?? pageSize; // PostgREST max-rows가 pageSize보다 작은 경우 시뮬레이션
  const maxRows = opts.maxRows ?? 20_000;
  const maxRequests = opts.maxRequests ?? 200;

  const cleanAccountId = String(accountId ?? "").trim();
  if (!cleanAccountId) return { ok: false, error: "운영할 Threads 계정을 먼저 선택해 주세요." };
  if (db.accountError) return { ok: false, error: "선택한 Threads 계정을 확인하지 못했습니다." };
  const account = db.accounts.find((a) => a.id === cleanAccountId && a.user_id === userId);
  if (!account) return { ok: false, error: "내가 연결한 Threads 계정을 찾지 못했습니다." };

  const keys = new Set();
  let scanned = 0;
  let lastId = null;

  for (let req = 0; req < maxRequests; req++) {
    if (db.failAtPage === req) return { ok: false, error: "등록된 쿠팡 상품 목록을 확인하지 못했습니다." };
    if (typeof db.beforeRequest === "function") db.beforeRequest(req);

    const rows = db.sources
      .filter((s) => s.user_id === userId && s.account_id === account.id && s.source_type === "coupang")
      .filter((s) => (lastId === null ? true : s.id > lastId))
      .sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0))
      .slice(0, Math.min(pageSize, serverMaxRows));

    if (rows.length === 0) return { ok: true, keys, scanned };
    scanned += rows.length;
    if (scanned > maxRows) return { ok: false, error: "등록된 쿠팡 상품이 너무 많아 전체 제외 목록을 확인하지 못했습니다." };
    for (const row of rows) {
      const k = coupangSourceKeyOf(row);
      if (k) keys.add(k);
    }
    lastId = rows[rows.length - 1].id;
  }
  return { ok: false, error: "등록된 쿠팡 상품이 너무 많아 전체 제외 목록을 확인하지 못했습니다." };
}

test("서버 등록 소스 제외 — 키셋 커서로 500행 서버 상한·중간 행 삭제·20,000행 경계·권한·조회 실패 완전성 검증", async () => {
  const accounts = [
    { id: "acc-1", user_id: "user-a" },
    { id: "acc-2", user_id: "user-a" },
    { id: "acc-other", user_id: "user-b" },
  ];

  // 1) 무효·타 회원 계정 및 조회 실패 fail-closed
  assert.equal((await runMockServerExclude({ accounts, sources: [] }, "user-a", "")).ok, false);
  assert.equal((await runMockServerExclude({ accounts, sources: [] }, "user-a", "acc-other")).ok, false);
  assert.equal((await runMockServerExclude({ accounts, sources: [] }, "user-a", "acc-unknown")).ok, false);
  assert.equal((await runMockServerExclude({ accounts, sources: [], accountError: true }, "user-a", "acc-1")).ok, false);
  assert.equal((await runMockServerExclude({ accounts, sources: [], failAtPage: 0 }, "user-a", "acc-1")).ok, false);

  // 2) PostgREST max-rows=500(< pageSize 1000) 환경에서 2,350건 끝까지 누락 0 + 선택 계정/회원/플랫폼 격리
  const makeSources = (n) =>
    Array.from({ length: n }, (_, idx) => {
      const num = idx + 1;
      return {
        id: `src-${String(num).padStart(6, "0")}`,
        user_id: "user-a",
        account_id: "acc-1",
        source_type: "coupang",
        source_url: `https://link.coupang.com/re/AFFSDP?pageKey=${100000 + num}`,
        metadata: null,
      };
    });

  const sources2350 = [
    ...makeSources(2350),
    { id: "src-999001", user_id: "user-a", account_id: "acc-2", source_type: "coupang", source_url: "https://www.coupang.com/vp/products/888888", metadata: null },
    { id: "src-999002", user_id: "user-b", account_id: "acc-other", source_type: "coupang", source_url: "https://www.coupang.com/vp/products/777777", metadata: null },
    { id: "src-999003", user_id: "user-a", account_id: "acc-1", source_type: "aliexpress", source_url: "https://www.coupang.com/vp/products/666666", metadata: null },
  ];

  const res500 = await runMockServerExclude({ accounts, sources: sources2350 }, "user-a", "acc-1", { pageSize: 1000, serverMaxRows: 500 });
  assert.equal(res500.ok, true);
  assert.equal(res500.keys.size, 2350);
  assert.equal(res500.keys.has("100250"), true);
  assert.equal(res500.keys.has("100501"), true); // 500행 서버 상한 경계 너머 누락 0
  assert.equal(res500.keys.has("102350"), true);
  assert.equal(res500.keys.has("888888"), false);
  assert.equal(res500.keys.has("777777"), false);
  assert.equal(res500.keys.has("666666"), false);

  // 3) 1페이지와 2페이지 사이 앞쪽 행 1개 삭제 시에도 경계 행(501번째) 누락 0
  const mutableSources = makeSources(1200);
  const resDeleteBetween = await runMockServerExclude(
    {
      accounts,
      sources: mutableSources,
      beforeRequest: (req) => {
        if (req === 1) mutableSources.shift(); // 첫 페이지 읽은 뒤 맨 앞 행 삭제
      },
    },
    "user-a",
    "acc-1",
    { pageSize: 500, serverMaxRows: 500 },
  );
  assert.equal(resDeleteBetween.ok, true);
  assert.equal(resDeleteBetween.keys.has("100500"), true);
  assert.equal(resDeleteBetween.keys.has("100501"), true); // offset 방식이면 밀려 빠지지만 커서는 유지
  assert.equal(resDeleteBetween.keys.has("101200"), true);

  // 4) 실제 상한 경계 19,999 · 20,000 통과, 20,001 fail-closed
  const res19999 = await runMockServerExclude({ accounts, sources: makeSources(19999) }, "user-a", "acc-1", { pageSize: 1000, maxRows: 20_000 });
  assert.equal(res19999.ok, true);
  assert.equal(res19999.keys.size, 19999);
  const res20000 = await runMockServerExclude({ accounts, sources: makeSources(20000) }, "user-a", "acc-1", { pageSize: 1000, maxRows: 20_000 });
  assert.equal(res20000.ok, true);
  assert.equal(res20000.keys.size, 20000);
  const res20001 = await runMockServerExclude({ accounts, sources: makeSources(20001) }, "user-a", "acc-1", { pageSize: 1000, maxRows: 20_000 });
  assert.equal(res20001.ok, false);

  // 5) 중간 페이지 오류 시 fail-closed
  const failMid = await runMockServerExclude({ accounts, sources: sources2350, failAtPage: 1 }, "user-a", "acc-1", { pageSize: 1000, serverMaxRows: 500 });
  assert.equal(failMid.ok, false);
});
