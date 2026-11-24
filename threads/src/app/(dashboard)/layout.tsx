import { requireProgramAccess } from "@/lib/access";
import { Sidebar } from "@/components/layout/Sidebar";

export const dynamic = "force-dynamic";
export const fetchCache = "force-no-store";

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  const user = await requireProgramAccess();

  return (
    <div className="flex min-h-screen flex-col md:flex-row bg-[#f1f5f9] text-slate-900">
      <Sidebar userEmail={user.email ?? ""} />
      <main className="threads-light-canvas flex-1 p-4 md:p-8 min-w-0 max-w-7xl">{children}</main>
    </div>
  );
}
