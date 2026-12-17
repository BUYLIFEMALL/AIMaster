import type { Config } from "tailwindcss";

// 프로그램 기능 사전 — 밝은 2단(AGY 1안, UI사전 통일) 색 토큰.
// 체험·맞춤 명령·AI 질문 컴포넌트는 메인 사이트(어두운 화면)에서 옮겨 온 색 이름을 그대로 쓴다.
// 그 이름들을 여기서 밝은 화면용 값으로 연결해, 컴포넌트를 고치지 않고 밝은 톤으로 맞춘다.
//   white → 기본 글자(#0f172a)  · white/10 같은 반투명은 옅은 회색 선·바탕이 된다
//   gray  → 밝기를 뒤집은 slate  · gold → 코발트 블루  · dark/surface → 흰색 계열
//   emerald·red·amber·yellow·indigo → 흰 바탕에서 읽히는 진한 쪽으로
// 새로 쓰는 본체 화면(components/feature-dict/dictionary.tsx)은 이 연결과 무관하게 #색값을 직접 쓴다.
const config: Config = {
  content: ["./app/**/*.{ts,tsx}", "./components/**/*.{ts,tsx}", "./lib/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        white: "#0f172a",
        black: "#ffffff",
        gray: {
          50: "#0f172a",
          100: "#1e293b",
          200: "#334155",
          300: "#475569",
          400: "#64748b",
          500: "#94a3b8",
          600: "#cbd5e1",
          700: "#e2e8f0",
          800: "#f1f5f9",
          900: "#f8fafc",
        },
        gold: { DEFAULT: "#2563eb", light: "#1d4ed8", dark: "#1e40af" },
        dark: { DEFAULT: "#f8fafc", 50: "#f1f5f9", 100: "#e2e8f0", 200: "#cbd5e1" },
        surface: { DEFAULT: "#ffffff" },
        subtext: { DEFAULT: "#64748b" },
        emerald: { 200: "#065f46", 300: "#047857", 400: "#059669", 500: "#10b981" },
        red: { 200: "#991b1b", 300: "#dc2626", 400: "#b91c1c", 500: "#ef4444" },
        amber: { 100: "#78350f", 300: "#b45309", 400: "#d97706", 500: "#f59e0b" },
        yellow: { 400: "#ca8a04", 500: "#a16207" },
        indigo: { 300: "#4338ca" },
      },
    },
  },
  plugins: [],
};
export default config;
