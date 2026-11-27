// MOV-ONESTOP-V162-OFFLINE-RENDER-PACKET — 고정 후보(앱 트리 68b7ed7d)의 exportMp4를 직접 부르는 오프라인 하네스
// 화면(RenderView)·/api/usage·업로드·로그인은 쓰지 않는다. 입력은 HTML 안에 넣은 data 주소(tone.wav·bg.png)뿐이다.
import { exportMp4 } from "@/lib/render/export";
import type { ShortsScript, Bg } from "@/lib/script";
import type { LoudnessReport } from "@/lib/audio/loudness";

declare const __INPUTS__: { wav: string; png: string; tree: string };

const logEl = () => document.getElementById("log") as HTMLPreElement;
const log = (m: string) => { logEl().textContent += m + "\n"; };

// 외부 요청 감시: blob:·data: 말고 다른 주소를 부르면 기록하고 거절한다(CSP와 이중 장치)
const blocked: string[] = [];
const realFetch = window.fetch.bind(window);
window.fetch = ((input: RequestInfo | URL, init?: RequestInit) => {
  const url = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
  if (!/^(blob:|data:)/.test(url)) { blocked.push(url); log(`외부 요청 차단: ${url}`); return Promise.reject(new TypeError(`blocked ${url}`)); }
  return realFetch(input, init);
}) as typeof fetch;

const dataToBlob = async (d: string) => (await realFetch(d)).blob();
const sha256 = async (b: Blob) => Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256", await b.arrayBuffer()))).map((x) => x.toString(16).padStart(2, "0")).join("");

const VOICE_PATH = "local/tone.wav", DUR = 2.0;
const BG: Bg = { type: "image", source: "ai", src: "local/bg.png", path: "local/bg.png" };

function makeScript(on: boolean): ShortsScript {
  const v = (text: string) => ({ path: VOICE_PATH, dur: DUR, text });
  const n = ["오프라인 음량 검수 인트로", "첫 번째 장면", "두 번째 장면", "세 번째 장면", "오프라인 음량 검수 마무리"];
  return {
    topic: "오프라인 음량 검수", category: "생활 꿀팁", tone: "friendly", format: "tips",
    intro: { eyebrow: "검수", title: "음량 검수", narration: n[0], voice: v(n[0]) },
    cards: [1, 2, 3].map((i) => ({ title: `장면 ${i}`, desc: "합성 톤", narration: n[i], voice: v(n[i]) })),
    outro: { title: "끝", subtitle: "합성 입력", cta: ["검수"], narration: n[4], voice: v(n[4]) },
    hashtags: [], source: "manual",
    backdrop: { mode: "global", global: BG, dim: 0.3, style: "photo", character: "" },
    audio: { sfx: { on: false, volume: 0.5 }, loudness: { on, target: -14 } },
  } as ShortsScript;
}

async function runOne(label: "off" | "on", wavUrl: string, img: ImageBitmap) {
  const t0 = performance.now();
  let report: LoudnessReport | null | "not-called" = "not-called";
  const ac = new AbortController();
  const blob = await exportMp4({
    script: makeScript(label === "on"),
    media: () => img as unknown as CanvasImageSource,
    audioUrls: { [VOICE_PATH]: wavUrl },
    signal: ac.signal,
    onProgress: (p) => { (document.getElementById("pct") as HTMLElement).textContent = `${label}: ${p.pct}% ${p.status ?? ""}`; },
    onLoudness: (r) => { report = r; },
  });
  const hash = await sha256(blob);
  const name = `onestop-v162-loudness-${label}.mp4`;
  const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = name; a.textContent = `${name} 내려받기`;
  document.getElementById("links")!.append(a, document.createElement("br"));
  const v = document.createElement("video"); v.src = a.href; v.controls = true; v.width = 180;
  document.getElementById("links")!.append(v, document.createElement("br"));
  return { label, name, bytes: blob.size, type: blob.type, sha256: hash, ms: Math.round(performance.now() - t0), report };
}

async function main() {
  const btn = document.getElementById("run") as HTMLButtonElement; btn.disabled = true;
  try {
    log(`후보 앱 트리: ${__INPUTS__.tree}`);
    log(`보안 출처(secure context): ${window.isSecureContext} · VideoEncoder: ${typeof (window as never as { VideoEncoder?: unknown }).VideoEncoder} · AudioEncoder: ${typeof (window as never as { AudioEncoder?: unknown }).AudioEncoder}`);
    const wavUrl = URL.createObjectURL(await dataToBlob(__INPUTS__.wav));
    const img = await createImageBitmap(await dataToBlob(__INPUTS__.png));
    const results = [];
    for (const label of ["off", "on"] as const) { log(`${label} 만드는 중…`); results.push(await runOne(label, wavUrl, img)); log(`${label} 완료`); }
    const summary = { task: "MOV-ONESTOP-V162-OFFLINE-RENDER", tree: __INPUTS__.tree, userAgent: navigator.userAgent, blockedRequests: blocked, results };
    log("=== 결과 JSON (그대로 복사해 보고) ===\n" + JSON.stringify(summary, null, 2));
  } catch (e) {
    log(`실패: ${e instanceof Error ? `${e.name}: ${e.message}` : String(e)} · 차단 요청 ${blocked.length}건`);
  }
}

(document.getElementById("run") as HTMLButtonElement).addEventListener("click", () => { void main(); });
