"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Copy, Download, Film, Search, Mic, Music, Pause, Play, RotateCcw, Save, ScanLine, Square, Trash2, Upload } from "lucide-react";
import { Hero } from "@/components/ui/Hero";
import { Busy, Message } from "@/components/ui/Message";
import { api, timeAgo, toMsg, type Item, type Msg } from "@/components/ui/api";
import { useMedia } from "@/components/ui/useMedia";
import { useAudio } from "@/components/ui/useAudio";
import { createClient } from "@/lib/supabase/client";
import { sceneVoice } from "@/lib/freeVoice";
import { FreeTtsError, loadFreeTts } from "@/lib/freeTts/engine";
import { FREE_TTS_LICENSE_URL } from "@/lib/freeTts/protocol";
import { freeTtsAgreed, loadVoicePref, samePref, saveVoicePref, setFreeTtsAgreed, withVoicePref, type VoicePref } from "@/lib/voicePref";
import { sceneVoices, type ShortsScript, type Voice } from "@/lib/script";
import { CAPTION_STYLES, DEFAULT_TTS, LOUDNESS_TARGET, TTS_MODELS, TTS_VOICES, normalizeAudio, speedRange, type AudioSettings } from "@/lib/voice";
import type { LoudnessReport } from "@/lib/audio/loudness";
import { captionInSafeArea, maxCaptionWidth, minSafeCaptionY } from "@/lib/safeArea";

// 2026-11-25 M2-1-UI: 완성 카드 소리 크기 한 줄 — 인코딩 전 최종 혼합 기준(MP4 실측 아님), 실제 값만
const UNMEASURABLE_TEXT: Record<string, string> = { silent: "소리가 없거나 너무 작음", short: "소리가 0.4초보다 짧음", rate: "지원하지 않는 표본률", channels: "지원하지 않는 채널 수", length: "채널 길이가 다름", nonfinite: "소리 값 오류" };
function loudnessLine(r: LoudnessReport): string {
  if (r.kind === "unmeasurable") return `🔊 소리 크기: 측정 불가(${UNMEASURABLE_TEXT[r.reason] ?? "측정할 수 없음"}) — 소리는 그대로 두었습니다`;
  const peak = r.samplePeakDb === null ? "" : ` · 샘플 피크 ${r.samplePeakDb.toFixed(1)} dBFS`;
  const why = r.reachedTarget ? "" : r.limitedBy === "peak" ? ` — 목표 ${r.target} LUFS까지 키우면 샘플 피크가 -1 dBFS를 넘어 여기까지만 맞췄습니다` : r.limitedBy === "max" ? ` — 목표 ${r.target} LUFS까지는 최대 키움(+12 dB)을 넘어 여기까지만 맞췄습니다` : "";
  return `🔊 소리 크기(인코딩 전 최종 혼합 기준): 통합 ${r.lufs.toFixed(1)} LUFS${peak}${why}`;
}
import { FONT_CSS, H, W, loadFontsFor, normalizeDesign, renderFrame, timeline } from "@/lib/render/scene";
import { exportMp4, type ExportProgress } from "@/lib/render/export";
import { measureAudio as measure } from "@/lib/pipeline";
import { YoutubeUploadCard } from "@/components/views/YoutubeUploadCard";
import { DisclosureCard } from "@/components/views/DisclosureCard";
import { normalizeDisclosure, type Disclosure } from "@/lib/disclosure";
import { logBrowserUsage } from "@/lib/youtube/browserUpload";
import type { YoutubeUpload } from "@/lib/script";
import { refHandoffHash } from "@/lib/reference";
import { APP_NAME } from "@/lib/version";
import type { AmsPick } from "@/lib/amsSongs";
import { HASHTAG_TIERS, keepTiers, type HashtagTier } from "@/lib/seoTiers";

// v1.46 AI 무료음악 「쇼츠 배경음악으로」 — 받기는 격리 헤더가 없는 /fms-bgm 이 하고, 올린 결과만 sessionStorage로 받는다(src/lib/fmsBgm.ts)
import { fmsTrackId, takeFmsBgm, type FmsBgm } from "@/lib/fmsBgm";

// v1.36 대본을 넘길 AI 썸네일·SEO 자동화 「SEO 전략」 화면(v1.10~가 주소 # 뒤 대본을 받음)
const THUMBNAIL_SEO_URL = "https://thumbnail-master.buylife.xyz/seo";
/** 넘길 대본 글 — 주제 + 장면 제목·내레이션 순서대로 */
const scriptPlain = (s: ShortsScript) =>
  [`주제: ${s.topic}`, `${s.intro.title}\n${s.intro.narration}`, ...s.cards.map((c) => `${c.title}\n${c.narration}`), `${s.outro.title}\n${s.outro.narration}`]
    .map((t) => t.trim())
    .filter(Boolean)
    .join("\n\n");
