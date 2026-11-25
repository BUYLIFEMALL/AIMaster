import { CandidatesScreen } from "@/components/candidates/CandidatesScreen";
import { requireUser } from "@/lib/auth";

export default async function CandidatesPage() {
  const user = await requireUser();
  // Existing candidate actions revalidate this page after mutations.
  return <CandidatesScreen userId={user.id} revision={crypto.randomUUID()} />;
}
