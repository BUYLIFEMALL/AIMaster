import { redirect } from "next/navigation";

// 옛 「시작하기」 주소 — 엔진 데스크톱의 이미지 탭·북마크가 여는 주소라 지우지 않고 「내 PC 엔진」으로 보낸다(2026-11-24).
// 로그인·사용 권한은 /engine 페이지가 그대로 확인한다.
export default function Page() {
  redirect("/engine");
}
