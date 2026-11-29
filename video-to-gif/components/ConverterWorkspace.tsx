"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { etaSeconds, etaText } from "@/lib/eta";
import Link from "next/link";
import {
  Film,
  Download,
  Eye,
  FileVideo,
  RotateCcw,
  Trash2,
  UploadCloud,
  Sparkles,
  Zap,
  ShieldCheck,
  Cpu,
  BookOpen,
  ArrowRight,
  Layers,
  CheckCircle2,
  X,
  Play,
  ShoppingBag
} from "lucide-react";
import { FFmpeg } from "@ffmpeg/ffmpeg";
import { createZip, uniqueNames } from "@/lib/zip";
import { APP_VERSION } from "@/lib/version";
import TrimBar from "@/components/TrimBar";
import ScreenRecorder from "@/components/ScreenRecorder";
import { SCRATCH_FILES, gifCanvas, gifOutputError, gifPaletteGen, gifScaleFilter, stepExitError, videoInfoPatch, videoInputArgs } from "@/lib/gifArgs";
import { CANDIDATES, MAX_OUTPUT_BYTES, canSinglePass, nextCandidateIndex, progressRatio, runLadder } from "@/lib/gifLadder";
import { LocalRendererPool, checkRendererUpdate, detectLocalRenderer, localSlots, type RendererStatus, type RendererUpdate } from "@/lib/localRenderer";
import { ACCEPT, pickFiles, skippedNote } from "@/lib/videoFiles";
import { openShopInbox } from "@/lib/shopInbox";
import { shopSizeError } from "@/lib/shopPayload";
import { fetchFile, toBlobURL } from "@ffmpeg/util";

type Job = {
  id: string;
  name: string;
  size: number;
  file?: File;
  status: "ready" | "processing" | "done" | "error";
  progress: number;
  // v1.28: 변환을 시작한 시각(남은 시간 어림)
  startedAt?: number;
  outputSize?: number;
  // v1.19: 8MiB에 맞추려고 사다리 끝 단계에서 초당 장면 수를 낮췄으면 그 값(완료 줄에 표시)
  loweredFps?: number;
  error?: string;
  downloadUrl?: string;
  // v1.11: 구간 자르기(초, 빈칸이면 처음·끝). 영상 길이는 파일을 넣을 때 브라우저가 읽는다.
  duration?: number;
  trimStart: string;
  trimEnd: string;
  // v1.12: 대기 목록에 보여 줄 첫 장면(작은 JPEG data: 주소). 브라우저가 못 읽는 영상은 비어 있고 번호 칸을 보여 준다.
  thumbnail?: string;
  // v1.15: 세로/가로 비율 — 한 번에 만들기의 메모리 어림에 쓴다(못 읽으면 비어 있음)
  aspect?: number;
  // MOV-GIF-FIXED-CANVAS: 첫 장면 크기(정수) — GIF 출력 캔버스(가로·세로)를 정한다. 못 읽으면 비어 있고 기존 필터로 만든다.
  dims?: { width: number; height: number };
};

const THUMB_WIDTH = 160;

/**
 * 파일의 영상 길이(초)와 첫 장면 썸네일을 브라우저 video 요소로 읽는다. 못 읽은 값은 undefined.
 * 맨 첫 장면은 검은 화면인 경우가 많아 0.1초(짧은 영상은 길이의 절반) 지점을 그린다.
 */
function readVideoInfo(file: File): Promise<{ duration?: number; thumbnail?: string; aspect?: number; dims?: { width: number; height: number } }> {
  return new Promise((resolve) => {
    const url = URL.createObjectURL(file);
    const video = document.createElement("video");
    video.preload = "auto";
    video.muted = true;
    video.playsInline = true;
    let duration: number | undefined;
    let aspect: number | undefined;
    let dims: { width: number; height: number } | undefined;
    let finished = false;
    const done = (thumbnail?: string) => {
      if (finished) return;
      finished = true;
      clearTimeout(timer);
      URL.revokeObjectURL(url);
      resolve({ duration, thumbnail, aspect, dims });
    };
    // 장면을 못 그리는 영상(코덱 미지원 등)에서 멈추지 않게 길이만이라도 돌려준다
    const timer = setTimeout(() => done(), 8000);
    video.onloadedmetadata = () => {
      duration = Number.isFinite(video.duration) ? video.duration : undefined;
      aspect = video.videoWidth && video.videoHeight ? video.videoHeight / video.videoWidth : undefined;
      dims = video.videoWidth && video.videoHeight ? { width: video.videoWidth, height: video.videoHeight } : undefined;
      // v1.26: 길이를 모르는 영상(화면 녹화본 등)은 0초로 옮기면 seeked가 안 와서 썸네일이 비므로 0.1초로 옮긴다
      video.currentTime = duration ? Math.min(0.1, duration / 2) : 0.1;
    };
    video.onseeked = () => {
      try {
        if (!video.videoWidth || !video.videoHeight) return done();
        const canvas = document.createElement("canvas");
        canvas.width = THUMB_WIDTH;
        canvas.height = Math.max(1, Math.round((video.videoHeight / video.videoWidth) * THUMB_WIDTH));
        canvas.getContext("2d")!.drawImage(video, 0, 0, canvas.width, canvas.height);
        done(canvas.toDataURL("image/jpeg", 0.7));
      } catch {
        done();
      }
    };
    video.onerror = () => done();
    video.src = url;
  });
}

/** 구간 입력값을 ffmpeg 입력 옵션으로 바꾼다. 잘못된 값이면 오류 문구를 돌려준다. */
function trimArgs(job: Job): { args: string[]; error?: string } {
  const start = job.trimStart.trim() === "" ? 0 : Number(job.trimStart);
  const end = job.trimEnd.trim() === "" ? undefined : Number(job.trimEnd);
  if (!Number.isFinite(start) || start < 0) return { args: [], error: "시작 시간이 올바르지 않습니다." };
  if (end !== undefined && (!Number.isFinite(end) || end <= start)) {
    return { args: [], error: "끝 시간은 시작 시간보다 커야 합니다." };
  }
  if (job.duration !== undefined && start >= job.duration) {
    return { args: [], error: "시작 시간이 영상 길이보다 깁니다." };
  }
  const args: string[] = [];
  if (start > 0) args.push("-ss", String(start));
  if (end !== undefined) args.push("-t", String(end - start));
  return { args };
}

const MAX_FILES = 20;
const MAX_FILE_BYTES = 200 * 1024 * 1024;
const STATUS_LABEL: Record<Job["status"], string> = {
  ready: "변환 준비",
  processing: "WASM 인코딩 중",
  done: "변환 완료",
  error: "오류 발생"
};
const TOO_BIG_MESSAGE = "8MiB 이하로 줄이지 못했습니다(20fps까지 낮춰도 넘음). 구간을 짧게 고르거나 가로폭을 줄인 뒤 ↺(재시도)를 눌러 주세요.";
// v1.20: 내 PC 변환에서 「너무 큼」은 렌더러 고장이 아니므로 브라우저 변환으로 다시 하지 않는다(같은 결과·긴 시간).
class TooBigError extends Error {}
const CORE_VERSION = "0.12.6";
const CORE_BASE_URL = `https://cdn.jsdelivr.net/npm/@ffmpeg/core@${CORE_VERSION}/dist/umd`;

// 화질 단계 사다리(CANDIDATES)·8MiB 상한·건너뛰기 계산은 lib/gifLadder.ts (v1.15)

