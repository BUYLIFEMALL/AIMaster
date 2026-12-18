// 주의(2026-12-18): content/docs.json 문장은 이 스크립트 결과를 Claude로 새로 쓴 판이다. 다시 돌리면 새로 쓴 문장이 사라지므로 돌리지 말 것.
// 사용법 문서 이식: 수집한 원본 페이지(HTML)에서 본문만 떼어 AIMaster 버전으로 바꿔 content/docs/<slug>.json 에 저장한다.
// 사용: HB_DOC_SOURCE=<수집 폴더(pages/ 포함)> node scripts/port-docs.mjs
// 원본 표기·그림·외부 링크는 모두 지우고, 마지막에 원본 표기 검사(0건이어야 저장)를 한다.
import fs from "node:fs"; import path from "node:path";
const SRC = process.env.HB_DOC_SOURCE; if (!SRC) { console.error("HB_DOC_SOURCE를 지정하세요."); process.exit(1); }
const OUT = new URL("../content/docs/", import.meta.url);
const BAD = new RegExp(Buffer.from(process.env.HB_BAD_B64 || "", "base64").toString("utf8") || "^$", "i");
const PAGES = JSON.parse(fs.readFileSync(new URL("./docs-map.json", import.meta.url), "utf8"));
const RULES = JSON.parse(Buffer.from(fs.readFileSync(new URL("./docs-rules.b64", import.meta.url), "utf8"), "base64").toString("utf8"));

function clean(h) {
  h = h.replace(/<!--[\s\S]*?-->/g, "").replace(/ data-v-[a-z0-9]+(="")?/g, "").replace(/<svg[\s\S]*?<\/svg>/g, "");
  h = h.replace(/<img[^>]*>/g, "").replace(/<video[\s\S]*?<\/video>/g, "").replace(/<picture[\s\S]*?<\/picture>/g, "");
  h = h.replace(/<a\b[^>]*>([\s\S]*?)<\/a>/g, "$1"); // 외부·원본 링크 제거, 글만 남김
  h = h.replace(/ (inert|role|aria-[a-z]+|style|tabindex)(="[^"]*")?/g, "");
  h = h.replace(/class="([^"]*)"/g, (_, c) => `class="${c.replace(/guide-doc/g, "hb-doc").replace(/guide-accordion/g, "hb-acc").replace(/guide-intro/g, "hb-intro").replace(/code-card/g, "hb-code").replace(/guide-rules/g, "hb-rules").replace(/(^|\s)ai-/g, "$1hbai-").replace(/(^|\s)host-/g, "$1hbhost-")}"`);
  h = h.replace(/<button type="button" class="hb-acc__trigger"/g, '<button type="button" class="hb-acc__trigger" aria-expanded="false"');
  for (const [from, to, flags] of RULES) h = h.replace(new RegExp(from, flags ?? "g"), to);
  return h.replace(/\s{2,}/g, " ");
}

let total = 0, bad = 0; const all = [];
for (const pg of PAGES) {
  if (pg.drop) continue;
  const file = path.join(SRC, "pages", pg.from + ".html");
  let h = fs.readFileSync(file, "utf8").replace(/<script[\s\S]*?<\/script>/g, "").replace(/<style[\s\S]*?<\/style>/g, "");
  let a = h.indexOf('class="guide-doc__body"'); if (a < 0) a = h.indexOf('<main'); const b = h.indexOf('class="guide-pager"');
  if (a < 0) { console.log("본문 없음", pg.from); continue; }
  let body = h.slice(h.indexOf(">", a) + 1, b > a ? h.lastIndexOf("<nav", b) : undefined);
  const sections = [...body.matchAll(/<section id="([^"]+)" class="guide-(?:doc|intro)__section"[^>]*>([\s\S]*?)<\/section>/g)]
    .filter((m) => !(pg.dropSections || []).includes(m[1]))
    .map((m) => {
      const html = clean(m[2]);
      const title = (html.match(/<h[12][^>]*>([\s\S]*?)<\/h[12]>/) || [, ""])[1].replace(/<[^>]+>/g, "").trim();
      const id = clean(m[1]).replace(/[^a-z0-9-]/gi, "-");
      return { id, title, html: (pg.notes?.[m[1]] ? `<p class="hb-doc__note">${pg.notes[m[1]]}</p>` : "") + html };
    });
  const doc = { slug: pg.slug, group: pg.group, title: pg.title || sections[0]?.title || pg.slug, badge: pg.badge || null, lead: pg.lead || null, sections };
  const s = JSON.stringify(doc);
  const hit = s.match(BAD);
  if (hit) { bad++; console.log("원본 표기 남음", pg.slug, hit[0], s.slice(Math.max(0, hit.index - 60), hit.index + 40)); }
  all.push(doc);
  total += s.length; console.log(pg.slug.padEnd(24), "구역", String(sections.length).padStart(3), "글자", s.length);
}
if (!bad) fs.writeFileSync(new URL("../content/docs.json", import.meta.url), JSON.stringify(all));
console.log("합계", total, "원본 표기 남은 쪽", bad);
if (bad) process.exit(2);
