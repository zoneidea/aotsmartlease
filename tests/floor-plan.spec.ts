import { expect, test } from "@playwright/test";
import { lineageFixture } from "../src/lib/spaceLineageMock";
import { blankFloorDocument, seedBlock } from "../src/lib/seed";
import { defaultZones } from "../src/lib/adminMaster";
import { newFacility } from "../src/lib/facilityGeometry";

test("uses equal default roofs, paints the short left space in front and publishes adjustable block elevation", async ({ page, request }) => {
  test.setTimeout(90000);
  page.on("dialog", dialog => dialog.accept());
  const catalogReply = await request.get("/api/mock/locations");
  expect(catalogReply.ok()).toBe(true);
  const catalog = await catalogReply.json() as { locations: { floorId: string }[] };
  expect(catalog.locations).toHaveLength(8);
  let sampleBlocks = 0;
  for (const scope of catalog.locations) {
    const reply = await request.get(`/api/mock/floor-plans/terminal-2/${scope.floorId}`);
    expect(reply.ok()).toBe(true);
    const sample = await reply.json() as ReturnType<typeof blankFloorDocument>;
    expect(sample.blocks.every(block => block.geometry.extrusionHeight === 22)).toBe(true);
    expect(sample.facilities?.every(facility => (facility.elevationPct ?? 100) === 100) ?? true).toBe(true);
    sampleBlocks += sample.blocks.length;
  }
  expect(sampleBlocks).toBe(187);
  await page.setViewportSize({ width: 1440, height: 900 });
  const plan = blankFloorDocument("Terminal 2", "Floor 1");
  plan.canvas = { width: 600, height: 500 };
  plan.blocks = [
    seedBlock("LEFT", "Short left shop", "F&B", "Vacant", "rectangle", 100, 200, 120, 80, "#ffffcb"),
    seedBlock("RIGHT", "Tall right shop", "Service", "Vacant", "rectangle", 220, 100, 120, 260, "#c4d8ef"),
  ];
  plan.facilities = [newFacility("restroom", "restroom-unisex", "Floor 1", { x: 420, y: 180 }, 40)];
  const key = "dmk-floorplan-document-v1:terminal-2:floor-1";
  await page.goto("/");
  await page.evaluate(({ key, plan }) => localStorage.setItem(key, JSON.stringify(plan)), { key, plan });
  await page.goto("/floor-plan");
  const left = page.getByRole("button", { name: /^LEFT / });
  const right = page.getByRole("button", { name: /^RIGHT / });
  const lift = () => left.locator(".floor-map-face").evaluate(node => node.parentElement!.getAttribute("transform")!);
  await expect(left).toBeVisible();
  const baseline = await lift();
  expect(baseline).toBe("translate(0.84 -2)"); // 100% now equals the preceding 50% depth.
  await expect.poll(() => right.locator(".floor-map-face").evaluate(node => node.parentElement!.getAttribute("transform"))).toBe(baseline);
  await expect(page.getByTestId("viewer-facility-roof")).toHaveAttribute("transform", baseline);
  const hit = () => page.getByTestId("floor-plan-camera").evaluate(element => {
    const p = new DOMPoint(220.5, 230).matrixTransform((element as unknown as SVGGraphicsElement).getScreenCTM()!);
    return { x: p.x, y: p.y, label: document.elementFromPoint(p.x, p.y)?.closest(".floor-map-tile")?.getAttribute("aria-label") };
  });
  await expect.poll(async () => (await hit()).label).toMatch(/^LEFT /);
  await page.getByRole("button", { name: "Zoom in", exact: true }).click();
  const point = await hit();
  await page.mouse.click(point.x, point.y);
  await expect(left).toHaveAttribute("aria-pressed", "true");
  await page.mouse.move(10, 10);
  await page.locator("svg.floor-map").focus();
  await expect(left.locator(".floor-map-interaction-outline")).toHaveCSS("opacity", "1");
  await expect(left.locator(".floor-map-interaction-outline")).toHaveCSS("stroke", "rgb(3, 169, 244)");
  await page.screenshot({ path: "artifacts/viewer-selected-cyan-20261222/selected-adjacent.png" });
  const panel = page.locator(".right-panel");
  const field = panel.getByRole("spinbutton", { name: /^Block elevation/ });
  const slider = panel.getByRole("slider", { name: "Block elevation slider" });
  const edit = async () => {
    await page.goto("/");
    await page.getByRole("combobox", { name: "Find a space", exact: true }).selectOption("left");
  };
  const save = async () => {
    await panel.getByRole("button", { name: "Save", exact: true }).click();
    await expect(page.getByRole("status")).toContainText("Saved locally");
  };
  const publish = async () => {
    await page.getByRole("button", { name: "Publish demo", exact: true }).click();
    await page.getByLabel("Change reason").fill("Review uniform block elevation");
    await page.getByRole("button", { name: "Publish revision", exact: true }).click();
    await expect(page.getByRole("status")).toContainText("Published revision");
  };
  await edit();
  await expect(field).toHaveValue("100");
  await panel.getByRole("button", { name: "Lock space", exact: true }).click();
  await expect(slider).toBeDisabled();
  await panel.getByRole("button", { name: "Unlock space", exact: true }).click();
  await field.fill("150");
  await expect(slider).toHaveValue("150");
  await page.locator(".edit-grid").getByRole("button", { name: "Undo", exact: true }).click();
  await expect(field).toHaveValue("100");
  await page.locator(".edit-grid").getByRole("button", { name: "Redo", exact: true }).click();
  await expect(field).toHaveValue("150");
  await save();
  const saved = await page.evaluate(key => JSON.parse(localStorage.getItem(key)!), key);
  expect(saved.blocks[0].geometry).toEqual({ ...plan.blocks[0].geometry, extrusionHeight: 33 });
  const body = { command: "validate", plan: saved, previous: null, expectedRevision: 0, versions: { schemaVersion: 1, versions: [], operations: {} }, effectiveDate: "2026-12-22" };
  const reply = await request.post("/api/mock/plans/commands", { data: body });
  const result = await reply.json();
  expect(reply.ok(), JSON.stringify(result.error)).toBe(true);
  expect(result.plan.blocks[0].geometry.extrusionHeight).toBe(33);
  await publish();
  await page.goto("/floor-plan");
  const raised = await lift();
  expect(raised).toBe("translate(1.26 -3)");
  await edit();
  await panel.getByRole("button", { name: "Flat", exact: true }).click();
  await save();
  await page.goto("/floor-plan");
  await expect.poll(lift).toBe(raised); // The published roof is immutable while the draft is flat.
  await edit(); await publish(); await page.goto("/floor-plan");
  await expect(page.locator('.floor-map-body[data-space-id="left"] .floor-map-wall')).toHaveCount(0);
  await edit();
  await panel.getByRole("button", { name: "Default height", exact: true }).click();
  await expect(field).toHaveValue("100");
  await save(); await publish(); await page.goto("/floor-plan");
  await expect.poll(lift).toBe(baseline);
  await expect.poll(() => right.locator(".floor-map-face").evaluate(node => node.parentElement!.getAttribute("transform"))).toBe(baseline);
});

