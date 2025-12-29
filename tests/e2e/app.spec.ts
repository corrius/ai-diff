import { test, expect } from "@playwright/test";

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
      json: { commits: [{ sha: "abc123", subject: "Commit", date: "2024-01-01" }] },
    });
  });
  await page.route(/\/api\/diff-files(\?|$)/, async (route) => {
    await route.fulfill({
      json: { files: [{ status: "M", path: "src/app.ts" }] },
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
