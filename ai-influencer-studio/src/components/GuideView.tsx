"use client";

import { GuideFlow } from "./GuideFlow";
import type { GuideTarget } from "@/lib/guideFlow";

// 연동 & 사용 매뉴얼 (2026-10-17 디자인 리뉴얼) — 예전 팝업(HelpModal)의 내용을 화면 안 매뉴얼로 옮겨 시각화했다.
// 사이드바는 그대로 두고 가운데·오른쪽 영역만 이 화면으로 바뀐다. 문구는 입력 패널의 실제 기능과 맞춘다.
const STEPS = [
  { icon: "👗", title: "외형 스타일링", desc: "성별·국적·나이·헤어스타일과 피부 질감을 골라 인물의 기본 모습을 정해요." },
  { icon: "🗓️", title: "일과 & 앵글 기획", desc: "「성수동 카페 갔다가 한강 러닝」처럼 하루를 적으면 AI가 인스타 감성 5컷을 기획해요." },
  { icon: "😊", title: "표정·포즈 & 연출", desc: "표정·포즈·조명·카메라 앵글을 골라 장면의 분위기를 다듬어요." },
  { icon: "🛍️", title: "광고/공구 모드", desc: "상품 사진(최대 3장)을 올리면 손에 쥐거나 돋보이게 배치한 PPL 화보를 만들어요." },
  { icon: "✨", title: "화보 & 캡션 생성", desc: "「이미지 생성」을 누르면 화보와 인스타 캡션 3종·해시태그가 함께 나와요." },
];