test("keeps selected roofs cyan while unselected roofs show Zone borders only on hover/focus", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  const plan = blankFloorDocument("Terminal 2", "Floor 1");
  plan.canvas = { width: 700, height: 480 };
  const colors = [...defaultZones, { name: "Legacy custom", fill: "#ead3b5", edge: "#734218" }];
  plan.blocks = colors.map((zone, index) => ({
    ...seedBlock(`COLOR-${index}`, zone.name, zone.name, "Vacant", "rectangle",
      30 + (index % 4) * 165, 100 + Math.floor(index / 4) * 170, 130, 90, "#eeeeee"),
    // Existing masters must override saved styles; unmatched legacy zones keep their saved colors.
    fillColor: index === colors.length - 1 ? zone.fill : "#eeeeee",
    borderColor: index === colors.length - 1 ? zone.edge : "#111111",
  }));
  const key = "dmk-floorplan-document-v1:terminal-2:floor-1";
  await page.addInitScript(({ key, plan }) => localStorage.setItem(key, JSON.stringify(plan)), { key, plan });
  await page.goto("/floor-plan");
  const saved = await page.evaluate(key => localStorage.getItem(key), key);
  const rgb = (hex: string) => `rgb(${[1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16)).join(", ")})`;
  for (const [index, zone] of colors.entries()) {
    const tile = page.getByRole("button", { name: new RegExp(`^COLOR-${index} `) });
    // Leave this tile unselected to verify its resting and Zone hover/focus states.
    await page.getByRole("button", { name: new RegExp(`^COLOR-${(index + 1) % colors.length} `) }).click();
    await page.mouse.move(10, 10);
    await page.locator("svg.floor-map").focus();
    const roof = tile.locator(".floor-map-face");
    const outline = tile.locator(".floor-map-interaction-outline");
    await expect(roof).toHaveCSS("fill", rgb(zone.fill));
    await expect(roof).toHaveCSS("stroke", "rgb(255, 255, 255)");
    await expect(roof).toHaveCSS("fill-opacity", "1");
    await expect(outline).toHaveCSS("opacity", "0");
    await expect(page.locator(`.floor-map-body[data-space-id="color-${index}"] .floor-map-footprint`)).toHaveCSS("stroke", "none");
    await tile.hover();
    await expect(outline).toHaveCSS("opacity", "1");
    await expect(outline).toHaveCSS("stroke", rgb(zone.edge));
    if (index === 0) await page.screenshot({ path: "artifacts/viewer-selected-cyan-20261222/unselected-hover.png" });
    await page.mouse.move(10, 10);
    await expect(outline).toHaveCSS("opacity", "0");
    await page.keyboard.press("Tab");
    await tile.focus();
    await expect(outline).toHaveCSS("opacity", "1");
    await expect(outline).toHaveCSS("stroke", rgb(zone.edge));
    await page.keyboard.press("Enter");
    await expect(tile).toHaveAttribute("aria-pressed", "true");
    await expect(roof).toHaveCSS("fill", rgb(zone.fill));
    await expect(outline).toHaveCSS("stroke", "rgb(3, 169, 244)");
    await expect(outline).toHaveCSS("stroke-width", "2.4px");
    await expect(outline).toHaveCSS("pointer-events", "none");
    await page.locator("svg.floor-map").focus();
    await expect(outline).toHaveCSS("opacity", "1");
    await expect(outline).toHaveCSS("stroke", "rgb(3, 169, 244)");
    await expect(tile).toHaveAttribute("aria-pressed", "true");
    await expect(page.getByTestId("floor-plan-selection-marker")).toHaveAttribute("data-space-id", `color-${index}`);
  }
  await page.screenshot({ path: "artifacts/viewer-selected-cyan-20261222/selected.png" });
  expect(await page.evaluate(key => localStorage.getItem(key), key)).toBe(saved);
  await page.getByRole("link", { name: "Admin", exact: true }).click();
  await page.getByRole("button", { name: /Zone Category Colors/ }).click();
  const retail = page.locator(".master-tile").filter({ has: page.getByLabel("Retail fill", { exact: true }) });
  await retail.getByLabel("Retail fill", { exact: true }).fill("#c9dbad");
  await retail.getByLabel("Retail border", { exact: true }).fill("#52742b");
  await retail.getByRole("button", { name: "Save", exact: true }).click();
  await expect(page.getByRole("status")).toContainText("Saved locally");
  await page.getByRole("link", { name: "Floor Plan", exact: true }).click();
  const updated = page.getByRole("button", { name: /^COLOR-0 / });
  await expect(updated.locator(".floor-map-face")).toHaveCSS("fill", "rgb(201, 219, 173)");
  await updated.click();
  await expect(updated.locator(".floor-map-interaction-outline")).toHaveCSS("stroke", "rgb(3, 169, 244)");
  await page.getByRole("button", { name: /^COLOR-1 / }).click();
  await page.mouse.move(10, 10);
  await page.locator("svg.floor-map").focus();
  await expect(updated.locator(".floor-map-interaction-outline")).toHaveCSS("opacity", "0");
  await updated.hover();
  await expect(updated.locator(".floor-map-interaction-outline")).toHaveCSS("stroke", "rgb(82, 116, 43)");
  await expect(updated.locator(".floor-map-interaction-outline")).toHaveCSS("opacity", "1");
  await updated.click();
  await expect(updated.locator(".floor-map-interaction-outline")).toHaveCSS("stroke", "rgb(3, 169, 244)");
  expect(await page.evaluate(key => localStorage.getItem(key), key)).toBe(saved);
});

