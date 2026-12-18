"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ArrowDown, ArrowUp, Copy, Download, ExternalLink, Hand, History, Minus, Monitor, MousePointer2, Plus, Redo2, Rocket, Smartphone, Sparkles, Tablet, Trash2, Undo2, Upload, Wand2, X } from "lucide-react";
import { api, ApiError } from "@/lib/client/api";
import { useBookmarks } from "@/lib/client/bookmarks";
import { allBlocks, blockOptionsCss, isPageFile, MAIN_PAGE, MAX_PAGES, newUid, pageBlocks, resolveRefs, styleCss, type Area, type BlockOpts, type PageSeo, type ProjectBlock, type ProjectDoc, type ProjectStyle, type SiteSettings } from "@/lib/project";
import { makeZip } from "@/lib/zip";
import { IMAGE_MODELS, DEFAULT_IMAGE_MODEL } from "@/lib/ai/models";
import { ModelPicker, useTextModel } from "./ModelPicker";
import { ErrorNote } from "./ErrorNote";
import { Inspector, type BlockInfo, type ElInfo, type Tab } from "./Inspector";

export type LiteBlock = { id: number; title: string; kind: string; area: Area; template: string };
const TONES = [["friendly", "친근하게"], ["pro", "전문적으로"], ["emotional", "감성적으로"], ["concise", "짧고 간결하게"], ["premium", "고급스럽게"]] as const;
const DEVICES = { pc: { w: "100%", icon: Monitor, label: "PC" }, tablet: { w: "820px", icon: Tablet, label: "태블릿" }, phone: { w: "390px", icon: Smartphone, label: "휴대폰" } } as const;
const ZOOMS = [0.5, 0.67, 0.75, 0.9, 1, 1.25, 1.5, 2];
const HISTORY_MAX = 50;

/** uid가 들어 있는 블록 목록(메인 doc.blocks 또는 추가 페이지 blocks). */
function listOf(d: ProjectDoc, uid: string): ProjectBlock[] | null {
  if (d.blocks.some((b) => b.uid === uid)) return d.blocks;
  return d.pages?.find((p) => p.blocks.some((b) => b.uid === uid))?.blocks ?? null;
}
const findBlock = (d: ProjectDoc, uid: string) => allBlocks(d).find((b) => b.uid === uid);

