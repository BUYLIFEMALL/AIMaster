// AIMaster-MyPC-Engine(이전 표시명: AIMaster 내 PC 엔진) — 바깥 껍데기(2026-11-04, 플랜 docs/PLAN_20261104_ENGINE_INSTALLER.md · 2026-11-24 공용 표시명·음악/이미지 탭 FMS-20261124-COMMON-ENGINE-UI).
// 하는 일: 작업 표시줄 아이콘·상태 창, 한 번만 실행, PC 켤 때 자동 실행, 엔진(../engine/src/main.mjs)을 Electron 안의 Node로 띄우기,
// 꺼지면 다시 띄우기, 예전에 손으로 켠 엔진 정리, 새 버전 알림, 끌 때 엔진이 띄운 음악 엔진(ACE-Step·YuE2)까지 함께 끄기.
// 엔진 코드는 고치지 않고 그대로 담는다 — 기능은 engine/src에서 계속 추가한다.
const { app, BrowserWindow, Menu, Tray, ipcMain, nativeImage, shell } = require("electron");
const { spawn, spawnSync } = require("node:child_process");
const fs = require("node:fs");
const path = require("node:path");

const SITE = "https://free-music-studio.buylife.xyz";
// 엔진 0.8.6부터 격리 범위로 연결되는 그림 사이트(engine/src/security.mjs SCOPED_SITE_ORIGINS)
const IMAGE_SITE = "https://free-image-studio.buylife.xyz";
// 보이는 이름만 바꾼다. 앱 ID·패키지 name·실행 파일·프로토콜·설치/userData 폴더는 그대로 — 덮어쓰기 호환.
// build.productName도 표시명(실행 파일 설명·크롬 「여시겠습니까?」 확인 창의 앱 이름)으로만 쓰인다 — 설치 폴더·userData는 name,
// 실행 파일·제거 프로그램·맥 .app 파일 이름은 executableName, 앱 ID는 appId에서 나오므로 바뀌지 않는다(ENGINE-091-PROTOCOL-DIALOG-LABEL-PREFLIGHT).
const DISPLAY_NAME = "AIMaster-MyPC-Engine"; // 2026-11-25 주인님 결정(「이름이 너무 길다」 → 짧은 영문 표시명, 11-24 「AIMaster 내 PC 엔진」 대체). 표시 전용 — 식별자는 그대로
// 윈도우 자동 실행 등록(HKCU Run) 값 이름·인수 — 0.8.6까지 기본값으로 쓰인 그 값에 고정해 표시명과 분리(이름이 바뀌어 옛 등록이 남는 일 방지)
const AUTOSTART = { name: "electron.app.AI 무료음악 자동화 엔진", args: ["--hidden"] };
const LATEST_URL = `${SITE}/downloads/engine-latest.json`;
// 새 버전 받기 주소 — 공개 목록의 url은 같은 사이트 상대 경로(/downloads/…exe, 무료이미지도 이 모양만 받음)라 사이트 주소를 붙여
// 완성한다. 정식 HTTPS 사이트·/downloads/ 아래 .exe 하나만 허용하고, 그 밖은 null(2026-11-27 ENGINE-UPDATE-UI-WINDOWS:
// 상대 경로를 그대로 openExternal에 넘겨 아무것도 받지 못하던 결함)
const SITE_ORIGIN = new URL(SITE).origin;
function downloadUrl(raw) {
  if (typeof raw !== "string" || !raw) return null;
  let u;
  try {
    u = new URL(raw, SITE);
  } catch {
    return null;
  }
  if (u.protocol !== "https:" || u.origin !== SITE_ORIGIN || u.username || u.password || u.search || u.hash) return null;
  if (!/^\/downloads\/[A-Za-z0-9._-]+\.exe$/.test(u.pathname)) return null;
  return u.href;
}
const PORT = 47821;
const STATUS_URL = `http://127.0.0.1:${PORT}/status`;
const DATA_DIR = process.env.FMS_DATA_DIR || (process.platform === "win32"
  ? path.join(process.env.LOCALAPPDATA || path.join(require("node:os").homedir(), "AppData", "Local"), "FreeMusicEngine")
  : path.join(require("node:os").homedir(), "Library", "Application Support", "FreeMusicEngine"));
