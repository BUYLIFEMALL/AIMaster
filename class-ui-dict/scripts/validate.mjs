const { catalog } = await import(process.argv[2]);
const s = new Set(catalog.items.map((i) => i.slug)); const seen = new Set(); const bad = [];
const cats = new Set(catalog.categories.map((c) => c.id));
for (const it of catalog.items) {
  for (const k of [it.id, "s:" + it.slug]) { if (seen.has(k)) bad.push("중복 " + k); seen.add(k); }
  if (!cats.has(it.cat)) bad.push(it.slug + " 분류 없음 " + it.cat);
  for (const c of it.compare) if (!s.has(c.slug)) bad.push(it.slug + " 비교→" + c.slug);
  for (const x of it.similar) if (!s.has(x)) bad.push(it.slug + " 비슷→" + x);
  if (it.similar.length !== 3) bad.push(it.slug + " 비슷 수");
  if (it.req.length < 3) bad.push(it.slug + " 요구 수");
}
const by = {}; for (const it of catalog.items) by[it.cat] = (by[it.cat] || 0) + 1;
console.log("전체", catalog.items.length, JSON.stringify(by), "문제", bad);
