import { test, expect } from "@playwright/test";
import { demoPlan, locationCatalog } from "../src/lib/demoDataset";
import { referenceLayouts } from "../src/lib/referencePlans";
import { mkdir, readFile } from "node:fs/promises";
import baseline from "../data/seed/demo-v2-baseline.json";

for (const elevation of [100, 150]) test(`keeps Floor 2 concave-room stacking and labels correct at ${elevation}% elevation`, async ({ page }) => {
  await page.setViewportSize({ width: 1500, height: 950 });
  const model = demoPlan("Terminal 2", "Floor 2", true)!;
  const lRoom = model.blocks.find(block => block.drawingCode === "LAD-201-01")!;
  lRoom.geometry.extrusionHeight = 22 * elevation / 100;
  await page.addInitScript(plan => localStorage.setItem("dmk-floorplan-document-v1:terminal-2:floor-2", JSON.stringify(plan)), model);
  await page.goto("/floor-plan");
  await page.getByRole("combobox", { name: "Floor", exact: true }).selectOption("Floor 2");
  await page.getByRole("combobox", { name: "Find a space", exact: true }).selectOption(lRoom.id);
  for (let i = 0; i < 2; i++) await page.getByRole("button", { name: "Zoom out", exact: true }).click();
  const storageKey = "dmk-floorplan-document-v1:terminal-2:floor-2";
  const stored = await page.evaluate(key => localStorage.getItem(key), storageKey);
  for (const code of ["LAD-201-01", "LAD-201-02", "LAD-201-03", "LAD-201-04", "LAD-201-05", "LAD-201-06", "LAD-201-07"]) {
    const label = page.locator(".floor-map-text").filter({ hasText: new RegExp(`^${code}$`) });
    await expect(label).toBeVisible();
    await expect(label).toHaveAttribute("clip-path", /^url\(#/);
    const metrics = await label.evaluate(element => {
      const text = element as SVGTextElement, box = text.getBBox();
      const tile = text.closest(".floor-map-tile")!;
      const roof = tile.querySelector(".floor-map-face") as SVGGeometryElement;
      const circle = tile.querySelector("circle");
      const dot = circle ? { x: Number(circle.getAttribute("cx")), y: Number(circle.getAttribute("cy")), r: Number(circle.getAttribute("r")) } : null;
      const inside = [0, .5, 1].every(x => [0, .5, 1].every(y => roof.isPointInFill(new DOMPoint(box.x + box.width * x, box.y + box.height * y))));
      const badgeOverlap = dot ? box.x < dot.x + dot.r && box.x + box.width > dot.x - dot.r && box.y < dot.y + dot.r && box.y + box.height > dot.y - dot.r : false;
      return { inside, badgeOverlap };
    });
    expect(metrics.inside, code).toBe(true);
    expect(metrics.badgeOverlap, code).toBe(false);
  }
  const lTile = page.getByRole("button", { name: new RegExp(`^${lRoom.spaceCode} `) });
  const inner = model.blocks.filter(block => ["LAD-201-02", "LAD-201-03"].includes(block.drawingCode ?? ""));
  const hit = (x: number, y: number) => page.getByTestId("floor-plan-camera").evaluate((element, point) => {
    const screen = new DOMPoint(point.x, point.y).matrixTransform((element as unknown as SVGGraphicsElement).getScreenCTM()!);
    const target = document.elementFromPoint(screen.x, screen.y);
    return { owner: target?.closest("[data-space-id]")?.getAttribute("data-space-id"),
      wall: target?.classList.contains("floor-map-wall"), x: screen.x, y: screen.y };
  }, { x, y });
  const verifyStacking = async () => {
    // Both lower roofs must cover the upper bar's front wall inside the notch.
    await expect.poll(async () => (await hit(100, 770)).owner).toBe(inner[0].id);
    await expect.poll(async () => (await hit(145, 770)).owner).toBe(inner[1].id);
    // The left stem's roof must simultaneously cover the right room's left wall.
    await expect.poll(async () => (await hit(78.2, 800)).owner).toBe(lRoom.id);
  };
  await verifyStacking();
  await page.getByRole("button", { name: "Zoom in", exact: true }).click();
  // Zoom is anchored at the viewport center; move this left-edge detail back
  // into the viewport before checking DOM hit ownership a second time.
  const mapBox = (await page.locator("svg.floor-map").boundingBox())!;
  const contact = await hit(100, 770);
  const start = { x: mapBox.x + mapBox.width / 2, y: mapBox.y + mapBox.height / 2 };
  await page.mouse.move(start.x, start.y);
  await page.mouse.down();
  await page.mouse.move(start.x + mapBox.x + Math.min(150, mapBox.width / 4) - contact.x,
    start.y + mapBox.y + mapBox.height * .55 - contact.y, { steps: 8 });
  await page.mouse.up();
  await verifyStacking();
  const lowerPoint = await hit(100, 770);
  await page.mouse.click(lowerPoint.x, lowerPoint.y);
  await expect(page.getByRole("button", { name: new RegExp(`^${inner[0].spaceCode} `) })).toHaveAttribute("aria-pressed", "true");
  const wallPoint = await hit(160, 765);
  expect(wallPoint.wall).toBe(true);
  expect(wallPoint.owner).toBe(lRoom.id);
  await page.mouse.move(wallPoint.x, wallPoint.y);
  await expect(lTile).toHaveAttribute("data-hovered", "true");
  await expect(lTile.locator(".floor-map-interaction-outline")).toHaveCSS("opacity", "1");
  await page.mouse.click(wallPoint.x, wallPoint.y);
  await expect(lTile).toHaveAttribute("aria-pressed", "true");
  await expect(lTile.locator(".floor-map-interaction-outline")).toHaveCSS("stroke", "rgb(3, 169, 244)");
  const label = page.locator(".floor-map-text").filter({ hasText: /^LAD-201-01$/ });
  const bounds = (await label.boundingBox())!;
  await page.mouse.click(bounds.x + bounds.width / 2, bounds.y + bounds.height / 2);
  await expect(page.getByRole("button", { name: new RegExp(`^${lRoom.spaceCode} `) })).toHaveAttribute("aria-pressed", "true");
  await page.screenshot({ path: `artifacts/viewer-surface-stacking-20261223/floor-2-stacking-${elevation}.png` });
  expect(await page.evaluate(key => localStorage.getItem(key), storageKey)).toBe(stored);
});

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