const ENGINE_DIR = app.isPackaged ? path.join(process.resourcesPath, "engine") : path.join(__dirname, "..", "engine");
const ICON = app.isPackaged ? path.join(process.resourcesPath, "icon.png") : path.join(__dirname, "build", "icon.png");
// Only the internal Windows x64 package sets this marker. A missing pin still selects verification.
const STARTUP_READ_VERIFICATION = app.isPackaged && process.platform === "win32" && process.arch === "x64" &&
  require("./package.json").fmsStartupReadVerification === true;

function startupReadArguments() {
  if (!STARTUP_READ_VERIFICATION) return [];
  let pin = "";
  try {
    const text = fs.readFileSync(path.join(__dirname, "startup-owner-pin.json"), "utf8");
    if (text.length <= 1024) pin = text;
  } catch {}
  return ["--fms-startup-read-verification", process.resourcesPath, pin];
}

// 한 번만 실행 — 두 번째로 켜면 켜진 창을 앞으로(사이트 [엔진 켜기]도 여기로 들어온다)
if (!app.requestSingleInstanceLock()) {
  app.quit();
  return;
}
// 사이트 [엔진 켜기] 주소·자동 실행은 설치한 프로그램만 등록한다(개발 모드로 켜면 개발용 electron.exe가 등록돼 꼬였음 — 2026-11-04)
if (app.isPackaged && !STARTUP_READ_VERIFICATION) app.setAsDefaultProtocolClient("freemusic-engine");

let tray = null;
let win = null;
let child = null;
let quitting = false;
let restarts = 0;
const shell_ = { pairCode: "", status: null, lines: [], running: false, message: "", latest: null };

const settingsFile = () => path.join(app.getPath("userData"), "desktop-settings.json");
function readSettings() {
  try {
    return JSON.parse(fs.readFileSync(settingsFile(), "utf8"));
  } catch {
    return {};
  }
}
function writeSettings(s) {
  fs.mkdirSync(path.dirname(settingsFile()), { recursive: true });
  fs.writeFileSync(settingsFile(), JSON.stringify(s, null, 2));
}
// 켜짐 판정과 켜기/끄기를 같은 등록(이름·인수)에 묶는다 — 윈도우는 그 이름의 등록이 있고 시작 프로그램에서 꺼져 있지 않을 때만 켜짐
function autoStart() {
  const s = app.getLoginItemSettings({ args: AUTOSTART.args });
  if (process.platform !== "win32") return s.openAtLogin;
  const item = (s.launchItems ?? []).find((i) => i.name === AUTOSTART.name);
  return item ? item.enabled !== false : s.openAtLogin;
}
function setAutoStart(on) {
  if (!app.isPackaged || STARTUP_READ_VERIFICATION) return;
  app.setLoginItemSettings({ openAtLogin: on, args: AUTOSTART.args, ...(process.platform === "win32" ? { name: AUTOSTART.name } : {}) });
}

function push(state) {
  // 끌 때 창이 먼저 사라진 뒤 엔진 종료 기록이 오면 파괴된 창에 보내 예외가 났다(맥 「Object has been destroyed」, 2026-11-27)
  if (win && !win.isDestroyed()) win.webContents.send("state", { ...shell_, autoStart: autoStart(), version: app.getVersion(), platform: process.platform, ...state });
  updateTray();
}

function addLines(text) {
  for (const line of String(text).split(/\r?\n/)) {
    if (!line.trim()) continue;
    shell_.lines.push(line);
    const code = /연결 코드:\s*(\d{6})/.exec(line);
    if (code) shell_.pairCode = code[1];
  }
  if (shell_.lines.length > 300) shell_.lines.splice(0, shell_.lines.length - 300);
  push();
}

async function getStatus() {
  try {
    const r = await fetch(STATUS_URL, { signal: AbortSignal.timeout(1500) });
    const status = r.ok ? await r.json() : null;
    if (STARTUP_READ_VERIFICATION && (status?.startupReadVerification !== true || status.ready !== false)) return null;
    return status;
  } catch {
    return null;
  }
}