const FEATURES = [
  {
    icon: "🎲",
    title: "일과 플래닝 & 변형",
    points: [
      "하루 일정을 적으면 모닝 셀카 → 카페 브이로그 → 오운완 → OOTD → 선셋까지 5가지 순간을 자동 기획해요.",
      "아이디어가 없으면 주사위 버튼으로 20가지 검증된 시나리오 중 하나를 골라 줘요.",
      "「브랜드 런칭 파티」 같은 한 사건을 넣으면 전신·클로즈업·소품 컷 등 5가지 앵글로 나눠 줘요.",
      "인물 국적에 따라 추천 장소와 무드가 달라져요.",
    ],
  },
  {
    icon: "🛍️",
    title: "광고 / 공구 모드",
    points: [
      "상품 실물 사진을 올리면 자연스러운 PPL 화보를 합성해요.",
      "공동구매·단순 협찬·브랜디드 콘텐츠(유료 광고)·앰배서더·내돈내산 5가지 방식 중 골라 화보와 캡션의 톤을 맞춰요.",
    ],
  },
  {
    icon: "👤",
    title: "레퍼런스 이미지 (일관성)",
    points: [
      "인물 고정: 얼굴 사진을 올리면 같은 얼굴로 여러 화보를 만들어요.",
      "장소 고정: 카페·침실 같은 배경 사진을 올리면 그 공간을 유지한 채 인물만 바꿔 넣어요.",
    ],
  },
  {
    icon: "💧",
    title: "피부 텍스처 디테일",
    points: [
      "모공·물광·솜털·미세한 땀·주근깨·보송 매트 등 30가지 질감을 여러 개 섞어 고를 수 있어요.",
      "접사 화보엔 모공, K-뷰티 느낌엔 물광, 역광 사진엔 솜털이 잘 어울려요.",
    ],
  },
  {
    icon: "💬",
    title: "캡션 & 미세 보정",
    points: [
      "감성형·위트형·소통형 인스타 캡션 3종과 해시태그 5~10개가 자동으로 나와요.",
      "「조금 더 신나는 톤으로」처럼 적으면 캡션만 다시 만들어요.",
      "「머리를 조금 더 밝게」처럼 적으면 직전 화보를 참고해 이어서 고쳐요.",
    ],
  },
  {
    icon: "📤",
    title: "인스타그램에 게시 · 예약",
    points: [
      "화보가 나오면 결과 아래 「인스타그램에 게시」에서 사진(최대 10장, 2장 이상이면 넘겨 보는 캐러셀)과 캡션을 골라요.",
      "「지금 게시」는 바로 공개로 올리고, 「예약 게시」는 한국 시간으로 10분 뒤부터 60일 안의 시각을 정해 두면 그때 자동으로 올라가요.",
      "인스타 피드 비율(4:5~1.91:1)을 벗어난 사진은 가운데 기준으로 잘라 올려요.",
      "같은 칸에서 최근 게시 기록을 보고 대기 중인 예약을 취소할 수 있고, 결과 화면 위쪽에 「인스타 예약 n건 대기」와 「최근 7일 게시」 그래프가 보여요.",
    ],
  },
  {
    icon: "🎬",
    title: "AI로 움직이는 쇼츠",
    points: [
      "「API키등록·플랫폼연동」의 노란 박스에서 영상 모델을 한 번 골라요.",
      "「올리기 → 쇼츠·릴스」에서 사진·길이·움직임을 정하고 예상 금액을 확인한 뒤 만들어요. 보통 1~5분 걸려요.",
      "완성되면 「이 영상 쓰기」로 유튜브 쇼츠·인스타 릴스에 바로 올려요. 접수가 불확실하면 자동으로 다시 만들지 않아요.",
      "만든 영상은 일반 회원 기준 30일 뒤 지워져요.",
    ],
  },
  {
    icon: "🗂️",
    title: "작업 갤러리 · 화질",
    points: [
      "만든 화보·캡션·글자 설정은 왼쪽 「작업 갤러리」에 자동으로 쌓여요. 썸네일을 누르면 큰 사진과 캡션이 보이고, 「이 사진으로 이어서 작업」으로 다시 불러올 수 있어요. 다시 만든 캡션도 처음 것과 최근 두 번까지 남아요.",
      "만든 화보는 1장 40MB까지 원본 그대로 저장돼요. 2K·4K는 용량이 커서, 남은 저장공간이 모자라면 만들기 전에 알려 드려요.",
      "갤러리 위쪽에서 캐릭터를 고르면 그 캐릭터의 사진과 인스타 게시·예약 기록만 모아 보고, 바로 새 콘텐츠를 만들 수 있어요.",
      "「페르소나·소재」에 가상 캐릭터·공간·프롬프트를 등록해 두면 한 번에 불러와요. 페르소나를 쓰는 동안에는 랜덤·일과 기획도 외형을 바꾸지 않아요.",
      "갤러리에서 불러온 화보도 「리터칭 요청」으로 바로 보정할 수 있어요.",
      "올린 얼굴·장소·상품 사진은 갤러리에 저장하지 않아요. 자주 쓸 얼굴·공간 사진은 「페르소나·소재」에 등록해 두세요.",
      "이미지 모델은 왼쪽 「API키등록·플랫폼연동」 페이지에서 플랫폼별로 골라요.",
      "화보 비율과 화질(1K·2K·4K)은 5단계에서 골라요. 화질이 높을수록 본인 키 요금이 더 나와요.",
    ],
  },
];

