import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    include: ["src/**/*.test.{ts,tsx}"],
    exclude: ["tests/**", "server/**"],
    setupFiles: ["./tests/setup.ts"],
    environment: "jsdom",
  },
});
