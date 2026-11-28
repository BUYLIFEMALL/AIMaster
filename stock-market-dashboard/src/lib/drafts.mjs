// S4 초안 — S3(트리맵)·S1(레이더) 화면 모델에서 「사실 묶음」을 만들고, 그것만으로 카드뉴스·블로그 초안을 만든다.
// 원칙: ① 사실 묶음에 없는 숫자·값을 새로 만들지 않는다(문구의 숫자는 모두 화면 모델 글자를 그대로 옮김)
//       ② 기준일·출처·합성 여부를 초안 앞뒤에 표시 ③ 빈 자료는 빈 자료라고 쓴다 ④ 권유 표현 검사(draftGuard) 통과해야 ok
// 글자 수 제한은 insta_auto_poster 카드뉴스 저장 검사(sanitize.ts)와 같게 맞춘다 — 넘치면 단어 단위로 자른다(숫자 중간을 끊지 않음).

import { checkDraft } from "./draftGuard.mjs";
import { formatKoreanDate } from "./marketDate.mjs";

export const CARD_LIMITS = Object.freeze({
  title: 80, headline: 120, sub: 300, pointTitle: 60, pointDesc: 200, numberValue: 16, numberLabel: 60,
  pages: 10, minPages: 4, points: 4, minPoints: 2, hashtags: 35, remakeText: 12000,
  // 캡션 — insta_auto_poster sanitize.ts 118~122행과 같은 값(HANDOFF_S4_DRAFT_SPEC.md §3-1)
  captionHook: 200, captionBody: 1500, captionCta: 300, captionFull: 2500,
});

/**
 * 카드뉴스 앱 규칙 검사(명세 §3-1). 넘치면 자르지 않고 오류로 돌려준다 — 앱이 조용히 잘라 숫자가 바뀌는 일을 막기 위해서.
 * @returns {{ ok: boolean, errors: string[] }}
 */
