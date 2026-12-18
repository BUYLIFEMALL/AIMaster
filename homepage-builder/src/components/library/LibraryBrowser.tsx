"use client";
import { useMemo, useState } from "react";
import { Search, Star } from "lucide-react";
import { BookmarkButton } from "./BookmarkButton";
import { useBookmarks } from "@/lib/client/bookmarks";
import { useOwner } from "@/components/layout/OwnerContext";

type T = { id: number; name: string; description: string; category: string[]; blockCount: number; coverBlockId: number };
type B = { id: number; title: string; kind: string; keyword: string; templateId: number; templateName: string };
type View = "templates" | "blocks" | "bookmarks";

const PAGE = 60;

export function LibraryBrowser(props: { templates: T[]; blocks: B[]; kinds: { kind: string; count: number }[]; assetBase: string; initialView: View; initialCat: string; initialKind: string; initialQuery: string }) {
  const [view, setView] = useState<View>(props.initialView);
  const [kind, setKind] = useState(props.initialKind);
  const [cat, setCat] = useState(props.initialCat);
  const [q, setQ] = useState(props.initialQuery);
  const [limit, setLimit] = useState(PAGE);
  const { items: marks } = useBookmarks(useOwner());
  const thumb = (id: number) => `${props.assetBase}/thumbs/${id}.png`;
  const needle = q.trim().toLowerCase();
  const cats = useMemo(() => [...new Set(props.templates.flatMap((t) => t.category))], [props.templates]);

  const markedT = useMemo(() => new Set(marks.filter((m) => m.kind === "template").map((m) => m.id)), [marks]);
  const markedB = useMemo(() => new Set(marks.filter((m) => m.kind === "block").map((m) => m.id)), [marks]);

  const templates = useMemo(
    () => props.templates.filter((t) => (view === "bookmarks" ? markedT.has(t.id) : !cat || t.category.includes(cat)) && (!needle || `${t.name} ${t.description} ${t.category.join(" ")}`.toLowerCase().includes(needle))),
    [props.templates, needle, cat, view, markedT],
  );
  const blocks = useMemo(
    () => props.blocks.filter((b) => (view === "bookmarks" ? markedB.has(b.id) : !kind || b.kind === kind) && (!needle || `${b.title} ${b.kind} ${b.keyword} ${b.templateName}`.toLowerCase().includes(needle))),
    [props.blocks, kind, needle, view, markedB],
  );

  const go = (v: View) => { setView(v); setLimit(PAGE); setCat(""); setKind(""); const u = new URL(window.location.href); u.searchParams.set("view", v); u.searchParams.delete("cat"); u.searchParams.delete("kind"); window.history.replaceState(null, "", u); };

  const templateGrid = (list: T[]) => (
    <ul className="card-grid">
      {list.slice(0, limit).map((t) => (
        <li key={t.id} className="lib-card">
          <a href={`/library/template/${t.id}`}>
            <div className="lib-thumb"><img src={thumb(t.coverBlockId)} alt="" loading="lazy" /><BookmarkButton kind="template" id={t.id} title={t.name} compact /></div>
            <div className="lib-body"><strong>{t.name}</strong><small>{t.category.join(" · ")} · 블록 {t.blockCount}개</small><p>{t.description}</p></div>
          </a>
        </li>
      ))}
    </ul>
  );
  const blockGrid = (list: B[]) => (
    <ul className="card-grid">
      {list.slice(0, limit).map((b) => (
        <li key={b.id} className="lib-card">
          <a href={`/library/block/${b.id}`}>
            <div className="lib-thumb"><img src={thumb(b.id)} alt="" loading="lazy" /><BookmarkButton kind="block" id={b.id} title={b.title} compact /></div>
            <div className="lib-body"><span className="kind-tag">{b.kind}</span><strong>{b.title}</strong><small>{b.templateName}</small></div>
          </a>
        </li>
      ))}
    </ul>
  );

  const shown = view === "templates" ? templates.length : view === "blocks" ? blocks.length : templates.length + blocks.length;

  return (
    <div className="library">
      <header className="library-head">
        <div>
          <p className="eyebrow">{view === "bookmarks" ? "⭐ 북마크" : "블록 서재"}</p>
          <h1>{view === "bookmarks" ? "자주 쓰는 템플릿과 블록" : "마음에 드는 디자인에서 시작하세요"}</h1>
          <p className="muted">{view === "bookmarks" ? "별을 눌러 담아 둔 템플릿·블록을 모아 바로 다시 씁니다. 내 계정에 저장되어 다른 기기에서도 그대로 보입니다." : `템플릿 ${props.templates.length}종 · 디자이너 블록 ${props.blocks.length}개. 미리보기에서 PC·태블릿·휴대폰 화면을 확인할 수 있습니다.`}</p>
        </div>
        <div className="library-tabs" role="tablist" aria-label="보기 방식">
          <button role="tab" aria-selected={view === "templates"} onClick={() => go("templates")}>템플릿</button>
          <button role="tab" aria-selected={view === "blocks"} onClick={() => go("blocks")}>블록</button>
          <button role="tab" aria-selected={view === "bookmarks"} onClick={() => go("bookmarks")}><Star size={14} /> 북마크 {marks.length}</button>
        </div>
      </header>

      <div className="library-tools">
        <label className="search-box"><Search size={16} /><input value={q} onChange={(e) => { setQ(e.target.value); setLimit(PAGE); }} placeholder={view === "blocks" ? "블록 검색 (예: 후기, 가격표, 문의)" : "업종·스타일 검색 (예: 병원, 카페, 기업)"} /></label>
        {view === "templates" && (
          <div className="kind-chips" aria-label="템플릿 분류">
            <button aria-pressed={!cat} onClick={() => setCat("")}>전체</button>
            {cats.map((c) => <button key={c} aria-pressed={cat === c} onClick={() => { setCat(c); setLimit(PAGE); }}>{c}</button>)}
          </div>
        )}
        {view === "blocks" && (
          <div className="kind-chips" aria-label="블록 종류">
            <button aria-pressed={!kind} onClick={() => setKind("")}>전체</button>
            {props.kinds.slice(0, 18).map((k) => (
              <button key={k.kind} aria-pressed={kind === k.kind} onClick={() => { setKind(k.kind); setLimit(PAGE); }}>{k.kind} <small>{k.count}</small></button>
            ))}
          </div>
        )}
      </div>

      {view === "templates" && templateGrid(templates)}
      {view === "blocks" && blockGrid(blocks)}
      {view === "bookmarks" && (
        <>
          <h2 className="lib-subhead">템플릿 {templates.length}</h2>
          {templates.length ? templateGrid(templates) : <p className="muted empty-sm">템플릿 카드의 ☆을 눌러 담아 보세요.</p>}
          <h2 className="lib-subhead">블록 {blocks.length}</h2>
          {blocks.length ? blockGrid(blocks) : <p className="muted empty-sm">블록 카드의 ☆을 눌러 담아 보세요.</p>}
        </>
      )}

      {view !== "bookmarks" && shown > limit && (
        <div className="more-row"><button className="button" onClick={() => setLimit((n) => n + PAGE)}>더 보기</button></div>
      )}
      {view !== "bookmarks" && shown === 0 && <p className="muted empty">찾는 결과가 없습니다. 다른 낱말로 검색해 보세요.</p>}
    </div>
  );
}
