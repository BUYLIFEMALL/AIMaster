// 흔적 삭제 사본(clean/)의 템플릿·블록 정보로 data/catalog.json 을 만든다. 블록 코드(html/css/js)는 넣지 않는다.
// 사용: HB_SOURCE=<흔적 삭제 사본 폴더> node scripts/build-catalog.mjs
import fs from "node:fs";
const SRC_ENV = process.env.HB_SOURCE;
if (!SRC_ENV) { console.error("HB_SOURCE(흔적 삭제 사본 폴더)를 지정하세요."); process.exit(1); }
const SRC = SRC_ENV.replace(/\/$/, "") + "/";
const tpl = JSON.parse(fs.readFileSync(SRC + "templates.json", "utf8"));
const kind = (t) => (Array.isArray(t) ? t[1] : "") || "기타";
const label = (t) => (Array.isArray(t) ? t[0] : String(t || ""));
const out = {
  generatedAt: new Date().toISOString().slice(0, 10),
  templates: tpl.map((t) => ({
    id: t.templateId,
    name: String(t.templateName || "").replace(/^\[[^\]]*\]\s*/, ""),
    description: t.description || "",
    category: t.category || [],
    blocks: t.blocks.map((b) => ({ id: b.id, name: b.name, title: label(b.title), kind: kind(b.title), area: b.area, keyword: b.keyword || "" })),
  })),
};
// 원본 표기 검사 낱말(부호화해 둠 — 이 파일 자체에 원본 표기를 남기지 않기 위해)
const BAD = new RegExp(Buffer.from("7YWc7ZWYfO2FnO2UjOumv1xzP+2VmOyasOyKpHx0ZW1oYXx0ZW1wbGF0ZWhvdXNlfG9wZW5maWVsZHzsmKTtlIjtlYTrk5x87ZiB7IKw", "base64").toString("utf8"), "i");
const s = JSON.stringify(out);
if (BAD.test(s)) { console.error("원본 표기가 남아 있습니다:", s.match(BAD)[0]); process.exit(1); }
fs.writeFileSync(new URL("../data/catalog.json", import.meta.url), s);
console.log("템플릿", out.templates.length, "블록", out.templates.reduce((a, b) => a + b.blocks.length, 0), "크기KB", Math.round(s.length / 1024));
