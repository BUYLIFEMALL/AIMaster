// 시작 소유권(ENGINE-STARTUP-OWNERSHIP-P1, 2026-11-25, Master msg_f81a903b4f98, 설계 PLAN_20261125_ENGINE_MODEL_ROOT.md 15절).
// 고정 루프백 연결 문(127.0.0.1:47821)을 실제로 잡았다는 것(listening)이 확인된 프로세스만 데이터 폴더를 쓴다.
// - claim(): listen 결과를 기다린다. 오류 이벤트(EADDRINUSE·EACCES 등)·listen 동기 예외면 거절(그 전에는 아무것도 쓰지 않음).
// - 초기화 동안에는 준비 응답만: GET /status(이름·버전·지금 상태)·OPTIONS. 그 밖 요청은 503(연결·쓰기·프로세스 제어 0).
// - activate(handler): 초기화가 끝난 정상 핸들러(게이트웨이)로 바꾼다. release(): 연결 문을 닫아 소유권을 놓는다.
// - createInitGuard: 초기화 중 처리 안 된 오류(최상위 await 실패 포함)가 나면 안내 → 소유권 해제 → 종료 코드 1.
import http from "node:http";
import { corsHeaders, isAllowedOrigin } from "./security.mjs";

export const STARTING_MESSAGE = "엔진을 준비하는 중입니다. 잠시 뒤 다시 시도해 주세요.";

/**
 * @param {{ port: number, host?: string, name?: string, version: string, getState: () => object, scopedOrigins?: string[],
 *           createServer?: (listener: Function) => import("node:http").Server }} opts
 */
export function createStartupOwner({ port, host = "127.0.0.1", name = "AI 무료음악 자동화 엔진", version, getState, scopedOrigins = [], createServer = http.createServer } = {}) {
  let handler = null;
  let claimed = false;
  let claiming = false;
  const json = (res, status, body, origin) => {
    res.writeHead(status, { "Content-Type": "application/json; charset=utf-8", ...corsHeaders(origin, scopedOrigins) });
    res.end(JSON.stringify(body));
  };
  /** 초기화 전 응답 — 게이트웨이와 같은 출처 확인·CORS, 상태 확인만 */
  const preInit = (req, res) => {
    const origin = req.headers?.origin;
    if (origin && !isAllowedOrigin(origin, scopedOrigins)) return json(res, 403, { error: "허용되지 않은 사이트입니다." });
    if (req.method === "OPTIONS") {
      res.writeHead(204, corsHeaders(origin, scopedOrigins));
      return res.end();
    }
    const url = new URL(req.url ?? "/", "http://127.0.0.1");
    if (req.method === "GET" && url.pathname === "/status") {
      let state = {};
      try {
        state = getState() ?? {};
      } catch {}
      return json(res, 200, { name, version, ...state, ready: false }, origin);
    }
    return json(res, 503, { error: STARTING_MESSAGE }, origin);
  };
  const server = createServer((req, res) => (handler ? handler(req, res) : preInit(req, res)));

  return {
    server,
    get claimed() {
      return claimed;
    },
    get active() {
      return !!handler;
    },
    /** 연결 문을 잡는다 — listening이면 resolve, 오류 이벤트·동기 예외면 reject(한 번만 호출) */
    claim() {
      if (claiming || claimed) return Promise.reject(new Error("이미 연결 문을 잡는 중입니다."));
      claiming = true;
      return new Promise((resolve, reject) => {
        const done = (fn, v) => {
          server.removeListener("error", onError);
          server.removeListener("listening", onListening);
          claiming = false;
          fn(v);
        };
        const onError = (err) => done(reject, err);
        const onListening = () => {
          claimed = true;
          done(resolve);
        };
        server.once("error", onError);
        server.once("listening", onListening);
        try {
          server.listen(port, host);
        } catch (err) {
          done(reject, err);
        }
      });
    },
    /** 초기화가 끝난 정상 핸들러로 바꾼다 — 연결 문을 잡은 뒤에만 */
    activate(h) {
      if (!claimed) throw new Error("연결 문을 잡기 전에는 핸들러를 켤 수 없습니다.");
      if (typeof h !== "function") throw new TypeError("핸들러가 올바르지 않습니다.");
      handler = h;
    },
    /** 소유권 해제 — 연결 문을 닫는다(이미 닫혔거나 잡지 못했으면 바로 끝) */
    release() {
      handler = null;
      if (!claimed) return Promise.resolve();
      claimed = false;
      return new Promise((resolve) => {
        try {
          server.closeAllConnections?.();
          server.close(() => resolve());
        } catch {
          resolve();
        }
      });
    },
  };
}

/** 연결 문을 잡지 못했을 때 안내(기존 0.8.8 문구 그대로) */
export function claimFailureLines(err, port) {
  if (err?.code === "EADDRINUSE") {
    return [
      `\n⚠ 엔진이 이미 켜져 있습니다(연결 문 ${port}번을 다른 엔진이 쓰는 중).`,
      "   예전 엔진 창을 닫고 다시 실행해 주세요. 창이 안 보이면 PowerShell에서:",
      `   netstat -ano | findstr ${port}   → 맨 끝 숫자(PID)를 확인한 뒤   taskkill /PID <숫자> /T /F`,
    ];
  }
  return [`⚠ 연결 문을 열지 못했습니다: ${err instanceof Error ? err.message : String(err)}`];
}

/**
 * 초기화 보호 — install() 뒤 처리 안 된 오류(최상위 await 실패는 uncaughtException으로 옴)가 나면
 * 안내 → 시동 정리(cleanup) → 소유권 해제 → exit(1). 초기화가 끝나면 uninstall().
 * @param {{ owner: { release: () => Promise<void> }, log: (s: string) => void, exit: (code: number) => void, proc?: NodeJS.EventEmitter, cleanup?: () => void }} opts
 */
export function createInitGuard({ owner, log, exit, proc = process, cleanup = () => {} }) {
  let fired = false;
  const onFail = (err) => {
    if (fired) return;
    fired = true;
    log(`⚠ 엔진을 준비하지 못했습니다: ${err instanceof Error ? err.message : String(err)}`);
    try {
      cleanup();
    } catch {}
    Promise.resolve()
      .then(() => owner.release())
      .catch(() => {})
      .finally(() => exit(1));
  };
  return {
    install() {
      proc.on("uncaughtException", onFail);
      proc.on("unhandledRejection", onFail);
    },
    uninstall() {
      proc.removeListener("uncaughtException", onFail);
      proc.removeListener("unhandledRejection", onFail);
    },
    get fired() {
      return fired;
    },
  };
}
