import "server-only";
import { X509Certificate } from "node:crypto";
import { Pool } from "pg";
import { supabasePublicConfig } from "../auth/config";

// 이 프로그램 전용 DB 연결 하나(MULTIMEDIA_DB_URL, 계정 multimedia_app). 이미지·오디오·영상 보관함과 회원 설정이 함께 쓴다.
// 계정 권한과 회원 구분(RLS)은 supabase/migrations/0001_multimedia_install.sql.
export const multimediaDbRole = "multimedia_app";
const appRole = multimediaDbRole;
export type MultimediaDbEnv = Readonly<Record<string, string | undefined>>;

/** P1-08-SHORTS-VAULT-STORAGE-DIAGNOSTICS: 연결 설정 거절 이유. 값·주소·계정은 담지 않는 고정 이름만 쓴다. */
export type MultimediaDbConfigIssue = "url_missing" | "public_config_missing" | "url_unparseable" | "url_protocol" |
  "url_host" | "url_user" | "url_path" | "url_password_missing" | "url_extra" |
  "url_quoted" | "url_scheme_missing" | "url_reserved_in_credentials" | "url_percent_encoding";
type MultimediaDbConnection = { hostname: string; port: number; user: string; password: string };

/**
 * BACKEND-SHORTS-VAULT-URL-DIAGNOSTICS-1207: 운영에서 url_unparseable 하나로만 보이던 거절을 값 없이 모양으로 나눈다.
 * 따옴표로 감쌈, postgresql:// 빠짐, 계정·비밀번호 안의 / ? # (주소가 그 자리에서 끊김), 비밀번호 안의 인코딩 안 된 %.
 * 기존 판정이 받아들인 주소는 그대로 두고, 기존 판정이 거절한 경우에만 이유를 바꿔 단다.
 * new URL처럼 탭·줄바꿈을 지우고 앞뒤 제어 문자·공백을 다듬은 모양으로 본다.
 */
