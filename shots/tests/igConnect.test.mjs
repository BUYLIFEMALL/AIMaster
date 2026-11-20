// 2026-11-20 MOV-SHOTS-IG-CONFIG-ID — 인스타(Facebook 로그인) 연결: 구성 ID 방식·실패 이유 안내
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  CONNECT_FAIL_REASONS,
  buildAuthorizeParams,
  connectFailMessage,
  normalizeConfigId,
  parseConnectFailReason,
} from "../src/lib/instagram/connectError.ts";

const base = { appId: "2093051114755163", redirectUri: "https://shots-inky.vercel.app/api/instagram/callback", state: "s1", scopes: "instagram_basic,pages_show_list" };

test("구성 ID가 없으면 예전 scope 방식 그대로(기존 회원 동작 불변)", () => {
  for (const configId of [undefined, null, "", "  ", "abc", "12-34"]) {
    assert.deepEqual(buildAuthorizeParams({ ...base, configId }), {
      client_id: base.appId,
      redirect_uri: base.redirectUri,
      response_type: "code",
      state: "s1",
      scope: base.scopes,
    });
  }
});

test("구성 ID가 있으면 scope 대신 config_id + 코드 응답 강제", () => {
  const p = buildAuthorizeParams({ ...base, configId: " 1234567890123456 " });
  assert.equal(p.config_id, "1234567890123456");
  assert.equal(p.override_default_response_type, "true");
  assert.equal(p.response_type, "code");
  assert.equal("scope" in p, false, "비즈니스용 Facebook 로그인은 scope를 함께 보내지 않음");
  assert.equal(p.redirect_uri, base.redirectUri);
});

test("구성 ID는 숫자 5~30자리만", () => {
  assert.equal(normalizeConfigId("12345"), "12345");
  assert.equal(normalizeConfigId("1234"), null);
  assert.equal(normalizeConfigId("1".repeat(31)), null);
  assert.equal(normalizeConfigId("12a45"), null);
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

const read = (p) => readFileSync(new URL(p, import.meta.url), "utf8");

test("연결 시작·콜백·화면 연결(소스 고정)", () => {
  const client = read("../src/lib/instagram/client.ts");
  assert.match(client, /buildAuthorizeParams\(\{ appId, redirectUri: getEnv\("META_INSTAGRAM_REDIRECT_URI"\), state, scopes: INSTAGRAM_SCOPES, configId \}\)/);
  const action = read("../src/lib/actions/instagram.ts");
  assert.match(action, /getInstagramAuthorizeUrl\(buildOAuthState\(user\.id, returnTo\), appId, configId\)/);
  const keys = read("../src/lib/apiKeys.ts");
  assert.match(keys, /facebook_login_config_id/);
  assert.match(keys, /return \{ appId: metaId, appSecret: metaSecret, configId: null \}/, "예전 Meta 칸 앱에는 구성 ID를 보내지 않음");
  const cb = read("../src/app/api/instagram/callback/route.ts");
  for (const s of ["no_app", "no_secret", "token_exchange", "no_ig_account", "save_failed"]) assert.match(cb, new RegExp(`stage = "${s}"`));
  assert.match(cb, /error=instagram_connect_failed&reason=\$\{stage\}/);
  assert.match(cb, /reason=denied/);
  assert.doesNotMatch(cb, /console\.error\([^)]*access_?[tT]oken/, "토큰을 기록하지 않음");
  const ui = read("../src/components/candidates/PostingSection.tsx");
  assert.match(ui, /connectFailMessage\(parseConnectFailReason\(searchParams\.get\("reason"\)\)\)/);
  const settings = read("../src/app/(dashboard)/settings/page.tsx");
  assert.match(settings, /"facebook_app_secret", "facebook_login_config_id"/);
});
