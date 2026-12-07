import type { Metadata } from "next";
import { defaultReferenceLayout } from "@/lib/references/catalog";
import { DEMO_BUTTON_TIMEOUT_MS, canShowDemoButtons, type DemoButtons } from "@/lib/references/demoButton";
import { readReferenceSettings } from "@/lib/references/settings";
import { createClient } from "@/lib/supabase/server";
import ReferenceCatalog from "./reference-catalog";

export const metadata: Metadata = {
  title: "레퍼런스 사이트",
  description: "BUYLIFE가 제작한 공개 사이트의 기능과 실제 화면을 확인해 보세요.",
  openGraph: {
    title: "레퍼런스 사이트 | AI Master",
    description: "BUYLIFE가 제작한 공개 사이트의 기능과 실제 화면을 확인해 보세요.",
    type: "website",
  },
};

export const dynamic = "force-dynamic";
export const fetchCache = "force-no-store";

// 체험 버튼은 체험 프로그램(신화AI·드림AI·에드워드) 사용 권한이 있는 회원에게만 보인다(공용 판정, 프로그램마다).
// 공개 화면이므로 이 조회는 공통 마감 3초 안에서만 — 지연·실패하면 버튼만 숨기고 카드는 그대로 그린다.
async function demoButtons(): Promise<DemoButtons> {
  try {
    const supabase = await createClient({ requestTimeoutMs: DEMO_BUTTON_TIMEOUT_MS });
    return await canShowDemoButtons(supabase);
  } catch {
    return { shinhwa: false, dream: false, edward: false };
  }
}

export default async function ReferencesPage() {
  const [settings, demo] = await Promise.all([
    readReferenceSettings().catch(() => null),
    demoButtons(),
  ]);
  return <ReferenceCatalog canOpenDemo={demo.shinhwa} canOpenDreamDemo={demo.dream} canOpenEdwardDemo={demo.edward} layout={settings?.layout ?? defaultReferenceLayout} />;
}
