"use client";
// 오른쪽 제어판: 요소(글·그림·링크·버튼·애니메이션) / 블록 옵션 / 스타일 가이드 / AI 문구.
// 캔버스(미리보기 iframe)의 편집 스크립트와 메시지로 주고받는다. 바뀐 값은 캔버스가 원본 사본에 적용해 돌려준다.
import { useEffect, useState, type ReactNode } from "react";
import { ArrowDown, ArrowUp, ImagePlus, Link2, Plus, RotateCcw, Trash2 } from "lucide-react";
import { BTN_PROPS, BTN_STYLES as GUIDE_BTNS, HT_DEFAULTS, SIZE_DEFAULTS, STYLE_FONTS, STYLE_SIZES, STYLE_VARS, type BlockOpts, type PageSeo, type ProjectStyle, type SiteSettings } from "@/lib/project";

export type ElInfo = {
  kind: "text" | "image" | "video" | "button" | "link" | "element";
  tag: string; cls: string; text: string; textClass: string; color: string; computedColor: string; align: string;
  href: string | null; target: string; src: string; preview: string; alt: string;
  btnSize: "L" | "M" | "S"; btnStyle: string; round: boolean; aos: string; aosDelay: string; hidden: boolean;
  inForm: boolean; required: boolean | null;
};
export type BlockInfo = {
  uid: string; cls: string; full: boolean | null; fullscreen: boolean | null; overlay: boolean; video: string;
  header: boolean; footer: boolean; swiper: SwiperInfo | null;
  images?: { k: string; src: string }[];
  videos?: VideoInfo[];
  lnb?: { pin: string; options: { v: string; label: string }[] } | null;
  consent?: { show: boolean; required: boolean } | null;
  vis: { logo: boolean | null; menu: boolean | null; btn: boolean | null; allmenu: boolean | null };
  menu: MenuItem[] | null;
};
export type VideoInfo = { k: string; kind: "modal" | "inline" | "slide" | "embed"; url: string; loop: boolean; autoplay: boolean };
export type SwiperInfo = { slides: { thumb: string; video: boolean; label: string }[]; loop: string; autoplay: string; delay: string; effect: string };
export type MenuLink = { name: string; href: string; blank: boolean };
export type MenuItem = MenuLink & { sub: MenuLink[] };
export type Tab = "el" | "block" | "style" | "set" | "ai";

const TEXT_CLASSES = [["", "그대로"], ["h1", "제목 1"], ["h2", "제목 2"], ["h3", "제목 3"], ["h4", "제목 4"], ["h5", "제목 5"], ["h6", "제목 6"], ["p1", "본문 1"], ["p2", "본문 2"], ["p3", "본문 3"]] as const;
const BTN_STYLES = [["btnset-primary", "기본"], ["btnset-secondary", "서브"], ["btnset-dark", "다크"], ["btnset-light", "라이트"], ["btnset-line-primary", "라인 기본"], ["btnset-line-secondary", "라인 서브"], ["btnset-line-dark", "라인 다크"], ["btnset-line-light", "라인 비강조"], ["btnset-line-white", "라인 화이트"], ["btnset-link", "링크"], ["btnset-blur-black", "흐림 검정"], ["btnset-blur-white", "흐림 흰색"]] as const;
const AOS = [["", "없음"], ["fade-up", "아래에서 나타나기"], ["fade-down", "위에서 나타나기"], ["fade-left", "오른쪽에서"], ["fade-right", "왼쪽에서"], ["fade", "서서히"], ["zoom-in", "확대하며"], ["zoom-out", "축소하며"], ["flip-up", "뒤집으며"]] as const;
const STYLE_LABELS: Record<string, string> = {
  primary: "메인(Primary)", secondary: "보조(Secondary)", black: "블랙", white: "화이트", "body-bg": "기본 배경", "bg-color": "서브 배경",
  "text-color1": "텍스트 1", "text-color2": "텍스트 2", "text-color3": "텍스트 3", "line-color1": "라인 1", "line-color2": "라인 2",
};
export const STYLE_DEFAULTS: Record<string, string> = {
  primary: "#d91f29", secondary: "#333850", black: "#000000", white: "#ffffff", "body-bg": "#ffffff", "bg-color": "#f7f7fb",
  "text-color1": "#111111", "text-color2": "#505050", "text-color3": "#767676", "line-color1": "#e5e5e5", "line-color2": "#d4d4d8",
};
const SIZE_LABELS: Record<string, string> = { h1: "제목 1", h2: "제목 2", h3: "제목 3", h4: "제목 4", h5: "제목 5", h6: "제목 6", p1: "본문 1", p2: "본문 2", p3: "본문 3" };
const FONT_LABELS: Record<string, string> = { "ff-ko1": "Noto Sans KR", "ff-ko2": "Pretendard", "ff-ko3": "Noto Serif KR", "ff-ko4": "나눔고딕", "ff-ko5": "나눔스퀘어", "ff-ko6": "나눔바른고딕", "ff-en1": "Castoro", "ff-en2": "Inter", "ff-en3": "Heebo", "ff-en4": "Roboto", "ff-en5": "Montserrat" };

