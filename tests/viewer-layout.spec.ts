import { expect, test } from "@playwright/test";
import { blankFloorDocument, seedBlock } from "../src/lib/seed";

test("keeps DEMO DATA but removes location and mode badges from every shared header", async ({ page }) => {
  test.setTimeout(90000);
  for (const url of ["/", "/floor-plan", "/floor-plan/r04", "/dashboard", "/tenants", "/reports", "/data-import", "/admin"]) {
    await page.goto(url);
    const header = page.locator(".brand-bar");
    await expect(header.getByText("DEMO DATA", { exact: true })).toBeVisible();
    await expect(header.locator(".terminal-badge, .view-badge")).toHaveCount(0);
    await expect(header).not.toContainText("Terminal 2");
    await expect(page.getByRole("navigation", { name: "Main navigation" })).toBeVisible();
    if (url.startsWith("/floor-plan")) await expect(page.getByText(/legacy draft preview/)).toHaveCount(0);
  }
});

for (const width of [1440, 1000, 780]) {
  test(`releases sidebar space and retains active filters at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.goto("/floor-plan");
    const filters = page.getByRole("complementary", { name: "Floor plan filters" });
    const search = filters.getByRole("searchbox", { name: "Search spaces" });
    await expect(page.getByRole("button", { name: /^K10 / })).toBeVisible();
    await search.fill("K10");
    const finder = page.getByRole("combobox", { name: "Find a space" });
    await expect(finder.locator("option")).toHaveCount(2);
    const map = page.locator("svg.floor-map");
    const initial = await map.boundingBox();
    const sidebar = await filters.boundingBox();
    expect(initial && sidebar).toBeTruthy();
    const savedBefore = await page.evaluate(() => localStorage.getItem("dmk-floorplan-document-v1:terminal-2:floor-1"));
    const toggle = page.getByRole("button", { name: "Hide filters", exact: true });
    await expect(toggle).toHaveAttribute("aria-controls", "floor-view-filters");
    await expect(toggle).toHaveAttribute("aria-expanded", "true");
    await toggle.focus();
    await page.keyboard.press("Enter");
    const reopen = page.getByRole("button", { name: "Show filters", exact: true });
    await expect(reopen).toBeFocused();
    await expect(reopen).toHaveAttribute("aria-expanded", "false");
    await expect(filters).toBeHidden();
    await expect(page.getByRole("searchbox", { name: "Search spaces" })).toHaveCount(0);
    await expect.poll(async () => (await map.boundingBox())!.width).toBeGreaterThan(initial!.width + sidebar!.width - 1);
    await expect(finder.locator("option")).toHaveCount(2);
    await page.getByRole("button", { name: "Zoom in", exact: true }).click();
    await expect(page.getByLabel("Zoom level")).not.toHaveText("100%");
    await reopen.click();
    await expect(search).toHaveValue("K10");
    await expect.poll(async () => Math.abs((await map.boundingBox())!.width - initial!.width)).toBeLessThan(1);
    expect(await page.evaluate(() => localStorage.getItem("dmk-floorplan-document-v1:terminal-2:floor-1"))).toBe(savedBefore);
    expect(await page.evaluate(() => document.scrollingElement!.scrollHeight - window.innerHeight)).toBeLessThanOrEqual(1);
    if (width === 1440) {
      await page.getByRole("button", { name: "Hide filters", exact: true }).click();
      await page.screenshot({ path: "artifacts/viewer-header-filters-20261223/collapsed.png" });
    }
  });
}

test("mobile Filters still opens after a desktop collapse and resizing back preserves collapse", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto("/floor-plan");
  await expect(page.getByRole("button", { name: /^R04 / })).toBeVisible();
  await page.getByRole("searchbox", { name: "Search spaces" }).fill("R04");
  await page.getByRole("button", { name: "Hide filters", exact: true }).click();
  await page.setViewportSize({ width: 390, height: 820 });
  await expect(page.getByRole("button", { name: "Show filters", exact: true })).toBeHidden();
  await page.getByRole("button", { name: "Filters", exact: true }).click();
  await expect(page.getByRole("searchbox", { name: "Search spaces" })).toHaveValue("R04");
  await page.getByRole("button", { name: "Map", exact: true }).click();
  await expect(page.locator("svg.floor-map")).toBeVisible();
  await expect(page.getByRole("combobox", { name: "Find a space" }).locator("option")).toHaveCount(2);
  await page.setViewportSize({ width: 1280, height: 900 });
  await expect(page.getByRole("complementary", { name: "Floor plan filters" })).toBeHidden();
  await page.getByRole("button", { name: "Show filters", exact: true }).click();
  await expect(page.getByRole("searchbox", { name: "Search spaces" })).toHaveValue("R04");
});

test("future-only publications retain their unavailable warning and do not expose draft shops", async ({ page }) => {
  const plan = blankFloorDocument("Terminal 2", "Floor 1");
  plan.blocks = [seedBlock("FUTURE", "Not yet published", "Retail", "Vacant", "rectangle", 100, 100, 120, 80, "#d6e2bc")];
  await page.addInitScript(plan => {
    localStorage.setItem("dmk-floorplan-document-v1:terminal-2:floor-1", JSON.stringify(plan));
    localStorage.setItem("dmk-plan-versions-v2:terminal-2:floor-1", JSON.stringify({
      schemaVersion: 1, operations: {}, versions: [{ id: "future", kind: "published", at: "2026-12-23T00:00:00Z", effectiveDate: "2099-01-01", actor: "Demo Admin", reason: "Future baseline", plan }],
    }));
  }, plan);
  await page.goto("/floor-plan");
  await expect(page.getByText("No effective published revision for this location.", { exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: /^FUTURE / })).toHaveCount(0);
  await expect(page.locator(".brand-bar .demo-badge")).toHaveText("DEMO DATA");
});