// 처음 쓰는 회원이 막히는 지점 — 무엇이 필요하고 어디서 하는지
const PREP = [
  {
    icon: "🔑",
    title: "Gemini API 키 (기본 글·화보 모델)",
    desc: "왼쪽 「API키등록·플랫폼연동」을 눌러 본인 Gemini 키를 붙여 넣고 저장해요. 기본 화보·캡션·일과 기획이 이 키로 만들어져요.",
    href: "https://www.buylife.xyz/guides/f442cd37-f1e0-42a7-a3de-f9a9acf47cc4",
    linkLabel: "📖 Gemini 키 발급 방법",
  },
  {
    icon: "🤖",
    title: "OpenAI API 키 (GPT Image를 쓸 때)",
    desc: "GPT Image는 중간 플랫폼 없이 본인 OpenAI 키로 직접 만들어요. 사진 없이 첫 인물을 만들 수도, 기준 사진으로 같은 인물을 이어 만들 수도 있어요.",
    href: "https://www.buylife.xyz/guides/1c5c24e2-15d4-49b8-b907-0ac6843dee3a",
    linkLabel: "📖 OpenAI 키 발급 방법",
  },
  {
    icon: "🔁",
    title: "Replicate API 키 (Seedream·Grok을 쓸 때)",
    desc: "Seedream 5.0 Pro는 참고 사진 10장, Grok 2.0은 1장까지 쓸 수 있어요. Grok은 사진을 넣으면 그 사진의 비율로 나와요.",
    href: "https://www.buylife.xyz/guides/78a00b16-eef5-42be-810b-80c513d57ab4",
    linkLabel: "📖 Replicate 키 발급 방법",
  },
  {
    icon: "⚡",
    title: "fal API 키 (MAI·Grok·Seedream·Z-Image를 쓸 때)",
    desc: "fal 키로 MAI 2.7과 Grok 2.0(각각 참고 사진 5장까지), Seedream 5.0 Pro와 Seedream 5.5를 쓸 수 있어요. 테스트용 Z-Image Turbo는 사진 없이 생성하거나 참고 사진 1장으로 편집할 수 있어요.",
    href: "https://www.buylife.xyz/guides/f5f46fea-6eb4-4886-a006-e89c486cc2f8",
    linkLabel: "📖 fal 키 발급 방법",
  },
  {
    icon: "📸",
    title: "인스타그램 연결 (게시할 때만)",
    desc: "「API키등록·플랫폼연동」의 「포스팅 발행 플랫폼」에서 본인 인스타그램을 바로 연결해요(INSTA 포스팅 자동화 이용 권한 필요). 쓰레드·유튜브도 같은 곳에서 연결해요.",
    href: "https://www.buylife.xyz/guides/6cdae259-b9d2-45ae-9c21-e5f498f78956",
    linkLabel: "📖 인스타그램 연동 방법",
  },
  {
    icon: "⏰",
    title: "예약 실행 방식 (예약할 때만)",
    desc: "기본값은 「내 cron-job.org」예요. 본인 키를 한 번 넣으면 1분마다 확인해 올려요. 같은 곳에서 AIMaster 사이트 예약(5분 확인)으로 바꿀 수도 있어요.",
    href: "",
    linkLabel: "",
  },
];

const FAQ = [
  {
    q: "비용은 얼마나 드나요?",
    a: "화보는 고른 모델의 플랫폼(Google·OpenAI·Replicate·fal)에, 캡션·기획은 고른 텍스트·분석 플랫폼에 회원님 본인 키로 요금이 청구됩니다. 운영자 키로 대신 만들지 않아요. 키는 왼쪽 「API키등록·플랫폼연동」에서 등록합니다.",
  },
  {
    q: "만든 화보는 어디에 저장되나요?",
    a: "왼쪽 「작업 갤러리」에 회원님 계정으로 저장돼서 다른 PC·브라우저에서 로그인해도 보여요. 최근 30개까지, 만든 날부터 30일 동안 보관하고 그 뒤에는 자동으로 지워져요(인스타에 올린 화보도 같아요). 오래 두고 쓸 화보는 「화보 다운로드」로 내려받아 두세요.",
  },
  {
    q: "실제 사람 사진을 올려도 되나요?",
    a: "본인 사진이나 사용 허락을 받은 사진만 올려 주세요. 다른 사람의 얼굴로 화보를 만들어 쓰면 초상권 문제가 생길 수 있어요.",
  },
  {
    q: "광고 화보를 그대로 올려도 되나요?",
    a: "AI로 만든 이미지라는 점과 광고·협찬 사실을 게시물에 표시해 주세요. 상품 정보와 할인 내용은 올리기 전에 직접 확인하세요.",
  },
  {
    q: "인스타그램에 게시하려면 무엇이 필요한가요?",
    a: "본인 인스타그램 계정 연결이 필요해요. 결과 아래 「인스타그램에 게시」 칸에 「아직 연결된 계정이 없어요」가 보이면 「API키등록·플랫폼연동」의 초록 박스에서 한 번 연결하세요. 연결이 끝나면 이 칸에 「연결됨 @계정」이 보이고 바로 게시·예약할 수 있어요.",
  },
  {
    q: "예약한 글이 정한 시각에 안 올라가요.",
    a: "「내 cron-job.org」(기본)는 1분 안에, AIMaster 사이트 예약은 5분 안에 올라가요. 일시적인 오류면 10분 뒤 한 번 더 시도해요. 「인스타그램에 게시」 칸의 게시 기록에서 「실패」와 사유를 확인하고, 인스타그램 연결이 만료됐다면 「API키등록·플랫폼연동」에서 다시 연결해 주세요.",
  },
  {
    q: "PC와 휴대폰에서 같이 쓸 수 있나요?",
    a: "같은 계정으로 PC 1곳과 모바일 1곳에서 동시에 쓸 수 있어요. 같은 종류의 기기에서 새로 로그인하면 그 종류의 이전 로그인만 끊겨요.",
  },
];

