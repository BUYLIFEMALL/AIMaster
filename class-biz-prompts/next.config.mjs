/** @type {import('next').NextConfig} */
const nextConfig = {
  experimental: { outputFileTracingIncludes: { "/": ["./content/**"], "/booking": ["./content/**"], "/ledger": ["./content/**"] } },
  async headers() {
    return [{ source: "/:path*", headers: [{ key: "X-Robots-Tag", value: "noai, noimageai" }] }];
  },
};

export default nextConfig;
