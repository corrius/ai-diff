import { test, expect } from "@playwright/test";

const buildCommitsResponse = () => ({
  commits: [
    {
      sha: "abc123",
      subject: "Commit",
      date: new Date().toISOString(),
    },
  ],
});

test.beforeEach(async ({ page }) => {
  await page.route("**/api/config", async (route) => {
    await route.fulfill({ json: { commentsEnabled: false } });
  });
});

test("loads the review shell", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "Diff" })).toBeVisible();
});

test("search finds text in document view", async ({ page }) => {
  const params = new URLSearchParams({
    text: ["Alpha line", "Target line", "Another line"].join("\n"),
    name: "Plan Review",
  });
  await page.goto(`/?${params.toString()}`);
  await page.getByPlaceholder("Search in diff (/)").fill("Target");
  await expect(page.getByText("1/1")).toBeVisible();
  await page.keyboard.press("n");
  await expect(page.locator(".ai-diff-search-hit")).toHaveCount(1);
});

test("search cycles through multiple matches", async ({ page }) => {
  const params = new URLSearchParams({
    text: ["react hook", "react component", "another line"].join("\n"),
    name: "Search Multi",
  });
  await page.goto(`/?${params.toString()}`);
  const input = page.getByPlaceholder("Search in diff (/)");
  await input.fill("react");
  await expect(page.getByText("1/2")).toBeVisible();
  await page.keyboard.press("n");
  await expect(page.getByText("2/2")).toBeVisible();
  await page.keyboard.press("N");
  await expect(page.getByText("1/2")).toBeVisible();
});

test("diff mode loads files and patch from API", async ({ page }) => {
  await page.route("**/api/refs**", async (route) => {
    await route.fulfill({
      json: { head: "feature", defaultBase: "main", branches: ["main", "feature"] },
    });
  });
  await page.route("**/api/commits**", async (route) => {
    await route.fulfill({
      json: buildCommitsResponse(),
    });
  });
  await page.route(/\/api\/diff-files(\?|$)/, async (route) => {
    await route.fulfill({
      json: {
        files: [
          { status: "M", path: "src/app.ts" },
          { status: "A", path: "src/next.ts" },
        ],
      },
    });
  });
  await page.route(/\/api\/diff-file(\?|$)/, async (route) => {
    await route.fulfill({
      json: {
        patch: [
          "diff --git a/src/app.ts b/src/app.ts",
          "index 0000000..1111111 100644",
          "--- a/src/app.ts",
          "+++ b/src/app.ts",
          "@@ -1,1 +1,2 @@",
          "-old",
          "+react",
        ].join("\n"),
      },
    });
  });
  await page.route("**/api/comments**", async (route) => {
    await route.fulfill({ json: { threads: [] } });
  });

  const diffFilesResponse = page.waitForResponse(/\/api\/diff-files(\?|$)/);
  await page.goto("/?repo=/example/repo&base=main&head=feature");
  const response = await diffFilesResponse;
  const body = await response.text();
  expect(response.ok()).toBe(true);
  expect(body).toContain("src/app.ts");
  await expect(page.getByText("/example/repo")).toBeVisible();
});

test("keyboard shortcuts work end-to-end", async ({ page }) => {
  await page.route("**/api/refs**", async (route) => {
    await route.fulfill({
      json: { head: "feature", defaultBase: "main", branches: ["main", "feature"] },
    });
  });
  await page.route("**/api/commits**", async (route) => {
    await route.fulfill({
      json: buildCommitsResponse(),
    });
  });
  await page.route(/\/api\/diff-files(\?|$)/, async (route) => {
    await route.fulfill({
      json: {
        files: [
          { status: "M", path: "src/app.ts" },
          { status: "A", path: "src/next.ts" },
        ],
      },
    });
  });
  await page.route(/\/api\/diff-file(\?|$)/, async (route) => {
    await route.fulfill({
      json: {
        patch: [
          "diff --git a/src/app.ts b/src/app.ts",
          "index 0000000..1111111 100644",
          "--- a/src/app.ts",
          "+++ b/src/app.ts",
          "@@ -1,2 +1,6 @@",
          "-old",
          "+react",
          "+line two",
          "+line three",
          "+line four",
        ].join("\n"),
      },
    });
  });
  await page.route("**/api/comments**", async (route) => {
    await route.fulfill({ json: { threads: [] } });
  });

  await page.goto("/?repo=/example/repo&base=main&head=feature");
  await expect(page.getByRole("heading", { name: "Diff" })).toBeVisible();
  const searchInput = page.getByPlaceholder("Search in diff (/)");
  await page.keyboard.press("/");
  await expect(searchInput).toBeFocused();
  await page.keyboard.press("Escape");

  await page.keyboard.press(":");
  await expect(page.getByPlaceholder("42, +42 or -42")).toBeVisible();
  await page.keyboard.press("Escape");

  // DEV-only flag toggled by closeWindow to verify close requests in browser tests.
  await page.evaluate(() => {
    (window as Window & { __aiDiffCloseRequested?: boolean }).__aiDiffCloseRequested =
      false;
  });
  await page.keyboard.press("Meta+W");
  await expect
    .poll(
      () =>
        page.evaluate(
          () =>
            (window as Window & { __aiDiffCloseRequested?: boolean })
              .__aiDiffCloseRequested
        )
    )
    .toBe(true);

  await page.evaluate(() => {
    (window as Window & { __aiDiffCloseRequested?: boolean }).__aiDiffCloseRequested =
      false;
  });
  await page.evaluate(() => {
    window.dispatchEvent(
      new KeyboardEvent("keydown", { key: "w", ctrlKey: true })
    );
  });
  await expect
    .poll(
      () =>
        page.evaluate(
          () =>
            (window as Window & { __aiDiffCloseRequested?: boolean })
              .__aiDiffCloseRequested
        )
    )
    .toBe(true);
});

test("gg/G shortcuts scroll the diff", async ({ page }) => {
  await page.setViewportSize({ width: 1200, height: 400 });
  const longText = Array.from({ length: 200 }, (_, i) => `line ${i + 1}`).join(
    "\n"
  );
  const params = new URLSearchParams({ text: longText, name: "Scroll Test" });
  await page.goto(`/?${params.toString()}`);
  await page.click(".diff-body");
  const getScrollMetrics = () =>
    page.evaluate(() => {
      const host = document.querySelector("diffs-container");
      const root = (host as HTMLElement | null)?.shadowRoot ?? document;
      const candidates = Array.from(root.querySelectorAll<HTMLElement>("*")).filter(
        (node) => node.scrollHeight > node.clientHeight
      );
      const withLines = candidates.find((node) => node.querySelector("[data-line]"));
      const target =
        withLines ||
        candidates[0] ||
        document.scrollingElement ||
        (host as HTMLElement | null);
      if (!target) {
        return null;
      }
      return {
        top: target.scrollTop,
        height: target.scrollHeight,
        client: target.clientHeight,
      };
    });
  await expect.poll(async () => {
    const metrics = await getScrollMetrics();
    if (!metrics) {
      return 0;
    }
    return metrics.height - metrics.client;
  }).toBeGreaterThan(0);
  await page.keyboard.press("G");
  await expect.poll(async () => (await getScrollMetrics())?.top ?? 0).toBeGreaterThan(
    0
  );
  await page.keyboard.press("g");
  await page.keyboard.press("g");
  await expect
    .poll(async () => (await getScrollMetrics())?.top ?? 0)
    .toBeLessThanOrEqual(2);
});