export function StudioClient(props: { projectId: string; initialName: string; assetBase: string; blocks: LiteBlock[]; owner: string; publishedUrl: string | null }) {
  const { projectId } = props;
  const [doc, setDoc] = useState<ProjectDoc | null>(null);
  const [name, setName] = useState(props.initialName);
  const [urls, setUrls] = useState<Record<string, string>>({});
  const [nonce, setNonce] = useState(0);
  const [status, setStatus] = useState("불러오는 중…");
  const [err, setErr] = useState<Error | null>(null);
  const [device, setDevice] = useState<keyof typeof DEVICES>("pc");
  const [zoom, setZoom] = useState(1);
  const [editOn, setEditOn] = useState(true);
  const [adding, setAdding] = useState(false);
  const [versionsOn, setVersionsOn] = useState(false);
  const [photoTarget, setPhotoTarget] = useState<"el" | "bg" | "og" | "siteOg" | "favicon" | null>(null);
  const [pageId, setPageId] = useState<string>(MAIN_PAGE);
  const [model, setModel] = useTextModel();
  const [tone, setTone] = useState<string>("friendly");
  const [brief, setBrief] = useState("");
  const [busy, setBusy] = useState("");
  const [published, setPublished] = useState(props.publishedUrl);
  const [tab, setTab] = useState<Tab>("el");
  const [selUid, setSelUid] = useState<string | null>(null);
  const [elSel, setElSel] = useState<{ uid: string; k: string; info: ElInfo } | null>(null);
  const [blockInfo, setBlockInfo] = useState<Record<string, BlockInfo>>({});
  const [hist, setHist] = useState<{ past: ProjectDoc[]; future: ProjectDoc[] }>({ past: [], future: [] });
  const saveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const frame = useRef<HTMLIFrameElement>(null);
  const scrollY = useRef(0);
  const docRef = useRef<ProjectDoc | null>(null);
  docRef.current = doc;
  const byId = useMemo(() => new Map(props.blocks.map((b) => [b.id, b])), [props.blocks]);

  useEffect(() => {
    setBrief(localStorage.getItem(`hb:brief:${projectId}`) ?? "");
    api<{ doc: ProjectDoc; signed: Record<string, string> }>(`/api/projects/${projectId}`).then((r) => { setDoc(r.doc); setUrls(r.signed ?? {}); setStatus("저장됨"); }).catch((e) => setErr(e));
  }, [projectId]);

  const send = useCallback((msg: Record<string, unknown>) => { frame.current?.contentWindow?.postMessage(msg, "*"); }, []);

  const persist = useCallback((next: ProjectDoc, reload: boolean, nextName = name) => {
    setStatus("저장 중…");
    if (saveTimer.current) clearTimeout(saveTimer.current);
    saveTimer.current = setTimeout(async () => {
      try { await api(`/api/projects/${projectId}`, { method: "PUT", json: { doc: next, name: nextName } }); setStatus("저장됨"); if (reload) setNonce((n) => n + 1); } catch (e) { setErr(e as ApiError); setStatus("저장 실패"); }
    }, reload ? 300 : 700);
  }, [projectId, name]);

  /** 문서를 바꾼다. reload: 블록 추가·삭제·이동처럼 캔버스를 다시 그려야 할 때. */
  const update = useCallback((fn: (d: ProjectDoc) => ProjectDoc, reload = false) => {
    const cur = docRef.current;
    if (!cur) return;
    const next = fn(structuredClone(cur));
    setHist((h) => ({ past: [...h.past, cur].slice(-HISTORY_MAX), future: [] }));
    setDoc(next);
    docRef.current = next;
    persist(next, reload);
  }, [persist]);

  function undo() {
    const cur = docRef.current;
    if (!cur || !hist.past.length) return;
    const prev = hist.past[hist.past.length - 1];
    setHist({ past: hist.past.slice(0, -1), future: [cur, ...hist.future] });
    setDoc(prev); docRef.current = prev; setElSel(null); persist(prev, true);
  }
  function redo() {
    const cur = docRef.current;
    if (!cur || !hist.future.length) return;
    const next = hist.future[0];
    setHist({ past: [...hist.past, cur], future: hist.future.slice(1) });
    setDoc(next); docRef.current = next; setElSel(null); persist(next, true);
  }

  const resolve = useCallback((v: string) => (v.startsWith("obj:") ? urls[v] ?? "" : v), [urls]);
  const liveCss = useCallback((b: ProjectBlock) => resolveRefs([blockOptionsCss(`#${b.blockId}-${b.uid}`, b.opts), b.css ?? ""].filter(Boolean).join("\n"), resolve), [resolve]);

  // ── 캔버스 메시지 ──
  useEffect(() => {
    function onMsg(e: MessageEvent) {
      if (e.source !== frame.current?.contentWindow) return;
      const m = e.data as { type?: string; [k: string]: unknown };
      switch (m.type) {
        case "am:ready": {
          const list = (m.blocks as BlockInfo[]) ?? [];
          setBlockInfo(Object.fromEntries(list.map((b) => [b.uid, b])));
          send({ type: "am:mode", edit: editOnRef.current });
          if (scrollY.current) send({ type: "am:scrollTo", y: scrollY.current });
          break;
        }
        case "am:change": {
          const uid = m.uid as string, html = m.html as string;
          update((d) => { const b = findBlock(d, uid); if (b) { b.html = html; delete b.texts; delete b.images; } return d; }, !!m.reload);
          break;
        }
        case "am:select": {
          const block = m.block as BlockInfo;
          setSelUid(block.uid);
          setBlockInfo((bi) => ({ ...bi, [block.uid]: block }));
          setElSel({ uid: m.uid as string, k: m.k as string, info: m.info as ElInfo });
          setTab((t) => (t === "block" || t === "el" ? t : "el"));
          break;
        }
        case "am:blockinfo": { const block = m.block as BlockInfo; setBlockInfo((bi) => ({ ...bi, [block.uid]: block })); break; }
        case "am:opts": setSelUid(m.uid as string); setTab("block"); break;
        case "am:deselect": setElSel(null); break;
        case "am:notice": window.alert(String(m.text ?? "")); break;
        case "am:scroll": scrollY.current = Number(m.y) || 0; break;
        case "am:blockcmd": blockCmd(m.uid as string, m.cmd as string); break;
      }
    }
    window.addEventListener("message", onMsg);
    return () => window.removeEventListener("message", onMsg);
  });
  const editOnRef = useRef(editOn);
  editOnRef.current = editOn;

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (!(e.ctrlKey || e.metaKey) || (e.target as HTMLElement)?.closest?.("input,textarea,select")) return;
      if (e.key.toLowerCase() === "z" && !e.shiftKey) { e.preventDefault(); undo(); }
      if ((e.key.toLowerCase() === "z" && e.shiftKey) || e.key.toLowerCase() === "y") { e.preventDefault(); redo(); }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  function blockCmd(uid: string, cmd: string) {
    if (cmd === "up" || cmd === "down") move(uid, cmd === "up" ? -1 : 1);
    if (cmd === "dup") update((d) => { const l = listOf(d, uid); const i = l ? l.findIndex((x) => x.uid === uid) : -1; if (!l || i < 0 || l[i].area !== "content") return d; l.splice(i + 1, 0, { ...structuredClone(l[i]), uid: newUid() }); return d; }, true);
    if (cmd === "del" && window.confirm("이 블록을 뺄까요? (되돌리기로 살릴 수 있습니다)")) {
      const shared = docRef.current?.blocks.find((x) => x.uid === uid && x.area !== "content");
      if (shared && docRef.current?.pages?.length && !window.confirm("헤더·푸터는 모든 페이지가 함께 씁니다. 모든 페이지에서 빠집니다. 계속할까요?")) return;
      update((d) => { const l = listOf(d, uid); if (l) l.splice(l.findIndex((x) => x.uid === uid), 1); return d; }, true);
      if (selUid === uid) { setSelUid(null); setElSel(null); }
    }
  }
  function move(uid: string, dir: -1 | 1) {
    update((d) => {
      const l = listOf(d, uid);
      if (!l) return d;
      const i = l.findIndex((b) => b.uid === uid);
      const j = i + dir;
      if (i < 0 || j < 0 || j >= l.length || l[j].area !== l[i].area) return d;
      [l[i], l[j]] = [l[j], l[i]];
      return d;
    }, true);
  }
  async function saveMyBlock() {
    const d = docRef.current; if (!d || !selUid) return;
    const b = findBlock(d, selUid); if (!b) return;
    const meta = props.blocks.find((x) => x.id === b.blockId);
    const title = window.prompt("내 블록 이름", meta ? `${meta.title} (내 블록)` : "내 블록");
    if (title === null) return;
    try { await api("/api/myblocks", { method: "POST", json: { title, block: b } }); setStatus("내 블록으로 저장했습니다"); } catch (e) { setErr(e as ApiError); }
  }

  function addBlock(b: LiteBlock, saved?: Omit<ProjectBlock, "uid">) {
    const uid = newUid();
    update((d) => {
      const nb: ProjectBlock = saved ? { ...structuredClone(saved), uid } : { uid, blockId: b.id, area: b.area };
      if (b.area !== "content") { d.blocks = d.blocks.filter((x) => x.area !== b.area); d.blocks[b.area === "header" ? "unshift" : "push"](nb); return d; }
      const page = pageId === MAIN_PAGE ? null : d.pages?.find((p) => p.id === pageId);
      if (page) { const at = selUid ? page.blocks.findIndex((x) => x.uid === selUid) : -1; page.blocks.splice(at >= 0 ? at + 1 : page.blocks.length, 0, nb); return d; }
      const at = selUid ? d.blocks.findIndex((x) => x.uid === selUid) : -1;
      const lastContent = d.blocks.map((x) => x.area).lastIndexOf("content");
      const footerAt = d.blocks.findIndex((x) => x.area === "footer");
      const idx = at >= 0 && d.blocks[at].area === "content" ? at + 1 : lastContent >= 0 ? lastContent + 1 : footerAt >= 0 ? footerAt : d.blocks.length;
      d.blocks.splice(idx, 0, nb);
      return d;
    }, true);
    setSelUid(uid); setAdding(false);
  }

  // ── 제어판 → 캔버스 ──
  const applyEl = (op: string, value: unknown) => { if (elSel) send({ type: "am:apply", uid: elSel.uid, k: elSel.k, op, value }); };
  const applyBlock = (op: string, value: unknown) => {
    if (!selUid) return;
    send({ type: "am:block", uid: selUid, op, value });
    // 헤더 메뉴를 바꾸면 푸터 메뉴(footer-gnb)도 같이 맞춘다(원본 에디터와 같은 동작).
    if (op === "menu" && (value as { syncFooter?: boolean }).syncFooter && blockInfo[selUid]?.header) {
      const foot = docRef.current?.blocks.find((b) => b.area === "footer" && blockInfo[b.uid]?.menu);
      if (foot) send({ type: "am:block", uid: foot.uid, op, value });
    }
  };
  function setOpts(o: BlockOpts) {
    if (!selUid) return;
    const clean = Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined)) as BlockOpts;
    update((d) => { const b = findBlock(d, selUid); if (b) { if (Object.keys(clean).length) b.opts = clean; else delete b.opts; send({ type: "am:css", uid: b.uid, css: liveCss(b) }); } return d; });
  }
  function setCss(css: string) {
    if (!selUid) return;
    update((d) => { const b = findBlock(d, selUid); if (b) { if (css.trim()) b.css = css; else delete b.css; send({ type: "am:css", uid: b.uid, css: liveCss(b) }); } return d; });
  }
  function setHtml(html: string) {
    if (!selUid) return;
    update((d) => { const b = findBlock(d, selUid); if (b && html.trim()) { b.html = html; delete b.texts; delete b.images; } return d; }, true);
  }
  function setStyle(s: ProjectStyle) {
    update((d) => { if (Object.keys(s).length) d.style = s; else delete d.style; return d; });
    send({ type: "am:style", css: styleCss(Object.keys(s).length ? s : undefined) });
  }
  function pickPhoto(ref: string, url: string) {
    if (ref.startsWith("obj:")) setUrls((u) => ({ ...u, [ref]: url }));
    if (photoTarget === "el") applyEl("src", ref.startsWith("obj:") ? `${url}#am-ref=${encodeURIComponent(ref)}` : ref);
    if (photoTarget === "bg" && selUid) {
      const b = doc ? findBlock(doc, selUid) : undefined;
      const next = { ...(b?.opts ?? {}), bgImage: ref };
      const res = (v: string) => (v === ref ? url : resolve(v));
      update((d) => { const bb = findBlock(d, selUid); if (bb) bb.opts = next; return d; });
      if (b) send({ type: "am:css", uid: b.uid, css: resolveRefs([blockOptionsCss(`#${b.blockId}-${b.uid}`, next), b.css ?? ""].filter(Boolean).join("\n"), res) });
    }
    if (photoTarget === "og") setSeo({ ...(curSeo() ?? {}), ogImage: ref });
    if (photoTarget === "siteOg") setSite({ ...(docRef.current?.site ?? {}), seo: { ...(docRef.current?.site?.seo ?? {}), ogImage: ref } });
    if (photoTarget === "favicon") setSite({ ...(docRef.current?.site ?? {}), favicon: ref });
    setPhotoTarget(null);
  }

  // ── 페이지 ──
  function curSeo(): PageSeo | undefined {
    const d = docRef.current;
    return pageId === MAIN_PAGE ? d?.seo : d?.pages?.find((p) => p.id === pageId)?.seo;
  }
  function setSeo(seo: PageSeo) {
    const clean = Object.fromEntries(Object.entries(seo).filter(([, v]) => v)) as PageSeo;
    update((d) => {
      const has = Object.keys(clean).length > 0;
      if (pageId === MAIN_PAGE) { if (has) d.seo = clean; else delete d.seo; }
      else { const p = d.pages?.find((x) => x.id === pageId); if (p) { if (has) p.seo = clean; else delete p.seo; } }
      return d;
    });
  }
  function setSite(site: SiteSettings) {
    update((d) => { const seo = site.seo && Object.fromEntries(Object.entries(site.seo).filter(([, v]) => v)); const n: SiteSettings = { ...(site.favicon ? { favicon: site.favicon } : {}), ...(seo && Object.keys(seo).length ? { seo } : {}), ...(site.formUrl ? { formUrl: site.formUrl } : {}) }; if (Object.keys(n).length) d.site = n; else delete d.site; return d; });
  }
  function addPage() {
    const d = docRef.current;
    if (!d) return;
    if ((d.pages?.length ?? 0) >= MAX_PAGES) { setErr(new Error(`페이지는 메인 포함 최대 ${MAX_PAGES + 1}개까지 만들 수 있습니다.`)); return; }
    const name = window.prompt("새 페이지 이름(예: 회사소개, 문의)", "새 페이지");
    if (!name?.trim()) return;
    const used = new Set(d.pages?.map((p) => p.file));
    let n = (d.pages?.length ?? 0) + 2;
    while (used.has(`page${n}`)) n++;
    const id = newUid();
    update((x) => { x.pages = [...(x.pages ?? []), { id, name: name.trim().slice(0, 40), file: `page${n}`, blocks: [] }]; return x; });
    switchPage(id);
  }
  function duplicatePage() {
    const d = docRef.current;
    if (!d) return;
    if ((d.pages?.length ?? 0) >= MAX_PAGES) { setErr(new Error(`페이지는 메인 포함 최대 ${MAX_PAGES + 1}개까지 만들 수 있습니다.`)); return; }
    const src = pageId === MAIN_PAGE ? null : d.pages?.find((p) => p.id === pageId);
    const blocks = (src ? src.blocks : d.blocks.filter((b) => b.area === "content")).map((b) => ({ ...structuredClone(b), uid: newUid() }));
    const used = new Set(d.pages?.map((p) => p.file));
    const baseFile = (src?.file ?? "home").replace(/-copy\d*$/, "").slice(0, 32);
    let file = `${baseFile}-copy`, n = 2;
    while (used.has(file)) file = `${baseFile}-copy${n++}`;
    const id = newUid();
    const name = `${src?.name ?? "메인"} 복사`.slice(0, 40);
    update((x) => { const list = x.pages ?? []; const at = src ? list.findIndex((p) => p.id === src.id) + 1 : 0; list.splice(at, 0, { id, name, file, ...(src?.seo ? { seo: structuredClone(src.seo) } : {}), blocks }); x.pages = list; return x; });
    switchPage(id);
  }
  function movePage(dir: -1 | 1) {
    update((d) => {
      const list = d.pages ?? []; const i = list.findIndex((p) => p.id === pageId); const j = i + dir;
      if (i < 0 || j < 0 || j >= list.length) return d;
      [list[i], list[j]] = [list[j], list[i]]; return d;
    });
  }
  function renamePage(name: string, file: string) {
    const f = file.trim().toLowerCase();
    if (!isPageFile(f)) { setErr(new Error("파일 이름은 영문 소문자·숫자·하이픈(-)만, 40자 이하로 적어 주세요(index는 메인 페이지 몫).")); return; }
    if (docRef.current?.pages?.some((p) => p.id !== pageId && p.file === f)) { setErr(new Error("같은 파일 이름의 페이지가 이미 있습니다.")); return; }
    update((d) => { const p = d.pages?.find((x) => x.id === pageId); if (p) { p.name = name.trim().slice(0, 40) || p.name; p.file = f; } return d; });
  }
  function deletePage() {
    if (pageId === MAIN_PAGE || !window.confirm("이 페이지를 지울까요? (되돌리기로 살릴 수 있습니다)")) return;
    const id = pageId;
    update((d) => { d.pages = d.pages?.filter((p) => p.id !== id); if (!d.pages?.length) delete d.pages; return d; });
    switchPage(MAIN_PAGE);
  }
  function switchPage(id: string) { setPageId(id); setSelUid(null); setElSel(null); scrollY.current = 0; }
  function toggleEdit() { const v = !editOn; setEditOn(v); send({ type: "am:mode", edit: v }); if (!v) setElSel(null); }
  function zoomStep(dir: 1 | -1) { const i = ZOOMS.findIndex((z) => z >= zoom - 0.001); setZoom(ZOOMS[Math.min(ZOOMS.length - 1, Math.max(0, (i < 0 ? 4 : i) + dir))]); }
  async function rewrite(uid?: string) {
    if (brief.trim().length < 4) { setErr(new Error("오른쪽 위 「내 사업 설명」에 업종·회사 이름·하는 일을 한두 문장 적어 주세요.")); return; }
    setErr(null); setBusy(uid ? "이 블록 문구를 바꾸는 중입니다…" : "페이지 전체 문구를 바꾸는 중입니다(약 30~90초)…");
    try {
      await api("/api/ai/rewrite", { json: { projectId, uid, page: pageId, tone, brief, model } });
      const r = await api<{ doc: ProjectDoc }>(`/api/projects/${projectId}`);
      setHist((h) => ({ past: docRef.current ? [...h.past, docRef.current].slice(-HISTORY_MAX) : h.past, future: [] })); setDoc(r.doc); docRef.current = r.doc; setNonce((n) => n + 1);
    } catch (e) { setErr(e as ApiError); }
    setBusy("");
  }

  async function downloadZip() {
    setErr(null); setBusy("ZIP을 만드는 중입니다…");
    try {
      const plan = await api<{ name: string; html: string; pages?: { path: string; html: string }[]; files: { path: string; url: string }[] }>(`/api/projects/${projectId}/export`);
      const entries = (plan.pages ?? [{ path: "index.html", html: plan.html }]).map((pg) => ({ path: pg.path, data: new TextEncoder().encode(pg.html) }));
      let miss = 0;
      const q = [...plan.files];
      await Promise.all(Array.from({ length: 6 }, async () => {
        while (q.length) {
          const f = q.shift()!;
          const r = await fetch(f.url).catch(() => null);
          if (r?.ok) entries.push({ path: f.path, data: new Uint8Array(await r.arrayBuffer()) }); else miss++;
        }
      }));
      const blob = new Blob([makeZip(entries) as BlobPart], { type: "application/zip" });
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob); a.download = `${(plan.name || "homepage").replace(/[\\/:*?"<>|]/g, "_")}.zip`; a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 5000);
      if (miss) setErr(new Error(`파일 ${miss}개를 받지 못해 ZIP에서 빠졌습니다. 다시 시도해 보세요.`));
    } catch (e) { setErr(e as ApiError); }
    setBusy("");
  }

  async function publish() {
    if (!window.confirm("내 Vercel 계정에 이 홈페이지를 공개할까요? (회원 본인 Vercel 토큰 사용)")) return;
    setErr(null); setBusy("내 Vercel 계정에 공개하는 중입니다(약 30초~2분)…");
    try { const r = await api<{ url: string }>(`/api/projects/${projectId}/publish`, { method: "POST" }); setPublished(r.url); } catch (e) { setErr(e as ApiError); }
    setBusy("");
  }

  if (!doc) return <div className="studio"><ErrorNote error={err} /><p className="muted">{status}</p></div>;
  const selected = selUid ? findBlock(doc, selUid) ?? null : null;
  const shown = pageBlocks(doc, pageId) ?? doc.blocks;
  const curPage = pageId === MAIN_PAGE ? null : doc.pages?.find((p) => p.id === pageId) ?? null;
  const meta = selected ? byId.get(selected.blockId) : undefined;
  const dev = DEVICES[device];
  const aiBox = (
    <div className="ai-box">
      <ModelPicker value={model} onChange={setModel} />
      <label className="fld"><span>내 사업 설명</span><textarea rows={3} placeholder="예: 강남역 근처 1:1 필라테스 「바디온」. 체형 교정 전문, 첫 상담 무료, 02-000-0000" value={brief} onChange={(e) => { setBrief(e.target.value); localStorage.setItem(`hb:brief:${projectId}`, e.target.value); }} /></label>
      <label className="fld"><span>말투</span><select value={tone} onChange={(e) => setTone(e.target.value)}>{TONES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></label>
      <button type="button" className="primary" disabled={!!busy} onClick={() => rewrite()}><Sparkles size={15} /> 페이지 전체 문구 바꾸기</button>
      {selected && <button type="button" className="ghost" disabled={!!busy} onClick={() => rewrite(selected.uid)}><Wand2 size={14} /> 선택한 블록만 바꾸기</button>}
    </div>
  );

  return (
    <div className="studio">
      <div className="studio-top">
        <a className="subtle-link" href="/projects">← 내 프로젝트</a>
        <input className="studio-name" value={name} onChange={(e) => { setName(e.target.value); persist(doc, false, e.target.value); }} aria-label="프로젝트 이름" />
        <span className="muted studio-status">{status}</span>
        <span className="seg" aria-label="되돌리기">
          <button type="button" onClick={undo} disabled={!hist.past.length} title="되돌리기 (Ctrl+Z)"><Undo2 size={16} /></button>
          <button type="button" onClick={redo} disabled={!hist.future.length} title="다시하기 (Ctrl+Y)"><Redo2 size={16} /></button>
        </span>
        <span className="seg zoom" aria-label="확대">
          <button type="button" onClick={() => zoomStep(-1)} title="축소"><Minus size={14} /></button>
          <select value={zoom} onChange={(e) => setZoom(Number(e.target.value))} aria-label="확대 비율">{ZOOMS.map((z) => <option key={z} value={z}>{Math.round(z * 100)}%</option>)}</select>
          <button type="button" onClick={() => zoomStep(1)} title="확대"><Plus size={14} /></button>
          <button type="button" onClick={() => setZoom(1)} title="원래대로">100%</button>
        </span>
        <button type="button" className={`ghost edit-toggle${editOn ? " on" : ""}`} onClick={toggleEdit} title="편집 모드를 끄면 링크·버튼이 실제 사이트처럼 동작합니다">{editOn ? <MousePointer2 size={15} /> : <Hand size={15} />} 편집 모드 {editOn ? "켜짐" : "꺼짐"}</button>
        <div className="seg">
          {(Object.keys(DEVICES) as (keyof typeof DEVICES)[]).map((k) => { const I = DEVICES[k].icon; return <button key={k} type="button" aria-pressed={device === k} onClick={() => setDevice(k)} title={DEVICES[k].label}><I size={16} /></button>; })}
        </div>
        <button type="button" className="ghost" onClick={downloadZip} disabled={!!busy}><Download size={16} /> ZIP 받기</button>
        <button type="button" className="primary" onClick={publish} disabled={!!busy}><Rocket size={16} /> 내 Vercel로 공개</button>
      </div>
      {published && <p className="notice">공개 주소: <a href={published} target="_blank" rel="noreferrer">{published} <ExternalLink size={12} /></a></p>}
      {busy && <p className="notice">{busy}</p>}
      <ErrorNote error={err} />
      <div className="studio-grid">
        <aside className="studio-left">
          <div className="page-bar">
            <select value={pageId} onChange={(e) => switchPage(e.target.value)} aria-label="페이지 고르기">
              <option value={MAIN_PAGE}>메인 (index.html)</option>
              {(doc.pages ?? []).map((p) => <option key={p.id} value={p.id}>{p.name} ({p.file}.html)</option>)}
            </select>
            <button type="button" className="ghost sm" onClick={addPage} title="페이지 추가"><Plus size={14} /></button>
            <button type="button" className="ghost sm" onClick={duplicatePage} title={curPage ? "이 페이지 복제" : "메인 본문으로 새 페이지 만들기"}><Copy size={14} /></button>
            {curPage && <button type="button" className="ghost sm" onClick={() => movePage(-1)} title="페이지 순서 앞으로" disabled={doc.pages?.[0]?.id === pageId}><ArrowUp size={14} /></button>}
            {curPage && <button type="button" className="ghost sm" onClick={() => movePage(1)} title="페이지 순서 뒤로" disabled={doc.pages?.[doc.pages.length - 1]?.id === pageId}><ArrowDown size={14} /></button>}
            {curPage && <button type="button" className="ghost sm" onClick={deletePage} title="이 페이지 지우기"><Trash2 size={14} /></button>}
            <button type="button" className="ghost sm" onClick={() => setVersionsOn(true)} title="버전 기록"><History size={14} /></button>
          </div>
          <div className="studio-left-head"><strong>블록 {shown.length}개</strong><button type="button" className="primary sm" onClick={() => setAdding(true)}><Plus size={15} /> 블록 추가</button></div>
          <ol className="blk-list">
            {shown.map((b) => { const m = byId.get(b.blockId); return (
              <li key={b.uid} aria-current={selUid === b.uid ? "true" : undefined}>
                <button type="button" className="blk-main" onClick={() => { setSelUid(b.uid); setTab("block"); send({ type: "am:focus", uid: b.uid }); }}>
                  <img src={`${props.assetBase}/thumbs/${b.blockId}.png`} alt="" loading="lazy" />
                  <span><small>{m?.kind ?? "블록"}{curPage && b.area !== "content" ? " · 공통" : ""}{b.html || b.opts ? " · 수정됨" : ""}</small>{m?.title ?? b.blockId}</span>
                </button>
                <span className="blk-tools">
                  <button type="button" aria-label="위로" onClick={() => move(b.uid, -1)}><ArrowUp size={14} /></button>
                  <button type="button" aria-label="아래로" onClick={() => move(b.uid, 1)}><ArrowDown size={14} /></button>
                  {b.area === "content" && <button type="button" aria-label="복제" onClick={() => blockCmd(b.uid, "dup")}><Copy size={14} /></button>}
                  <button type="button" aria-label="빼기" onClick={() => blockCmd(b.uid, "del")}><Trash2 size={14} /></button>
                </span>
              </li>
            ); })}
          </ol>
        </aside>
        <section className="studio-center">
          <div className="canvas-scale" style={{ width: dev.w === "100%" ? `${100 / zoom}%` : dev.w, transform: `scale(${zoom})`, transformOrigin: dev.w === "100%" ? "top left" : "top center" }}>
            <iframe ref={frame} title="편집 캔버스" src={`/api/projects/${projectId}/preview?edit=1&page=${pageId}&n=${nonce}`} key={`${pageId}-${nonce}`} style={{ width: "100%", height: `calc((100vh - 170px) / ${zoom})` }} />
          </div>
        </section>
        <aside className="studio-right">
          <Inspector
            tab={tab} setTab={setTab}
            el={elSel?.info ?? null}
            block={selUid ? blockInfo[selUid] ?? null : null}
            blockTitle={meta ? `${meta.kind} · ${meta.title}` : ""}
            opts={selected?.opts ?? {}}
            customCss={selected?.css ?? ""}
            html={selected?.html ?? null}
            style={doc.style ?? {}}
            onApply={applyEl} onBlock={applyBlock} onOpts={setOpts} onCss={setCss} onHtml={setHtml} onStyle={setStyle}
            onSaveMyBlock={saveMyBlock}
          onPickBlockImage={(k) => { if (selUid) { send({ type: "am:selectK", uid: selUid, k }); setPhotoTarget("el"); } }}
          onPickImage={(t) => setPhotoTarget(t)}
            ai={aiBox}
            page={{ isMain: !curPage, name: curPage?.name ?? "메인", file: curPage?.file ?? "index" }}
            pages={[{ file: "index", name: "메인" }, ...(doc.pages ?? []).map((p) => ({ file: p.file, name: p.name }))]}
            seo={(curPage ? curPage.seo : doc.seo) ?? {}}
            site={doc.site ?? {}}
            resolve={resolve}
            onRenamePage={renamePage} onSeo={setSeo} onSite={setSite}
          />
        </aside>
      </div>
      {adding && <BlockPicker blocks={props.blocks} assetBase={props.assetBase} owner={props.owner} onPick={addBlock} onClose={() => setAdding(false)} />}
      {versionsOn && <VersionsModal projectId={projectId} onClose={() => setVersionsOn(false)} onRestore={(d) => { setVersionsOn(false); update(() => d, true); switchPage(MAIN_PAGE); setStatus("버전을 되돌렸습니다(되돌리기로 취소 가능)"); }} />}
      {photoTarget && <PhotoPicker projectId={projectId} onClose={() => setPhotoTarget(null)} onPick={pickPhoto} />}
    </div>
  );
}

