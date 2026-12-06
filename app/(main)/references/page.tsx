import type { Metadata } from "next";
import { defaultReferenceLayout } from "@/lib/references/catalog";
import { readReferenceSettings } from "@/lib/references/settings";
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

export default async function ReferencesPage() {
  const settings = await readReferenceSettings().catch(() => null);
  return <ReferenceCatalog layout={settings?.layout ?? defaultReferenceLayout} />;
}
