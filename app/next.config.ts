import type { NextConfig } from "next";

// Served from https://<user>.github.io/<repo>, so the deploy workflow sets the
// base path. Locally it stays empty.
const basePath = process.env.NEXT_PUBLIC_BASE_PATH ?? "";

const nextConfig: NextConfig = {
  output: "export",
  trailingSlash: true,
  basePath,
  images: { unoptimized: true },
  experimental: { useTypeScriptCli: false },
};

export default nextConfig;
