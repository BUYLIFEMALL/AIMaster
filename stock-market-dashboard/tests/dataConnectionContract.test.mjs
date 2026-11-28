import { test } from "node:test";
import assert from "node:assert/strict";
import {
  DEFAULT_FLAGS, connectionMode,
  DISCLOSURE_ALLOWED_FIELDS, sanitizeDisclosure, buildPublicDisclosureView, dartViewerUrl,
  DISCLOSURE_SOURCE_LABEL, DISCLOSURE_RIGHTS_NOTE, DISCLOSURE_PUBLISH_STATUS,
  MEMBER_STATUS, normalizeMemberResponse, assertSingleOwner,
  buildServerSettingsPayload, checkServerPayload,
} from "../src/lib/dataConnectionContract.mjs";

// 합성 값 — 실제 키가 아니다
const FAKE_KEY = "SYNTHETIC-KEY-0000-not-real";
const RAW_DISCLOSURE = {
  corpName: "합성 회사 가",
  stockCode: "SYN001",
  reportName: "주요사항보고서(합성)",
  receiptNo: "20261127000123",
  receiptDate: "20261127",
  body: "공시 본문 전체(합성)",
  attachments: ["a.pdf"],
  summary: "요약(합성)",
  dartUrl: "https://example.invalid/evil",
};

test("실제 연동·공용 공개는 기본 꺼짐, 계약 단계는 늘 합성 모드", () => {
  assert.deepEqual({ ...DEFAULT_FLAGS }, { realConnection: false, publicDisclosures: false });
  assert.ok(Object.isFrozen(DEFAULT_FLAGS));
  assert.equal(connectionMode().mode, "synthetic");
  assert.equal(connectionMode({ realConnection: true }).mode, "synthetic");
  assert.equal(connectionMode({ realConnection: true }).realRequested, true);
});

test("공시 한 줄: 허용 칸만 남고 본문·첨부·요약·외부 링크는 버림", () => {
  const r = sanitizeDisclosure(RAW_DISCLOSURE);
  assert.equal(r.ok, true);
  assert.deepEqual(Object.keys(r.item).sort(), [...DISCLOSURE_ALLOWED_FIELDS].sort());
  assert.equal(r.item.receiptDate, "2026-11-27");
  assert.equal(r.item.dartUrl, "https://dart.fss.or.kr/dsaf001/main.do?rcpNo=20261127000123");
  for (const k of ["body", "attachments", "summary", "dartUrl"]) assert.ok(r.dropped.includes(k), k);
  assert.doesNotMatch(JSON.stringify(r.item), /본문|요약|a\.pdf|example\.invalid/);
});

test("공시 한 줄: 형식 오류는 버림(접수번호·날짜·회사명·제목)", () => {
  assert.equal(sanitizeDisclosure({ ...RAW_DISCLOSURE, receiptNo: "123" }).ok, false);
  assert.equal(sanitizeDisclosure({ ...RAW_DISCLOSURE, receiptDate: "20260230" }).ok, false);
  assert.equal(sanitizeDisclosure({ ...RAW_DISCLOSURE, corpName: " " }).ok, false);
  assert.equal(sanitizeDisclosure({ ...RAW_DISCLOSURE, reportName: undefined }).ok, false);
  assert.equal(sanitizeDisclosure(null).ok, false);
  assert.equal(sanitizeDisclosure({ ...RAW_DISCLOSURE, stockCode: "12" }).item.stockCode, ""); // 비상장 등은 빈 코드
  assert.equal(dartViewerUrl("abc"), null);
});

test("공용 공시 화면: 기본은 관리자에게만, 일반 회원에게는 안 보임", () => {
  const member = buildPublicDisclosureView([RAW_DISCLOSURE]);
  assert.equal(member.visible, false);
  assert.equal(member.items.length, 0);
  const admin = buildPublicDisclosureView([RAW_DISCLOSURE], { viewer: { isAdmin: true } });
  assert.equal(admin.visible, true);
  assert.equal(admin.adminPreview, true);
  const open = buildPublicDisclosureView([RAW_DISCLOSURE], { flags: { publicDisclosures: true } });
  assert.equal(open.visible, true);
  assert.equal(open.adminPreview, false);
  assert.match(open.sourceLabel, /DART/);
});

