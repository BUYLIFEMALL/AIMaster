// D6 실제 연동 전 「합성 계약」 — 정책 결정(보관 기간·공급자 이용 허용·가격/등급·키 관리 방식)과 상관없이 지켜야 할 경계만 코드로 둔다.
// 근거: docs/analysis-stock-20261128/PLAN_20261128_STOCK_PROGRAM.md §8 (커밋 55bc2f021), Master dispatch msg_d7bc25314894.
// 이 파일은 실제 키·외부 주소 호출·API·DB·확장·예약 작업을 전혀 하지 않는다. 입력은 모두 호출하는 쪽이 넘긴 합성 값이다.

/** 실제 연동·공용 공개는 기본 꺼짐. 켜는 것은 운영 전 결정 뒤 별도 작업에서만. */
export const DEFAULT_FLAGS = Object.freeze({ realConnection: false, publicDisclosures: false });

/** 지금 단계의 동작 방식. 실제 연동 플래그가 켜져 있어도 이 계약 단계에서는 「합성」으로만 돌려준다. */
export function connectionMode(flags = DEFAULT_FLAGS) {
  return { mode: "synthetic", realRequested: flags?.realConnection === true, note: "실제 연동은 운영 전 결정 뒤 별도 작업에서 켭니다." };
}

// ───────── 공용 공시 목록 ─────────

/** 공용 공시 목록에 남길 수 있는 칸(§8-2). 본문·첨부·요약 등 나머지는 모두 버린다. */
export const DISCLOSURE_ALLOWED_FIELDS = Object.freeze(["corpName", "stockCode", "reportName", "receiptNo", "receiptDate", "dartUrl"]);
// 공시 목록 출처 표기 — 공공데이터포털 「금융감독원_공시정보_공시검색」(data.go.kr 3075133) 이용허락범위 「공공저작물 : 출처표시 (제 1유형)」(2026-11-28 확인).
export const DISCLOSURE_SOURCE_LABEL = "출처: 금융감독원 전자공시시스템(DART), 공공누리 제1유형(출처표시)";
// 공시 본문·첨부는 작성 회사 등 제3자 권리가 있을 수 있어 표시·저장하지 않는다(공공데이터법 제17조①2호, Master msg_57b3363f7dc7).
export const DISCLOSURE_RIGHTS_NOTE = "공시 본문과 첨부는 작성 회사 등의 권리가 있어 여기에 싣지 않습니다. 제목을 누르면 DART 원문으로 이동합니다.";
/** 지금 단계에서는 실제 공개를 하지 않는다(합성 미리보기만). 공개는 주인님·Master 결정 뒤 별도 작업. */
export const DISCLOSURE_PUBLISH_STATUS = "합성 미리보기 — 실제 공개 전";

const RECEIPT_NO = /^\d{14}$/;
const STOCK_CODE = /^[0-9A-Z]{6}$/;

/** 접수번호로만 원문 링크를 만든다(외부에서 받은 링크 문자열은 쓰지 않음). 문자열을 만들 뿐 호출하지 않는다. */
export function dartViewerUrl(receiptNo) {
  return RECEIPT_NO.test(receiptNo) ? `https://dart.fss.or.kr/dsaf001/main.do?rcpNo=${receiptNo}` : null;
}

