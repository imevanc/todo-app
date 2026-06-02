import { randomUUID } from "node:crypto";
import { expect, test } from "@playwright/test";

// Register a fresh user through the UI and land on the (empty) task list.
async function registerFreshUser(page: import("@playwright/test").Page): Promise<void> {
  await page.goto("/register");
  await page.getByLabel("Email").fill(`e2e-tasks-${randomUUID()}@example.com`);
  await page.getByLabel("Password").fill("password123");
  await page.getByRole("button", { name: /sign up/i }).click();
  await expect(page).toHaveURL(/\/$/);
}

test("task journey: empty state → add → complete → delete", async ({ page }) => {
  await registerFreshUser(page);

  // Empty / first-run state.
  await expect(page.getByText("Nothing here yet.")).toBeVisible();

  // Add a task.
  const title = `Buy milk ${randomUUID().slice(0, 8)}`;
  await page.getByLabel("Task title").fill(title);
  await page.getByRole("button", { name: /add/i }).click();
  await expect(page.getByText(title)).toBeVisible();
  await expect(page.getByText("Nothing here yet.")).toBeHidden();

  // Complete it — the checkbox reflects server state after the mutation settles.
  const checkbox = page.getByRole("checkbox", { name: new RegExp(`mark ".*" complete`, "i") });
  await checkbox.click();
  await expect(
    page.getByRole("checkbox", { name: new RegExp(`mark ".*" incomplete`, "i") }),
  ).toBeChecked();

  // Delete it — list returns to the empty state.
  await page.getByRole("button", { name: /delete/i }).click();
  await expect(page.getByText(title)).toBeHidden();
  await expect(page.getByText("Nothing here yet.")).toBeVisible();
});

test("shows a simple error toast when a task operation fails (no silent loss)", async ({ page }) => {
  await registerFreshUser(page);

  // Add a task successfully first.
  const title = `Flaky task ${randomUUID().slice(0, 8)}`;
  await page.getByLabel("Task title").fill(title);
  await page.getByRole("button", { name: /add/i }).click();
  await expect(page.getByText(title)).toBeVisible();

  // Force the toggle (PATCH /tasks/:id) to fail; leave GET/POST untouched.
  await page.route("**/tasks/*", async (route) => {
    if (route.request().method() === "PATCH") {
      await route.fulfill({
        status: 500,
        contentType: "application/json",
        body: JSON.stringify({ error: "internal_error", message: "Internal server error." }),
      });
    } else {
      await route.continue();
    }
  });

  await page.getByRole("checkbox", { name: new RegExp(`mark ".*" complete`, "i") }).click();

  // Simple, non-blocking error message — and the task is still there (not silently lost).
  await expect(page.getByText("Couldn't save — try again.")).toBeVisible();
  await expect(page.getByText(title)).toBeVisible();
});
