import { readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { MENU, PATHS } from "@/lib/app-paths";
import type { ServerAuthResult } from "@/lib/auth/resolve";

// 여섯 화면의 회원 확인과 공통 틀. 합성 판정이며 실제 계정·DB를 쓰지 않는다.
const state = vi.hoisted(() => ({ auth: null as unknown }));
vi.mock("server-only", () => ({}));
vi.mock("next/navigation", () => ({ redirect: (to: string) => { throw Object.assign(new Error("NEXT_REDIRECT"), { to }); }, usePathname: () => "/" }));
vi.mock("@/lib/auth/resolve", () => ({ resolveServerAuth: async () => state.auth as ServerAuthResult }));

const pages = {
  home: () => import("@/app/page"), image: () => import("@/app/image/page"), audio: () => import("@/app/audio/page"),
  shorts: () => import("@/app/shorts/page"), settings: () => import("@/app/settings/page"), guide: () => import("@/app/guide/page"),
};
const names = Object.keys(pages) as (keyof typeof pages)[];
const open = async (name: keyof typeof pages) => {
  const { default: Page } = await pages[name]();
  try { return { html: renderToStaticMarkup(createElement("div", null, await Page())) }; }
  catch (error) { return { to: (error as { to?: string }).to }; }
};
const member = { kind: "verified", userId: "00000000-0000-4000-8000-000000000001", email: "member@example.com" };
const back = (path: string) => `https://www.buylife.xyz/login?redirect=${encodeURIComponent(`https://multimedia-analyzer.buylife.xyz${path}`)}`;
beforeEach(() => { vi.resetModules(); state.auth = member; });

describe("회원 확인", () => {
  it.each(names)("%s: 로그인이 없으면 메인 로그인으로 보내고 같은 화면으로 돌아온다", async name => {
    state.auth = { kind: "denied", status: 401, code: "AUTH_REQUIRED" };
    expect(await open(name)).toEqual({ to: back(PATHS[name]) });
  });
  it.each(names)("%s: 권한 없음·확인 불가·로컬 판정은 화면을 그리지 않는다", async name => {
    for (const auth of [{ kind: "denied", status: 403, code: "AUTH_FORBIDDEN" }, { kind: "denied", status: 503, code: "AUTH_UNAVAILABLE" }, { kind: "local" }]) {
      state.auth = auth;
      expect(await open(name)).toEqual({ to: "https://www.buylife.xyz/programs/multimedia-analyzer" });
    }
  });
  it.each(["layout", ...names.map(name => name === "home" ? "page" : `${name}/page`)])("%s: 응답을 저장해 다시 쓰지 않는다", file => {
    const source = readFileSync(`app/${file}.tsx`, "utf8");
    expect(source).toContain('export const dynamic = "force-dynamic";');
    expect(source).toContain('export const fetchCache = "force-no-store";');
  });
});

describe("공통 틀", () => {
  it.each(names)("%s: 메뉴 5개·버전·계정·다른 프로그램 링크가 있고 본문은 하나다", async name => {
    const { html = "" } = await open(name);
    expect(html.match(/<main\b/g)).toHaveLength(1);
    expect(html.match(/<h1\b/g)).toHaveLength(1);
    const header = html.slice(html.indexOf("<header"), html.indexOf("</header>"));
    expect(MENU.map(item => item.label)).toEqual(["이미지 분석", "오디오 분석", "영상 분석", "API키등록·플랫폼연동", "사용매뉴얼"]);
    let at = -1;
    for (const item of MENU) { const next = header.indexOf(`href="${item.href}"`); expect(next, item.label).toBeGreaterThan(at); at = next; }
    expect(header).toContain("멀티미디어 분석 자동화");
    expect(header).toContain("member@example.com");
    expect(header).toContain('href="https://www.buylife.xyz/programs"');
    expect(header.match(/aria-current="page"/g)).toHaveLength(1);
    expect(header).toMatch(/aria-expanded="false"[^>]*aria-label="메뉴 열기"/);
  });
  it.each(names)("%s: 관리자 전용 주소·문구와 드림 이름이 남아 있지 않다", async name => {
    const { html = "" } = await open(name);
    for (const gone of ["관리자", "작업실 장면", "#admin-", 'href="/admin', "Dream AI Studio", "DREAM SCREEN", "공개 준비"]) expect(html, gone).not.toContain(gone);
  });
  it("휴대폰 폭에서는 메뉴를 접고 ☰ 단추를 보인다", () => {
    const css = readFileSync("components/app/app-shell.module.css", "utf8");
    const mobile = css.slice(css.indexOf("@media (max-width: 767px)"));
    expect(mobile).toContain(".toggle { display: grid; }");
    expect(mobile).toContain(".bar { display: none; }");
    expect(mobile).toContain(".bar[data-open] { display: grid;");
  });
  it("저장공간 위젯은 한 번만 불러온다", () => {
    expect(readFileSync("app/layout.tsx", "utf8").match(/storage-widget\.js/g)).toHaveLength(1);
  });
});