export function validateCardDraft(draft) {
  const errors = [];
  if (!draft || !Array.isArray(draft.pages)) return { ok: false, errors: ["초안 구조 없음"] };
  const over = (label, text, max) => {
    if (typeof text === "string" && text.length > max) errors.push(`${label} ${text.length}자 > ${max}자`);
  };
  over("제목", draft.title, CARD_LIMITS.title);
  if (draft.pages.length < CARD_LIMITS.minPages || draft.pages.length > CARD_LIMITS.pages) {
    errors.push(`장 수 ${draft.pages.length}장(허용 ${CARD_LIMITS.minPages}~${CARD_LIMITS.pages}장)`);
  }
  draft.pages.forEach((p, i) => {
    const at = `${i + 1}장`;
    over(`${at} 제목`, p.headline, CARD_LIMITS.headline);
    over(`${at} 부제`, p.sub, CARD_LIMITS.sub);
    if (p.layout === "list") {
      const n = Array.isArray(p.points) ? p.points.length : 0;
      if (n < CARD_LIMITS.minPoints || n > CARD_LIMITS.points) errors.push(`${at} 목록 ${n}개(허용 ${CARD_LIMITS.minPoints}~${CARD_LIMITS.points}개)`);
      (p.points ?? []).forEach((pt, j) => {
        over(`${at} 항목${j + 1} 제목`, pt.title, CARD_LIMITS.pointTitle);
        over(`${at} 항목${j + 1} 설명`, pt.desc, CARD_LIMITS.pointDesc);
      });
    }
    if (p.layout === "vs") errors.push(`${at} 비교형은 쓰지 않음`);
    if (p.layout === "number") {
      over(`${at} 큰 숫자`, p.number?.value, CARD_LIMITS.numberValue);
      over(`${at} 큰 숫자 설명`, p.number?.label, CARD_LIMITS.numberLabel);
    }
  });
  const c = draft.caption;
  if (c) {
    over("캡션 도입", c.headlineHook, CARD_LIMITS.captionHook);
    over("캡션 본문", c.body, CARD_LIMITS.captionBody);
    over("캡션 행동 유도", c.cta, CARD_LIMITS.captionCta);
    over("캡션 전체", c.fullCaption, CARD_LIMITS.captionFull);
    const tags = Array.isArray(c.hashtags) ? c.hashtags : [];
    if (tags.length > CARD_LIMITS.hashtags) errors.push(`해시태그 ${tags.length}개 > ${CARD_LIMITS.hashtags}개`);
    tags.forEach((t, i) => {
      if (typeof t !== "string" || !/^#\S+$/.test(t)) errors.push(`해시태그 ${i + 1}번 형식 오류`);
    });
  }
  return { ok: errors.length === 0, errors };
}
const DISCLAIMER = "이 내용은 계산 결과를 정리한 참고 자료이며 투자 권유가 아닙니다. 투자 판단과 책임은 본인에게 있습니다.";
const SOURCE_LABEL = { synthetic: "합성 데이터 — 실제 시세가 아닙니다" };

/** 단어 경계에서 자르기(숫자·단어를 반으로 끊지 않음) */
export function clip(text, max) {
  const s = String(text ?? "");
  if (s.length <= max) return s;
  const cut = s.slice(0, max - 1);
  const sp = cut.lastIndexOf(" ");
  return `${(sp > 0 ? cut.slice(0, sp) : cut).trimEnd()}…`;
}

function movers(view, dir, n) {
  if (!view || view.isEmpty) return [];
  const rows = view.rows.filter((r) => r.direction === dir);
  return (dir === "down" ? [...rows].reverse() : rows).slice(0, n).map((r) => ({ name: r.name, changeText: r.changeText }));
}

function marketFacts(view) {
  if (!view || view.isEmpty) return { available: false, message: view?.base?.message ?? "자료 없음" };
  return {
    available: true,
    baseDate: view.base.baseDate,
    message: view.base.message,
    counts: { up: String(view.summary.up), down: String(view.summary.down), flat: String(view.summary.flat), total: String(view.summary.total) },
    topUp: movers(view, "up", 3),
    topDown: movers(view, "down", 3),
  };
}

/**
 * 사실 묶음(공용 데이터 구조 — 카드뉴스·블로그·다른 도구가 모두 이것만 입력으로 받는다)
 * @param {{ kr?: object, us?: object, radar?: object, source?: string }} views buildTreemapView·buildRadarView 결과
 */
export function buildFactSheet({ kr, us, radar, source = "synthetic" }) {
  const baseDate = kr?.base?.baseDate ?? radar?.base?.baseDate ?? us?.base?.baseDate ?? null;
  const radarFacts =
    !radar || radar.isEmpty
      ? { available: false, message: radar?.emptyReason || "관심종목 자료 없음" }
      : {
          available: true,
          baseDate: radar.base.baseDate,
          stocks: String(radar.summary.stocks),
          withHits: String(radar.summary.withHits),
          hits: radar.cards
            .filter((c) => c.metCount > 0)
            .map((c) => ({
              name: c.name,
              code: c.code,
              conditions: c.conditions.filter((k) => k.status === "met").map((k) => ({ name: k.name, observedText: k.observedText })),
            })),
        };
  return {
    kind: "stock-daily-facts",
    schemaVersion: 1,
    baseDate,
    baseDateLabel: baseDate ? formatKoreanDate(baseDate) : null,
    source,
    sourceLabel: SOURCE_LABEL[source] ?? `출처: ${source}`,
    synthetic: source === "synthetic",
    disclaimer: DISCLAIMER,
    kr: marketFacts(kr),
    us: marketFacts(us),
    radar: radarFacts,
  };
}

const listPoints = (items) => items.slice(0, CARD_LIMITS.points).map((m) => ({ title: clip(m.name, CARD_LIMITS.pointTitle), desc: clip(m.changeText, CARD_LIMITS.pointDesc) }));

/** 목록형은 항목 2~4개일 때만(카드뉴스 앱 규칙). 1개면 일반 카드 본문으로, 0개면 빈 안내로 */
function listOrText(headline, points, emptyText) {
  if (points.length >= 2) return { layout: "list", headline, points: points.slice(0, CARD_LIMITS.points), sub: "" };
  if (points.length === 1) return { layout: "background", headline, sub: `${points[0].title} ${points[0].desc}` };
  return { layout: "background", headline, sub: emptyText };
}

/** 카드뉴스 초안 — insta_auto_poster ProjectData의 title·pages·caption 모양 */
export function buildCardNewsDraft(facts) {
  if (!facts?.baseDate) return { ok: false, reason: "기준일 자료가 없어 초안을 만들지 않았습니다.", draft: null, guard: { ok: true, hits: [] } };
  const label = facts.baseDateLabel;
  const pages = [];
  const add = (p) => pages.push({ id: `p${pages.length + 1}`, ...p, headline: clip(p.headline, CARD_LIMITS.headline), sub: clip(p.sub ?? "", CARD_LIMITS.sub) });

  add({ layout: "background", headline: `${label} 시장 정리`, sub: `${facts.sourceLabel} · 장 마감 기준` });

  if (facts.kr.available) {
    const c = facts.kr.counts;
    add({ layout: "number", number: { value: clip(`${c.up}/${c.total}`, CARD_LIMITS.numberValue), label: clip("국내 업종 중 상승", CARD_LIMITS.numberLabel) }, headline: "국내 업종 흐름", sub: `상승 ${c.up} · 하락 ${c.down} · 보합 ${c.flat}` });
    add(listOrText("많이 오른 국내 업종", listPoints(facts.kr.topUp), "이날 상승한 국내 업종이 없습니다."));
    add(listOrText("많이 내린 국내 업종", listPoints(facts.kr.topDown), "이날 하락한 국내 업종이 없습니다."));
  } else {
    add({ layout: "background", headline: "국내 업종 자료 없음", sub: facts.kr.message });
  }

  if (facts.us.available) {
    const pts = [...facts.us.topUp.slice(0, 2), ...facts.us.topDown.slice(0, 2)];
    add(listOrText("미국 섹터 흐름", listPoints(pts), "이날 움직인 미국 섹터가 없습니다."));
  } else {
    add({ layout: "background", headline: "미국 섹터 자료 없음", sub: facts.us.message });
  }

  if (facts.radar.available && facts.radar.hits.length) {
    const pts = facts.radar.hits.map((h) => ({ title: clip(h.name, CARD_LIMITS.pointTitle), desc: clip(h.conditions.map((k) => k.name).join(", "), CARD_LIMITS.pointDesc) }));
    add(listOrText("조건을 충족한 관심종목", pts, "이날 조건을 충족한 관심종목이 없습니다."));
  } else {
    add({ layout: "background", headline: "관심종목 조건 충족 없음", sub: facts.radar.available ? "이날 조건을 충족한 관심종목이 없습니다." : facts.radar.message });
  }

  add({ layout: "background", headline: "참고 안내", sub: `${facts.disclaimer} ${facts.sourceLabel}` });

  const body = [
    `${label} 장 마감 기준 정리입니다.`,
    facts.kr.available ? `국내 업종 상승 ${facts.kr.counts.up}, 하락 ${facts.kr.counts.down}, 보합 ${facts.kr.counts.flat}.` : `국내 업종: ${facts.kr.message}`,
    facts.radar.available ? `관심종목 조건 충족 ${facts.radar.withHits}종목.` : "",
    facts.sourceLabel,
    facts.disclaimer,
  ].filter(Boolean).join("\n");
  const hashtags = ["#주식시황", "#업종흐름", "#시장정리", "#장마감"];
  const caption = { headlineHook: `${label} 시장 정리`, body, cta: "자세한 조건과 계산식은 대시보드에서 확인하세요.", hashtags, fullCaption: "" };
  caption.fullCaption = [caption.headlineHook, caption.body, caption.cta, hashtags.join(" ")].join("\n\n");

  const draft = { title: clip(`${label} 시장 정리`, CARD_LIMITS.title), pages, caption };
  const guard = checkDraft(draft);
  const limits = validateCardDraft(draft); // 장 수를 몰래 자르지 않고 검사로 막는다
  const reason = !guard.ok ? "권유 표현이 있어 내보내지 않습니다." : !limits.ok ? `카드뉴스 규칙을 넘어 내보내지 않습니다: ${limits.errors.join(", ")}` : "";
  return { ok: guard.ok && limits.ok, reason, draft, guard, limits };
}

/** 블로그 초안 — 제목·소제목·본문(Markdown·일반 글) */
export function buildBlogDraft(facts) {
  if (!facts?.baseDate) return { ok: false, reason: "기준일 자료가 없어 초안을 만들지 않았습니다.", draft: null, guard: { ok: true, hits: [] } };
  const label = facts.baseDateLabel;
  const sections = [];
  sections.push({ heading: "기준과 출처", lines: [`기준일: ${label} 장 마감`, facts.sourceLabel] });

  const mk = (f, name) => {
    if (!f.available) return { heading: name, lines: [f.message] };
    const lines = [`상승 ${f.counts.up} · 하락 ${f.counts.down} · 보합 ${f.counts.flat} (전체 ${f.counts.total})`];
    if (f.topUp.length) lines.push(`많이 오른 곳: ${f.topUp.map((m) => `${m.name} ${m.changeText}`).join(", ")}`);
    if (f.topDown.length) lines.push(`많이 내린 곳: ${f.topDown.map((m) => `${m.name} ${m.changeText}`).join(", ")}`);
    return { heading: name, lines };
  };
  sections.push(mk(facts.kr, "국내 업종 흐름"));
  sections.push(mk(facts.us, "미국 섹터 흐름"));

  if (!facts.radar.available) sections.push({ heading: "관심종목 조건", lines: [facts.radar.message] });
  else if (!facts.radar.hits.length) sections.push({ heading: "관심종목 조건", lines: [`관심종목 ${facts.radar.stocks}개 중 조건을 충족한 종목이 없습니다.`] });
  else
    sections.push({
      heading: "관심종목 조건",
      lines: [
        `관심종목 ${facts.radar.stocks}개 중 ${facts.radar.withHits}개가 조건을 충족했습니다.`,
        ...facts.radar.hits.flatMap((h) => h.conditions.map((k) => `${h.name}: ${k.name} — ${k.observedText}`)),
      ],
    });
  sections.push({ heading: "참고", lines: [facts.disclaimer] });

  const title = `${label} 업종 흐름과 관심종목 조건 정리`;
  const markdown = [`# ${title}`, ...sections.map((s) => `## ${s.heading}\n\n${s.lines.map((l) => `- ${l}`).join("\n")}`)].join("\n\n");
  const plainText = [title, ...sections.map((s) => `[${s.heading}]\n${s.lines.join("\n")}`)].join("\n\n");
  const draft = { title, sections, markdown, plainText };
  const guard = checkDraft(draft);
  return { ok: guard.ok, reason: guard.ok ? "" : "권유 표현이 있어 내보내지 않습니다.", draft, guard };
}

// ───────── 카드뉴스 초안 파일 내보내기 (주인님 D7 「파일로 저장 후 가져오기」, Master STOCK-S4-EXPORT-FILE) ─────────
// 받는 쪽(INSTA 카드뉴스 「주식 초안 파일 가져오기」)이 읽는 파일. 구조는 docs/STOCK_CARDNEWS_FILE_SCHEMA.md.
// 원칙: ok=false 초안은 파일을 만들지 않음 · 문구·숫자·장 수를 그대로 담음(고치거나 자르지 않음) · 파일 이름에 회원 식별자 없음 · 서버로 보내지 않음.

export const CARDNEWS_FILE_KIND = "stock-cardnews-draft";
export const CARDNEWS_FILE_SCHEMA_VERSION = 1;

/** 파일에 담을 장 하나 — 정해진 칸만 순서대로(받는 쪽 검사와 같은 칸) */
function exportPage(p) {
  const out = { layout: p.layout, headline: p.headline, sub: p.sub ?? "" };
  if (p.layout === "list") out.points = p.points.map((pt) => ({ title: pt.title, desc: pt.desc }));
  if (p.layout === "number") out.number = { value: p.number.value, label: p.number.label };
  return out;
}

/**
 * 카드뉴스 초안 결과(buildCardNewsDraft)와 사실 묶음으로 내려받을 파일을 만든다. 저장·전송은 하지 않는다.
 * @returns {{ ok: true, filename: string, mimeType: string, text: string, file: object } | { ok: false, reason: string }}
 */
export function buildCardNewsExport(cardResult, facts) {
  if (!cardResult?.ok || !cardResult.draft) return { ok: false, reason: cardResult?.reason || "내보낼 수 있는 초안이 없습니다." };
  if (!facts?.baseDate) return { ok: false, reason: "기준일 자료가 없어 내보내지 않습니다." };
  const d = cardResult.draft;
  // 내보내기 직전에 한 번 더 검사(다른 경로로 바뀐 초안이 섞이지 않게)
  const guard = checkDraft(d);
  const limits = validateCardDraft(d);
  if (!guard.ok) return { ok: false, reason: "권유 표현이 있어 내보내지 않습니다." };
  if (!limits.ok) return { ok: false, reason: `카드뉴스 규칙을 넘어 내보내지 않습니다: ${limits.errors.join(", ")}` };

  const file = {
    kind: CARDNEWS_FILE_KIND,
    schemaVersion: CARDNEWS_FILE_SCHEMA_VERSION,
    generator: "stock-market-dashboard",
    baseDate: facts.baseDate,
    baseDateLabel: facts.baseDateLabel,
    source: facts.source,
    sourceLabel: facts.sourceLabel,
    synthetic: facts.synthetic === true,
    disclaimer: facts.disclaimer,
    draft: {
      title: d.title,
      pages: d.pages.map(exportPage),
      caption: {
        headlineHook: d.caption.headlineHook,
        body: d.caption.body,
        cta: d.caption.cta,
        hashtags: [...d.caption.hashtags],
        fullCaption: d.caption.fullCaption,
      },
    },
  };
  // 파일 이름: 기준일과 합성 여부만(회원 이름·이메일·id 넣지 않음)
  const filename = `stock-cardnews-${facts.baseDate}${file.synthetic ? "-synthetic" : ""}.json`;
  return { ok: true, filename, mimeType: "application/json;charset=utf-8", text: `${JSON.stringify(file, null, 2)}\n`, file };
}

/** 카드뉴스 앱 「떡상 리메이크 → 원문 붙여넣기」 칸에 넣을 글(최대 12,000자) */
export function remakeSourceText(blog) {
  return blog?.draft ? clip(blog.draft.plainText, CARD_LIMITS.remakeText) : "";
}
