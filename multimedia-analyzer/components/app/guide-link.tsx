"use client";

import s from "./pages.module.css";

const GUIDES = "https://www.buylife.xyz/guides";

/** AIMaster 연동 매뉴얼 글을 설정 화면 옆에 둘 수 있게 작은 창으로 연다. 창이 막히면 보통 링크처럼 새 탭으로 열린다. */
export function GuideLink({ id, label }: { id: string; label: string }) {
  const href = `${GUIDES}/${id}`;
  return <a className={s.secondary} href={href} target="_blank" rel="noreferrer" onClick={event => {
    if (event.ctrlKey || event.metaKey || event.shiftKey) return;
    if (window.open(href, "platform-guide-popup", "width=720,height=860,scrollbars=yes,resizable=yes")) event.preventDefault();
  }}>📖 {label}</a>;
}
