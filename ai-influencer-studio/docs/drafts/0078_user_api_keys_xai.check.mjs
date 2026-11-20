// 0078_user_api_keys_xai 격리 시험 (2026-11-20, CC-SNS-01) — 운영 DB에 접속하지 않는다.
// pglite(메모리 Postgres)에 운영과 같은 모양의 제약('{…}'::text[], 2026-11-20 운영 읽기 전용 조회의 66개 값)을 만들고
// 마이그레이션 본문과 주석 속 되돌리기 문장을 실행해 본다. 실행: node ai-influencer-studio/docs/drafts/0078_user_api_keys_xai.check.mjs
import fs from "node:fs";
// 저장소의 다른 프로그램이 이미 받아 둔 pglite를 파일 위치 기준으로 불러온다(윈도우·Mac 공용, 새 설치 없음)
const { PGlite } = await import(new URL("../../../ai-image-studio/node_modules/@electric-sql/pglite/dist/index.js", import.meta.url).href);

const SQL = fs.readFileSync(new URL("../../../supabase/migrations/0078_user_api_keys_xai.sql", import.meta.url), "utf8");
const forward = SQL.split("-- 되돌리기")[0];
const rb = SQL.split("-- ROLLBACK BEGIN")[1]?.split("-- ROLLBACK END")[0];
if (!rb) throw new Error("되돌리기 문장을 찾지 못했습니다");
const rollback = rb.split("\n").map((l) => l.replace(/^-- ?/, "")).join("\n");

const LIST = "bolta_webhook_secret,bolta_api_key,vidu,runway,aliexpress_app_key,aliexpress_app_secret,aliexpress_tracking_id,anthropic,apify,cloudflare_account_id,cloudflare_workers_ai_token,coupang_access_key,coupang_secret_key,coupang_wing_access_key,coupang_wing_secret_key,coupang_wing_user_id,coupang_wing_vendor_id,cronjob_org_api_key,data_go_kr_service_key,domeggook_api_key,elevenlabs,elevenst_api_key,facebook_app_id,facebook_app_secret,fal,fixed_ip_proxy_url,gemini,google_client_id,google_client_secret,groq,huggingface,json2video,kakao_admin_key,kakao_client_secret,kakao_js_key,kakao_rest_api_key,meta_app_id,meta_app_secret,naver_ads_api_key,naver_ads_customer_id,naver_ads_secret_key,naver_client_id,naver_client_secret,ncp_access_key,ncp_secret_key,openai,openrouter,perplexity,pexels,pixabay,replicate,resend_api_key,seoul_opendata_api_key,serpapi,suno,tavily,threads_app_id,threads_app_secret,toss_access_key,toss_publisher_id,toss_secret_key,unsplash,upstage,vworld_api_key,vworld_domain,youtube_api_key".split(",");

let pass = 0, fail = 0;
const ok = (c, m) => { if (c) pass++; else { fail++; console.log("실패:", m); } };
const fresh = async (list) => {
  const db = new PGlite();
  await db.exec(`create table public.user_api_keys (id serial primary key, provider text not null, constraint user_api_keys_provider_check check (provider = any ('{${list.join(",")}}'::text[])))`);
  return db;
};
const ins = async (db, p) => { try { await db.query("insert into public.user_api_keys(provider) values ($1)", [p]); return true; } catch { return false; } };
const def = async (db) => (await db.query("select pg_get_constraintdef(oid) d from pg_constraint where conname='user_api_keys_provider_check'")).rows[0].d;
const throws = async (db, sql, re) => { try { await db.exec(sql); return false; } catch (e) { return re.test(e.message); } };

// 1. 적용 전 — 운영 모양 제약, xai 거절
let db = await fresh(LIST);
const before = await def(db);
ok(before.includes("vworld_domain,youtube_api_key"), "시험 제약 모양이 운영과 다름");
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
ok(await throws(db, rollback, /xai keys exist; rollback refused/), "xai 키가 있는데 되돌리기가 멈추지 않음");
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

// 7. 기준 단어 없음 — 멈추고 아무것도 안 바꿈
db = await fresh(LIST.filter((p) => p !== "vworld_domain"));
const d0 = await def(db);
ok(await throws(db, forward, /anchor vworld_domain not found/), "기준 단어 없을 때 멈추지 않음");
ok((await def(db)) === d0, "멈췄는데 제약이 바뀜");

// 8. 제약 자체가 없음 — 멈춤
db = new PGlite();
await db.exec("create table public.user_api_keys (id serial primary key, provider text not null)");
ok(await throws(db, forward, /provider check constraint not found/), "제약이 없을 때 멈추지 않음");

console.log(`통과 ${pass} · 실패 ${fail}`);
process.exit(fail ? 1 : 0);
