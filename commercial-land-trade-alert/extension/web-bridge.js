// 웹 화면과 확장 사이의 좁은 다리. 우리 사이트 화면만 쓸 수 있고 연결 코드를 밖으로 내주지 않는다. 매물은 같은 계정의 결과 화면에만 건네고 서버로 보내지 않는다.
(() => {
  if (location.origin !== "https://commercial-land-trade-alert.buylife.xyz") return;
  window.addEventListener("message", async (event) => {
    if (event.source !== window || event.origin !== location.origin) return;
    const m = event.data;
    if (m?.source !== "clta-app" || typeof m.requestId !== "string") return;
    if (m.type !== "ping" && m.type !== "connect" && m.type !== "lastResult" && m.type !== "aiSummary" && m.type !== "aiChoice" && m.type !== "stats" && m.type !== "locateDong") return;
    let result;
    if (m.type === "ping") {
      const { extToken, connectedEmail } = await chrome.storage.local.get(["extToken", "connectedEmail"]).catch(() => ({}));
      // 오늘 사용량은 숫자만, 확장 연결 계정과 지금 로그인 계정이 같을 때만(lastResult와 같은 대조).
      // 다르거나 화면이 계정을 안 보냈으면 usageAccount "mismatch", 못 받으면 null — 화면은 어느 쪽도 0으로 그리지 않는다.
      let usage = null;
      const same = !!connectedEmail && String(m.email || "").toLowerCase() === String(connectedEmail).toLowerCase();
      if (extToken && same) {
        try {
          const u = await chrome.runtime.sendMessage({ type: "usage" });
          if (u && Number.isInteger(u.pagesToday) && Number.isInteger(u.maxPages) && typeof u.limitToday === "boolean") usage = { pagesToday: u.pagesToday, maxPages: u.maxPages, limitToday: u.limitToday };
        } catch { usage = null; }
      }
      result = { ok: true, version: chrome.runtime.getManifest().version_name || "", connected: !!extToken, email: connectedEmail || null, usage, usageAccount: same ? "same" : "mismatch" };
    } else if (m.type === "lastResult") {
      // 확장 연결 계정과 지금 로그인 계정이 같을 때만, 같은 화면에만 돌려준다. 서버로 가지 않는다.
      const { connectedEmail, lastResult } = await chrome.storage.local.get(["connectedEmail", "lastResult"]).catch(() => ({}));
      const same = connectedEmail && String(m.email || "").toLowerCase() === String(connectedEmail).toLowerCase();
      result = same ? { ok: true, lastResult: lastResult || null } : { ok: false };
    } else if (m.type === "locateDong") {
      const { connectedEmail } = await chrome.storage.local.get("connectedEmail").catch(() => ({}));
      const same = connectedEmail && String(m.email || "").toLowerCase() === String(connectedEmail).toLowerCase();
      try { result = same ? await chrome.runtime.sendMessage({ type: "locateDong", cortarNo: String(m.cortarNo || "") }) : { ok: false, error: "확장을 연결한 계정으로 로그인해 주세요." }; }
      catch { result = { ok: false, error: "확장을 새로고침하고 이 화면도 새로고침해 주세요." }; }
    } else if (m.type === "stats") {
      const { connectedEmail } = await chrome.storage.local.get("connectedEmail").catch(() => ({}));
      const same = connectedEmail && String(m.email || "").toLowerCase() === String(connectedEmail).toLowerCase();
      try { result = same ? await chrome.runtime.sendMessage({ type: "stats" }) : { ok: false }; }
      catch { result = { ok: false }; }
    } else if (m.type === "aiChoice") {
      const { connectedEmail } = await chrome.storage.local.get("connectedEmail").catch(() => ({}));
      const same = connectedEmail && String(m.email || "").toLowerCase() === String(connectedEmail).toLowerCase();
      try { result = same ? await chrome.runtime.sendMessage({ type: "aiChoice", set: m.set || null }) : { ok: false, error: "확장을 연결한 계정으로 로그인해 주세요." }; }
      catch { result = { ok: false, error: "확장을 새로고침하고 이 화면도 새로고침해 주세요." }; }
    } else if (m.type === "aiSummary") {
      // 화면은 내용을 넘기지 못하고 요청만 한다. 보낼 자료는 확장이 자기 기록에서 만든다.
      const { connectedEmail } = await chrome.storage.local.get("connectedEmail").catch(() => ({}));
      const same = connectedEmail && String(m.email || "").toLowerCase() === String(connectedEmail).toLowerCase();
      try { result = same ? await chrome.runtime.sendMessage({ type: "aiSummary", provider: m.provider }) : { ok: false, error: "확장을 연결한 계정으로 로그인해 주세요." }; }
      catch { result = { ok: false, error: "확장을 새로고침하고 이 화면도 새로고침해 주세요." }; }
    } else {
      try { result = await chrome.runtime.sendMessage({ type: "connect", token: String(m.token || "") }); }
      catch { result = { ok: false, error: "확장을 새로고침하고 이 화면도 새로고침해 주세요." }; }
    }
    window.postMessage({ source: "clta-extension", requestId: m.requestId, result }, location.origin);
  });
})();