/**
 * 손으로 켠 예전 엔진(PowerShell `node src/main.mjs`)을 찾아 끈다 — 우리 자식은 빼고.
 * 회원 PC의 다른 Node 프로그램을 끄지 않도록: node.exe + 명령이 src/main.mjs로 끝남 + 그 실행 폴더에 엔진 파일(src/acestep.mjs)이 있을 때만.
 */
function killManualEngines() {
  if (process.platform !== "win32") return [];
  const ps =
    "Get-CimInstance Win32_Process -Filter \"Name='node.exe'\" | " +
    `Where-Object { $_.ProcessId -ne ${child?.pid ?? 0} -and $_.CommandLine -match 'src[\\\\/]main\\.mjs"?\\s*$' } | ` +
    "ForEach-Object { [pscustomobject]@{ pid = $_.ProcessId; cmd = $_.CommandLine } } | ConvertTo-Json -Compress";
  const r = spawnSync("powershell.exe", ["-NoProfile", "-Command", ps], { encoding: "utf8", windowsHide: true });
  let list = [];
  try {
    const j = JSON.parse(String(r.stdout || "").trim() || "[]");
    list = Array.isArray(j) ? j : [j];
  } catch {}
  const killed = [];
  for (const { pid, cmd } of list) {
    // 명령에 폴더가 적혀 있으면 그 폴더, 아니면(상대 경로 실행) 확인할 길이 없어 연결 문 주인인지로 판단 — 연결 문을 쓰는 node만 남아 있음
    const m = /"?([^"]*?)[\\/]src[\\/]main\.mjs/.exec(cmd || "");
    if (m && m[1] && !fs.existsSync(path.join(m[1], "src", "acestep.mjs"))) continue;
    spawnSync("taskkill", ["/PID", String(pid), "/T", "/F"], { windowsHide: true });
    killed.push(pid);
  }
  return killed;
}

function killTree(c) {
  if (!c || c.exitCode != null) return;
  if (process.platform === "win32") spawnSync("taskkill", ["/PID", String(c.pid), "/T", "/F"], { windowsHide: true });
  else c.kill("SIGTERM");
}

async function startEngine() {
  if (child && child.exitCode == null) return;
  if (STARTUP_READ_VERIFICATION && path.basename(process.execPath).toLowerCase() !== "freemusicengine.exe") {
    shell_.message = "검수용 엔진 실행 파일을 확인할 수 없습니다.";
    push();
    return;
  }
  // 이미 다른 엔진이 연결 문을 쓰고 있으면(예전에 PowerShell로 켠 엔진) 끄고 우리가 띄운다
  if (!STARTUP_READ_VERIFICATION && await getStatus()) {
    const pids = killManualEngines();
    shell_.message = pids.length ? `예전에 켜 둔 엔진을 끄고 새로 켰습니다(PID ${pids.join(", ")}).` : "";
    await new Promise((r) => setTimeout(r, 2500));
  }
  shell_.pairCode = "";
  child = spawn(process.execPath, [path.join(ENGINE_DIR, "src", "main.mjs"), ...startupReadArguments()], {
    cwd: ENGINE_DIR,
    windowsHide: true,
    env: { ...process.env, ELECTRON_RUN_AS_NODE: "1", FMS_DESKTOP: app.getVersion() },
    stdio: ["ignore", "pipe", "pipe"],
  });
  shell_.running = true;
  child.stdout.on("data", addLines);
  child.stderr.on("data", addLines);
  child.on("exit", (code) => {
    shell_.running = false;
    addLines(`— 엔진이 꺼졌습니다(코드 ${code})`);
    if (quitting || STARTUP_READ_VERIFICATION) return;
    // 갑자기 꺼지면 잠시 뒤 다시 켠다(계속 꺼지면 3번에서 멈추고 창에 알림)
    if (restarts < 3) {
      restarts += 1;
      setTimeout(startEngine, 5000);
    } else {
      shell_.message = "엔진이 계속 꺼집니다. [기록 보기]의 마지막 줄을 확인하거나 [엔진 다시 켜기]를 눌러 주세요.";
      push();
    }
  });
  push();
}

