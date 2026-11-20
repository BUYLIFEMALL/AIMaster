// 2026-11-20 MOV-SHOTS-IG-CONFIG-ID — 인스타(Facebook 로그인) 연결: 구성 ID 방식·실패 이유 안내
// A2(맥 msg_7bfadfa95f2b): 기록은 정해진 값만, 취소 안내가 보이는 화면, 구성 ID 저장 검사·형식 오류는 조용히 넘어가지 않음
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  CONFIG_ID_MALFORMED_MESSAGE,
  CONNECT_FAIL_REASONS,
  apiKeySaveError,
  buildAuthorizeParams,
  classifyConfigId,
  connectFailMessage,
  connectFailureLog,
  normalizeConfigId,
  parseConnectFailReason,
  sharedSaveFailureLog,
} from "../src/lib/instagram/connectError.ts";

const base = { appId: "2093051114755163", redirectUri: "https://shots-inky.vercel.app/api/instagram/callback", state: "s1", scopes: "instagram_basic,pages_show_list" };

test("구성 ID가 비어 있으면 예전 scope 방식 그대로(기존 회원 동작 불변)", () => {
  for (const configId of [undefined, null, "", "  "]) {
    assert.deepEqual(buildAuthorizeParams({ ...base, configId }), {
      client_id: base.appId,
      redirect_uri: base.redirectUri,
      response_type: "code",
      state: "s1",
      scope: base.scopes,
    });
  }
});

test("구성 ID가 정상이면 scope 대신 config_id + 코드 응답 강제", () => {
  const p = buildAuthorizeParams({ ...base, configId: " 1234567890123456 " });
  assert.equal(p.config_id, "1234567890123456");
  assert.equal(p.override_default_response_type, "true");
  assert.equal(p.response_type, "code");
  assert.equal("scope" in p, false, "비즈니스용 Facebook 로그인은 scope를 함께 보내지 않음");
});

test("A2: 구성 ID 형식 오류는 scope로 조용히 넘어가지 않고 멈춘다", () => {
  for (const bad of ["abc", "12-34", "1234", "1".repeat(31), "12 345"]) {
    assert.deepEqual(classifyConfigId(bad), { kind: "malformed" }, bad);
    assert.throws(() => buildAuthorizeParams({ ...base, configId: bad }), { message: CONFIG_ID_MALFORMED_MESSAGE }, bad);
    assert.equal(normalizeConfigId(bad), null);
  }
  assert.deepEqual(classifyConfigId(" 12345 "), { kind: "valid", id: "12345" });
  assert.deepEqual(classifyConfigId(null), { kind: "absent" });
});

test("A2: 저장 검사 — 구성 ID 칸만 숫자 형식 강제, 다른 칸은 그대로", () => {
  assert.equal(apiKeySaveError("facebook_login_config_id", "1234567890"), null);
  assert.equal(apiKeySaveError("facebook_login_config_id", "config-abc"), CONFIG_ID_MALFORMED_MESSAGE);
  assert.equal(apiKeySaveError("facebook_app_secret", "any value!"), null);
  assert.equal(apiKeySaveError("openai", "sk-xyz"), null);
});

test("실패 이유: 정해진 값만 받고 각각 다른 안내, 모르는 값은 unknown", () => {
  assert.equal(parseConnectFailReason("no_ig_account"), "no_ig_account");
  assert.equal(parseConnectFailReason("<script>"), "unknown");
  assert.equal(parseConnectFailReason(null), "unknown");
  const msgs = CONNECT_FAIL_REASONS.map((r) => connectFailMessage(r));
  assert.equal(new Set(msgs).size, msgs.length);
  assert.match(connectFailMessage("no_ig_account"), /구성 ID/);
  assert.match(connectFailMessage("token_exchange"), /리디렉션 URI/);
});

test("A2: 기록 경계 — 비밀값 흉내 문자열(센티넬)이 기록에 나가지 않는다", () => {
  const SENTINEL = "SENTINEL_TOKEN_9f3a";
  const lines = [];
  const orig = console.error;
  console.error = (...args) => lines.push(JSON.stringify(args));
  try {
    // 콜백과 같은 호출 모양: console.error("[instagram-callback]", connectFailureLog(…))
    console.error("[instagram-callback]", connectFailureLog("denied", { oauthError: `${SENTINEL}&code=${SENTINEL}`, hasCode: true, hasState: false }));
    console.error("[instagram-callback]", connectFailureLog("denied", { oauthError: "access_denied", hasCode: false, hasState: true }));
    console.error("[instagram-callback]", connectFailureLog("token_exchange"));
    // 단계 이름 자리에 이상한 값이 와도 허용 목록 밖은 unknown
    console.error("[instagram-callback]", connectFailureLog(SENTINEL));
    // 정해진 키 밖의 값은 버린다
    console.error("[instagram-callback]", connectFailureLog("no_ig_account", { oauthError: null, accessToken: SENTINEL, url: `https://x/?t=${SENTINEL}` }));
  } finally {
    console.error = orig;
  }
  assert.equal(lines.length, 5);
  for (const l of lines) assert.doesNotMatch(l, new RegExp(SENTINEL), l);
  assert.deepEqual(JSON.parse(lines[0])[1], { stage: "denied", oauthError: "other", hasCode: true, hasState: false });
  assert.deepEqual(JSON.parse(lines[1])[1], { stage: "denied", oauthError: "access_denied", hasCode: false, hasState: true });
  assert.deepEqual(JSON.parse(lines[2])[1], { stage: "token_exchange" });
  assert.deepEqual(JSON.parse(lines[3])[1], { stage: "unknown" });
  assert.deepEqual(JSON.parse(lines[4])[1], { stage: "no_ig_account" });
});

