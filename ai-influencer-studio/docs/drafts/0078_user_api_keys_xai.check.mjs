// 0078_user_api_keys_xai 격리 시험 (2026-11-20, CC-SNS-01) — 운영 DB에 접속하지 않는다.
// pglite(메모리 Postgres)에 운영과 같은 모양의 제약('{…}'::text[], 2026-11-20 운영 읽기 전용 조회의 66개 값)을 만들고
// 마이그레이션 본문과 주석 속 되돌리기 문장을 실행해 본다. 실행: node ai-influencer-studio/docs/drafts/0078_user_api_keys_xai.check.mjs
// 보완(Mac msg_258d5975ea3c · Master msg_f0bfb277f8d7): 비슷한 CHECK가 여럿·모양이 다름·다른 열·중복·이름 다름 반례 추가.
import fs from "node:fs";
// 저장소의 다른 프로그램이 이미 받아 둔 pglite를 파일 위치 기준으로 불러온다(윈도우·Mac 공용, 새 설치 없음)
const { PGlite } = await import(new URL("../../../ai-image-studio/node_modules/@electric-sql/pglite/dist/index.js", import.meta.url).href);

const SQL = fs.readFileSync(new URL("../../../supabase/migrations/0078_user_api_keys_xai.sql", import.meta.url), "utf8");
const forward = SQL.split("-- 되돌리기")[0];
const rb = SQL.split("-- ROLLBACK BEGIN")[1]?.split("-- ROLLBACK END")[0];
if (!rb) throw new Error("되돌리기 문장을 찾지 못했습니다");
const rollback = rb.split("\n").map((l) => l.replace(/^-- ?/, "")).join("\n");

const LIST = "bolta_webhook_secret,bolta_api_key,vidu,runway,aliexpress_app_key,aliexpress_app_secret,aliexpress_tracking_id,anthropic,apify,cloudflare_account_id,cloudflare_workers_ai_token,coupang_access_key,coupang_secret_key,coupang_wing_access_key,coupang_wing_secret_key,coupang_wing_user_id,coupang_wing_vendor_id,cronjob_org_api_key,data_go_kr_service_key,domeggook_api_key,elevenlabs,elevenst_api_key,facebook_app_id,facebook_app_secret,fal,fixed_ip_proxy_url,gemini,google_client_id,google_client_secret,groq,huggingface,json2video,kakao_admin_key,kakao_client_secret,kakao_js_key,kakao_rest_api_key,meta_app_id,meta_app_secret,naver_ads_api_key,naver_ads_customer_id,naver_ads_secret_key,naver_client_id,naver_client_secret,ncp_access_key,ncp_secret_key,openai,openrouter,perplexity,pexels,pixabay,replicate,resend_api_key,seoul_opendata_api_key,serpapi,suno,tavily,threads_app_id,threads_app_secret,toss_access_key,toss_publisher_id,toss_secret_key,unsplash,upstage,vworld_api_key,vworld_domain,youtube_api_key".split(",");
const NAME = "user_api_keys_provider_check";

let pass = 0, fail = 0;
const ok = (c, m) => { if (c) pass++; else { fail++; console.log("실패:", m); } };
const lit = (list) => `'{${list.join(",")}}'::text[]`;
/** 운영 모양 표. extra: 표 정의 뒤에 붙일 다른 제약들(비슷한 CHECK 반례) */
const fresh = async (list, { target, extra = "", cols = "" } = {}) => {
  const db = new PGlite();
  const t = target ?? `constraint ${NAME} check (provider = any (${lit(list)}))`;
  await db.exec(`create table public.user_api_keys (id serial primary key, user_id int, provider text not null${cols}, ${t}${extra})`);
  return db;
};
const ins = async (db, p) => { try { await db.query("insert into public.user_api_keys(provider) values ($1)", [p]); return true; } catch { return false; } };
const def = async (db, n = NAME) => (await db.query("select pg_get_constraintdef(oid) d from pg_constraint where conname = $1", [n])).rows[0]?.d;
/** 이 표의 모든 제약 이름→정의 */
const all = async (db) => Object.fromEntries((await db.query("select conname, pg_get_constraintdef(oid) d from pg_constraint where conrelid = 'public.user_api_keys'::regclass order by conname")).rows.map((r) => [r.conname, r.d]));
const throws = async (db, sql, re) => { try { await db.exec(sql); return "통과됨"; } catch (e) { return re.test(e.message) ? true : e.message; } };
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

// ── 기존 회귀(87) ──
// 1. 적용 전 — 운영 모양 제약, xai 거절
let db = await fresh(LIST);
const before = await def(db);
ok(before.includes("vworld_domain,youtube_api_key"), "시험 제약 모양이 운영과 다름");
ok(/^CHECK \(\(provider = ANY \('\{[a-z0-9_,]+\}'::text\[\]\)\)\)$/.test(before), "시험 제약 정의가 운영 문자열 모양과 다름: " + before);
ok(!(await ins(db, "xai")), "적용 전 xai가 들어감");
await db.query("insert into public.user_api_keys(provider) values ('openai'),('kakao_js_key'),('youtube_api_key')");

