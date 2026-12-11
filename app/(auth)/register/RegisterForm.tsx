"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Eye, EyeOff, UserPlus } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { AuthButton, AuthShell } from "../_components/AuthShell";
import { formatPhoneNumber } from "@/lib/utils/format";
import { isValidPhone } from "@/lib/utils/phone";
import { resolveReferralCode } from "@/lib/affiliate/referralCode";

export default function RegisterPage({ cookieRef = null }: { cookieRef?: string | null }) {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [showPw, setShowPw] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const router = useRouter();
  const searchParams = useSearchParams();
  const refCode = resolveReferralCode(searchParams.get("ref"), cookieRef);
  const supabase = createClient();

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setLoading(true);

    if (!name.trim()) {
      setError("이름을 입력해주세요.");
      setLoading(false);
      return;
    }
    if (!isValidPhone(phone)) {
      setError("핸드폰 번호를 정확히 입력해주세요. (예: 010-1234-5678)");
      setLoading(false);
      return;
    }

    if (password.length < 8) {
      setError("비밀번호는 8자 이상이어야 합니다.");
      setLoading(false);
      return;
    }

    const { data, error: signUpError } = await supabase.auth.signUp({
      email,
      password,
      // 추천 코드는 가입 트리거(handle_new_user)가 검증해 profiles.referred_by에 넣는다.
      options: { data: { name, phone: formatPhoneNumber(phone), ...(refCode ? { ref: refCode } : {}) } },
    });

    if (signUpError) {
      if (signUpError.message.includes("already registered") || signUpError.message.includes("already been registered")) {
        setError("이미 가입된 이메일입니다.");
      } else if (signUpError.message.includes("Database error")) {
        setError("이름과 핸드폰 번호를 정확히 입력해야 가입할 수 있습니다.");
      } else {
        setError(`오류: ${signUpError.message}`);
      }
      setLoading(false);
      return;
    }

    // 이메일 인증이 필요한 경우 (세션 없음)
    if (!data.session && data.user) {
      setError("가입 확인 이메일을 발송했습니다. 이메일을 확인해 주세요. (Supabase에서 이메일 인증을 끄면 바로 로그인됩니다)");
      setLoading(false);
      return;
    }

    // 회원 정보(profiles)는 가입 트리거가 만든다. 폼에서 다시 넣지 않는다.

    // 세션 생성 (동시 접속 제한)
    try {
      await fetch("/api/session/create", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ device_info: navigator.userAgent }),
      });
    } catch {
      // 세션 생성 실패해도 가입 진행
    }

    // 환영 이메일 발송 (비동기, 실패해도 가입 진행에 영향 없음)
    fetch("/api/email/welcome", { method: "POST" }).catch(() => {});

    router.push("/");
    router.refresh();
    setLoading(false);
  };

  return (
    <AuthShell subtitle="무료로 시작하세요" tab="register" extra={<>
          {refCode && (
            <div className="mt-3 inline-flex items-center gap-1 text-xs text-gold bg-gold/10 px-3 py-1 rounded-full border border-gold/20">
              추천 코드: {refCode}
            </div>
          )}
        </>}>
          <form onSubmit={handleRegister} className="space-y-5">
            <div>
              <label className="mb-1.5 block text-xs font-bold text-slate-300">이름 <span className="text-red-400">*</span></label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="auth-input w-full"
                placeholder="홍길동"
                required
                autoFocus
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-bold text-slate-300">이메일</label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="auth-input w-full"
                placeholder="your@email.com"
                required
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-bold text-slate-300">핸드폰</label>
              <input
                type="tel"
                inputMode="tel"
                value={phone}
                onChange={(e) => setPhone(formatPhoneNumber(e.target.value))}
                className="auth-input w-full"
                placeholder="010-1234-5678"
                required
              />
              <p className="text-xs text-subtext mt-1">핸드폰 번호를 등록해야 프로그램을 이용할 수 있습니다.</p>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-bold text-slate-300">비밀번호</label>
              <div className="relative">
                <input
                  type={showPw ? "text" : "password"}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="auth-input w-full pr-10"
                  placeholder="8자 이상"
                  required
                />
                <button
                  type="button"
                  onClick={() => setShowPw(!showPw)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-subtext hover:text-white"
                >
                  {showPw ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
            </div>

            {error && (
              <p className="text-red-400 text-sm bg-red-500/10 border border-red-500/20 rounded-lg px-4 py-3">
                {error}
              </p>
            )}

            <AuthButton type="submit" fullWidth size="lg" disabled={loading}>
              {loading ? "가입 중..." : (
                <>
                  <UserPlus size={18} />
                  무료 회원가입
                </>
              )}
            </AuthButton>
          </form>

          <p className="text-center text-subtext text-sm mt-6">
            이미 계정이 있으신가요?{" "}
            <Link href="/login" className="text-gold hover:underline font-medium">
              로그인
            </Link>
          </p>
    </AuthShell>
  );
}
