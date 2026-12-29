import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  serverExternalPackages: ["better-sqlite3"],
  images: {
    unoptimized: true,
  },
  async redirects() {
    return [
      { source: "/super-admin", destination: "/login", permanent: false },
      { source: "/delivery", destination: "/menu", permanent: false },
      { source: "/reservations", destination: "/menu", permanent: false },
      { source: "/register", destination: "/login", permanent: false },
    ];
  },
};

export default nextConfig;
