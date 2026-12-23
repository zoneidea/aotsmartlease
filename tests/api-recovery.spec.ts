import { expect, test } from "@playwright/test";

test("report recovers from one transient HTML response without replacing local data", async ({ page }) => {
  let calls = 0, failed = false;
  await page.route("**/api/mock/commercial/analytics", route => {
    calls++;
    if (!failed) { failed = true; return route.fulfill({ status: 502, contentType: "text/html", body: "<!DOCTYPE html>Gateway error" }); }
    return route.continue();
  });
  await page.goto("/reports?report=overview");
  await expect(page.locator(".report-live")).toContainText("Report data ready");
  expect(calls).toBeGreaterThanOrEqual(2);
  await expect(page.locator(".report-feedback.error")).toHaveCount(0);
  await expect(page.getByText("DEMO DATA · Browser local workspace", { exact: true })).toBeVisible();
});

test("persistent report failure shows status and Retry, then recovers with no stale results", async ({ page }) => {
  let fail = false;
  await page.route("**/api/mock/commercial/analytics", route => fail ? route.fulfill({ status: 503, headers: { "content-type": "text/html", "cf-ray": "test123-BKK" }, body: "<!DOCTYPE html>Server error" }) : route.continue());
  await page.goto("/reports");
  await expect(page.locator(".report-live")).toContainText("Report data ready");
  fail = true;
  await page.getByRole("searchbox", { name: "Search revenue report", exact: true }).fill("R04");
  await expect(page.locator(".report-live")).toContainText("Report data unavailable");
  await expect(page.locator(".report-feedback.error")).toContainText("HTTP 503; request test123-BKK");
  await expect(page.getByRole("button", { name: "Export Excel", exact: true })).toBeDisabled();
  await expect(page.locator(".report-data-table")).toHaveCount(0);
  fail = false; await page.getByRole("button", { name: "Retry", exact: true }).click();
  await expect(page.locator(".report-live")).toContainText("Report data ready");
  await expect(page.locator(".report-feedback.error")).toHaveCount(0);
});

test("dashboard API failure is readable and can be retried", async ({ page }) => {
  let fail = true;
  await page.route("**/api/mock/commercial/dashboard", route => fail ? route.fulfill({ status: 500, contentType: "text/html", body: "Internal Server Error" }) : route.continue());
  await page.goto("/dashboard");
  await expect(page.locator(".exec-state")).toContainText("Dashboard data unavailable");
  await expect(page.locator(".workspace-load-error").getByRole("alert")).toContainText("HTTP 500");
  fail = false; await page.getByRole("button", { name: "Retry", exact: true }).click();
  await expect(page.locator(".exec-state")).toContainText("As of");
  await expect(page.locator(".workspace-load-error")).toHaveCount(0);
});
