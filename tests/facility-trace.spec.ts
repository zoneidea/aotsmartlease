import { expect, test } from "@playwright/test";
import { blankFloorDocument } from "../src/lib/seed";
import { facilityPresetPoints, createShapeFacility } from "../src/lib/facilityShapes";
import type { DocumentData } from "../src/types/editor";

const key = "dmk-floorplan-document-v1:terminal-2:floor-1";
const saved = (page: import("@playwright/test").Page) => page.evaluate(k => JSON.parse(localStorage.getItem(k)!) as DocumentData, key);
test.beforeEach(({ page }) => { page.on("dialog", dialog => dialog.accept()); });

test("traces an image ROI, saves actual vector data and shows only published facilities in Viewer", async ({ page }) => {
  test.setTimeout(90000);
  await page.goto("/");
  const image = await page.evaluate(() => {
    const canvas = document.createElement("canvas"); canvas.width = 400; canvas.height = 300;
    const c = canvas.getContext("2d")!; c.fillStyle = "#fff"; c.fillRect(0, 0, 400, 300);
    c.strokeStyle = "#edf1f4"; c.lineWidth = 1;
    for (let x = 0; x < 400; x += 20) { c.beginPath(); c.moveTo(x, 0); c.lineTo(x, 300); c.stroke(); }
    c.strokeStyle = "#444"; c.lineWidth = 2; c.beginPath(); c.moveTo(100, 50); c.lineTo(300, 50); c.lineTo(300, 100); c.lineTo(230, 100); c.lineTo(230, 260); c.lineTo(170, 260); c.lineTo(170, 100); c.lineTo(100, 100); c.closePath(); c.stroke();
    return canvas.toDataURL();
  });
  const doc = blankFloorDocument("Terminal 2", "Floor 1"); doc.canvas = { width: 1000, height: 750 };
  doc.background = { name: "Facility sample.png", type: "image", dataUrl: image, width: 400, height: 300, opacity: .8, visible: true, locked: true, x: 0, y: 0, rotation: 0, keepAspect: false, realSizeM: { width: 100, height: 75 } };
  await page.evaluate(({ k, doc }) => { localStorage.setItem(k, JSON.stringify(doc)); localStorage.setItem("dmk-floorplan-active-location-v1", JSON.stringify({ building: "Terminal 2", floor: "Floor 1" })); }, { k: key, doc });
  await page.reload();
  await page.getByRole("button", { name: "Create from plan image", exact: true }).click();
  const dialog = page.getByRole("dialog", { name: "Create Facility shape" });
  const stage = dialog.getByRole("img", { name: "Select Facility image region" });
  await expect(stage.locator("image")).toHaveCount(1);
  await stage.scrollIntoViewIfNeeded();
  const coordinates = await stage.evaluate(svg => {
    const matrix = (svg as SVGSVGElement).getScreenCTM()!;
    return [new DOMPoint(80, 30).matrixTransform(matrix), new DOMPoint(320, 280).matrixTransform(matrix)].map(p => ({ x: p.x, y: p.y }));
  });
  await page.mouse.move(coordinates[0].x, coordinates[0].y); await page.mouse.down(); await page.mouse.move(coordinates[1].x, coordinates[1].y, { steps: 8 }); await page.mouse.up();
  await dialog.getByRole("button", { name: "Detect outline", exact: true }).click();
  await expect(dialog.getByRole("button", { name: "Create Facility", exact: true })).toBeEnabled();
  await dialog.getByLabel("Facility name", { exact: true }).fill("Baggage belt 14");
  await dialog.screenshot({ path: "artifacts/facility-trace-1797872471505/trace-desktop.png" });
  await dialog.getByRole("button", { name: "Edit points", exact: true }).click();
  await expect(dialog.getByLabel("Outline point", { exact: true }).locator("option")).not.toHaveCount(0);
  await dialog.getByRole("button", { name: "Create Facility", exact: true }).click();
  await expect(dialog).toHaveCount(0);
  await expect(page.locator(".right-panel").getByLabel("Facility type", { exact: true })).toHaveValue("custom");
  await page.locator(".right-panel").getByRole("button", { name: "Save", exact: true }).click();
  await expect(page.getByRole("status")).toContainText("Saved locally");
  const draft = await saved(page), shape = draft.facilities![0];
  expect(shape.shape!.source).toBe("trace"); expect(shape.shape!.points.length).toBeGreaterThanOrEqual(8); expect(shape.shape!.trace!.threshold).toBe(165);
  expect(shape.width).toBeGreaterThan(490); expect(shape.width).toBeLessThan(520); expect(shape.x).toBeGreaterThan(240); expect(shape.x).toBeLessThan(260); expect(draft.blocks).toHaveLength(0);
  await page.getByRole("button", { name: "Publish demo", exact: true }).click();
  await page.getByLabel("Change reason").fill("Publish reviewed facility silhouette");
  await page.getByRole("button", { name: "Publish revision", exact: true }).click();
  await expect.poll(() => page.evaluate(() => JSON.parse(localStorage.getItem("dmk-plan-versions-v2:terminal-2:floor-1") ?? '{"versions":[]}').versions.length)).toBe(1);
  await page.goto("/floor-plan");
  const rendered = page.getByTestId("viewer-facility-shape");
  await expect(rendered).toHaveCount(1); await expect(rendered.locator("title")).toContainText("Baggage belt 14");
  await expect(rendered.locator("path")).toHaveAttribute("fill", "#e6eef2");
  await expect(page.getByRole("heading", { name: "Facilities only", exact: true })).toBeVisible();
  await expect(page.locator(".floor-map-empty")).toHaveClass(/floor-map-facilities-only/);
  const screenFont = await rendered.locator("text").evaluate(node => { const matrix = (node as unknown as SVGGraphicsElement).getScreenCTM()!; return Number.parseFloat(getComputedStyle(node).fontSize) * Math.hypot(matrix.a, matrix.b); });
  expect(screenFont).toBeLessThanOrEqual(11.1);
  await page.screenshot({ path: "artifacts/facility-trace-1797872471505/viewer-desktop.png" });
  await page.goto("/"); await page.getByLabel("Find a facility", { exact: true }).selectOption(shape.id);
  await page.getByRole("button", { name: "Edit outline & colors", exact: true }).click();
  const editing = page.getByRole("dialog", { name: "Edit Facility outline" });
  await editing.getByLabel("Fill", { exact: true }).fill("#dae8ef"); await editing.getByRole("button", { name: "Save outline", exact: true }).click();
  await page.locator(".right-panel").getByRole("button", { name: "Save", exact: true }).click();
  await expect(page.getByRole("status")).toContainText("Saved locally");
  await page.goto("/floor-plan"); await expect(page.getByTestId("viewer-facility-shape").locator("path")).toHaveAttribute("fill", "#e6eef2");
});