/** v1.47 V7 장면 구간 표시 「0:04」 */
const clock = (sec: number) => { const s = Math.max(0, Math.round(sec)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`; };
const TIER_LABEL: Record<HashtagTier, { name: string; hint: string; bg: string; fg: string }> = {
  popular: { name: "🔥 인기", hint: "넓은 주제 — 노출은 많지만 경쟁도 많음", bg: "rgba(229,72,77,0.14)", fg: "#e5484d" },
  mid: { name: "📈 중간", hint: "분야 단위 — 노출과 경쟁의 중간", bg: "rgba(217,119,6,0.14)", fg: "#d97706" },
  niche: { name: "🎯 니치", hint: "이 영상에만 맞는 구체적인 태그 — 찾는 사람에게 잘 걸림", bg: "rgba(22,163,74,0.14)", fg: "#16a34a" },
};
const label = (s: ShortsScript, i: number) => (i === 0 ? "인트로" : i === s.cards.length + 1 ? "아웃트로" : `카드 ${i}`);
function setVoice(s: ShortsScript, i: number, v: Voice | undefined): ShortsScript {
  const c = structuredClone(s); const n = c.cards.length;
  if (i === 0) c.intro.voice = v; else if (i === n + 1) c.outro.voice = v; else c.cards[i - 1].voice = v;
  return c;
}

export function RenderView() {
  const [list, setList] = useState<Item<ShortsScript>[] | null>(null);
  const [item, setItem] = useState<Item<ShortsScript> | null>(null);
  const [script, setScript] = useState<ShortsScript | null>(null);
  const [busy, setBusy] = useState(""), [msg, setMsg] = useState<Msg>(null), [dirty, setDirty] = useState(false);
  const [ams, setAms] = useState<AmsPick[] | null>(null);
  // v1.39 AI 음악 스튜디오 곡 카드 링크(/render?ams=<생성 번호>:<곡 순서>)로 들어오면, 항목이 열린 뒤 그 곡을 배경음악으로 넣는다
  const pendingAms = useRef<string | null>(null);
  // v1.40 대본이 여러 개일 때 넣을 대본을 고를 때까지 기다리는 곡 번호
  const [amsWaiting, setAmsWaiting] = useState<string | null>(null);
  // v1.46 무료음악에서 받은 음원(대본에 넣기 전까지 메모리에만), 대본이 여러 개일 때 고르기 대기, 받는 중 안내
  const [fmsBgm, setFmsBgm] = useState<FmsBgm | null>(null);
  const [fmsWaiting, setFmsWaiting] = useState(false);
  const [fmsNote, setFmsNote] = useState("");
  const [playing, setPlaying] = useState(false), [t, setT] = useState(0.9), [safe, setSafe] = useState(false);
  const canvas = useRef<HTMLCanvasElement>(null); const tRef = useRef(0.9);
  const [exp, setExp] = useState<ExportProgress | null>(null), [file, setFile] = useState<{ url: string; name: string; mb: number; blob: Blob; loud: LoudnessReport | null } | null>(null);
  const abort = useRef<AbortController | null>(null);
  const media = useMedia(script); const audio = useAudio(script);
  const a = useMemo(() => normalizeAudio(script?.audio), [script]);
  const tl = useMemo(() => (script ? timeline(script) : null), [script]);
  // v1.26 ElevenLabs 목소리(회원 계정 목록, 복제한 내 목소리가 앞) + 내 목소리 복제
  const [elVoices, setElVoices] = useState<{ id: string; name: string; mine: boolean }[] | null>(null);
  // v1.42 무료 음성: 사용 조건 확인(처음 한 번), 「다음 영상부터 이 음성으로 시작」 기억, 실패하면 유료 음성으로 바꾸기 단추
  const [agreed, setAgreed] = useState(false), [pref, setPref] = useState<VoicePref | null>(null), [freeFail, setFreeFail] = useState(false);
  useEffect(() => { setAgreed(freeTtsAgreed()); setPref(loadVoicePref()); }, []);
  const [clone, setClone] = useState<{ name: string; file: File | null; consent: boolean }>({ name: "내 목소리", file: null, consent: false });
  const loadElVoices = useCallback(async () => {
    try { setElVoices((await api<{ voices: { id: string; name: string; mine: boolean }[] }>("/api/voice/elevenlabs")).voices); }
    catch (e) { setElVoices([]); setMsg(toMsg(e)); }
  }, []);
  useEffect(() => { if (a.provider === "elevenlabs" && elVoices === null) void loadElVoices(); }, [a.provider, elVoices, loadElVoices]);

  const open = useCallback(async (id: string) => {
    try {
      const { item } = await api<{ item: Item<ShortsScript> }>(`/api/items?id=${id}`);
      setFile((f) => { if (f) URL.revokeObjectURL(f.url); return null; });
      setItem(item); setScript(withVoicePref(item.data)); setDirty(false); setPlaying(false); tRef.current = 0.9; setT(0.9);
      window.history.replaceState(null, "", `/render?id=${id}`);
    } catch (e) { setMsg(toMsg(e)); }
  }, []);
  useEffect(() => {
    if (!document.querySelector("link[data-sos-fonts]")) { const l = document.createElement("link"); l.rel = "stylesheet"; l.href = FONT_CSS; l.setAttribute("data-sos-fonts", "1"); document.head.appendChild(l); }
    const amsRef = new URLSearchParams(window.location.search).get("ams");
    if (amsRef && /^[0-9a-f-]{36}:\d{1,2}$/i.test(amsRef)) pendingAms.current = amsRef;
    api<{ items: Item<ShortsScript>[] }>("/api/items?kind=project").then(({ items }) => {
      if (!items.length && pendingAms.current) { pendingAms.current = null; setMsg({ text: "AI 음악 스튜디오 곡을 넣을 대본이 없습니다. 먼저 ① 주제에서 대본을 만든 뒤 다시 보내 주세요." }); }
      setList(items); const id = new URLSearchParams(window.location.search).get("id") ?? items[0]?.id; if (id) void open(id);
    }).catch((e) => setMsg(toMsg(e)));
  }, [open]);

  const update = (fn: (s: ShortsScript) => ShortsScript) => { setScript((s) => (s ? fn(s) : s)); setDirty(true); };
  // v1.56 광고·AI 표시와 게시 전 확인(대본에 저장)
  const setDisc = (patch: Partial<Disclosure>) => update((s) => ({ ...s, disclosure: { ...normalizeDisclosure(s), ...patch } }));
  const setA = (patch: Partial<AudioSettings>) => update((s) => ({ ...s, audio: { ...normalizeAudio(s.audio), ...patch } }));

  // 미리보기 그리기 + 소리 맞추기
  const draw = useCallback((time: number) => {
    const ctx = canvas.current?.getContext("2d"); if (!ctx || !script) return;
    renderFrame(ctx, script, normalizeDesign(script.design as never), time, { safe, media: media.resolve });
  }, [script, safe, media.resolve]);
  useEffect(() => { if (script) void loadFontsFor(script, normalizeDesign(script.design as never)).then(() => draw(tRef.current)); }, [script, draw, media.tick]);
  useEffect(() => {
    if (!playing || !tl) { audio.stopAll(); return; }
    let raf = 0, last = performance.now();
    const loop = (now: number) => {
      tRef.current += (now - last) / 1000; last = now;
      if (tRef.current >= tl.total) { tRef.current = 0; }
      draw(tRef.current); setT(tRef.current); audio.sync(tRef.current, true);
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => { cancelAnimationFrame(raf); audio.stopAll(); };
  }, [playing, tl, draw, audio]);
  function seek(v: number) { tRef.current = v; setT(v); draw(v); if (playing) audio.sync(v, true); }

  async function cloneVoice() {
    if (!clone.file) { setMsg({ text: "목소리 샘플 파일(10초~1분)을 골라 주세요." }); return; }
    if (!clone.consent) { setMsg({ text: "본인 목소리이거나 사용 동의를 받은 목소리인지 확인 칸을 체크해 주세요." }); return; }
    setBusy("내 목소리를 복제하는 중… (보통 10~30초)"); setMsg(null);
    try {
      const fd = new FormData(); fd.append("name", clone.name); fd.append("file", clone.file); fd.append("consent", "yes");
      const res = await fetch("/api/voice/elevenlabs", { method: "POST", body: fd });
      const d = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(d.error ?? "목소리를 복제하지 못했습니다.");
      setElVoices((v) => [d.voice, ...(v ?? []).filter((x) => x.id !== d.voice.id)]);
      setA({ voice: d.voice.id }); setClone((c) => ({ ...c, file: null }));
      setMsg({ text: `「${d.voice.name}」 목소리를 만들어 골랐습니다.${d.requiresVerification ? " ElevenLabs에서 본인 확인이 필요하다고 알려 왔습니다 — ElevenLabs 사이트에서 확인해 주세요." : ""} [음성 없는 장면 모두 만들기] 또는 [전부 다시 만들기]로 내레이션을 바꿔 보세요.`, ok: true });
    } catch (e) { setMsg(toMsg(e)); } finally { setBusy(""); }
  }

  async function makeVoice(i: number, s: ShortsScript): Promise<ShortsScript> {
    const text = sceneVoices(s)[i].text;
    const r = await sceneVoice(text, normalizeAudio(s.audio)); // v1.42 무료 음성이면 브라우저에서
    const dur = await measure(r.src);
    return setVoice(s, i, { path: r.path, dur, text, ...(r.words?.length ? { words: r.words } : {}), ...(r.free ? { free: true } : {}) }); // v1.27 낱말 시각 → 말하는 순간에 자막
  }
  /** 무료 음성이면 사용 조건 확인 후 모델을 준비한다(처음 약 400MB, 두 번째부터 브라우저 저장분) */
  async function prepareFree(): Promise<boolean> {
    if (a.provider !== "browser") return true;
    if (!agreed) { setMsg({ text: "무료 음성 사용 조건을 먼저 확인해 주세요(음성 설정 아래 체크)." }); return false; }
    await loadFreeTts((p) => setBusy(`무료 음성 모델을 준비하는 중… ${Math.round(p.mb)}MB / 약 400MB (처음 한 번만, 와이파이 권장)`));
    return true;
  }
  const voiceMsg = (e: unknown): Msg => { if (e instanceof FreeTtsError) { setFreeFail(true); return { text: e.message }; } return toMsg(e); };
  async function makeAll(onlyMissing: boolean) {
    if (!script) return;
    let next = script; const vs = sceneVoices(next); const idx = vs.map((v, i) => i).filter((i) => !onlyMissing || !vs[i].voice || audio.gone.has(vs[i].voice!.path)); // v1.24: 30일 정리로 지워진 음성도 다시 만든다
    if (!idx.length) { setMsg({ text: "모든 장면에 지금 내레이션과 같은 음성이 있습니다.", ok: true }); return; }
    setMsg(null); setPlaying(false); setFreeFail(false);
    try {
      if (!(await prepareFree())) return;
      for (let k = 0; k < idx.length; k++) { setBusy(`음성을 만드는 중… (${k + 1}/${idx.length})`); next = await makeVoice(idx[k], next); setScript(next); setDirty(true); }
      setMsg({ text: `음성 ${idx.length}개를 만들었습니다. 장면 길이가 실제 목소리 길이에 맞춰졌어요. [저장]을 눌러 주세요.`, ok: true });
    } catch (e) { setMsg(voiceMsg(e)); } finally { setBusy(""); }
  }
  async function remake(i: number) {
    if (!script) return; setMsg(null); setFreeFail(false);
    try {
      if (!(await prepareFree())) return;
      setBusy(`${label(script, i)} 음성을 만드는 중…`); setScript(await makeVoice(i, script)); setDirty(true);
    } catch (e) { setMsg(voiceMsg(e)); } finally { setBusy(""); }
  }
  function playOne(v?: Voice) {
    if (!v) return; const src = audio.urls[v.path];
    if (src) { const x = new Audio(src); void x.play().catch(() => undefined); }
  }

  async function uploadBgm(file: File | undefined) {
    if (!file) return;
    setBusy("배경음악을 올리는 중…"); setMsg(null);
    try {
      const r = await api<{ path: string; token: string }>("/api/media/bgm", { body: { name: file.name, size: file.size } });
      const { error } = await createClient().storage.from("shorts-onestop-studio").uploadToSignedUrl(r.path, r.token, file, { contentType: file.type || "audio/mpeg" });
      if (error) throw new Error("업로드에 실패했습니다. 파일 형식(mp3·m4a·wav·ogg·aac)과 크기(15MB 이하)를 확인해 주세요.");
      setA({ bgm: { path: r.path, name: file.name, volume: a.bgm?.volume ?? 0.35 } });
      setMsg({ text: `「${file.name}」을 배경음악으로 올렸습니다. 목소리가 나올 때는 자동으로 작게 깔립니다.`, ok: true });
    } catch (e) { setMsg(e instanceof Error && !(e as { needKey?: boolean }).needKey ? { text: e.message } : toMsg(e)); } finally { setBusy(""); }
  }

  // v1.38 AI 음악 스튜디오 내 곡에서 고르기 — 목록은 열 때 받고, 고르면 서버가 이 프로그램 저장소로 복사한 경로를 배경음악으로 쓴다
  async function openAms() {
    if (ams) { setAms(null); return; }
    setBusy("AI 음악 스튜디오 곡을 불러오는 중…"); setMsg(null);
    try { setAms((await api<{ songs: AmsPick[] }>("/api/ams/songs")).songs); } catch (e) { setMsg(toMsg(e)); } finally { setBusy(""); }
  }
  async function pickAms(song: AmsPick) {
    setBusy(`「${song.title}」을 가져오는 중…`); setMsg(null);
    try {
      const r = await api<{ path: string; name: string }>("/api/ams/import", { body: { ref: song.ref } });
      setA({ bgm: { path: r.path, name: r.name, volume: a.bgm?.volume ?? 0.35 } }); setAms(null);
      setMsg({ text: `「${song.title}」을 배경음악으로 넣었습니다. 목소리가 나올 때는 자동으로 작게 깔립니다.`, ok: true });
    } catch (e) { setMsg(toMsg(e)); } finally { setBusy(""); }
  }

  // 링크로 받은 곡을 지금 열린 대본의 배경음악으로 넣는다
  function applyAms(ref: string) {
    if (!item || !script) return;
    setAmsWaiting(null);
    setBusy("AI 음악 스튜디오 곡을 가져오는 중…"); setMsg(null);
    api<{ path: string; name: string }>("/api/ams/import", { body: { ref } })
      .then((r) => {
        setA({ bgm: { path: r.path, name: r.name, volume: normalizeAudio(script.audio).bgm?.volume ?? 0.35 } });
        setMsg({ text: `「${r.name}」을 「${item.title}」의 배경음악으로 넣었습니다. [저장]을 눌러 주세요.`, ok: true });
      })
      .catch((e) => setMsg(toMsg(e)))
      .finally(() => setBusy(""));
  }
  // v1.40 대본이 하나면 바로 넣고, 여러 개면 회원이 위 「작업할 대본」에서 고른 뒤 넣게 한다(엉뚱한 대본에 들어가지 않게)
  useEffect(() => {
    const ref = pendingAms.current;
    if (!ref || !item || !script || !list) return;
    pendingAms.current = null;
    if (list.length > 1) setAmsWaiting(ref);
    else applyAms(ref);
  }, [item?.id, !!script, !!list]); // eslint-disable-line react-hooks/exhaustive-deps

  // v1.46 /fms-bgm 이 올려 둔 무료음악 곡을 꺼낸다(한 번). 예전 주소(/render#fms=)로 열렸으면 다시 보내 달라고 안내
  useEffect(() => {
    const got = takeFmsBgm();
    if (got) { setFmsBgm(got); return; }
    if (fmsTrackId(window.location.hash)) setFmsNote("이 주소로는 무료음악 곡을 받을 수 없습니다. AI 무료음악 자동화를 새로 고친 뒤 「쇼츠 배경음악으로」를 다시 눌러 주세요(받기 화면으로 열립니다).");
  }, []);

  // 받은 음원을 대본에 넣는다 — 대본이 하나면 바로, 여러 개면 「작업할 대본」에서 고른 뒤(AI 음악과 같은 방식)
  function applyFms() {
    const b = fmsBgm; if (!b || !item || !script) return;
    setFmsBgm(null); setFmsWaiting(false);
    setA({ bgm: { path: b.path, name: b.name, volume: normalizeAudio(script.audio).bgm?.volume ?? 0.35 } });
    setMsg({ text: `AI 무료음악 자동화의 「${b.name}」을 「${item.title}」의 배경음악으로 넣었습니다. [저장]을 눌러 주세요.`, ok: true });
  }
  useEffect(() => {
    if (!fmsBgm || fmsWaiting || !list) return;
    if (!list.length) { setFmsBgm(null); setMsg({ text: "AI 무료음악 자동화 곡을 넣을 대본이 없습니다. 먼저 ① 주제에서 대본을 만든 뒤 다시 보내 주세요." }); return; }
    if (!item || !script) return;
    if (list.length > 1) setFmsWaiting(true);
    else applyFms();
  }, [fmsBgm, item?.id, !!script, !!list]); // eslint-disable-line react-hooks/exhaustive-deps

  async function makeMp4() {
    if (!script || exp) return;
    setPlaying(false); setMsg(null); setFile((f) => { if (f) URL.revokeObjectURL(f.url); return null; });
    const ac = new AbortController(); abort.current = ac; const started = performance.now();
    // 소리 크기 결과는 이번 내보내기 안에서만 받고, MP4(Blob)를 받은 뒤에만 완성 파일과 함께 보여 준다(멈춤·실패 때 옛 결과와 섞이지 않게)
    let loud: LoudnessReport | null = null;
    try {
      const blob = await exportMp4({ script, media: media.resolve, audioUrls: audio.urls, signal: ac.signal, onProgress: setExp, onLoudness: (r) => { loud = r; } });
      void logBrowserUsage({ action: "mp4_made", projectId: item?.id ?? null });
      const name = `${(item?.title || script.intro.title || "shorts").replace(/[\\/:*?"<>|]/g, "").slice(0, 40).trim() || "shorts"}.mp4`;
      setFile({ url: URL.createObjectURL(blob), name, mb: Math.round((blob.size / 1048576) * 10) / 10, blob, loud });
      setMsg({ text: `MP4를 만들었습니다(${Math.round((performance.now() - started) / 1000)}초 걸림). [MP4 내려받기]로 저장하거나 ⑥에서 유튜브에 바로 올리세요.`, ok: true });
    } catch (e) {
      setMsg(e instanceof DOMException && e.name === "AbortError" ? { text: "MP4 만들기를 멈췄습니다." } : { text: e instanceof Error ? e.message : "MP4를 만들지 못했습니다. 다시 시도해 주세요." });
    } finally { setExp(null); abort.current = null; }
  }

  async function makeSeo() {
    if (!script) return; setBusy("업로드 문구를 만드는 중…"); setMsg(null);
    try { const { seo } = await api<{ seo: NonNullable<ShortsScript["seo"]> }>("/api/ai/seo", { body: { script } }); update((x) => ({ ...x, seo })); setMsg({ text: "업로드 문구를 만들었습니다. 고쳐 쓰고 [저장]을 눌러 주세요.", ok: true }); }
    catch (e) { setMsg(toMsg(e)); } finally { setBusy(""); }
  }
  async function copy(text: string, what: string) {
    try { await navigator.clipboard.writeText(text); setMsg({ text: `${what}을(를) 복사했습니다.`, ok: true }); } catch { setMsg({ text: "복사하지 못했습니다. 글자를 직접 선택해 복사해 주세요." }); }
  }
  const setSeo = (patch: Partial<NonNullable<ShortsScript["seo"]>>) => update((x) => (x.seo ? { ...x, seo: { ...x.seo, ...patch } } : x));

  // v1.19 유튜브에 올린 기록은 바로 저장한다(화면을 떠나도 남도록). 다른 고친 내용도 함께 저장된다
  async function saveUpload(rec: YoutubeUpload) {
    if (!item || !script) return;
    const next = { ...script, youtube: [rec, ...(script.youtube ?? [])].slice(0, 10) };
    setScript(next);
    try { const r = await api<{ item: Item<ShortsScript> }>("/api/items", { method: "PATCH", body: { id: item.id, data: next } }); setItem(r.item); setDirty(false); }
    catch { setDirty(true); setMsg({ text: "유튜브에는 올렸지만 기록을 저장하지 못했습니다. [저장]을 눌러 주세요." }); }
  }

  async function save() {
    if (!item || !script) return; setBusy("저장하는 중…");
    try { const r = await api<{ item: Item<ShortsScript> }>("/api/items", { method: "PATCH", body: { id: item.id, data: script } }); setItem(r.item); setDirty(false); setMsg({ text: "음성·자막·배경음악 설정을 저장했습니다.", ok: true }); }
    catch (e) { setMsg(toMsg(e)); } finally { setBusy(""); }
  }

  const vs = script ? sceneVoices(script) : [];
  const raw = script ? [script.intro.voice, ...script.cards.map((c) => c.voice), script.outro.voice] : [];
  const ready = vs.filter((v) => v.voice).length;

  return (
    <>
      <Hero eyebrow="STEP 4 · 음성·자막·영상" title="🎙️ 목소리와 자막, 배경음악을 입혀요" desc="본인 AI 키로 장면마다 내레이션 음성을 만들면 장면 길이가 실제 목소리에 맞춰지고, 목소리에 맞춰 자막이 나옵니다. 배경음악은 목소리가 나올 때 자동으로 작아집니다." emoji="🎙️" meta={["🔑 본인 키 음성", "💬 자막 4가지 스타일", "🎵 배경음악 자동 볼륨"]} />
      <div className="stack">
        <Message msg={msg} />
        {list && list.length === 0 && <div className="empty-state"><span className="emoji">🎙️</span><strong>먼저 대본을 만들어 주세요</strong><a className="button primary" href="/topic">💡 대본 만들러 가기</a></div>}
        {list && list.length > 0 && <section className="card"><label>작업할 대본<select value={item?.id ?? ""} onChange={(e) => void open(e.target.value)}>{list.map((p) => <option key={p.id} value={p.id}>{p.title} · {timeAgo(p.updated_at)}</option>)}</select></label>
          {amsWaiting && <div className="row" style={{ marginTop: 10, alignItems: "center", flexWrap: "wrap", gap: 8 }}>
            <small style={{ flex: "1 1 240px" }}>🎵 AI 음악 스튜디오에서 보낸 곡이 있습니다. 위 「작업할 대본」에서 넣을 대본을 고른 뒤 눌러 주세요. 지금 대본: 「{item?.title}」</small>
            <button type="button" className="primary" disabled={!!busy || !item} onClick={() => applyAms(amsWaiting)}><Music size={14} />이 대본에 넣기</button>
            <button type="button" onClick={() => setAmsWaiting(null)}>넣지 않기</button>
          </div>}
          {fmsWaiting && fmsBgm && <div className="row" style={{ marginTop: 10, alignItems: "center", flexWrap: "wrap", gap: 8 }}>
            <small style={{ flex: "1 1 240px" }}>🎵 AI 무료음악 자동화에서 「{fmsBgm.name}」을 받았습니다. 위 「작업할 대본」에서 넣을 대본을 고른 뒤 눌러 주세요. 지금 대본: 「{item?.title}」</small>
            <button type="button" className="primary" disabled={!!busy || !item} onClick={() => applyFms()}><Music size={14} />이 대본에 넣기</button>
            <button type="button" onClick={() => { setFmsWaiting(false); setFmsBgm(null); }}>넣지 않기</button>
          </div>}
          {fmsNote && <small className="muted" style={{ display: "block", marginTop: 10 }}>{fmsNote}</small>}
        </section>}
        {script && tl && (
          <div className="atelier">
            <div className="stack">
              <section className="card stack">
                <div className="row" style={{ justifyContent: "space-between" }}><h2>🎙️ ① 내레이션 음성 <small>{ready}/{vs.length} 준비</small></h2>{dirty && <span className="badge brand">저장 안 됨</span>}</div>
                <div className="field-grid">
                  <label>음성 모델<select value={a.model} onChange={(e) => { const m = TTS_MODELS.find((x) => x.id === e.target.value)!; setA({ model: m.id, provider: m.provider, voice: m.provider === "elevenlabs" ? (a.provider === "elevenlabs" ? a.voice : elVoices?.[0]?.id ?? "") : TTS_VOICES[m.provider][0].id, ...(m.provider === "elevenlabs" ? { speed: 1 } : {}) }); }}>{TTS_MODELS.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}</select></label>
                  {a.provider === "elevenlabs"
                    ? <label>목소리(내 ElevenLabs 계정)<select value={a.voice} onChange={(e) => setA({ voice: e.target.value })}><option value="">{elVoices === null ? "불러오는 중…" : elVoices.length ? "목소리를 골라 주세요" : "목소리 없음 — 아래에서 복제하세요"}</option>{(elVoices ?? []).map((v) => <option key={v.id} value={v.id}>{v.mine ? "🎙️ " : ""}{v.name}</option>)}</select></label>
                    : <label>목소리<select value={a.voice} onChange={(e) => setA({ voice: e.target.value })}>{TTS_VOICES[a.provider].map((v) => <option key={v.id} value={v.id}>{v.name}</option>)}</select></label>}
                  <label>말 빠르기 ({a.speed.toFixed(2)}배){a.provider === "openai" ? <input type="range" min={0.8} max={1.4} step={0.05} value={a.speed} onChange={(e) => setA({ speed: Number(e.target.value) })} /> : a.provider === "elevenlabs" || a.provider === "browser" ? <input type="range" min={speedRange(a.provider).min} max={speedRange(a.provider).max} step={0.05} value={a.speed} onChange={(e) => setA({ speed: Number(e.target.value) })} /> : <small className="muted" style={{ display: "block", marginTop: 8 }}>Gemini는 말투 지시로 조절</small>}</label>
                </div>
                {a.provider === "browser" && (
                  <div className="notice" style={{ display: "grid", gap: 8 }}>
                    <strong>🎙️ 무료 음성(내 브라우저)</strong>
                    <small className="muted">API 키 없이 이 브라우저가 직접 목소리를 만듭니다. 처음 한 번 음성 모델(약 400MB)을 내려받으니 와이파이에서 시작해 주세요. 두 번째부터는 브라우저에 저장된 모델로 바로 시작하고, 자막 시각도 추가 요금 없이 맞춥니다. 휴대폰·오래된 PC에서는 느릴 수 있어요.</small>
                    {agreed
                      ? <small className="muted">✅ 사용 조건 확인됨 · 영상을 공개할 때 AI 합성 음성임을 밝혀 주세요(유튜브 업로드 때 설명란에 자동으로 한 줄 넣어 드립니다) · <a href={FREE_TTS_LICENSE_URL} target="_blank" rel="noreferrer">라이선스 원문</a></small>
                      : <>
                        <small>사용 조건(Supertone OpenRAIL-M, 상업 이용 가능): 실존 인물 흉내·사칭, 허락 없는 딥페이크, 남을 속이거나 해치는 용도로 쓰지 않습니다. 영상을 공개할 때는 AI 합성 음성임을 밝힙니다. <a href={FREE_TTS_LICENSE_URL} target="_blank" rel="noreferrer">라이선스 원문</a></small>
                        <label className="row" style={{ gap: 8, fontWeight: 500 }}><input type="checkbox" checked={agreed} onChange={(e) => { if (e.target.checked) { setFreeTtsAgreed(); setAgreed(true); } }} />위 사용 조건을 확인했고 지키겠습니다</label>
                      </>}
                  </div>
                )}
                {freeFail && a.provider === "browser" && <div className="actions"><button type="button" onClick={() => { setA({ ...DEFAULT_TTS, speed: 1.05 }); setFreeFail(false); setMsg({ text: "유료 음성(OpenAI)으로 바꿨습니다. 본인 OpenAI 키로 다시 만들어 주세요.", ok: true }); }}>유료 음성으로 바꾸기</button></div>}
                <label className="row" style={{ gap: 8, fontWeight: 500 }}><input type="checkbox" checked={samePref(pref, a)} onChange={(e) => { const p = e.target.checked ? { provider: a.provider, model: a.model, voice: a.voice, speed: a.speed, tone: a.tone } : null; saveVoicePref(p); setPref(p); }} />다음 영상부터 이 음성으로 시작<small className="muted">(이 브라우저에 기억)</small></label>
                {a.provider === "elevenlabs" && (
                  <div className="notice" style={{ display: "grid", gap: 8 }}>
                    <strong>🎙️ 내 목소리 복제하기 (ElevenLabs)</strong>
                    <small className="muted">잡음 없는 10초~1분 음성 파일(mp3·m4a·wav, 4MB 이하)을 올리면 내 ElevenLabs 계정에 목소리가 만들어집니다. 목소리 복제는 ElevenLabs 유료 요금제(Starter 이상)에서만 되며, 파일은 이 사이트에 보관하지 않고 ElevenLabs로만 보냅니다.</small>
                    <div className="field-grid">
                      <label>목소리 이름<input value={clone.name} maxLength={40} onChange={(e) => setClone({ ...clone, name: e.target.value })} /></label>
                      <label>샘플 파일<input type="file" accept="audio/*" onChange={(e) => setClone({ ...clone, file: e.target.files?.[0] ?? null })} /></label>
                    </div>
                    <label className="row" style={{ gap: 8, fontWeight: 500 }}><input type="checkbox" checked={clone.consent} onChange={(e) => setClone({ ...clone, consent: e.target.checked })} />본인 목소리이거나, 목소리 주인에게 복제·사용 동의를 받았습니다</label>
                    <div className="actions"><button disabled={!!busy || !clone.file || !clone.consent} onClick={() => void cloneVoice()}><Mic size={14} />내 목소리 복제하기</button><button type="button" disabled={!!busy} onClick={() => void loadElVoices()}><RotateCcw size={14} />목소리 목록 새로 불러오기</button></div>
                  </div>
                )}
                {a.model !== "tts-1" && a.provider !== "elevenlabs" && a.provider !== "browser" && <label>말투 지시(선택)<input value={a.tone} maxLength={200} onChange={(e) => setA({ tone: e.target.value })} placeholder="예: 차분하고 신뢰감 있게, 끝을 또렷하게" /></label>}
                <div className="actions">
                  <button className="primary" disabled={!!busy} onClick={() => void makeAll(true)}><Mic size={14} />음성 없는 장면 모두 만들기</button>
                  <button disabled={!!busy} onClick={() => void makeAll(false)}><RotateCcw size={14} />전부 다시 만들기</button>
                  <Busy on={!!busy && !busy.startsWith("업로드")} label={busy} />
                </div>
                <small className="muted">{a.provider === "browser" ? "무료 음성은 요금이 없습니다(이 브라우저가 계산)." : "장면마다 짧은 요청 1회씩(본인 키 요금, 가벼운 모델 기준 소액)."} 내레이션을 고치면 그 장면은 「다시 만들기」가 필요해요.</small>
                <div className="list">{vs.map((v, i) => (
                  <div key={i} className="list-item">
                    <div style={{ minWidth: 0 }}><strong>{label(script, i)}{tl.segs[i] && <span className="muted" style={{ fontWeight: 400, fontSize: 12, marginLeft: 6 }} title="영상 안에서 이 장면이 나오는 구간(음성이 없으면 글자 수로 어림)">{clock(tl.segs[i].start)}–{clock(tl.segs[i].start + tl.segs[i].dur)}</span>}</strong><small style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{v.text}</small></div>
                    <div className="actions" style={{ flexShrink: 0 }}>
                      {v.voice && audio.gone.has(v.voice.path) ? <span className="badge" title="만든 지 30일이 지나 자동 삭제되었습니다">🗑️ 30일 지나 삭제됨</span> : v.voice ? <span className="badge brand">✅ {v.voice.dur.toFixed(1)}초</span> : raw[i] ? <span className="badge">⚠️ 내레이션 바뀜</span> : <span className="badge">음성 없음</span>}
                      {v.voice && <button type="button" aria-label="듣기" onClick={() => playOne(v.voice)}><Play size={13} /></button>}
                      <button type="button" disabled={!!busy} onClick={() => void remake(i)}><Mic size={13} />{v.voice ? "다시" : "만들기"}</button>
                    </div>
                  </div>))}</div>
              </section>
              <section className="card stack">
                <h2>💬 ② 자막</h2>
                <label className="row" style={{ gap: 8, fontWeight: 500 }}><input type="checkbox" checked={a.captions.on} onChange={(e) => setA({ captions: { ...a.captions, on: e.target.checked } })} />영상에 자막 넣기(목소리 길이에 맞춰 나눔)</label>
                {a.captions.on && <label className="row" style={{ gap: 8, fontWeight: 500 }}><input type="checkbox" checked={a.captions.voiceOnly} onChange={(e) => setA({ captions: { ...a.captions, voiceOnly: e.target.checked } })} />MP4에는 목소리가 있는 장면에만 자막 넣기<small className="muted">(미리보기는 스타일 확인용으로 항상 표시)</small></label>}
                {a.captions.on && <>
                  <div className="chips">{(Object.keys(CAPTION_STYLES) as (keyof typeof CAPTION_STYLES)[]).map((k) => <button key={k} type="button" className={`chip ${a.captions.style === k ? "on" : ""}`} onClick={() => setA({ captions: { ...a.captions, style: k } })}>{CAPTION_STYLES[k]}</button>)}</div>
                  <div className="field-grid">
                    <label>세로 위치(아래에서 {a.captions.y}px)<input type="range" min={160} max={1500} step={20} value={a.captions.y} onChange={(e) => setA({ captions: { ...a.captions, y: Number(e.target.value) } })} /></label>
                    <label>크기({Math.round(a.captions.size * 100)}%)<input type="range" min={0.7} max={1.6} step={0.05} value={a.captions.size} onChange={(e) => setA({ captions: { ...a.captions, size: Number(e.target.value) } })} /></label>
                  </div>
                  {captionInSafeArea(a.captions.y, a.captions.size)
                    ? <small className="muted">쇼츠·릴스·틱톡 아래쪽 글·버튼에 가리지 않는 높이예요. 다만 이 높이에서는 자막 너비가 {maxCaptionWidth(a.captions.y, a.captions.size)}px(약 {Math.max(1, Math.floor((maxCaptionWidth(a.captions.y, a.captions.size) - 70) / Math.round(58 * a.captions.size)))}글자)보다 넓으면 오른쪽 버튼에 가려요. 오른쪽 미리보기의 [안전선]으로 장면 글자와 겹치는지도 확인하세요.</small>
                    : <small style={{ color: "#dc2626" }}>⚠️ 이 위치는 쇼츠·릴스·틱톡 아래쪽 글·버튼에 가릴 수 있어요. 세 곳 모두 피하려면 {minSafeCaptionY(a.captions.size)}px 이상으로 올리세요(장면 카드 글자와 겹치는지 [안전선]으로 확인).</small>}
                </>}
              </section>
              <section className="card stack">
                <h2>🎵 ③ 배경음악</h2>
                {/* v1.57 효과음(프로그램이 직접 합성한 소리, 외부 음원 없음) — MP4에만 들어감 */}
                <div className="row" style={{ gap: 12, flexWrap: "wrap" }}>
                  <label className="row" style={{ gap: 8, fontWeight: 500 }}><input type="checkbox" checked={!!a.sfx?.on} onChange={(e) => setA({ sfx: { on: e.target.checked, volume: a.sfx?.volume ?? 0.5 } })} />🔔 효과음 넣기(장면 넘김 휙 · 태그 뽁/똑 · 마무리 띵)</label>
                  {a.sfx?.on && <label style={{ flex: 1, minWidth: 180 }}>효과음 크기({Math.round((a.sfx.volume ?? 0.5) * 100)}%)<input type="range" min={0.1} max={1} step={0.05} value={a.sfx.volume} onChange={(e) => setA({ sfx: { on: true, volume: Number(e.target.value) } })} /></label>}
                </div>
                {a.sfx?.on && <small className="muted">효과음은 MP4 파일에만 들어갑니다(미리보기에서는 들리지 않음). 배경음악이 있으면 박자에 맞춰 조금씩 옮기고, 박자를 못 찾으면 장면 경계에 둡니다.</small>}
                {/* 2026-11-25 M2-1-UI 완성 영상 소리 크기 맞춤 — 기본 끔, 켜면 목표 -14 LUFS(허용 -24~-8), 대본 소리 설정에 저장 */}
                <div className="row" style={{ gap: 12, flexWrap: "wrap" }}>
                  <label className="row" style={{ gap: 8, fontWeight: 500 }}><input type="checkbox" data-loudness-toggle checked={a.loudness?.on === true} onChange={(e) => setA({ loudness: { on: e.target.checked, target: a.loudness?.target ?? LOUDNESS_TARGET.default } })} />🔊 완성 영상 소리 크기 맞추기</label>
                  {a.loudness?.on && <label style={{ flex: 1, minWidth: 180 }}>목표 소리 크기({a.loudness.target} LUFS)<input type="range" data-loudness-target min={LOUDNESS_TARGET.min} max={LOUDNESS_TARGET.max} step={1} value={a.loudness.target} onChange={(e) => setA({ loudness: { on: true, target: Number(e.target.value) } })} /></label>}
                </div>
                {a.loudness?.on && <small className="muted">MP4를 만들 때 목소리·배경음악·효과음을 다 섞은 소리를 재서 목표에 맞춥니다(기본 -14 LUFS는 이 프로그램의 제안값). 소리가 찌그러지지 않게 샘플 피크 -1 dBFS·최대 +12 dB까지만 키웁니다. 미리보기 소리는 바뀌지 않습니다.</small>}
                {a.bgm ? <div className="list-item"><div><strong>🎵 {a.bgm.name}</strong><small>목소리가 나올 때 35%로 자동으로 작아집니다</small></div><button type="button" className="danger" onClick={() => setA({ bgm: undefined })}><Trash2 size={13} />빼기</button></div>
                  : <p className="muted">내 PC의 음악 파일(mp3·m4a·wav·ogg·aac, 15MB 이하)을 올리거나, AI 음악 스튜디오에서 내가 만든 곡을 고르세요. AI 무료음악 자동화 「모든 음악」의 「쇼츠 배경음악으로」로 보낸 곡도 여기에 들어옵니다. 저작권이 있는 음악은 쓰지 마시고, 무료 음원(예: 유튜브 오디오 보관함)을 권장합니다.</p>}
                <div className="row">
                  <label className="button" style={{ fontWeight: 600 }}><Upload size={14} />{a.bgm ? "다른 음악 올리기" : "음악 파일 올리기"}<input type="file" accept=".mp3,.m4a,.wav,.ogg,.aac,audio/*" hidden onChange={(e) => void uploadBgm(e.target.files?.[0])} /></label>
                  <button type="button" onClick={() => void openAms()}><Music size={14} />{ams ? "곡 목록 닫기" : "🗂️ 내 자료함 음악에서 고르기"}</button>
                  {a.bgm && <label style={{ flex: 1, minWidth: 180 }}>음악 볼륨({Math.round(a.bgm.volume * 100)}%)<input type="range" min={0} max={1} step={0.05} value={a.bgm.volume} onChange={(e) => setA({ bgm: { ...a.bgm!, volume: Number(e.target.value) } })} /></label>}
                </div>
                {ams && (ams.length ? <div className="stack" style={{ gap: 8, maxHeight: 420, overflowY: "auto" }}>
                  {ams.map((s) => <div key={s.ref} className="list-item" style={{ flexWrap: "wrap", gap: 8 }}>
                    <div style={{ flex: "1 1 220px", minWidth: 0 }}><strong>{s.instrumental == null ? "🎵" : s.instrumental ? "🎼" : "🎤"} {s.title}</strong><small>{s.model}{s.durationS ? ` · ${Math.floor(s.durationS / 60)}:${String(s.durationS % 60).padStart(2, "0")}` : ""}{s.mb ? ` · ${s.mb}MB` : ""} · {timeAgo(s.createdAt)}</small></div>
                    {s.previewUrl && <audio controls preload="none" src={s.previewUrl} style={{ height: 32, maxWidth: "100%" }} />}
                    <button type="button" disabled={s.tooBig || s.localOnly || !!busy} title={s.localOnly ? "무료음악 곡은 무료음악 프로그램에서 「쇼츠 배경음악으로」 보내 주세요" : s.tooBig ? "15MB가 넘어 쓸 수 없습니다" : undefined} onClick={() => void pickAms(s)}>{s.localOnly ? "무료음악에서 보내기" : s.tooBig ? "15MB 초과" : "이 곡 쓰기"}</button>
                  </div>)}
                  <small className="muted">내 자료함의 음악(AI 음악 스튜디오·Suno 음악 자동화·무료음악, 최근 60곡)입니다. 고른 곡은 이 프로그램으로 복사돼 30일 동안 보관됩니다. 무료음악 곡은 음원이 PC에만 있어 무료음악 프로그램에서 보내 주세요.</small>
                </div> : <p className="muted">아직 내 자료함에 음악이 없습니다. <a href="https://ai-music-studio.buylife.xyz" target="_blank" rel="noreferrer">AI 음악 스튜디오</a> 등에서 곡을 만들면 자동으로 모입니다(<a href="https://www.buylife.xyz/library" target="_blank" rel="noreferrer">내 자료함</a>).</p>)}
              </section>
              <DisclosureCard script={script} onChange={setDisc} />
              <section className="card stack">
                <h2>🎬 ④ MP4 만들기</h2>
                <p className="muted">지금 미리보기 그대로 1080×1920 세로 MP4(30fps, 목소리·자막·배경음악 포함)를 이 브라우저 안에서 만듭니다. 서버 요금은 없고, 만드는 동안 이 탭을 열어 두세요(영상 길이의 1~3배 정도 걸립니다).</p>
                {ready < vs.length && <small className="muted">⚠️ 음성이 없는 장면 {vs.length - ready}개는 소리 없이 글자 수 길이로 들어갑니다.</small>}
                {exp && <div className="stack" style={{ gap: 6 }}><div style={{ height: 10, borderRadius: 6, background: "var(--line)", overflow: "hidden" }}><div style={{ width: `${exp.pct}%`, height: "100%", background: "var(--brand)", transition: "width .3s" }} /></div><small className="muted">{exp.pct}% · {exp.status}</small></div>}
                <div className="actions">
                  {exp ? <button type="button" className="danger" onClick={() => abort.current?.abort()}><Square size={14} />멈추기</button>
                    : <button type="button" className="primary" disabled={!!busy} onClick={() => void makeMp4()}><Film size={14} />MP4 만들기</button>}
                  {file && <a className="button primary" href={file.url} download={file.name}><Download size={14} />MP4 내려받기 ({file.mb}MB)</a>}
                </div>
                {file && <video src={file.url} controls playsInline style={{ width: "100%", maxWidth: 240, borderRadius: 12, alignSelf: "center" }} />}
                {file?.loud && <small data-loudness-result className="muted">{loudnessLine(file.loud)}</small>}
              </section>
              <section className="card stack">
                <h2>🔎 ⑤ 업로드 문구(SEO)</h2>
                {!script.seo ? <p className="muted">대본을 바탕으로 쇼츠 제목 후보 5개·설명란·해시태그·검색 태그를 만듭니다(본인 AI 키 1회). ⑥에서 유튜브에 바로 올리거나 복사해 붙여 넣으세요.</p> : <>
                  <div><small className="muted">제목 후보(누르면 복사)</small><div className="list" style={{ marginTop: 6 }}>{script.seo.titles.map((t, i) => <button key={i} type="button" className="list-item" style={{ textAlign: "left", width: "100%" }} onClick={() => void copy(t, "제목")}><span>{t}</span><Copy size={13} /></button>)}</div>
                    <small className="muted" style={{ display: "block", marginTop: 6 }}>💡 하나로 올린 뒤 48시간이 지나면 YouTube Studio 「분석」에서 노출 클릭률(CTR)을 확인하세요. 비슷한 영상보다 낮으면 다른 제목 후보나 썸네일로 바꿔 보세요(제목·썸네일은 올린 뒤에도 바꿀 수 있습니다).</small></div>
                  <label>설명란<textarea rows={5} value={script.seo.description} maxLength={1500} onChange={(e) => setSeo({ description: e.target.value })} /></label>
                  {/* 입력 중 띄어쓰기·쉼표가 지워지지 않게, 칸을 벗어날 때 나눠서 저장한다 */}
                  <label>해시태그(띄어쓰기로 구분)<input key={`h-${script.seo.hashtags.join(" ")}`} defaultValue={script.seo.hashtags.join(" ")} onBlur={(e) => { const hashtags = e.target.value.split(/\s+/).filter(Boolean).map((h) => (h.startsWith("#") ? h : `#${h}`)).slice(0, 10); setSeo({ hashtags, hashtagTiers: keepTiers(script.seo?.hashtagTiers, hashtags) }); }} /></label>
                  {/* v1.47 V7 해시태그 3단 — 누르면 그 태그 복사 */}
                  {script.seo.hashtagTiers && <div className="stack" style={{ gap: 6 }}>
                    {HASHTAG_TIERS.filter((k) => script.seo!.hashtagTiers![k]?.length).map((k) => <div key={k} className="row" style={{ alignItems: "center", flexWrap: "wrap", gap: 6 }}>
                      <small title={TIER_LABEL[k].hint} style={{ minWidth: 64, fontWeight: 700 }}>{TIER_LABEL[k].name}</small>
                      {script.seo!.hashtagTiers![k].map((h) => <button key={h} type="button" title={`${TIER_LABEL[k].hint} · 누르면 복사`} onClick={() => void copy(h, "해시태그")} style={{ background: TIER_LABEL[k].bg, color: TIER_LABEL[k].fg, border: "none", borderRadius: 999, padding: "3px 10px", fontSize: 12, fontWeight: 600 }}>{h}</button>)}
                    </div>)}
                    <small className="muted">인기·중간·니치를 섞어 쓰면 넓게 노출되면서도 찾는 사람에게 잘 걸립니다. 단계는 AI가 추정한 것이며 실제 게시물 수를 조회한 값은 아닙니다.</small>
                  </div>}
                  <label>검색 태그(쉼표로 구분)<input key={`t-${script.seo.tags.join(",")}`} defaultValue={script.seo.tags.join(", ")} onBlur={(e) => setSeo({ tags: e.target.value.split(/\s*,\s*/).filter(Boolean).slice(0, 20) })} /></label>
                  <div className="actions">
                    <button type="button" onClick={() => void copy(`${script.seo!.description}

${script.seo!.hashtags.join(" ")}`, "설명란+해시태그")}><Copy size={13} />설명란+해시태그 복사</button>
                    <button type="button" onClick={() => void copy(script.seo!.tags.join(", "), "검색 태그")}><Copy size={13} />검색 태그 복사</button>
                  </div>
                </>}
                <div className="actions"><button type="button" className={script.seo ? "" : "primary"} disabled={!!busy || !!exp} onClick={() => void makeSeo()}><Search size={14} />{script.seo ? "다시 만들기" : "업로드 문구 만들기"}</button><Busy on={busy.startsWith("업로드")} label={busy} /></div>
                {/* v1.36 완성 대본 → AI 썸네일·SEO 자동화 「SEO 전략」(3가지 전략·고정 댓글·썸네일 제작). 주소 # 뒤라 서버로 가지 않음 */}
                <p className="muted" style={{ margin: 0 }}>
                  <a href={`${THUMBNAIL_SEO_URL}${refHandoffHash(scriptPlain(script), APP_NAME)}`} target="_blank" rel="noopener noreferrer" style={{ fontWeight: 700, whiteSpace: "nowrap" }}>📤 이 대본으로 썸네일 만들기</a>{" "}
                  — AI 썸네일·SEO 자동화가 새 탭으로 열리고 대본이 들어갑니다(3가지 제목 전략·고정 댓글·썸네일 제작).
                </p>
              </section>
              <YoutubeUploadCard key={item?.id} projectId={item?.id ?? null} script={script} blob={file?.blob ?? null} disabled={!!busy || !!exp} onUploaded={saveUpload} onChecks={(checked) => setDisc({ checked })} />
            </div>
            <aside className="card stack panel">
              <button type="button" className={`chip ${safe ? "on" : ""}`} onClick={() => setSafe((v) => !v)} title="쇼츠·릴스·틱톡 공통으로 가리는 영역을 빨간색으로 표시(MP4에는 안 들어감)"><ScanLine size={13} />안전선</button>
              <div className="stage-frame"><canvas ref={canvas} width={W} height={H} aria-label="소리 포함 미리보기" /></div>
              <div className="player">
                <button type="button" className="primary" onClick={() => setPlaying((p) => !p)}>{playing ? <Pause size={14} /> : <Play size={14} />}{playing ? "멈춤" : "소리와 재생"}</button>
                <input type="range" min={0} max={tl.total} step={0.05} value={t} onChange={(e) => seek(Number(e.target.value))} aria-label="재생 위치" />
              </div>
              <p className="muted" style={{ fontSize: 12, textAlign: "center" }}>{t.toFixed(1)} / {tl.total.toFixed(1)}초 {ready === vs.length ? "· 목소리 길이 기준" : "· 음성 없는 장면은 글자 수로 어림"}</p>
              <div className="actions" style={{ justifyContent: "center" }}><button className="primary" disabled={!!busy || !dirty} onClick={() => void save()}><Save size={14} />저장</button><Music size={14} className="muted" /></div>
            </aside>
          </div>
        )}
      </div>
    </>
  );
}