export function Inspector(props: {
  tab: Tab; setTab: (t: Tab) => void;
  el: ElInfo | null; block: BlockInfo | null; blockTitle: string; opts: BlockOpts; customCss: string; html: string | null;
  style: ProjectStyle;
  onApply: (op: string, value: unknown) => void;
  onBlock: (op: string, value: unknown) => void;
  onOpts: (o: BlockOpts) => void;
  onCss: (css: string) => void;
  onHtml: (html: string) => void;
  onStyle: (s: ProjectStyle) => void;
  onPickImage: (target: "el" | "bg" | "og" | "siteOg" | "favicon") => void;
  onPickBlockImage: (k: string) => void;
  onSaveMyBlock: () => void;
  ai: ReactNode;
  page: { isMain: boolean; name: string; file: string };
  pages: { file: string; name: string }[];
  seo: PageSeo; site: SiteSettings;
  resolve: (v: string) => string;
  onRenamePage: (name: string, file: string) => void;
  onSeo: (s: PageSeo) => void;
  onSite: (s: SiteSettings) => void;
}) {
  const { tab, setTab } = props;
  return (
    <div className="insp">
      <div className="insp-tabs" role="tablist">
        {([["el", "요소"], ["block", "블록"], ["style", "스타일"], ["set", "설정"], ["ai", "AI 문구"]] as const).map(([k, l]) => (
          <button key={k} type="button" role="tab" aria-selected={tab === k} onClick={() => setTab(k)}>{l}</button>
        ))}
      </div>
      {tab === "el" && <ElementPanel {...props} />}
      {tab === "block" && <BlockPanel {...props} />}
      {tab === "style" && <StylePanel style={props.style} onStyle={props.onStyle} />}
      {tab === "set" && <SettingsPanel {...props} />}
      {tab === "ai" && props.ai}
    </div>
  );
}

function Row({ label, children }: { label: string; children: ReactNode }) {
  return <label className="insp-row"><span>{label}</span>{children}</label>;
}

/** 입력을 마친 뒤(포커스 빠질 때·Enter) 한 번만 보낸다. */
function LazyInput({ value, onCommit, ...rest }: { value: string; onCommit: (v: string) => void } & Omit<React.InputHTMLAttributes<HTMLInputElement>, "value" | "onChange">) {
  const [v, setV] = useState(value);
  useEffect(() => setV(value), [value]);
  return <input {...rest} value={v} onChange={(e) => setV(e.target.value)} onBlur={() => v !== value && onCommit(v)} onKeyDown={(e) => { if (e.key === "Enter") (e.target as HTMLInputElement).blur(); }} />;
}