test("shows a shallow roof and one upright selection pin without changing the saved plan", async ({ page }) => {
  const plan = blankFloorDocument("Terminal 2", "Floor 1");
  plan.canvas = { width: 600, height: 400 };
  plan.blocks = [
    seedBlock("PIN-A", "First space", "Retail", "Vacant", "rectangle", 100, 100, 120, 80, "#d6e2bc"),
    seedBlock("PIN-B", "Second space", "Service", "Vacant", "rectangle", 220, 100, 120, 80, "#c4d8ef"),
    { ...seedBlock("PIN-C", "Rotated space", "F&B", "Vacant", "rectangle", 420, 240, 100, 70, "#fff9c4"),
      geometry: { ...seedBlock("C", "", "F&B", "Vacant", "rectangle", 420, 240, 100, 70, "#fff9c4").geometry, rotation: 90 } },
  ];
  const storageKey = "dmk-floorplan-document-v1:terminal-2:floor-1";
  await page.addInitScript(({ doc, key }) => localStorage.setItem(key, JSON.stringify(doc)), { doc: plan, key: storageKey });
  await page.goto("/floor-plan");
  const first = page.getByRole("button", { name: /^PIN-A/ });
  const marker = page.getByTestId("floor-plan-selection-marker");
  await expect(first).toHaveAttribute("aria-pressed", "true");
  await expect(marker).toHaveAttribute("data-space-id", "pin-a");
  await expect(marker).toHaveCount(1);
  await expect(marker).toHaveCSS("pointer-events", "none");
  const roof = first.locator(".floor-map-face");
  await expect(roof).toHaveAttribute("stroke", "#fff");
  await expect(first.locator(".floor-map-interaction-outline")).toHaveCSS("opacity", "1");
  await expect(first.locator(".floor-map-interaction-outline")).toHaveCSS("stroke", "rgb(3, 169, 244)");
  const lift = await roof.evaluate(node => node.parentElement!.getAttribute("transform")!);
  expect(Math.abs(Number(lift.match(/translate\([^ ]+ ([^)]+)/)![1]))).toBe(600 / 300);
  const saved = await page.evaluate(key => localStorage.getItem(key), storageKey);
  await page.getByRole("button", { name: /^PIN-B/ }).click();
  await expect(marker).toHaveAttribute("data-space-id", "pin-b");
  await expect(first.locator(".floor-map-interaction-outline")).toHaveCSS("opacity", "0");
  await expect(page.getByRole("button", { name: /^PIN-B/ }).locator(".floor-map-interaction-outline")).toHaveCSS("stroke", "rgb(3, 169, 244)");
  await expect(page.getByRole("heading", { name: "Second space", exact: true })).toBeVisible();
  const before = (await marker.boundingBox())!;
  await page.getByRole("button", { name: "Zoom in", exact: true }).click();
  const after = (await marker.boundingBox())!;
  expect(after.width).toBeCloseTo(before.width, 1);
  expect(after.height).toBeCloseTo(before.height, 1);
  await page.getByRole("combobox", { name: "Find a space", exact: true }).selectOption("pin-c");
  await expect(marker).toHaveAttribute("data-space-id", "pin-c");
  await expect(marker).not.toHaveAttribute("transform", /rotate/);
  const rotated = page.getByRole("button", { name: /^PIN-C/ });
  await rotated.focus(); await page.keyboard.press("Enter");
  await expect(rotated).toHaveAttribute("aria-pressed", "true");
  expect(await page.evaluate(key => localStorage.getItem(key), storageKey)).toBe(saved);
  await page.getByRole("searchbox", { name: /Search/i }).fill("no-matching-space");
  await expect(marker).toHaveCount(0);
});

