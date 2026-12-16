import { expect, test } from "@playwright/test";
import { reportCatalog } from "../src/lib/reportCatalog";

test("resource pages and every report load without an implicit Floor 1 geometry request", async ({ page }) => {
  const geometry: string[] = [];
  await page.route("**/api/mock/floor-plans/**", route => { geometry.push(route.request().url()); return route.abort(); });
  await page.goto("/tenants");
  await expect(page.getByText("Tenant data ready", { exact: true })).toBeAttached();
  const detail = await page.locator(".tenant-inspector-actions .demo-primary").getAttribute("href");
  expect(detail).toBeTruthy();
  await page.goto("/dashboard"); await expect(page.locator(".exec-state")).toContainText("As of");
  for (const report of reportCatalog) {
    await page.goto(`/reports?report=${report.id}`);
    await expect(page.locator(".report-live")).toContainText("Report data ready");
  }
  for (const moduleId of ["roles", "users", "zones", "alerts", "registry", "audit"]) {
    await page.goto(`/admin?module=${moduleId}`);
    await expect(page.locator(".master-panel").first()).toBeVisible();
  }
  for (const mode of ["contract", "history", "pdf"]) {
    await page.goto(`${detail}/${mode}`);
    await expect(page.locator(".lease-record-tabs")).toBeVisible();
  }
  await page.goto("/data-import"); await expect(page.getByRole("button", { name: "Browse File", exact: true })).toBeVisible();
  expect(geometry).toEqual([]);
});

test("Drawing actions fit their icons and labels in a four-column grid", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("combobox", { name: "Find a space", exact: true }).selectOption("r04");
  const grid = page.locator(".edit-grid");
  await expect(grid.locator("button")).toHaveCount(8);
  for (const width of [1440, 1100]) {
    await page.setViewportSize({ width, height: 1000 });
    await grid.scrollIntoViewIfNeeded();
    const bounds = await grid.locator("button").evaluateAll(buttons => buttons.map(button => {
      const box = button.getBoundingClientRect(), icon = button.querySelector("svg")!.getBoundingClientRect(), label = button.querySelector("span")!.getBoundingClientRect();
      return { width: box.width, height: box.height, left: box.left, iconInside: icon.top >= box.top && icon.bottom <= label.top, labelInside: label.bottom <= box.bottom && label.left >= box.left && label.right <= box.right };
    }));
    expect(new Set(bounds.map(b => b.left)).size).toBe(4);
    for (const b of bounds) { expect(b.height).toBe(60); expect(b.width).toBeGreaterThan(30); expect(b.iconInside && b.labelInside).toBe(true); }
    await grid.screenshot({ path: `artifacts/drawing-four-columns-1797412013778/drawing-actions-${width}.png` });
  }
  await expect(grid.getByRole("button", { name: "Grid", exact: true })).toHaveCSS("background-color", "rgb(3, 169, 244)");
  await expect(grid.getByRole("button", { name: "Delete", exact: true })).toHaveCSS("color", "rgb(214, 49, 67)");
});