export function GuideView({ onStart, onGo }: { onStart: () => void; onGo: (target: GuideTarget) => void }) {
  return (
    <main className="flex-1 h-screen overflow-y-auto bg-if-bg">
      <div className="mx-auto max-w-5xl space-y-6 p-6">
        <div className="relative overflow-hidden rounded-2xl border border-if-border bg-if-surface p-6">
          <div className="pointer-events-none absolute -right-16 -top-16 h-48 w-48 rounded-full if-gradient opacity-20 blur-3xl" />
          <div className="relative flex flex-wrap items-center gap-2">
            <span className="if-chip">📖 연동 & 사용 매뉴얼</span>
            <span className="if-chip">👤 캐릭터 일관성</span>
            <span className="if-chip">⏱️ 처음 약 8분</span>
          </div>
          <h1 className="mt-3 text-2xl font-extrabold text-if-text">
            캐릭터 하나로 계속 만드는 <span className="if-gradient-text">AI 인플루언서</span>
          </h1>
          <p className="mt-2 text-sm text-if-muted">본인 Gemini 키만 등록해도 화보를 만들 수 있고(다른 모델은 그 플랫폼의 본인 키), 본인 계정을 연결하면 쓰레드·인스타그램·쇼츠·릴스까지 이어서 올릴 수 있어요.</p>
          <button
            type="button"
            onClick={onStart}
            className="mt-4 inline-flex items-center gap-2 rounded-xl btn-3d btn-3d-rose px-5 py-2.5 text-xs font-bold text-white shadow-lg cursor-pointer"
          >
            📸 에디토리얼 화보 만들러 가기
          </button>
        </div>

        <div className="flex items-start gap-3">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full if-gradient text-2xl">💁‍♀️</div>
          <div className="if-card rounded-tl-none">
            <p className="text-sm leading-relaxed text-if-text">
              안녕하세요, 화보 매니저예요! 인물의 <b>외형</b>을 정하고 <b>하루 일과</b>를 알려 주시면, 인스타그램에 바로 올릴 수 있는{" "}
              <b>화보와 캡션</b>을 함께 만들어 드릴게요. 같은 얼굴로 계속 찍고 싶으면 <b>레퍼런스 사진</b>을 올려 주세요.
            </p>
          </div>
        </div>

        <GuideFlow onGo={onGo} />

        <section className="if-card">
          <h2 className="if-section-title">🧰 시작 전 준비</h2>
          <div className="grid gap-3 md:grid-cols-3">
            {PREP.map((p) => (
              <div key={p.title} className="flex flex-col rounded-xl border border-if-border bg-if-raised p-4">
                <p className="text-sm font-bold text-if-text">
                  {p.icon} {p.title}
                </p>
                <p className="mt-2 flex-1 text-xs leading-relaxed text-if-muted">{p.desc}</p>
                {p.href && (
                  <a href={p.href} target="_blank" rel="noopener noreferrer" className="mt-3 text-xs font-semibold text-pink-400 hover:underline">
                    {p.linkLabel}
                  </a>
                )}
              </div>
            ))}
          </div>
        </section>

        <section className="if-card">
          <h2 className="if-section-title">🧭 화보 만들기 화면 5단계</h2>
          <ol className="grid gap-3 md:grid-cols-5">
            {STEPS.map((s, i) => (
              <li key={s.title} className="relative">
                <div className="flex h-full flex-col rounded-xl border border-if-border bg-if-raised p-4">
                  <span className="flex h-7 w-7 items-center justify-center rounded-full if-gradient text-xs font-bold text-white">{i + 1}</span>
                  <span className="mt-3 text-3xl">{s.icon}</span>
                  <span className="mt-2 text-sm font-bold text-if-text">{s.title}</span>
                  <span className="mt-1 text-xs leading-relaxed text-if-muted">{s.desc}</span>
                </div>
                {i < STEPS.length - 1 && (
                  <span className="absolute -right-2.5 top-1/2 hidden -translate-y-1/2 text-lg text-if-muted md:block">›</span>
                )}
              </li>
            ))}
          </ol>
        </section>

        <section className="if-card">
          <h2 className="if-section-title">🎨 기능 자세히 보기</h2>
          <div className="grid gap-3 md:grid-cols-2">
            {FEATURES.map((f) => (
              <div key={f.title} className="rounded-xl border border-if-border bg-if-raised p-4">
                <p className="text-sm font-bold text-if-text">
                  {f.icon} {f.title}
                </p>
                <ul className="mt-2 list-inside list-disc space-y-1 text-xs leading-relaxed text-if-muted">
                  {f.points.map((p) => (
                    <li key={p}>{p}</li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </section>

        <div className="grid gap-3 md:grid-cols-2">
          <div className="rounded-xl border border-if-success/30 bg-if-success/10 p-4">
            <p className="text-sm font-bold text-if-success">💡 TIP</p>
            <ul className="mt-2 list-inside list-disc space-y-1 text-xs leading-relaxed text-if-text">
              <li>처음엔 외형만 정하고 한 장 만들어 본 뒤 표정·조명을 바꿔 가며 맞추세요.</li>
              <li>같은 인물로 시리즈를 만들려면 마음에 든 화보를 「인물 고정」에 올려 쓰세요.</li>
              <li>캡션이 아쉬우면 이미지를 다시 만들지 말고 캡션만 다시 만드세요.</li>
            </ul>
          </div>
          <div className="rounded-xl border border-if-warn/40 bg-if-warn/10 p-4">
            <p className="text-sm font-bold text-if-warn">⚠️ 꼭 알아 두세요</p>
            <ul className="mt-2 list-inside list-disc space-y-1 text-xs leading-relaxed text-if-text">
              <li>모든 API 키는 회원님 <b>본인 것</b>만 사용해요(운영자 키 대신 사용 없음).</li>
              <li>「이미지 생성」, 캡션 「다시 작성」, 일과 기획을 누를 때마다 본인 키로 요금이 나가요.</li>
              <li>쓰레드·인스타그램·릴스는 본인 계정에 <b>공개</b>로 올라가고, 유튜브는 고른 공개 범위로 올라가요(기본 비공개). 확인 칸에 체크하기 전에 사진과 캡션을 한 번 더 보세요.</li>
              <li>다른 사람의 얼굴·상표는 허락 없이 쓰지 마세요.</li>
            </ul>
          </div>
        </div>

        <section className="if-card">
          <h2 className="if-section-title">❓ 자주 묻는 질문</h2>
          <div className="space-y-2">
            {FAQ.map((f) => (
              <details key={f.q} className="group rounded-xl bg-if-raised p-3">
                <summary className="cursor-pointer list-none text-sm font-semibold text-if-text">
                  <span className="mr-1 text-if-muted group-open:hidden">＋</span>
                  <span className="mr-1 hidden text-if-muted group-open:inline">－</span>
                  {f.q}
                </summary>
                <p className="mt-2 text-xs leading-relaxed text-if-muted">{f.a}</p>
              </details>
            ))}
          </div>
        </section>
      </div>
    </main>
  );
}
