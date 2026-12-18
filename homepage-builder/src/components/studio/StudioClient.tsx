"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ArrowDown, ArrowUp, Download, ExternalLink, ImagePlus, Monitor, Plus, RotateCcw, Rocket, Smartphone, Sparkles, Tablet, Trash2, Upload, Wand2, X } from "lucide-react";
import { api, ApiError } from "@/lib/client/api";
import { useBookmarks } from "@/lib/client/bookmarks";
import { newUid, type Area, type ProjectBlock, type ProjectDoc } from "@/lib/project";
import { makeZip } from "@/lib/zip";
import { IMAGE_MODELS, DEFAULT_IMAGE_MODEL } from "@/lib/ai/models";
import { ModelPicker, useTextModel } from "./ModelPicker";
import { ErrorNote } from "./ErrorNote";

export type LiteBlock = { id: number; title: string; kind: string; area: Area; template: string };
type Fields = { texts: string[]; images: string[] };
const TONES = [["friendly", "친근하게"], ["pro", "전문적으로"], ["emotional", "감성적으로"], ["concise", "짧고 간결하게"], ["premium", "고급스럽게"]] as const;
const DEVICES = { pc: { w: "100%", icon: Monitor, label: "PC" }, tablet: { w: "820px", icon: Tablet, label: "태블릿" }, phone: { w: "390px", icon: Smartphone, label: "휴대폰" } } as const;

