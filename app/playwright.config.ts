import { defineConfig } from "@playwright/test";

export default defineConfig({
  testDir: "./tests",
  use: { baseURL: "http://127.0.0.1:3001" },
  webServer: {
    command: "npm run dev",
    url: "http://127.0.0.1:3001",
    reuseExistingServer: false,
    env: { STUDY_DB_PATH: "/tmp/fgv-study-playwright.db" },
    timeout: 120_000,
  },
});
