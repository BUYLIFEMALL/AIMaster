/** @type {import('next').NextConfig} */
const nextConfig = {
  experimental: { outputFileTracingIncludes: { "/": ["./content/**"], "/follow": ["./content/**"], "/guide": ["./content/**"] } },
  async headers() {
    return [{ source: "/:path*", headers: [{ key: "X-Robots-Tag", value: "noai, noimageai" }] }];
  },
};

export default nextConfig;
