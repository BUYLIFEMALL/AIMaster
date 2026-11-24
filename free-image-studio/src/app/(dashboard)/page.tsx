import { redirect } from "next/navigation";

// 첫 화면은 내 PC 엔진이다(엔진 연결 상태를 먼저 본다 — 2026-11-24 시작하기 메뉴를 합침).
export default function HomePage() {
  redirect("/engine");
}
