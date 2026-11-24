// 카톡·이메일 받기(2026-10-25, 웹 docs/PLAN_20261025_KAKAO_EMAIL.md). 회원 PC에서 회원 본인 카카오 토큰·Resend 키로 바로 보낸다(매물이 우리 서버를 거치지 않음).
// 요청 모양은 웹 lib/notifySend.ts와 같다.
import { EVENT_LABEL } from "./compare.js";
import { ALERT_PREFIX } from "./telegram.js";
import { articleUrl, phoneText } from "./listing.js";

const KAKAO_LABEL = { new: "신규", priceDown: "가격 내림", priceUp: "가격 오름", gone: "사라짐" };

export const RESEND_FROM = "부동산 실시간 매물 알림 <onboarding@resend.dev>";
const SITE = "https://realty-listing-alert.buylife.xyz";
const RESULT_URL = `${SITE}/dashboard#results`;

/** 카톡 「결과 보기」가 열 주소: 새 매물·가격 변동이 있으면 첫 매물의 네이버 화면(우리 /api/go를 거쳐 — 회원 카카오 앱엔 우리 도메인 하나만 등록), 없으면 대시보드. */
// 2026-10-26 주인님 「결과보기를 클릭하면 전혀 다른 링크」: 글은 첫 감시 단지 이름, 링크는 다른 단지의 매물 1건이라 어긋나 보였다
// → 변동이 생긴 첫 단지의 「매물 목록 화면」으로 보내고, 버튼 이름에 그 단지 이름을 쓴다.
function firstChanged(perTarget) {
  for (const t of perTarget) {
    const e = (t.events || []).find((x) => x.item?.complexNo);
    if (e) return { name: t.name, complexNo: e.item.complexNo };
  }
  return null;
}

export function kakaoLinkFor(perTarget) {
  const c = firstChanged(perTarget);
  return c ? `${SITE}/api/go?u=${encodeURIComponent(`https://new.land.naver.com/complexes/${c.complexNo}`)}` : RESULT_URL;
}

/** 카톡 버튼 이름 — 「백송풍림,삼호 매물 보기」(이름이 길면 줄임) */
export function kakaoButtonFor(perTarget) {
  const c = firstChanged(perTarget);
  if (!c?.name) return "결과 보기";
  const n = c.name.length > 8 ? `${c.name.slice(0, 8)}…` : c.name;
  return `${n} 매물 보기`;
}

/** 카톡용 짧은 요약(카카오 텍스트 템플릿 200자 제한). 엑셀은 못 붙이므로 안내 한 줄. */
/** 「신규 2 · 가격 내림 1」 — 변동이 없으면 빈 글자 */
function countText(perTarget) {
  const counts = {};
  for (const t of perTarget) for (const e of t.events) counts[e.type] = (counts[e.type] || 0) + 1;
  return Object.entries(counts).map(([k, n]) => `${KAKAO_LABEL[k] || EVENT_LABEL[k]} ${n}`).join(" · ");
}

export function buildKakaoText(perTarget) {
  // 카톡은 🆕 같은 일부 그림문자를 네모로 그려서(2026-10-25 실물) 글자만 쓴다
  const countText_ = countText(perTarget) || "변동 없음";
  // 변동이 생긴 단지 이름을 앞에(2026-10-26 — 첫 감시 단지 이름이 나와 링크와 어긋나 보이던 문제)
  const changed = perTarget.filter((t) => t.events?.length && t.name);
  const all = perTarget.filter((t) => t.name).length;
  const where = changed.length
    ? `${changed[0].name}${changed.length > 1 ? ` 외 ${changed.length - 1}곳` : ""} 변동 · 감시 ${all}곳`
    : all ? `감시 ${all}곳` : "";
  const first = perTarget.some((t) => t.firstRun) ? "\n(첫 수집은 기준으로 저장했어요)" : "";
  return `${ALERT_PREFIX} ${countText_}\n${where}${first}\n엑셀은 텔레그램·이메일로 받아요.`.slice(0, 200);
}

