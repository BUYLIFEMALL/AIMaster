#!/usr/bin/env node
// AI 무료음악 자동화 엔진 0.1 — 실행: `node src/main.mjs`
// 순서: 연결 문 열기(상태 「설치 중」) → ACE-Step 설치 확인 → 내부 서버 실행 → 「준비됨」.
// 시험용: FMS_ACESTEP_DIR(이미 설치된 ACE-Step 폴더) + FMS_PYTHON(그 폴더의 파이썬)이 있으면 설치를 건너뛰고 그 파이썬으로 띄운다.
import { spawn, spawnSync } from "node:child_process";
import { createWriteStream } from "node:fs";
import { mkdir, readFile, rename, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { existsSync } from "node:fs";
import { readdir } from "node:fs/promises";
import { checkTarget, freeBytes, listItems, moveHeavy, removeBestEffort, removeHeavy, sizeOf, SKIP_DIRS, HEAVY_ENTRIES } from "./storage.mjs";
import { ensureInstalled, hasUv, killStaleAcestep, uvCacheDir, missingModelGb, progressText, watchGrowth, pickFreePort as pickAcestepPort, PYTHON_UTF8_ENV, hasFfmpeg, hasNvidia, launch, nvidiaVramGb, profileEnv, waitHealthy } from "./acestep.mjs";
import { checkItems, chooseDevice, qualityOptions, qualityProfile } from "./device.mjs";
import { inspectSystem, listInstalledModels } from "./system.mjs";
import { createGateway, GATEWAY_PORT } from "./gateway.mjs";
import { createLibrary } from "./library.mjs";
import { createQueue, sharedTurn } from "./queue.mjs";
import { createRunner } from "./runner.mjs";
import { masterFile } from "./mastering.mjs";
import { FADE_SECONDS, smoothEnding } from "./ending.mjs";
import { createVideoStudio } from "./video.mjs";
import { createStems, stemDevice } from "./stems.mjs";
import { createImageArt, defaultImageDir, isScopedArtJob, settleImageDir } from "./imageArt.mjs";
import { createLyricAligner } from "./lyricAlign.mjs";
import { createScopedTokens, newToken, publicImageSystem, SCOPED_SITE_ORIGINS } from "./security.mjs";
import { claimFailureLines, createInitGuard, createStartupOwner } from "./startup.mjs";
import { bootSettings, createEngineSettings, SETTINGS_HOLD_MESSAGE } from "./engineSettings.mjs";
import { BOOT_HOLD_MESSAGE, BOOT_HOLD_STAGE, runBootRecovery } from "./bootRecovery.mjs";
import { createStartupOwnerReadAdapter } from "./startupOwnerReadAdapter.mjs";
import { resolveStartupProductRead, selectStartupProductRead } from "./startupProductRead.mjs";
import { readStartupBoundary } from "./startupReadBoundary.mjs";
import { createModelRootView, moveJournalSummary } from "./modelRootView.mjs";
import { createMoveJournal } from "./persist.mjs";
import { lstat as fsLstat, realpath as fsRealpath } from "node:fs/promises";
import { ensureTools, useTools } from "./tools.mjs";
import { runYue2, yue2Installed, yue2MissingBytes, yue2Paths, yue2Support, YUE2_LICENSE } from "./yue2.mjs";
import { pyCatalog, pyEngine, pyErrorCause, pyInstalled, pyMissingGb, pyPaths, pySupport, removePyEngine, runPyEngine } from "./pyengines.mjs";

const VERSION = "0.9.2"; // 0.9.2: 그림 계열 확장 — SDXL-Lightning·RealVisXL·Animagine 데이터(?families=all), 계열 라이선스·설명 칸 길이 제한, 새 그림 사이트 설치된 판만(installedOnly), 0.9.1 혼합 기존 대기열 음악 회귀 시험, 「켜기」 확인 창 이름 AIMaster-MyPC-Engine(exe 설명·설치 때 그 exe의 윈도우 이름 기억 두 값만 지움) — 음악 경로 변경 0(f642f448f·e6fe2c3f2). 0.9.1: 새 그림 사이트 GET /image-models에 실제 그림 모델 폴더 folderShown(사용자 프로필 한 칸 「…」 가림, 원본 dir 비노출, 옮기는 중·보기 busy/hold/예외·경로 확인 실패면 생략) — 기존 이미지 자동화·음악 응답 그대로(무료이미지 term_8a05745c 패치 5f7de370 + 회귀 2, a7fbdf34d). 0.9.0: 새 그림 사이트 범위 — POST /queue 응답 queued·저장 실패 stage:save, GET /queue/by-request(정리·삭제 기록 200개), POST /pair/revoke(자기 토큰만), POST /queue/pause·resume(대기 작업만, 다시 켜도 유지, 접수 순서대로), 기능 queue-queued-flag·queue-by-request·pair-revoke·queue-pause(56f50ebdb), 저장 확정 전 작업·멈춤이 다른 저장에 섞이지 않음(98be94133·046dde857·4296698d6·18dac3b34), 작업 실행 중 저장 실패에도 엔진이 꺼지지 않고 결과를 다시 만들지 않음(시작 실패는 대기로·완료 실패는 저장만 재시도, ef318e0e0·03a1b6679), 상태 창 받기 주소·닫힌 창 오류·버전 문구(3980ed71f). 0.8.9: 모델 루트 읽기 기반 — 그림 모델 목록에 확인된 루트 표시 칸(읽기 전용), 루트 작업 기록이 진행·불명이면 폴더 설정 바꾸기를 409로 잠금, 켤 때 작업 기록 확인. 모델 루트 옮기기·소유 보조 실행 파일은 이번 판에서 꺼 둠(실행기 미주입 → 옮기기 주소 404, 기능 표시 없음). 0.8.8: 회원에게 보이는 이름을 「AIMaster-MyPC-Engine」으로(트레이·상태 창·설치 창·바로가기·제거 목록, 식별자는 그대로, 8cb4add04), 900자 넘는 그림 설명을 마침표·쉼표·띄어쓰기 경계에서 자름(쉼표 없는 긴 글이 한 단어만 남아 실패하던 것, 7a771bf99). 0.8.7: 격리 그림 사이트에 허용 목록 필드만 주는 GET /image-system·/image-models(PR-C 92651cfa2·f139839ba), 설치판 표시명 「AI 무료음악·이미지 공용 엔진」·상태 창 음악/이미지 탭(ce3ca535a·f34355e20). 0.8.6: free-image-studio.buylife.xyz를 격리된 그림 자동화 출처로 허용(PR-B). 0.8.5: 끝 자동 줄이기 곡선을 사인파 반쪽 모양(hsin)으로 — 직선보다 끝 0.5초가 더 고르게 작아짐(388b00b23). 0.8.4: 곡 끝 처리 고침 — 끝 이어 만들기·끝 자동 줄이기에 「ffmpeg가 있는가」 참·거짓 값 대신 실행 파일 이름을 넘김(0.8.3은 이어 만들기 「The "file" argument must be of type string」 오류, 끝 줄이기는 조용히 건너뜀, Admin PC 실물 시험), 호출부 시험 추가. 0.8.3: 곡 끝 처리 — 새로 만든 곡의 끝 0.5초가 아직 크게 울리면(길이 상한에 닿아 끊김) 끝 3초를 서서히 줄여 저장, 끝 이어 만들기(대기열 종류 extend → 원곡 뒤 빈 소리 + ACE-Step 부분 수정으로 30·60·90초 이어 그림, 기능 "extend"). 0.8.2: 마스터링 소리 색깔 — AI 마스터링 스튜디오의 3밴드 EQ·아날로그 포화·압축·스테레오 폭을 ffmpeg로 옮겨 정밀 음량 맞추기 앞에 넣음, 목표 음량 -16·-18 LUFS 추가, 기능 "master-tone". 0.8.1: 이미지 자동화(ai-image-studio.buylife.xyz)도 연결해 내 PC 그림을 그림 — 그 사이트는 그림 주소만(판 목록·기본 판·그림 작업·그린 그림·취소/지우기), 연결 코드는 사이트마다 따로(D-3). 0.8.0: YuE2 커버 — 가져온 음악 커버에서 YuE2를 고르면 원곡 멜로디를 SheetSage2로 받아 적어(ABC) 그 멜로디로 새 스타일·가사를 부름(비상업, 처음 커버 때 받아 적기 모델 약 1GB), 실행 도구 YuE2-Studio v3.4.0 → v3.8.5(판 기록 .version, CUDA 라이브러리는 다시 받지 않음, 결과 세 번째 조각 무시), 기능 "yue2cover"(B-5). 0.7.9: 내 PC 그림 — 새 메모리 부족 문장(cannot make enough memory available·allocated capacity check)도 알아보고 필요한 양·남은 양 안내, 메모리 부족이면 받아 둔 한 단계 작은 판으로 한 번 다시 그림, 처음 고를 판에서 「메모리 빠듯」 판을 뒤로(마스터PC Z-Image BF16 실패, C-21). 0.7.8: 내 PC 그림 — 그림 엔진 출력 전부를 image-log.txt에(실패 안내가 가리키던 파일이 비어 있던 것), 그래픽 메모리 부족이면 한국어로 이유·작은 판 안내, 권장보다 메모리가 작은 판은 「메모리 빠듯」 경고(마스터PC 16GB · Z-Image BF16 실패). 0.7.7: 그림 모델 폴더 옮기기 — 같은 파일시스템의 빈 목적지는 이름 바꾸기(복사 없음, 맥미니 09ff772c1), 이름 바꾸기가 실패하면(EXDEV·윈도우 EPERM 등) 복사로. 0.7.6: ACE-Step을 켤 때 uv run --no-sync(켤 때마다 패키지를 다시 맞추다 GitHub 504로 꺼지던 것), 음악 엔진(ACE-Step)이 켜지는 중에 꺼지면 3분을 채우지 않고 바로 알리고, 마지막 파이썬 오류 줄을 이유로 붙임(마스터PC 「멈췄습니다(코드 2)」 뒤 「3분 안에 켜지지 않았습니다」). 0.7.5: 내 PC 앨범 그림을 그리는 동안 그래픽 메모리 최대 사용량(NVIDIA, nvidia-smi)을 재서 결과·대기열·음악앨범에 표시(B-3). 0.7.4: 「만드는 중」 취소 뒤 다음 작업은 「앞 작업 정리 중」으로 음악 엔진이 그 곡을 끝내길 기다렸다 보냄(ACE-Step에 취소 주소 없음, B-2), 원음 FLAC 내려받기(?cover=1)에 표지 넣기(B-7). 0.7.3: 앨범 그림 보관(노래 저장 폴더 안 Albums/<앨범 번호>, GET·POST·DELETE /library/albums, 기능 "albums", 저장 폴더를 옮기면 함께). 0.7.2: 그림 모델 폴더 이름 「ImageModels」(예전 「AIMaster-ImageModels」). 0.7.1: 그림 모델만 다른 폴더로(POST /image-models/folder, 설정 imageDir), 그림 엔진 실행 파일을 상대 경로로 기억(폴더를 옮겨도 다시 받지 않음) · 0.7.0: 내 PC 앨범 그림(local-art) — stable-diffusion.cpp + Z-Image Turbo·FLUX.2 klein 4B(Apache-2.0), 대기열 종류 art, GET /image-models · /image-art/<작업> · 0.6.9: 원본 이식 묶음 — 보관함 안전 지우기(safe-delete)·받기 이어받기·30일 작업 기록 정리·파형/표지 바꾸기(waveform)·마스터링(master)·플레이리스트 영상(video)·Stem 분리(stems)·가사 자동 맞추기(align) · 0.6.8: 곡 표지 — 같은 이름 그림을 표지로(GET /library/<id>/art, 목록 arts), MP3 받기에 표지 넣기, 곡 지우기·옮기기에 표지도 함께(기능 "cover") · 0.6.7: 앨범 그림을 노래 저장 폴더에 「곡 제목.png」로(POST /library/art, 기능 "art") · 0.6.6: 효과음 모드(Stable Audio 3, 가사 칸 [SFX], 1초부터) + 공식 앞머리(TrackType) 자동, MiniMax Music 3 24GB 이상 전용 · 0.6.5: MiniMax Music 3 받아 둔 고정 판 폴더를 직접 찾기(골라 받은 모델에 snapshot_download 검사가 「64개 없음」으로 막던 것) · 0.6.4: MiniMax Music 3 부품을 받아 둔 폴더에서 불러오기(오프라인 transformer 실패 수정), 손으로 옮긴 곡을 저장 폴더 세 단계 아래까지 찾기 · 0.6.3: LeVo 2 「No module named 'pkg_resources'」 — 실행 환경에 setuptools<81, runtimeRev로 설치된 PC도 한 번 다시 맞춤 · 0.6.2: LeVo 2 모델을 원본 코드가 지원하는 v1 SongGeneration-base-full로(v2-medium은 LmModel 불러오기 실패) · 0.6.1: GitHub 원본 압축 안 LFS 자리표시 글을 진짜 파일로(LeVo 2 tools/new_prompt.pt, sha256 확인) · 0.6.0: 2차 음악 엔진 MiniMax Music 3(상업용 조건부, diffusers 0.41.0), LeVo 2 「Weights only load failed」 수정(TORCH_FORCE_NO_WEIGHTS_ONLY_LOAD), 추가 엔진 실패 이유에 파이썬 오류 줄 · 0.5.0: 모델 저장 공간 관리 — 모델 저장 폴더 고르기(다른 드라이브로 옮기기·새로 받기, engine-settings.json modelsDir)·항목별 실제 크기·안 쓰는 모델 지우기(/storage), 설치 패키지 보관함도 그 폴더(UV_CACHE_DIR) · 0.4.1: 추가 엔진 설치 실패 수정 — PyTorch 저장소를 보조로(딸린 패키지가 날짜 제한에 걸려 torch를 못 맞추던 것, 마스터PC HeartMuLa 실물) · 0.4.0: 추가 음악 엔진 1차 — HeartMuLa(상업용 노래)·Stable Audio 3(상업용 조건부 연주곡)·LeVo 2(개인용 노래), 그래픽 메모리는 한 번에 한 엔진만 · 0.3.0: 설치 파일(엔진 실행 프로그램 desktop/)과 함께 — uv·ffmpeg 처음 켤 때 받기, 실행 환경 실측 크기(6.1GB)·받는 중 표시 · 0.2.1: 처음 받는 ACE-Step 모델·실행 환경도 「받는 중 · 3.2GB / 약 14.9GB」로 표시, 연결 문이 열린 뒤에만 연결 코드, 대기열 저장 한 번에 하나씩 · 0.2.0: 비상업용 음악 엔진 YuE2(새 곡 만들기) · 0.1.1: 내 PC 보관함(/library) · 0.1.2: 저장 폴더 고르기·제목 파일 이름 · 0.1.3: 사이트 안 한글 폴더 고르기(browse) · 0.1.4: 그래픽 메모리별 최고 음질 모델·FLAC 원음·MP3 320k · 0.1.5: PC 검사(/system)·음악 모델 구성 고르기(/quality) · 0.1.6: 작업 대기열(/queue) · 0.1.7: 음악 엔진 기록 파일(acestep-log.txt)·「이미 켜져 있음」 한국어 안내 · 0.1.8: 켜진 뒤 살아 있는지 확인·끌 때 음악 엔진도 함께 끄기 · 0.1.9: 내부 번호를 실행마다 비어 있는 번호로, 남은 음악 엔진은 실행 명령 이름으로 찾아 끄기 · 0.1.10: 음악 엔진이 알려 준 실패 이유를 대기열·엔진 창에 그대로 표시 · 0.1.11: 음악 엔진 글자 UTF-8(한국어 윈도우 cp949 오류 해결)
// 내부 음악 엔진 번호 — 실행마다 비어 있는 번호(0.1.9). 예전에는 47822로 고정해, 남은 음악 엔진이 잡고 있으면 새 음악 엔진이 켜지지 못했다.
const startupReadConfig = selectStartupProductRead({
  platform: process.platform, arch: process.arch, executable: process.execPath,
  entry: fileURLToPath(import.meta.url), args: process.argv.slice(2),
});
const startupReadSelected = startupReadConfig !== undefined;
const pickFreePort = startupReadSelected ? () => null : pickAcestepPort;
const ACESTEP_PORT = await pickFreePort();

const dataDir =
  process.env.FMS_DATA_DIR ||
  (process.platform === "win32"
    ? path.join(process.env.LOCALAPPDATA || path.join(os.homedir(), "AppData", "Local"), "FreeMusicEngine")
    : path.join(os.homedir(), "Library", "Application Support", "FreeMusicEngine"));
const tokensFile = path.join(dataDir, "paired.json");
const logLine = (s) => process.stdout.write(s.endsWith("\n") ? s : s + "\n");

// 엔진 0.3.0: 데이터 폴더 tools/에 받아 둔 uv·ffmpeg를 먼저 쓴다(설치 파일 회원은 따로 설치하지 않음)
if (!startupReadSelected) useTools(dataDir);
const device = startupReadSelected
  ? { supported: false, mode: "기동 확인 중", device: "", reason: "" }
  : chooseDevice({ platform: process.platform, arch: process.arch, nvidia: process.platform === "win32" && hasNvidia() });
const vramGb = device.device === "cuda" ? nvidiaVramGb() : null;
let ffmpeg = !startupReadSelected && hasFfmpeg(); // 도구를 받은 뒤 다시 확인한다
const engineSettingsFile = path.join(dataDir, "engine-settings.json");
/**
 * 엔진 설정 — tier(음악 모델 구성) · modelsDir(모델 저장 폴더, 0.5.0) · imageDir(그림 모델 폴더, 0.7.1) · gen·lastJob(옮기기 확정).
 * ENGINE-STARTUP-SETTINGS-P2: 쓰기는 이 인스턴스 하나로만(직렬·모르는 칸 보존·원자 교체), 손상·읽기 실패면 빈 설정으로 덮지 않음.
 * 읽기(readEngineSettings)는 기존처럼 없거나 못 읽으면 빈 설정을 돌려준다(보기·기본값용).
 */
// 루트 옮기기 작업 기록 — 여기서는 읽기(read)만 쓴다(쓰기·삭제는 실제 쓰기 단계의 신뢰 어댑터에서)
const rootMoveJournal = createMoveJournal({ file: path.join(dataDir, "model-root-move.json"), fs: { readFile: (f) => readFile(f, "utf8"), lstat: fsLstat } });
const engineSettings = createEngineSettings({ file: engineSettingsFile, fs: { readFile: (f) => readFile(f, "utf8"), writeFile, rename, rm } });
const readEngineSettings = () => engineSettings.read();
const saveEngineSettings = (patch) => engineSettings.save(patch);
// 모델 저장 폴더(0.5.0) — 무거운 것(ACE-Step·YuE2·추가 엔진·설치 패키지 보관함·MP3 변환)만 여기에 둔다.
// 회원이 폴더를 고르면 설치 패키지 보관함도 그 안(uv-cache)으로 — 고르지 않았으면 예전처럼 데이터 폴더 + uv 기본 보관함.
const defaultUvCache = uvCacheDir();
let heavyDir = dataDir;
let acestepDir = "";
let checkpointsDir = "";
function applyHeavyDir(dir, custom) {
  heavyDir = dir;
  acestepDir = process.env.FMS_ACESTEP_DIR || path.join(heavyDir, "acestep");
  checkpointsDir = path.join(acestepDir, "checkpoints");
  if (custom) process.env.UV_CACHE_DIR = path.join(heavyDir, "uv-cache");
}
// P2-FRESH: 모델 폴더·음질·그림 폴더는 연결 문을 잡은 뒤 한 번 읽은 설정(bootSettings)으로 정한다 — 여기서는 기본 자리만
applyHeavyDir(dataDir, false);
const nvidiaDriver = () => {
  if (device.device !== "cuda") return "";
  const r = spawnSync("nvidia-smi", ["--query-gpu=driver_version", "--format=csv,noheader"], { encoding: "utf8", windowsHide: true });
  return r.status === 0 ? String(r.stdout).trim().split(/\r?\n/)[0] : "";
};
// 비상업용 음악 엔진 YuE2 — 되는 PC인지(윈도우 + NVIDIA 드라이버 580+ + 그래픽 메모리 8GB+)
const yue2 = yue2Support({ platform: process.platform, nvidia: device.device === "cuda", vramGb, driver: nvidiaDriver() });
// 추가 음악 엔진(0.4.0) — 이 PC에서 되는지
const pySupportOf = (e) => pySupport(e, { platform: process.platform, nvidia: device.device === "cuda", vramGb });
const pyOk = pyCatalog().engines.filter((e) => pySupportOf(e).ok).map((e) => e.id);
let hfToken = ""; // 회원 본인 Hugging Face 토큰 — 사이트가 작업을 넣을 때만 보내고, 파일에 남기지 않는다

/** /system에 넣을 추가 엔진 정보 */
async function pyReport(e) {
  const s = pySupportOf(e);
  const base = { id: e.id, name: e.name, note: e.note, license: e.license, kind: e.kind, licenseName: e.licenseName, licenseCondition: e.licenseCondition ?? "", hfToken: !!e.hfToken, gatedUrl: e.gatedUrl ?? "", maxSec: e.maxSec, minVramGb: e.minVramGb, selected: false };
  if (!s.ok) return { ...base, supported: false, reason: s.reason };
  const installed = await pyInstalled(heavyDir, e).catch(() => false);
  return { ...base, supported: true, reason: "", installed, downloadGb: installed ? 0 : await pyMissingGb(heavyDir, e).catch(() => null) };
}

/** /system에 넣을 YuE2 정보(설치 여부·더 받을 크기) */
async function yue2Report() {
  const base = { id: "yue2", name: "YuE2", note: "노래 만들기 · 비상업용(CC BY-NC 4.0) — 수익 영상·판매에는 쓸 수 없습니다", license: YUE2_LICENSE, selected: false };
  if (!yue2.ok) return { ...base, supported: false, reason: yue2.reason };
  const installed = await yue2Installed(heavyDir, yue2.profile).catch(() => false);
  const missing = installed ? 0 : await yue2MissingBytes(heavyDir, yue2.profile).catch(() => null);
  return { ...base, supported: true, reason: "", profile: yue2.profile.label, installed, downloadGb: missing == null ? null : Math.round((missing / 1024 ** 3) * 10) / 10 };
}

async function systemReport() {
  const sys = await inspectSystem({ storageDir: acestepDir, checkpointsDir, ffmpeg });
  const options = qualityOptions({ device: device.supported ? device.device : "", vramGb: sys.vramGb ?? vramGb, freeGb: sys.freeGb, installedModels: sys.installedModels });
  const recommended = options.find((o) => o.recommended);
  return {
    system: sys,
    check: checkItems(sys, device, recommended),
    options,
    selected: profile.id,
    engines: [
      { id: "acestep", name: "ACE-Step 1.5", note: "노래·연주곡 생성, 커버, 부분 수정 · 상업용 사용 가능", license: "commercial", kind: "both", supported: device.supported, selected: true },
      { ...(await yue2Report()), kind: "vocal" },
      ...(await Promise.all(pyCatalog().engines.map(pyReport))),
    ],
  };
}
// 회원이 고른 구성(없거나 이 PC에서 안 되면 추천 구성)
const startOptions = qualityOptions({ device: device.supported ? device.device : "", vramGb, freeGb: null });
const defaultProfile = qualityProfile({ device: device.device, vramGb });
let profile = defaultProfile; // P2-FRESH: 저장된 음질은 연결 문을 잡은 뒤 bootSettings로 정한다
const state = { ready: false, stage: "시작 중", mode: device.mode, device: device.device, note: device.reason, error: "" };
if (startupReadSelected) state.startupReadVerification = true;

// ▼ 첫 초기화 진입 구간
// ENGINE-STARTUP-OWNERSHIP-P1(Master msg_f81a903b4f98, 설계 15절): 여기까지는 읽기만 했다. 고정 연결 문을 실제로 잡은(listening) 뒤에만
// 데이터 폴더·보관함·대기열 쓰기, 도구 받기, 기록 파일 열기, 남은 음악 엔진 끄기, 음악 시작을 한다 — 진 쪽(이미 켜진 엔진)은 쓰기 0으로 끝난다.
const owner = createStartupOwner({ port: GATEWAY_PORT, version: VERSION, getState: () => ({ ...state }), scopedOrigins: SCOPED_SITE_ORIGINS });
const startupReadAuthority = startupReadConfig === undefined ? null : (() => {
  const server = owner.server;
  let heardListening = false;
  let revoked = false;
  const revoke = () => { revoked = true; };
  const onListening = () => {
    if (heardListening) revoke();
    heardListening = true;
  };
  const logConnectionError = () => logLine("⚠ 연결 문 오류가 발생했습니다.");
  const onError = () => {
    revoke();
    if (heardListening) logConnectionError();
  };
  // Attach before claim so events inside the first listening turn cannot be missed.
  server.on("listening", onListening);
  server.on("close", revoke);
  server.on("error", onError);
  return {
    requireCurrent() {
      // The server can stop listening before its close notification arrives.
      if (!owner.claimed || owner.server !== server || server.listening !== true) revoke();
      if (!heardListening || revoked) throw new Error("startup-read-authority-lost");
    },
    stop(keepErrorLog = false) {
      revoke();
      if (keepErrorLog) server.on("error", logConnectionError);
      server.off("error", onError);
      server.off("close", revoke);
      server.off("listening", onListening);
    },
  };
})();
try {
  await owner.claim();
} catch (err) {
  startupReadAuthority?.stop();
  for (const line of claimFailureLines(err, GATEWAY_PORT)) logLine(line);
  process.exit(1);
}
if (!startupReadAuthority) owner.server.on("error", (err) => logLine(`⚠ 연결 문 오류: ${err.message}`));
// 초기화 중 처리 안 된 오류 → 안내·소유권 해제·종료 코드 1(정상 핸들러를 켜면 해제)
const initGuard = createInitGuard({ owner, log: logLine, exit: (code) => process.exit(code) });
initGuard.install();

if (startupReadConfig === undefined) {
// ▲ 첫 초기화 진입 구간

await mkdir(dataDir, { recursive: true });
let tokens = new Set();
try {
  tokens = new Set(JSON.parse(await readFile(tokensFile, "utf8")).tokens ?? []);
} catch {}
const saveTokens = () => writeFile(tokensFile, JSON.stringify({ tokens: [...tokens] }, null, 2));
// IMG-P1 PR-A: 새 그림 사이트 범위 토큰은 paired.json과 따로(paired-scoped.json). 깨졌으면 그 범위만 닫는다(기존 연결은 그대로)
const scopedTokens = createScopedTokens({ file: path.join(dataDir, "paired-scoped.json") });
await scopedTokens.load();

const acestepKey = newToken(); // 실행할 때마다 새로 — 연결 문만 안다
const library = createLibrary(dataDir);
await library.init();
const queueSourceDir = path.join(dataDir, "queue-src");
// 0.8.3: 새로 만든 곡은 저장 직전에 끝이 끊겼는지 보고(끝 0.5초가 아직 크게 울림) 끝 3초를 서서히 줄인다 — 마스터링 결과는 거치지 않음
const genLibrary = {
  ...library,
  async save(id, bytes, title, ext) {
    // ffmpeg 변수는 「있는가」 참·거짓 — 실행 파일 이름을 넘긴다(0.8.4, 0.8.3은 true를 넘겨 조용히 건너뜀)
    const r = await smoothEnding({ ffmpeg: ffmpeg ? "ffmpeg" : null, bytes, ext, tmpDir: path.join(dataDir, "tmp") });
    if (r.faded) logLine(`🎚 끝이 끊긴 곡이라 끝 ${FADE_SECONDS}초를 서서히 줄였습니다: ${title} (끝 음량 ${r.tailDb.toFixed(1)}dB)`);
    return library.save(id, r.bytes, title, ext);
  },
};
const aceRun = createRunner({
  port: ACESTEP_PORT,
  key: acestepKey,
  library: genLibrary,
  sourceDir: queueSourceDir,
  // 이 구성의 모델을 아직 안 받았으면 받는 동안 「음악 모델 받는 중 · 3.2GB / 약 13.5GB」
  // 모델 저장 폴더를 바꾸면 따라가도록 쓸 때마다 읽는다
  watch: {
    get dir() {
      return checkpointsDir;
    },
    missingGb: async () => missingModelGb(profile, await listInstalledModels(checkpointsDir)),
  },
});
const yue2LogFile = path.join(dataDir, "yue2-log.txt");

/**
 * YuE2 작업 — 그래픽 메모리를 비우려고 ACE-Step을 잠시 끄고, 다음 작업이 YuE2가 아니면 다시 켠다.
 * (16GB 그래픽카드에 ACE-Step XL과 YuE2 BF16을 함께 올리면 메모리가 모자란다)
 */
async function yue2Run(job, signal, stage) {
  if (!yue2.ok) throw new Error(yue2.reason);
  return exclusiveRun("YuE2", yue2LogFile, yue2.profile.label, stage, (log) => runYue2({ dataDir: heavyDir, profile: yue2.profile, library: genLibrary, log, sourceDir: queueSourceDir }, job, signal, stage));
}

/** 추가 음악 엔진(0.4.0) 작업 — YuE2와 같이 ACE-Step을 잠시 끄고 그래픽 메모리를 혼자 쓴다 */
async function pyRun(job, signal, stage) {
  const e = pyEngine(job.engine);
  if (!e) throw new Error("없는 음악 엔진입니다.");
  const s = pySupportOf(e);
  if (!s.ok) throw new Error(s.reason);
  const logFile = path.join(dataDir, `${e.id}-log.txt`);
  return exclusiveRun(e.name, logFile, e.name, stage, (log) => runPyEngine({ dataDir: heavyDir, engine: e, vramGb, library: genLibrary, hfToken, log }, job, signal, stage));
}

/** ACE-Step이 아닌 엔진은 그래픽 메모리를 혼자 쓴다 — 끝나면 다음 작업이 ACE-Step일 때 다시 켠다 */
async function exclusiveRun(name, logFile, label, stage, fn) {
  yue2Running = true;
  if (child && child.exitCode == null) {
    stage("그래픽 메모리 비우는 중(ACE-Step 잠시 멈춤)");
    yue2Pausing = true;
    state.ready = false;
    state.stage = `${name} 사용 중`;
    await killTree(child);
  }
  const log = createWriteStream(logFile, { flags: "w" });
  log.write(`# ${new Date().toISOString()} · 엔진 ${VERSION} · ${label}\n`);
  try {
    return await fn((s) => log.write(s));
  } catch (err) {
    if (err?.name !== "AbortError") throw new Error(`${err instanceof Error ? err.message : err} (자세한 이유: ${logFile})`);
    throw err;
  } finally {
    log.end();
    yue2Running = false;
    const next = allJobs().filter((j) => j.status === "queued").sort((a, b) => Date.parse(a.createdAt) - Date.parse(b.createdAt))[0];
    if (!next || next.engine === "acestep") resumeAce();
  }
}

/** 다른 엔진 때문에 멈춘 ACE-Step을 다시 켠다(기다리지 않음 — 다 켜지면 startMusicEngine이 대기열을 이어서 돌린다) */
function resumeAce() {
  if (!yue2Pausing || yue2Running) return;
  yue2Pausing = false;
  startMusicEngine().then(
    () => logLine("✔ ACE-Step 다시 준비됨"),
    (e) => ((state.stage = "오류"), (state.error = e.message), logLine(`⚠ ${e.message}`))
  );
}

// ── 저장 공간(0.5.0) ─────────────────────────────────────
// IMG-P1 PR-A: 「작업 중」 판단은 기존 대기열과 새 그림 사이트 대기열을 합쳐서(그래픽카드·폴더는 하나)
const allJobs = () => [...queue.list(), ...scopedQueue.list()];
const activeJobs = () => allJobs().filter((j) => j.status === "queued" || j.status === "running");
const isWorking = () => moving || restarting || aceStarting || yue2Running || queue.running() || scopedQueue.running();

/** 항목 목록(크기 포함) — GET /storage */
async function storageItemsNow() {
  const custom = !!(await readEngineSettings()).modelsDir;
  const uv = uvCacheDir();
  return listItems({
    acestepDir,
    aceEntries: await readdir(acestepDir).catch(() => []),
    checkpoints: await listInstalledModels(checkpointsDir),
    profile,
    yue2Root: yue2Paths(heavyDir).root,
    yue2Exists: existsSync(yue2Paths(heavyDir).root),
    pyEngines: [
      ...pyCatalog().engines.map((e) => ({ id: e.id, name: e.name, root: pyPaths(heavyDir, e).root, exists: existsSync(pyPaths(heavyDir, e).root) })),
      // Stem 분리·가사 자동 맞추기 도구(0.6.9) — 지우면 다음에 쓸 때 다시 받는다
      ...[
        ["stems-cuda", "Stem 분리 실행 환경(그래픽카드)", ["stems", "align"]],
        ["stems-cpu", "Stem 분리 실행 환경(CPU)", ["stems", "align"]],
        ["stems-models", "Stem 분리 모델(2·6트랙)", ["stems", "align"]],
        ["lyrics-cuda", "가사 자동 맞추기 실행 환경(그래픽카드)", ["align"]],
        ["lyrics-cpu", "가사 자동 맞추기 실행 환경(CPU)", ["align"]],
        ["lyrics-models", "가사 자동 맞추기 모델(Qwen3 정렬·받아쓰기)", ["align"]],
      ].map(([id, label, busyKeys]) => ({ id, name: label, label, busyKeys, root: path.join(heavyDir, "engines", id), exists: existsSync(path.join(heavyDir, "engines", id)), note: "지우면 다음에 이 기능을 쓸 때 다시 받습니다." })),
      // 내 PC 앨범 그림(0.7.0) — 그림 모델 폴더를 따로 고를 수 있어(0.7.1) 실제 폴더를 가리킨다
      { id: "image-sdcpp", name: "내 PC 앨범 그림 엔진·모델", label: "내 PC 앨범 그림 엔진·모델", busyKeys: ["art"], root: imageArt.paths().root, exists: existsSync(imageArt.paths().root), note: imageDir ? `따로 고른 그림 모델 폴더(${imageDir})입니다. 지우면 다음에 그릴 때 다시 받습니다.` : "지우면 다음에 이 기능을 쓸 때 다시 받습니다." },
      { id: "vocal-cache", name: "가사 분석용 보컬", label: "가사 분석용 보컬 보관(최대 5GB)", busyKeys: ["align"], root: path.join(heavyDir, "vocal-cache"), exists: existsSync(path.join(heavyDir, "vocal-cache")), note: "한 번 분리한 보컬을 다시 쓰려고 둔 것입니다. 지우면 다음 자동 맞추기 때 다시 분리합니다." },
    ],
    uvCache: uv,
    uvCacheExists: existsSync(uv),
    oldUvCache: custom && path.resolve(defaultUvCache) !== path.resolve(uv) ? defaultUvCache : "",
    oldUvCacheExists: custom && existsSync(defaultUvCache),
    mp3Cache: path.join(heavyDir, "mp3-cache"),
    mp3Exists: existsSync(path.join(heavyDir, "mp3-cache")),
    busy: new Set(activeJobs().map((j) => j.engine || "acestep")),
    working: isWorking(),
  });
}
async function storageReport() {
  const items = await storageItemsNow();
  const sized = await Promise.all(items.map(async (it) => ({ ...it, bytes: (await Promise.all(it.paths.map((p) => sizeOf(p)))).reduce((a, b) => a + b, 0) })));
  return {
    dir: heavyDir,
    isDefault: path.resolve(heavyDir) === path.resolve(dataDir) && !(await readEngineSettings()).modelsDir,
    freeBytes: await freeBytes(heavyDir),
    totalBytes: sized.reduce((a, b) => a + b.bytes, 0),
    moving,
    stage: moving ? state.stage : "",
    items: sized.map(({ paths, ...it }) => ({ ...it, path: paths[0] ?? "" })),
  };
}
/** POST /storage/remove { id } */
async function removeStorageItem(id) {
  if (bootHeld()) return { ok: false, status: 409, error: BOOT_HOLD_MESSAGE }; // P4: 기동 복구 보류 중 — 모델 경로 지우기 0
  const it = (await storageItemsNow()).find((x) => x.id === id);
  if (!it) return { ok: false, status: 404, error: "그 항목이 없습니다(이미 지웠을 수 있음)." };
  if (!it.removable) return { ok: false, status: 409, error: it.note || "지금은 지울 수 없습니다." };
  if (await engineSettings.holdIfBroken()) return { ok: false, status: 409, error: SETTINGS_HOLD_MESSAGE }; // P2: 모델 경로를 믿을 수 없으면 지우기 보류
  let all = true;
  for (const p of it.paths) all = (await removeBestEffort(p)) && all;
  logLine(`🗑 ${it.label}${all ? "을(를) 지웠습니다." : " — 사용 중인 파일 일부는 남겼습니다."}`);
  return { ok: true, partial: !all };
}
/**
 * POST /storage/move { path, mode: "move" | "fresh" } — 모델 저장 폴더 바꾸기. 바로 답하고 뒤에서 옮긴다(상태 「모델 폴더 옮기는 중 · 3.2GB / 약 40GB」).
 * 옮기는 동안 ACE-Step을 끄고 대기열은 기다린다. 실패하면 예전 폴더 그대로 쓴다.
 */
async function moveModels(target, mode) {
  if (bootHeld()) return { ok: false, status: 409, error: BOOT_HOLD_MESSAGE }; // P4: 기동 복구 보류 중 — 옮기기 0
  if (moving) return { ok: false, status: 409, error: "이미 옮기는 중입니다." };
  if (restarting || aceStarting) return { ok: false, status: 409, error: "엔진을 켜거나 구성을 바꾸는 중입니다. 잠시 뒤 다시 시도해 주세요." };
  if (yue2Running || queue.running() || scopedQueue.running()) return { ok: false, status: 409, error: "곡을 만드는 중입니다. 끝난 뒤 바꿔 주세요." };
  if (mode !== "move" && mode !== "fresh") return { ok: false, status: 400, error: "옮기기 방식이 올바르지 않습니다." };
  if (process.env.FMS_ACESTEP_DIR) return { ok: false, status: 400, error: "시험용 설정(FMS_ACESTEP_DIR)으로 켠 엔진은 모델 폴더를 바꿀 수 없습니다." };
  if (await engineSettings.holdIfBroken()) return { ok: false, status: 409, error: SETTINGS_HOLD_MESSAGE }; // P2: 설정을 믿을 수 없으면 옮기기·정리 보류
  const t = checkTarget(target, { current: heavyDir });
  if (t.error) return { ok: false, status: 400, error: t.error };
  const to = t.dir;
  try {
    await mkdir(to, { recursive: true });
  } catch (e) {
    return { ok: false, status: 400, error: `그 폴더를 만들 수 없습니다. ${e.message}` };
  }
  if (mode === "move") {
    let need = 0;
    for (const e of HEAVY_ENTRIES) need += await sizeOf(path.join(heavyDir, e), SKIP_DIRS);
    if (!(await readEngineSettings()).modelsDir) need += await sizeOf(uvCacheDir()); // 처음 폴더에서 옮기면 uv 보관함도 함께
    const free = await freeBytes(to);
    const sameDrive = path.parse(path.resolve(to)).root.toLowerCase() === path.parse(path.resolve(heavyDir)).root.toLowerCase();
    if (!sameDrive && free != null && free < need + 2 * 1024 ** 3) {
      return { ok: false, status: 400, error: `그 드라이브 남은 공간이 모자랍니다(필요 약 ${Math.ceil(need / 1024 ** 3) + 2}GB, 남은 ${Math.floor(free / 1024 ** 3)}GB).` };
    }
  }
  const from = heavyDir;
  moving = true;
  restarting = true;
  state.ready = false;
  state.error = "";
  state.stage = mode === "move" ? "모델 폴더 옮기는 중" : "모델 폴더 바꾸는 중";
  logLine(`📦 모델 저장 폴더 바꾸기: ${from} → ${to} (${mode === "move" ? "받은 모델 옮기기" : "새로 받기"})`);
  (async () => {
    try {
      await killTree(child);
      killStaleAcestep();
      if (mode === "move") {
        const wasCustom = !!(await readEngineSettings()).modelsDir;
        const { copied } = await moveHeavy(from, to, { uvCacheFrom: wasCustom ? "" : uvCacheDir(), onProgress: (done, total) => (state.stage = progressText("모델 폴더 옮기는 중", done, Math.round((total / 1024 ** 3) * 10) / 10)) });
        // 실행 환경은 새 자리에서 다시 만든다 — ACE-Step은 설치 기록을 「설치 중」으로 돌려 다음에 켤 때 uv sync
        const stFile = path.join(to, "install-state.json");
        try {
          const st = JSON.parse(await readFile(stFile, "utf8"));
          await writeFile(stFile, JSON.stringify({ ...st, status: "installing" }, null, 2));
        } catch {}
        await saveEngineSettings({ modelsDir: to });
        applyHeavyDir(to, true);
        state.stage = "예전 폴더 정리 중";
        for (const p of copied) await removeBestEffort(p);
      } else {
        await saveEngineSettings({ modelsDir: to });
        applyHeavyDir(to, true);
        state.stage = "예전 폴더 정리 중";
        await removeHeavy(from);
      }
      logLine(`✔ 모델 저장 폴더: ${to}`);
    } catch (err) {
      state.error = `모델 폴더를 옮기지 못했습니다 — 예전 폴더를 그대로 씁니다. ${err.message}`;
      logLine(`⚠ ${state.error}`);
    } finally {
      moving = false;
      restarting = false;
      try {
        await startMusicEngine();
      } catch (err) {
        state.stage = "오류";
        state.error = err.message;
        logLine(`⚠ ${err.message}`);
      }
    }
  })();
  return { ok: true, dir: to };
}

/**
 * 마스터링 작업(0.6.9, 원본 boks-music mastering.mjs) — 보관함의 원곡을 ffmpeg로만 처리해(그래픽카드 안 씀)
 * 24bit WAV 새 곡으로 저장하고, 원곡 표지가 있으면 같이 붙인다.
 */
async function masterRun(job, signal, stage) {
  if (!ffmpeg) throw new Error("이 PC에 ffmpeg가 없어 마스터링할 수 없습니다.");
  const src = await library.fileOf(job.task?.sourceId);
  if (!src) throw new Error("이 PC 보관함에 원곡 음원이 없습니다(옮기거나 지웠을 수 있음).");
  const outDir = path.join(dataDir, "tmp", `master-${job.id}`);
  try {
    const r = await masterFile({ src, outDir, options: job.task.options }, { signal, stage });
    stage("보관함에 저장하는 중");
    await library.save(job.track.id, await readFile(r.file), job.title, "wav");
    const art = await library.artOf(job.task.sourceId);
    if (art) await library.setArt(job.track.id, await readFile(art), path.extname(art).slice(1).toLowerCase()).catch(() => {});
    const m = r.metadata;
    logLine(`🎚 마스터링: ${job.title} — ${m.before.integratedLufs} → ${m.after.integratedLufs} LUFS, True Peak ${m.after.truePeakDbtp} dBTP${m.compressorApplied ? ", 압축 적용" : ""}`);
    return { trackId: job.track.id, ext: "wav", engine: "master", license: job.license, mastering: m };
  } finally {
    await rm(outDir, { recursive: true, force: true }).catch(() => {});
  }
}

// Stem 분리(0.6.9, 원본 boks-music) — NVIDIA 4GB 이상이면 그래픽카드(ACE-Step을 잠시 멈춤), 아니면 CPU
const stemDev = () => stemDevice({ platform: process.platform, nvidia: device.device === "cuda", vramGb });
const stems = createStems({ dataDir: () => heavyDir, library, recordFile: path.join(dataDir, "stems.json"), getDevice: stemDev, log: logLine });
const lyricAligner = createLyricAligner({ dataDir: () => heavyDir, library, stems, getDevice: stemDev, log: logLine });
function stemsRun(job, signal, stage) {
  const run = () => (job.kind === "align" ? lyricAligner.run(job, signal, stage) : stems.run(job, signal, stage));
  return stemDev().device === "cuda" ? exclusiveRun("Stem 분리", path.join(dataDir, "stems-log.txt"), "Stem 분리", stage, run) : run();
}

// 내 PC 앨범 그림(0.7.0, 원본 boks-music image-engine) — stable-diffusion.cpp. 그래픽카드를 쓰면 ACE-Step을 잠시 멈춘다
let sysCache = null;
const imageSystem = async () => {
  if (!sysCache || Date.now() - sysCache.at > 60_000) sysCache = { at: Date.now(), sys: await inspectSystem({ storageDir: heavyDir, checkpointsDir, ffmpeg }) };
  return sysCache.sys;
};
// 그림 모델 폴더(0.7.1) — 음악 모델과 따로 관리하는 독립 폴더(이미지 자동화 등 다른 프로그램도 같이 쓸 수 있게). 처음 켤 때 한 번 정해 고정.
// P2-FRESH(Master msg_76a1df708b2c): 연결 문을 잡고 보관함 등 설정과 상관없는 초기화를 마친 뒤, 경로·음질을 처음 쓰기 직전에
// 설정을 한 번만 읽어(검증 결과 + 값) 모델 폴더·음질·그림 폴더·자동 그림 폴더 정리 여부를 모두 같은 값으로 정한다.
// (앞 엔진이 포트를 놓기 직전에 바꾼 설정도 반영 — 포트 잡기 전에 읽은 낡은 값은 쓰지 않음)
// P4(Master msg_ea8d8599ff3a, 설계 15-3의 4단계): 모델 경로를 쓰는 어떤 일보다 먼저 기동 복구 판정을 기다린다.
// 주입된 복구 실행기가 없으면(지금 운영) 그대로 열림. 정확히 idle·settled일 때만 최신 설정을 다시 읽어 적용하고,
// 그 밖(복구 중·확인 필요·실행 중·불명·예외)은 보류 — 기본 판정으로 두고 그림 정리·음악 시작·대기열·폴더 옮기기/지우기·음질·엔진 지우기 0.
const bootRecovery = undefined; // 실제 복구 어댑터는 아직 연결하지 않음(P5/P6)
const bootGate = await runBootRecovery({ recovery: bootRecovery });
const bootHeld = () => !bootGate.open;
if (bootHeld()) {
  state.stage = BOOT_HOLD_STAGE;
  state.error = BOOT_HOLD_MESSAGE;
  logLine(`⚠ ${BOOT_HOLD_MESSAGE} (${bootGate.detail})`);
}
const boot = bootSettings(bootGate.open ? await engineSettings.status() : { ok: false, why: `recovery-${bootGate.detail}` }, { dataDir, options: startOptions, defaultProfile });
applyHeavyDir(boot.heavyDir, boot.custom);
profile = boot.profile;
// P2: 설정 파일을 믿을 수 없으면(손상·읽기 실패) 처음 켤 때의 자동 그림 폴더 정리(폴더 옮기기 + 설정 저장)를 보류하고 지금 자리를 그대로 쓴다
if (boot.hold && bootGate.open) logLine(`⚠ 엔진 설정 파일을 읽지 못해(${boot.hold}) 기본 모델 폴더·기본 음질로 켜고 그림 모델 폴더 자동 정리를 보류합니다. 파일은 그대로 두었습니다.`);
let imageDir = !boot.settleImage
  ? ""
  : (
      await settleImageDir({
        current: boot.imageDir,
        legacy: path.join(heavyDir, "engines", "image-sdcpp"),
        target: defaultImageDir({ modelsDir: boot.modelsDir, fallback: dataDir }),
        save: (dir) => saveEngineSettings({ imageDir: dir }),
        log: logLine,
      })
    ).dir;
const imageArt = createImageArt({ dataDir: () => heavyDir, getCustomDir: () => imageDir, getSystem: imageSystem, log: logLine });
/** POST /image-models/folder — 그림 모델만 다른 폴더(드라이브)로 */
const moveImageModels = async (target, mode) => {
  if (bootHeld()) throw new Error(BOOT_HOLD_MESSAGE); // P4: 기동 복구 보류 중 — 옮기기 0
  if (await engineSettings.holdIfBroken()) throw new Error(SETTINGS_HOLD_MESSAGE); // P2: 옮긴 뒤 설정을 못 남기는 일이 없게 먼저 보류
  return moveImageModelsNow(target, mode);
};
const moveImageModelsNow = (target, mode) =>
  imageArt.moveTo(target, mode, {
    saveDir: async (dir) => {
      await saveEngineSettings({ imageDir: dir });
      imageDir = dir;
    },
    busy: () => allJobs().some((j) => j.kind === "art" && (j.status === "queued" || j.status === "running")),
    forbid: HEAVY_ENTRIES.filter((e) => e !== "engines").map((e) => path.join(heavyDir, e)).concat(path.join(heavyDir, "engines")),
  });
async function artRun(job, signal, stage) {
  const gpu = (await imageArt.state()).build?.id !== "win-cpu";
  const run = (log) => imageArt.run(job, signal, stage, log);
  return gpu ? exclusiveRun("내 PC 그림", path.join(dataDir, "image-log.txt"), "내 PC 앨범 그림", stage, run) : run();
}

const queue = createQueue({
  file: path.join(dataDir, "queue.json"),
  run: (job, signal, stage) =>
    job.kind === "art" ? artRun(job, signal, stage) : job.kind === "stems" || job.kind === "align" ? stemsRun(job, signal, stage) : job.kind === "master" ? masterRun(job, signal, stage) : job.engine === "yue2" ? yue2Run(job, signal, stage) : job.engine === "acestep" || !job.engine ? aceRun(job, signal, stage) : pyRun(job, signal, stage),
  // ACE-Step 작업은 ACE-Step이 준비돼야, 다른 엔진 작업은 ACE-Step을 켜거나 구성을 바꾸는 중이 아니면 된다
  canRun: (job) => {
    if (bootHeld()) return false; // P4: 기동 복구 보류 중 — 모델을 쓰는 작업은 기다림
    if (!sharedTurn(job, scopedQueue)) return false; // IMG-P1 PR-A: 새 그림 사이트 대기열과 합쳐 접수 순 한 번에 하나
    if (job.engine && job.engine !== "acestep") return !restarting && !aceStarting;
    if (yue2Pausing) resumeAce(); // 뒤에 있던 YuE2 작업이 취소돼 ACE-Step이 멈춘 채 남은 경우
    return state.ready && !restarting && !yue2Pausing;
  },
  // 취소한 커버 작업의 원곡 파일은 바로 지운다(실패는 [다시 하기]를 위해 남김)
  onFinished: async (job) => {
    if (job.status === "cancelled" && job.source) await rm(path.join(queueSourceDir, job.source.file), { force: true });
    logLine(`🎵 대기열: ${job.title} — ${job.stage}${job.error ? ` (${job.error})` : ""}`);
    if (job.status === "failed") logLine(`   자세한 이유는 음악 엔진 기록 파일에 있습니다: ${aceLogFile}`);
    void scopedQueue.pump(); // 기다리던 새 그림 사이트 작업 차례
  },
  // 오래돼 정리한 작업(0.6.9: 30일·100개)의 원곡 사본도 지운다
  onDrop: (job) => (job.source?.file ? rm(path.join(queueSourceDir, path.basename(job.source.file)), { force: true }) : undefined),
  log: (e) => logLine(`⚠ 대기열 오류: ${e instanceof Error ? e.message : e}`),
  onQueuedCancel: () => void scopedQueue.pump(), // 대기 작업이 빠져 맨 앞이 바뀌면 새 그림 사이트 대기열이 차례를 다시 본다
});
// IMG-P1 PR-A: 새 그림 사이트 범위 대기열 — 기존 queue.json과 따로(queue-scoped.json), 그림 작업만, 파일이 깨졌으면 닫는다
const scopedQueue = createQueue({
  file: path.join(dataDir, "queue-scoped.json"),
  failClosed: true,
  validate: isScopedArtJob, // 출처·범위·접수 번호·그림 내용이 빠진 기록은 실행하지 않고 이 대기열만 닫는다
  scopeRecords: true, // 0.9.0: 정리·삭제된 접수 번호(최근 200개)와 범위 일시정지를 같은 파일에 저장
  run: (job, signal, stage) => artRun(job, signal, stage),
  canRun: (job) => !bootHeld() && sharedTurn(job, queue) && !restarting && !aceStarting, // P4: 보류 중 그림 작업 0
  onFinished: (job) => {
    logLine(`🖼 그림 대기열: ${job.title} — ${job.stage}${job.error ? ` (${job.error})` : ""}`);
    void queue.pump(); // 기다리던 기존 대기열 작업 차례
  },
  log: (e) => logLine(`⚠ 그림 대기열 오류: ${e instanceof Error ? e.message : e}`),
  onQueuedCancel: () => {
    void queue.pump();
    void scopedQueue.pump();
  },
});
// ▼ 대기열 읽기 구간(P4-HOLD, tests/bootRecovery.test.mjs가 이 구간을 그대로 실행) — 보류면 읽기·정리(오래된 작업 trim·원곡 사본 지우기)·저장 0
if (bootGate.open) {
  await queue.load();
  // 새 범위 대기열 읽기는 어떤 경우에도 엔진 기동을 막지 않는다(읽다 예외가 나면 그 범위만 쓰지 못하고 기존 엔진은 켜진다)
  await scopedQueue.load().catch((e) => logLine(`⚠ 새 그림 사이트 작업 기록(queue-scoped.json)을 읽다 오류가 나 그 작업을 쓰지 않습니다: ${e instanceof Error ? e.message : e}`));
}
// ▲ 대기열 읽기 구간
if (scopedTokens.broken) logLine(`⚠ 새 그림 사이트 연결 기록(paired-scoped.json)을 읽지 못해 그 사이트 연결을 멈췄습니다(${scopedTokens.broken}). 파일은 그대로 두었습니다.`);
if (scopedQueue.broken) logLine(`⚠ 새 그림 사이트 작업 기록(queue-scoped.json)을 읽지 못해 그 작업을 멈췄습니다(${scopedQueue.broken}). 파일은 그대로 두었습니다.`);
// 플레이리스트 영상(0.6.9) — 화면이 그린 H.264 조각을 받아 ffmpeg로 담는다(그래픽카드 음악 작업과 따로)
const video = createVideoStudio({ dataDir, library, getFfmpeg: () => ffmpeg, log: logLine });
let gatewayOpen = false;
let pendingPairCode = "";
const showPairCode = (code) => logLine(`\n  🔑 연결 코드: ${code}  (사이트 「내 PC 엔진」 화면에 입력)\n`);
const gateway = createGateway({
  version: VERSION,
  getState: () => ({ ...state, paired: tokens.size > 0, features: ["library", "folder", "browse", "quality", "system", "queue", "engines", "pyengines", "storage", "art", "cover", "waveform", "safe-delete", "local-art", "albums", "image-manage", "queue-queued-flag", "queue-by-request", "pair-revoke", "queue-pause", "image-families", "image-installed-only", ...(ffmpeg ? ["master", "master-tone", "video", "extend"] : []), ...(yue2.ok ? ["yue2cover"] : []), ...(stemDev().ok ? ["stems", ...(ffmpeg ? ["align"] : [])] : []), ...(yue2.ok ? ["yue2"] : []), ...pyOk], libraryDir: library.dir, modelsDir: bootHeld() ? "" : heavyDir, quality: { ...profile, vramGb, ffmpeg } }),
  systemReport,
  // 엔진 이름 → 분류(없는 엔진·이 PC에서 안 되는 엔진은 null)
  engineLicense: (id) => (id === "yue2" ? (yue2.ok ? YUE2_LICENSE : null) : pyOk.includes(id) ? pyEngine(id).license : null),
  setHfToken: (t) => (hfToken = t),
  removeEngine: async (id) => {
    if (bootHeld()) return { ok: false, status: 409, error: BOOT_HOLD_MESSAGE }; // P4: 기동 복구 보류 중 — 모델 경로 지우기 0
    const e = pyEngine(id);
    if (!e) return { ok: false, status: 400, error: "지울 수 없는 엔진입니다." };
    if (queue.list().some((j) => j.engine === id && (j.status === "queued" || j.status === "running"))) return { ok: false, status: 409, error: "이 엔진으로 만드는 작업이 끝난 뒤 지워 주세요." };
    await removePyEngine(heavyDir, e);
    logLine(`🗑 ${e.name} 받은 모델·실행 환경을 지웠습니다.`);
    return { ok: true };
  },
  setQuality,
  queue,
  queueSourceDir,
  library,
  video,
  stems,
  lyrics: lyricAligner,
  imageArt,
  moveImageModels,
  // IMG-P1 PR-C: 새 그림 사이트용 PC 정보(정해진 칸만)·폴더 창 시작 위치
  imageSystemPublic: async () => publicImageSystem(await imageSystem(), await imageArt.state()),
  imageDirNow: () => imageDir,
  // N5 3단계(Master msg_4209b826f6ea·msg_14aa6ad1d173): 읽기 전용 모델 루트 스냅숏 — GET /image-models의 root 표시와
  // 설정 변경 잠금(진행 중·불명 409)에만 쓴다. 실행기(modelRoot)는 여전히 만들지 않아 새 쓰기 기능 광고 0.
  modelRootView: createModelRootView({
    readStatus: () => engineSettings.status(),
    bootHeld,
    // 루트 옮기기 작업 기록(dataDir/model-root-move.json)을 읽기만 — 없음만 idle, 유효 기록은 진행·복구, 손상·읽기 실패는 불명(Master msg_8d3f2f0bc67c)
    journalState: () => moveJournalSummary(rootMoveJournal),
    songsDir: () => library.dir,
    movingNow: () => moving || !!imageArt.isMoving?.(),
    fs: { lstat: fsLstat, realpath: fsRealpath, readdir },
    dataDir,
    localAppData: process.env.LOCALAPPDATA || "",
    oldDirs: () => ({ image: defaultImageDir({ fallback: dataDir }), music: dataDir }),
  }),
  get ffmpeg() {
    return ffmpeg;
  },
  get mp3CacheDir() {
    return path.join(heavyDir, "mp3-cache");
  },
  storage: { report: storageReport, remove: removeStorageItem, move: moveModels },
  tokens,
  saveTokens,
  // IMG-P1 PR-B: security.mjs의 운영 SCOPED_SITE_ORIGINS만 별도 토큰·대기열 범위로 전달한다.
  scoped: { origins: SCOPED_SITE_ORIGINS, tokens: scopedTokens, queue: scopedQueue },
  acestepPort: ACESTEP_PORT,
  acestepKey,
  // 연결 문이 열린 뒤에만 코드를 보인다(이미 켜진 엔진이 있어 실패하면 쓸 수 없는 코드가 먼저 찍혀 헷갈렸음 — 2026-11-04 마스터PC)
  onPairCode: (code) => (gatewayOpen ? showPairCode(code) : (pendingPairCode = code)),
});
// 초기화가 끝났다 — 연결 문은 이미 잡고 있으므로(owner) 게이트웨이가 만든 정상 핸들러로 바꾼다(게이트웨이 서버 자체는 listen하지 않음)
// P4(Master msg_8a371911d05f): 기동 복구 보류면 정상 핸들러를 켜지 않는다 — 시작 리스너가 상태 확인(고정 문구·ready false)·OPTIONS만, 나머지 503
if (bootGate.open) owner.activate(gateway.listeners("request")[0]);
initGuard.uninstall();
logLine(`AI 무료음악 자동화 엔진 ${VERSION} — 연결 문 http://127.0.0.1:${GATEWAY_PORT}  · ${device.mode}`);
logLine(`  🎚️ 음질: ${profile.label}${vramGb ? ` (그래픽 메모리 ${vramGb}GB)` : ""} · MP3 변환 ${ffmpeg ? "가능" : "불가(ffmpeg 없음 — FLAC 원음만)"}`);
if (yue2.ok) logLine(`  🎛️ 비상업용 음악 엔진 YuE2 사용 가능 — ${yue2.profile.label}`);
if (pyOk.length) logLine(`  🎛️ 추가 음악 엔진 사용 가능 — ${pyOk.map((id) => pyEngine(id).name).join(", ")} (처음 고를 때 받음)`);
// 보류 중에는 연결(페어링)도 받지 않으므로 연결 코드를 보이지 않는다
gatewayOpen = bootGate.open;
if (gatewayOpen && pendingPairCode) showPairCode(pendingPairCode);

let child = null;
let restarting = false;
let moving = false; // 모델 저장 폴더를 옮기는 중(0.5.0)
let aceStarting = false; // ACE-Step을 켜는 중(이때 YuE2를 띄우면 그래픽 메모리가 겹친다)
let yue2Pausing = false; // YuE2 때문에 ACE-Step을 잠시 끈 상태
let yue2Running = false;
let installedDir = process.env.FMS_ACESTEP_DIR || "";

/** 윈도우에서 uv run이 띄운 파이썬까지 함께 끈다 */
function killTree(c) {
  if (!c || c.exitCode != null) return Promise.resolve();
  return new Promise((resolve) => {
    c.once("exit", () => resolve());
    if (process.platform === "win32") spawn("taskkill", ["/pid", String(c.pid), "/T", "/F"], { windowsHide: true });
    else c.kill();
    setTimeout(resolve, 10_000);
  });
}

// 음악 엔진(ACE-Step)이 화면에 쓰는 내용 — 곡을 못 만들었을 때 이유를 찾을 수 있게 데이터 폴더에 남긴다(켤 때마다 새로).
const aceLogFile = path.join(dataDir, "acestep-log.txt");
let aceLog = null;
// 0.7.6: 음악 엔진 출력에서 마지막 파이썬 오류 줄을 기억해 「꺼졌습니다」 이유에 붙인다
let aceLastError = "";
const writeAceLog = (d) => {
  aceLog?.write(d);
  for (const line of String(d).split(/\r?\n/)) {
    const c = pyErrorCause(line) || (/^(usage: |error: |.*: error: )/.test(line.trim()) ? line.trim().slice(0, 300) : "");
    if (c) aceLastError = c;
  }
};
const aceCause = () => (aceLastError ? ` — ${aceLastError}` : "");

/** 지금 구성(profile)으로 음악 엔진(ACE-Step)을 띄우고 준비될 때까지 기다린다 */
async function startMusicEngine() {
  aceStarting = true;
  try {
    await startMusicEngineInner();
  } finally {
    aceStarting = false;
    void queue.pump(); // 기다리던 작업이 있으면 이어서 만든다(실패했어도 YuE2 작업은 돌 수 있다)
    void scopedQueue.pump();
  }
}

async function startMusicEngineInner() {
  state.ready = false;
  state.error = "";
  aceLog?.end();
  aceLog = createWriteStream(aceLogFile, { flags: "w" });
  aceLog.write(`# ${new Date().toISOString()} · 엔진 ${VERSION} · 구성 ${profile.label}\n`);
  aceLastError = "";
  // 예전 엔진이 남긴 음악 엔진 서버를 먼저 끈다(그래픽 메모리를 잡고 있을 수 있음). 내부 번호는 실행마다 비어 있는 번호라 부딪히지 않는다.
  const stale = killStaleAcestep();
  if (stale.length) {
    logLine(`… 예전 엔진이 남긴 음악 엔진을 정리했습니다(PID ${stale.join(", ")})`);
    await new Promise((r) => setTimeout(r, 1500));
  }
  if (process.env.FMS_ACESTEP_DIR && process.env.FMS_PYTHON) {
    state.stage = "음악 엔진 켜는 중";
    const dir = process.env.FMS_ACESTEP_DIR;
    child = spawn(process.env.FMS_PYTHON, ["-c", "from acestep.api_server import main; main()"], {
      cwd: dir,
      windowsHide: true,
      env: {
        ...process.env,
        ...PYTHON_UTF8_ENV,
        PYTHONPATH: dir,
        ACESTEP_API_HOST: "127.0.0.1",
        ACESTEP_API_PORT: String(ACESTEP_PORT),
        ACESTEP_API_KEY: acestepKey,
        ACESTEP_DEVICE: device.device,
        ...profileEnv(profile),
      },
    });
    child.stdout.on("data", writeAceLog);
    child.stderr.on("data", writeAceLog);
  } else {
    installedDir = await ensureInstalled(heavyDir, { onStage: (s) => ((state.stage = s), logLine(`… ${s}`)) });
    state.stage = "음악 엔진 켜는 중";
    child = launch(installedDir, { port: ACESTEP_PORT, apiKey: acestepKey, device: device.device, profile }, writeAceLog);
  }
  child.on("exit", (code) => {
    if (restarting || yue2Pausing) return;
    state.ready = false;
    state.stage = "멈춤";
    state.error = `음악 엔진이 멈췄습니다(코드 ${code})${aceCause()}. 엔진을 다시 실행해 주세요. 자세한 이유: ${aceLogFile}`;
    logLine(`⚠ ${state.error}`);
  });
  // 켜는 동안 모델을 받으면 엔진 상태에도 받는 크기를 보인다
  const missingGb = missingModelGb(profile, await listInstalledModels(checkpointsDir));
  const stopWatch = missingGb
    ? watchGrowth(checkpointsDir, (b) => (state.stage = progressText("음악 모델 받는 중(처음 한 번)", b, missingGb)))
    : () => {};
  const ok = await waitHealthy(ACESTEP_PORT, { alive: () => child.exitCode == null && child.signalCode == null }).finally(stopWatch);
  if (ok === "exited") {
    await new Promise((r) => setTimeout(r, 500)); // 마지막 출력이 들어올 시간
    throw new Error(`음악 엔진이 켜지는 중에 꺼졌습니다(코드 ${child.exitCode ?? child.signalCode})${aceCause()}. 자세한 이유: ${aceLogFile}`);
  }
  if (!ok) throw new Error(`음악 엔진이 3분 안에 켜지지 않았습니다${aceCause()}. 자세한 이유: ${aceLogFile}`);
  // 다른 음악 엔진이 대신 대답했을 수 있다 — 우리가 띄운 음악 엔진이 살아 있어야 준비된 것
  await new Promise((r) => setTimeout(r, 2000));
  if (child.exitCode != null) throw new Error(`음악 엔진이 켜지자마자 꺼졌습니다(코드 ${child.exitCode}). 자세한 이유: ${aceLogFile}`);
  state.ready = true;
  state.stage = "준비됨";
}

/**
 * 음악 모델 구성 바꾸기 — 저장하고 음악 엔진을 새 구성으로 다시 켠다(새 모델은 첫 생성 때 받음).
 * @returns {Promise<{ ok: true, quality: object } | { ok: false, error: string, status: number }>}
 */
async function setQuality(tierId) {
  if (bootHeld()) return { ok: false, status: 409, error: BOOT_HOLD_MESSAGE }; // P4: 기동 복구 보류 중 — 음질 저장·엔진 다시 켜기 0
  if (restarting) return { ok: false, status: 409, error: moving ? "모델 폴더를 옮기는 중입니다. 끝난 뒤 다시 시도해 주세요." : "구성을 바꾸는 중입니다. 잠시 뒤 다시 시도해 주세요." };
  if (yue2Pausing) return { ok: false, status: 409, error: "다른 음악 엔진으로 곡을 만드는 중입니다. 끝난 뒤 다시 시도해 주세요." };
  const report = await systemReport();
  const opt = report.options.find((o) => o.id === tierId);
  if (!opt) return { ok: false, status: 400, error: "없는 구성입니다." };
  if (!opt.supported) return { ok: false, status: 400, error: opt.reason };
  try {
    await saveEngineSettings({ tier: opt.id });
  } catch {
    return { ok: false, status: 409, error: SETTINGS_HOLD_MESSAGE }; // P2: 손상·읽기 실패면 덮지 않고 구성도 바꾸지 않음
  }
  if (opt.id === profile.id && state.ready) return { ok: true, quality: { ...profile, vramGb, ffmpeg } };
  const { supported, recommended, installed, reason, ...tier } = opt;
  profile = tier;
  logLine(`🎚️ 음질 구성 바꾸는 중: ${profile.label}`);
  restarting = true;
  state.ready = false;
  state.stage = "구성 바꾸는 중";
  (async () => {
    try {
      await killTree(child);
      restarting = false;
      await startMusicEngine();
      logLine(`✔ 새 구성으로 준비됨 — ${profile.label}`);
    } catch (err) {
      restarting = false;
      state.stage = "오류";
      state.error = err.message;
      logLine(`⚠ ${err.message}`);
    }
  })();
  return { ok: true, quality: { ...profile, vramGb, ffmpeg } };
}

// 엔진을 끌 때(Ctrl+C·창 닫기) 음악 엔진(python)도 함께 끈다 — 남으면 다음 엔진이 내부 번호를 못 잡는다.
const killChildNow = () => {
  if (!child || child.exitCode != null) return;
  if (process.platform === "win32") spawnSync("taskkill", ["/PID", String(child.pid), "/T", "/F"], { windowsHide: true });
  else child.kill();
};
process.on("exit", killChildNow);
for (const sig of ["SIGINT", "SIGTERM", "SIGHUP", "SIGBREAK"]) process.on(sig, () => process.exit(0));

// ▼ 기동 마무리 구간(P4-HOLD, tests/bootRecovery.test.mjs가 이 구간을 그대로 실행)
// 보류면 장치와 상관없이 고정 보류 상태만 — 도구 받기·설치·음악 시작·남은 음악 엔진 끄기 0
if (bootHeld()) {
  state.stage = BOOT_HOLD_STAGE;
  state.error = BOOT_HOLD_MESSAGE;
  logLine("⚠ 폴더 상태 확인이 끝나지 않아 도구 받기·음악 엔진 켜기를 멈춰 두었습니다.");
} else if (!device.supported) {
  state.stage = "미지원";
  state.error = device.reason;
  logLine(`⚠ ${device.reason}`);
} else {
  // 도구 받기 — uv는 꼭 필요(없으면 음악 엔진을 설치 못 함), ffmpeg는 없으면 MP3만 못 함(FLAC 원음은 됨)
  const onStage = (s) => ((state.stage = s), logLine(`… ${s}`));
  try {
    if (!hasUv()) await ensureTools(dataDir, ["uv"], { onStage });
  } catch (err) {
    logLine(`⚠ 파이썬 도구(uv)를 받지 못했습니다: ${err.message}`);
  }
  try {
    if (!ffmpeg) await ensureTools(dataDir, ["ffmpeg"], { onStage });
  } catch (err) {
    logLine(`⚠ MP3 변환 도구를 받지 못했습니다(FLAC 원음은 그대로 됩니다): ${err.message}`);
  }
  useTools(dataDir);
  ffmpeg = hasFfmpeg();
  try {
    await startMusicEngine();
    logLine("✔ 준비됨 — 사이트에서 노래를 만들 수 있습니다.");
    logLine(`  💾 저장 폴더: ${library.dir}  (사이트 「내 PC 엔진」 화면에서 바꿀 수 있음)`);
  } catch (err) {
    state.stage = "오류";
    state.error = err.message;
    logLine(`⚠ ${err.message}`);
  }
}
// ▲ 기동 마무리 구간
} else {
  try {
    const readUnderClaim = async (read) => {
      startupReadAuthority.requireCurrent();
      try {
        return await read();
      } finally {
        startupReadAuthority.requireCurrent();
      }
    };
    const config = await readUnderClaim(() => resolveStartupProductRead(startupReadConfig, {
      dataDir,
      lstat: (...args) => readUnderClaim(() => fsLstat(...args)),
      realpath: (...args) => readUnderClaim(() => fsRealpath(...args)),
    }));
    startupReadAuthority.requireCurrent();
    if (config) {
      const adapter = createStartupOwnerReadAdapter(config);
      const probe = {};
      for (const method of ["lookup", "list", "read"]) {
        const read = adapter[method].bind(adapter);
        probe[method] = (...args) => readUnderClaim(() => read(...args));
      }
      await readUnderClaim(() => readStartupBoundary({ listening: true, parentId: config.parentId, name: "FreeMusicEngine", probe }));
    }
  } catch {
    // 관측 실패도 초기화 전 보류 상태로 처리한다.
  } finally {
    startupReadAuthority.stop(true);
  }
  state.ready = false;
  state.stage = "기동 상태 확인 필요";
  state.error = "엔진 데이터 폴더의 초기화 조건을 확인할 때까지 시작을 보류합니다.";
  initGuard.uninstall();
}
