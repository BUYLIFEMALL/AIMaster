// 플랫폼 연결 상태 시험(모의) — 2026-11-23, CC-SNS-01, 주인님 「플랫폼 연동 기능도 추가」 1단계.
// 운영 DB·플랫폼 호출 0. ★ 이 시험으로 알 수 없는 것: 토큰이 실제로 살아 있는지(플랫폼을 부르지 않는다).
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { CONNECTION_COLUMNS, CONNECTION_PLATFORMS, buildConnections } from "../src/lib/connections.ts";

const NOW = Date.parse("2026-11-23T00:00:00Z");
const IG = { connected: false, username: "", expired: false };
const row = (platform, over = {}) => ({ platform, username: "me", granted_scopes: [], token_expires_at: null, needs_reconnect: false, ...over });
const one = (rows, key, ig = IG) => buildConnections(rows, [], ig, NOW).find((c) => c.key === key);

test("다섯 곳을 정한 순서로, 기록이 없으면 연결 안 됨", () => {
  assert.deepEqual([...CONNECTION_PLATFORMS], ["threads", "instagram", "youtube", "wordpress", "blogger"]);
  for (const c of buildConnections([], [], IG, NOW)) assert.equal(c.state, "none", c.key);
});

test("읽는 칸에 토큰이 없다", () => {
  for (const bad of ["access_token", "refresh_token", "extra", "*"]) assert.equal(CONNECTION_COLUMNS.split(",").map((s) => s.trim()).includes(bad), false, bad);
});

test("쓰레드: 게시 권한·만료·다시 연결", () => {
  const ok = { granted_scopes: ["threads_basic", "threads_content_publish"] };
  assert.equal(one([row("threads", ok)], "threads").state, "ok");
  assert.equal(one([row("threads", { granted_scopes: ["threads_basic"] })], "threads").state, "scope");
  assert.equal(one([row("threads", { ...ok, token_expires_at: "2026-11-01T00:00:00Z" })], "threads").state, "reconnect");
  assert.equal(one([row("threads", { ...ok, needs_reconnect: true })], "threads").state, "reconnect");
});

test("유튜브·구글 블로그: 짧은 접근 토큰 만료는 끊김이 아니다(갱신됨)", () => {
  const past = "2026-11-01T00:00:00Z";
  for (const s of ["youtube.force-ssl", "youtube.upload", "youtube"])
    assert.equal(one([row("youtube", { granted_scopes: [`https://www.googleapis.com/auth/${s}`], token_expires_at: past })], "youtube").state, "ok", s);
  assert.equal(one([row("youtube", { granted_scopes: ["https://www.googleapis.com/auth/youtube.readonly"] })], "youtube").state, "scope");
  assert.equal(one([row("blogger", { granted_scopes: ["https://www.googleapis.com/auth/blogger"], token_expires_at: past })], "blogger").state, "ok");
});

test("인스타는 게시 경로와 같은 판정", () => {
  assert.equal(one([], "instagram", { connected: true, username: "ig", expired: false }).state, "ok");
  assert.equal(one([], "instagram", { connected: true, username: "ig", expired: true }).state, "reconnect");
  assert.equal(one([row("instagram")], "instagram").state, "none");
});

test("여러 계정이면 먼저 온 줄(기본 계정), 토큰 칸이 섞여 와도 내보내지 않는다", () => {
  const out = buildConnections([row("wordpress", { username: "first", access_token: "SECRET" }), row("wordpress", { username: "second" })], [], IG, NOW);
  assert.equal(out.find((c) => c.key === "wordpress").username, "first");
  assert.equal(JSON.stringify(out).includes("SECRET"), false);
});

test("연결 주소는 카탈로그의 https만, 올리기 가능 표시는 인스타·쓰레드·유튜브", () => {
  const out = buildConnections([], [{ key: "threads", connect_program_url: "https://auto-threads-posting.buylife.xyz" }, { key: "blogger", connect_program_url: "javascript:alert(1)" }], IG, NOW);
  assert.equal(out.find((c) => c.key === "threads").connectUrl, "https://auto-threads-posting.buylife.xyz");
  assert.equal(out.find((c) => c.key === "blogger").connectUrl, null);
  assert.deepEqual(out.filter((c) => c.canPost).map((c) => c.key), ["threads", "instagram", "youtube", "wordpress", "blogger"]); // 2026-11-23 블로그 두 곳 올리기 추가
});

test("경로: 이용 권한 확인 뒤 본인 줄만", () => {
  const s = readFileSync(new URL("../src/app/api/connections/route.ts", import.meta.url), "utf8");
  assert.ok(s.indexOf("checkProgramAccessApi()") > 0 && s.indexOf("checkProgramAccessApi()") < s.indexOf("createAdminClient()"));
  assert.match(s, /\.eq\("user_id", access\.user\.id\)/);
  assert.match(s, /select\(CONNECTION_COLUMNS\)/);
});