test("keeps the desktop viewer in the viewport and supports wheel zoom, drag, and fit", async ({ page }) => {
  await page.setViewportSize({ width: 1200, height: 760 });
  await page.goto("/floor-plan");
  const menu = page.getByRole("navigation", { name: "Main navigation" });
  for (const name of ["Floor Plan", "Floor Plan Editor", "Tenants", "Report & Analytics", "Admin"]) {
    await expect(menu.getByRole("link", { name, exact: true })).toBeInViewport();
  }
  const map = page.locator("svg.floor-map");
  const box = await map.boundingBox();
  if (!box) throw new Error("Floor plan map is unavailable");
  const zoom = page.getByLabel("Zoom level");
  const camera = page.getByTestId("floor-plan-camera");
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.wheel(0, -600);
  await expect(zoom).not.toHaveText("100%");
  const before = await camera.getAttribute("transform");
  const selected = page.getByRole("heading", { name: "Travel Retail" });
  await expect(selected).toBeVisible();
  await page.mouse.down();
  await page.mouse.move(box.x + box.width / 2 + 85, box.y + box.height / 2 + 40, { steps: 6 });
  await page.mouse.up();
  await expect(camera).not.toHaveAttribute("transform", before!);
  await expect(selected).toBeVisible();
  await page.getByRole("button", { name: "Fit", exact: true }).click();
  await expect(zoom).toHaveText("100%");
  expect(await page.evaluate(() => document.scrollingElement!.scrollHeight - window.innerHeight)).toBeLessThanOrEqual(1);
});