type MyBlockItem = { id: string; title: string; savedAt: string; block: Omit<ProjectBlock, "uid"> };
function BlockPicker({ blocks, assetBase, owner, onPick, onClose }: { blocks: LiteBlock[]; assetBase: string; owner: string; onPick: (b: LiteBlock, saved?: Omit<ProjectBlock, "uid">) => void; onClose: () => void }) {
  const [mineOn, setMineOn] = useState(false);
  const [mine, setMine] = useState<MyBlockItem[] | null>(null);
  const [mineErr, setMineErr] = useState<Error | null>(null);
  useEffect(() => { if (mineOn && mine === null) api<{ items: MyBlockItem[] }>("/api/myblocks").then((r) => setMine(r.items)).catch(setMineErr); }, [mineOn, mine]);
  const byId = useMemo(() => new Map(blocks.map((b) => [b.id, b])), [blocks]);
  async function delMine(id: string) {
    if (!window.confirm("이 내 블록을 지울까요? (이미 프로젝트에 넣은 블록은 그대로입니다)")) return;
    try { await api(`/api/myblocks?id=${id}`, { method: "DELETE" }); setMine((l) => (l ?? []).filter((x) => x.id !== id)); } catch (e) { setMineErr(e as Error); }
  }
  const [q, setQ] = useState("");
  const [kind, setKind] = useState("");
  const [onlyMarked, setOnlyMarked] = useState(false);
  const { items } = useBookmarks(owner);
  const marked = useMemo(() => new Set(items.filter((b) => b.kind === "block").map((b) => b.id)), [items]);
  const kinds = useMemo(() => [...new Set(blocks.map((b) => b.kind))], [blocks]);
  const needle = q.trim().toLowerCase();
  const list = blocks.filter((b) => (!onlyMarked || marked.has(b.id)) && (!kind || b.kind === kind) && (!needle || `${b.title} ${b.kind} ${b.template}`.toLowerCase().includes(needle))).slice(0, 120);
  return (
    <div className="hb-modal" role="dialog" aria-label="블록 추가">
      <div className="hb-modal-box">
        <div className="hb-modal-head"><strong>블록 추가</strong><button type="button" aria-label="닫기" onClick={onClose}><X size={18} /></button></div>
        <div className="actions">
          <input placeholder="찾기 (예: 후기, 가격, 문의)" value={q} onChange={(e) => setQ(e.target.value)} />
          <select value={kind} onChange={(e) => setKind(e.target.value)}><option value="">모든 종류</option>{kinds.map((k) => <option key={k}>{k}</option>)}</select>
          <label className="chk"><input type="checkbox" checked={onlyMarked} onChange={(e) => setOnlyMarked(e.target.checked)} /> 북마크만 ({marked.size})</label>
          <label className="chk"><input type="checkbox" checked={mineOn} onChange={(e) => setMineOn(e.target.checked)} /> 내 블록</label>
        </div>
        {mineOn ? (
          <div className="pick-grid">
            {mineErr && <ErrorNote error={mineErr} />}
            {mine === null && !mineErr && <p className="muted">불러오는 중…</p>}
            {mine?.map((m) => {
              const base = byId.get(m.block.blockId);
              return (
                <div key={m.id} className="pick-card" style={{ position: "relative" }}>
                  <button type="button" style={{ all: "unset", cursor: "pointer", display: "contents" }} onClick={() => base && onPick(base, m.block)} disabled={!base}>
                    <img src={`${assetBase}/thumbs/${m.block.blockId}.png`} alt="" loading="lazy" />
                    <span><small>내 블록 · {base ? base.kind : "원본 없음"} · {new Date(m.savedAt).toLocaleDateString("ko-KR")}</small>{m.title}</span>
                  </button>
                  <button type="button" className="ghost sm danger" title="지우기" style={{ position: "absolute", top: 4, right: 4 }} onClick={() => delMine(m.id)}><Trash2 size={12} /></button>
                </div>
              );
            })}
            {mine && !mine.length && <p className="muted">아직 저장한 내 블록이 없습니다. 캔버스에서 블록을 고친 뒤 오른쪽 「블록」 탭의 「내 블록으로 저장」을 누르세요. 일반 회원은 저장한 지 30일 뒤 정리됩니다.</p>}
          </div>
        ) : (
        <div className="pick-grid">
          {list.map((b) => (
            <button key={b.id} type="button" className="pick-card" onClick={() => onPick(b)}>
              <img src={`${assetBase}/thumbs/${b.id}.png`} alt="" loading="lazy" />
              <span><small>{b.kind} · {b.template}</small>{b.title}</span>
            </button>
          ))}
          {!list.length && <p className="muted">맞는 블록이 없습니다.</p>}
        </div>
        )}
      </div>
    </div>
  );
}

