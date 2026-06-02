import { expect, test } from "@playwright/test";

const apiPort = process.env.API_PORT ?? "3000";

test("web serves the login page when unauthenticated", async ({ page }) => {
  await page.goto("/");
  // `/` is auth-guarded (Story 2.2) → an unauthenticated visit lands on /login.
  await expect(page.getByRole("button", { name: /log in/i })).toBeVisible();
});

test("api health endpoint is ok", async ({ request }) => {
  const res = await request.get(`http://localhost:${apiPort}/health`);
  expect(res.status()).toBe(200);
  expect(await res.json()).toEqual({ status: "ok" });
});
