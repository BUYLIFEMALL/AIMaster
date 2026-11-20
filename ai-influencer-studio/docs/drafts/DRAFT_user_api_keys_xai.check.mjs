import { PGlite } from "file:///D:/AIMaster/ai-image-studio/node_modules/@electric-sql/pglite/dist/index.js";
import fs from "node:fs";
const draft = fs.readFileSync("D:/AIMaster/ai-influencer-studio/docs/drafts/DRAFT_user_api_keys_xai.sql", "utf8");
const LIST = "bolta_webhook_secret,bolta_api_key,vidu,runway,aliexpress_app_key,aliexpress_app_secret,aliexpress_tracking_id,anthropic,apify,cloudflare_account_id,cloudflare_workers_ai_token,coupang_access_key,coupang_secret_key,coupang_wing_access_key,coupang_wing_secret_key,coupang_wing_user_id,coupang_wing_vendor_id,cronjob_org_api_key,data_go_kr_service_key,domeggook_api_key,elevenlabs,elevenst_api_key,facebook_app_id,facebook_app_secret,fal,fixed_ip_proxy_url,gemini,google_client_id,google_client_secret,groq,huggingface,json2video,kakao_admin_key,kakao_client_secret,kakao_js_key,kakao_rest_api_key,meta_app_id,meta_app_secret,naver_ads_api_key,naver_ads_customer_id,naver_ads_secret_key,naver_client_id,naver_client_secret,ncp_access_key,ncp_secret_key,openai,openrouter,perplexity,pexels,pixabay,replicate,resend_api_key,seoul_opendata_api_key,serpapi,suno,tavily,threads_app_id,threads_app_secret,toss_access_key,toss_publisher_id,toss_secret_key,unsplash,upstage,vworld_api_key,vworld_domain,youtube_api_key".split(",");
let pass = 0, fail = 0; const ok = (c, m) => { c ? pass++ : (fail++, console.log("실패:", m)); };
const fresh = async (list) => { const db = new PGlite(); await db.exec(`create table public.user_api_keys (id serial primary key, provider text not null, constraint user_api_keys_provider_check check (provider = any ('{${list.join(",")}}'::text[])))`); return db; };
const ins = async (db, p) => { try { await db.query("insert into public.user_api_keys(provider) values ($1)", [p]); return true; } catch { return false; } };
const def = async (db) => (await db.query("select pg_get_constraintdef(oid) d from pg_constraint where conname='user_api_keys_provider_check'")).rows[0].d;
// 1. 적용 전: xai 거절
let db = await fresh(LIST); ok((await def(db)).includes("vworld_domain,youtube_api_key"), "시험 제약 모양이 운영과 다름"); ok(!(await ins(db, "xai")), "적용 전 xai가 들어감");
await db.query("insert into public.user_api_keys(provider) values ('openai'),('kakao_js_key'),('youtube_api_key')");
// 2. 적용
await db.exec(draft); ok(await ins(db, "xai"), "적용 후 xai 거절");
for (const p of LIST) ok(await ins(db, p), "기존 값 거절: " + p);
ok(!(await ins(db, "grok")), "목록 밖 값 허용"); ok(!(await ins(db, "xai2")), "xai2 허용");
ok((await db.query("select count(*)::int n from public.user_api_keys where provider in ('openai','kakao_js_key','youtube_api_key')")).rows[0].n >= 3, "기존 행 손실");
const d1 = await def(db);
// 3. 두 번째 실행: 변화 없음
await db.exec(draft); ok((await def(db)) === d1, "두 번째 실행에서 제약이 바뀜"); ok((d1.match(/xai/g) || []).length === 1, "xai 중복");
// 4. 기준 단어 없으면 멈춤(아무것도 안 바꿈)
db = await fresh(LIST.filter((p) => p !== "vworld_domain")); const d0 = await def(db);
let threw = false; try { await db.exec(draft); } catch (e) { threw = /anchor vworld_domain/.test(e.message); } ok(threw, "기준 단어 없을 때 멈추지 않음"); ok((await def(db)) === d0, "멈췄는데 제약이 바뀜");
console.log(`통과 ${pass} · 실패 ${fail}`); process.exit(fail ? 1 : 0);