export function StudioClient(props: { projectId: string; initialName: string; assetBase: string; blocks: LiteBlock[]; owner: string; publishedUrl: string | null }) {
  const { projectId } = props;
  const [doc, setDoc] = useState<ProjectDoc | null>(null);
  const [name, setName] = useState(props.initialName);
  const [sel, setSel] = useState<string | null>(null);
  const [fields, setFields] = useState<Record<number, Fields>>({});
  const [urls, setUrls] = useState<Record<string, string>>({});
  const [nonce, setNonce] = useState(0);
  const [status, setStatus] = useState("불러오는 중…");
  const [err, setErr] = useState<Error | null>(null);
  const [device, setDevice] = useState<keyof typeof DEVICES>("pc");
  const [adding, setAdding] = useState(false);
  const [photoSlot, setPhotoSlot] = useState<{ uid: string; idx: number } | null>(null);
  const [model, setModel] = useTextModel();
  const [tone, setTone] = useState<string>("friendly");
  const [brief, setBrief] = useState("");
  const [busy, setBusy] = useState("");
  const [published, setPublished] = useState(props.publishedUrl);
  const saveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const byId = useMemo(() => new Map(props.blocks.map((b) => [b.id, b])), [props.blocks]);

  useEffect(() => {
    setBrief(localStorage.getItem(`hb:brief:${projectId}`) ?? "");
    api<{ doc: ProjectDoc; signed: Record<string, string> }>(`/api/projects/${projectId}`).then((r) => { setDoc(r.doc); setUrls(r.signed ?? {}); setSel(r.doc.blocks[0]?.uid ?? null); setStatus("저장됨"); }).catch((e) => setErr(e));
  }, [projectId]);

  const selected = doc?.blocks.find((b) => b.uid === sel) ?? null;
  useEffect(() => {
    if (!selected || fields[selected.blockId]) return;
    api<Fields>(`/api/blocks/${selected.blockId}/fields`).then((f) => setFields((m) => ({ ...m, [selected.blockId]: f }))).catch(setErr);
  }, [selected, fields]);

  const persist = useCallback((next: ProjectDoc, nextName = name) => {
    setStatus("저장 중…");
    if (saveTimer.current) clearTimeout(saveTimer.current);
    saveTimer.current = setTimeout(async () => {
      try { await api(`/api/projects/${projectId}`, { method: "PUT", json: { doc: next, name: nextName } }); setStatus("저장됨"); setNonce((n) => n + 1); } catch (e) { setErr(e as ApiError); setStatus("저장 실패"); }
    }, 700);
  }, [projectId, name]);

  function update(fn: (d: ProjectDoc) => ProjectDoc) {
    setDoc((d) => { if (!d) return d; const n = fn(structuredClone(d)); persist(n); return n; });
  }
  const patchBlock = (uid: string, fn: (b: ProjectBlock) => void) => update((d) => { const b = d.blocks.find((x) => x.uid === uid); if (b) fn(b); return d; });

  function move(uid: string, dir: -1 | 1) {
    update((d) => {
      const i = d.blocks.findIndex((b) => b.uid === uid);
      const j = i + dir;
      if (j < 0 || j >= d.blocks.length || d.blocks[j].area !== d.blocks[i].area) return d;
      [d.blocks[i], d.blocks[j]] = [d.blocks[j], d.blocks[i]];
      return d;
    });
  }
  function addBlock(b: LiteBlock) {
    const uid = newUid();
    update((d) => {
      const nb: ProjectBlock = { uid, blockId: b.id, area: b.area };
      if (b.area !== "content") { d.blocks = d.blocks.filter((x) => x.area !== b.area); d.blocks[b.area === "header" ? "unshift" : "push"](nb); return d; }
      const at = sel ? d.blocks.findIndex((x) => x.uid === sel) : -1;
      const lastContent = d.blocks.map((x) => x.area).lastIndexOf("content");
      const footerAt = d.blocks.findIndex((x) => x.area === "footer");
      const idx = at >= 0 && d.blocks[at].area === "content" ? at + 1 : lastContent >= 0 ? lastContent + 1 : footerAt >= 0 ? footerAt : d.blocks.length;
      d.blocks.splice(idx, 0, nb);
      return d;
    });
    setSel(uid); setAdding(false);
  }
  function setText(uid: string, i: number, v: string, orig: string) {
    patchBlock(uid, (b) => { const t = { ...(b.texts ?? {}) }; if (v === orig) delete t[String(i)]; else t[String(i)] = v; b.texts = Object.keys(t).length ? t : undefined; });
  }
  function setImage(uid: string, i: number, ref: string | null, url?: string) {
    if (ref && url) setUrls((u) => ({ ...u, [ref]: url }));
    patchBlock(uid, (b) => { const m = { ...(b.images ?? {}) }; if (ref) m[String(i)] = ref; else delete m[String(i)]; b.images = Object.keys(m).length ? m : undefined; });
  }

  async function rewrite(uid?: string) {
    if (brief.trim().length < 4) { setErr(new Error("오른쪽 위 「내 사업 설명」에 업종·회사 이름·하는 일을 한두 문장 적어 주세요.")); return; }
    setErr(null); setBusy(uid ? "이 블록 문구를 바꾸는 중입니다…" : "페이지 전체 문구를 바꾸는 중입니다(약 30~90초)…");
    try {
      await api("/api/ai/rewrite", { json: { projectId, uid, tone, brief, model } });
      const r = await api<{ doc: ProjectDoc }>(`/api/projects/${projectId}`);
      setDoc(r.doc); setNonce((n) => n + 1);
    } catch (e) { setErr(e as ApiError); }
    setBusy("");
  }

  async function downloadZip() {
    setErr(null); setBusy("ZIP을 만드는 중입니다…");
    try {
      const plan = await api<{ name: string; html: string; files: { path: string; url: string }[] }>(`/api/projects/${projectId}/export`);
      const entries = [{ path: "index.html", data: new TextEncoder().encode(plan.html) }];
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
  const f = selected ? fields[selected.blockId] : undefined;
  const meta = selected ? byId.get(selected.blockId) : undefined;
  const resolve = (v: string) => (v.startsWith("obj:") ? urls[v] ?? "" : v);

  return (
    <div className="studio">
      <div className="studio-top">
        <a className="subtle-link" href="/projects">← 내 프로젝트</a>
        <input className="studio-name" value={name} onChange={(e) => { setName(e.target.value); persist(doc, e.target.value); }} aria-label="프로젝트 이름" />
        <span className="muted studio-status">{status}</span>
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
          <div className="studio-left-head"><strong>블록 {doc.blocks.length}개</strong><button type="button" className="primary sm" onClick={() => setAdding(true)}><Plus size={15} /> 블록 추가</button></div>
          <ol className="blk-list">
            {doc.blocks.map((b) => { const m = byId.get(b.blockId); return (
              <li key={b.uid} aria-current={sel === b.uid ? "true" : undefined}>
                <button type="button" className="blk-main" onClick={() => setSel(b.uid)}>
                  <img src={`${props.assetBase}/thumbs/${b.blockId}.png`} alt="" loading="lazy" />
                  <span><small>{m?.kind ?? "블록"}</small>{m?.title ?? b.blockId}</span>
                </button>
                <span className="blk-tools">
                  <button type="button" aria-label="위로" onClick={() => move(b.uid, -1)}><ArrowUp size={14} /></button>
                  <button type="button" aria-label="아래로" onClick={() => move(b.uid, 1)}><ArrowDown size={14} /></button>
                  <button type="button" aria-label="빼기" onClick={() => { update((d) => { d.blocks = d.blocks.filter((x) => x.uid !== b.uid); return d; }); if (sel === b.uid) setSel(null); }}><Trash2 size={14} /></button>
                </span>
              </li>
            ); })}
          </ol>
        </aside>
        <section className="studio-center">
          <iframe key={nonce} title="미리보기" src={`/api/projects/${projectId}/preview?n=${nonce}`} style={{ width: DEVICES[device].w }} />
        </section>
        <aside className="studio-right">
          <div className="ai-box">
            <ModelPicker value={model} onChange={setModel} />
            <label className="fld"><span>내 사업 설명</span><textarea rows={3} placeholder="예: 강남역 근처 1:1 필라테스 「바디온」. 체형 교정 전문, 첫 상담 무료, 02-000-0000" value={brief} onChange={(e) => { setBrief(e.target.value); localStorage.setItem(`hb:brief:${projectId}`, e.target.value); }} /></label>
            <label className="fld"><span>말투</span><select value={tone} onChange={(e) => setTone(e.target.value)}>{TONES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></label>
            <button type="button" className="primary" disabled={!!busy} onClick={() => rewrite()}><Sparkles size={15} /> 페이지 전체 문구 바꾸기</button>
          </div>
          {!selected ? <p className="muted">왼쪽에서 블록을 고르면 글과 사진을 고칠 수 있습니다.</p> : (
            <div className="edit-box">
              <div className="edit-head"><div><small>{meta?.kind}</small><strong>{meta?.title}</strong></div><button type="button" className="ghost sm" disabled={!!busy} onClick={() => rewrite(selected.uid)}><Wand2 size={14} /> 이 블록만 바꾸기</button></div>
              {!f ? <p className="muted">불러오는 중…</p> : (
                <>
                  {f.images.length > 0 && <h3>사진 {f.images.length}</h3>}
                  <div className="img-slots">
                    {f.images.map((src, i) => { const ov = selected.images?.[String(i)]; return (
                      <div key={i} className="img-slot">
                        <img src={ov ? resolve(ov) : src} alt="" loading="lazy" />
                        <div><button type="button" onClick={() => setPhotoSlot({ uid: selected.uid, idx: i })}><ImagePlus size={13} /> 바꾸기</button>{ov && <button type="button" onClick={() => setImage(selected.uid, i, null)}><RotateCcw size={13} /> 원래대로</button>}</div>
                      </div>
                    ); })}
                  </div>
                  {f.texts.length > 0 && <h3>글 {f.texts.length}</h3>}
                  {f.texts.map((orig, i) => { const cur = selected.texts?.[String(i)] ?? orig; return (
                    <label key={`${selected.uid}-${i}`} className={`fld txt${selected.texts?.[String(i)] !== undefined ? " is-changed" : ""}`}>
                      <textarea rows={cur.length > 60 ? 3 : 1} defaultValue={cur} onBlur={(e) => e.target.value !== cur && setText(selected.uid, i, e.target.value, orig)} />
                    </label>
                  ); })}
                </>
              )}
            </div>
          )}
        </aside>
      </div>
      {adding && <BlockPicker blocks={props.blocks} assetBase={props.assetBase} owner={props.owner} onPick={addBlock} onClose={() => setAdding(false)} />}
      {photoSlot && <PhotoPicker projectId={projectId} onClose={() => setPhotoSlot(null)} onPick={(ref, url) => { setImage(photoSlot.uid, photoSlot.idx, ref, url); setPhotoSlot(null); }} />}
    </div>
  );
}

function BlockPicker({ blocks, assetBase, owner, onPick, onClose }: { blocks: LiteBlock[]; assetBase: string; owner: string; onPick: (b: LiteBlock) => void; onClose: () => void }) {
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
        </div>
        <div className="pick-grid">
          {list.map((b) => (
            <button key={b.id} type="button" className="pick-card" onClick={() => onPick(b)}>
              <img src={`${assetBase}/thumbs/${b.id}.png`} alt="" loading="lazy" />
              <span><small>{b.kind} · {b.template}</small>{b.title}</span>
            </button>
          ))}
          {!list.length && <p className="muted">맞는 블록이 없습니다.</p>}
        </div>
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
          <div className="actions"><select value={provider} onChange={(e) => setProvider(e.target.value)}><option value="unsplash">Unsplash</option><option value="pexels">Pexels</option><option value="pixabay">Pixabay</option></select><input placeholder="찾을 낱말 (영어가 더 잘 찾습니다)" value={q} onChange={(e) => setQ(e.target.value)} onKeyDown={(e) => e.key === "Enter" && search()} /><button type="button" className="primary" onClick={search} disabled={!q.trim()}>찾기</button></div>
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