function PhotoPicker({ projectId, onPick, onClose }: { projectId: string; onPick: (ref: string, url: string) => void; onClose: () => void }) {
  const [tab, setTab] = useState<"search" | "ai" | "mine" | "upload">("search");
  const [provider, setProvider] = useState("unsplash");
  const [q, setQ] = useState("");
  const [hits, setHits] = useState<{ thumb: string; full: string; credit: string }[]>([]);
  const [mine, setMine] = useState<{ ref: string; url: string; bucket: string }[] | null>(null);
  const [prompt, setPrompt] = useState("");
  const [imgModel, setImgModel] = useState(DEFAULT_IMAGE_MODEL);
  const [aspect, setAspect] = useState("16:9");
  const [busy, setBusy] = useState("");
  const [err, setErr] = useState<Error | null>(null);
  useEffect(() => { if (tab === "mine" && mine === null) api<{ items: { ref: string; url: string; bucket: string }[] }>("/api/photos/mine").then((r) => setMine(r.items)).catch(setErr); }, [tab, mine]);

  async function search() { setErr(null); setBusy("찾는 중…"); try { setHits((await api<{ hits: typeof hits }>(`/api/photos/search?provider=${provider}&q=${encodeURIComponent(q)}`)).hits); } catch (e) { setErr(e as ApiError); } setBusy(""); }
  async function useStock(h: { full: string }) {
    if (provider !== "pixabay") { onPick(h.full, h.full); return; } // Unsplash·Pexels는 주소로 바로(내 공간 사용 없음)
    setBusy("내 공간에 저장하는 중…");
    try { const r = await api<{ ref: string; url: string }>("/api/photos/upload", { json: { projectId, url: h.full } }); onPick(r.ref, r.url); } catch (e) { setErr(e as ApiError); }
    setBusy("");
  }
  async function generate() {
    if (!window.confirm("회원 본인 키로 사진 1장을 만듭니다. 모델 요금이 본인 계정에 청구됩니다. 만들까요?")) return;
    setErr(null); setBusy("사진을 만드는 중입니다(약 10~60초)…");
    try { const r = await api<{ ref: string; url: string }>("/api/photos/generate", { json: { projectId, prompt, model: imgModel, aspect } }); onPick(r.ref, r.url); } catch (e) { setErr(e as ApiError); }
    setBusy("");
  }
  async function upload(file: File) {
    setErr(null); setBusy("올리는 중…");
    const fd = new FormData(); fd.append("projectId", projectId); fd.append("file", file);
    try { const r = await api<{ ref: string; url: string }>("/api/photos/upload", { method: "POST", body: fd }); onPick(r.ref, r.url); } catch (e) { setErr(e as ApiError); }
    setBusy("");
  }
  return (
    <div className="hb-modal" role="dialog" aria-label="사진 바꾸기">
      <div className="hb-modal-box">
        <div className="hb-modal-head"><strong>사진 바꾸기</strong><button type="button" aria-label="닫기" onClick={onClose}><X size={18} /></button></div>
        <div className="seg wide">
          {([["search", "무료 사진 찾기"], ["ai", "AI로 만들기"], ["mine", "내 사진(다른 프로그램 포함)"], ["upload", "올리기"]] as const).map(([k, l]) => <button key={k} type="button" aria-pressed={tab === k} onClick={() => setTab(k)}>{l}</button>)}
        </div>
        <ErrorNote error={err} />
        {busy && <p className="notice">{busy}</p>}
        {tab === "search" && (<>
          <div className="actions"><select value={provider} onChange={(e) => setProvider(e.target.value)}><option value="unsplash">Unsplash</option>{/* Pexels: API 키 발급을 하지 않아 잠시 숨김(2026-12-18) <option value="pexels">Pexels</option> */}<option value="pixabay">Pixabay</option></select><input placeholder="찾을 낱말 (영어가 더 잘 찾습니다)" value={q} onChange={(e) => setQ(e.target.value)} onKeyDown={(e) => e.key === "Enter" && search()} /><button type="button" className="primary" onClick={search} disabled={!q.trim()}>찾기</button></div>
          <div className="pick-grid">{hits.map((h) => <button key={h.full} type="button" className="pick-card" onClick={() => useStock(h)}><img src={h.thumb} alt="" loading="lazy" /><span><small>{h.credit}</small></span></button>)}</div>
        </>)}
        {tab === "ai" && (<div className="stack">
          <textarea rows={3} placeholder="어떤 사진이 필요한가요? (예: 밝은 필라테스 스튜디오에서 수업하는 강사와 회원)" value={prompt} onChange={(e) => setPrompt(e.target.value)} />
          <div className="actions">
            <select value={imgModel} onChange={(e) => setImgModel(e.target.value)}>{IMAGE_MODELS.map((m) => <option key={m.id} value={m.id}>{m.label} · {m.price}</option>)}</select>
            <select value={aspect} onChange={(e) => setAspect(e.target.value)}>{["16:9", "4:3", "1:1", "3:4", "9:16"].map((a) => <option key={a}>{a}</option>)}</select>
            <button type="button" className="primary" onClick={generate} disabled={prompt.trim().length < 2 || !!busy}><Sparkles size={15} /> 만들기</button>
          </div>
          <small className="muted">회원 본인 OpenAI·Gemini 키로 만들고, 결과는 내 저장공간에 저장됩니다(용량에 포함, 일반 회원 30일 보관).</small>
        </div>)}
        {tab === "mine" && (mine === null ? <p className="muted">불러오는 중…</p> : mine.length === 0 ? <p className="muted">내 공간에 그림이 아직 없습니다.</p> : (
          <div className="pick-grid">{mine.map((m) => <button key={m.ref} type="button" className="pick-card" onClick={() => onPick(m.ref, m.url)}><img src={m.url} alt="" loading="lazy" /><span><small>{m.bucket}</small></span></button>)}</div>
        ))}
        {tab === "upload" && (<label className="upload-box"><Upload size={22} /><span>그림 파일 고르기 (webp·png·jpg·gif, 4MB 이하)</span><input type="file" accept="image/webp,image/png,image/jpeg,image/gif" onChange={(e) => e.target.files?.[0] && upload(e.target.files[0])} /></label>)}
      </div>
    </div>
  );
}

