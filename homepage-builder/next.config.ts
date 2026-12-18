import type { NextConfig } from "next";
import path from "node:path";
const config: NextConfig = {
  turbopack: { root: path.resolve(__dirname) },
  async headers() {
    return [
      { source: "/:path*", headers: [
        { key: "X-Content-Type-Options", value: "nosniff" },
        { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
      ] },
      // 미리보기는 격리(출처 null)로 열리므로 공용 꾸밈 파일·편집기 파일·자산의 글꼴을 읽을 수 있게 연다(공개 파일).
      { source: "/kit/:path*", headers: [{ key: "Access-Control-Allow-Origin", value: "*" }] },
      { source: "/editor/:path*", headers: [{ key: "Access-Control-Allow-Origin", value: "*" }] },
      { source: "/local-assets/:path*", headers: [{ key: "Access-Control-Allow-Origin", value: "*" }] },
    ];
  },
};
export default config;