export async function sendKakaoMemo(accessToken, text, url = RESULT_URL, buttonTitle = "결과 보기") {
  const template = { object_type: "text", text: text.slice(0, 200), link: { web_url: url, mobile_web_url: url }, button_title: buttonTitle };
  const res = await fetch("https://kapi.kakao.com/v2/api/talk/memo/default/send", {
    method: "POST",
    headers: { Authorization: `Bearer ${accessToken}`, "Content-Type": "application/x-www-form-urlencoded;charset=utf-8" },
    body: new URLSearchParams({ template_object: JSON.stringify(template) }).toString(),
  });
  if (!res.ok) {
    const j = await res.json().catch(() => ({}));
    const err = new Error(`카카오 보내기 실패(${res.status}) ${j.msg || ""}`.trim());
    err.status = res.status; // 실패 종류 판정용(L-6) — 문구는 예전 그대로
    throw err;
  }
}

// ── 카톡 실패 알리기(L-6, 2026-11-16) ──────────────────────────────
// 실패를 확장 기록 한 줄로만 남기면 회원이 모른다(11-13 시험 계정 401). 실패 상태를 저장해 팝업·다른 채널 요약에 알린다.
// 자동으로 다시 보내지 않는다(결과 불확실 시 재실행 금지) — 다음 회차가 정상 흐름으로 보낸다.
// 저장하는 것은 상태 코드·종류·시각·토큰 지문(되돌릴 수 없는 해시 앞 16자리)뿐 — 토큰·매물 내용은 저장하지 않는다.

/** 실패 종류: 401·403 = 연결이 끊김(다시 연결 필요) / 다른 응답 코드 = 카카오가 거절 / 응답 코드 없음 = 네트워크 */
export function kakaoFailState(err, fingerprint, at = new Date().toISOString()) {
  const status = Number.isInteger(err?.status) ? err.status : 0;
  const kind = status === 401 || status === 403 ? "reconnect" : status ? "rejected" : "network";
  return { kind, status, fp: String(fingerprint || ""), at };
}

/** 이미 「연결 끊김」으로 확인된 같은 토큰이면 보내지 않는다 — 저장해 둔 옛 설정(캐시)의 토큰을 다시 쓰거나 401을 반복하지 않게.
 *  다시 연결하면 서버가 새 토큰을 주므로 지문이 달라져 다시 보낸다. 네트워크·거절은 다음 회차에 그대로 보낸다. */
export function shouldSkipKakao(failed, fingerprint) {
  return !!failed && failed.kind === "reconnect" && !!failed.fp && failed.fp === String(fingerprint || "");
}

/** 회원에게 보여 줄 한 줄(코드 번호만, 카카오 응답 원문은 넣지 않음) */
export function kakaoFailMessage(failed) {
  if (!failed) return "";
  // 403 = 「카카오톡 메시지 전송」 동의 없음 — 다시 연결만 하고 동의 칸을 안 켜면 또 실패한다(2026-11-23 상가 403 사고)
  if (failed.kind === "reconnect" && failed.status === 403) return "카카오톡 메시지 전송 동의가 없어요(코드 403) — 웹 「📨 받는 방법」에서 「💬 카카오 연결하기」를 눌러 동의 화면에서 「카카오톡 메시지 전송」에 체크해 주세요";
  if (failed.kind === "reconnect") return `카카오 연결이 끊겼어요(코드 ${failed.status}) — 웹 「📨 받는 방법」에서 「💬 카카오 연결하기」를 다시 눌러 주세요`;
  if (failed.kind === "rejected") return `카카오가 메시지를 받지 않았어요(코드 ${failed.status}) — 다음 회차에 다시 보내요`;
  return "카카오 서버에 닿지 못했어요(인터넷 연결) — 다음 회차에 다시 보내요";
}

/** 카톡 보내기 도우미 — 저장소(get/set)·기록(log)·발송(send)을 넣어 만든다(확장은 chrome.storage, 시험은 가짜).
 *  반환 함수 (kakao, label, ...sendArgs) → 성공 true / 실패·건너뜀 false. 한 번만 보내고 실패해도 바로 다시 보내지 않는다. */
