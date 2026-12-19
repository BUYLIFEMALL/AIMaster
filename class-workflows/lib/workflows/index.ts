// 바이브코딩 업무 자동화 프롬프트 — 운영·저작권 BUYLIFE.
// AIMaster AI Class 바이브코딩 업무 자동화 프롬프트. 화면 본문은 검수된 정적 조각(fragments/*.html)으로,
// 동작 자바스크립트·데이터는 public/wf/ 로 그대로 이식했다. 서버 기능 2개(AI 추천·문의)만 AIMaster 방식으로 재구현한다.
import fs from "fs";
import path from "path";
import catalog from "../../public/wf/catalog.json";
import { boardLayout } from "./board";

export const WORKFLOWS_META = {
  title: "바이브코딩 업무 자동화 프롬프트",
  brand: "AI Class",
  description: "반복 업무를 적으면 맞는 사례와 자동화 순서를 추천해 주는 사전입니다. 업무 100가지를 분야·문제·자동화 원리로 정리하고, 사례마다 흐름·AI 프롬프트·동작 체험을 제공합니다.",
} as const;

export type WorkflowCatalog = {
  cats: string[];
  problems: { key: string; title: string; short: string; ids: string[] }[];
  patterns: { key: string; name: string; en: string; desc: string; n: number }[];
  items: {
    id: string;
    title: string;
    aka: string;
    category: string;
    en: string;
    kw: string[];
    problem: string;
    flow: string;
    patternNames: string[];
    categoryNo: number;
    tags: string[];
    usesAI: boolean;
    ready: boolean;
  }[];
};

export const WF = catalog as WorkflowCatalog;

/** 알려진 사례 번호(W-001 … W-100) 대문자. */
export const KNOWN_CASE_IDS: string[] = WF.items.map((i) => i.id.toUpperCase());

const FRAG_DIR = path.join(process.cwd(), "lib", "workflows", "fragments");

type FragmentMeta = { page: string; ai: string; inqmode: string; assets: string };

/** fragments/_index.json — 조각별 body data-* 값(page/ai/inqmode/assets). */
export function fragmentIndex(): Record<string, FragmentMeta> {
  return JSON.parse(fs.readFileSync(path.join(FRAG_DIR, "_index.json"), "utf8"));
}

/** 조각 본문 HTML. key 는 "list" 또는 "w-001" 형식. 없으면 null. */
export function readFragment(key: string): string | null {
  const safe = /^(list|w-\d{3})$/;
  if (!safe.test(key)) return null;
  const file = path.join(FRAG_DIR, key + ".html");
  if (!fs.existsSync(file)) return null;
  const html = fs.readFileSync(file, "utf8");
  return key === "list" ? html : boardLayout(html);
}