function toIsoDate(v) {
  const s = String(v ?? "");
  const m = /^(\d{4})-?(\d{2})-?(\d{2})$/.exec(s);
  if (!m) return null;
  const iso = `${m[1]}-${m[2]}-${m[3]}`;
  const d = new Date(`${iso}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === iso ? iso : null;
}

/**
 * 공시 한 줄 정리. 허용 칸만 남기고, 형식이 틀리면 버린다.
 * @returns {{ ok: boolean, item: object|null, dropped: string[], errors: string[] }}
 */
export function sanitizeDisclosure(raw) {
  const r = raw && typeof raw === "object" ? raw : {};
  const dropped = Object.keys(r).filter((k) => !DISCLOSURE_ALLOWED_FIELDS.includes(k) || k === "dartUrl");
  const errors = [];
  const corpName = typeof r.corpName === "string" ? r.corpName.trim().slice(0, 100) : "";
  const reportName = typeof r.reportName === "string" ? r.reportName.trim().slice(0, 300) : "";
  const receiptNo = typeof r.receiptNo === "string" ? r.receiptNo.trim() : "";
  const stockCode = typeof r.stockCode === "string" && STOCK_CODE.test(r.stockCode.trim()) ? r.stockCode.trim() : "";
  const receiptDate = toIsoDate(r.receiptDate);
  if (!corpName) errors.push("회사명 없음");
  if (!reportName) errors.push("보고서명 없음");
  if (!RECEIPT_NO.test(receiptNo)) errors.push("접수번호 형식 오류");
  if (!receiptDate) errors.push("접수일 형식 오류");
  if (errors.length) return { ok: false, item: null, dropped, errors };
  return { ok: true, item: { corpName, stockCode, reportName, receiptNo, receiptDate, dartUrl: dartViewerUrl(receiptNo) }, dropped, errors };
}

/**
 * 공용 공시 화면 모델. 공개 플래그가 꺼져 있으면 관리자에게만 보인다(§8-2 결정 조건, 기본 꺼짐).
 * @param {unknown[]} rawList
 * @param {{ flags?: object, viewer?: { isAdmin?: boolean } }} opts
 */
export function buildPublicDisclosureView(rawList, { flags = DEFAULT_FLAGS, viewer = {} } = {}) {
  const visible = flags?.publicDisclosures === true || viewer?.isAdmin === true;
  if (!visible) {
    return { visible: false, reason: "공용 공시는 공개 전 확인을 마칠 때까지 관리자에게만 보입니다.", items: [], rejected: 0, sourceLabel: DISCLOSURE_SOURCE_LABEL, rightsNote: DISCLOSURE_RIGHTS_NOTE, publishStatus: DISCLOSURE_PUBLISH_STATUS };
  }
  const items = [];
  let rejected = 0;
  const seen = new Set();
  for (const raw of Array.isArray(rawList) ? rawList : []) {
    const r = sanitizeDisclosure(raw);
    if (!r.ok || seen.has(r.item.receiptNo)) { rejected++; continue; }
    seen.add(r.item.receiptNo);
    items.push(r.item);
  }
  items.sort((a, b) => b.receiptDate.localeCompare(a.receiptDate) || b.receiptNo.localeCompare(a.receiptNo));
  return {
    visible: true,
    adminPreview: flags?.publicDisclosures !== true,
    reason: items.length ? "" : "표시할 공시가 없습니다.",
    items,
    rejected,
    sourceLabel: DISCLOSURE_SOURCE_LABEL,
    rightsNote: DISCLOSURE_RIGHTS_NOTE,
    publishStatus: DISCLOSURE_PUBLISH_STATUS,
  };
}

// ───────── 회원 개인 시세(회원 PC) ─────────

export const MEMBER_SOURCES = Object.freeze({
  "fsc-stock": { name: "금융위원회 주식시세정보(공공데이터포털)", label: "출처: 금융위원회(공공데이터포털), 공공누리 제4유형" },
  "fsc-index": { name: "금융위원회 지수시세정보(공공데이터포털)", label: "출처: 금융위원회(공공데이터포털), 공공누리 제4유형" },
  krx: { name: "KRX OPEN API", label: "KRX 통계정보" },
  broker: { name: "증권사 Open API", label: "출처: 회원 본인 증권사 계좌" },
});

/** §8-6 빈·오류 상태 문구. 어떤 상태에서도 다른 키·다른 날 자료로 대신 채우지 않는다. */
export const MEMBER_STATUS = Object.freeze({
  ok: "",
  "no-extension": "크롬 확장을 설치하면 내 키로 시세를 볼 수 있어요.",
  "no-key": "이 자료를 보려면 본인 키를 등록해 주세요. 다른 사람의 키로 대신 보여 드리지 않습니다.",
  "key-error": "키가 만료되었거나 맞지 않습니다. 발급처에서 다시 확인해 주세요.",
  quota: "오늘 호출 한도에 닿았습니다. 내일 다시 시도합니다.",
  "not-yet": "아직 이 날짜 자료가 반영되지 않았습니다.",
  empty: "받은 자료가 비어 있습니다.",
  malformed: "받은 자료 형식이 맞지 않아 표시하지 않습니다.",
  "unknown-source": "알 수 없는 출처입니다.",
});

const ROW_FIELDS = Object.freeze(["date", "code", "name", "close", "changePct", "volume", "turnover"]);

/**
 * 회원 PC에서 받은 합성 응답 봉투를 그 회원 것으로 정리한다.
 * 봉투: { kind: 'ok', items: [...] } | { kind: 'error', code: 'no-extension'|'no-key'|'key-error'|'quota'|'not-yet' }
 * @returns {{ ownerId: string, source: string, status: string, message: string, rows: object[], sourceLabel: string }}
 */
export function normalizeMemberResponse({ ownerId, source, envelope }) {
  if (typeof ownerId !== "string" || !ownerId) throw new Error("ownerId가 필요합니다");
  const meta = MEMBER_SOURCES[source];
  const base = { ownerId, source, rows: [], sourceLabel: meta?.label ?? "" };
  if (!meta) return { ...base, status: "unknown-source", message: MEMBER_STATUS["unknown-source"] };
  if (!envelope || typeof envelope !== "object") return { ...base, status: "malformed", message: MEMBER_STATUS.malformed };
  if (envelope.kind === "error") {
    const code = Object.hasOwn(MEMBER_STATUS, envelope.code) && envelope.code !== "ok" ? envelope.code : "malformed";
    return { ...base, status: code, message: MEMBER_STATUS[code] };
  }
  if (envelope.kind !== "ok" || !Array.isArray(envelope.items)) return { ...base, status: "malformed", message: MEMBER_STATUS.malformed };
  if (!envelope.items.length) return { ...base, status: "empty", message: MEMBER_STATUS.empty };
  const rows = [];
  for (const it of envelope.items) {
    const date = toIsoDate(it?.date);
    const close = Number(it?.close);
    if (!date || typeof it?.code !== "string" || !Number.isFinite(close) || close <= 0) {
      return { ...base, status: "malformed", message: MEMBER_STATUS.malformed };
    }
    const row = { ownerId };
    for (const f of ROW_FIELDS) if (it[f] !== undefined) row[f] = f === "date" ? date : it[f];
    rows.push(row);
  }
  return { ...base, status: "ok", message: "", rows };
}

/** 여러 회원 자료가 섞이면 거부한다(회원별 격리). */
export function assertSingleOwner(rows, ownerId) {
  const other = (rows ?? []).find((r) => r?.ownerId !== ownerId);
  if (other) throw new Error("다른 회원의 자료가 섞여 있습니다");
  return true;
}

// ───────── 서버로 가는 설정 자료 ─────────

/** 서버에 보낼 수 있는 것은 관심종목 코드와 조건 설정뿐(§8-5). */
export const SERVER_PAYLOAD_SHAPE = Object.freeze({ watchlist: ["code", "conditionIds", "params"] });

/** 키·토큰·시세 원자료로 보이는 칸 이름(이름 전체 기준 — 조건 id `near_high` 같은 이름은 걸리지 않게) */
const FORBIDDEN_KEY_RE = /^(.*key|.*secret|.*token|password|auth.*|credential.*|close|open|high|low|price|volume|turnover|change_?pct|quote|items|rows)$/i;

/**
 * 회원 설정을 서버로 보낼 모양으로 만든다. 허용 칸 외는 버린다.
 * @param {{ watchlist?: { code: string, conditionIds?: string[], params?: object }[] }} settings
 */
export function buildServerSettingsPayload(settings) {
  const list = Array.isArray(settings?.watchlist) ? settings.watchlist : [];
  return {
    watchlist: list
      .filter((w) => typeof w?.code === "string" && /^[0-9A-Z-]{1,12}$/.test(w.code))
      .map((w) => ({
        code: w.code,
        conditionIds: Array.isArray(w.conditionIds) ? w.conditionIds.filter((c) => typeof c === "string" && /^[a-z_]{1,40}$/.test(c)) : [],
        params: sanitizeParams(w.params),
      })),
  };
}

/** 조건 숫자 설정만(예: { ma_cross: { short: 5, long: 20 } }) */
function sanitizeParams(p) {
  const out = {};
  if (!p || typeof p !== "object") return out;
  for (const [cond, obj] of Object.entries(p)) {
    if (!/^[a-z_]{1,40}$/.test(cond) || !obj || typeof obj !== "object") continue;
    const clean = {};
    for (const [k, v] of Object.entries(obj)) if (/^[A-Za-z]{1,20}$/.test(k) && !FORBIDDEN_KEY_RE.test(k) && Number.isFinite(v)) clean[k] = v;
    out[cond] = clean;
  }
  return out;
}

/**
 * 서버로 갈 자료에 키 문자열·키 같은 칸·시세 원자료 칸이 없는지 검사한다.
 * @param {unknown} payload
 * @param {{ secrets?: string[] }} opts 회원 키 문자열(합성) — 값이 그대로 들어 있으면 위반
 * @returns {{ ok: boolean, violations: { path: string, why: string }[] }}
 */
export function checkServerPayload(payload, { secrets = [] } = {}) {
  const violations = [];
  const walk = (v, path) => {
    if (typeof v === "string") {
      for (const s of secrets) if (s && s.length >= 6 && v.includes(s)) violations.push({ path, why: "키 문자열 포함" });
    } else if (Array.isArray(v)) v.forEach((x, i) => walk(x, `${path}[${i}]`));
    else if (v && typeof v === "object") {
      for (const [k, x] of Object.entries(v)) {
        if (FORBIDDEN_KEY_RE.test(k)) violations.push({ path: `${path}.${k}`, why: "키·시세 원자료 칸" });
        walk(x, `${path}.${k}`);
      }
    }
  };
  walk(payload, "$");
  return { ok: violations.length === 0, violations };
}
