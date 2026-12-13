import { defineConfig } from "@playwright/test";
import { randomUUID } from "node:crypto";
import { tmpdir } from "node:os";
import { join } from "node:path";

const database = join(tmpdir(), `concoursing-e2e-${randomUUID()}.db`);
export default defineConfig({
  testDir: "./tests",
  workers: 1,
  timeout: 60_000,
  expect: { timeout: 15_000 },
  use: { trace: "retain-on-failure", screenshot: "only-on-failure" },
  projects: [
    { name: "chromium-ip", use: { browserName: "chromium", baseURL: "http://127.0.0.1:3101" } },
    { name: "chromium-localhost", use: { browserName: "chromium", baseURL: "http://localhost:3101" } },
  ],
  webServer: {
    command: process.env.STUDY_E2E_PRODUCTION === "1"
      ? "node node_modules/next/dist/bin/next start --hostname 127.0.0.1 --port 3101"
      : "node node_modules/next/dist/bin/next dev --webpack --hostname 127.0.0.1 --port 3101",
    url: "http://127.0.0.1:3101",
    reuseExistingServer: false,
    // The agent URL is baked in at build time. Tests stub /health, so no real agent is needed.
    env: { STUDY_DB_PATH: database, STUDY_BUILD_DIR: ".next-e2e", NEXT_PUBLIC_AGENT_URL: "http://127.0.0.1:8000" },
    timeout: 120_000,
  },
});