export function makeKakaoSender({ get, set, log, send }) {
  return async function sendKakao(kakao, label, ...args) {
    const fp = await tokenFingerprint(kakao.accessToken);
    const { kakaoFailed = null } = await get("kakaoFailed");
    if (shouldSkipKakao(kakaoFailed, fp)) {
      await log(`${label} 건너뜀: ${kakaoFailMessage(kakaoFailed)}`);
      return false;
    }
    try {
      await send(kakao.accessToken, ...args);
      if (kakaoFailed) await set({ kakaoFailed: null }); // 성공하면 실패 표시 해제
      return true;
    } catch (e) {
      const failed = kakaoFailState(e, fp);
      await set({ kakaoFailed: failed });
      await log(`${label} 실패: ${kakaoFailMessage(failed)}`);
      return false;
    }
  };
}

/** 토큰 지문: SHA-256 앞 16자리(토큰을 저장하지 않고 「같은 토큰인지」만 알기 위함) */
export async function tokenFingerprint(token) {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(String(token || "")));
  return [...new Uint8Array(buf)].slice(0, 8).map((b) => b.toString(16).padStart(2, "0")).join("");
}

function toBase64(bytes) {
  let bin = "";
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) bin += String.fromCharCode(...bytes.subarray(i, i + chunk));
  return btoa(bin);
}

/** Resend로 메일 보내기. file: { bytes: Uint8Array, filename } (선택) */
const kstTime = (now) => now.toLocaleString("ko-KR", { timeZone: "Asia/Seoul", month: "numeric", day: "numeric", hour: "2-digit", minute: "2-digit", hour12: false });

/** 메일 제목: 건수가 먼저 보이게(2026-10-25 주인님 「메일 제목에 건수 표시」) — 「🏠 [매물 알림] 신규 2 · 가격 내림 1 · 매물 748건 (10. 25. 15:03)」 */
export function buildMailSubject(perTarget, { now = new Date() } = {}) {
  const total = perTarget.reduce((n, t) => n + (t.total || 0), 0);
  const ct = countText(perTarget) || (perTarget.some((t) => t.firstRun) ? "첫 수집(기준 저장)" : "변동 없음");
  return `${ALERT_PREFIX} ${ct} · 매물 ${total.toLocaleString("ko-KR")}건 (${kstTime(now)})`;
}

const esc = (v) => String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const MAIL_COLOR = { new: "#0b7a3e", priceDown: "#1d4ed8", priceUp: "#b45309", gone: "#6b7280" };

