"use client";

import { useMemo } from "react";
import {
  ArrowRight,
  BookOpen,
  CheckCircle2,
  Clock,
  ExternalLink,
  FolderKanban,
  KeyRound,
  LayoutGrid,
  LayoutTemplate,
  Sparkles,
  Star,
} from "lucide-react";
import { useBookmarks } from "@/lib/client/bookmarks";

export type DashboardProject = {
  id: string;
  name: string;
  published_url: string | null;
  blocks: number;
  pages: number;
  created_at: string;
  updated_at: string;
};

export type DashboardTemplate = {
  id: number;
  name: string;
  description: string;
  category: string[];
  blockCount: number;
};

export type DashboardProps = {
  userEmail: string;
  projects: DashboardProject[];
  templateTotal: number;
  blockTotal: number;
  featuredTemplates: DashboardTemplate[];
  templateMap: Record<number, { name: string; category: string[]; blockCount: number }>;
  categoryStats: { name: string; count: number }[];
  hasApiKey: boolean;
  hasVercelToken: boolean;
};

function fmtDate(iso: string) {
  try {
    return new Date(iso).toLocaleDateString("ko-KR", {
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    });
  } catch {
    return "";
  }
}

export function DashboardClient({
  userEmail,
  projects,
  templateTotal,
  blockTotal,
  featuredTemplates,
  templateMap,
  categoryStats,
  hasApiKey,
  hasVercelToken,
}: DashboardProps) {
  const { items: bookmarks } = useBookmarks(userEmail);

  const publishedProjects = useMemo(() => projects.filter((p) => !!p.published_url), [projects]);
  const draftProjects = useMemo(() => projects.filter((p) => !p.published_url), [projects]);
  const bookmarkedTemplates = useMemo(() => bookmarks.filter((b) => b.kind === "template"), [bookmarks]);
  const bookmarkedBlocks = useMemo(() => bookmarks.filter((b) => b.kind === "block"), [bookmarks]);

  return (
    <div className="dash-wrap">
      {/* 1. 히어로 배너 */}
      <section className="studio-hero">
        <div className="studio-hero-badge">
          <Sparkles size={13} />
          <span>홈페이지 제작 자동화 대시보드</span>
        </div>
        <h1 className="studio-hero-title">템플릿 고르고 AI로 채워, 클릭 한 번으로 공개하세요</h1>
        <p className="studio-hero-desc">
          업종별 완성형 템플릿 {templateTotal}종과 디자이너 블록 {blockTotal}개를 조합해 나만의 홈페이지를 빠르게 제작·관리할 수 있습니다.
        </p>
        <div className="studio-hero-cta">
          <a href="/library" className="button dash-cta-pri">
            <LayoutTemplate size={15} /> 템플릿에서 새 홈페이지 만들기
          </a>
          <a href="/projects" className="button dash-cta-ghost">
            <FolderKanban size={15} /> 내 프로젝트 관리 ({projects.length})
          </a>
          <a href="/library?view=blocks" className="button dash-cta-ghost">
            <LayoutGrid size={15} /> 블록 서재 둘러보기
          </a>
        </div>
      </section>

      {/* 2. 핵심 지표 카드 4개 */}
      <section className="dash-kpi-grid" aria-label="작업 현황 요약">
        <a href="/projects" className="kpi-metric-card">
          <div className="kpi-metric-icon" style={{ background: "#ecfdf5", color: "#059669" }}>
            <CheckCircle2 size={22} />
          </div>
          <div className="kpi-metric-info">
            <small>생성 완료 (공개됨)</small>
            <strong className="dash-kpi-num">{publishedProjects.length}개</strong>
            <span>실제 주소로 공개된 홈페이지</span>
          </div>
        </a>

        <a href="/projects" className="kpi-metric-card">
          <div className="kpi-metric-icon" style={{ background: "#eff6ff", color: "#2563eb" }}>
            <Clock size={22} />
          </div>
          <div className="kpi-metric-info">
            <small>생성 중 (편집 작업)</small>
            <strong className="dash-kpi-num">{draftProjects.length}개</strong>
            <span>스튜디오에서 이어서 편집 가능</span>
          </div>
        </a>

        <a href="/library?view=bookmarks" className="kpi-metric-card">
          <div className="kpi-metric-icon" style={{ background: "#fffbeb", color: "#d97706" }}>
            <Star size={22} />
          </div>
          <div className="kpi-metric-info">
            <small>북마크한 템플릿 · 블록</small>
            <strong className="dash-kpi-num">{bookmarks.length}개</strong>
            <span>
              템플릿 {bookmarkedTemplates.length} · 블록 {bookmarkedBlocks.length}
            </span>
          </div>
        </a>

        <a href="/library" className="kpi-metric-card">
          <div className="kpi-metric-icon" style={{ background: "#f5f3ff", color: "#7c3aed" }}>
            <LayoutTemplate size={22} />
          </div>
          <div className="kpi-metric-info">
            <small>디자인 리소스 서재</small>
            <strong className="dash-kpi-num">{templateTotal}종</strong>
            <span>디자이너 블록 {blockTotal}개 보유</span>
          </div>
        </a>
      </section>

      {/* 3. 메인 2단 그리드: 최근 프로젝트 + 북마크 & 연동 상태 */}
      <div className="dash-two-col">
        {/* 좌측: 내 홈페이지 프로젝트 (생성 중 & 생성 완료) */}
        <section className="card dash-panel">
          <div className="dash-panel-head">
            <div>
              <h2>📂 내 홈페이지 현황</h2>
              <p className="muted">최근 수정한 순서대로 최대 6개까지 표시됩니다.</p>
            </div>
            <a href="/projects" className="dash-more-link">
              전체 보기 <ArrowRight size={14} />
            </a>
          </div>

          {projects.length === 0 ? (
            <div className="dash-empty">
              <p>아직 생성한 홈페이지 프로젝트가 없습니다.</p>
              <small>마음에 드는 템플릿을 고르면 1분 만에 편집을 시작할 수 있습니다.</small>
              <div className="actions" style={{ justifyContent: "center", marginTop: "12px" }}>
                <a href="/library" className="button primary">
                  <LayoutTemplate size={14} /> 템플릿 둘러보기
                </a>
              </div>
            </div>
          ) : (
            <ul className="dash-proj-list">
              {projects.slice(0, 6).map((p) => (
                <li key={p.id} className="dash-proj-item">
                  <div className="dash-proj-meta">
                    <div className="dash-proj-title-row">
                      <span className={`dash-badge ${p.published_url ? "done" : "wip"}`}>
                        {p.published_url ? "생성 완료" : "생성 중"}
                      </span>
                      <strong>{p.name}</strong>
                    </div>
                    <small className="muted">
                      블록 {p.blocks}개 · 페이지 {p.pages}개 · 수정 {fmtDate(p.updated_at)}
                    </small>
                  </div>
                  <div className="dash-proj-actions">
                    {p.published_url && (
                      <a
                        href={p.published_url}
                        target="_blank"
                        rel="noreferrer"
                        className="button"
                        title="공개된 홈페이지 열기"
                      >
                        <ExternalLink size={13} /> 사이트
                      </a>
                    )}
                    <a href={`/studio/${p.id}`} className="button primary">
                      편집 열기
                    </a>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>

        {/* 우측: 북마크한 템플릿 + 연동/준비 체크 */}
        <div className="stack">
          <section className="card dash-panel">
            <div className="dash-panel-head">
              <div>
                <h2>⭐ 북마크한 템플릿 · 블록</h2>
                <p className="muted">찜해 둔 디자인을 바로 열어 시작하세요.</p>
              </div>
              <a href="/library?view=bookmarks" className="dash-more-link">
                전체 보기 <ArrowRight size={14} />
              </a>
            </div>

            {bookmarks.length === 0 ? (
              <div className="dash-empty compact">
                <p>북마크한 항목이 아직 없습니다.</p>
                <small>템플릿이나 블록 카드의 ★ 버튼을 눌러 모아 둘 수 있습니다.</small>
              </div>
            ) : (
              <ul className="dash-bm-list">
                {bookmarks.slice(0, 5).map((b) => {
                  const tMeta = b.kind === "template" ? templateMap[b.id] : undefined;
                  const href = b.kind === "template" ? `/library/template/${b.id}` : `/library/block/${b.id}`;
                  return (
                    <li key={`${b.kind}:${b.id}`}>
                      <a href={href} className="dash-bm-item">
                        <span className={`dash-bm-tag ${b.kind}`}>
                          {b.kind === "template" ? "템플릿" : "블록"}
                        </span>
                        <div className="dash-bm-info">
                          <strong>{b.title}</strong>
                          {tMeta && (
                            <small className="muted">
                              {tMeta.category.join(" · ")} · 블록 {tMeta.blockCount}개
                            </small>
                          )}
                        </div>
                        <ArrowRight size={14} className="muted" />
                      </a>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>

          <section className="card dash-panel">
            <div className="dash-panel-head">
              <div>
                <h2>⚙️ 제작·공개 연동 상태</h2>
                <p className="muted">AI 문구/이미지 생성과 원클릭 공개 준비 현황</p>
              </div>
            </div>
            <div className="dash-check-list">
              <a href="/settings" className="dash-check-row">
                <span>
                  <KeyRound size={15} /> AI API 키 (Gemini / OpenAI)
                </span>
                <span className={`dash-badge ${hasApiKey ? "done" : "idle"}`}>
                  {hasApiKey ? "등록됨" : "미등록"}
                </span>
              </a>
              <a href="/settings" className="dash-check-row">
                <span>
                  <ExternalLink size={15} /> Vercel 원클릭 공개 연동
                </span>
                <span className={`dash-badge ${hasVercelToken ? "done" : "idle"}`}>
                  {hasVercelToken ? "연동됨" : "미연동"}
                </span>
              </a>
              <a href="/docs" className="dash-check-row">
                <span>
                  <BookOpen size={15} /> 연동 & 사용 매뉴얼 보기
                </span>
                <ArrowRight size={14} className="muted" />
              </a>
            </div>
          </section>
        </div>
      </div>

      {/* 4. 업종별 카테고리 바로가기 + 추천 템플릿 */}
      <section className="card dash-panel">
        <div className="dash-panel-head">
          <div>
            <h2>🎨 추천 템플릿으로 빠르게 시작하기</h2>
            <p className="muted">업종별 완성형 템플릿을 미리 보고 바로 스튜디오로 가져올 수 있습니다.</p>
          </div>
          <a href="/library" className="dash-more-link">
            전체 {templateTotal}종 보기 <ArrowRight size={14} />
          </a>
        </div>

        <div className="dash-cat-chips">
          {categoryStats.map((c) => (
            <a key={c.name} href={`/library?cat=${encodeURIComponent(c.name)}`} className="dash-cat-chip">
              <span>{c.name}</span>
              <small>{c.count}</small>
            </a>
          ))}
        </div>

        <div className="dash-tpl-grid">
          {featuredTemplates.map((t) => (
            <a key={t.id} href={`/library/template/${t.id}`} className="dash-tpl-card">
              <div className="dash-tpl-top">
                <span className="dash-tpl-cat">{t.category[0] || "웹사이트"}</span>
                <small className="muted">블록 {t.blockCount}개</small>
              </div>
              <h3>{t.name}</h3>
              <p>{t.description}</p>
              <span className="dash-tpl-go">
                미리보기 · 제작 시작 <ArrowRight size={13} />
              </span>
            </a>
          ))}
        </div>
      </section>
    </div>
  );
}
