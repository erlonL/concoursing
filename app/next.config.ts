import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  distDir: process.env.STUDY_BUILD_DIR ?? ".next",
  serverExternalPackages: ["drizzle-orm"],
  experimental: { useTypeScriptCli: false },
};

export default nextConfig;
