// AIMaster Class — 프로그램 기능 사전
// 운영·저작권: BUYLIFE. features-data.json 을 베이스(v1)로 삼아 이곳에서 계속 업그레이드한다.
// 데이터 구조: cats(분류), problems(문제별 묶음), items(기능 150종).

import raw from "./features-data.json";
import scenesRaw from "./scenes-data.json";

export type FeatureItem = {
  id: string;
  name: string;
  english: string;
  category: string;
  problem: string;
  description: string;
  example: string;
  searchTerms: string[];
  fields: string[];
  more: string[];
  ready: boolean;
};

export type FeatureProblem = {
  key: string;
  title: string;
  ids: string[];
};

export type FeatureData = {
  cats: string[];
  problems: FeatureProblem[];
  items: FeatureItem[];
};

// 적용 전/후 데모 대본(scene). 각 상세 기능이 브라우저 안에서 돌리는 시뮬레이션 정의.
export type FeatureScene = {
  initial: string; // 시작 상태
  action: string; // 사용자가 하는 조작
  before: string; // 적용 전 결과(문제)
  steps: string[]; // 적용 후 프로그램이 처리하는 단계
  after: string; // 적용 후 결과(해결)
  edge: string; // 예외 확인
};

export type FeatureSceneEntry = {
  id: string;
  scene: FeatureScene | null;
  acceptance: string | null;
  basePrompt: string | null;
  relatedIds: string[];
  sample: string[];
};

export type ScenesMap = Record<string, FeatureSceneEntry>;

const data = raw as FeatureData;

export const featureCategories: string[] = data.cats;
export const featureProblems: FeatureProblem[] = data.problems;
export const featureItems: FeatureItem[] = data.items;

export const scenesById = scenesRaw as ScenesMap;

export function getScene(id: string): FeatureScene | null {
  return scenesById[id]?.scene ?? null;
}

export const AIMASTER_CLASS = {
  slug: "aimaster-class",
  title: "바이브코딩 프로그램 프롬프트",
  // 왼쪽 메뉴에서 두 줄로 보여 줄 제목(2026-12-17 주인님 지시: 「바이브코딩 / 프로그램 프롬프트 로 바꿔」)
  titleLines: ["바이브코딩", "프로그램 프롬프트"],
  brand: "AIMaster AI Class",
  owner: "BUYLIFE",
  href: "/references/aimaster-class",
  tagline: "필요한 프로그램 기능을 실행해보고 원하는 것을 골라 명령 프롬프트를 복사해가세요.",
  description:
    "일상어로 기능을 찾고, 적용 전과 후를 비교한 뒤, 내 프로그램에 맞는 프롬프트를 복사하는 150종 바이브코딩 프로그램 프롬프트 사전입니다. 회원 로그인 후 사용.",
} as const;

export function getFeatureById(id: string): FeatureItem | undefined {
  return featureItems.find((item) => item.id === id);
}