test("A3: 공용 저장 실패 기록 — 고정 코드와 DB 오류 코드(5자리)만, 문구·세부·입력값 없음", () => {
  const SENTINEL = "SENTINEL_TOKEN_77c1";
  const lines = [];
  const orig = console.error;
  console.error = (...args) => lines.push(JSON.stringify(args));
  try {
    // 저장 도우미와 같은 호출 모양: console.error("[shots] 공용 연결 계정 저장 실패", sharedSaveFailureLog(error))
    const errs = [
      { code: "23505", message: `duplicate key ${SENTINEL}`, details: `Key (access_token)=(${SENTINEL})`, hint: SENTINEL },
      { code: `XX${SENTINEL}`, message: SENTINEL },
      { message: SENTINEL },
      new Error(SENTINEL),
      SENTINEL,
      null,
    ];
    for (const e of errs) console.error("[shots] 공용 연결 계정 저장 실패", sharedSaveFailureLog(e));
  } finally {
    console.error = orig;
  }
  assert.equal(lines.length, 6);
  for (const l of lines) assert.doesNotMatch(l, new RegExp(SENTINEL), l);
  assert.deepEqual(JSON.parse(lines[0])[1], { code: "shared_save_failed", dbCode: "23505" });
  for (const l of lines.slice(1)) assert.deepEqual(JSON.parse(l)[1], { code: "shared_save_failed", dbCode: "other" });
  const helper = readFileSync(new URL("../src/lib/instagram/memberAccount.ts", import.meta.url), "utf8");
  const logs = helper.match(/console\.\w+\([^;]*\);/g) ?? [];
  assert.deepEqual(logs, ['console.error("[shots] 공용 연결 계정 저장 실패", sharedSaveFailureLog(error));'], "도우미의 기록은 이 한 줄뿐");
});

const read = (p) => readFileSync(new URL(p, import.meta.url), "utf8");

test("연결 시작·콜백·화면 연결(소스 고정)", () => {
  const client = read("../src/lib/instagram/client.ts");
  assert.match(client, /buildAuthorizeParams\(\{ appId, redirectUri: getEnv\("META_INSTAGRAM_REDIRECT_URI"\), state, scopes: INSTAGRAM_SCOPES, configId \}\)/);
  const action = read("../src/lib/actions/instagram.ts");
  assert.match(action, /classifyConfigId\(configId\)\.kind === "malformed"\) \{\s*return \{ error: CONFIG_ID_MALFORMED_MESSAGE \};/);
  assert.ok(action.indexOf("CONFIG_ID_MALFORMED_MESSAGE };") < action.indexOf("redirect(getInstagramAuthorizeUrl"), "형식 오류면 로그인 창으로 보내기 전에 멈춤");
  const keys = read("../src/lib/apiKeys.ts");
  assert.match(keys, /return \{ appId: metaId, appSecret: metaSecret, configId: null \}/, "예전 Meta 칸 앱에는 구성 ID를 보내지 않음");
  const save = read("../src/lib/actions/settings.ts");
  assert.match(save, /const formatError = apiKeySaveError\(provider, apiKey\);/);
  assert.ok(save.indexOf("apiKeySaveError(provider") < save.indexOf(".upsert("), "검사 뒤에 저장");
  const cb = read("../src/app/api/instagram/callback/route.ts");
  for (const s of ["no_app", "no_secret", "token_exchange", "no_ig_account", "save_failed"]) assert.match(cb, new RegExp(`stage = "${s}"`));
  assert.match(cb, /error=instagram_connect_failed&reason=\$\{stage\}/);
  assert.match(cb, /\$\{siteUrl\}\/settings\?error=instagram_connect_failed&reason=denied/, "A3: 확인 전 취소는 고정 설정 화면(안내 표시)");
  const deniedBlock = cb.slice(cb.indexOf("if (oauthError || !code || !stateParam)"), cb.indexOf("const { userId: stateUserId"));
  assert.doesNotMatch(deniedBlock, /parseOAuthState|returnTo/, "A3: 확인되지 않은 state의 돌아갈 경로를 쓰지 않음");
  // 기록 경계: 콜백의 모든 console 호출은 connectFailureLog 결과만 넘긴다
  const calls = cb.match(/console\.\w+\([^;]*\);/g) ?? [];
  assert.equal(calls.length, 2);
  for (const c of calls) assert.match(c, /^console\.error\("\[instagram-callback\]", connectFailureLog\(/, c);
  assert.doesNotMatch(cb, /err\.message|String\(err\)/, "오류 원문을 쓰지 않음");
  const notice = read("../src/components/settings/InstagramConnectNotice.tsx");
  assert.match(notice, /connectFailMessage\(parseConnectFailReason\(searchParams\.get\("reason"\)\)\)/);
  assert.match(read("../src/components/candidates/PostingSection.tsx"), /<InstagramConnectNotice \/>/);
  const settings = read("../src/app/(dashboard)/settings/page.tsx");
  assert.match(settings, /<InstagramConnectNotice className=/);
  assert.match(settings, /"facebook_app_secret", "facebook_login_config_id"/);
});
