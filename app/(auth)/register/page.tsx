import { Suspense } from "react";
import { cookies } from "next/headers";
import RegisterForm from "./RegisterForm";
import { normalizeReferralCode } from "@/lib/affiliate/referralCode";

export const metadata = { title: "회원가입" };

export default async function RegisterPage() {
  // affiliate_ref 쿠키는 httpOnly라 브라우저 코드가 읽지 못하므로 서버에서 읽어 넘긴다.
  const cookieRef = normalizeReferralCode((await cookies()).get("affiliate_ref")?.value);
  return (
    <Suspense>
      <RegisterForm cookieRef={cookieRef} />
    </Suspense>
  );
}