test("공시 표시 기준: 출처에 공공누리 제1유형, 제3자 권리 안내, 실제 공개 전 상태가 늘 붙는다", () => {
  for (const v of [
    buildPublicDisclosureView([RAW_DISCLOSURE]),
    buildPublicDisclosureView([RAW_DISCLOSURE], { viewer: { isAdmin: true } }),
    buildPublicDisclosureView([], { flags: { publicDisclosures: true } }),
  ]) {
    assert.equal(v.sourceLabel, DISCLOSURE_SOURCE_LABEL);
    assert.match(v.sourceLabel, /금융감독원 전자공시시스템\(DART\).*공공누리 제1유형/);
    assert.equal(v.rightsNote, DISCLOSURE_RIGHTS_NOTE);
    assert.match(v.rightsNote, /본문과 첨부.*싣지 않습니다/);
    assert.equal(v.publishStatus, DISCLOSURE_PUBLISH_STATUS);
    assert.match(v.publishStatus, /실제 공개 전/);
    for (const it of v.items) for (const k of ["body", "attachments", "summary"]) assert.equal(it[k], undefined);
  }
});

test("공용 공시 화면: 중복·형식 오류 제외, 최신순, 빈 목록 안내", () => {
  const list = [
    RAW_DISCLOSURE,
    { ...RAW_DISCLOSURE }, // 중복
    { ...RAW_DISCLOSURE, receiptNo: "20261128000001", receiptDate: "2026-11-28" },
    { ...RAW_DISCLOSURE, receiptNo: "bad" },
  ];
  const v = buildPublicDisclosureView(list, { flags: { publicDisclosures: true } });
  assert.deepEqual(v.items.map((i) => i.receiptNo), ["20261128000001", "20261127000123"]);
  assert.equal(v.rejected, 2);
  for (const it of v.items) assert.equal(it.body, undefined);
  const empty = buildPublicDisclosureView([], { flags: { publicDisclosures: true } });
  assert.equal(empty.items.length, 0);
  assert.match(empty.reason, /없습니다/);
});

const OK_ENVELOPE = { kind: "ok", items: [{ date: "20261127", code: "SYN-A", name: "합성 종목 가", close: 12300, changePct: 1.2, volume: 1000, serviceKey: FAKE_KEY }] };

test("회원 응답 정리: 그 회원 것으로 표시하고 허용 칸만 남김(키 칸 버림)", () => {
  const r = normalizeMemberResponse({ ownerId: "member-1", source: "fsc-stock", envelope: OK_ENVELOPE });
  assert.equal(r.status, "ok");
  assert.equal(r.rows[0].ownerId, "member-1");
  assert.equal(r.rows[0].date, "2026-11-27");
  assert.equal(r.rows[0].serviceKey, undefined);
  assert.doesNotMatch(JSON.stringify(r), new RegExp(FAKE_KEY));
  assert.match(r.sourceLabel, /공공누리 제4유형/);
  assert.equal(normalizeMemberResponse({ ownerId: "m", source: "krx", envelope: OK_ENVELOPE }).sourceLabel, "KRX 통계정보");
});

