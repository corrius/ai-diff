import { defineConfig } from "@playwright/test";

const baseURL = process.env.AI_DIFF_BASE_URL || "http://127.0.0.1:5173";
const parseTimeout = (
  value: string | undefined,
  fallback: number,
  label: string
) => {
  const parsed = Number(value);
  if (value && (!Number.isFinite(parsed) || parsed <= 0)) {
    console.warn(
      `[playwright] Invalid ${label} "${value}", using ${fallback}ms.`
    );
    return fallback;
  }
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
};
const timeout = parseTimeout(
  process.env.AI_DIFF_PLAYWRIGHT_TIMEOUT_MS,
  30_000,
  "AI_DIFF_PLAYWRIGHT_TIMEOUT_MS"
);
const serverTimeout = parseTimeout(
  process.env.AI_DIFF_PLAYWRIGHT_SERVER_TIMEOUT_MS,
  120_000,
  "AI_DIFF_PLAYWRIGHT_SERVER_TIMEOUT_MS"
);

export default defineConfig({
  testDir: "tests/e2e",
  timeout,
  retries: 0,
  use: {
    baseURL,
    headless: true,
  },
  webServer: {
    command: "npm run dev -- --host 127.0.0.1 --port 5173",
    url: baseURL,
    reuseExistingServer: !process.env.CI,
    timeout: serverTimeout,
  },
});
