import { readFileSync } from "node:fs";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { APP_VERSION } from "@/lib/version";

describe("P1-07-AUDIO-ORIGINAL-PARITY-UI G1 이용 가이드 창", () => {
  it("원본 GuideModal 구성(제목·판·소개·음성 4·음악 4·키 안내·확인 및 닫기)을 이름 있는 dialog 하나로 그린다", async () => {
    const { AudioGuide, GUIDE_SPEECH, GUIDE_MUSIC } = await import("@/components/admin/audio-original/audio-guide");
    const { createElement } = await import("react");
    const html = renderToStaticMarkup(createElement(AudioGuide, { id: "g", open: false, onClose: () => {}, onNavigate: () => {}, settingsHref: "/settings" }));
    expect(html.match(/<dialog\b/g)).toHaveLength(1);
    expect(html).toContain('<dialog id="g" class=');
    expect(html).toContain('aria-labelledby="g-title"');
    expect(html).toContain('<h2 id="g-title">AI Audio분석 자동화 이용 가이드</h2>');
    expect(html).toContain(APP_VERSION);
    expect(html).toContain("소리의 숨겨진 통찰을 발견하는 AI Audio 랩");
    expect(html).toContain("1. 음성 인텔리전스 (Speech Intelligence)");
    expect(html).toContain("2. 음악 분석 &amp; Suno v6 역설계 (Music Lab)");
    expect(GUIDE_SPEECH.map(item => item.title)).toEqual(["화자 분리 및 점유율 시각화", "타임라인 전사 및 질문 추출", "감정 어조 & 비언어적 요소", "원클릭 회의록 & 인터뷰 보고서"]);
    expect(GUIDE_MUSIC.map(item => item.title)).toEqual(["Suno AI v6 Reverse Prompt", "오디오 포렌식 & 음질 추정", "4대 스템(Stem) 청각 묘사", "곡 구조 & 코드 진행 채보"]);
    for (const { title } of [...GUIDE_SPEECH, ...GUIDE_MUSIC]) expect(html).toContain(title.replace(/&/g, "&amp;"));
    expect(html).toContain('aria-label="이용 가이드 닫기"');
    expect(html).toContain(">확인 및 닫기</button>");
    expect(html).toContain('href="/settings"');
    expect(html).toContain("API키등록·플랫폼연동 열기");
    expect(html).toContain('tabindex="0" role="region" aria-label="이용 가이드 내용"');
  });
  it("키 안내는 회원 본인 키 등록·다른 프로그램 공용·버튼으로 전송을 알리고, 사실과 다른 저장 설명은 남기지 않는다", async () => {
    const { AudioGuide, GUIDE_KEY_TEXT } = await import("@/components/admin/audio-original/audio-guide");
    const { createElement } = await import("react");
    const html = renderToStaticMarkup(createElement(AudioGuide, { id: "g", open: false, onClose: () => {}, onNavigate: () => {}, settingsHref: "/settings" }));
    expect(GUIDE_KEY_TEXT).toContain("회원님 본인 키로 한 번 등록하면");
    expect(GUIDE_KEY_TEXT).toContain("분석 버튼을 누르면 파일을 Gemini로 보내요");
    expect(GUIDE_KEY_TEXT).not.toContain("동의");
    expect(html).toContain("본인 키 사용 원칙");
    for (const banned of ["관리자", "암호화", "Rule 00", "Google AI Studio", "평문", "localStorage", "똑같은", "전문을 기록", "Cut-off를 감지", "뻥튀기"]) expect(html, banned).not.toContain(banned);
  });
  it("사용 매뉴얼은 왼쪽 메뉴 단추 하나로만 열고(aria-haspopup=dialog), 창은 스튜디오 안에 하나만 있다(주인님 지시 2026-11-24)", async () => {
    const { AudioStudio } = await import("@/components/admin/audio-original/audio-studio");
    const { createElement } = await import("react");
    const html = renderToStaticMarkup(createElement(AudioStudio, { embedded: true } as never));
    expect(html.match(/aria-haspopup="dialog"/g)).toHaveLength(1);
    expect(html).toContain("📖 연동 &amp; 사용 매뉴얼");
    for (const gone of ["사용 매뉴얼</button>", "사용 매뉴얼 보기", "API 키 설정", "Gemini API 설정", "<span>API키등록·플랫폼연동</span>"]) expect(html, gone).not.toContain(gone);
    expect(html.match(/<dialog\b/g)).toHaveLength(1);
    expect(html).toContain('href="/settings"');
    const source = readFileSync("components/admin/audio-original/audio-studio.tsx", "utf8");
    expect(source).toMatch(/const openGuide = \(event: \{ currentTarget: HTMLElement \}\) => \{ guideFrom\.current = event\.currentTarget; closeMenu\(false\); setGuide\(true\); \};/);
    expect(source).toMatch(/\[from, menuButton\.current, sideGuide\.current\]\.find\(visible\)\?\.focus\(\)/);
  });
});