function VersionsModal({ projectId, onRestore, onClose }: { projectId: string; onRestore: (d: ProjectDoc) => void; onClose: () => void }) {
  const [items, setItems] = useState<{ name: string; at: number; label: string }[] | null>(null);
  const [err, setErr] = useState<Error | null>(null);
  const [busy, setBusy] = useState("");
  const load = useCallback(() => api<{ items: { name: string; at: number; label: string }[] }>(`/api/projects/${projectId}/versions`).then((r) => setItems(r.items)).catch(setErr), [projectId]);
  useEffect(() => { void load(); }, [load]);
  async function snap(label: string) {
    setBusy("저장하는 중…"); setErr(null);
    try { await api(`/api/projects/${projectId}/versions`, { json: { label } }); await load(); } catch (e) { setErr(e as Error); }
    setBusy("");
  }
  async function restore(name: string) {
    if (!window.confirm("이 버전으로 되돌릴까요? 지금 상태는 먼저 버전으로 저장해 둡니다.")) return;
    setBusy("되돌리는 중…"); setErr(null);
    try {
      await api(`/api/projects/${projectId}/versions`, { json: { label: "되돌리기 전 자동 저장" } });
      const r = await api<{ doc: ProjectDoc }>(`/api/projects/${projectId}/versions?v=${encodeURIComponent(name)}`);
      onRestore(r.doc);
    } catch (e) { setErr(e as Error); }
    setBusy("");
  }
  return (
    <div className="hb-modal" role="dialog" aria-label="버전 기록">
      <div className="hb-modal-box" style={{ maxWidth: 520 }}>
        <div className="hb-modal-head"><strong>버전 기록</strong><button type="button" aria-label="닫기" onClick={onClose}><X size={18} /></button></div>
        <div className="actions">
          <button type="button" className="primary sm" disabled={!!busy} onClick={() => { const l = window.prompt("버전 이름(선택)", ""); if (l !== null) void snap(l); }}>지금 버전 저장</button>
          {busy && <span className="muted">{busy}</span>}
        </div>
        {err && <ErrorNote error={err} />}
        <p className="muted">마지막으로 저장된 상태를 사본으로 남깁니다. 프로젝트마다 최근 20개, 일반 회원은 30일 동안 보관합니다.</p>
        <ol className="ver-list" style={{ listStyle: "none", padding: 0, margin: 0, display: "grid", gap: 6 }}>
          {items?.map((v) => (
            <li key={v.name} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8, borderBottom: "1px solid var(--line)", padding: "6px 0" }}>
              <span><strong>{new Date(v.at).toLocaleString("ko-KR")}</strong>{v.label && <small className="muted"> · {v.label}</small>}</span>
              <button type="button" className="ghost sm" disabled={!!busy} onClick={() => restore(v.name)}>이 버전으로 되돌리기</button>
            </li>
          ))}
          {items && !items.length && <li className="muted">아직 저장한 버전이 없습니다.</li>}
          {!items && !err && <li className="muted">불러오는 중…</li>}
        </ol>
      </div>
    </div>
  );
}