/** 메일 HTML 본문(2026-10-25 주인님 「메일 본문을 보기 좋게 꾸민 형식」) — 메일 프로그램용이라 스타일은 태그 안에 직접. 매물 글자는 모두 이스케이프. */
export function buildMailHtml(perTarget, { now = new Date(), maxRows = 200 } = {}) {
  const total = perTarget.reduce((n, t) => n + (t.total || 0), 0);
  const ct = countText(perTarget) || "변동 없음";
  const td = "padding:8px 10px;border-bottom:1px solid #eef0f3;font-size:13px;vertical-align:top;";
  const th = "padding:8px 10px;background:#f2fbf6;text-align:left;font-size:12px;color:#334155;border-bottom:1px solid #e2e6ee;";
  let shown = 0;
  let hidden = 0;
  const sections = perTarget.map((t) => {
    const state = t.firstRun ? "첫 수집 — 기준으로 저장했어요" : countText([t]) || "변동 없음";
    const rows = t.events.map((e) => {
      if (shown >= maxRows) { hidden++; return ""; }
      shown++;
      const i = e.item || {};
      const tel = phoneText(i);
      const url = i.complexNo && i.no ? articleUrl(i.complexNo, i.no) : "";
      return `<tr>
<td style="${td}"><span style="display:inline-block;padding:2px 8px;border-radius:999px;background:${MAIL_COLOR[e.type] || "#334155"};color:#fff;font-size:12px;font-weight:700;white-space:nowrap;">${esc(KAKAO_LABEL[e.type] || e.type)}</span></td>
<td style="${td}"><b>${esc(i.tradeName)} ${esc(i.priceText)}</b>${e.prevPriceText ? `<br><span style="color:#6b7280;">이전 ${esc(e.prevPriceText)}</span>` : ""}${i.tradeGap ? `<br><span style="color:#6b7280;">실거래 대비 ${esc(i.tradeGap)}</span>` : ""}${i.bargain ? `<br><span style="color:#dc2626;font-weight:700;">${esc(i.bargain)} 급매</span>` : ""}</td>
<td style="${td}">${esc(i.areaName || (i.area ? `${i.area}㎡` : ""))}<br><span style="color:#6b7280;">${esc(i.dong)} ${esc(i.floor)}</span></td>
<td style="${td}">${esc(i.realtor)}${tel ? `<br><span style="color:#6b7280;">📞 ${esc(tel)}</span>` : ""}</td>
<td style="${td}">${url ? `<a href="${esc(url)}" style="color:#009b4d;font-weight:700;">네이버에서 보기</a>` : ""}</td>
</tr>`;
    }).join("");
    return `<div style="margin:18px 0;border:1px solid #e2e6ee;border-radius:14px;overflow:hidden;">
<div style="padding:12px 14px;background:#fff;border-bottom:1px solid #eef0f3;"><b style="font-size:15px;">🏢 ${esc(t.name)}</b> <span style="color:#5b6475;font-size:13px;">지금 ${esc(t.total)}건 · ${esc(state)}</span></div>
${rows ? `<table role="presentation" style="width:100%;border-collapse:collapse;"><thead><tr><th style="${th}">변동</th><th style="${th}">거래·가격</th><th style="${th}">면적·위치</th><th style="${th}">중개사</th><th style="${th}">링크</th></tr></thead><tbody>${rows}</tbody></table>` : ""}
</div>`;
  }).join("");
  return `<!doctype html><html lang="ko"><body style="margin:0;padding:0;background:#f6f7f9;">
<div style="max-width:720px;margin:0 auto;padding:24px 16px;font-family:Arial,'Noto Sans KR',sans-serif;color:#0f172a;">
<div style="background:#ffffff;border:1px solid #e2e6ee;border-radius:18px;padding:22px;">
<div style="font-size:12px;font-weight:800;color:#009b4d;letter-spacing:.04em;">부동산 실시간 매물 알림 · ${esc(kstTime(now))}</div>
<h1 style="margin:8px 0 4px;font-size:22px;">${esc(ct)}</h1>
<div style="color:#5b6475;font-size:13px;">감시 단지 ${perTarget.length}곳 · 지금 매물 ${esc(total.toLocaleString("ko-KR"))}건</div>
${sections}
${hidden ? `<p style="color:#5b6475;font-size:13px;">…외 ${hidden}건은 첨부한 엑셀 파일에서 확인해 주세요.</p>` : ""}
<p style="margin:18px 0 0;"><a href="${SITE}/results" style="display:inline-block;padding:11px 16px;border-radius:10px;background:#03c75a;color:#fff;text-decoration:none;font-weight:800;">📊 통계·변동 기록 보기</a></p>
<p style="margin:14px 0 0;color:#8a93a3;font-size:12px;">전체 매물은 첨부한 엑셀 파일에 있어요. 매물 정보는 회원님 PC에서 바로 보낸 것이며 우리 서버에 저장하지 않아요.</p>
</div></div></body></html>`;
}

export async function sendResendMail(apiKey, { to, subject, text, html, file }) {
  const body = { from: RESEND_FROM, to: [to], subject, text };
  if (html) body.html = html;
  if (file) body.attachments = [{ filename: file.filename, content: toBase64(file.bytes) }];
  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!res.ok) {
    const j = await res.json().catch(() => ({}));
    throw Object.assign(new Error(`메일 보내기 실패(${res.status}) ${j.message || ""}`.trim()), { status: res.status }); // status: 다시 보내기 판정용(lib/resend.js)
  }
}
