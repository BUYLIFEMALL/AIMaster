import type { Metadata } from "next";
import { LoginForm } from "@/components/LoginForm";
import { signInAction } from "@/lib/actions/auth";
import { APP_NAME, APP_VERSION } from "@/lib/version";

export const metadata: Metadata = { robots: { index: false, follow: false } };

const MAIN_SITE_URL = process.env.NEXT_PUBLIC_MAIN_SITE_URL ?? "https://www.buylife.xyz";

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ redirect?: string }> }) {
  const { redirect } = await searchParams;
  // 돌아갈 곳은 signInAction이 내부 경로인지 다시 확인한다.
  const action = async (state: { error?: string }, form: FormData) => {
    "use server";
    form.set("redirect", redirect ?? "");
    return signInAction(state, form);
  };
  return (
    <main className="relative flex min-h-screen items-center justify-center overflow-hidden bg-[var(--bg)] px-4 py-10 text-[var(--ink)]">
      {/* 2안 GPU Forge Dark HUD 미세 격자 + 시안/라임 글로우 */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 opacity-45"
        style={{
          backgroundImage:
            "radial-gradient(circle at 50% 0%, rgba(34,211,238,0.22), transparent 55%), linear-gradient(rgba(255,255,255,0.03) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.03) 1px, transparent 1px)",
          backgroundSize: "100% 100%, 28px 28px, 28px 28px",
        }}
      />

      <div className="relative z-10 w-full max-w-[420px]">
        {/* 1. 상단 브랜딩 헤더 */}
        <div className="mb-6 text-center">
          <div className="mx-auto mb-3.5 flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-tr from-[#0891b2] via-[#22d3ee] to-[#a3e635] text-2xl shadow-lg shadow-cyan-500/25 ring-4 ring-[#22d3ee]/15">
            <span aria-hidden="true">🎨</span>
          </div>
          <div className="flex items-center justify-center gap-2">
            <h1 className="text-xl font-extrabold tracking-tight text-[var(--ink)]">{APP_NAME}</h1>
            <span className="rounded-full border border-[var(--accent)]/35 bg-[var(--accent)]/15 px-2 py-0.5 text-[11px] font-bold text-[var(--accent)]">
              {APP_VERSION}
            </span>
          </div>
          <p className="mt-1.5 text-xs text-[var(--muted)]">
            내 PC 로컬 엔진 연동 · AIMaster 통합 계정 로그인
          </p>
        </div>

        {/* 2. 다크 스튜디오 인증 카드 */}
        <div className="rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-6 shadow-2xl shadow-black/40 sm:p-7">
          <LoginForm action={action} mainSiteUrl={MAIN_SITE_URL} />
        </div>
      </div>
    </main>
  );
}
