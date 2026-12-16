import type { Metadata } from "next";

import { AIMASTER_CLASS, featureCategories, featureItems, featureProblems, scenesById } from "@/lib/references/aimaster-class";
import FeatureDictionary from "./dictionary";

export const metadata: Metadata = {
  title: `${AIMASTER_CLASS.title} — ${AIMASTER_CLASS.brand} | AIMaster`,
  description: AIMASTER_CLASS.description,
  openGraph: {
    title: `${AIMASTER_CLASS.title} | ${AIMASTER_CLASS.brand}`,
    description: AIMASTER_CLASS.description,
    type: "website",
  },
};

export default function AiMasterClassPage() {
  return (
    <FeatureDictionary
      items={featureItems}
      categories={featureCategories}
      problems={featureProblems}
      scenes={scenesById}
    />
  );
}
