// 웹툰 미배포 3건 화면 검수용 가짜 Supabase(127.0.0.1 전용, 2026-11-27 Claude-sns).
// 실제 DB·외부 서비스에 닿지 않는다. 받은 요청은 evidence/mock-requests.jsonl에 남긴다.
import http from "node:http";
import fs from "node:fs";

const PORT = 54399;
const LOG = process.env.QA_MOCK_LOG || "./mock-requests.jsonl"; // 기록 위치(저장소 밖 권장)
const USER_ID = "00000000-0000-4000-8000-0000000000qa".replace("qa", "aa");
const USER = { id: USER_ID, aud: "authenticated", role: "authenticated", email: "qa-mock@example.invalid", app_metadata: {}, user_metadata: {}, created_at: "2026-11-27T00:00:00Z" };

let insta = "ok"; // ok | expired | none
const day = 86400000;
const instaRow = () =>
  insta === "none" ? [] : [{
    ig_user_id: "17800000000000000", ig_username: "qa_webtoon_mock", access_token: "mock-token-not-real",
    token_expires_at: new Date(Date.now() + (insta === "expired" ? -day : 30 * day)).toISOString(), auth_method: "instagram_login",
  }];

const tables = {
  profiles: () => [{ is_admin: false, is_suspended: false, phone: "010-0000-0000", grade: { sort_order: 1 } }],
  programs: () => [{ id: "11111111-1111-4111-8111-111111111111", badges: ["free"], required_grade_id: null, required_grade: null }],
  subscriptions: () => [], user_program_access: () => [], notices: () => [], user_api_keys: () => [],
  member_platform_accounts: () => [], integration_catalog: () => [], insta_accounts: instaRow,
};

function send(res, status, body, extra = {}) {
  res.writeHead(status, { "content-type": "application/json", "access-control-allow-origin": "*",
    "access-control-allow-headers": "*", "access-control-allow-methods": "GET,POST,PATCH,DELETE,OPTIONS", ...extra });
  res.end(body === undefined ? "" : JSON.stringify(body));
}

http.createServer((req, res) => {
  const u = new URL(req.url, `http://127.0.0.1:${PORT}`);
  let raw = "";
  req.on("data", (c) => (raw += c));
  req.on("end", () => {
    const entry = { t: new Date().toISOString(), m: req.method, p: u.pathname, q: u.search, accept: req.headers.accept ?? "", body: raw.slice(0, 300) };
    if (req.method === "OPTIONS") return send(res, 204);
    if (u.pathname === "/__qa/state") {
      if (u.searchParams.get("insta")) insta = u.searchParams.get("insta");
      entry.state = insta; fs.appendFileSync(LOG, JSON.stringify(entry) + "\n");
      return send(res, 200, { insta });
    }
    fs.appendFileSync(LOG, JSON.stringify(entry) + "\n");
    if (u.pathname === "/auth/v1/user") return send(res, 200, USER);
    const m = u.pathname.match(/^\/rest\/v1\/([a-z_]+)$/);
    if (m) {
      const rows = (tables[m[1]] ?? (() => []))();
      if (req.method !== "GET") return send(res, 201, []);
      if (entry.accept.includes("vnd.pgrst.object")) {
        return rows.length ? send(res, 200, rows[0]) : send(res, 406, { code: "PGRST116", message: "no rows", details: "", hint: null });
      }
      return send(res, 200, rows);
    }
    return send(res, 404, { error: "mock: not handled" });
  });
}).listen(PORT, "127.0.0.1", () => console.log(`mock-supabase listening 127.0.0.1:${PORT}`));
