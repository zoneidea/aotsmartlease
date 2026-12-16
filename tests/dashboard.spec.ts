import { test, expect } from "@playwright/test";
import { blankFloorDocument, seedBlock, seedDocument } from "../src/lib/seed";
import { seedTenants } from "../src/lib/commercialDemo";
import { mkdir } from "node:fs/promises";

test("dashboard API reconciles with reports and validates filters without mutating fixtures", async ({ request }) => {
  const root = "/api/mock/commercial";
  const response = await request.get(`${root}/dashboard?floor=all&year=2026`);
  expect(response.ok()).toBe(true); expect(response.headers()["cache-control"]).toBe("no-store");
  const dashboard = await response.json(), report = await (await request.get(`${root}/reports`)).json();
  expect(dashboard.occupancy.totalUnits).toBe(report.total);
  expect(dashboard.monthlyFixedRentThb).toBe(report.rent);
  expect(dashboard.forecast.opened.amountThb + dashboard.forecast.notOpened.amountThb + dashboard.forecast.unspecified.amountThb).toBeCloseTo(dashboard.forecast.totalThb);
  expect(dashboard.months[11].billedThb).toBeNull();
  expect((await request.get(`${root}/dashboard?year=invalid`)).status()).toBe(400);
  const plan = seedDocument();
  const workspace = { plans: [plan], tenants: structuredClone(seedTenants), expiryDays: 90, asOf: "2026-12-16" };
  const first = await (await request.post(`${root}/dashboard`, { data: { workspace, filters: { floor: "all", year: 2026 } } })).json();
  workspace.tenants[0].rentalRate += 100;
  const next = await (await request.post(`${root}/dashboard`, { data: { workspace, filters: { floor: "all", year: 2026 } } })).json();
  expect(next.monthlyFixedRentThb - first.monthlyFixedRentThb).toBe(seedTenants[0].areaSqm * 100);
  expect(next.months).toEqual(first.months);
  expect((await (await request.get(`${root}/dashboard?floor=all&year=2026`)).json()).monthlyFixedRentThb).toBe(dashboard.monthlyFixedRentThb);
});

test("matches the reference layout, filters current data and stays usable on mobile", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.goto("/dashboard");
  await expect(page.getByRole("heading", { name: "Executive Dashboard", exact: true })).toBeVisible();
  await expect(page.locator(".exec-state")).toContainText("As of");
  await expect(page.getByRole("link", { name: "Dashboard", exact: true })).toHaveAttribute("aria-current", "page");
  for (const title of ["Monthly Commercial Revenue Forecast", "12-Month Revenue Trend", "Space by Zoning", "12-Month Vacant Space Trend (Units / Sqm)", "Contract Status & Expiry Alerts"]) {
    await expect(page.getByRole("heading", { name: title, exact: true })).toBeVisible();
  }
  await expect(page.locator(".brand-bar")).toHaveCSS("background-color", "rgb(3, 169, 244)");
  await mkdir("artifacts/dashboard-review", { recursive: true });
  await page.screenshot({ path: "artifacts/dashboard-review/desktop.png", fullPage: true });
  await page.getByRole("searchbox", { name: "Dashboard search" }).fill("no-such-space");
  await expect(page.getByText("No spaces match these filters.")).toBeVisible();
  await expect(page.getByTestId("dashboard-forecast")).toContainText("0");
  await page.getByRole("button", { name: "Reset", exact: true }).click();
  await expect(page.locator(".exec-state")).toContainText("As of");
  await page.setViewportSize({ width: 390, height: 844 });
  await page.getByRole("combobox", { name: "Floor", exact: true }).selectOption("Floor 1");
  await expect(page.locator(".exec-state")).toContainText("As of");
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(1);
  await page.evaluate(() => scrollTo(0, document.body.scrollHeight));
  await expect(page.getByRole("navigation", { name: "Main navigation" })).toBeInViewport();
  await page.evaluate(() => scrollTo(0, 0));
  await page.screenshot({ path: "artifacts/dashboard-review/mobile.png", fullPage: true });
});

