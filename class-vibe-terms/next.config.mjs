/** @type {import('next').NextConfig} */
const nextConfig = {
  experimental: { outputFileTracingIncludes: { "/": ["./content/**"], "/dict.b3a2fd4a.js": ["./content/**"] } },
  async headers() {
    return [{ source: "/:path*", headers: [{ key: "X-Robots-Tag", value: "noai, noimageai" }] }];
  },
};

export default nextConfig;