test("keeps left blocks in front of right blocks where their raised faces overlap", async ({ page }) => {
  await page.goto("/floor-plan");
  const left = page.getByRole("button", { name: /^K10 ·/ });
  await expect(left).toBeVisible();
  const camera = page.getByTestId("floor-plan-camera");
  const hitSpace = (x: number) => camera.evaluate((element, worldX) => {
    const screen = new DOMPoint(worldX, 1710).matrixTransform((element as unknown as SVGGraphicsElement).getScreenCTM()!);
    return document.elementFromPoint(screen.x, screen.y)?.closest(".floor-map-tile")?.getAttribute("aria-label");
  }, x);
  await expect.poll(() => hitSpace(3773)).toMatch(/^K10 ·/);
  await expect.poll(() => hitSpace(3841)).toMatch(/^K12 ·/);
});

test("paints a lower block over the upper block and selects the visible roof", async ({ page }) => {
  const plan = blankFloorDocument("Terminal 2", "Floor 1");
  plan.canvas = { width: 600, height: 500 };
  plan.blocks = [
    seedBlock("UPPER", "Upper space", "Retail", "Vacant", "rectangle", 100, 100, 200, 100, "#d6e2bc"),
    seedBlock("LOWER", "Lower space", "Service", "Vacant", "rectangle", 200, 200, 100, 180, "#c4d8ef"),
  ];
  await page.addInitScript(doc => {
    localStorage.setItem("dmk-floorplan-document-v1:terminal-2:floor-1", JSON.stringify(doc));
  }, plan);
  await page.goto("/floor-plan");
  await expect(page.locator(".floor-map-tile")).toHaveCount(2);
  const camera = page.getByTestId("floor-plan-camera");
  const hit = () => camera.evaluate(element => {
    // This point lies on the lower roof and inside the upper block's base.
    const point = new DOMPoint(240, 198).matrixTransform((element as unknown as SVGGraphicsElement).getScreenCTM()!);
    return { x: point.x, y: point.y, label: document.elementFromPoint(point.x, point.y)?.closest(".floor-map-tile")?.getAttribute("aria-label") };
  });
  await expect.poll(async () => (await hit()).label).toMatch(/^LOWER/);
  await page.getByRole("button", { name: "Zoom in", exact: true }).click();
  await expect.poll(async () => (await hit()).label).toMatch(/^LOWER/);
  const point = await hit();
  await page.mouse.click(point.x, point.y);
  await expect(page.getByRole("heading", { name: "Lower space", exact: true })).toBeVisible();
  await page.locator("svg.floor-map").screenshot({ path: "artifacts/viewer-lower-front.png" });
});

