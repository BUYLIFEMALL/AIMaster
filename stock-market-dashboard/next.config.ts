import type { NextConfig } from "next";
// package.json이 "type": "module"(기존 .mjs 계산·시험)이라 __dirname 대신 실행 폴더를 쓴다. next는 이 폴더에서 실행한다.
const config: NextConfig = {
  turbopack: { root: process.cwd() },
  async headers() {
    return [
      { source: "/:path*", headers: [
        { key: "X-Content-Type-Options", value: "nosniff" },
        { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
      ] },
    ];
  },
};
export default config;
