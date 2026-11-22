/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  // next/image를 쓰지 않으므로 images 설정을 두지 않는다(외부 주소 이미지 변환 차단, 2026-11-23). 필요해지면 호스트를 하나씩만 허용.
};

export default nextConfig;
