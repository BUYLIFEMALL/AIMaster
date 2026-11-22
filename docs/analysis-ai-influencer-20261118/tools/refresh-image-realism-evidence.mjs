// 실사 인물 이미지 모델 조사의 원자료를 다시 받는다 (2026-11-23, [역할: sns] CC-SNS-01).
// 공개 주소 GET만 한다. 키·유료 호출·DB 접속 없음.
// 사용: node docs/analysis-ai-influencer-20261118/tools/refresh-image-realism-evidence.mjs <새 결과 파일.json>
// 출처: Arena leaderboard-dataset(CC BY 4.0, lmarena-ai) · fal.ai 공개 모델 명세(가격 줄과 입력 칸만).
import { existsSync, writeFileSync } from "node:fs";

const out = process.argv[2];
if (!out || existsSync(out)) {
  console.error("새 결과 파일 경로를 주세요. 이미 있는 근거 파일은 덮어쓰지 않습니다.");
  process.exit(1);
}

const ARENA = "https://datasets-server.huggingface.co/rows?dataset=lmarena-ai/leaderboard-dataset&split=latest";
const CATEGORIES = { text_to_image: ["portraits", "photorealistic"], image_edit: ["multi_image_edit"] };
const FAL = [
  "microsoft/mai-image-2.7/edit", "bytedance/seedream/v5/pro/edit", "bytedance/seedream/v5.5/edit",
  "xai/grok-imagine-image/v2.0/edit", "kling/v4/image-to-image", "blackforestlabs/flux-3/edit-image",
  "krea/v3/edit", "meta/muse-image/edit", "alibaba/qwen-image-3/edit", "fal-ai/phota/edit",
];

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function get(url) {
  let status = "";
  for (let i = 0; i < 4; i++) {
    try {
      const res = await fetch(url, { signal: AbortSignal.timeout(40_000) });
      if (res.ok) return await res.text();
      status = res.status;
    } catch (e) {
      status = e.name;
    }
    await sleep(3000 * (i + 1));
  }
  throw new Error(`받기 실패 ${status}: ${url}`);
}

async function arena() {
  const result = {};
  for (const [config, wanted] of Object.entries(CATEGORIES)) {
    const rows = [];
    let total = 1;
    for (let offset = 0; offset < total; offset += 100) {
      const page = JSON.parse(await get(`${ARENA}&config=${config}&offset=${offset}&length=100`));
      total = page.num_rows_total;
      rows.push(...page.rows.map((r) => r.row));
    }
    for (const category of wanted) {
      const list = rows.filter((r) => r.category === category).sort((a, b) => a.rank - b.rank);
      if (!list.length) throw new Error(`Arena 분야 없음: ${config}/${category}`);
      result[category] = {
        published: [...new Set(list.map((r) => r.leaderboard_publish_date))],
        columns: ["rank", "model", "organization", "rating", "lower", "upper", "votes"],
        rows: list.map((r) => [r.rank, r.model_name, r.organization,
          ...[r.rating, r.rating_lower, r.rating_upper].map((n) => +n.toFixed(4)), r.vote_count]),
      };
    }
  }
  return result;
}

async function fal(id) {
  const text = await get(`https://fal.ai/models/${id}/llms.txt`);
  const spec = JSON.parse(await get(`https://fal.ai/api/openapi/queue/openapi.json?endpoint_id=${id}`));
  const input = Object.entries(spec.components.schemas).find(([k, v]) => /Input$/.test(k) && v.properties)?.[1];
  if (!input) throw new Error(`입력 명세 없음: ${id}`);
  const fields = {};
  for (const [name, v] of Object.entries(input.properties)) {
    const alts = v.anyOf ?? [];
    const values = v.enum ?? alts.flatMap((a) => a.enum ?? []);
    fields[name] = {
      required: (input.required ?? []).includes(name) || undefined,
      default: v.default,
      maxItems: v.maxItems,
      values: values.length ? values : undefined,
      customSize: alts.some((a) => a.$ref?.endsWith("/ImageSize")) || undefined,
    };
  }
  const price = text.match(/## Pricing([\s\S]*?)(?:For more details|\n## |$)/)?.[1].replace(/\s+/g, " ").trim();
  return { source: `https://fal.ai/models/${id}/llms.txt`, price: price || null, fields };
}

const data = { fetchedAt: new Date().toISOString(), arena: await arena(), fal: {} };
for (const id of FAL) {
  data.fal[id] = await fal(id);
  await sleep(1000);
}
writeFileSync(out, JSON.stringify(data, null, 1).replace(/\[\n\s+(\d+),([^[\]{}]*?)\n\s+\]/g, (m) => JSON.stringify(JSON.parse(m))) + "\n");

for (const [name, v] of Object.entries(data.arena)) {
  console.log(`## ${name} (${v.published}) ${v.rows.length}개`);
  for (const r of v.rows.slice(0, 8)) console.log(`${r[0]} | ${r[1]} | ${Math.round(r[3])}`);
}
