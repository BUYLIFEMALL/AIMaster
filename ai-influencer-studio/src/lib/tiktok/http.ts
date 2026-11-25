import "server-only";
import { TIKTOK_SANDBOX_ORIGIN } from "./config";
import { createTikTokOAuthFlow } from "./flow";

type Dependencies = Omit<Parameters<typeof createTikTokOAuthFlow>[0], "deliverStart" | "expireConsumedCookie">;
const START_URI = TIKTOK_SANDBOX_ORIGIN + "/api/tiktok/start";
const SAFE_HEADERS = { "Cache-Control": "no-store", "Referrer-Policy": "no-referrer" };
const COOKIE_FLAGS = "Path=/; Secure; HttpOnly; SameSite=Lax";

function methodNotAllowed(allow: "POST" | "GET") {
  return new Response(null, { status: 405, headers: { ...SAFE_HEADERS, Allow: allow } });
}

function cookieValues(header: string | null, name: string): string[] {
  // Read the header before a framework cookie map can collapse duplicate names.
  if (!header || header.includes(",")) return [];
  const values: string[] = [];
  for (const field of header.split(";")) {
    const entry = field.trim();
    const equals = entry.indexOf("=");
    if (equals === -1) {
      if (entry === name) values.push("");
    } else if (entry.slice(0, equals).trim() === name) {
      values.push(entry.slice(equals + 1));
    }
  }
  return values;
}

/** Construct synthetic HTTP handlers; stores, verified access, and exchange remain injected. */
export function createTikTokOAuthHttp(deps: Dependencies) {
  async function start(request: Request): Promise<Response> {
    if (request.method !== "POST") return methodNotAllowed("POST");
    if (request.url !== START_URI) return new Response(null, { status: 404, headers: SAFE_HEADERS });

    let redirect: Response | undefined;
    const flow = createTikTokOAuthFlow({
      ...deps,
      deliverStart({ location, headers, cookie }) {
        const responseHeaders = new Headers(headers);
        responseHeaders.set("Location", location);
        responseHeaders.set("Set-Cookie", cookie.name + "=" + cookie.value + "; " + COOKIE_FLAGS + "; Max-Age=" + cookie.maxAge);
        redirect = new Response(null, { status: 303, headers: responseHeaders });
      },
    });
    const result = await flow.start(request.headers.get("Origin"));
    if (result.kind === "started" && redirect) return redirect;
    return new Response(null, { status: 403, headers: SAFE_HEADERS });
  }

  async function callback(request: Request): Promise<Response> {
    if (request.method !== "GET") return methodNotAllowed("GET");

    let consumedCookie: string | undefined;
    const flow = createTikTokOAuthFlow({
      ...deps,
      deliverStart() {},
      expireConsumedCookie(name) {
        consumedCookie = name;
      },
    });
    const header = request.headers.get("Cookie");
    const result = await flow.callback(request.url, (name) => cookieValues(header, name));
    const responseHeaders = new Headers(result.headers);
    responseHeaders.set("Location", new URL(result.returnPath, TIKTOK_SANDBOX_ORIGIN).href);
    if (consumedCookie) {
      responseHeaders.set("Set-Cookie",
        consumedCookie + "=; " + COOKIE_FLAGS + "; Max-Age=0; Expires=Thu, 01 Jan 1970 00:00:00 GMT");
    }
    return new Response(null, { status: 303, headers: responseHeaders });
  }

  return { start, callback };
}