// 2. 적용 — xai 허용, 기존 66개 그대로 허용, 목록 밖 값 거절, 기존 행 유지
await db.exec(forward);
ok(await ins(db, "xai"), "적용 후 xai 거절");
for (const p of LIST) ok(await ins(db, p), "기존 값 거절: " + p);
for (const p of ["grok", "xai2", "XAI", " xai"]) ok(!(await ins(db, p)), "목록 밖 값 허용: " + JSON.stringify(p));
ok((await db.query("select count(*)::int n from public.user_api_keys where provider in ('openai','kakao_js_key','youtube_api_key')")).rows[0].n >= 3, "기존 행 손실");
const after = await def(db);
ok((after.match(/xai/g) || []).length === 1, "xai 중복");
ok(after.replace("vworld_domain,xai,", "vworld_domain,") === before, "xai 말고 다른 값이 바뀜");

// 3. 재실행 — 변화 없음
await db.exec(forward);
ok((await def(db)) === after, "두 번째 실행에서 제약이 바뀜");

// 4. 되돌리기 — xai 키가 있으면 거절(아무것도 안 바뀜)
ok((await throws(db, rollback, /xai keys exist; refused/)) === true, "xai 키가 있는데 되돌리기가 멈추지 않음");
ok((await def(db)) === after, "거절됐는데 제약이 바뀜");

// 5. 되돌리기 — xai 키를 지운 뒤에는 적용 전과 똑같은 제약으로
await db.query("delete from public.user_api_keys where provider = 'xai'");
await db.exec(rollback);
ok((await def(db)) === before, "되돌린 제약이 적용 전과 다름");
ok(!(await ins(db, "xai")), "되돌린 뒤 xai가 들어감");
ok(await ins(db, "openai"), "되돌린 뒤 기존 값 거절");
await db.exec(rollback);
ok((await def(db)) === before, "되돌리기 재실행에서 제약이 바뀜");

// 6. 되돌린 뒤 다시 적용 — 같은 결과
await db.exec(forward);
ok((await def(db)) === after, "다시 적용한 제약이 첫 적용과 다름");

// 7. 기준 값 없음 — 멈추고 아무것도 안 바꿈
db = await fresh(LIST.filter((p) => p !== "vworld_domain"));
let snap = await all(db);
ok((await throws(db, forward, /anchor vworld_domain not found exactly once/)) === true, "기준 값 없을 때 멈추지 않음");
ok(same(await all(db), snap), "멈췄는데 제약이 바뀜");

// 8. 제약 자체가 없음 — 멈춤
db = new PGlite();
await db.exec("create table public.user_api_keys (id serial primary key, provider text not null)");
ok((await throws(db, forward, /constraint user_api_keys_provider_check not found/)) === true, "제약이 없을 때 멈추지 않음");

// ── 보완 반례 ──
// 9. 비슷한 CHECK가 여럿(같은 provider 열, 이름이 알파벳 순으로 앞) — 대상만 바뀌고 나머지는 그대로(적용·되돌리기 모두)
const SIMILAR = `, constraint aaa_provider_check check (provider ~ '^[a-z0-9_]+$'), constraint aab_provider_len check (length(provider) < 64), constraint zzz_vworld_domain_note check (provider <> 'vworld_domain,xai')`;
db = await fresh(LIST, { extra: SIMILAR });
const allBefore = await all(db);
await db.exec(forward);
const allAfter = await all(db);
for (const n of ["aaa_provider_check", "aab_provider_len", "zzz_vworld_domain_note", "user_api_keys_pkey"]) ok(allAfter[n] === allBefore[n], "다른 제약이 바뀜: " + n);
ok((allAfter[NAME].match(/xai/g) || []).length === 1, "비슷한 제약이 있을 때 대상에 xai가 한 번이 아님");
ok(allAfter[NAME].replace("vworld_domain,xai,", "vworld_domain,") === allBefore[NAME], "비슷한 제약이 있을 때 대상의 다른 값이 바뀜");
ok(Object.keys(allAfter).length === Object.keys(allBefore).length, "제약 개수가 바뀜");
ok(await ins(db, "xai"), "비슷한 제약이 있을 때 xai 거절");
await db.query("delete from public.user_api_keys where provider = 'xai'");
await db.exec(rollback);
ok(same(await all(db), allBefore), "되돌린 뒤 제약 전체가 적용 전과 다름");

// 10. 대상 이름은 맞지만 다른 식이 섞임(AND 조건) — DDL 전 중단, 무변경
db = await fresh(LIST, { target: `constraint ${NAME} check (provider = any (${lit(LIST)}) and length(provider) > 0)` });
snap = await all(db);
ok((await throws(db, forward, /unexpected definition shape/)) === true, "다른 식이 섞였는데 멈추지 않음");
ok(same(await all(db), snap), "다른 식이 섞여 멈췄는데 제약이 바뀜");
ok((await throws(db, rollback, /unexpected definition shape/)) === true, "되돌리기도 다른 식에서 멈추지 않음");

