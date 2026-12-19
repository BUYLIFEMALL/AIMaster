import Link from "next/link";
import { PATHS, SETTINGS_LABEL } from "@/lib/app-paths";
import s from "./pages.module.css";

const TOOLS = [
  { href: PATHS.image, tone: "image", emoji: "🖼️", title: "이미지 분석", lead: "사진 한 장에서 색·조명·구도·카메라 단서를 읽어 다시 쓸 수 있는 프롬프트로 바꿔요.",
    points: ["한국어·영어 마스터 프롬프트", "피드백으로 미세 보정", "결과 테스트로 원본과 비교"], button: "이미지 분석 시작" },
  { href: PATHS.audio, tone: "audio", emoji: "🎧", title: "오디오 분석", lead: "회의·인터뷰 녹음은 회의록으로, 음악은 Suno용 프롬프트와 곡 구조로 정리해요.",
    points: ["음성·음악 자동 판별", "화자별 전사와 할 일 정리", "장르·템포·구간과 Suno 프롬프트"], button: "오디오 분석 시작" },
  { href: PATHS.shorts, tone: "video", emoji: "🎬", title: "영상 분석", lead: "잘된 유튜브 쇼츠를 찾아 구조를 분석하고, 내 소재의 대본과 장면 프롬프트까지 이어 만들어요.",
    points: ["쇼츠 검색과 조회 속도 비교", "첫 3초 훅·구성 분석", "대본·9:16 장면 프롬프트"], button: "영상 분석 시작" },
] as const;

const FLOW = [
  { emoji: "🔑", title: "본인 키 등록", text: "Gemini 키 하나면 세 가지 분석을 시작할 수 있어요." },
  { emoji: "📤", title: "자료 고르기", text: "사진·음원을 올리거나 쇼츠 주소를 넣어요." },
  { emoji: "🔬", title: "분석 결과 보기", text: "근거와 함께 정리된 보고서를 확인해요." },
  { emoji: "📋", title: "복사해서 활용", text: "프롬프트·회의록·대본을 고쳐 바로 써요." },
];

export function Home() {
  return <div className={s.page}>
    <section className={s.hero}>
      <div>
        <p className={s.eyebrow}>멀티미디어 분석 작업대</p>
        <h1>좋은 작품을 분석해<br />내 콘텐츠의 재료로 바꾸세요</h1>
        <p className={s.lead}>이미지, 소리, 짧은 영상을 한곳에서 분석하고 바로 쓸 수 있는 프롬프트와 대본으로 받아 보세요. 분석 기록은 회원님 계정에만 보여요.</p>
      </div>
      <div className={s.scan} aria-hidden="true">
        <span className={s.frame}><i /><i /><i /><i /><i /></span>
        <span className={s.wave}>{[30, 62, 44, 88, 56, 100, 70, 38, 82, 50, 66, 28].map((height, index) => <i key={index} style={{ height: `${height}%` }} />)}</span>
        <span className={s.reel}><i /><i /><i /></span>
      </div>
    </section>

    <section className={s.tools} aria-label="분석 도구">
      {TOOLS.map(tool => <article key={tool.href} className={s.tool} data-tone={tool.tone}>
        <span className={s.toolIcon} aria-hidden="true">{tool.emoji}</span>
        <h2>{tool.title}</h2>
        <p>{tool.lead}</p>
        <ul>{tool.points.map(point => <li key={point}>{point}</li>)}</ul>
        <Link className={s.primary} href={tool.href} prefetch={false}>{tool.button}</Link>
      </article>)}
    </section>

    <section className={s.card} aria-labelledby="home-flow">
      <h2 id="home-flow">처음이라면 이 순서로 하세요</h2>
      <ol className={s.flow}>{FLOW.map(item => <li key={item.title}><span aria-hidden="true">{item.emoji}</span><strong>{item.title}</strong><p>{item.text}</p></li>)}</ol>
      <div className={s.actions}>
        <Link className={s.primary} href={PATHS.settings} prefetch={false}>🔑 {SETTINGS_LABEL}</Link>
        <Link className={s.secondary} href={PATHS.guide} prefetch={false}>📖 사용매뉴얼 보기</Link>
      </div>
    </section>
  </div>;
}