test("templates work without a background; cancelled previews and keyboard shortcuts leave the plan unchanged", async ({ page }) => {
  const doc = blankFloorDocument("Terminal 2", "Floor 1");
  await page.addInitScript(({ key, doc }) => localStorage.setItem(key, JSON.stringify(doc)), { key, doc });
  await page.goto("/"); await expect(page.getByRole("button", { name: "Create from plan image", exact: true })).toBeDisabled();
  const before = await saved(page);
  await page.getByRole("button", { name: "Facility shape templates", exact: true }).click();
  let dialog = page.getByRole("dialog", { name: "Create Facility shape" });
  await dialog.getByRole("button", { name: "T shape", exact: true }).click();
  await dialog.getByRole("button", { name: "Edit points", exact: true }).click();
  await dialog.getByLabel("Point X (%)", { exact: true }).fill("2");
  await dialog.getByRole("button", { name: "Cancel", exact: true }).focus(); await page.keyboard.press("Delete");
  await dialog.getByRole("button", { name: "Cancel", exact: true }).click();
  expect(await saved(page)).toEqual(before);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.getByRole("button", { name: "Facility shape templates", exact: true }).click(); dialog = page.getByRole("dialog", { name: "Create Facility shape" });
  await dialog.getByRole("button", { name: "Long oval", exact: true }).click();
  await expect(dialog.getByRole("button", { name: "Create Facility", exact: true })).toBeEnabled();
  expect(await dialog.evaluate(el => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(1);
  await dialog.screenshot({ path: "artifacts/facility-trace-1797872471505/templates-mobile.png" });
  await dialog.getByRole("button", { name: "Create Facility", exact: true }).click();
  await page.locator(".right-panel").getByRole("button", { name: "Save", exact: true }).click();
  await expect(page.getByRole("status")).toContainText("Saved locally"); expect((await saved(page)).facilities).toHaveLength(1);
});

test("existing plan command mocks retain Facility shape fields and reject invalid outlines", async ({ request }) => {
  const plan = blankFloorDocument("Terminal 2", "Floor 1"); plan.facilities = [createShapeFacility(plan, facilityPresetPoints("t"))];
  const body = { command: "validate", plan, previous: plan, expectedRevision: 0, versions: { schemaVersion: 1, versions: [], operations: {} }, effectiveDate: "2026-12-22" };
  const response = await request.post("/api/mock/plans/commands", { data: body }); expect(response.ok()).toBe(true);
  expect((await response.json()).plan.facilities[0].shape).toEqual(plan.facilities[0].shape);
  plan.facilities[0].shape!.points = [{ x: 0, y: 0 }, { x: 1, y: 1 }, { x: 0, y: 1 }, { x: 1, y: 0 }];
  const invalid = await request.post("/api/mock/plans/commands", { data: body }); expect(invalid.status()).toBe(400);
});