// 11. 대상 이름은 맞지만 다른 열을 검사 — 중단, 무변경
db = await fresh(LIST, { cols: ", kind text", target: `constraint ${NAME} check (kind = any (${lit(LIST)}))` });
snap = await all(db);
ok((await throws(db, forward, /does not target provider only/)) === true, "다른 열 제약인데 멈추지 않음");
ok(same(await all(db), snap), "다른 열이라 멈췄는데 제약이 바뀜");

// 12. 대상 이름은 맞지만 두 열을 함께 검사 — 중단
db = await fresh(LIST, { cols: ", kind text", target: `constraint ${NAME} check (provider = any (${lit(LIST)}) or kind is null)` });
snap = await all(db);
ok((await throws(db, forward, /does not target provider only|unexpected definition shape/)) === true, "두 열 제약인데 멈추지 않음");
ok(same(await all(db), snap), "두 열이라 멈췄는데 제약이 바뀜");

// 13. 기준 값이 두 번(목록 중복) — 중단, 무변경
db = await fresh([...LIST, "vworld_domain"]);
snap = await all(db);
ok((await throws(db, forward, /duplicate values/)) === true, "기준 값 중복인데 멈추지 않음");
ok(same(await all(db), snap), "기준 값 중복으로 멈췄는데 제약이 바뀜");

// 14. 다른 값이 중복 — 중단, 무변경
db = await fresh([...LIST, "openai"]);
snap = await all(db);
ok((await throws(db, forward, /duplicate values/)) === true, "다른 값 중복인데 멈추지 않음");
ok(same(await all(db), snap), "다른 값 중복으로 멈췄는데 제약이 바뀜");

// 15. 같은 모양이지만 이름이 다름(예전 이름 등) — 대상 없음으로 중단, 무변경
db = await fresh(LIST, { target: `constraint user_api_keys_provider_chk check (provider = any (${lit(LIST)}))` });
snap = await all(db);
ok((await throws(db, forward, /not found/)) === true, "이름이 다른데 멈추지 않음");
ok(same(await all(db), snap), "이름이 달라 멈췄는데 제약이 바뀜");

// 16. 예상 밖 배치 — xai가 기준 값 바로 뒤가 아닌 곳(끝·맨 앞·기준 값 바로 앞) → 적용·되돌리기 모두 DDL 전 중단, 무변경
const at = (i) => { const v = [...LIST]; v.splice(i, 0, "xai"); return v; };
const anchorIdx = LIST.indexOf("vworld_domain");
for (const [label, list] of [["끝", [...LIST, "xai"]], ["맨 앞", ["xai", ...LIST]], ["기준 값 바로 앞", at(anchorIdx)]]) {
  db = await fresh(list);
  snap = await all(db);
  ok((await throws(db, forward, /xai present but not right after vworld_domain/)) === true, `적용이 다른 자리(${label})의 xai에서 멈추지 않음`);
  ok(same(await all(db), snap), `적용 중단인데 제약이 바뀜(${label})`);
  ok((await throws(db, rollback, /not right after vworld_domain/)) === true, `되돌리기가 다른 자리(${label})의 xai에서 멈추지 않음`);
  ok(same(await all(db), snap), `되돌리기 중단인데 제약이 바뀜(${label})`);
}

// 17. 이 파일이 만든 배치(기준 값 바로 뒤)는 처음부터 그 상태여도 적용 무변경 성공
db = await fresh(at(anchorIdx + 1));
snap = await all(db);
await db.exec(forward);
ok(same(await all(db), snap), "기준 값 바로 뒤 xai인데 적용이 제약을 바꿈");

// 18. 기준 값 없음 + xai 있음 → 적용·되돌리기 모두 기준 값 확인에서 중단(이미 있음으로 성공하지 않음)
db = await fresh([...LIST.filter((p) => p !== "vworld_domain"), "xai"]);
snap = await all(db);
ok((await throws(db, forward, /anchor vworld_domain not found exactly once/)) === true, "기준 값 없는데 xai가 있다고 적용이 성공함");
ok(same(await all(db), snap), "기준 값 없음 중단인데 제약이 바뀜(적용)");
ok((await throws(db, rollback, /anchor vworld_domain not found exactly once/)) === true, "기준 값 없는데 되돌리기가 멈추지 않음(xai 있음)");
ok(same(await all(db), snap), "기준 값 없음 중단인데 제약이 바뀜(되돌리기)");

// 19. 기준 값 없음 + xai 없음 → 되돌리기도 「이미 되돌려짐」으로 성공하지 않고 중단
db = await fresh(LIST.filter((p) => p !== "vworld_domain"));
snap = await all(db);
ok((await throws(db, rollback, /anchor vworld_domain not found exactly once/)) === true, "기준 값 없는데 되돌리기가 이미 되돌려짐으로 성공함");
ok(same(await all(db), snap), "되돌리기 중단인데 제약이 바뀜(기준 값·xai 없음)");

console.log(`통과 ${pass} · 실패 ${fail}`);
process.exit(fail ? 1 : 0);
