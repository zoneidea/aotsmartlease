import { test, expect } from "@playwright/test";
import { demoPlan, locationCatalog } from "../src/lib/demoDataset";
import { referenceLayouts } from "../src/lib/referencePlans";
import { mkdir, readFile } from "node:fs/promises";
import baseline from "../data/seed/demo-v2-baseline.json";

test("renders the supplied images and aligned spaces across all reference scopes", async ({ page }) => {
  await page.setViewportSize({ width: 1500, height: 950 });
  await mkdir("artifacts/reference-review", { recursive: true });
  await page.goto("/floor-plan");
  for (const [id, layout] of Object.entries(referenceLayouts)) {
    const scope = locationCatalog.find(l => l.id === id)!;
    await page.getByRole("combobox", { name: "Floor", exact: true }).selectOption(scope.floor);
    const map = page.locator("svg.floor-map");
    await expect(map.locator(".floor-map-tile")).toHaveCount(layout.rooms.length);
    await expect(map.locator("image")).toHaveAttribute("href", layout.image);
    // Decode the actual background, including the embedded raster panels in the composite SVG.
    expect(await page.evaluate(async url => { const image = new Image(); image.src = url; await image.decode(); return image.naturalWidth; }, layout.image)).toBe(layout.width);
    await map.screenshot({ path: `artifacts/reference-review/${id}.png` });
    const plan = demoPlan(scope.building, scope.floor)!;
    await expect(map.locator(".floor-map-text").filter({ hasText: plan.blocks[0].drawingCode! }).first()).toBeVisible();
  }
});

test("exports a portable reference background without changing the source plan", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("combobox", { name: "Floor", exact: true }).selectOption("Floor 3");
  await expect(page.getByText(/Edit mode.*55 spaces/)).toBeVisible();
  const wait = page.waitForEvent("download");
  await page.getByRole("button", { name: "Export JSON", exact: true }).click();
  const file = await wait;
  const plan = JSON.parse(await readFile((await file.path())!, "utf8"));
  expect(plan.background.dataUrl.split(",", 1)[0]).toBe("data:image/svg+xml;base64");
  const svg = Buffer.from(plan.background.dataUrl.split(",")[1], "base64").toString();
  expect(svg.match(/href="data:image\/png;base64,/g)).toHaveLength(2);
  expect(plan.blocks).toHaveLength(55);
  expect(plan.blocks[0].sourceDrawingId).toBe("/plans/terminal-2-floor-3-west.png");
  expect(plan.blocks[0].drawingCode).toBe("ADD-301-01");
});

test("upgrades an old sample without rewriting its lazily loaded signing records", async ({ page }) => {
  const old = structuredClone(baseline.plans.find(p => p.meta.locationId === "t2-main-f3")!);
  old.blocks.forEach(b => { b.locked = false; });
  await page.addInitScript(plan => {
    const key = "dmk-floorplan-document-v1:terminal-2:floor-3";
    if (!localStorage.getItem(key)) localStorage.setItem(key, JSON.stringify(plan));
  }, old);
  await page.goto("/");
  await page.getByRole("combobox", { name: "Floor", exact: true }).selectOption("Floor 3");
  await expect(page.getByText(/Edit mode.*7 spaces/)).toBeVisible();
  await page.getByText("DEMO sample ·", { exact: false }).click();
  await page.getByRole("button", { name: "Preview sample plan", exact: true }).click();
  const wait = page.waitForEvent("download");
  await page.getByRole("button", { name: "Back up & apply", exact: true }).click();
  await wait;
  await expect(page.getByRole("status")).toContainText("Replacement loaded as a draft");
  await expect(page.getByText(/Edit mode.*55 spaces/)).toBeVisible();
  const saved = await page.evaluate(() => JSON.parse(localStorage.getItem("dmk-tenants-v1") ?? "[]"));
  for (const lease of baseline.tenants.filter(t => t.location?.floor === "Floor 3")) {
    const actual = saved.find((t: { id: string }) => t.id === lease.id);
    expect(actual.areaSqm).toBe(lease.areaSqm);
    expect(actual.signingGeometry).toEqual(lease.signingGeometry);
  }
  await page.reload();
  await expect(page.getByText(/Edit mode.*55 spaces/)).toBeVisible();
});