async function restartEngine() {
  restarts = 0;
  killTree(child);
  await new Promise((r) => setTimeout(r, 1500));
  await startEngine();
}

// 상태 읽기 — 2초마다(창·아이콘 표시)
setInterval(async () => {
  const s = await getStatus();
  shell_.status = s;
  if (s?.ready) restarts = 0;
  push();
}, 2000);

/** 새 버전 확인 — 사이트의 engine-latest.json(없으면 조용히 넘어감) */
const newer = (a, b) => {
  const pa = String(a).split(".").map(Number), pb = String(b).split(".").map(Number);
  for (let i = 0; i < 3; i++) if ((pa[i] || 0) !== (pb[i] || 0)) return (pa[i] || 0) > (pb[i] || 0);
  return false;
};
async function checkLatest() {
  try {
    const r = await fetch(LATEST_URL, { signal: AbortSignal.timeout(8000), cache: "no-store" });
    const j = r.ok ? await r.json() : null;
    shell_.latest = j && typeof j.version === "string" && newer(j.version, app.getVersion()) ? j : null;
    push();
  } catch {}
}

function statusText() {
  const s = shell_.status;
  if (!shell_.running) return "꺼짐";
  if (!s) return "켜는 중";
  return s.ready ? "준비됨" : s.stage || "준비 중";
}

function updateTray() {
  if (!tray) return;
  tray.setToolTip(`${DISPLAY_NAME} · ${statusText()}`);
  tray.setContextMenu(
    Menu.buildFromTemplate([
      { label: `상태: ${statusText()}`, enabled: false },
      { label: "상태 창 열기", click: showWindow },
      { label: "음악 사이트 열기", click: () => shell.openExternal(SITE) },
      { label: "이미지 사이트 열기", click: () => shell.openExternal(IMAGE_SITE) },
      { label: "노래 저장 폴더 열기", click: () => openLibrary() },
      { type: "separator" },
      { label: "PC 켤 때 자동 실행", type: "checkbox", checked: autoStart(), click: (i) => (setAutoStart(i.checked), push()) },
      { label: "엔진 다시 켜기", click: restartEngine },
      { type: "separator" },
      { label: "끄기", click: quitAll },
    ])
  );
}

function openLibrary() {
  const dir = shell_.status?.libraryDir;
  shell.openPath(dir && fs.existsSync(dir) ? dir : DATA_DIR);
}

function showWindow() {
  if (!win) {
    win = new BrowserWindow({
      width: 460,
      height: 820,
      resizable: true,
      title: DISPLAY_NAME,
      icon: ICON,
      backgroundColor: "#070b14",
      autoHideMenuBar: true,
      webPreferences: { preload: path.join(__dirname, "preload.cjs"), contextIsolation: true, nodeIntegration: false },
    });
    win.loadFile(path.join(__dirname, "status.html"));
    win.webContents.on("did-finish-load", () => {
      push();
      if (STARTUP_READ_VERIFICATION) return;
      // 개발 확인용: FMS_DESKTOP_SNAPSHOT=<파일.png>이면 8초 뒤 창 화면을 저장한다(화면 캡처가 막힌 환경에서 모양 확인)
      const snap = process.env.FMS_DESKTOP_SNAPSHOT;
      if (snap) setTimeout(() => win && !win.isDestroyed() && win.webContents.capturePage().then((img) => fs.writeFileSync(snap, img.toPNG()), () => {}), 8000);
    });
    // X는 숨기기만 — 완전히 끄려면 [끄기]
    win.on("close", (e) => {
      if (!quitting) {
        e.preventDefault();
        win.hide();
      }
    });
    // 창이 실제로 사라지면 참조를 비운다(다음 showWindow가 새 창을 만들고, push는 보내지 않는다)
    win.on("closed", () => {
      win = null;
    });
  }
  win.show();
  win.focus();
}

