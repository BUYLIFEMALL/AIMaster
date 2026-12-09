import { IS_STANDALONE } from "@/lib/deployment";
import type { SettingsManualItem } from "@/components/settings/SettingsManualShell";

export const INSTAGRAM_GUIDE_ID = "6cdae259-b9d2-45ae-9c21-e5f498f78956";

const MAIN_GUIDE_BASE_URL = `${(process.env.NEXT_PUBLIC_MAIN_SITE_URL ?? "https://www.buylife.xyz").replace(/\/$/, "")}/guides/`;

export interface PlatformGuideEntry {
  guideId: string;
  shortLabel: string;
  label: string;
  summary?: string;
  steps?: string[];
  tip?: string;
  consoleUrl?: string;
  consoleLabel?: string;
}

export const GUIDE_LINKS: PlatformGuideEntry[] = [
  {
    guideId: INSTAGRAM_GUIDE_ID,
    shortLabel: "인스타 연동",
    label: "인스타그램 계정 연동하기 (자동포스팅)",
    consoleUrl: "https://developers.facebook.com/apps",
    consoleLabel: "Meta 개발자 센터",
  },
  {
    guideId: "1c5c24e2-15d4-49b8-b907-0ac6843dee3a",
    shortLabel: "OpenAI",
    label: "OpenAI API 키 발급받기",
    summary: "게시글 캡션·해시태그 생성에 사용하는 OpenAI 본인 API 키를 발급합니다.",
    consoleUrl: "https://platform.openai.com/api-keys",
    consoleLabel: "OpenAI 콘솔",
    steps: [
      "platform.openai.com에 로그인한 뒤 좌측 메뉴에서 API keys로 이동합니다.",
      "「Create new secret key」를 눌러 이름을 적고 키를 생성합니다.",
      "생성 직후 한 번만 표시되는 sk-... 키를 복사해 설정의 OpenAI 칸에 저장합니다.",
    ],
    tip: "ChatGPT 플러스 구독과 별도로 API 사용 크레딧(Billing)이 충전되어 있어야 호출됩니다.",
  },
  {
    guideId: "d03f65c2-efbb-421f-a041-a075562e3b7a",
    shortLabel: "Claude",
    label: "Anthropic Claude API 키 발급받기",
    summary: "자연스러운 한국어 캡션·카드뉴스 문구 생성에 사용하는 Claude API 키를 발급합니다.",
    consoleUrl: "https://console.anthropic.com/settings/keys",
    consoleLabel: "Anthropic 콘솔",
    steps: [
      "console.anthropic.com에 로그인한 뒤 Settings › API Keys로 이동합니다.",
      "「Create Key」 버튼을 눌러 새 키를 생성하고 sk-ant-... 값을 복사합니다.",
      "설정의 Anthropic Claude 칸에 붙여넣고 저장합니다.",
    ],
    tip: "OpenAI와 Claude 둘 중 1개만 등록해도 캡션 생성이 동작합니다.",
  },
  {
    guideId: "f442cd37-f1e0-42a7-a3de-f9a9acf47cc4",
    shortLabel: "Gemini",
    label: "Google Gemini API 키 발급받기",
    summary: "피드·카드뉴스 고화질 AI 이미지(나노바나나) 생성에 필요한 Gemini API 키를 발급합니다.",
    consoleUrl: "https://aistudio.google.com/app/apikey",
    consoleLabel: "Google AI Studio",
    steps: [
      "aistudio.google.com에 Google 계정으로 로그인합니다.",
      "좌측 「Get API key」 › 「Create API key」를 눌러 키를 생성합니다.",
      "발급된 AIza... 키를 복사해 설정의 Google Gemini 칸에 저장합니다.",
    ],
    tip: "이미지 생성 모델은 Google Cloud 결제 계정 연결 시 안정적으로 호출됩니다.",
  },
  {
    guideId: "1df95d8b-6a27-4de0-b1d9-8bbc218534ad",
    shortLabel: "Perplexity",
    label: "Perplexity API 키 발급받기",
    summary: "실시간 트렌드 기반 게시글 주제 수집에 사용하는 Perplexity API 키를 발급합니다.",
    consoleUrl: "https://www.perplexity.ai/settings/api",
    consoleLabel: "Perplexity API",
    steps: [
      "perplexity.ai 로그인 후 Settings › API 메뉴로 이동합니다.",
      "API 크레딧(결제 수단)을 등록한 뒤 「Generate」 버튼으로 키를 만듭니다.",
      "pplx-... 키를 복사해 설정의 Perplexity 칸에 저장합니다.",
    ],
    tip: "키 저장 후 바로 아래 검색 방식에서 기본(Agent API) · Search API · 선택 모델을 고를 수 있습니다.",
  },
  {
    guideId: "c315c6d7-4187-446a-86da-5c37d4274d54",
    shortLabel: "Pixabay",
    label: "Pixabay 무료 사진 키 발급받기",
    summary: "AI 이미지 비용 없이 카드뉴스 배경으로 쓸 무료 사진 검색 키를 발급합니다.",
    consoleUrl: "https://pixabay.com/api/docs/",
    consoleLabel: "Pixabay API 문서",
    steps: [
      "pixabay.com에 무료 회원 가입 후 로그인합니다.",
      "pixabay.com/api/docs/ 문서 중간의 Parameters › key 항목에 표시된 본인 키를 복사합니다.",
      "설정의 Pixabay 칸에 붙여넣고 저장합니다.",
    ],
    tip: "다른 AIMaster 프로그램에서 이미 저장했다면 자동으로 「등록됨」으로 표시됩니다.",
  },
  /* 2026-12-06 주인님 지시: Pexels가 API 신규 발급을 중지해 설정 화면·매뉴얼에서 숨김(기존 등록 키는 사진 검색에서 그대로 사용)
  {
    guideId: "ff6c331e-74a8-4b00-99c9-3b91f44f41f7",
    shortLabel: "Pexels",
    label: "Pexels 무료 사진 키 발급받기",
    summary: "고화질 무료 스톡 사진을 카드뉴스 배경으로 불러오는 Pexels 키를 발급합니다.",
    consoleUrl: "https://www.pexels.com/api/",
    consoleLabel: "Pexels API",
    steps: [
      "pexels.com에 무료 가입 후 pexels.com/api/ 에서 API 사용을 신청합니다.",
      "승인 후 Your API Key 화면에 표시된 키를 복사합니다.",
      "설정의 Pexels 칸에 붙여넣고 저장합니다.",
    ],
    tip: "다른 AIMaster 프로그램에서 이미 저장했다면 자동으로 「등록됨」으로 표시됩니다.",
  },  */

];

export function getSettingsManualItems(): SettingsManualItem[] {
  return GUIDE_LINKS.map((g) => ({
    id: g.guideId,
    shortLabel: g.shortLabel,
    title: g.label,
    summary: g.summary,
    steps: g.steps,
    tip: g.tip,
    consoleUrl: g.consoleUrl,
    consoleLabel: g.consoleLabel,
    fullGuideUrl: IS_STANDALONE ? undefined : `${MAIN_GUIDE_BASE_URL}${g.guideId}`,
  }));
}
