"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Menu, X, ChevronDown, User, LogOut, LayoutDashboard, Settings } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import GoldButton from "@/components/ui/GoldButton";
import type { Profile } from "@/types/database.types";
import { ADMIN_NAV_ITEMS } from "@/components/layout/adminNavItems";

const NAV_LINKS = [
  { href: "/programs", label: "프로그램" },
  { href: "/class", label: "AI Class" },
  { href: "/references", label: "레퍼런스" },
  { href: "/pass", label: "이용권" },
  { href: "/revenue-share", label: "수익공유" },
  { href: "/custom", label: "제작상담" },
  { href: "/guides", label: "API키생성|플랫폼연동" },
  { href: "/support/notice", label: "공지사항" },
  { href: "/support", label: "고객지원" },
];

export default function Header() {
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [isProfileOpen, setIsProfileOpen] = useState(false);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [scrolled, setScrolled] = useState(false);
  const pathname = usePathname();
  const router = useRouter();
  const supabase = createClient();

  // "/support"와 "/support/notice"처럼 경로가 겹치는 링크가 동시에 활성 표시되지 않도록,
  // 가장 구체적인(긴) href 하나만 활성으로 계산한다 (AdminSidebar와 동일한 패턴).
  const activeHref = NAV_LINKS.filter((link) => pathname.startsWith(link.href)).sort(
    (a, b) => b.href.length - a.href.length
  )[0]?.href;

  useEffect(() => {
    const handleScroll = () => setScrolled(window.scrollY > 20);
    window.addEventListener("scroll", handleScroll);
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  useEffect(() => {
    const getProfile = async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (user) {
        const { data } = await supabase
          .from("profiles")
          .select("*, grade:member_grades(*)")
          .eq("id", user.id)
          .single();
        if (data) setProfile(data);
      }
    };
    getProfile();

    const { data: { subscription } } = supabase.auth.onAuthStateChange(() => {
      getProfile();
    });
    return () => subscription.unsubscribe();
  }, []);

  const handleLogout = async () => {
    await fetch("/api/session/logout", { method: "POST" }).catch(() => {});
    await supabase.auth.signOut({ scope: "local" });
    setProfile(null);
    router.push("/");
    router.refresh();
  };

  return (
    <header
      className={`fixed top-0 left-0 right-0 z-40 transition-all duration-300 ${
        scrolled
          ? "bg-surface/90 backdrop-blur-md border-b border-white/10"
          : "bg-transparent"
      }`}
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-16">
          {/* Logo */}
          <a href="https://www.buylife.xyz" aria-label="AI Master 메인 사이트" className="flex items-center flex-shrink-0">
            <div className="px-3 py-1.5 rounded-lg bg-gradient-to-br from-gold to-gold-light">
              <span className="text-black font-bold text-xl">AI Master</span>
            </div>
          </a>

          {/* Desktop Nav */}
          <nav className="hidden md:flex items-center gap-1">
            {NAV_LINKS.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                className={`px-3 py-2 rounded-lg text-sm font-medium whitespace-nowrap transition-colors ${
                  link.href === activeHref
                    ? "text-gold bg-gold/10"
                    : "text-subtext hover:text-white hover:bg-white/5"
                }`}
              >
                {link.label}
              </Link>
            ))}
          </nav>

          {/* Right: Auth */}
          <div className="hidden md:flex items-center gap-3">
            {profile ? (
              <div className="relative">
                <button
                  onClick={() => setIsProfileOpen(!isProfileOpen)}
                  className="flex items-center gap-2 px-3 py-2 rounded-xl hover:bg-white/5 transition-colors"
                >
                  <div className="w-8 h-8 rounded-full bg-gradient-to-br from-gold to-gold-light flex items-center justify-center">
                    <span className="text-black font-bold text-xs">
                      {profile.name?.[0] ?? profile.email[0].toUpperCase()}
                    </span>
                  </div>
                  <span className="text-sm text-white">{profile.name ?? profile.email.split("@")[0]}</span>
                  {profile.is_admin && (
                    <span className="px-1.5 py-0.5 rounded-md text-[10px] font-bold bg-gold/15 text-gold border border-gold/30">관리자</span>
                  )}
                  <ChevronDown size={14} className="text-subtext" />
                </button>

                {isProfileOpen && (
                  <div className={`absolute right-0 top-full mt-2 ${profile.is_admin ? "w-64 max-h-[80vh] overflow-y-auto" : "w-48"} bg-surface border border-white/10 rounded-xl py-1 shadow-xl`}>
                    <Link
                      href="/dashboard"
                      className="flex items-center gap-2 px-4 py-2.5 text-sm text-subtext hover:text-white hover:bg-white/5 transition-colors"
                      onClick={() => setIsProfileOpen(false)}
                    >
                      <LayoutDashboard size={15} />
                      대시보드
                    </Link>
                    <Link
                      href="/affiliate"
                      className="flex items-center gap-2 px-4 py-2.5 text-sm text-subtext hover:text-white hover:bg-white/5 transition-colors"
                      onClick={() => setIsProfileOpen(false)}
                    >
                      <User size={15} />
                      어필리에이트
                    </Link>
                    {profile.is_admin && (
                      <Link
                        href="/admin"
                        className="flex items-center gap-2 px-4 py-2.5 text-sm text-gold hover:bg-gold/10 transition-colors"
                        onClick={() => setIsProfileOpen(false)}
                      >
                        <Settings size={15} />
                        관리자 패널
                      </Link>
                    )}
                    {profile.is_admin && (
                      <div className="pb-1" aria-label="관리자 패널 바로가기">
                        {ADMIN_NAV_ITEMS.filter((item) => item.href !== "/admin").map((item) => (
                          <Link
                            key={item.href}
                            href={item.href}
                            className="flex items-center gap-2 pl-8 pr-4 py-2 text-[13px] text-subtext hover:text-gold hover:bg-gold/10 transition-colors"
                            onClick={() => setIsProfileOpen(false)}
                          >
                            <item.icon size={13} />
                            {item.label}
                          </Link>
                        ))}
                      </div>
                    )}
                    <hr className="my-1 border-white/10" />
                    <button
                      onClick={handleLogout}
                      className="w-full flex items-center gap-2 px-4 py-2.5 text-sm text-subtext hover:text-red-400 hover:bg-red-500/5 transition-colors"
                    >
                      <LogOut size={15} />
                      로그아웃
                    </button>
                  </div>
                )}
              </div>
            ) : (
              <>
                <Link href="/login">
                  <GoldButton variant="ghost" size="sm">로그인</GoldButton>
                </Link>
                <Link href="/register">
                  <GoldButton size="sm">무료 시작</GoldButton>
                </Link>
              </>
            )}
          </div>

          {/* Mobile: Hamburger */}
          <button
            className="md:hidden p-2 text-subtext hover:text-white"
            onClick={() => setIsMenuOpen(!isMenuOpen)}
          >
            {isMenuOpen ? <X size={22} /> : <Menu size={22} />}
          </button>
        </div>
      </div>

      {/* Mobile Menu — 전체 화면을 덮는 블러 오버레이로 뒤쪽 요소 뚫림 현상 차단 */}
      {isMenuOpen && (
        <div className="md:hidden fixed inset-x-0 top-16 bottom-0 z-50 bg-[#0a0a0f]/98 backdrop-blur-2xl border-t border-white/10 overflow-y-auto">
          <div className="px-5 py-6 space-y-2 min-h-full flex flex-col justify-between">
            <div className="space-y-1">
              {NAV_LINKS.map((link) => (
                <Link
                  key={link.href}
                  href={link.href}
                  className={`flex items-center justify-between px-4 py-3.5 rounded-xl text-base font-medium transition-all ${
                    link.href === activeHref
                      ? "text-gold bg-gold/10 font-bold border border-gold/20"
                      : "text-subtext hover:text-white hover:bg-white/5"
                  }`}
                  onClick={() => setIsMenuOpen(false)}
                >
                  <span>{link.label}</span>
                  {link.href === activeHref && (
                    <span className="w-1.5 h-1.5 rounded-full bg-gold" />
                  )}
                </Link>
              ))}
            </div>

            <div className="pt-6 border-t border-white/10 flex flex-col gap-3 mt-4">
              {profile ? (
                <>
                  <Link href="/dashboard" onClick={() => setIsMenuOpen(false)}>
                    <GoldButton variant="outline" fullWidth size="lg">
                      <LayoutDashboard size={16} /> 대시보드 바로가기
                    </GoldButton>
                  </Link>
                  <GoldButton variant="ghost" fullWidth onClick={handleLogout} className="text-red-400 hover:text-red-300">
                    <LogOut size={16} /> 로그아웃
                  </GoldButton>
                </>
              ) : (
                <>
                  <Link href="/register" onClick={() => setIsMenuOpen(false)}>
                    <GoldButton fullWidth size="lg">무료로 시작하기</GoldButton>
                  </Link>
                  <Link href="/login" onClick={() => setIsMenuOpen(false)}>
                    <GoldButton variant="outline" fullWidth size="lg">로그인</GoldButton>
                  </Link>
                </>
              )}
            </div>
          </div>
        </div>
      )}
    </header>
  );
}