function quitAll() {
  quitting = true;
  killTree(child);
  app.quit();
}

/** 새 버전 받기 — 주소가 올바르지 않거나 열지 못하면 상태 창에 알리고 false */
async function openDownload() {
  const fail = (why) => {
    shell_.message = `새 버전 설치 파일을 열지 못했습니다(${why}). 음악 사이트의 「내 PC 엔진」 화면에서 [설치 파일 받기]로 받아 주세요.`;
    push();
    return false;
  };
  if (!shell_.latest) return fail("새 버전 정보 없음");
  const url = downloadUrl(shell_.latest.url);
  if (!url) return fail("받기 주소가 올바르지 않음");
  try {
    await shell.openExternal(url);
  } catch {
    return fail("브라우저를 열지 못함");
  }
  return true;
}

ipcMain.handle("action", async (_e, name, value) => {
  if (name === "site") return shell.openExternal(SITE);
  if (name === "engine-page") return shell.openExternal(`${SITE}/engine`);
  // 운영 v1.01부터 있는 연결 시작 화면(/start) — /engine은 아직 다음 버전 후보라, 설치판이 웹보다 먼저 나가도 열리는 주소로
  if (name === "image-engine-page") return shell.openExternal(`${IMAGE_SITE}/start`);
  if (name === "library") return openLibrary();
  if (name === "logs") return shell.openPath(DATA_DIR);
  if (name === "restart") return restartEngine();
  if (name === "autostart") return (setAutoStart(!!value), push());
  if (name === "download") return openDownload();
  if (name === "quit") return quitAll();
});

app.on("second-instance", () => showWindow());
// macOS는 사이트의 freemusic-engine:// 실행 요청을 open-url로 전달한다.
app.on("open-url", (event) => { event.preventDefault(); void app.whenReady().then(showWindow); });
app.on("before-quit", () => {
  quitting = true;
  killTree(child);
});
app.on("window-all-closed", (e) => e.preventDefault()); // 창을 닫아도 작업 표시줄에 남는다

app.whenReady().then(async () => {
  // 처음 설치한 뒤 한 번: 자동 실행 켜기(회원이 끄면 그대로 둔다)
  const st = STARTUP_READ_VERIFICATION ? {} : readSettings();
  if (!STARTUP_READ_VERIFICATION && !st.autoStartInitialized) {
    setAutoStart(true);
    writeSettings({ ...st, autoStartInitialized: true });
  }
  tray = new Tray(nativeImage.createFromPath(ICON).resize({ width: 16, height: 16 }));
  tray.on("click", showWindow);
  updateTray();
  if (STARTUP_READ_VERIFICATION) {
    if (!process.argv.includes("--hidden")) showWindow();
    await startEngine();
    return;
  }
  // 이미 사이트와 연결된 PC에서 새 버전으로 바꾼 직후(설치 프로그램이 켬)에는 창 대신 알림만(2026-11-04 주인님 「이게 뜨네 필요한건가」)
  const paired = (() => {
    try {
      return (JSON.parse(fs.readFileSync(path.join(DATA_DIR, "paired.json"), "utf8")).tokens ?? []).length > 0;
    } catch {
      return false;
    }
  })();
  // 버전 기록이 없는데 연결돼 있으면 0.4.x 이하에서 바꾼 것(그때는 버전을 남기지 않았음)
  const updated = !st.lastVersion || st.lastVersion !== app.getVersion();
  writeSettings({ ...readSettings(), lastVersion: app.getVersion() });
  if (process.argv.includes("--hidden")) {
    // PC 켤 때 자동 실행 — 조용히
  } else if (paired && updated) {
    tray.displayBalloon?.({ iconType: "info", title: DISPLAY_NAME, content: `엔진 ${app.getVersion()}(으)로 바뀌었습니다. 사이트와 연결은 그대로입니다. 작업 표시줄 🎵 아이콘을 누르면 상태 창이 열립니다.` });
  } else showWindow();
  await startEngine();
  checkLatest();
  setInterval(checkLatest, 6 * 60 * 60 * 1000);
});