test("dashboard uses published plan area until a later draft is published", async ({ page }) => {
  const plan = blankFloorDocument("Terminal 2", "Floor 1");
  const block = seedBlock("DASH-A", "Dashboard space", "Retail", "Vacant", "rectangle", 100, 100, 100, 100, "#d6e2bc");
  block.rentableAreaSqm = 100; plan.blocks = [block];
  await page.addInitScript(doc => {
    const key = "dmk-floorplan-document-v1:terminal-2:floor-1";
    if (!localStorage.getItem(key)) { localStorage.setItem(key, JSON.stringify(doc)); localStorage.setItem("dmk-tenants-v1", "[]"); }
  }, plan);
  const publish = async (reason: string) => {
    await page.getByText(/Versions & publish/).click();
    await page.getByLabel("Change reason").fill(reason);
    page.once("dialog", d => d.accept());
    await page.getByRole("button", { name: "Publish revision", exact: true }).click();
    await expect(page.getByRole("status")).toContainText("Published revision saved locally");
  };
  await page.goto("/");
  await page.getByRole("combobox", { name: "Find a space", exact: true }).selectOption(block.id);
  await publish("Dashboard initial publication");
  await page.getByRole("spinbutton", { name: /^Rentable area/ }).fill("200");
  await page.getByRole("button", { name: "Save", exact: true }).last().click();
  await expect(page.getByRole("status")).toContainText("Saved locally");
  await page.getByRole("link", { name: "Dashboard", exact: true }).click();
  await expect(page.locator(".exec-state")).toContainText("As of");
  await page.getByRole("combobox", { name: "Floor", exact: true }).selectOption("Floor 1");
  await expect(page.locator(".exec-metric").first()).toContainText("0 / 100 Sqm");
  await page.getByRole("link", { name: "Floor Plan Editor", exact: true }).click();
  await page.getByRole("combobox", { name: "Find a space", exact: true }).selectOption(block.id);
  await publish("Dashboard updated publication");
  await page.getByRole("link", { name: "Dashboard", exact: true }).click();
  await expect(page.locator(".exec-state")).toContainText("As of");
  await page.getByRole("combobox", { name: "Floor", exact: true }).selectOption("Floor 1");
  await expect(page.locator(".exec-metric").first()).toContainText("0 / 200 Sqm");
});

test("a tenant added on another page updates dashboard rent and occupancy", async ({ page }) => {
  await page.goto("/dashboard");
  await expect(page.locator(".exec-state")).toContainText("As of");
  const base = Number((await page.getByTestId("dashboard-forecast").innerText()).replace(/[^0-9.]/g, ""));
  await page.getByRole("link", { name: "Tenants", exact: true }).click();
  await expect(page.getByText("Tenant data ready")).toBeAttached();
  await page.getByRole("button", { name: "New Lease Contract" }).click();
  const dialog = page.getByRole("dialog", { name: "Add tenant" });
  await dialog.getByLabel("Space ID").selectOption("K5");
  await dialog.getByLabel("Contract status").selectOption("Active");
  await dialog.getByLabel("Tenant name").fill("Dashboard Demo Operator");
  await dialog.getByLabel("Shop name").fill("Dashboard Demo Shop");
  await dialog.getByLabel(/Rental rate/).fill("500");
  await dialog.getByLabel("Area (sqm)").fill("40");
  await dialog.getByRole("button", { name: "Add tenant", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Dashboard Demo Shop", exact: true })).toBeVisible({ timeout: 15000 });
  await page.getByRole("link", { name: "Dashboard", exact: true }).click();
  await expect.poll(async () => Number((await page.getByTestId("dashboard-forecast").innerText()).replace(/[^0-9.]/g, ""))).toBe(base + 20000);
  await page.getByRole("searchbox", { name: "Dashboard search" }).fill("Dashboard Demo Shop");
  await expect(page.getByTestId("dashboard-forecast")).toContainText("20,000");
  await expect(page.locator(".exec-metric").first()).toContainText("100%");
});