test("locates a selected space and switches the viewer location without changing the saved plan", async ({ page }) => {
  await page.goto("/floor-plan");
  const map = page.getByRole("region", { name: "Floor plan map" });
  const footer = page.locator("footer");
  const space = page.getByRole("combobox", { name: "Find a space" });
  await expect(space).toHaveValue("r04");
  await expect(map.locator(".floor-map-heading .floor-expiry")).toHaveCount(0);
  expect((await footer.boundingBox())!.height).toBeLessThanOrEqual(32);
  const initial = await page.evaluate(() => localStorage.getItem("dmk-floorplan-document-v1"));

  await space.selectOption("k31");
  await expect(page.getByRole("heading", { name: "Service Desk" })).toBeVisible();
  await expect(map.getByRole("button", { name: /^K31 ·/ })).toHaveAttribute("aria-pressed", "true");
  await expect(map.getByLabel("Zoom level")).not.toHaveText("100%");
  await map.getByRole("button", { name: "Fit", exact: true }).click();
  await expect(map.getByLabel("Zoom level")).toHaveText("100%");
  await map.getByRole("button", { name: "Locate", exact: true }).click();
  await expect(map.getByLabel("Zoom level")).not.toHaveText("100%");

  const building = page.getByRole("combobox", { name: "Building", exact: true });
  const floor = page.getByRole("combobox", { name: "Floor", exact: true });
  await floor.selectOption("Floor 2");
  await expect(map.getByRole("heading", { name: "Terminal 2 · Floor 2" })).toBeVisible();
  await expect(map.locator(".floor-map-tile")).toHaveCount(19);
  await building.selectOption("Terminal 1");
  await floor.selectOption("Floor 1");
  await expect(map.getByRole("heading", { name: "Terminal 1 · Floor 1" })).toBeVisible();
  await building.selectOption("Terminal 2");
  await expect(map.getByRole("heading", { name: "Terminal 2 · Floor 1" })).toBeVisible();
  await expect(space).toBeEnabled();
  await expect(map.getByLabel("Zoom level")).toHaveText("100%");
  expect(await page.evaluate(() => localStorage.getItem("dmk-floorplan-document-v1"))).toBe(initial);
});

test("renders all four space tabs and the sample storefront from the mock API", async ({ page, request }) => {
  const response = await request.get("/api/mock/floor-plan/spaces");
  expect(response.ok()).toBe(true);
  const data = await response.json();
  expect(data).toMatchObject({ schemaVersion: 1, demo: true, currency: "THB" });
  expect(data.spaces.find((space: { spaceId: string }) => space.spaceId === "r04").utility.systems).toHaveLength(3);
  await page.goto("/floor-plan");
  const photo = page.getByRole("img", { name: "Example photograph of airport duty-free storefronts" });
  await expect(photo).toBeVisible();
  await expect.poll(() => photo.evaluate((image: HTMLImageElement) => image.naturalWidth)).toBeGreaterThan(0);
  const tabs = page.getByRole("tablist", { name: "Space information" });
  await expect(tabs.getByRole("tab", { name: "Detail" })).toHaveAttribute("aria-selected", "true");
  await tabs.getByRole("tab", { name: "Revenue" }).click();
  await expect(page.getByRole("tabpanel", { name: "Revenue" }).getByText("Monthly Revenue · Demo")).toBeVisible();
  await tabs.getByRole("tab", { name: "Revenue" }).press("ArrowRight");
  await expect(page.getByRole("tabpanel", { name: "Utility" }).getByText(/EL-R04/)).toBeVisible();
  await tabs.getByRole("tab", { name: "History" }).click();
  const history = page.getByRole("tabpanel", { name: "History" });
  await expect(history.getByText("Terminal Retail Co.")).toBeVisible();
  await history.getByRole("link", { name: "Open Full History" }).click();
  await expect(page).toHaveURL(/\/floor-plan\/r04#history$/);
  await expect(page.getByText("Terminal Retail Co.")).toBeVisible();
});

test.describe("phone gestures", () => {
  test.use({ viewport: { width: 390, height: 820 }, isMobile: true, hasTouch: true });
  test("pinches and drags the plan and keeps the menu available", async ({ page, context }) => {
    await page.goto("/floor-plan");
    await expect(page.getByRole("navigation", { name: "Main navigation" }).getByRole("link", { name: "Admin" })).toBeInViewport();
    const map = page.locator("svg.floor-map");
    const box = await map.boundingBox();
    if (!box) throw new Error("Floor plan map is unavailable");
    const x = Math.round(box.x + box.width / 2);
    const y = Math.round(box.y + box.height / 2);
    const cdp = await context.newCDPSession(page);
    await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x: x - 25, y, id: 1 }, { x: x + 25, y, id: 2 }] });
    await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ x: x - 85, y, id: 1 }, { x: x + 85, y, id: 2 }] });
    await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
    await expect(page.getByLabel("Zoom level")).toHaveText(/^[23]\d{2}%$/);
    const camera = page.getByTestId("floor-plan-camera");
    const before = await camera.getAttribute("transform");
    await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x, y, id: 1 }] });
    await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ x: x + 62, y, id: 1 }] });
    await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
    await expect(camera).not.toHaveAttribute("transform", before!);
    await page.getByRole("button", { name: "Details", exact: true }).tap();
    await expect(page.getByRole("tab", { name: "Revenue" })).toBeVisible();
    await page.getByRole("button", { name: "Map", exact: true }).tap();
    await expect(page.getByLabel("Zoom level")).toHaveText(/^[23]\d{2}%$/);
    expect(await page.evaluate(() => document.scrollingElement!.scrollHeight - window.innerHeight)).toBeLessThanOrEqual(1);
  });
});