function refineRejectedUrl(raw: string, ref: string, issue: MultimediaDbConfigIssue): MultimediaDbConfigIssue {
  const spaced = raw.replace(/[\t\n\r]/g, "");
  let first = 0, last = spaced.length;
  while (first < last && spaced.charCodeAt(first) <= 0x20) first++;
  while (last > first && spaced.charCodeAt(last - 1) <= 0x20) last--;
  const value = spaced.slice(first, last);
  // 따옴표로 시작하면 스킴을 읽을 수 없다. 끝의 따옴표 하나는 쿼리·경로 값일 수 있어 보지 않는다.
  if (/^["'`]/.test(value)) return "url_quoted";
  const scheme = value.match(/^[a-z][a-z0-9+.-]*:\/\//i);
  if (!scheme) return "url_scheme_missing";
  // 권한부(계정·호스트)는 첫 / ? # 앞까지다. 그 뒤의 @는 경로·쿼리·프래그먼트 값이다.
  const rest = value.slice(scheme[0].length), cut = rest.search(/[/?#]/);
  const authority = cut < 0 ? rest : rest.slice(0, cut), at = authority.lastIndexOf("@");
  // 확실한 경우만 세분화한다: 의심되는 계정·비밀번호를 제대로 인코딩해 다시 조립한 주소가
  // 기존 규칙(parseMultimediaDbUrl)을 그대로 통과할 때만 이름을 바꾸고, 아니면 기존 이유를 둔다.
  // 짝 없는 UTF-16 문자 등으로 다시 조립이 실패하면(URIError) 근거가 없는 것으로 보고 기존 이유를 둔다.
  const repairedPasses = (credentials: string, target: string) => {
    try {
      const colon = credentials.indexOf(":"), password = credentials.slice(colon + 1);
      if (colon <= 0 || !password) return false;
      const user = decodeURIComponent(credentials.slice(0, colon));
      return "connection" in parseMultimediaDbUrl(`${scheme[0]}${encodeURIComponent(user)}:${encodeURIComponent(password)}@${target}`, ref);
    } catch { return false; }
  };
  if (at < 0) {
    // 권한부에 @가 없는데 뒤에 @가 있으면 비밀번호 안의 / ? #에서 주소가 끊겼을 수 있다.
    // 쿼리·경로 값의 @(이메일 등)는 다시 조립해도 통과하지 않아 기존 이유가 남는다.
    if (cut < 0 || !["url_unparseable", "url_host", "url_user"].includes(issue)) return issue;
    const lastAt = rest.lastIndexOf("@");
    return lastAt > cut && repairedPasses(rest.slice(0, lastAt), rest.slice(lastAt + 1)) ? "url_reserved_in_credentials" : issue;
  }
  if (issue !== "url_unparseable") return issue;
  const credentials = authority.slice(0, at);
  let undecodable = /%(?![0-9a-f]{2})/i.test(credentials);
  try { decodeURIComponent(credentials); } catch { undecodable = true; }
  return undecodable && repairedPasses(credentials, rest.slice(at + 1)) ? "url_percent_encoding" : issue;
}

function readMultimediaDbConnection(env: MultimediaDbEnv): { connection: MultimediaDbConnection } | { issue: MultimediaDbConfigIssue } {
  const raw = env.MULTIMEDIA_DB_URL;
  if (!raw) return { issue: "url_missing" };
  const ref = supabasePublicConfig(env)?.url.match(/^https:\/\/([a-z0-9]{20})\.supabase\.co$/)?.[1];
  if (!ref) return { issue: "public_config_missing" };
  const read = parseMultimediaDbUrl(raw, ref);
  if (!("issue" in read)) return read;
  // 진단 보조는 어떤 예외도 밖으로 내지 않는다. 실패하면 기존 고정 이유를 그대로 쓴다.
  try { return { issue: refineRejectedUrl(raw, ref, read.issue) }; } catch { return read; }
}

/** 연결 규칙: 같은 Supabase 프로젝트의 직접(5432) 또는 풀러(5432/6543) 주소, 전용 역할, 쿼리·해시 없음. */
function parseMultimediaDbUrl(raw: string, ref: string): { connection: MultimediaDbConnection } | { issue: MultimediaDbConfigIssue } {
  let url: URL, user: string, password: string;
  try {
    url = new URL(raw);
    user = decodeURIComponent(url.username);
    password = decodeURIComponent(url.password);
  } catch { return { issue: "url_unparseable" }; }
  if (!["postgres:", "postgresql:"].includes(url.protocol)) return { issue: "url_protocol" };
  const { hostname } = url;
  const directTarget = hostname === `db.${ref}.supabase.co` && url.port === "5432";
  const pooledTarget = /^aws-\d+-[a-z0-9-]+\.pooler\.supabase\.com$/.test(hostname) && ["5432", "6543"].includes(url.port);
  if (!directTarget && !pooledTarget) return { issue: "url_host" };
  if (user !== (directTarget ? appRole : `${appRole}.${ref}`)) return { issue: "url_user" };
  if (url.pathname !== "/postgres") return { issue: "url_path" };
  if (!password) return { issue: "url_password_missing" };
  if (url.search || url.hash) return { issue: "url_extra" };
  return { connection: { hostname, port: Number(url.port), user, password } };
}

const readCa = (env: MultimediaDbEnv) => env.MULTIMEDIA_DB_CA?.trim() || undefined;

/** 진단 전용: 설정 거절 이유와 CA 상태(없음·읽힘·못 읽음). 저장소 동작은 바꾸지 않는다. */
export function inspectMultimediaDbConfig(env: MultimediaDbEnv = process.env):
  { issue: MultimediaDbConfigIssue | null; ca: "absent" | "parsed" | "unparseable" } {
  const read = readMultimediaDbConnection(env);
  const ca = readCa(env);
  let caState: "absent" | "parsed" | "unparseable" = "absent";
  if (ca) { try { new X509Certificate(ca); caState = "parsed"; } catch { caState = "unparseable"; } }
  return { issue: "issue" in read ? read.issue : null, ca: caState };
}

let pool: Pool | undefined;
/** 같은 Supabase 프로젝트의 전용 역할만, 검증 TLS로 연다. 설정이 없거나 거절되면 null(이유는 inspectMultimediaDbConfig). */
export function openMultimediaPool(env: MultimediaDbEnv = process.env): Pool | null {
  if (pool) return pool;
  const read = readMultimediaDbConnection(env);
  if (!("connection" in read)) return null;
  const { hostname, port, user, password } = read.connection;
  const ca = readCa(env);
  pool = new Pool({ host: hostname, port, database: "postgres", user, password,
    ssl: { rejectUnauthorized: true, servername: hostname, ...(ca && { ca }) }, max: 5, idleTimeoutMillis: 10_000,
    connectionTimeoutMillis: 4000, allowExitOnIdle: true });
  pool.on("error", () => { /* 쉬는 연결 오류는 내용을 드러내지 않고 버린다. */ });
  return pool;
}
