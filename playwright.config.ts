import { defineConfig } from "@playwright/test";
export default defineConfig({
  testDir: "e2e",
  workers: 1,
  use: {
    baseURL: "http://127.0.0.1:5187",
    channel: process.platform === "win32" ? "msedge" : undefined,
  },
  webServer: [
    {
      command: "npm run dev -- --port 5187 --host 127.0.0.1",
      url: "http://127.0.0.1:5187",
    },
    { command: "npm run api", url: "http://127.0.0.1:3187/api/health" },
  ],
});