function formatBytes(bytes: number) {
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / 1024 / 1024).toFixed(2)} MB`;
}

export default function ConverterWorkspace() {
  const [jobs, setJobs] = useState<Job[]>([]);
  const [fps, setFps] = useState<40 | 50>(40);
  const [width, setWidth] = useState(560);
  const [previewJob, setPreviewJob] = useState<Job | null>(null);
  // v1.13: 구간 막대의 장면 미리보기를 연 줄(한 번에 하나만 — 영상 여러 개를 동시에 열지 않음)
  const [scenePreviewId, setScenePreviewId] = useState<string | null>(null);
  // v1.14: 상세페이지로 보내기 — 줄마다 안내 문구, 이전 보내기의 메시지 대기는 새로 보낼 때 정리
  const [sendNotes, setSendNotes] = useState<Record<string, string>>({});
  const sendCleanupRef = useRef<(() => void) | null>(null);
  // v1.18(G-23-02·03): 넣지 않은 파일 안내 한 줄, 끌어 놓는 중 표시
  const [addNote, setAddNote] = useState("");
  const [dragging, setDragging] = useState(false);

  const totalBytes = useMemo(() => jobs.reduce((sum, job) => sum + job.size, 0), [jobs]);

  // G-23-06: 미리보기 창은 Esc로도 닫는다(「닫기」 버튼과 같음)
  useEffect(() => {
    if (!previewJob) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setPreviewJob(null);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [previewJob]);
  const ffmpegRef = useRef<FFmpeg | null>(null);
  const loadingRef = useRef<Promise<FFmpeg> | null>(null);

  // v1.20: 「⚡ 내 PC 고속 변환」 — 확장·렌더러·ffmpeg가 있으면 PC에서, 없거나 실패하면 지금처럼 브라우저에서 변환
  const [renderer, setRenderer] = useState<RendererStatus | "checking">("checking");
  const [rendererNote, setRendererNote] = useState("");
  // v1.21: 압축 해제 설치라 자동 업데이트가 없어, 설치된 판이 옛 판이면 화면이 알려 준다(최소 판보다 옛 판이면 PC 변환을 쓰지 않음)
  const [rendererUpdate, setRendererUpdate] = useState<RendererUpdate | null>(null);
  async function checkRenderer() {
    setRenderer("checking");
    const status = await detectLocalRenderer();
    setRendererUpdate(await checkRendererUpdate(status));
    setRenderer(status);
  }
  useEffect(() => {
    void checkRenderer();
  }, []);
  const rendererReady = renderer !== "checking" && renderer.kind === "ready" && !rendererUpdate?.blocked;
  const rendererOs = renderer !== "checking" && "os" in renderer ? renderer.os : "unknown";

  // v1.26(V4): 화면 녹화본은 knownDuration(녹화한 초)을 함께 받는다 — 녹화본(WEBM)은 길이 정보가 비어 있는 경우가 많다.
  function addFiles(files: FileList | File[] | null, knownDuration?: number) {
    if (!files) return;
    // v1.18: 영상 형식만, 200MB 이하, 중복 아님, 20개 안 — 뺀 파일은 이유별로 한 줄 안내
    const picked = pickFiles(Array.from(files), jobs, MAX_FILE_BYTES, Math.max(0, MAX_FILES - jobs.length));
    const incoming = picked.accepted;
    setAddNote(skippedNote(picked, MAX_FILES));
    setJobs((current) => [
      ...current,
      ...incoming.map((file) => ({
        id: crypto.randomUUID(),
        file,
        name: file.name,
        size: file.size,
        status: "ready" as const,
        progress: 0,
        duration: knownDuration,
        trimStart: "",
        trimEnd: ""
      })),
    ].slice(0, MAX_FILES));
    // v1.11: 영상 길이를 읽어 구간 입력 옆에 보여 준다(같은 File 객체로 같은 줄을 찾음). v1.12: 첫 장면 썸네일도 함께.
    for (const file of incoming) {
      // MOV-GIF-FIXED-CANVAS 보완: 길이·썸네일이 없어도 첫 장면 크기는 남긴다(lib/gifArgs.ts videoInfoPatch)
      void readVideoInfo(file).then((info) => {
        const patch = videoInfoPatch(info, knownDuration);
        if (!patch) return;
        setJobs((current) =>
          current.map((j) => (j.file === file ? { ...j, ...patch } : j))
        );
      });
    }
  }

  function updateTrim(id: string, field: "trimStart" | "trimEnd", value: string) {
    setJobs((current) => current.map((j) => (j.id === id ? { ...j, [field]: value } : j)));
  }

  // v1.13: 구간 막대는 시작·끝을 함께 바꾼다.
  function setTrimRange(id: string, trimStart: string, trimEnd: string) {
    setJobs((current) => current.map((j) => (j.id === id ? { ...j, trimStart, trimEnd } : j)));
  }

  // v1.11: 완료된 GIF를 ZIP 하나로(공용 기준 코드 store-zip 사본 lib/zip.ts — 직접 고치지 말 것).
  async function downloadAllZip() {
    const done = jobs.filter((j) => j.status === "done" && j.downloadUrl);
    if (done.length < 2) return;
    const names = uniqueNames(done.map((j) => `${j.name.replace(/\.[^.]+$/, "")}.gif`));
    const entries = await Promise.all(
      done.map(async (j, i) => ({
        name: names[i],
        data: new Uint8Array(await (await fetch(j.downloadUrl!)).arrayBuffer()),
      }))
    );
    const zip = createZip(entries);
    const url = URL.createObjectURL(new Blob([zip.slice().buffer], { type: "application/zip" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = "gif-all.zip";
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 10_000);
  }

  /**
   * v1.14: 완료된 GIF를 상세페이지 「GIF 받기」 창으로 넘긴다(공용 gif-handoff, 서버를 거치지 않음).
   * 받는 창이 「준비됨」을 보내면 그때 파일을 보낸다 — 로그인을 거쳐 늦게 준비돼도, 다시 열려도 그대로 받는다.
   */
  function sendToShop(job: Job) {
    if (!job.downloadUrl) return;
    const note = (text: string) => setSendNotes((cur) => ({ ...cur, [job.id]: text }));
    sendCleanupRef.current?.();
    sendCleanupRef.current = null;
    // v1.33: 10MB 넘는 결과는 창을 열기 전에 막는다(받는 쪽도 같은 기준으로 거절).
    const tooBig = shopSizeError(job.outputSize ?? 0);
    if (tooBig) {
      note(tooBig);
      return;
    }
    const url = job.downloadUrl;
    // 이 화면 결과는 GIF — 형식·확장자는 결과 종류(GIF/WebP)에 맞춰 공용 shopPayload가 정한다.
    sendCleanupRef.current = openShopInbox(() => fetch(url).then((r) => r.blob()), `${job.name.replace(/\.[^.]+$/, "")}.gif`, note);
  }

  function remove(id: string) {
    setJobs((current) => {
      const job = current.find((j) => j.id === id);
      if (job?.downloadUrl) URL.revokeObjectURL(job.downloadUrl);
      return current.filter((j) => j.id !== id);
    });
    if (previewJob?.id === id) setPreviewJob(null);
    if (scenePreviewId === id) setScenePreviewId(null);
  }

  function retry(id: string) {
    setJobs((current) =>
      current.map((job) => (job.id === id ? { ...job, status: "ready", progress: 0, error: undefined } : job))
    );
  }

  async function getFFmpeg() {
    if (ffmpegRef.current) return ffmpegRef.current;
    if (!loadingRef.current) {
      loadingRef.current = (async () => {
        const ffmpeg = new FFmpeg();
        ffmpeg.on("log", ({ message }) => console.log("[ffmpeg]", message));
        await ffmpeg.load({
          coreURL: await toBlobURL(`${CORE_BASE_URL}/ffmpeg-core.js`, "text/javascript"),
          wasmURL: await toBlobURL(`${CORE_BASE_URL}/ffmpeg-core.wasm`, "application/wasm"),
        });
        ffmpegRef.current = ffmpeg;
        return ffmpeg;
      })().catch((error) => {
        // v1.11(D-47-01): 불러오기에 한 번 실패하면 다음 변환도 계속 실패하던 문제 — 다음 시도 때 다시 불러온다.
        loadingRef.current = null;
        throw new Error(
          `변환 엔진을 불러오지 못했습니다. 인터넷 연결을 확인하고 다시 시도해 주세요. (${error instanceof Error ? error.message : "알 수 없는 오류"})`
        );
      });
    }
    return loadingRef.current;
  }

  function finishJob(jobId: string, outputBytes: Uint8Array, usedFps: number) {
    // 2026-11-20(MOV-GIF-V4-EMPTY-OUTPUT): 비었거나 GIF가 아니면 오류 — 「완료 (0 KB)」·다운로드·상세페이지 보내기를 열지 않는다
    const bad = gifOutputError(outputBytes);
    if (bad) {
      setJobs((current) => current.map((j) => (j.id === jobId ? { ...j, status: "error", error: bad } : j)));
      return;
    }
    const blob = new Blob([outputBytes.slice().buffer], { type: "image/gif" });
    const downloadUrl = URL.createObjectURL(blob);
    setJobs((current) =>
      current.map((j) =>
        j.id === jobId
          ? { ...j, status: "done", progress: 100, outputSize: blob.size, downloadUrl, loweredFps: usedFps < fps ? usedFps : undefined }
          : j
      )
    );
  }

  /**
   * v1.20: 내 PC 렌더러로 변환 — 같은 사다리·같은 ffmpeg 필터, 단계를 여러 개 동시에(runLadder) 만든다.
   * 렌더러 문제면 오류를 던져 브라우저 변환으로 넘어가고, 끝까지 8MiB를 넘으면 TooBigError.
   */
  async function convertLocal(job: Job) {
    const setProgress = (value: number) =>
      setJobs((current) => current.map((j) => (j.id === job.id ? { ...j, progress: Math.min(99, Math.round(value)) } : j)));
    const startSec = job.trimStart.trim() === "" ? 0 : Number(job.trimStart);
    const endSec = job.trimEnd.trim() === "" ? job.duration : Number(job.trimEnd);
    const seconds = endSec !== undefined ? endSec - startSec : undefined;
    const pool = await LocalRendererPool.create(job.file!, localSlots(job.file!.size), (r) => setProgress(1 + r * 9));
    try {
      const results = new Map<number, Uint8Array>();
      let chain = { index: 0, attempt: 0 };
      const { index } = await runLadder(
        async (i) => {
          const c = CANDIDATES[i];
          const outWidth = Math.max(16, Math.floor(width * c.scale));
          // 2026-11-29 MOV-GIF-V4-RENDERER-FIX: 녹화 중 크기가 바뀌는 영상도 끝까지 — 브라우저 경로와 같은 첫 장면 기준 캔버스를 렌더러에 넘긴다
          const canvas = gifCanvas(outWidth, job.dims);
          const out = await pool.encode(
            {
              width: outWidth,
              fps: Math.min(fps, c.fps ?? fps),
              colors: c.colors,
              ...(startSec > 0 ? { start: startSec } : {}),
              ...(seconds !== undefined && seconds > 0 ? { duration: seconds } : {}),
              ...(canvas && canvas.height <= 8192 ? { canvasHeight: canvas.height } : {}),
            },
            (ratio) => {
              if (i === chain.index) setProgress(Math.min(85, 10 + chain.attempt * 25) + ratio * 24);
            }
          );
          results.set(i, out);
          return out.byteLength;
        },
        pool.size,
        (i, attempt) => {
          chain = { index: i, attempt };
          setProgress(Math.min(85, 10 + attempt * 25));
        }
      );
      if (index === -1) throw new TooBigError(TOO_BIG_MESSAGE);
      // 내 PC 렌더러 결과가 비었으면 오류를 던져 브라우저 변환으로 넘긴다(아래 convertOne의 기존 대체 흐름)
      const localBad = gifOutputError(results.get(index));
      if (localBad) throw new Error(localBad);
      finishJob(job.id, results.get(index)!, Math.min(fps, CANDIDATES[index].fps ?? fps));
    } finally {
      pool.close();
    }
  }

  async function convertOne(job: Job) {
    const trim = trimArgs(job);
    if (trim.error) {
      setJobs((current) => current.map((j) => (j.id === job.id ? { ...j, status: "error", error: trim.error } : j)));
      return;
    }
    setJobs((current) => current.map((j) => (j.id === job.id ? { ...j, status: "processing", progress: 1, startedAt: Date.now() } : j)));
    if (rendererReady) {
      try {
        await convertLocal(job);
        return;
      } catch (error) {
        if (error instanceof TooBigError) {
          setJobs((current) => current.map((j) => (j.id === job.id ? { ...j, status: "error", error: error.message } : j)));
          return;
        }
        console.warn("[local-renderer]", error);
        setRendererNote(
          `내 PC 변환에 실패해 이번 영상은 브라우저 변환으로 바꿨습니다. (${error instanceof Error ? error.message : "알 수 없는 오류"})`
        );
        setJobs((current) => current.map((j) => (j.id === job.id ? { ...j, progress: 1 } : j)));
      }
    }
    try {
      let ffmpeg = await getFFmpeg();
      setJobs((current) => current.map((j) => (j.id === job.id ? { ...j, progress: 5 } : j)));

      const dotIndex = job.file!.name.lastIndexOf(".");
      const ext = dotIndex > -1 ? job.file!.name.slice(dotIndex) : ".mp4";
      const inputName = `input${ext}`;
      await ffmpeg.writeFile(inputName, await fetchFile(job.file!));

      // v1.15: 진행률은 정수로(소수점 긴 숫자가 보이던 문제), 시도마다 25%씩 구간을 준다.
      const setProgress = (value: number) =>
        setJobs((current) =>
          current.map((j) => (j.id === job.id ? { ...j, progress: Math.min(99, Math.round(value)) } : j))
        );

      // 변환할 길이(구간을 고른 경우 그 길이) — 한 번에 만들기의 메모리 어림용
      const startSec = job.trimStart.trim() === "" ? 0 : Number(job.trimStart);
      const endSec = job.trimEnd.trim() === "" ? job.duration : Number(job.trimEnd);
      const seconds = endSec !== undefined ? endSec - startSec : undefined;

      // v1.16: 진행률 — 시도 안에서 지금 실행이 그릴 구간(두 번 방식은 색상표 앞 절반·GIF 뒤 절반)
      let phase = { from: 0, to: 1 };
      // v1.19: 단계마다 초당 장면 수가 다를 수 있다(사다리 끝 단계만 고른 값보다 낮음)
      let stepFps: number = fps;
      // MOV-GIF-FIXED-CANVAS: 첫 장면 크기로 출력 캔버스를 고정 — 녹화 중 크기가 바뀐 장면도 비율을 지켜 여백으로 맞춘다(lib/gifArgs.ts)
      const filterBase = (w: number) => gifScaleFilter(stepFps, w, gifCanvas(w, job.dims));
      // MOV-GIF-V4-WASM-PALETTE-CANDIDATE: 색상표 필터도 두 방식이 한 곳에서(캔버스가 있으면 마지막 장면 색까지 세게 — lib/gifArgs.ts)
      const paletteGen = (w: number, colors: number) => gifPaletteGen(colors, gifCanvas(w, job.dims));
      // 예전 방식: 색상표 만들기 → GIF 만들기(영상을 두 번 해석)
      // A2(맥미니 P2): 단계마다 종료코드를 확인 — 0이 아니면 그 단계 이름으로 실패(예전엔 결과를 그대로 읽어 0바이트 「완료」)
      const twoPass = async (w: number, colors: number) => {
        phase = { from: 0, to: 0.5 };
        const genCode = await ffmpeg.exec([
          ...videoInputArgs(trim.args, inputName),
          "-vf", `${filterBase(w)},${paletteGen(w, colors)}`,
          "palette.png",
        ]);
        const genErr = stepExitError(genCode, "palettegen");
        if (genErr) throw new Error(genErr);
        phase = { from: 0.5, to: 1 };
        const useCode = await ffmpeg.exec([
          ...videoInputArgs(trim.args, inputName), "-i", "palette.png",
          "-lavfi", `${filterBase(w)} [x]; [x][1:v] paletteuse=dither=sierra2_4a:diff_mode=rectangle`,
          "output.gif",
        ]);
        const useErr = stepExitError(useCode, "paletteuse");
        if (useErr) throw new Error(useErr);
        return 0;
      };
      // v1.15: 한 번에 만들기(영상을 한 번만 해석). 결과 화질은 예전 방식과 같은 필터.
      const singlePass = (w: number, colors: number) => {
        phase = { from: 0, to: 1 };
        return ffmpeg.exec([
          ...videoInputArgs(trim.args, inputName),
          "-lavfi",
          `${filterBase(w)},split[a][b];[a]${paletteGen(w, colors)}[p];[b][p]paletteuse=dither=sierra2_4a:diff_mode=rectangle`,
          "output.gif",
        ]);
      };

      let outputBytes: Uint8Array | null = null;
      // v1.15: 결과가 8MiB를 넘으면 넘은 비율로 필요한 단계를 어림해 한 번에 건너뛴다(lib/gifLadder.ts).
      for (let index = 0, attempt = 0; index !== -1; attempt++) {
        const candidate = CANDIDATES[index];
        stepFps = Math.min(fps, candidate.fps ?? fps);
        const base = Math.min(85, 10 + attempt * 25);
        setProgress(base);
        const scaledWidth = Math.max(1, Math.floor(width * candidate.scale));
        // A2: 앞 시도의 결과·색상표가 남아 다음 시도 결과로 잘못 읽히지 않게 지우고 시작
        for (const name of SCRATCH_FILES) await ffmpeg.deleteFile(name).catch(() => {});

        // v1.16: 출력 시간 기준 비율(lib/gifLadder.ts progressRatio)을 지금 구간에 그리고, 시도 안에서는 줄어들지 않게
        let shown = 0;
        const handler = (event: { progress: number; time: number }) => {
          const ratio = progressRatio(event, seconds);
          if (ratio === null) return; // v1.17: 색상표 단계의 「값 없음」은 무시(시도 시작 값 유지)
          const r = phase.from + ratio * (phase.to - phase.from);
          if (r <= shown) return;
          shown = r;
          setProgress(base + r * 24);
        };
        ffmpeg.on("progress", handler);
        try {
          let code: number | null = null;
          if (canSinglePass(scaledWidth, job.aspect, stepFps, seconds)) {
            try {
              code = await singlePass(scaledWidth, candidate.colors);
            } catch {
              // 메모리 부족 등으로 엔진이 멈추면 새로 불러와 예전 방식으로 다시 만든다.
              ffmpeg.off("progress", handler);
              ffmpeg.terminate();
              ffmpegRef.current = null;
              loadingRef.current = null;
              ffmpeg = await getFFmpeg();
              ffmpeg.on("progress", handler);
              await ffmpeg.writeFile(inputName, await fetchFile(job.file!));
            }
          }
          if (code !== 0) await twoPass(scaledWidth, candidate.colors);
        } finally {
          ffmpeg.off("progress", handler);
        }

        const bytes = (await ffmpeg.readFile("output.gif")) as Uint8Array;
        outputBytes = bytes;
        if (bytes.byteLength <= MAX_OUTPUT_BYTES) break;
        index = nextCandidateIndex(index, bytes.byteLength);
      }

      await ffmpeg.deleteFile(inputName).catch(() => {});
      await ffmpeg.deleteFile("palette.png").catch(() => {});
      await ffmpeg.deleteFile("output.gif").catch(() => {});

      if (!outputBytes) throw new Error("변환 결과를 읽지 못했습니다.");
      if (outputBytes.byteLength > MAX_OUTPUT_BYTES) throw new Error(TOO_BIG_MESSAGE);

      finishJob(job.id, outputBytes, stepFps);
    } catch (error) {
      // A2: 실패해도 엔진 안 임시 파일(입력·결과·색상표)을 정리한다(다음 변환이 남은 파일을 읽지 않게)
      const engine = ffmpegRef.current;
      if (engine) {
        for (const name of SCRATCH_FILES) await engine.deleteFile(name).catch(() => {});
        await engine.deleteFile(`input${job.file!.name.lastIndexOf(".") > -1 ? job.file!.name.slice(job.file!.name.lastIndexOf(".")) : ".mp4"}`).catch(() => {});
      }
      setJobs((current) =>
        current.map((j) =>
          j.id === job.id
            ? { ...j, status: "error", error: error instanceof Error ? error.message : "변환에 실패했습니다." }
            : j
        )
      );
    }
  }

  async function start() {
    const ready = jobs.filter((job) => job.status === "ready" && job.file);
    if (!ready.length) return;
    for (const job of ready) {
      await convertOne(job);
    }
  }

  const isConverting = jobs.some((j) => j.status === "processing");

  return (
    <main className="mx-auto max-w-6xl px-4 py-8 sm:px-8 space-y-8 text-[#f0f6fc]">
      {/* 1. 상단 히어로 스튜디오 배너 (시네마틱 헐리우드 REC 뷰파인더 적용) */}
      <div className="studio-hero rounded-3xl p-6 sm:p-8 border border-red-500/40 relative overflow-hidden">
        {/* 뷰파인더 코너 브래킷 */}
        <div className="viewfinder-corner-tl" />
        <div className="viewfinder-corner-tr" />
        <div className="viewfinder-corner-bl" />
        <div className="viewfinder-corner-br" />

        {/* 상단 시네마틱 타임코드 & 상태 바 */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#283342]/80 pb-3 font-mono text-[11px]">
          <div className="flex items-center gap-2">
            <span className="flex h-2.5 w-2.5 rounded-full bg-red-500 animate-ping" />
            <span className="font-extrabold text-red-400 tracking-wider">LIVE 🔴 REC STANDBY</span>
            <span className="text-gray-400 font-mono">00:00:00:00</span>
          </div>
          <div className="flex items-center gap-2 sm:gap-4 text-gray-400">
            <span className="text-red-400 font-bold">4K/FHD DUAL-ENGINE</span>
            <span className="hidden sm:inline">|</span>
            <span className="text-amber-400 font-semibold">10-STEP LADDER</span>
            <span className="hidden sm:inline">|</span>
            <span className="text-emerald-400 font-semibold">100% PRIVATE WASM</span>
          </div>
        </div>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-4">
          <div className="inline-flex items-center gap-2 rounded-full border border-red-500/40 bg-red-500/10 px-3.5 py-1 text-xs font-extrabold text-red-300">
            <Sparkles className="h-3.5 w-3.5 text-red-400" />
            AI 영상렌더 스튜디오 {APP_VERSION}
          </div>
          <div className="flex items-center gap-2">
            <Link
              href="/guide"
              className="inline-flex items-center gap-1.5 rounded-xl border border-red-500/30 bg-red-500/10 px-3.5 py-1.5 text-xs font-bold text-red-300 hover:bg-red-500/20 transition-colors shadow-sm"
            >
              <BookOpen className="h-3.5 w-3.5" />
              <span>📖 연동 & 사용 매뉴얼 보기</span>
            </Link>
          </div>
        </div>

        <div className="mt-4 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-white leading-snug">
              영상을 <span className="text-transparent bg-clip-text bg-gradient-to-r from-red-400 via-amber-300 to-yellow-200">초고속 고화질 렌더링</span>으로 즉시 변환하세요
            </h1>
            <p className="mt-2 text-xs sm:text-sm text-gray-300 max-w-2xl leading-relaxed">
              무설치 브라우저 WASM 엔진부터 3배 빠른 내 PC 하드웨어 가속까지 완벽 지원합니다.
              타임라인 정밀 구간 자르기와 10단계 지능형 사다리 최적화로 선명하고 가벼운 결과물을 완성하세요. (서버 무저장 프라이버시 보장)
            </p>
          </div>
          <div className="inline-flex items-center gap-2 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-3.5 py-2 text-xs font-bold text-emerald-300 shrink-0">
            <ShieldCheck className="h-4 w-4" />
            <span>100% Client-Side Engine</span>
          </div>
        </div>

        {/* 4단계 원스톱 파이프라인 인디케이터 배너 */}
        <div className="mt-6 grid grid-cols-2 sm:grid-cols-4 gap-2 pt-4 border-t border-[#283342]/70 text-[11px]">
          <div className="flex items-center gap-2 rounded-xl bg-[#090d13]/70 p-2.5 border border-[#283342]">
            <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-red-500/20 text-red-400 font-black">1</span>
            <span className="font-bold text-gray-300">영상 파일 드롭</span>
          </div>
          <div className="flex items-center gap-2 rounded-xl bg-[#090d13]/70 p-2.5 border border-[#283342]">
            <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-amber-500/20 text-amber-400 font-black">2</span>
            <span className="font-bold text-gray-300">0.1초 구간 자르기</span>
          </div>
          <div className="flex items-center gap-2 rounded-xl bg-[#090d13]/70 p-2.5 border border-[#283342]">
            <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-cyan-500/20 text-cyan-400 font-black">3</span>
            <span className="font-bold text-gray-300">마켓별 최적 프리셋</span>
          </div>
          <div className="flex items-center gap-2 rounded-xl bg-[#090d13]/70 p-2.5 border border-[#283342]">
            <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-emerald-500/20 text-emerald-400 font-black">4</span>
            <span className="font-bold text-gray-300">초고속 렌더 & 다운</span>
          </div>
        </div>
      </div>

      {/* 2. 3대 핵심 KPI 지표 카드 */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="kpi-card rounded-2xl p-4 sm:p-5 flex items-center gap-4">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-amber-500/15 text-amber-400 border border-amber-500/25">
            <Cpu className="h-5 w-5" />
          </div>
          <div>
            <div className="text-xs font-bold text-gray-400">엔진 아키텍처</div>
            <div className="text-sm font-extrabold text-white mt-0.5">WASM & PC 가속 듀얼 엔진</div>
            <div className="text-[11px] text-amber-400 mt-0.5">브라우저 로컬 & 하드웨어 직접 연산</div>
          </div>
        </div>

        <div className="kpi-card rounded-2xl p-4 sm:p-5 flex items-center gap-4">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-emerald-500/15 text-emerald-400 border border-emerald-500/25">
            <Zap className="h-5 w-5" />
          </div>
          <div>
            <div className="text-xs font-bold text-gray-400">용량 최적화</div>
            <div className="text-sm font-extrabold text-white mt-0.5">10단계 지능형 사다리</div>
            <div className="text-[11px] text-emerald-400 mt-0.5">무손실 팔레트 & 고화질 자동 탐색</div>
          </div>
        </div>

        <div className="kpi-card rounded-2xl p-4 sm:p-5 flex items-center gap-4">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-cyan-500/15 text-cyan-400 border border-cyan-500/25">
            <Layers className="h-5 w-5" />
          </div>
          <div>
            <div className="text-xs font-bold text-gray-400">일괄 렌더링 큐</div>
            <div className="text-sm font-extrabold text-white mt-0.5">최대 20개 동시 큐</div>
            <div className="text-[11px] text-cyan-400 mt-0.5">4K·FHD 대용량 원본 폭넓게 수용</div>
          </div>
        </div>
      </div>

      {/* 3. 메인 작업 레이아웃: 좌측 드롭존 & 큐 / 우측 옵션 패널 */}
      <section className="grid gap-6 lg:grid-cols-[1fr_340px]">
        {/* 좌측: 파일 드롭존 & 큐 리스트 */}
        <div className="space-y-6">
          {/* 드롭존 */}
          {/* v1.18(G-23-02): 끌어 놓기를 직접 받는다(없으면 브라우저가 파일을 열어 버림) */}
          <label
            onDragOver={(event) => {
              event.preventDefault();
              setDragging(true);
            }}
            onDragLeave={() => setDragging(false)}
            onDrop={(event) => {
              event.preventDefault();
              setDragging(false);
              addFiles(event.dataTransfer.files);
            }}
            className={`relative flex min-h-60 cursor-pointer flex-col items-center justify-center rounded-3xl border-2 border-dashed bg-[#161b22] p-8 text-center transition-all hover:border-amber-400/70 hover:bg-[#1f2937]/50 group overflow-hidden ${
              dragging ? "border-amber-400 bg-amber-500/10 scale-[1.01]" : "border-[#30363d]"
            }`}
          >
            {/* 드롭존 뷰파인더 코너 */}
            <div className="viewfinder-corner-tl" />
            <div className="viewfinder-corner-tr" />
            <div className="viewfinder-corner-bl" />
            <div className="viewfinder-corner-br" />

            <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-gradient-to-br from-amber-500/20 to-amber-700/10 text-amber-400 border border-amber-500/30 group-hover:scale-110 transition-transform shadow-lg shadow-amber-500/10">
              <UploadCloud className="h-8 w-8" />
            </div>
            <span className="text-base sm:text-lg font-extrabold text-white group-hover:text-amber-300 transition-colors">
              동영상 파일을 여기에 끌어놓거나 클릭하세요
            </span>
            <span className="mt-1.5 text-xs text-gray-400">
              파일당 최대 200MB · 최대 20개 일괄 큐 등록 · 100% 로컬 무저장
            </span>

            {/* 지원 포맷 마이크로 태그 뱃지 */}
            <div className="mt-4 flex flex-wrap items-center justify-center gap-1.5 text-[10px] font-mono font-bold">
              {["MP4", "MOV", "WEBM", "MKV", "AVI", "TS", "FLV"].map((fmt) => (
                <span key={fmt} className="rounded-md bg-[#0d1117] px-2 py-0.5 text-gray-400 border border-[#30363d] group-hover:border-amber-500/30 transition-colors">
                  {fmt}
                </span>
              ))}
            </div>

            <div className="mt-3.5 inline-flex items-center gap-1.5 rounded-full bg-[#0d1117] px-3.5 py-1 text-[11px] font-semibold text-amber-400 border border-amber-500/20">
              <Film className="h-3 w-3" />
              <span>촬영 원본 그대로 드래그하세요</span>
            </div>
            <input
              className="hidden"
              type="file"
              accept={ACCEPT}
              multiple
              onChange={(event) => {
                addFiles(event.target.files);
                event.target.value = "";
              }}
            />
          </label>
          {/* v1.26(V4): 다른 녹화 프로그램 없이 화면을 바로 녹화해 대기열에 넣는다 */}
          <div className="-mt-3">
            <ScreenRecorder
              onRecorded={(file, seconds) => addFiles([file], seconds)}
              disabled={jobs.length >= MAX_FILES}
            />
          </div>
          {addNote && (
            <p role="status" className="-mt-3 rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 py-2.5 text-xs text-amber-200">
              ⚠️ {addNote}
            </p>
          )}

          {/* 등록된 작업 큐 목록 */}
          <div className="rounded-3xl border border-[#30363d] bg-[#161b22] p-6 shadow-xl">
            <div className="mb-5 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <h2 className="text-base font-bold text-white">등록된 변환 대기열</h2>
                <span className="rounded-full bg-amber-500/20 px-2 py-0.5 text-xs font-bold text-amber-400 border border-amber-500/30">
                  {jobs.length}개
                </span>
              </div>
              <span className="text-xs text-gray-400">총 원본 용량: {formatBytes(totalBytes)}</span>
            </div>

            {jobs.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-[#30363d] bg-[#0d1117] py-12 text-center text-xs text-gray-400">
                <FileVideo className="mx-auto mb-3 h-8 w-8 text-gray-400" />
                아직 등록된 동영상이 없습니다. 상단 드롭존에 영상을 추가해 보세요.
              </div>
            ) : (
              <div className="space-y-3">
                {jobs.map((job, index) => (
                  <div
                    key={job.id}
                    className="rounded-2xl border border-[#30363d] bg-[#0d1117] p-4 transition-colors hover:border-[#484f58]"
                  >
                    {/* v1.14: 좁은 화면에서는 버튼 묶음이 아래 줄로 내려가고 크기 글자는 끊지 않는다 */}
                    <div className="flex flex-wrap items-center gap-3">
                      {job.thumbnail ? (
                        <span className="relative w-20 shrink-0 overflow-hidden rounded-xl border border-[#30363d] bg-black shadow-md">
                          {/* eslint-disable-next-line @next/next/no-img-element -- 브라우저에서 만든 data: 썸네일 */}
                          <img src={job.thumbnail} alt={`${job.name} 첫 장면`} className="block h-auto max-h-16 w-full object-cover" />
                          <span className="absolute left-1 top-1 rounded bg-black/80 px-1.5 py-0.5 text-[9px] font-mono font-bold leading-none text-amber-300 border border-amber-500/30">
                            {String(index + 1).padStart(2, "0")}
                          </span>
                          {job.duration !== undefined && (
                            <span className="absolute right-1 bottom-1 rounded bg-black/80 px-1 py-0.5 text-[9px] font-mono leading-none text-gray-300">
                              {job.duration.toFixed(1)}s
                            </span>
                          )}
                        </span>
                      ) : (
                        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#161b22] text-xs font-mono font-bold text-gray-400 border border-[#30363d]">
                          {String(index + 1).padStart(2, "0")}
                        </span>
                      )}
                      <div className="min-w-[10rem] flex-1">
                        <p className="truncate text-sm font-bold text-gray-200">{job.name}</p>
                        <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs">
                          <span className="whitespace-nowrap text-gray-400">{formatBytes(job.size)}</span>
                          {job.duration !== undefined && (
                            <span className="whitespace-nowrap text-gray-400">· 길이 {job.duration.toFixed(1)}초</span>
                          )}
                          <span className="text-gray-400">•</span>
                          {job.status === "done" ? (
                            <span className="inline-flex items-center gap-1 whitespace-nowrap font-bold text-emerald-400">
                              <CheckCircle2 className="h-3 w-3" />
                              완료 ({formatBytes(job.outputSize ?? 0)})
                            </span>
                          ) : job.status === "error" ? (
                            <span className="text-red-400 font-bold">{job.error ?? "오류"}</span>
                          ) : job.status === "processing" ? (
                            <span className="text-amber-400 font-bold animate-pulse">
                              인코딩 진행 중 ({job.progress}%)
                            </span>
                          ) : (
                            <span className="text-gray-400">{STATUS_LABEL[job.status]}</span>
                          )}
                          {job.status === "done" && job.loweredFps ? (
                            <span
                              className="whitespace-nowrap text-amber-300"
                              title="8MiB에 맞추려고 초당 장면 수를 낮췄습니다(재생 길이는 그대로). 더 부드럽게 하려면 구간을 짧게 골라 다시 변환하세요."
                            >
                              · {job.loweredFps}fps로 낮춤
                            </span>
                          ) : null}
                        </div>
                      </div>

                      {/* 액션 버튼 그룹 */}
                      <div className="ml-auto flex items-center gap-1.5">
                        {job.status === "done" && (
                          <>
                            {/* v1.14: 상세페이지 섹션으로 바로 보내기(내려받았다 다시 올리지 않게) */}
                            <button
                              onClick={() => sendToShop(job)}
                              className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border border-sky-500/40 bg-sky-500/15 px-3 py-2 text-xs font-bold text-sky-300 hover:bg-sky-500/25 transition-colors"
                              title="AI 상세페이지 자동화의 상품 섹션에 이 GIF를 바로 넣습니다"
                            >
                              <ShoppingBag className="h-3.5 w-3.5" />
                              <span>상세페이지로</span>
                            </button>
                            <button
                              onClick={() => setPreviewJob(job)}
                              className="rounded-lg border border-[#30363d] bg-[#161b22] p-2 text-gray-300 hover:border-amber-500/40 hover:text-amber-300 transition-colors"
                              title="미리보기"
                            >
                              <Eye className="h-4 w-4" />
                            </button>
                            <a
                              href={job.downloadUrl ?? "#"}
                              download={`${job.name.replace(/\.[^.]+$/, "")}.gif`}
                              className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg bg-amber-500/20 border border-amber-500/40 px-3 py-2 text-xs font-bold text-amber-300 hover:bg-amber-500/30 transition-colors"
                              title="다운로드"
                            >
                              <Download className="h-3.5 w-3.5" />
                              <span>다운로드</span>
                            </a>
                          </>
                        )}
                        {job.status === "error" && (
                          <button
                            onClick={() => retry(job.id)}
                            className="rounded-lg border border-[#30363d] bg-[#161b22] p-2 text-gray-300 hover:text-white"
                            title="재시도"
                          >
                            <RotateCcw className="h-4 w-4" />
                          </button>
                        )}
                        <button
                          onClick={() => remove(job.id)}
                          className="rounded-lg border border-[#30363d] bg-[#161b22] p-2 text-gray-400 hover:border-red-500/40 hover:text-red-400 transition-colors"
                          title="삭제"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </div>

                    {job.status === "done" && sendNotes[job.id] && (
                      <p className="mt-2 text-xs text-sky-300">🛍 {sendNotes[job.id]}</p>
                    )}

                    {/* v1.11: 구간 자르기 — 변환 전·오류 때만 고칠 수 있다(빈칸이면 처음부터 끝까지) */}
                    {(job.status === "ready" || job.status === "error") && (
                      <div className="mt-3 flex flex-wrap items-center gap-2 text-xs text-gray-400">
                        <span className="font-bold text-gray-300">✂️ 구간</span>
                        <label className="flex items-center gap-1">
                          시작
                          <input
                            type="number"
                            inputMode="decimal"
                            min={0}
                            step={0.1}
                            value={job.trimStart}
                            onChange={(e) => updateTrim(job.id, "trimStart", e.target.value)}
                            placeholder="0"
                            className="w-20 rounded-lg border border-[#30363d] bg-[#161b22] px-2 py-1 text-gray-200"
                          />
                          초
                        </label>
                        <label className="flex items-center gap-1">
                          끝
                          <input
                            type="number"
                            inputMode="decimal"
                            min={0}
                            step={0.1}
                            value={job.trimEnd}
                            onChange={(e) => updateTrim(job.id, "trimEnd", e.target.value)}
                            placeholder={job.duration !== undefined ? job.duration.toFixed(1) : "끝까지"}
                            className="w-20 rounded-lg border border-[#30363d] bg-[#161b22] px-2 py-1 text-gray-200"
                          />
                          초
                        </label>
                        <span>필요한 부분만 남기면 GIF가 가볍고 선명해집니다.</span>
                        {/* v1.13: 끌어서 고르는 구간 막대(길이를 읽은 영상만, 못 읽으면 숫자 칸만) */}
                        {job.duration !== undefined && job.duration > 0 && (
                          <TrimBar
                            file={job.file}
                            duration={job.duration}
                            trimStart={job.trimStart}
                            trimEnd={job.trimEnd}
                            onChange={(s, e) => setTrimRange(job.id, s, e)}
                            previewOpen={scenePreviewId === job.id}
                            onTogglePreview={() => setScenePreviewId((cur) => (cur === job.id ? null : job.id))}
                          />
                        )}
                      </div>
                    )}

                    {/* 진행률 바 (시네마틱 네온 글로우 렌더링 게이지) */}
                    {job.status === "processing" && (
                      <div className="mt-3.5 space-y-1">
                        <div className="flex items-center justify-between text-[11px] font-mono">
                          <span className="text-amber-400 flex items-center gap-1.5 font-bold">
                            <span className="h-2 w-2 rounded-full bg-amber-400 animate-ping" />
                            <span>초고속 렌더링 인코딩 중...</span>
                          </span>
                          <span className="text-amber-300 font-extrabold">{job.progress}% <span className="font-normal text-amber-200/80">· {etaText(etaSeconds(job.startedAt, job.progress, Date.now()))}</span></span>
                        </div>
                        <div className="h-2.5 overflow-hidden rounded-full bg-[#161b22] border border-amber-500/30 p-[1px]">
                          <div
                            className="h-full rounded-full bg-gradient-to-r from-amber-500 via-yellow-300 to-emerald-400 transition-all duration-300 shadow-[0_0_12px_rgba(245,158,11,0.6)]"
                            style={{ width: `${job.progress}%` }}
                          />
                        </div>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* 우측: 변환 옵션 설정 패널 */}
        <aside className="h-fit rounded-3xl border border-[#283342] bg-[#141a23] p-6 shadow-2xl space-y-6 backdrop-blur-md">
          <div className="flex items-center justify-between border-b border-[#283342] pb-4">
            <h2 className="text-base font-extrabold text-white flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-red-400" />
              <span>시네마틱 렌더 설정</span>
            </h2>
            <span className="rounded-full bg-red-500/15 border border-red-500/30 px-2.5 py-0.5 text-[10px] text-red-300 font-extrabold tracking-wider">
              REC RECORDER
            </span>
          </div>

          <div className="space-y-5">
            {/* 0. 오픈마켓 원클릭 최적화 프리셋 */}
            <div>
              <div className="mb-2 flex items-center justify-between text-xs font-bold text-gray-300">
                <span className="flex items-center gap-1.5 text-amber-300">
                  <ShoppingBag className="h-3.5 w-3.5" />
                  <span>원클릭 마켓 최적화 프리셋</span>
                </span>
                <span className="text-[10px] text-gray-400">클릭 즉시 적용</span>
              </div>
              <div className="grid grid-cols-2 gap-2 text-[11px]">
                <button
                  type="button"
                  onClick={() => {
                    setWidth(860);
                    setFps(40);
                  }}
                  className={`rounded-xl border p-2 text-left transition-all ${
                    width === 860 && fps === 40
                      ? "border-amber-400 bg-amber-500/20 text-white shadow-sm"
                      : "border-[#283342] bg-[#090d13] text-gray-400 hover:text-gray-200"
                  }`}
                >
                  <div className="font-extrabold text-amber-300">스마트스토어 20MB</div>
                  <div className="text-[10px] text-gray-400 mt-0.5">860px · 40fps 최적</div>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setWidth(780);
                    setFps(40);
                  }}
                  className={`rounded-xl border p-2 text-left transition-all ${
                    width === 780 && fps === 40
                      ? "border-red-400 bg-red-500/20 text-white shadow-sm"
                      : "border-[#283342] bg-[#090d13] text-gray-400 hover:text-gray-200"
                  }`}
                >
                  <div className="font-extrabold text-red-300">쿠팡 10MB 이하</div>
                  <div className="text-[10px] text-gray-400 mt-0.5">780px · 40fps 최적</div>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setWidth(560);
                    setFps(50);
                  }}
                  className={`rounded-xl border p-2 text-left transition-all ${
                    width === 560 && fps === 50
                      ? "border-cyan-400 bg-cyan-500/20 text-white shadow-sm"
                      : "border-[#283342] bg-[#090d13] text-gray-400 hover:text-gray-200"
                  }`}
                >
                  <div className="font-extrabold text-cyan-300">고화질 50FPS GIF</div>
                  <div className="text-[10px] text-gray-400 mt-0.5">560px · 초당 50장</div>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setWidth(480);
                    setFps(40);
                  }}
                  className={`rounded-xl border p-2 text-left transition-all ${
                    width === 480 && fps === 40
                      ? "border-emerald-400 bg-emerald-500/20 text-white shadow-sm"
                      : "border-[#283342] bg-[#090d13] text-gray-400 hover:text-gray-200"
                  }`}
                >
                  <div className="font-extrabold text-emerald-300">초경량 5MB</div>
                  <div className="text-[10px] text-gray-400 mt-0.5">480px · 빠른 로딩</div>
                </button>
              </div>
            </div>

            {/* 1. 프레임레이트 */}
            <div>
              <div className="mb-2 flex items-center justify-between text-xs font-bold text-gray-300">
                <span>프레임레이트 (FPS)</span>
                <span className="text-amber-400 font-extrabold">{fps} fps</span>
              </div>
              <div className="grid grid-cols-2 gap-2">
                {([40, 50] as const).map((value) => (
                  <button
                    key={value}
                    onClick={() => setFps(value)}
                    className={`rounded-xl border px-3 py-2.5 text-xs font-bold transition-all ${
                      fps === value
                        ? "border-red-400 bg-red-500/20 text-red-200 shadow-sm"
                        : "border-[#283342] bg-[#090d13] text-gray-400 hover:text-gray-200"
                    }`}
                  >
                    {value} fps {value === 40 ? "(표준 추천)" : "(고화질 스튜디오)"}
                  </button>
                ))}
              </div>
              <p className="mt-1.5 text-[11px] text-gray-400 leading-normal">
                일반 제품은 40fps 권장, 세밀한 패션/액체 질감은 50fps 권장
              </p>
            </div>

            {/* 2. 출력 너비 및 프리셋 */}
            <div>
              <div className="mb-2 flex justify-between text-xs font-bold text-gray-300">
                <span>출력 가로폭 (Width)</span>
                <span className="text-amber-300 font-extrabold">{width} px</span>
              </div>
              <input
                className="w-full accent-red-500 cursor-pointer"
                type="range"
                min="160"
                max="860"
                step="20"
                value={width}
                onChange={(event) => setWidth(Number(event.target.value))}
              />
              <div className="mt-2.5 grid grid-cols-3 gap-1.5 text-[11px]">
                <button
                  type="button"
                  onClick={() => setWidth(560)}
                  className={`rounded-lg border px-2 py-1 font-semibold transition-colors ${
                    width === 560
                      ? "border-red-400/80 bg-red-500/20 text-red-200"
                      : "border-[#283342] bg-[#090d13] text-gray-400 hover:text-gray-200"
                  }`}
                >
                  스탠다드 560px
                </button>
                <button
                  type="button"
                  onClick={() => setWidth(780)}
                  className={`rounded-lg border px-2 py-1 font-semibold transition-colors ${
                    width === 780
                      ? "border-red-400/80 bg-red-500/20 text-red-200"
                      : "border-[#283342] bg-[#090d13] text-gray-400 hover:text-gray-200"
                  }`}
                >
                  HD 780px
                </button>
                <button
                  type="button"
                  onClick={() => setWidth(860)}
                  className={`rounded-lg border px-2 py-1 font-semibold transition-colors ${
                    width === 860
                      ? "border-red-400/80 bg-red-500/20 text-red-200"
                      : "border-[#283342] bg-[#090d13] text-gray-400 hover:text-gray-200"
                  }`}
                >
                  와이드 860px
                </button>
              </div>
            </div>

            {/* 3. 자동 8MiB 사다리 안내 배너 */}
            <div className="rounded-2xl border border-red-500/30 bg-red-500/10 p-3.5 text-xs leading-relaxed text-red-200">
              <div className="font-bold flex items-center gap-1.5 text-red-300 mb-1">
                <CheckCircle2 className="h-3.5 w-3.5" />
                <span>8MiB 지능형 사다리 자동 적용</span>
              </div>
              결과가 8MiB를 넘으면 고른 구간 길이는 그대로 두고, 넘친 만큼 가로폭과 색상 수를 한 번에 낮춰 다시 만듭니다. 그래도 넘으면 마지막으로 초당 장면 수를 25·20fps로 낮춥니다.
            </div>

            {/* v1.20: 내 PC 고속 변환 상태 */}
            <div
              className={`rounded-2xl border p-3.5 text-xs leading-relaxed ${
                rendererReady ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-200" : "border-[#283342] bg-[#090d13] text-gray-300"
              }`}
            >
              <div className={`mb-1 flex items-center gap-1.5 font-bold ${rendererReady ? "text-emerald-300" : "text-gray-200"}`}>
                <Zap className="h-3.5 w-3.5" />
                <span>⚡ 내 PC 고속 변환</span>
                <button
                  type="button"
                  onClick={() => void checkRenderer()}
                  className="ml-auto rounded-md border border-[#283342] px-1.5 py-0.5 text-[10px] font-semibold text-gray-400 hover:text-white"
                >
                  다시 확인
                </button>
              </div>
              {renderer === "checking" ? (
                <span>확인 중입니다…</span>
              ) : renderer.kind === "ready" && rendererUpdate?.blocked ? (
                <span>
                  설치된 확장·렌더러가 너무 옛 판이라 지금은 브라우저에서 변환합니다. 아래 안내대로 업데이트해 주세요.
                </span>
              ) : renderer.kind === "ready" ? (
                <span>
                  사용 중 · PC의 ffmpeg {renderer.ffmpegVersion}로 변환합니다(브라우저보다 약 2~3배 빠름, 영상은 PC 밖으로 나가지 않음).
                </span>
              ) : renderer.kind === "no-host" ? (
                <span>
                  확장은 설치됐지만 PC 렌더러가 없습니다.{" "}
                  <Link href="/guide#local-renderer" className="font-bold text-amber-300 underline">렌더러 설치 방법</Link>
                </span>
              ) : renderer.kind === "no-ffmpeg" ? (
                <span>
                  PC에 ffmpeg가 없습니다. 렌더러 설치를 다시 실행해 주세요.{" "}
                  {rendererOs === "mac" ? (
                    <Link href="/guide#mac-ffmpeg" className="font-bold text-amber-300 underline">맥에 Homebrew가 없을 때 설치 방법</Link>
                  ) : (
                    <Link href="/guide#local-renderer" className="font-bold text-amber-300 underline">설치 방법</Link>
                  )}
                </span>
              ) : (
                <div className="space-y-2">
                  <span>
                    지금은 브라우저에서 변환합니다. 크롬 확장과 PC 렌더러를 한 번 설치하면 약 2~3배 빨라집니다(무료).{" "}
                    <Link href="/guide#local-renderer" className="font-bold text-amber-300 underline">설치 방법</Link>
                  </span>
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    <a
                      href="/downloads/local-renderer/gif-renderer-windows-latest.zip"
                      className="inline-flex items-center gap-1 rounded-md bg-amber-500/20 border border-amber-500/30 px-2 py-1 text-[11px] font-bold text-amber-300 hover:bg-amber-500/30"
                    >
                      <Download className="h-3 w-3" />
                      <span>윈도우 렌더러 받기</span>
                    </a>
                    <a
                      href="/downloads/local-renderer/gif-renderer-extension-latest.zip"
                      className="inline-flex items-center gap-1 rounded-md bg-cyan-500/20 border border-cyan-500/30 px-2 py-1 text-[11px] font-bold text-cyan-300 hover:bg-cyan-500/30"
                    >
                      <Download className="h-3 w-3" />
                      <span>확장 ZIP 받기</span>
                    </a>
                  </div>
                </div>
              )}
              {rendererUpdate?.ext && (
                <p className="mt-1.5 text-amber-200">
                  🔔 확장 새 버전 {rendererUpdate.ext.latest}이 있습니다(설치됨 {rendererUpdate.ext.installed}).{" "}
                  <a href="/downloads/local-renderer/gif-renderer-extension-latest.zip" className="font-bold underline">확장 ZIP 받기</a> → 기존 확장 폴더에 덮어쓰기 →
                  chrome://extensions에서 새로고침(↻).{" "}
                  <Link href="/guide#renderer-update" className="underline">업데이트 방법</Link>
                </p>
              )}
              {rendererUpdate?.host && (
                <p className="mt-1.5 text-amber-200">
                  🔔 PC 렌더러 새 버전 {rendererUpdate.host.latest}이 있습니다(설치됨 {rendererUpdate.host.installed}).{" "}
                  {rendererOs === "mac" ? (
                    <>터미널 설치 한 줄을 다시 실행해 주세요.</>
                  ) : (
                    <>
                      <a href="/downloads/local-renderer/gif-renderer-windows-latest.zip" className="font-bold underline">윈도우 렌더러 ZIP</a>을 다시 받아
                      install-windows.bat을 실행해 주세요.
                    </>
                  )}{" "}
                  <Link href="/guide#renderer-update" className="underline">업데이트 방법</Link>
                </p>
              )}
              {rendererNote && <p className="mt-1.5 text-amber-200">⚠️ {rendererNote}</p>}
            </div>

            {/* 4. 3D 엠보싱 헐리우드 레드 변환 실행 버튼 */}
            <button
              onClick={start}
              disabled={isConverting || !jobs.some((job) => job.status === "ready")}
              className="btn-3d-red w-full cursor-pointer rounded-2xl py-3.5 text-sm font-black disabled:cursor-not-allowed disabled:opacity-50 flex items-center justify-center gap-2"
            >
              {isConverting ? (
                <>
                  <div className="h-4 w-4 animate-spin rounded-full border-2 border-white border-t-transparent" />
                  <span>{rendererReady ? "⚡ 내 PC로 변환 중..." : "WASM 변환 인코딩 중..."}</span>
                </>
              ) : (
                <>
                  <Play className="h-4 w-4 fill-white" />
                  <span>초고속 렌더 시작 ({jobs.filter((j) => j.status === "ready").length}개 대기)</span>
                </>
              )}
            </button>
            {jobs.filter((j) => j.status === "done").length >= 2 && (
              <button
                onClick={() => void downloadAllZip()}
                className="btn-3d-gold mt-2 w-full cursor-pointer rounded-2xl py-3 text-sm font-black flex items-center justify-center gap-2"
              >
                <Download className="h-4 w-4" />
                <span>📦 완료된 GIF 전체 ZIP ({jobs.filter((j) => j.status === "done").length}개)</span>
              </button>
            )}
          </div>
        </aside>
      </section>

      {/* 4. 하단 상세페이지 GIF 실전 활용 3대 팁 안내 섹션 */}
      <section className="rounded-3xl border border-[#30363d] bg-[#161b22] p-6 sm:p-8 space-y-6">
        <div className="flex items-center gap-2.5">
          <BookOpen className="h-5 w-5 text-amber-400" />
          <h2 className="text-lg font-bold text-white">상세페이지 GIF 실전 활용 가이드</h2>
        </div>

        <div className="grid gap-6 md:grid-cols-3">
          <div className="rounded-2xl border border-[#30363d] bg-[#0d1117] p-5">
            <h3 className="text-sm font-bold text-amber-300 mb-2 flex items-center gap-2">
              <span className="flex h-5 w-5 items-center justify-center rounded-full bg-amber-500/20 text-[10px]">1</span>
              스마트스토어 본문 최적화
            </h3>
            <p className="text-xs text-gray-300 leading-relaxed">
              네이버 스마트스토어 에디터에 GIF를 삽입할 때는 가로폭 860px로 설정하는 것이 가장 선명하게 렌더링되며, 8MiB 이내로 등록 시 모바일 앱에서도 버벅임 없이 즉각 로딩됩니다.
            </p>
          </div>

          <div className="rounded-2xl border border-[#30363d] bg-[#0d1117] p-5">
            <h3 className="text-sm font-bold text-cyan-300 mb-2 flex items-center gap-2">
              <span className="flex h-5 w-5 items-center justify-center rounded-full bg-cyan-500/20 text-[10px]">2</span>
              쿠팡 상세페이지 로딩 순위
            </h3>
            <p className="text-xs text-gray-300 leading-relaxed">
              쿠팡은 이미지/GIF 용량이 10MB를 넘어가면 모바일 이탈률이 급증합니다. 780px 가로폭과 40fps 설정으로 5~7MB 수준의 고화질 GIF를 제작하여 체류 시간을 극대화하세요.
            </p>
          </div>

          <div className="rounded-2xl border border-[#30363d] bg-[#0d1117] p-5">
            <h3 className="text-sm font-bold text-emerald-300 mb-2 flex items-center gap-2">
              <span className="flex h-5 w-5 items-center justify-center rounded-full bg-emerald-500/20 text-[10px]">3</span>
              100% 브라우저 메모리 보관
            </h3>
            <p className="text-xs text-gray-300 leading-relaxed">
              변환된 GIF는 서버에 영구 저장되지 않고 브라우저 탭 메모리에만 임시 보관됩니다. 변환이 완료되면 즉시 다운로드 버튼을 눌러 로컬 PC에 저장하시기 바랍니다.
            </p>
          </div>
        </div>
      </section>

      {/* 5. GIF 인라인 미리보기 모달 */}
      {previewJob && previewJob.downloadUrl && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4">
          <div className="w-full max-w-2xl rounded-3xl border border-[#30363d] bg-[#161b22] p-6 shadow-2xl">
            <div className="flex items-center justify-between border-b border-[#30363d] pb-4 mb-4">
              <div className="flex items-center gap-2">
                <Film className="h-4 w-4 text-amber-400" />
                <h3 className="text-sm font-bold text-white truncate max-w-md">{previewJob.name} 미리보기</h3>
              </div>
              <button
                onClick={() => setPreviewJob(null)}
                className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#30363d] text-gray-400 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="flex flex-col items-center justify-center rounded-2xl bg-[#0d1117] p-4 border border-[#30363d]">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={previewJob.downloadUrl}
                alt={previewJob.name}
                className="max-h-[60vh] max-w-full rounded-lg object-contain shadow-lg"
              />
            </div>

            <div className="mt-4 flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
              <div className="text-xs text-gray-300 whitespace-nowrap">
                결과 용량: <span className="font-bold text-emerald-400">{formatBytes(previewJob.outputSize ?? 0)}</span>
              </div>
              <div className="ml-auto flex shrink-0 items-center gap-2 whitespace-nowrap">
                <button
                  onClick={() => setPreviewJob(null)}
                  className="rounded-xl border border-[#30363d] px-4 py-2 text-xs font-semibold text-gray-300 hover:bg-[#1f2937]"
                >
                  닫기
                </button>
                <a
                  href={previewJob.downloadUrl}
                  download={`${previewJob.name.replace(/\.[^.]+$/, "")}.gif`}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-amber-500 px-4 py-2 text-xs font-bold text-slate-950 hover:bg-amber-400"
                >
                  <Download className="h-3.5 w-3.5" />
                  <span>다운로드</span>
                </a>
              </div>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
