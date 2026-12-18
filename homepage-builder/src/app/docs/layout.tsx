import type { Metadata } from "next";
import { getNav } from "@/lib/docs";
import { APP_NAME } from "@/lib/version";
import { DocsNav } from "@/components/docs/DocsNav";
import { DocsEnhancer } from "@/components/docs/DocsEnhancer";
import "./docs.css";

export const metadata: Metadata = {
  title: `사용법 | ${APP_NAME} | AIMaster`,
  description: "홈페이지 제작 자동화 사용법 — 템플릿 고르기, 블록 조합, 편집, 공개까지 단계별 안내",
};

export default function DocsLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="docs">
      <header className="docs-top">
        <a href="/docs" className="docs-brand"><span className="docs-logo">🏠</span><strong>{APP_NAME}</strong><span className="docs-brand-sub">사용법</span></a>
        <nav className="docs-top-links">
          <a href="/library">작업 화면으로</a>
          <a href="https://www.buylife.xyz/programs" className="docs-top-ghost">다른 프로그램</a>
        </nav>
      </header>
      <div className="docs-shell">
        <DocsNav nav={getNav()} />
        <div className="docs-main">{children}</div>
      </div>
      <footer className="docs-foot">© BUYLIFE · AIMaster. 이 문서와 프로그램의 무단 복제·추출·분석을 금지합니다.</footer>
      <DocsEnhancer />
    </div>
  );
}