test("inspects read-only spaces and issues and reopens a local demo contract", async ({ page }) => {
  await page.goto("/floor-plan");
  await expect(page.getByRole("heading", { name: "Floor Plan Viewer" })).toBeVisible();
  await expect(page.getByText("DEMO DATA").first()).toBeVisible();
  await expect(page.getByRole("button", { name: "Split space" })).toHaveCount(0);
  const retail = page.getByRole("button", { name: /^R04 ·/ });
  await expect(retail).toHaveAttribute("transform", "translate(456 1528) rotate(0)");
  const base = page.locator('.floor-map-body[data-space-id="r04"] .floor-map-footprint');
  const roof = retail.locator(".floor-map-face");
  expect(await roof.getAttribute("d")).toBe(await base.getAttribute("d"));
  expect((await roof.boundingBox())!.y).toBeLessThan((await base.boundingBox())!.y);
  await expect(page.locator('.floor-map-body[data-space-id="r04"] .floor-map-wall')).toHaveCount(2);
  await expect(page.getByRole("button", { name: /^K5 ·/ })).toBeVisible();
  await page.getByRole("button", { name: /^K5 ·/ }).click();
  await expect(page.getByRole("heading", { name: "Commercial Kiosk" })).toBeVisible();
  await page.getByRole("link", { name: "Full Detail" }).click();
  await expect(page).toHaveURL(/\/floor-plan\/k5$/);
  await expect(page.getByRole("heading", { name: "Full Space Detail · K5" })).toBeVisible();
  const before = await page.evaluate(() => localStorage.getItem("dmk-floorplan-document-v1"));

  await page.getByRole("button", { name: "Issue Contract", exact: true }).click();
  const form = page.getByRole("dialog", { name: "Issue demo contract" });
  await form.getByLabel("Tenant name").fill("Example Operator");
  await form.getByLabel("Shop name").fill("Example Kiosk");
  await form.getByLabel("Contract number").fill("DMK-DEMO-K5");
  await form.getByLabel("Start date").fill("2026-12-15");
  await form.getByLabel("End date").fill("2027-12-14");
  await form.getByLabel("Area (sqm)").fill("20");
  await form.getByRole("button", { name: "Issue demo contract" }).click();
  await expect(page.getByRole("button", { name: "View Contract" })).toBeVisible();
  expect(await page.evaluate(() => localStorage.getItem("dmk-floorplan-document-v1"))).toBe(before);
  await page.reload();
  await expect(page.getByRole("heading", { name: "Example Kiosk" })).toBeVisible();
  await page.getByRole("button", { name: "View Contract" }).click();
  const record = page.getByRole("dialog", { name: "Demo lease record" });
  await expect(record.getByText("DMK-DEMO-K5")).toBeVisible();
  await expect(record.getByRole("button", { name: "Print / Save PDF" })).toBeVisible();
  await record.getByRole("button", { name: "Close" }).click();
  await page.getByRole("link", { name: "Back to Floor Plan" }).click();
  await expect(page.getByRole("heading", { name: "Example Kiosk" })).toBeVisible();
  await expect(page.getByRole("button", { name: /K5 · Example Kiosk · On Process/ })).toBeVisible();
});

