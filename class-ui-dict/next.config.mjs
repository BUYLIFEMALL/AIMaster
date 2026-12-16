/** @type {import('next').NextConfig} */
const content = ["./content/**"];
const nextConfig = {
  experimental: { outputFileTracingIncludes: { "/": content, "/guide": content, "/sync": content, "/u/[slug]": content } },
  async headers() {
    return [{ source: "/:path*", headers: [{ key: "X-Robots-Tag", value: "noai, noimageai" }] }];
  },
};

export default nextConfig;
