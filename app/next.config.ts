import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  serverExternalPackages: ["drizzle-orm"],
  experimental: { useTypeScriptCli: false },
};

export default nextConfig;
