import Link from "next/link";
import { PATHS, SETTINGS_LABEL } from "@/lib/app-paths";
import { GuideLink } from "./guide-link";
import { PLATFORM_GUIDES } from "./integration-guides";
import s from "./pages.module.css";

const START = [
  { emoji: "🔑", title: "Gemini 키 발급", text: "Google AI Studio에서 API 키를 만들고 복사해요." },
  { emoji: "📥", title: "키 등록", text: `${SETTINGS_LABEL}에 붙여 넣고 저장한 뒤 연결을 확인해요.` },
  { emoji: "📤", title: "자료 넣기", text: "위쪽 메뉴에서 도구를 고르고 파일이나 주소를 넣어요." },
  { emoji: "📋", title: "결과 활용", text: "나온 프롬프트·회의록·대본을 고쳐서 복사해요." },
];
const TOOLS = [
  { id: "image", emoji: "🖼️", title: "이미지 분석", href: PATHS.image, steps: [
    ["이미지 고르기", "파일(JPG·PNG·WebP)을 끌어다 놓거나 HTTPS 주소를 넣고 「이미지 시퀀싱 시작」을 눌러요."],
    ["프롬프트 보정", "「조명을 더 따뜻하게」처럼 바라는 점을 적으면 새 버전이 만들어져요. 이전 버전도 남아요."],
    ["결과 테스트", "프롬프트로 이미지를 실제로 만들어 원본과 나란히 비교해요."],
    ["보관함", "분석한 기록은 보관함에서 다시 열거나 지울 수 있어요."],
  ], tip: "「스타일 복제」는 원본 느낌을 그대로, 「스타일 변형」은 강도를 정해 새롭게 바꿔요." },
  { id: "audio", emoji: "🎧", title: "오디오 분석", href: PATHS.audio, steps: [
    ["모드 고르기", "잘 모르겠으면 「스마트 자동 감지」를 그대로 두세요. 음성인지 음악인지 먼저 판별해요."],
    ["파일 올리기", "MP3·WAV·M4A·FLAC 파일을 올려요. 4 MiB보다 크면 비공개 저장소에 나눠 올린 뒤 분석해요(최대 100 MiB)."],
    ["요청 적기", "「화자 B의 의견을 중점으로」처럼 원하는 점을 적으면 결과에 반영돼요(선택)."],
    ["결과 쓰기", "회의록은 복사하거나 내려받고, 음악은 Suno 프롬프트를 고쳐서 복사해요."],
  ], tip: "긴 회의는 상세 보고서로, 빠르게 훑어볼 때는 기본 보고서로 분석하세요." },
  { id: "video", emoji: "🎬", title: "영상 분석", href: PATHS.shorts, steps: [
    ["쇼츠 찾기", "키워드로 검색해 조회 속도가 빠른 쇼츠를 고르거나 유튜브 주소를 직접 넣어요."],
    ["구조 분석", "첫 3초 훅과 구성을 분석해요. 영상을 3개까지 함께 비교할 수 있어요."],
    ["소재·대본", "새 소재 제안에서 하나를 골라 15·30·60초 대본을 만들어요."],
    ["장면 프롬프트", "장면마다 9:16 이미지·영상 프롬프트와 배경음악 프롬프트를 받아요."],
  ], tip: "작업은 프로젝트로 저장해 두면 「프롬프트 보관함」에서 이어서 할 수 있어요." },
] as const;
const FAQ = [
  ["비용은 어떻게 되나요?", "분석과 이미지 만들기는 회원님이 등록한 키로 실행되고, 사용료는 그 서비스 계정에 청구돼요."],
  ["다른 회원이 내 자료를 볼 수 있나요?", "아니요. 올린 파일과 분석 기록은 계정별로 나눠 저장되고 본인만 볼 수 있어요."],
  ["기록은 얼마나 보관되나요?", "만든 날부터 30일 뒤 자동으로 삭제돼요. 필요한 결과는 복사하거나 내려받아 두세요. 저장 구독을 쓰면 기간을 늘릴 수 있어요."],
  ["분석 결과를 그대로 믿어도 되나요?", "AI가 추정한 내용이 섞여 있어요. 중요한 회의록·수치는 원본과 한 번 더 확인해 주세요."],
  ["쇼츠 검색이 안 돼요.", "YouTube Data 키가 필요해요. 등록했는데도 안 되면 하루 사용량을 다 썼는지 확인해 주세요."],
] as const;

export function Guide() {
  return <div className={s.page}>
    <header className={s.heading}><h1>사용매뉴얼</h1><p>처음 설정부터 세 가지 분석까지 순서대로 따라 해 보세요.</p></header>

    <section className={s.card} aria-labelledby="guide-start">
      <h2 id="guide-start">처음 시작하기</h2>
      <ol className={s.flow}>{START.map(item => <li key={item.title}><span aria-hidden="true">{item.emoji}</span><strong>{item.title}</strong><p>{item.text}</p></li>)}</ol>
      <div className={s.actions}><Link className={s.primary} href={PATHS.settings} prefetch={false}>🔑 키 등록하러 가기</Link><GuideLink {...PLATFORM_GUIDES[0]} /></div>
      <p className={s.warn}>⚠️ API 키는 비밀번호와 같아요. 다른 사람에게 보내거나 화면을 캡처해 공유하지 마세요.</p>
    </section>

    {TOOLS.map(tool => <section key={tool.id} className={s.card} aria-labelledby={`guide-${tool.id}`}>
      <div className={s.cardHead}><h2 id={`guide-${tool.id}`}><span aria-hidden="true">{tool.emoji}</span> {tool.title}</h2><Link className={s.secondary} href={tool.href} prefetch={false}>열기</Link></div>
      <ol className={s.steps}>{tool.steps.map(([title, text]) => <li key={title}><strong>{title}</strong><p>{text}</p></li>)}</ol>
      <p className={s.tip}>💡 {tool.tip}</p>
    </section>)}

    <section className={s.card} aria-labelledby="guide-keys">
      <h2 id="guide-keys">플랫폼별 키 발급 안내</h2>
      <div className={s.actions}>{PLATFORM_GUIDES.map(guide => <GuideLink key={guide.id} {...guide} />)}</div>
    </section>

    <section className={s.card} aria-labelledby="guide-faq">
      <h2 id="guide-faq">자주 묻는 질문</h2>
      <div className={s.faq}>{FAQ.map(([question, answer]) => <details key={question}><summary>{question}</summary><p>{answer}</p></details>)}</div>
      <p className={s.warn}>⚠️ 남의 작품은 분석·참고만 하고 그대로 베껴 공개하지 마세요. 사용할 권리가 있는 자료를 올려 주세요.</p>
    </section>
  </div>;
}
