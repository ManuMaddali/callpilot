/** @type {import('next').NextConfig} */
const API_BASE = (process.env.NEXT_PUBLIC_API_BASE_URL || "https://api.trycallpilot.co/api/v1").replace(/\/$/, "");

const nextConfig = {
  reactStrictMode: true,
  swcMinify: true,
  output: "standalone",
  async rewrites() {
    return [
      {
        source: "/proxy/:path*",
        destination: `${API_BASE}/:path*`,
      },
    ];
  },
};

module.exports = nextConfig;