test("merges different shapes, keeps the original lease, and restores both space IDs", async ({ page }) => {
  await page.addInitScript(({ plan, contracts }) => {
    const key = "dmk-floorplan-document-v1:terminal-2:floor-1";
    if (!localStorage.getItem(key)) localStorage.setItem(key, JSON.stringify(plan));
    if (!localStorage.getItem("dmk-tenants-v1")) localStorage.setItem("dmk-tenants-v1", JSON.stringify(contracts.map(record => ({
      id: record.id, spaceCode: record.spaceCode, tenantName: record.tenantName, shopName: record.tenantName, contractNumber: record.contractNumber,
      contractStatus: "Expired", startDate: record.startDate, endDate: record.endDate, rentalRate: 1200, areaSqm: 10, contact: "", remark: "",
    }))));
  }, lineageFixture("before"));
  await page.goto("/");
  const picker = page.getByRole("combobox", { name: "Find a space" });
  await picker.selectOption("a-101");
  await page.getByRole("button", { name: "Merge spaces" }).click();
  const merge = page.getByRole("dialog", { name: "Merge spaces" });
  await merge.getByRole("checkbox", { name: /^B-102 / }).check();
  await merge.getByLabel("Reason").fill("Combine kiosk and adjacent display");
  await merge.getByRole("button", { name: "Apply merge" }).click();
  await expect(page.getByRole("option", { name: /^N01 ·/ })).toHaveCount(1);
  await page.getByRole("link", { name: "Report & Analytics" }).click();
  await page.getByRole("navigation",{name:"Report menu"}).getByRole("button",{name:"Space & Tenant History",exact:true}).click();
  await page.getByRole("searchbox", { name: "Search contract space ID" }).fill("A-101");
  const row = page.getByRole("row", { name: /DEMO-LEASE-A101/ });
  await expect(row).toContainText("N01");
  await expect(row).toContainText("Combine kiosk and adjacent display");
  await row.getByRole("link", { name: "A-101" }).click();
  await expect(page.getByText("Space ID at signing: A-101 · Current Space ID: N01")).toBeVisible();

  await page.getByRole("link", { name: "Floor Plan Editor" }).click();
  await picker.selectOption({ label: "N01 · Sample kiosk" });
  await page.getByRole("button", { name: "Split space" }).click();
  const split = page.getByRole("dialog", { name: "Split space" });
  await expect(split.getByRole("radio", { name: /Restore original spaces/ })).toBeChecked();
  await split.getByLabel("Reason").fill("Restore original boundaries");
  await split.getByRole("button", { name: "Apply split" }).click();
  await expect(page.getByRole("option", { name: /^A-101 ·/ })).toHaveCount(1);
  await expect(page.getByRole("option", { name: /^B-102 ·/ })).toHaveCount(1);
  await page.getByRole("button", { name: "Undo", exact: true }).first().click();
  await expect(page.getByRole("option", { name: /^N01 ·/ })).toHaveCount(1);
  await page.getByRole("button", { name: "Redo", exact: true }).first().click();
  await page.getByRole("button", { name: "Save", exact: true }).first().click();
  await expect(page.getByRole("status")).toContainText("Saved locally");
  await page.reload();
  await expect(page.getByRole("option", { name: /^B-102 ·/ })).toHaveCount(1);
  await page.getByRole("link", { name: "Report & Analytics" }).click();
  await page.getByRole("navigation",{name:"Report menu"}).getByRole("button",{name:"Space & Tenant History",exact:true}).click();
  await expect(page.locator("#contract-history").getByRole("row", { name: /DEMO-LEASE-A101/ }).getByRole("cell").nth(1)).toHaveText("A-101");
  await page.getByRole("link", { name: "Tenants", exact: true }).click();
  await page.getByRole("button", { name: "Remove tenant" }).click();
  await expect(page.getByRole("status")).toContainText("Contracts linked to Merge / Split history must be retained.");
});
