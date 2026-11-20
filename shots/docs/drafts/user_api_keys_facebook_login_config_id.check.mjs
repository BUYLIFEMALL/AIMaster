// facebook_login_config_id 허용 초안 격리 시험 (2026-11-20, CC-MOVIE-01) — 운영 DB에 접속하지 않는다.
// 0078(xai) 격리 시험과 같은 방식: pglite(메모리 Postgres)에 운영 모양 제약을 만들고 초안 본문·되돌리기를 실행한다.
// 실행: node shots/docs/drafts/user_api_keys_facebook_login_config_id.check.mjs  (실패 시 종료코드 1)
import fs from "node:fs";
const { PGlite } = await import(new URL("../../../ai-image-studio/node_modules/@electric-sql/pglite/dist/index.js", import.meta.url).href);

const SQL = fs.readFileSync(new URL("./user_api_keys_facebook_login_config_id.sql", import.meta.url), "utf8");
const forward = SQL.split("-- 되돌리기")[0];
const rb = SQL.split("-- ROLLBACK BEGIN")[1]?.split("-- ROLLBACK END")[0];
if (!rb) throw new Error("되돌리기 문장을 찾지 못했습니다");
const rollback = rb.split("\n").map((l) => l.replace(/^-- ?/, "")).join("\n");

// 0078 격리 시험의 운영 값 66개(2026-11-20 읽기 전용 조회) + 0078 적용 뒤(xai) 두 경우 모두 시험
const BASE = "bolta_webhook_secret,bolta_api_key,vidu,runway,aliexpress_app_key,aliexpress_app_secret,aliexpress_tracking_id,anthropic,apify,cloudflare_account_id,cloudflare_workers_ai_token,coupang_access_key,coupang_secret_key,coupang_wing_access_key,coupang_wing_secret_key,coupang_wing_user_id,coupang_wing_vendor_id,cronjob_org_api_key,data_go_kr_service_key,domeggook_api_key,elevenlabs,elevenst_api_key,facebook_app_id,facebook_app_secret,fal,fixed_ip_proxy_url,gemini,google_client_id,google_client_secret,groq,huggingface,json2video,kakao_admin_key,kakao_client_secret,kakao_js_key,kakao_rest_api_key,meta_app_id,meta_app_secret,naver_ads_api_key,naver_ads_customer_id,naver_ads_secret_key,naver_client_id,naver_client_secret,ncp_access_key,ncp_secret_key,openai,openrouter,perplexity,pexels,pixabay,replicate,resend_api_key,seoul_opendata_api_key,serpapi,suno,tavily,threads_app_id,threads_app_secret,toss_access_key,toss_publisher_id,toss_secret_key,unsplash,upstage,vworld_api_key,vworld_domain,youtube_api_key".split(",");
const WITH_XAI = [...BASE.slice(0, BASE.indexOf("vworld_domain") + 1), "xai", ...BASE.slice(BASE.indexOf("vworld_domain") + 1)];
const NAME = "user_api_keys_provider_check";
const NEW = "facebook_login_config_id";

let pass = 0, fail = 0;
const ok = (c, m) => { if (c) pass++; else { fail++; console.log("실패:", m); } };
const lit = (list) => `'{${list.join(",")}}'::text[]`;
const fresh = async (list) => {
  const db = new PGlite();
  await db.exec(`create table public.user_api_keys (id serial primary key, user_id int, provider text not null, constraint ${NAME} check (provider = any (${lit(list)})))`);
  return db;
};
const ins = async (db, p) => { try { await db.query("insert into public.user_api_keys(provider) values ($1)", [p]); return true; } catch { return false; } };
const vals = async (db) => {
  const d = (await db.query("select pg_get_constraintdef(oid) d from pg_constraint where conname = $1", [NAME])).rows[0]?.d ?? "";
  return d.match(/\{([^}]*)\}/)?.[1].split(",") ?? [];
};
const throws = async (db, sql, re) => { try { await db.exec(sql); return false; } catch (e) { return re.test(e.message); } };

for (const [label, list] of [["운영 66개", BASE], ["xai 적용 뒤", WITH_XAI]]) {
  const db = await fresh(list);
  ok(!(await ins(db, NEW)), `${label}: 적용 전에는 거절돼야 함`);
  await db.exec(forward);
  const after = await vals(db);
  ok(after.length === list.length + 1, `${label}: 값 하나만 늘어야 함`);
  ok(after[after.indexOf("facebook_app_secret") + 1] === NEW, `${label}: 기준 값 바로 뒤`);
  ok(list.every((v) => after.includes(v)), `${label}: 기존 값 보존`);
  ok(await ins(db, NEW), `${label}: 적용 뒤 저장 허용`);
  ok(!(await ins(db, "unknown_provider")), `${label}: 다른 값은 여전히 거절`);
  await db.exec(forward); // 재실행
  ok((await vals(db)).length === after.length, `${label}: 재실행은 무변경`);
  ok(await throws(db, rollback, /keys exist; refused/), `${label}: 저장된 키가 있으면 되돌리기 거절`);
  await db.query("delete from public.user_api_keys where provider = $1", [NEW]);
  await db.exec(rollback);
  ok(JSON.stringify(await vals(db)) === JSON.stringify(list), `${label}: 되돌리면 원래 목록 그대로`);
  await db.exec(rollback); // 되돌리기 재실행
  ok(JSON.stringify(await vals(db)) === JSON.stringify(list), `${label}: 되돌리기 재실행 무변경`);
}

// 기준 값이 없으면 DDL 전에 멈춤
{
  const db = await fresh(BASE.filter((v) => v !== "facebook_app_secret"));
  ok(await throws(db, forward, /anchor facebook_app_secret not found exactly once/), "기준 값 없음 → 중단");
}
// 새 값이 다른 자리에 이미 있으면 중단
{
  const db = await fresh([NEW, ...BASE]);
  ok(await throws(db, forward, /present but not right after facebook_app_secret/), "다른 자리에 있음 → 중단");
}

console.log(`통과 ${pass}, 실패 ${fail}`);
if (fail) process.exitCode = 1;