test("회원 응답 정리: 빈·오류 상태마다 정해진 문구, 자료는 비움(대체 없음)", () => {
  for (const code of ["no-extension", "no-key", "key-error", "quota", "not-yet"]) {
    const r = normalizeMemberResponse({ ownerId: "m", source: "fsc-index", envelope: { kind: "error", code } });
    assert.equal(r.status, code);
    assert.equal(r.message, MEMBER_STATUS[code]);
    assert.deepEqual(r.rows, []);
  }
  assert.equal(normalizeMemberResponse({ ownerId: "m", source: "fsc-index", envelope: { kind: "ok", items: [] } }).status, "empty");
  assert.equal(normalizeMemberResponse({ ownerId: "m", source: "fsc-index", envelope: { kind: "error", code: "ok" } }).status, "malformed");
  assert.equal(normalizeMemberResponse({ ownerId: "m", source: "fsc-index", envelope: { kind: "error", code: "weird" } }).status, "malformed");
  assert.equal(normalizeMemberResponse({ ownerId: "m", source: "fsc-index", envelope: null }).status, "malformed");
  assert.equal(normalizeMemberResponse({ ownerId: "m", source: "nope", envelope: OK_ENVELOPE }).status, "unknown-source");
  const bad = { kind: "ok", items: [{ date: "x", code: "SYN-A", close: 100 }] };
  assert.equal(normalizeMemberResponse({ ownerId: "m", source: "fsc-stock", envelope: bad }).status, "malformed");
  const zero = { kind: "ok", items: [{ date: "2026-11-27", code: "SYN-A", close: 0 }] };
  assert.equal(normalizeMemberResponse({ ownerId: "m", source: "fsc-stock", envelope: zero }).status, "malformed");
  assert.throws(() => normalizeMemberResponse({ ownerId: "", source: "fsc-stock", envelope: OK_ENVELOPE }));
});

test("회원별 격리: 다른 회원 자료가 섞이면 거부", () => {
  const a = normalizeMemberResponse({ ownerId: "member-1", source: "fsc-stock", envelope: OK_ENVELOPE }).rows;
  const b = normalizeMemberResponse({ ownerId: "member-2", source: "fsc-stock", envelope: OK_ENVELOPE }).rows;
  assert.equal(assertSingleOwner(a, "member-1"), true);
  assert.throws(() => assertSingleOwner([...a, ...b], "member-1"), /다른 회원/);
});

test("서버로 가는 설정: 관심종목 코드·조건만, 키·시세 원자료는 빠짐", () => {
  const payload = buildServerSettingsPayload({
    apiKey: FAKE_KEY,
    rows: [{ close: 100 }],
    watchlist: [
      { code: "SYN-A", conditionIds: ["ma_cross", "near_high", "BAD ID"], params: { ma_cross: { short: 5, long: 20, appsecret: 1 }, near_high: { window: 20, withinPct: 3 } }, close: 12300, serviceKey: FAKE_KEY },
      { code: "삼성전자", conditionIds: [] }, // 형식 밖 코드는 제외
    ],
  });
  assert.deepEqual(payload, {
    watchlist: [{ code: "SYN-A", conditionIds: ["ma_cross", "near_high"], params: { ma_cross: { short: 5, long: 20 }, near_high: { window: 20, withinPct: 3 } } }],
  });
  const check = checkServerPayload(payload, { secrets: [FAKE_KEY] });
  assert.equal(check.ok, true, JSON.stringify(check.violations));
});

test("서버 자료 검사기: 키 문자열·키 칸·시세 칸을 잡는다", () => {
  const bad = { watchlist: [{ code: "SYN-A", note: `메모 ${FAKE_KEY}` }], serviceKey: "x", items: [{ close: 1 }], appSecret: "y" };
  const r = checkServerPayload(bad, { secrets: [FAKE_KEY] });
  assert.equal(r.ok, false);
  const whys = r.violations.map((v) => `${v.path}:${v.why}`);
  assert.ok(whys.some((w) => w.startsWith("$.watchlist[0].note:키 문자열")));
  assert.ok(whys.some((w) => w.startsWith("$.serviceKey:")));
  assert.ok(whys.some((w) => w.startsWith("$.items:")));
  assert.ok(whys.some((w) => w.startsWith("$.items[0].close:")));
  assert.ok(whys.some((w) => w.startsWith("$.appSecret:")));
  // 조건 이름 near_high는 시세 칸이 아님
  assert.equal(checkServerPayload({ params: { near_high: { window: 20 } } }).ok, true);
});

test("이 모듈은 외부 주소를 호출하지 않는다(코드에 fetch·XMLHttpRequest·import 외부 없음)", async () => {
  const { readFile } = await import("node:fs/promises");
  const src = await readFile(new URL("../src/lib/dataConnectionContract.mjs", import.meta.url), "utf8");
  assert.doesNotMatch(src, /\bfetch\s*\(|XMLHttpRequest|WebSocket|chrome\.|createClient|process\.env/);
  assert.doesNotMatch(src, /^import /m);
});