function ColorField({ value, placeholder, onCommit }: { value: string; placeholder?: string; onCommit: (v: string) => void }) {
  return (
    <span className="insp-color">
      <input type="color" value={/^#[0-9a-f]{6}$/i.test(value) ? value : placeholder && /^#[0-9a-f]{6}$/i.test(placeholder) ? placeholder : "#000000"} onChange={(e) => onCommit(e.target.value)} aria-label="색 고르기" />
      <LazyInput value={value} placeholder={placeholder || "#000000"} onCommit={onCommit} aria-label="색 코드" />
      {value && <button type="button" className="ghost sm" onClick={() => onCommit("")} title="원래대로"><RotateCcw size={12} /></button>}
    </span>
  );
}

function ElementPanel(p: Parameters<typeof Inspector>[0]) {
  const el = p.el;
  if (!el) return <p className="muted insp-empty">캔버스에서 글·사진·버튼을 누르면 여기에서 고칠 수 있습니다. 글은 두 번 누르면 바로 고쳐집니다.</p>;
  const isText = el.kind === "text" || el.kind === "link" || el.kind === "button";
  return (
    <div className="insp-body">
      <div className="insp-head"><small>선택한 요소</small><strong>{el.tag}{el.cls ? `.${el.cls.split(" ")[0]}` : ""}</strong></div>
      {el.kind === "image" && (
        <section>
          <h4>이미지</h4>
          {el.preview && <img className="insp-img" src={el.preview} alt="" />}
          <button type="button" className="primary sm" onClick={() => p.onPickImage("el")}><ImagePlus size={14} /> 사진 바꾸기</button>
          <Row label="대체 텍스트(alt)"><LazyInput value={el.alt} onCommit={(v) => p.onApply("alt", v)} placeholder="사진 설명(검색·접근성)" /></Row>
        </section>
      )}
      {isText && el.text !== "" && (
        <section>
          <h4>텍스트</h4>
          <textarea key={el.text} rows={el.text.length > 50 ? 4 : 2} defaultValue={el.text} onBlur={(e) => e.target.value !== el.text && p.onApply("text", e.target.value)} />
          <Row label="글 스타일"><select value={el.textClass} onChange={(e) => p.onApply("textClass", e.target.value)}>{TEXT_CLASSES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></Row>
          <Row label="글자 색"><ColorField value={el.color} placeholder={el.computedColor} onCommit={(v) => p.onApply("color", v)} /></Row>
          <Row label="정렬">
            <span className="seg">{([["", "기본"], ["left", "왼쪽"], ["center", "가운데"], ["right", "오른쪽"]] as const).map(([v, l]) => <button key={v} type="button" aria-pressed={el.align === v} onClick={() => p.onApply("align", v)}>{l}</button>)}</span>
          </Row>
        </section>
      )}
      {el.kind === "button" && (
        <section>
          <h4>버튼</h4>
          <Row label="크기"><span className="seg">{(["L", "M", "S"] as const).map((s) => <button key={s} type="button" aria-pressed={el.btnSize === s} onClick={() => p.onApply("btnSize", s)}>{s}</button>)}</span></Row>
          <Row label="스타일"><select value={el.btnStyle} onChange={(e) => p.onApply("btnStyle", e.target.value)}><option value="">그대로</option>{BTN_STYLES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></Row>
          <Row label="둥근 모양"><input type="checkbox" checked={el.round} onChange={(e) => p.onApply("round", e.target.checked)} /></Row>
        </section>
      )}
      {el.href !== null && (
        <section>
          <h4><Link2 size={13} /> 링크</h4>
          <Row label="주소"><LazyInput value={el.href} list="am-page-links" onCommit={(v) => p.onApply("href", v)} placeholder="https://… / ./page2.html / tel:010… / mailto:…" /></Row>
          <datalist id="am-page-links">{p.pages.map((pg) => <option key={pg.file} value={`./${pg.file}.html`}>{pg.name}</option>)}</datalist>
          <Row label="새 창으로 열기"><input type="checkbox" checked={el.target === "_blank"} onChange={(e) => p.onApply("target", e.target.checked)} /></Row>
        </section>
      )}
      {el.inForm && (
        <section>
          <h4>문의 폼 칸</h4>
          {el.required !== null && <Row label="필수 입력"><input type="checkbox" checked={el.required} onChange={(e) => p.onApply("required", e.target.checked)} /></Row>}
          <span className="insp-inline">
            <button type="button" className="ghost sm" onClick={() => p.onApply("formDup", true)}><Plus size={13} /> 이 칸 복제</button>
            <button type="button" className="ghost sm danger" onClick={() => window.confirm("이 입력 칸을 지울까요?") && p.onApply("formDel", true)}><Trash2 size={13} /> 이 칸 지우기</button>
          </span>
          <p className="muted">칸 제목은 두 번 눌러 고치세요. 받는 곳은 「설정」 탭에서 정합니다.</p>
        </section>
      )}
      <section>
        <h4>애니메이션</h4>
        <Row label="나타나는 효과"><select value={el.aos} onChange={(e) => p.onApply("aos", e.target.value)}>{AOS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></Row>
        {el.aos && <Row label="늦게 시작(ms)"><LazyInput type="number" min={0} max={3000} step={100} value={el.aosDelay} onCommit={(v) => p.onApply("aosDelay", v)} /></Row>}
      </section>
      <section className="insp-actions">
        <button type="button" className="ghost sm" onClick={() => p.onApply("hide", !el.hidden)}>{el.hidden ? "다시 보이기" : "숨기기"}</button>
        <button type="button" className="ghost sm danger" onClick={() => window.confirm("이 요소를 지울까요?") && p.onApply("remove", true)}><Trash2 size={13} /> 지우기</button>
      </section>
    </div>
  );
}

function num(v: string): number | undefined { const n = Number(v); return v === "" || !Number.isFinite(n) ? undefined : n; }

function BlockPanel(p: Parameters<typeof Inspector>[0]) {
  const b = p.block;
  const o = p.opts;
  const [code, setCode] = useState(false);
  if (!b) return <p className="muted insp-empty">캔버스에서 블록에 마우스를 올려 ⚙(블록 옵션)을 누르거나, 블록 안 아무 곳이나 눌러 주세요.</p>;
  const set = (patch: Partial<BlockOpts>) => p.onOpts({ ...o, ...patch });
  return (
    <div className="insp-body">
      <div className="insp-head"><small>{p.blockTitle}</small><strong>.{b.cls}</strong></div>
      <section>
        <button type="button" className="ghost sm" onClick={p.onSaveMyBlock}><Plus size={13} /> 내 블록으로 저장</button>
        <p className="muted">지금 고친 모양 그대로 저장해 다른 프로젝트의 「블록 추가 › 내 블록」에서 다시 씁니다.</p>
      </section>
      {(b.images?.length ?? 0) > 0 && (
        <section>
          <h4>이 블록의 이미지 ({b.images!.length})</h4>
          <div className="insp-imgs" style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: 4 }}>
            {b.images!.map((im) => (
              <button key={im.k} type="button" className="ghost" title="눌러서 바꾸기" style={{ padding: 0, height: 44, overflow: "hidden", borderRadius: 6 }} onClick={() => p.onPickBlockImage(im.k)}>
                {im.src ? <img src={im.src} alt="" style={{ width: "100%", height: "100%", objectFit: "cover" }} /> : "없음"}
              </button>
            ))}
          </div>
          <p className="muted">사진을 누르면 캔버스에서 그 사진이 선택되고 바꿀 사진을 고르는 창이 열립니다.</p>
        </section>
      )}
      {(b.videos?.length ?? 0) > 0 && b.videos!.map((v, i) => <VideoPanel key={`${v.k}-${v.url}-${v.loop}-${v.autoplay}`} v={v} n={i + 1} onApply={(x) => p.onBlock("contentVideo", { k: v.k, ...x })} />)}
      {b.consent && (
        <section>
          <h4>개인정보 동의 칸</h4>
          <Row label="동의 칸 보이기"><input type="checkbox" checked={b.consent.show} onChange={(e) => p.onBlock("consent", { show: e.target.checked, required: b.consent!.required })} /></Row>
          <Row label="동의해야 보내기 가능"><input type="checkbox" disabled={!b.consent.show} checked={b.consent.required} onChange={(e) => p.onBlock("consent", { show: true, required: e.target.checked })} /></Row>
          <p className="muted">문의 폼으로 이름·연락처를 받으면 개인정보 수집 동의를 받는 것이 안전합니다. 동의 문구는 캔버스에서 두 번 눌러 고치세요.</p>
        </section>
      )}
      {b.lnb && (
        <section>
          <h4>LNB 메뉴 연결</h4>
          {b.lnb.options.length ? (
            <Row label="표시할 위치">
              <select value={b.lnb.pin} onChange={(e) => p.onBlock("lnb", e.target.value)}>
                <option value="">자동(현재 페이지와 헤더 링크 비교)</option>
                {b.lnb.options.map((o) => <option key={o.v} value={o.v}>{o.label}</option>)}
              </select>
            </Row>
          ) : <p className="muted">헤더에 메뉴가 있어야 연결됩니다. 헤더 블록의 「메뉴 관리」에서 메뉴와 링크를 먼저 정하세요.</p>}
          <p className="muted">이름·링크는 헤더 메뉴를 따릅니다. 자동이면 이 페이지 파일(예: ./about.html)과 링크가 같은 메뉴를 찾아 표시합니다.</p>
        </section>
      )}
      {b.swiper && <SwiperPanel sw={b.swiper} onBlock={p.onBlock} />}
      {b.menu && <MenuEditor key={`${b.uid}-${JSON.stringify(b.menu)}`} menu={b.menu} header={b.header} pages={p.pages} onApply={(items, syncFooter) => p.onBlock("menu", { items, syncFooter })} />}
      <section>
        <h4>노출</h4>
        <Row label="데스크톱에서 숨기기"><input type="checkbox" checked={!!o.hidePc} onChange={(e) => set({ hidePc: e.target.checked || undefined })} /></Row>
        <Row label="모바일에서 숨기기"><input type="checkbox" checked={!!o.hideMo} onChange={(e) => set({ hideMo: e.target.checked || undefined })} /></Row>
      </section>
      <section>
        <h4>사이즈</h4>
        {b.full !== null && <Row label="가로 확장(100%)"><input type="checkbox" checked={b.full} onChange={(e) => p.onBlock("full", e.target.checked)} /></Row>}
        {b.fullscreen !== null && <Row label="세로 확장(100vh)"><input type="checkbox" checked={b.fullscreen} onChange={(e) => p.onBlock("fullscreen", e.target.checked)} /></Row>}
      </section>
      <section>
        <h4>여백(px)</h4>
        <div className="insp-grid4">
          <Row label="PC 위"><LazyInput type="number" min={0} max={600} value={o.padTop?.toString() ?? ""} placeholder="원래" onCommit={(v) => set({ padTop: num(v) })} /></Row>
          <Row label="PC 아래"><LazyInput type="number" min={0} max={600} value={o.padBottom?.toString() ?? ""} placeholder="원래" onCommit={(v) => set({ padBottom: num(v) })} /></Row>
          <Row label="모바일 위"><LazyInput type="number" min={0} max={600} value={o.padTopMo?.toString() ?? ""} placeholder="원래" onCommit={(v) => set({ padTopMo: num(v) })} /></Row>
          <Row label="모바일 아래"><LazyInput type="number" min={0} max={600} value={o.padBottomMo?.toString() ?? ""} placeholder="원래" onCommit={(v) => set({ padBottomMo: num(v) })} /></Row>
        </div>
      </section>
      {b.header && (
        <section>
          <h4>헤더</h4>
          <Row label="위치"><select value={o.position ?? ""} onChange={(e) => set({ position: (e.target.value || undefined) as BlockOpts["position"] })}><option value="">기본(스크롤 따라 올라감)</option><option value="fixed">고정(항상 위에)</option><option value="absolute">겹치기(첫 화면 위에 얹기)</option></select></Row>
        </section>
      )}
      {(b.header || b.footer) && (
        <section>
          <h4>노출 / 미노출</h4>
          {b.vis.logo !== null && <Row label="로고"><input type="checkbox" checked={b.vis.logo} onChange={(e) => p.onBlock("vis", { key: "logo", show: e.target.checked })} /></Row>}
          {b.vis.menu !== null && <Row label="메뉴"><input type="checkbox" checked={b.vis.menu} onChange={(e) => p.onBlock("vis", { key: "menu", show: e.target.checked })} /></Row>}
          {b.vis.btn !== null && <Row label="버튼"><input type="checkbox" checked={b.vis.btn} onChange={(e) => p.onBlock("vis", { key: "btn", show: e.target.checked })} /></Row>}
          {b.vis.allmenu !== null && <Row label="햄버거 메뉴"><input type="checkbox" checked={b.vis.allmenu} onChange={(e) => p.onBlock("vis", { key: "allmenu", show: e.target.checked })} /></Row>}
          <Row label="로고 높이(rem)"><LazyInput type="number" min={0.8} max={20} step={0.2} value={o.logoH?.toString() ?? ""} placeholder="원래" onCommit={(v) => set({ logoH: num(v) })} /></Row>
        </section>
      )}
      <section>
        <h4>배경</h4>
        <Row label="배경색"><ColorField value={o.bgColor ?? ""} onCommit={(v) => set({ bgColor: v || undefined })} /></Row>
        <Row label="배경 사진">
          <span className="insp-inline">
            <button type="button" className="ghost sm" onClick={() => p.onPickImage("bg")}><ImagePlus size={13} /> {o.bgImage ? "바꾸기" : "넣기"}</button>
            {o.bgImage && <button type="button" className="ghost sm" onClick={() => set({ bgImage: undefined, bgFixed: undefined })}>빼기</button>}
          </span>
        </Row>
        {o.bgImage && <Row label="배경 고정(스크롤 효과)"><input type="checkbox" checked={!!o.bgFixed} onChange={(e) => set({ bgFixed: e.target.checked || undefined })} /></Row>}
        <Row label="배경 비디오 주소"><LazyInput value={b.video} placeholder="YouTube·Vimeo·mp4 주소" onCommit={(v) => p.onBlock("video", v.trim())} /></Row>
        <Row label="오버레이(덮개)"><input type="checkbox" checked={b.overlay} onChange={(e) => { p.onBlock("overlay", e.target.checked); if (e.target.checked && o.overlayOpacity === undefined) set({ overlayColor: o.overlayColor ?? "#000000", overlayOpacity: 40 }); if (!e.target.checked) set({ overlayColor: undefined, overlayOpacity: undefined }); }} /></Row>
        {b.overlay && (
          <>
            <Row label="덮개 색"><ColorField value={o.overlayColor ?? "#000000"} onCommit={(v) => set({ overlayColor: v || "#000000" })} /></Row>
            <Row label={`덮개 진하기 ${o.overlayOpacity ?? 40}%`}><input type="range" min={0} max={100} value={o.overlayOpacity ?? 40} onChange={(e) => set({ overlayOpacity: Number(e.target.value) })} /></Row>
          </>
        )}
      </section>
      <section>
        <button type="button" className="ghost sm" onClick={() => setCode((c) => !c)}>{code ? "코드 편집 닫기" : "</> 블록 코드 편집"}</button>
        {code && <CodeEditor html={p.html} css={p.customCss} onHtml={p.onHtml} onCss={p.onCss} />}
      </section>
    </div>
  );
}

function CodeEditor({ html, css, onHtml, onCss }: { html: string | null; css: string; onHtml: (v: string) => void; onCss: (v: string) => void }) {
  const [tab, setTab] = useState<"html" | "css">("css");
  const [h, setH] = useState(html ?? "");
  const [c, setC] = useState(css);
  useEffect(() => setH(html ?? ""), [html]);
  useEffect(() => setC(css), [css]);
  return (
    <div className="code-ed">
      <span className="seg"><button type="button" aria-pressed={tab === "css"} onClick={() => setTab("css")}>CSS 추가</button><button type="button" aria-pressed={tab === "html"} onClick={() => setTab("html")}>HTML</button></span>
      {tab === "css" ? (
        <>
          <textarea className="mono" rows={10} value={c} onChange={(e) => setC(e.target.value)} placeholder={"/* 이 블록에만 더할 CSS */\n#블록 .textset-tit { letter-spacing: -0.05rem; }"} spellCheck={false} />
          <button type="button" className="primary sm" onClick={() => onCss(c)}>CSS 저장</button>
        </>
      ) : (
        <>
          {html === null ? <p className="muted">캔버스에서 이 블록을 한 번 고치면 HTML 코드가 여기에 나타납니다.</p> : (
            <>
              <textarea className="mono" rows={14} value={h} onChange={(e) => setH(e.target.value)} spellCheck={false} />
              <p className="muted">script·on* 속성은 저장할 때 빠집니다(블록 동작 코드는 원본 그대로 실행).</p>
              <button type="button" className="primary sm" onClick={() => onHtml(h)}>HTML 저장</button>
            </>
          )}
        </>
      )}
    </div>
  );
}

function StylePanel({ style, onStyle }: { style: ProjectStyle; onStyle: (s: ProjectStyle) => void }) {
  const set = (k: string, v: string) => { const n = { ...style }; if (v) n[k] = v; else delete n[k]; onStyle(n); };
  const groups: [string, readonly string[]][] = [["브랜드", ["primary", "secondary"]], ["기본", ["black", "white"]], ["배경", ["body-bg", "bg-color"]], ["텍스트", ["text-color1", "text-color2", "text-color3"]], ["라인", ["line-color1", "line-color2"]]];
  return (
    <div className="insp-body">
      <p className="muted">여기서 바꾼 색은 사이트 전체의 공통 변수(예: <code>var(--primary)</code>)라 버튼·제목·선 색이 한 번에 바뀝니다.</p>
      {groups.map(([g, keys]) => (
        <section key={g}>
          <h4>{g}</h4>
          {keys.filter((k) => (STYLE_VARS as readonly string[]).includes(k)).map((k) => <Row key={k} label={STYLE_LABELS[k] ?? k}><ColorField value={style[k] ?? ""} placeholder={STYLE_DEFAULTS[k]} onCommit={(v) => set(k, v)} /></Row>)}
        </section>
      ))}
      <section>
        <h4>텍스트 크기 (PC / 모바일)</h4>
        <p className="muted">rem(1rem=10px) 또는 px. 비우면 원래 크기.</p>
        {STYLE_SIZES.map((t) => (
          <div key={t} className="insp-size">
            <span>{SIZE_LABELS[t]}</span>
            <LazyInput value={style[`fs-${t}`] ?? ""} placeholder={SIZE_DEFAULTS[t][0]} onCommit={(v) => set(`fs-${t}`, v.trim())} aria-label={`${SIZE_LABELS[t]} PC 크기`} />
            <LazyInput value={style[`fs-${t}-mo`] ?? ""} placeholder={SIZE_DEFAULTS[t][1]} onCommit={(v) => set(`fs-${t}-mo`, v.trim())} aria-label={`${SIZE_LABELS[t]} 모바일 크기`} />
          </div>
        ))}
      </section>
      <section>
        <h4>버튼</h4>
        <Row label="모서리 둥글기"><LazyInput value={style["btn-radius"] ?? ""} placeholder="0.4rem" onCommit={(v) => set("btn-radius", v.trim())} /></Row>
        <p className="muted">버튼 높이 (PC / 모바일) — 입력칸 높이도 같이 바뀝니다.</p>
        {Object.keys(HT_DEFAULTS).map((t) => (
          <div key={t} className="insp-size">
            <span>{HT_LABELS[t]}</span>
            <LazyInput value={style[`ht-${t}`] ?? ""} placeholder={HT_DEFAULTS[t][0]} onCommit={(v) => set(`ht-${t}`, v.trim())} aria-label={`${HT_LABELS[t]} PC 높이`} />
            <LazyInput value={style[`ht-${t}-mo`] ?? ""} placeholder={HT_DEFAULTS[t][1]} onCommit={(v) => set(`ht-${t}-mo`, v.trim())} aria-label={`${HT_LABELS[t]} 모바일 높이`} />
          </div>
        ))}
        {GUIDE_BTNS.map((b) => {
          const changedN = BTN_PROPS.filter((pp) => style[`btn-${b}-${pp}`]).length;
          return (
            <details key={b} className="btn-style">
              <summary>{BTN_LABELS[b]}{changedN > 0 && <em> · {changedN}개 바꿈</em>}</summary>
              {BTN_PROPS.map((pp) => <Row key={pp} label={BTN_PROP_LABELS[pp]}><ColorField value={style[`btn-${b}-${pp}`] ?? ""} placeholder="원래 색" onCommit={(v) => set(`btn-${b}-${pp}`, v)} /></Row>)}
            </details>
          );
        })}
      </section>
      <section>
        <h4>글꼴</h4>
        <Row label="기본 글꼴"><select value={style.font ?? ""} onChange={(e) => set("font", e.target.value)}><option value="">블록 원래 글꼴</option>{STYLE_FONTS.map((f) => <option key={f} value={f}>{FONT_LABELS[f] ?? f}</option>)}</select></Row>
      </section>
      {Object.keys(style).length > 0 && <button type="button" className="ghost sm" onClick={() => onStyle({})}><RotateCcw size={13} /> 모두 원래대로</button>}
    </div>
  );
}

function SeoFields({ seo, onSeo, onPick, resolve, label }: { seo: PageSeo; onSeo: (s: PageSeo) => void; onPick: () => void; resolve: (v: string) => string; label: string }) {
  const set = (patch: Partial<PageSeo>) => onSeo({ ...seo, ...patch });
  return (
    <>
      <Row label="제목(title)"><LazyInput value={seo.title ?? ""} maxLength={80} placeholder={label} onCommit={(v) => set({ title: v })} /></Row>
      <Row label="설명"><LazyInput value={seo.desc ?? ""} maxLength={300} placeholder="검색 결과에 보이는 한두 문장" onCommit={(v) => set({ desc: v })} /></Row>
      <Row label="키워드"><LazyInput value={seo.keywords ?? ""} maxLength={200} placeholder="쉼표로 구분" onCommit={(v) => set({ keywords: v })} /></Row>
      <Row label="공유 이미지">
        <span className="insp-inline">
          {seo.ogImage && <img className="insp-thumb" src={resolve(seo.ogImage)} alt="" />}
          <button type="button" className="ghost sm" onClick={onPick}><ImagePlus size={13} /> {seo.ogImage ? "바꾸기" : "넣기"}</button>
          {seo.ogImage && <button type="button" className="ghost sm" onClick={() => set({ ogImage: undefined })}>빼기</button>}
        </span>
      </Row>
    </>
  );
}

function SettingsPanel(p: Parameters<typeof Inspector>[0]) {
  const [name, setName] = useState(p.page.name);
  const [file, setFile] = useState(p.page.file);
  useEffect(() => { setName(p.page.name); setFile(p.page.file); }, [p.page.name, p.page.file]);
  return (
    <div className="insp-body">
      <section>
        <h4>페이지</h4>
        {p.page.isMain ? <p className="muted">메인 페이지(index.html)입니다. 헤더·푸터는 모든 페이지가 함께 씁니다.</p> : (
          <>
            <Row label="페이지 이름"><input value={name} maxLength={40} onChange={(e) => setName(e.target.value)} /></Row>
            <Row label="파일 이름"><span className="insp-inline"><input value={file} maxLength={40} onChange={(e) => setFile(e.target.value)} /><small className="muted">.html</small></span></Row>
            <button type="button" className="primary sm" disabled={name === p.page.name && file === p.page.file} onClick={() => p.onRenamePage(name, file)}>이름 저장</button>
          </>
        )}
      </section>
      <section>
        <h4>이 페이지 검색·공유 정보</h4>
        <p className="muted">비우면 아래 프로젝트 공통 값을 씁니다.</p>
        <SeoFields seo={p.seo} onSeo={p.onSeo} onPick={() => p.onPickImage("og")} resolve={p.resolve} label={p.page.name} />
      </section>
      <section>
        <h4>프로젝트 공통</h4>
        <SeoFields seo={p.site.seo ?? {}} onSeo={(seo) => p.onSite({ ...p.site, seo })} onPick={() => p.onPickImage("siteOg")} resolve={p.resolve} label="사이트 이름" />
        <Row label="파비콘">
          <span className="insp-inline">
            {p.site.favicon && <img className="insp-thumb sq" src={p.resolve(p.site.favicon)} alt="" />}
            <button type="button" className="ghost sm" onClick={() => p.onPickImage("favicon")}><ImagePlus size={13} /> {p.site.favicon ? "바꾸기" : "넣기"}</button>
            {p.site.favicon && <button type="button" className="ghost sm" onClick={() => p.onSite({ ...p.site, favicon: undefined })}>빼기</button>}
          </span>
        </Row>
        <p className="muted">파비콘은 정사각형(권장 80×80) 그림을 쓰세요.</p>
      </section>
      <FormTarget value={p.site.formUrl ?? ""} onCommit={(v) => p.onSite({ ...p.site, formUrl: v || undefined })} />
    </div>
  );
}

function MenuEditor({ menu, header, pages, onApply }: { menu: MenuItem[]; header: boolean; pages: { file: string; name: string }[]; onApply: (items: MenuItem[], syncFooter: boolean) => void }) {
  const [items, setItems] = useState<MenuItem[]>(menu);
  const [sync, setSync] = useState(true);
  const dirty = JSON.stringify(items) !== JSON.stringify(menu);
  const edit = (fn: (l: MenuItem[]) => void) => setItems((l) => { const n = structuredClone(l); fn(n); return n; });
  const swap = <T,>(l: T[], i: number, j: number) => { if (j < 0 || j >= l.length) return; [l[i], l[j]] = [l[j], l[i]]; };
  const linkRow = (m: MenuLink, set: (patch: Partial<MenuLink>) => void) => (
    <>
      <input value={m.name} placeholder="메뉴 이름" onChange={(e) => set({ name: e.target.value })} aria-label="메뉴 이름" />
      <input value={m.href} list="am-page-links-menu" placeholder="./page2.html 또는 https://…" onChange={(e) => set({ href: e.target.value })} aria-label="링크" />
      <label className="menu-blank" title="새 창으로 열기"><input type="checkbox" checked={m.blank} onChange={(e) => set({ blank: e.target.checked })} />새 창</label>
    </>
  );
  return (
    <section>
      <h4>메뉴 관리</h4>
      <datalist id="am-page-links-menu">{pages.map((pg) => <option key={pg.file} value={`./${pg.file}.html`}>{pg.name}</option>)}</datalist>
      <ol className="menu-ed">
        {items.map((m, i) => (
          <li key={i}>
            <div className="menu-row">
              {linkRow(m, (patch) => edit((l) => Object.assign(l[i], patch)))}
              <span className="menu-tools">
                <button type="button" className="ghost sm" title="위로" onClick={() => edit((l) => swap(l, i, i - 1))}><ArrowUp size={12} /></button>
                <button type="button" className="ghost sm" title="아래로" onClick={() => edit((l) => swap(l, i, i + 1))}><ArrowDown size={12} /></button>
                <button type="button" className="ghost sm" title="2뎁스 추가" onClick={() => edit((l) => l[i].sub.push({ name: "하위 메뉴", href: "", blank: false }))}><Plus size={12} /></button>
                <button type="button" className="ghost sm danger" title="삭제" disabled={items.length <= 1} onClick={() => edit((l) => l.splice(i, 1))}><Trash2 size={12} /></button>
              </span>
            </div>
            {m.sub.length > 0 && (
              <ul>
                {m.sub.map((s, j) => (
                  <li key={j} className="menu-row sub">
                    {linkRow(s, (patch) => edit((l) => Object.assign(l[i].sub[j], patch)))}
                    <span className="menu-tools">
                      <button type="button" className="ghost sm" title="위로" onClick={() => edit((l) => swap(l[i].sub, j, j - 1))}><ArrowUp size={12} /></button>
                      <button type="button" className="ghost sm danger" title="삭제" onClick={() => edit((l) => l[i].sub.splice(j, 1))}><Trash2 size={12} /></button>
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </li>
        ))}
      </ol>
      <button type="button" className="ghost sm" disabled={items.length >= 12} onClick={() => edit((l) => l.push({ name: "새 메뉴", href: "", blank: false, sub: [] }))}><Plus size={13} /> 1뎁스 메뉴 추가</button>
      {header && <Row label="푸터 메뉴도 맞추기"><input type="checkbox" checked={sync} onChange={(e) => setSync(e.target.checked)} /></Row>}
      <span className="insp-inline">
        <button type="button" className="primary sm" disabled={!dirty} onClick={() => onApply(items.map((m) => ({ ...m, name: m.name.trim() || "메뉴", sub: m.sub.map((s) => ({ ...s, name: s.name.trim() || "메뉴" })) })), sync)}>메뉴 적용</button>
        {dirty && <button type="button" className="ghost sm" onClick={() => setItems(menu)}>취소</button>}
      </span>
    </section>
  );
}

const SHEET_SCRIPT = `function doPost(e) {
  var sheet = SpreadsheetApp.getActiveSpreadsheet().getSheets()[0];
  var p = e.parameter, keys = Object.keys(p);
  if (sheet.getLastRow() === 0) sheet.appendRow(["받은 시각"]);
  var head = sheet.getRange(1, 1, 1, sheet.getLastColumn()).getValues()[0];
  keys.forEach(function (k) { if (head.indexOf(k) < 0) { head.push(k); sheet.getRange(1, head.length).setValue(k); } });
  sheet.appendRow(head.map(function (h) { return h === "받은 시각" ? new Date() : (p[h] || ""); }));
  var me = Session.getEffectiveUser().getEmail();
  if (me) MailApp.sendEmail(me, "[홈페이지 문의] " + (p._form || ""), keys.map(function (k) { return k + ": " + p[k]; }).join("\n"));
  return ContentService.createTextOutput("ok");
}`;

function FormTarget({ value, onCommit }: { value: string; onCommit: (v: string) => void }) {
  const [open, setOpen] = useState(!value);
  const [copied, setCopied] = useState(false);
  return (
    <section>
      <h4>문의 폼 받는 곳</h4>
      <Row label="받는 주소"><LazyInput value={value} placeholder="https://script.google.com/macros/s/…/exec" onCommit={(v) => onCommit(v.trim())} /></Row>
      {!value && <p className="muted">비워 두면 방문자가 문의를 보낼 때 「아직 연결되지 않았습니다」 안내만 나옵니다.</p>}
      <button type="button" className="ghost sm" onClick={() => setOpen((o) => !o)}>{open ? "연결 방법 닫기" : "내 구글 시트로 받는 방법"}</button>
      {open && (
        <div className="form-guide">
          <ol>
            <li>구글 드라이브에서 새 스프레드시트를 만듭니다.</li>
            <li>메뉴 「확장 프로그램 › Apps Script」를 열고 아래 코드를 붙여 넣은 뒤 저장합니다.</li>
            <li>「배포 › 새 배포 › 웹 앱」, 실행 계정은 「나」, 액세스 권한은 「모든 사용자」로 배포합니다(처음 한 번 권한 허용).</li>
            <li>나온 웹 앱 주소(…/exec)를 위 「받는 주소」에 붙여 넣습니다.</li>
          </ol>
          <p className="muted">문의가 오면 시트에 한 줄씩 쌓이고, 내 구글 메일로 알림이 갑니다. 다른 받는 곳(Formspree 등)의 https 주소를 넣어도 됩니다.</p>
          <textarea className="mono" rows={8} readOnly value={SHEET_SCRIPT} />
          <button type="button" className="ghost sm" onClick={() => { void navigator.clipboard.writeText(SHEET_SCRIPT); setCopied(true); setTimeout(() => setCopied(false), 1500); }}>{copied ? "복사했습니다" : "코드 복사"}</button>
        </div>
      )}
    </section>
  );
}

const SW_EFFECTS: [string, string][] = [["", "블록 기본"], ["slide", "밀기"], ["fade", "서서히(페이드)"], ["cube", "큐브"], ["coverflow", "커버플로"], ["flip", "뒤집기"], ["cards", "카드"]];
function SwiperPanel({ sw, onBlock }: { sw: SwiperInfo; onBlock: (op: string, value: unknown) => void }) {
  const opts = (patch: Partial<SwiperInfo>) => {
    const n = { loop: sw.loop, autoplay: sw.autoplay, delay: sw.delay, effect: sw.effect, ...patch };
    onBlock("swiperOpts", n);
  };
  const tri = (v: string, set: (x: string) => void) => (
    <select value={v} onChange={(e) => set(e.target.value)}>
      <option value="">블록 기본</option><option value="1">켜기</option><option value="0">끄기</option>
    </select>
  );
  return (
    <section>
      <h4>슬라이드 ({sw.slides.length}장)</h4>
      <ol className="slide-ed">
        {sw.slides.map((sl, i) => (
          <li key={i}>
            <span className="slide-thumb">{sl.thumb ? <img src={sl.thumb} alt="" /> : <em>{sl.video ? "영상" : "없음"}</em>}</span>
            <span className="slide-label">{i + 1}. {sl.label || (sl.video ? "영상 슬라이드" : "슬라이드")}</span>
            <span className="menu-tools">
              <button type="button" className="ghost sm" title="앞으로" disabled={i === 0} onClick={() => onBlock("slide", { op: "up", i })}><ArrowUp size={12} /></button>
              <button type="button" className="ghost sm" title="뒤로" disabled={i === sw.slides.length - 1} onClick={() => onBlock("slide", { op: "down", i })}><ArrowDown size={12} /></button>
              <button type="button" className="ghost sm" title="복제해서 추가" disabled={sw.slides.length >= 20} onClick={() => onBlock("slide", { op: "add", i })}><Plus size={12} /></button>
              <button type="button" className="ghost sm danger" title="삭제" disabled={sw.slides.length <= 1} onClick={() => window.confirm(`${i + 1}번 슬라이드를 지울까요?`) && onBlock("slide", { op: "del", i })}><Trash2 size={12} /></button>
            </span>
          </li>
        ))}
      </ol>
      <p className="muted">사진·글은 캔버스에서 슬라이드를 눌러 바꿉니다(화살표로 넘겨 보세요).</p>
      <Row label="슬라이드 반복">{tri(sw.loop, (x) => opts({ loop: x }))}</Row>
      <Row label="자동 슬라이드">{tri(sw.autoplay, (x) => opts({ autoplay: x }))}</Row>
      <Row label="넘김 시간(초)"><LazyInput value={sw.delay ? String(+sw.delay / 1000) : ""} placeholder="블록 기본" onCommit={(v) => { const n = Number(v); opts({ delay: v.trim() && n >= 1 && n <= 60 ? String(Math.round(n * 1000)) : "" }); }} /></Row>
      <Row label="전환 효과"><select value={sw.effect} onChange={(e) => opts({ effect: e.target.value })}>{SW_EFFECTS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></Row>
    </section>
  );
}

const HT_LABELS: Record<string, string> = { lg: "큰 버튼", md: "기본 버튼", sm: "작은 버튼" };
const BTN_LABELS: Record<string, string> = { primary: "기본 버튼", secondary: "서브 버튼", dark: "다크 버튼", light: "라이트 버튼", link: "링크 버튼", "line-primary": "라인 기본 버튼", "line-secondary": "라인 서브 버튼", "line-dark": "라인 다크 버튼", "line-light": "라인 비강조 버튼", "line-white": "라인 화이트 버튼", "blur-white": "블러 화이트 버튼", "blur-black": "블러 블랙 버튼" };
const BTN_PROP_LABELS: Record<string, string> = { bg: "배경", color: "글자", border: "테두리", hbg: "마우스 올림 배경", hcolor: "마우스 올림 글자" };

const VIDEO_KIND: Record<string, string> = { modal: "팝업 재생 영상", inline: "재생 버튼 영상(mp4)", slide: "슬라이드 영상", embed: "본문 영상" };
function VideoPanel({ v, n, onApply }: { v: VideoInfo; n: number; onApply: (x: { url: string; loop: boolean; autoplay: boolean }) => void }) {
  return (
    <section>
      <h4>콘텐츠 영상 {n} · {VIDEO_KIND[v.kind]}</h4>
      <Row label="영상 주소"><LazyInput value={v.url} placeholder={v.kind === "inline" ? "https://…/video.mp4" : "YouTube·Vimeo·mp4 주소"} onCommit={(url) => url.trim() && url.trim() !== v.url && onApply({ url: url.trim(), loop: v.loop, autoplay: v.autoplay })} /></Row>
      <Row label="반복 재생"><input type="checkbox" checked={v.loop} onChange={(e) => onApply({ url: v.url, loop: e.target.checked, autoplay: v.autoplay })} /></Row>
      <Row label="자동 재생(소리 끔)"><input type="checkbox" checked={v.autoplay} onChange={(e) => onApply({ url: v.url, loop: v.loop, autoplay: e.target.checked })} /></Row>
    </section>
  );
}
